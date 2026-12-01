const { exec } = require('child_process');
const config = require('./config');
const settingModel = require('./models/setting');
const userModel = require('./models/user');
const { seedIfEmpty } = require('./seed');

/**
 * 用系统默认浏览器打开地址。
 * Windows 的 start 会把第一个引号参数当成窗口标题，所以标题留空。
 * @param {string} url 要打开的地址
 * @returns {void}
 */
function openBrowser(url) {
  const safe = String(url).replace(/"/g, '');
  let command = `xdg-open "${safe}"`;
  if (process.platform === 'win32') command = `start "" "${safe}"`;
  if (process.platform === 'darwin') command = `open "${safe}"`;
  exec(command, { windowsHide: true }, () => {});
}

settingModel.ensureDefaults();

if (userModel.count() === 0) {
  userModel.create({
    username: config.adminUsername,
    password: config.adminPassword,
    displayName: '贴主',
  });
}

seedIfEmpty();

const app = require('./app');

const server = app.listen(config.port, config.host, () => {
  const home = `http://localhost:${config.port}`;
  console.log(`万通筋骨贴已启动：${home}`);
  console.log(`后台入口：${home}/admin`);
  if (config.production) {
    console.log(`生产模式，只监听 ${config.host}:${config.port}`);
  } else {
    openBrowser(home);
  }
});

server.on('error', (err) => {
  console.error(err.message);
  process.exit(1);
});
