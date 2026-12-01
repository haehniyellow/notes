const path = require('path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const morgan = require('morgan');
const config = require('./config');
const flash = require('./middleware/flash');
const settingModel = require('./models/setting');
const publicRoutes = require('./routes/public');
const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');

const app = express();
const root = path.join(__dirname, '..');

app.set('view engine', 'ejs');
app.set('views', path.join(root, 'views'));
app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      styleSrc: ["'self'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      scriptSrc: ["'self'"],
    },
  },
}));

app.use(morgan('dev'));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(root, 'public')));

app.use(session({
  name: 'wantong.sid',
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: 'auto',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  },
}));

app.use(flash);

app.use((req, res, next) => {
  res.locals.currentUser = (req.session && req.session.user) || null;
  res.locals.site = settingModel.getAll();
  res.locals.currentPath = req.path;
  next();
});

/**
 * 取时间字符串的日期部分。
 * @param {string} value
 * @returns {string}
 */
app.locals.formatDate = function formatDate(value) {
  return String(value || '').slice(0, 10);
};

/**
 * 取到分钟，YYYY-MM-DD HH:mm。
 * @param {string} value
 * @returns {string}
 */
app.locals.formatDateTime = function formatDateTime(value) {
  return String(value || '').slice(0, 16);
};

/**
 * 把 2026-10 格式化成「2026 年 10 月」。不是这种格式时原样返回。
 * @param {string} value
 * @returns {string}
 */
app.locals.formatMonth = function formatMonth(value) {
  const matched = String(value || '').match(/^(\d{4})-(\d{2})/);
  if (!matched) return String(value || '');
  return `${matched[1]} 年 ${Number(matched[2])} 月`;
};

/**
 * 保留原查询参数，只覆盖 page。
 * @param {object} query
 * @param {number} page
 * @returns {string}
 */
app.locals.pageUrl = function pageUrl(query, page) {
  const params = new URLSearchParams();
  if (query && typeof query === 'object') {
    for (const [key, value] of Object.entries(query)) {
      if (key === 'page' || value === undefined || value === null) continue;
      params.set(key, String(value));
    }
  }
  params.set('page', String(page));
  return `?${params.toString()}`;
};

/**
 * 文章和评论状态的中文名。
 * @param {string} status
 * @returns {string}
 */
app.locals.statusLabel = function statusLabel(status) {
  const labels = {
    draft: '草稿',
    published: '已发布',
    pending: '待审',
    approved: '已通过',
    spam: '垃圾',
  };
  return labels[status] || status;
};

/**
 * 状态徽标的样式类。草稿用默认灰色。
 * @param {string} status
 * @returns {string}
 */
app.locals.statusBadge = function statusBadge(status) {
  const classes = {
    published: 'badge-ok',
    approved: 'badge-ok',
    pending: 'badge-warn',
    spam: 'badge-bad',
  };
  return classes[status] || '';
};

app.use('/', publicRoutes);
app.use('/admin', authRoutes);
app.use('/admin', adminRoutes);

app.use((req, res) => {
  res.status(404).render('pages/not-found', { title: '未找到' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).type('text/plain').send('服务器出错了。');
});

module.exports = app;
