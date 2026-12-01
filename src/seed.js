const db = require('./db');
const userModel = require('./models/user');
const categoryModel = require('./models/category');
const postModel = require('./models/post');
const commentModel = require('./models/comment');

const ARTICLES = [
  {
    title: '从一张白纸到一份手记',
    category: '手记',
    excerpt: '先把能用的骨架搭起来：文章能写、能改、能发出去。其余的装饰以后再说。',
    content: `先把能用的骨架搭起来。页面、数据和后台先连上，装饰可以以后再补。

## 为什么是 SQLite

这份手记一次只有一个人在写。单文件数据库够用，备份就是复制 \`data/blog.db\`，也不必再起一个数据库进程。

文章、评论和站点设置都落在同一个文件里。启动时自动建表；库是空的，再写入示例。

## 先能写，再能发

草稿和已发布分开。前台只读已发布的文章。评论先进入待审，通过之后才出现在正文下面。

想改站名、简介或关于页，去后台的设置里保存即可。`,
  },
  {
    title: 'Express 路由怎么拆才不乱',
    category: '工程',
    excerpt: '前台、登录、后台三组路由分开。页面要的数据放在 model 里，路由只负责校验和跳转。',
    content: `路由一多，最容易把查询和页面揉在一起。这里拆成三组，后面改起来才知道该看哪一个文件。

## 三组路由

前台负责读已发布的内容。登录只处理会话。后台全部挂在登录守卫后面，未登录的请求会先去登录页。

## 数据留在 model

分类名、作者和已通过的评论数，在查询文章时一并取出。路由只做校验、跳转和选择模板。

模板拿到的是已经转好的 HTML，不再自己解析 Markdown。`,
  },
  {
    title: '后台要解决的三件小事',
    category: '后台',
    excerpt: '草稿与发布、评论审核、站点文案。这三件事做完，博客就能自己养活自己。',
    content: `博客要自己转起来，后台至少得办成三件事。

## 草稿与发布

写的时候先存草稿。准备好了再改成发布。从已发布改回草稿时，原来的发布时间留着，归档所在的月份不会跳。

## 评论审核

访客提交的评论一律待审。后台可以标成通过、待审或垃圾，也可以直接删掉。

## 站点文案

站名、副标题和关于页都在设置里。保存之后，前台下一次打开就会用新的文案。`,
  },
];

/**
 * 把日期平移若干天，用来给示例文章拉开发布时间。
 * @param {number} days 负数表示更早
 * @returns {Date}
 */
function shiftDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

/**
 * 文章表为空时写入 3 个分类、3 篇已发布示例和 1 条待审评论。
 * 没有用户时直接返回，不创建管理员。
 * @returns {void}
 */
function seedIfEmpty() {
  if (userModel.count() === 0) return;
  if (postModel.count() > 0) return;

  const run = db.transaction(() => {
    if (postModel.count() > 0) return;
    const author = userModel.first();
    if (!author) return;

    const categories = {};
    for (const name of ['手记', '工程', '后台']) {
      categories[name] = categoryModel.findByName(name) || categoryModel.create(name);
    }

    const posts = [];
    for (let i = ARTICLES.length - 1; i >= 0; i -= 1) {
      const article = ARTICLES[i];
      posts[i] = postModel.create({
        title: article.title,
        excerpt: article.excerpt,
        content: article.content,
        status: 'published',
        category_id: categories[article.category].id,
      }, author.id);
    }

    postModel.setPublishedAt(posts[0].id, postModel.nowStamp());
    postModel.setPublishedAt(posts[1].id, postModel.nowStamp(shiftDays(-1)));
    postModel.setPublishedAt(posts[2].id, postModel.nowStamp(shiftDays(-2)));

    commentModel.create({
      postId: posts[0].id,
      authorName: '路过的读者',
      authorEmail: '',
      content: '结构很清楚。下一步最想看的是评论审核怎么用。',
    });
  });

  run();
}

if (require.main === module) seedIfEmpty();

module.exports = { seedIfEmpty };
