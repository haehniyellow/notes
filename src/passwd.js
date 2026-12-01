const config = require('./config');
const userModel = require('./models/user');

const username = config.adminUsername;
const password = config.adminPassword;

if (!password || password === 'changeme') {
  console.error('先在 .env 里把 ADMIN_PASSWORD 换成新密码，再运行这条命令。');
  process.exit(1);
}

if (!userModel.setPassword(username, password)) {
  console.error(`库里没有用户「${username}」。用户名和 .env 里的 ADMIN_USERNAME 不一致。`);
  process.exit(1);
}

console.log(`已更新「${username}」的密码。`);
