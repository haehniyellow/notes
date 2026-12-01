const express = require('express');
const userModel = require('../models/user');
const { redirectIfAuthed } = require('../middleware/auth');

const router = express.Router();

/**
 * 只接受站内相对路径，避免登录后被带去外部地址。
 * @param {string} url
 * @returns {string}
 */
function safeReturn(url) {
  if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) return url;
  return '/admin';
}

router.get('/login', redirectIfAuthed, (req, res) => {
  res.render('admin/login', { title: '登录', bodyClass: 'auth' });
});

router.post('/login', (req, res) => {
  const user = userModel.verify(req.body.username, req.body.password);
  if (!user) {
    req.flash('error', '用户名或密码不对。');
    req.session.save(() => res.redirect('/admin/login'));
    return;
  }
  req.session.user = {
    id: user.id,
    username: user.username,
    displayName: user.display_name,
  };
  const dest = safeReturn(req.session.returnTo);
  delete req.session.returnTo;
  req.session.save(() => res.redirect(dest));
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/admin/login');
  });
});

module.exports = router;
