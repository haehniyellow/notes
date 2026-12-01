const db = require('../db');
const { paginate } = require('../lib/pagination');

/**
 * 某篇文章下已通过的评论，按时间从早到晚。
 * @param {number|string} postId
 * @returns {object[]}
 */
function listApproved(postId) {
  return db.prepare(`
    SELECT * FROM comments
    WHERE post_id = ? AND status = 'approved'
    ORDER BY created_at ASC
  `).all(postId);
}

/**
 * 访客提交评论。状态固定为待审。
 * @param {{ postId: number, authorName: string, authorEmail?: string, content: string }} input
 * @returns {object}
 */
function create(input) {
  const name = String(input.authorName || '').trim();
  const body = String(input.content || '').trim();
  const email = String(input.authorEmail || '').trim();

  if (!name && !body) throw new Error('请填写昵称和内容。');
  if (!name) throw new Error('请填写昵称。');
  if (!body) throw new Error('请填写内容。');
  if (name.length > 40) throw new Error('昵称最长 40 个字。');
  if (body.length > 2000) throw new Error('评论最长 2000 个字。');

  const info = db.prepare(`
    INSERT INTO comments (post_id, author_name, author_email, content, status)
    VALUES (?, ?, ?, ?, 'pending')
  `).run(input.postId, name, email, body);
  return db.prepare('SELECT * FROM comments WHERE id = ?').get(info.lastInsertRowid);
}

/**
 * 后台评论列表。
 * @param {{ status?: string, page?: number|string }} options
 * @returns {{ comments: object[], pagination: object }}
 */
function listAdmin(options) {
  const where = ['1 = 1'];
  const params = {};
  if (options.status === 'pending' || options.status === 'approved' || options.status === 'spam') {
    where.push('c.status = @status');
    params.status = options.status;
  }
  const whereSql = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) AS n FROM comments c WHERE ${whereSql}`).get(params).n;
  const pg = paginate(options.page, total, 20);
  const comments = db.prepare(`
    SELECT c.*, p.title AS post_title, p.slug AS post_slug
    FROM comments c
    JOIN posts p ON p.id = c.post_id
    WHERE ${whereSql}
    ORDER BY c.created_at DESC
    LIMIT @limit OFFSET @offset
  `).all({ ...params, limit: pg.perPage, offset: pg.offset });
  return { comments, pagination: pg };
}

/**
 * 最近的待审评论。
 * @param {number} limit
 * @returns {object[]}
 */
function pendingRecent(limit) {
  return db.prepare(`
    SELECT c.*, p.title AS post_title, p.slug AS post_slug
    FROM comments c
    JOIN posts p ON p.id = c.post_id
    WHERE c.status = 'pending'
    ORDER BY c.created_at DESC
    LIMIT ?
  `).all(limit);
}

/**
 * 待审评论数和评论总数。
 * @returns {{ pending: number, all: number }}
 */
function counts() {
  return {
    pending: db.prepare("SELECT COUNT(*) AS n FROM comments WHERE status = 'pending'").get().n,
    all: db.prepare('SELECT COUNT(*) AS n FROM comments').get().n,
  };
}

/**
 * 修改评论状态。只接受 approved、pending、spam。
 * @param {number|string} id
 * @param {string} status
 * @returns {void}
 */
function setStatus(id, status) {
  if (!['approved', 'pending', 'spam'].includes(status)) {
    throw new Error('无效的评论状态');
  }
  db.prepare('UPDATE comments SET status = ? WHERE id = ?').run(status, id);
}

/**
 * 删除一条评论。
 * @param {number|string} id
 * @returns {void}
 */
function remove(id) {
  db.prepare('DELETE FROM comments WHERE id = ?').run(id);
}

module.exports = {
  listApproved,
  create,
  listAdmin,
  pendingRecent,
  counts,
  setStatus,
  remove,
};
