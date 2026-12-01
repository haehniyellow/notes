/**
 * 一次性消息。本次请求先读出上一跳留下的消息，再清空。
 * 同一请求里写入后立刻渲染看不到，需要配合重定向。
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {void}
 */
function flash(req, res, next) {
  const stored = req.session && Array.isArray(req.session.flash) ? req.session.flash : [];
  res.locals.flash = stored.slice();
  if (req.session && stored.length) req.session.flash = [];

  /**
   * @param {'ok'|'error'|'info'} type
   * @param {string} message
   * @returns {void}
   */
  req.flash = (type, message) => {
    if (!req.session) return;
    if (!Array.isArray(req.session.flash)) req.session.flash = [];
    req.session.flash.push({ type, message });
  };

  next();
}

module.exports = flash;
