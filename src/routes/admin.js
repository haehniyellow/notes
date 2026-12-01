const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { renderMarkdown } = require('../lib/markdown');
const postModel = require('../models/post');
const categoryModel = require('../models/category');
const commentModel = require('../models/comment');
const settingModel = require('../models/setting');

const router = express.Router();

router.use(requireAuth);

/**
 * 从表单读出文章字段。空的分类 id 交给 model 转成 null。
 * @param {object} body
 * @returns {object}
 */
function readPost(body) {
  return {
    title: body.title,
    slug: body.slug,
    excerpt: body.excerpt,
    content: body.content,
    cover_url: body.cover_url,
    status: body.status,
    category_id: body.category_id ? body.category_id : null,
  };
}

/**
 * 回到刚才的后台筛选页。只接受 /admin 开头的地址。
 * @param {import('express').Request} req
 * @param {string} fallback
 * @returns {string}
 */
function backTo(req, fallback) {
  const referer = req.get('referer');
  if (!referer) return fallback;
  try {
    const url = new URL(referer);
    if (url.pathname.startsWith('/admin')) return `${url.pathname}${url.search}`;
  } catch (err) {
    return fallback;
  }
  return fallback;
}

/**
 * 写入提示后重定向，并等会话保存完成。
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {string} url
 * @returns {void}
 */
function go(req, res, url) {
  req.session.save(() => res.redirect(url));
}

const emptyPost = {
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  cover_url: '',
  status: 'draft',
  category_id: '',
};

router.post('/preview', (req, res) => {
  res.json({ html: renderMarkdown(req.body.content || '') });
});

router.get('/', (req, res) => {
  const postStats = postModel.stats();
  const commentStats = commentModel.counts();
  res.render('admin/dashboard', {
    title: '概览',
    stats: {
      published: postStats.published,
      draft: postStats.draft,
      pending: commentStats.pending,
      comments: commentStats.all,
    },
    recentPosts: postModel.recent(5),
    pendingComments: commentModel.pendingRecent(5),
  });
});

router.get('/posts', (req, res) => {
  const status = String(req.query.status || '');
  const q = String(req.query.q || '').trim();
  const result = postModel.listAdmin({ page: req.query.page, status, q });
  res.render('admin/posts', {
    title: '文章',
    posts: result.posts,
    pagination: result.pagination,
    status: status === 'draft' || status === 'published' ? status : '',
    q,
    query: req.query,
  });
});

router.get('/posts/new', (req, res) => {
  res.render('admin/post-form', {
    title: '新文章',
    post: emptyPost,
    categories: categoryModel.list(),
    action: '/admin/posts',
  });
});

router.post('/posts', (req, res) => {
  const input = readPost(req.body);
  if (!String(input.title || '').trim() || !String(input.content || '').trim()) {
    req.flash('error', '标题和正文不能为空');
    go(req, res, '/admin/posts/new');
    return;
  }
  try {
    const post = postModel.create(input, req.session.user.id);
    req.flash('ok', '文章已保存');
    go(req, res, `/admin/posts/${post.id}/edit`);
  } catch (err) {
    req.flash('error', err.message || '保存失败');
    go(req, res, '/admin/posts/new');
  }
});

router.get('/posts/:id/edit', (req, res) => {
  const post = postModel.findById(req.params.id);
  if (!post) {
    req.flash('error', '文章不存在');
    go(req, res, '/admin/posts');
    return;
  }
  res.render('admin/post-form', {
    title: '编辑文章',
    post,
    categories: categoryModel.list(),
    action: `/admin/posts/${post.id}`,
  });
});

router.post('/posts/:id', (req, res) => {
  const input = readPost(req.body);
  if (!String(input.title || '').trim() || !String(input.content || '').trim()) {
    req.flash('error', '标题和正文不能为空');
    go(req, res, `/admin/posts/${req.params.id}/edit`);
    return;
  }
  try {
    const post = postModel.update(req.params.id, input);
    if (!post) {
      req.flash('error', '文章不存在');
      go(req, res, '/admin/posts');
      return;
    }
    req.flash('ok', '文章已更新');
    go(req, res, `/admin/posts/${post.id}/edit`);
  } catch (err) {
    req.flash('error', err.message || '保存失败');
    go(req, res, `/admin/posts/${req.params.id}/edit`);
  }
});

router.post('/posts/:id/delete', (req, res) => {
  postModel.remove(req.params.id);
  req.flash('ok', '文章已删除');
  go(req, res, '/admin/posts');
});

router.get('/comments', (req, res) => {
  const status = String(req.query.status || '');
  const allowed = ['pending', 'approved', 'spam'];
  const current = allowed.includes(status) ? status : '';
  const result = commentModel.listAdmin({ status: current, page: req.query.page });
  res.render('admin/comments', {
    title: '评论',
    comments: result.comments,
    pagination: result.pagination,
    status: current,
    query: req.query,
  });
});

router.post('/comments/:id/status', (req, res) => {
  const status = req.body.status;
  if (!['approved', 'pending', 'spam'].includes(status)) {
    req.flash('error', '无效的评论状态');
    go(req, res, backTo(req, '/admin/comments'));
    return;
  }
  commentModel.setStatus(req.params.id, status);
  req.flash('ok', '评论状态已更新');
  go(req, res, backTo(req, '/admin/comments'));
});

router.post('/comments/:id/delete', (req, res) => {
  commentModel.remove(req.params.id);
  req.flash('ok', '评论已删除');
  go(req, res, backTo(req, '/admin/comments'));
});

router.get('/categories', (req, res) => {
  res.render('admin/categories', {
    title: '分类',
    categories: categoryModel.list(),
  });
});

router.post('/categories', (req, res) => {
  try {
    categoryModel.create(req.body.name);
    req.flash('ok', '分类已创建');
  } catch (err) {
    req.flash('error', err.message);
  }
  go(req, res, '/admin/categories');
});

router.post('/categories/:id', (req, res) => {
  try {
    const category = categoryModel.update(req.params.id, req.body.name);
    req.flash(category ? 'ok' : 'error', category ? '分类已更新' : '分类不存在');
  } catch (err) {
    req.flash('error', err.message);
  }
  go(req, res, '/admin/categories');
});

router.post('/categories/:id/delete', (req, res) => {
  categoryModel.remove(req.params.id);
  req.flash('ok', '分类已删除，文章仍保留');
  go(req, res, '/admin/categories');
});

router.get('/settings', (req, res) => {
  res.render('admin/settings', {
    title: '设置',
    settings: settingModel.getAll(),
  });
});

router.post('/settings', (req, res) => {
  settingModel.update({
    site_name: req.body.site_name,
    site_tagline: req.body.site_tagline,
    about: req.body.about,
  });
  req.flash('ok', '设置已保存');
  go(req, res, '/admin/settings');
});

module.exports = router;
