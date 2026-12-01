const fs = require('fs');
const http = require('http');
const path = require('path');
const { exec } = require('child_process');
const { build } = require('./build');

const distDir = path.join(__dirname, '..', 'dist');
const port = Number(process.env.PORT) || 3000;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

/**
 * 用系统默认浏览器打开地址。
 * Windows 的 start 会把第一个引号参数当成窗口标题，所以标题留空。
 * @param {string} url
 * @returns {void}
 */
function openBrowser(url) {
  const safe = String(url).replace(/"/g, '');
  let command = `xdg-open "${safe}"`;
  if (process.platform === 'win32') command = `start "" "${safe}"`;
  if (process.platform === 'darwin') command = `open "${safe}"`;
  exec(command, { windowsHide: true }, () => {});
}

/**
 * 把请求路径解析成 dist 里的文件。目录补 index.html。越界路径返回 null。
 * @param {string} urlPath
 * @returns {string|null}
 */
function resolveFile(urlPath) {
  let pathname = '/';
  try {
    pathname = decodeURIComponent(urlPath.split('?')[0]);
  } catch (err) {
    return null;
  }
  const target = path.resolve(distDir, `.${pathname}`);
  const relative = path.relative(distDir, target);
  if (relative.startsWith('..') || path.isAbsolute(relative)) return null;
  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    return path.join(target, 'index.html');
  }
  if (fs.existsSync(target) && fs.statSync(target).isFile()) return target;
  const asDirectory = path.join(target, 'index.html');
  if (fs.existsSync(asDirectory)) return asDirectory;
  return null;
}

/**
 * 提供 dist 目录。找不到页面时返回生成的 404。
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @returns {void}
 */
function serve(req, res) {
  const file = resolveFile(req.url || '/');
  const fallback = path.join(distDir, '404.html');
  const actual = file && fs.existsSync(file) ? file : fallback;
  const status = actual === fallback ? 404 : 200;
  const body = fs.readFileSync(actual);
  res.writeHead(status, { 'content-type': types[path.extname(actual)] || 'application/octet-stream' });
  res.end(body);
}

/**
 * 内容或样式变化后重新生成。连续保存只构建一次。
 * @returns {void}
 */
function watch() {
  let timer = null;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        build();
      } catch (err) {
        console.error(err.message);
      }
    }, 150);
  };
  for (const dir of ['content', 'public']) {
    fs.watch(path.join(__dirname, '..', dir), { recursive: true }, schedule);
  }
}

build();

const server = http.createServer(serve);
server.listen(port, () => {
  const home = `http://localhost:${port}`;
  console.log(`预览已启动：${home}`);
  openBrowser(home);
  watch();
});

server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `${port} 端口已被占用。先停掉原来的 npm start。` : err.message);
  process.exit(1);
});
