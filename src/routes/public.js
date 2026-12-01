const express = require('express');
const postModel = require('../models/post');
const categoryModel = require('../models/category');
const commentModel = require('../models/comment');

const router = express.Router();

/**
 * 列表页顶部筛选标签需要的数据：全部分类和已发布总数。
 * @returns {{ categories: object[], totalPublished: number }}
 */
function listing() {
  return {
    categories: categoryModel.list(),
    totalPublished: postModel.stats().published,
  };
}

/**
 * 渲染 404 页面。
 * @param {import('express').Response} res
 * @returns {void}
 */
function renderNotFound(res) {
  res.status(404).render('pages/not-found', { title: '未找到' });
}

router.get('/', (req, res) => {
  const result = postModel.listPublished({ page: req.query.page, perPage: 8 });
  res.render('pages/home', {
    title: '首页',
    heading: res.locals.site.site_name,
    lead: res.locals.site.site_tagline,
    posts: result.posts,
    pagination: result.pagination,
    ...listing(),
    activeCategory: '',
    q: '',
    query: req.query,
    emptyTitle: '这贴还没开封',
    emptyHint: '还没有已发布的文章。',
    emptyLink: { href: '/admin/login', label: '去后台写一篇' },
  });
});

router.get('/archive', (req, res) => {
  const groups = postModel.archive();
  res.render('pages/archive', {
    title: '归档',
    groups,
    total: groups.reduce((sum, group) => sum + group.posts.length, 0),
    ...listing(),
    activeCategory: null,
    q: '',
  });
});

router.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  const shared = {
    title: '搜索',
    heading: '搜索',
    ...listing(),
    activeCategory: null,
    q,
    query: req.query,
    emptyLink: null,
  };

  if (!q) {
    res.render('pages/home', {
      ...shared,
      lead: '',
      posts: [],
      pagination: null,
      emptyTitle: '想找点什么',
      emptyHint: '输入关键字后再搜索。',
    });
    return;
  }

  const result = postModel.listPublished({ page: req.query.page, perPage: 10, q });
  res.render('pages/home', {
    ...shared,
    lead: `「${q}」共 ${result.pagination.total} 篇`,
    posts: result.posts,
    pagination: result.pagination,
    emptyTitle: '没有找到',
    emptyHint: '换个关键字试试。',
  });
});

router.get('/category/:slug', (req, res) => {
  const category = categoryModel.findBySlug(req.params.slug);
  if (!category) {
    renderNotFound(res);
    return;
  }
  const result = postModel.listPublished({
    page: req.query.page,
    perPage: 10,
    categoryId: category.id,
  });
  res.render('pages/home', {
    title: category.name,
    heading: category.name,
    lead: `共 ${result.pagination.total} 篇`,
    posts: result.posts,
    pagination: result.pagination,
    ...listing(),
    activeCategory: category.slug,
    q: '',
    query: req.query,
    emptyTitle: '这里还是空的',
    emptyHint: '这个分类下还没有已发布的文章。',
    emptyLink: null,
  });
});

router.get('/about', (req, res) => {
  res.render('pages/about', { title: '关于' });
});

router.get('/posts/:slug', (req, res) => {
  const post = postModel.findPublishedBySlug(req.params.slug);
  if (!post) {
    renderNotFound(res);
    return;
  }
  res.render('pages/post', {
    title: post.title,
    post,
    comments: commentModel.listApproved(post.id),
  });
});

router.post('/posts/:slug/comments', (req, res) => {
  const post = postModel.findPublishedBySlug(req.params.slug);
  if (!post) {
    renderNotFound(res);
    return;
  }
  try {
    commentModel.create({
      postId: post.id,
      authorName: req.body.author_name,
      authorEmail: req.body.author_email,
      content: req.body.content,
    });
    req.flash('ok', '评论已提交，通过审核后会显示在文章下方。');
  } catch (err) {
    req.flash('error', err.message);
  }
  const target = `/posts/${encodeURIComponent(post.slug)}#comments`;
  req.session.save(() => res.redirect(target));
});

module.exports = router;
