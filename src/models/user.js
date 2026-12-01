const bcrypt = require('bcryptjs');
const db = require('../db');

/**
 * 用户总数。
 * @returns {number}
 */
function count() {
  return db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
}

/**
 * 按用户名查找。
 * @param {string} username
 * @returns {object|undefined}
 */
function findByUsername(username) {
  return db.prepare('SELECT * FROM users WHERE username = ?').get(username);
}

/**
 * 按 id 查找。
 * @param {number} id
 * @returns {object|undefined}
 */
function findById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

/**
 * 最早创建的用户。种子数据用它当作者。
 * @returns {object|undefined}
 */
function first() {
  return db.prepare('SELECT * FROM users ORDER BY id LIMIT 1').get();
}

/**
 * 创建用户，密码以 bcrypt 成本 10 存储。
 * @param {{ username: string, password: string, displayName: string }} input
 * @returns {object}
 */
function create(input) {
  const passwordHash = bcrypt.hashSync(input.password, 10);
  const info = db.prepare(
    'INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)'
  ).run(input.username, passwordHash, input.displayName);
  return findById(info.lastInsertRowid);
}

/**
 * 按用户名更换密码。用户不存在时返回 false。
 * @param {string} username
 * @param {string} password
 * @returns {boolean}
 */
function setPassword(username, password) {
  const passwordHash = bcrypt.hashSync(String(password || ''), 10);
  const info = db.prepare(
    'UPDATE users SET password_hash = ? WHERE username = ?'
  ).run(passwordHash, String(username || ''));
  return info.changes > 0;
}

/**
 * 校验用户名和密码。失败返回 null。
 * @param {string} username
 * @param {string} password
 * @returns {object|null}
 */
function verify(username, password) {
  const user = findByUsername(String(username || ''));
  if (!user) return null;
  if (!bcrypt.compareSync(String(password || ''), user.password_hash)) return null;
  return user;
}

module.exports = {
  count,
  findByUsername,
  findById,
  first,
  create,
  setPassword,
  verify,
};
