const db = require('../db');
const config = require('../config');

const ABOUT_DEFAULT = `万通筋骨贴是一份写给自己的备忘。

踩过的坑、刚想通的细节、不想再查第二遍的东西，都贴在这里。

后台可以改站名、简介和关于页内容；前台只展示已发布的文章。`;

/**
 * 内存中的默认站点设置。表里的行会覆盖同名键。
 * @returns {{ site_name: string, site_tagline: string, about: string }}
 */
function defaults() {
  return {
    site_name: config.siteName,
    site_tagline: config.siteTagline,
    about: ABOUT_DEFAULT,
  };
}

/**
 * 读取全部站点设置。
 * @returns {{ site_name: string, site_tagline: string, about: string }}
 */
function getAll() {
  const site = defaults();
  const rows = db.prepare('SELECT key, value FROM settings').all();
  for (const row of rows) site[row.key] = row.value;
  return site;
}

/**
 * 表为空时写入三项默认设置。已有键不会被覆盖。
 * @returns {void}
 */
function ensureDefaults() {
  const insert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING'
  );
  const base = defaults();
  const tx = db.transaction(() => {
    for (const [key, value] of Object.entries(base)) insert.run(key, value);
  });
  tx();
}

/**
 * 保存站名、副标题和关于页。
 * @param {{ site_name?: string, site_tagline?: string, about?: string }} values
 * @returns {void}
 */
function update(values) {
  const stmt = db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);
  const tx = db.transaction(() => {
    stmt.run('site_name', String(values.site_name ?? ''));
    stmt.run('site_tagline', String(values.site_tagline ?? ''));
    stmt.run('about', String(values.about ?? ''));
  });
  tx();
}

module.exports = {
  getAll,
  ensureDefaults,
  update,
  ABOUT_DEFAULT,
};
