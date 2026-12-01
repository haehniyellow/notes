const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

/**
 * 读取环境变量。未设置或空字符串时返回默认值。
 * @param {string} name 变量名
 * @param {string} fallback 默认值
 * @returns {string}
 */
function env(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  return value;
}

const production = process.env.NODE_ENV === 'production';

module.exports = {
  production,
  port: Number(env('PORT', '3000')) || 3000,
  host: env('HOST', production ? '127.0.0.1' : '0.0.0.0'),
  sessionSecret: env('SESSION_SECRET', 'wantong-dev-secret-change-me'),
  adminUsername: env('ADMIN_USERNAME', 'admin'),
  adminPassword: env('ADMIN_PASSWORD', 'changeme'),
  siteName: env('SITE_NAME', '万通筋骨贴'),
  siteTagline: env('SITE_TAGLINE', ''),
};
