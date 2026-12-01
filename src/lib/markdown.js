const { marked } = require('marked');
const sanitizeHtml = require('sanitize-html');

marked.use({
  gfm: true,
  breaks: true,
});

const sanitizeOptions = {
  allowedTags: [
    'p', 'br', 'hr', 'blockquote', 'pre', 'code', 'em', 'strong', 'a',
    'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'img',
    'table', 'thead', 'tbody', 'tr', 'th', 'td',
  ],
  allowedAttributes: {
    a: ['href', 'title', 'rel', 'target'],
    img: ['src', 'alt', 'title'],
    code: ['class'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
};

/**
 * 把 Markdown 转成消毒后的 HTML。不允许 h1，文章标题由页面单独渲染。
 * @param {string} source Markdown 原文
 * @returns {string}
 */
function renderMarkdown(source) {
  const raw = marked.parse(String(source || ''), { async: false });
  return sanitizeHtml(raw, sanitizeOptions);
}

module.exports = { renderMarkdown };
