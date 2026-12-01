const db = require('../db');
const { slugify, uniqueSlug } = require('../lib/slug');

/**
 * 全部分类，附带已发布文章数，按名称不区分大小写排序。
 * @returns {object[]}
 */
function list() {
  return db.prepare(`
    SELECT
      c.*,
      (
        SELECT COUNT(*) FROM posts p
        WHERE p.category_id = c.id AND p.status = 'published'
      ) AS post_count
    FROM categories c
    ORDER BY c.name COLLATE NOCASE
  `).all();
}

/**
 * 按 id 查找分类。
 * @param {number|string} id
 * @returns {object|undefined}
 */
function findById(id) {
  return db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
}

/**
 * 按 slug 查找分类。
 * @param {string} slug
 * @returns {object|undefined}
 */
function findBySlug(slug) {
  return db.prepare('SELECT * FROM categories WHERE slug = ?').get(slug);
}

/**
 * 按名称查找分类。
 * @param {string} name
 * @returns {object|undefined}
 */
function findByName(name) {
  return db.prepare('SELECT * FROM categories WHERE name = ?').get(name);
}

/**
 * 由名称生成不冲突的 slug。更新时可排除自身。
 * @param {string} name
 * @param {number|string|null} exceptId
 * @returns {string}
 */
function slugFor(name, exceptId) {
  const base = slugify(name);
  return uniqueSlug(base, (candidate) => {
    const row = db.prepare('SELECT id FROM categories WHERE slug = ?').get(candidate);
    if (!row) return false;
    if (exceptId != null && Number(row.id) === Number(exceptId)) return false;
    return true;
  });
}

/**
 * 新建分类。名称为空时抛出错误。
 * @param {string} name
 * @returns {object}
 */
function create(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) throw new Error('分类名不能为空');
  const slug = slugFor(trimmed, null);
  try {
    const info = db.prepare('INSERT INTO categories (name, slug) VALUES (?, ?)').run(trimmed, slug);
    return findById(info.lastInsertRowid);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) throw new Error('分类名已存在');
    throw err;
  }
}

/**
 * 修改分类名称，并按新名称重算 slug。
 * @param {number|string} id
 * @param {string} name
 * @returns {object|undefined}
 */
function update(id, name) {
  const existing = findById(id);
  if (!existing) return undefined;
  const trimmed = String(name || '').trim();
  if (!trimmed) throw new Error('分类名不能为空');
  const slug = slugFor(trimmed, id);
  try {
    db.prepare('UPDATE categories SET name = ?, slug = ? WHERE id = ?').run(trimmed, slug, id);
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) throw new Error('分类名已存在');
    throw err;
  }
  return findById(id);
}

/**
 * 删除分类。文章保留，category_id 由外键置空。
 * @param {number|string} id
 * @returns {void}
 */
function remove(id) {
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
}

module.exports = {
  list,
  findById,
  findBySlug,
  findByName,
  create,
  update,
  remove,
};
