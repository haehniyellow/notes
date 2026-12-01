const db = require('../db');
const { slugify, uniqueSlug } = require('../lib/slug');
const { renderMarkdown } = require('../lib/markdown');
const { paginate } = require('../lib/pagination');

const SELECT_LIST = `
  SELECT
    p.*,
    c.name AS category_name,
    c.slug AS category_slug,
    u.display_name AS author_name,
    (
      SELECT COUNT(*) FROM comments cm
      WHERE cm.post_id = p.id AND cm.status = 'approved'
    ) AS comment_count
  FROM posts p
  LEFT JOIN categories c ON c.id = p.category_id
  JOIN users u ON u.id = p.author_id
`;

/**
 * 本地时间戳，格式 YYYY-MM-DD HH:mm:ss。
 * @param {Date} [date]
 * @returns {string}
 */
function nowStamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/**
 * 估算阅读时长。去掉空白和 Markdown 标记后按每分钟 400 字算，至少 1 分钟。
 * @param {string} content Markdown 原文
 * @returns {number}
 */
function readingMinutes(content) {
  const chars = String(content || '').replace(/[\s#*`>\-_[\]()!~|]/g, '').length;
  return Math.max(1, Math.round(chars / 400));
}

/**
 * 给前台文章补上消毒后的 HTML 和阅读时长。
 * @param {object|undefined} post
 * @returns {object|undefined}
 */
function hydrate(post) {
  if (!post) return post;
  return {
    ...post,
    html: renderMarkdown(post.content),
    reading_minutes: readingMinutes(post.content),
  };
}

/**
 * 把 LIKE 通配符按字面量转义。
 * @param {string} value
 * @returns {string}
 */
function likeTerm(value) {
  return `%${String(value).replace(/[\\%_]/g, '\\$&')}%`;
}

/**
 * 文章总数，含草稿。
 * @returns {number}
 */
function count() {
  return db.prepare('SELECT COUNT(*) AS n FROM posts').get().n;
}

/**
 * 已发布与草稿的数量。
 * @returns {{ published: number, draft: number }}
 */
function stats() {
  return {
    published: db.prepare("SELECT COUNT(*) AS n FROM posts WHERE status = 'published'").get().n,
    draft: db.prepare("SELECT COUNT(*) AS n FROM posts WHERE status = 'draft'").get().n,
  };
}

/**
 * 按 id 读取文章，不生成 HTML。
 * @param {number|string} id
 * @returns {object|undefined}
 */
function findById(id) {
  return db.prepare(`${SELECT_LIST} WHERE p.id = ?`).get(id);
}

/**
 * 只读取已发布文章，并补上 HTML。
 * @param {string} slug
 * @returns {object|null}
 */
function findPublishedBySlug(slug) {
  const post = db.prepare(`
    ${SELECT_LIST}
    WHERE p.slug = ? AND p.status = 'published'
  `).get(slug);
  return post ? hydrate(post) : null;
}

/**
 * 为文章挑选不冲突的 slug。更新时排除自身。
 * @param {string} desired
 * @param {number|string|null} exceptId
 * @returns {string}
 */
function slugFor(desired, exceptId) {
  return uniqueSlug(slugify(desired), (candidate) => {
    const row = db.prepare('SELECT id FROM posts WHERE slug = ?').get(candidate);
    if (!row) return false;
    if (exceptId != null && Number(row.id) === Number(exceptId)) return false;
    return true;
  });
}

/**
 * 空字符串的分类 id 视为 null。
 * @param {string|number|null|undefined} value
 * @returns {number|null}
 */
function categoryId(value) {
  if (value === undefined || value === null || value === '') return null;
  return Number(value);
}

/**
 * 已发布文章列表。可按分类或关键字筛选。
 * @param {{ page?: number|string, perPage: number, categoryId?: number, q?: string }} options
 * @returns {{ posts: object[], pagination: object }}
 */
function listPublished(options) {
  const where = ["p.status = 'published'"];
  const params = {};
  if (options.categoryId) {
    where.push('p.category_id = @categoryId');
    params.categoryId = options.categoryId;
  }
  if (options.q) {
    where.push(`(
      p.title LIKE @q ESCAPE '\\'
      OR p.excerpt LIKE @q ESCAPE '\\'
      OR p.content LIKE @q ESCAPE '\\'
    )`);
    params.q = likeTerm(options.q);
  }
  return queryList(where, params, options.page, options.perPage, true);
}

/**
 * 已发布文章按月份分组，月份来自发布时间。
 * @returns {{ month: string, posts: object[] }[]}
 */
function archive() {
  const posts = db.prepare(`
    ${SELECT_LIST}
    WHERE p.status = 'published'
    ORDER BY COALESCE(p.published_at, p.created_at) DESC
  `).all().map(hydrate);

  const groups = [];
  const index = new Map();
  for (const post of posts) {
    const month = String(post.published_at || post.created_at).slice(0, 7);
    if (!index.has(month)) {
      const group = { month, posts: [] };
      index.set(month, group);
      groups.push(group);
    }
    index.get(month).posts.push(post);
  }
  return groups;
}

/**
 * 后台文章列表。可按状态和关键字筛选，不生成 HTML。
 * @param {{ page?: number|string, status?: string, q?: string }} options
 * @returns {{ posts: object[], pagination: object }}
 */
function listAdmin(options) {
  const where = ['1 = 1'];
  const params = {};
  if (options.status === 'draft' || options.status === 'published') {
    where.push('p.status = @status');
    params.status = options.status;
  }
  if (options.q) {
    where.push("(p.title LIKE @q ESCAPE '\\' OR p.excerpt LIKE @q ESCAPE '\\')");
    params.q = likeTerm(options.q);
  }
  const whereSql = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) AS n FROM posts p WHERE ${whereSql}`).get(params).n;
  const pg = paginate(options.page, total, 12);
  const posts = db.prepare(`
    ${SELECT_LIST}
    WHERE ${whereSql}
    ORDER BY p.updated_at DESC
    LIMIT @limit OFFSET @offset
  `).all({ ...params, limit: pg.perPage, offset: pg.offset });
  return { posts, pagination: pg };
}

/**
 * 最近更新的文章，供后台概览使用。
 * @param {number} limit
 * @returns {object[]}
 */
function recent(limit) {
  return db.prepare(`
    ${SELECT_LIST}
    ORDER BY p.updated_at DESC
    LIMIT ?
  `).all(limit);
}

/**
 * 新建文章。发布时立刻写入发布时间，草稿的发布时间为空。
 * @param {object} input
 * @param {number} authorId
 * @returns {object}
 */
function create(input, authorId) {
  const title = String(input.title || '').trim();
  const content = String(input.content || '');
  if (!title || !content.trim()) throw new Error('标题和正文不能为空');

  const status = input.status === 'published' ? 'published' : 'draft';
  const source = String(input.slug || '').trim() ? input.slug : title;
  const slug = slugFor(source, null);
  const info = db.prepare(`
    INSERT INTO posts (
      title, slug, excerpt, content, cover_url, status, category_id, author_id, published_at
    ) VALUES (
      @title, @slug, @excerpt, @content, @cover_url, @status, @category_id, @author_id, @published_at
    )
  `).run({
    title,
    slug,
    excerpt: String(input.excerpt || ''),
    content,
    cover_url: String(input.cover_url || ''),
    status,
    category_id: categoryId(input.category_id),
    author_id: authorId,
    published_at: status === 'published' ? nowStamp() : null,
  });
  return findById(info.lastInsertRowid);
}

/**
 * 更新文章。草稿首次发布才补发布时间；改回草稿时保留原发布时间。
 * @param {number|string} id
 * @param {object} input
 * @returns {object|null}
 */
function update(id, input) {
  const existing = findById(id);
  if (!existing) return null;

  const title = String(input.title || '').trim();
  const content = String(input.content || '');
  if (!title || !content.trim()) throw new Error('标题和正文不能为空');

  const status = input.status === 'published' ? 'published' : 'draft';
  let publishedAt = existing.published_at;
  if (status === 'published' && !publishedAt) publishedAt = nowStamp();

  const source = String(input.slug || '').trim() ? input.slug : title;
  const slug = slugFor(source, id);
  db.prepare(`
    UPDATE posts SET
      title = @title,
      slug = @slug,
      excerpt = @excerpt,
      content = @content,
      cover_url = @cover_url,
      status = @status,
      category_id = @category_id,
      published_at = @published_at,
      updated_at = @updated_at
    WHERE id = @id
  `).run({
    id,
    title,
    slug,
    excerpt: String(input.excerpt || ''),
    content,
    cover_url: String(input.cover_url || ''),
    status,
    category_id: categoryId(input.category_id),
    published_at: publishedAt,
    updated_at: nowStamp(),
  });
  return findById(id);
}

/**
 * 只改发布时间。种子数据用来拉开文章顺序。
 * @param {number|string} id
 * @param {string} publishedAt YYYY-MM-DD HH:mm:ss
 * @returns {void}
 */
function setPublishedAt(id, publishedAt) {
  db.prepare('UPDATE posts SET published_at = ? WHERE id = ?').run(publishedAt, id);
}

/**
 * 删除文章。评论由外键级联删除。
 * @param {number|string} id
 * @returns {void}
 */
function remove(id) {
  db.prepare('DELETE FROM posts WHERE id = ?').run(id);
}

/**
 * 按条件查询文章列表。
 * @param {string[]} where
 * @param {object} params
 * @param {number|string} page
 * @param {number} perPage
 * @param {boolean} withHtml
 * @returns {{ posts: object[], pagination: object }}
 */
function queryList(where, params, page, perPage, withHtml) {
  const whereSql = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) AS n FROM posts p WHERE ${whereSql}`).get(params).n;
  const pg = paginate(page, total, perPage);
  const rows = db.prepare(`
    ${SELECT_LIST}
    WHERE ${whereSql}
    ORDER BY COALESCE(p.published_at, p.created_at) DESC
    LIMIT @limit OFFSET @offset
  `).all({ ...params, limit: pg.perPage, offset: pg.offset });
  return {
    posts: withHtml ? rows.map(hydrate) : rows,
    pagination: pg,
  };
}

module.exports = {
  nowStamp,
  count,
  stats,
  findById,
  findPublishedBySlug,
  listPublished,
  archive,
  listAdmin,
  recent,
  create,
  update,
  setPublishedAt,
  remove,
};
