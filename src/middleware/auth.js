/**
 * 未登录访问后台时记住来路，并转到登录页。
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
function requireAuth(req, res, next) {
  if (req.session && req.session.user) {
    next();
    return;
  }
  req.session.returnTo = req.originalUrl;
  req.session.save(() => res.redirect('/admin/login'));
}

/**
 * 已登录用户不再停留在登录页。
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
function redirectIfAuthed(req, res, next) {
  if (req.session && req.session.user) {
    res.redirect('/admin');
    return;
  }
  next();
}

module.exports = { requireAuth, redirectIfAuthed };
