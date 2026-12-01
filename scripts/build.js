const fs = require('fs');
const path = require('path');
const { renderMarkdown } = require('./markdown');

const root = path.join(__dirname, '..');
const contentDir = path.join(root, 'content');
const postsDir = path.join(contentDir, 'posts');
const distDir = path.join(root, 'dist');
const publicDir = path.join(root, 'public');
const HOME_PAGE_SIZE = 8;
const CATEGORY_PAGE_SIZE = 10;

/**
 * 转义要放进 HTML 文本或属性的字符串。
 * @param {unknown} value
 * @returns {string}
 */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 估算阅读时长。去掉空白和 Markdown 标记后按每分钟 400 字算，至少 1 分钟。
 * @param {string} content Markdown 原文
 * @returns {number}
 */
function readingMinutes(content) {
  const chars = String(content || '').replace(/[\s#*`>\-_[\]()!~|]/g, '').length;
  return Math.max(1, Math.round(chars / 400));
}

/**
 * 把 2026-11 格式化成「2026 年 11 月」。
 * @param {string} value
 * @returns {string}
 */
function formatMonth(value) {
  const matched = String(value || '').match(/^(\d{4})-(\d{2})/);
  if (!matched) return String(value || '');
  return `${matched[1]} 年 ${Number(matched[2])} 月`;
}

/**
 * 读取站点名称、简介和分类顺序。
 * @returns {{ name: string, tagline: string, categoryOrder: string[] }}
 */
function readSite() {
  const file = path.join(contentDir, 'site.json');
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  return {
    name: String(raw.name || '万通筋骨贴'),
    tagline: String(raw.tagline || ''),
    categoryOrder: Array.isArray(raw.categoryOrder) ? raw.categoryOrder.map(String) : [],
  };
}

/**
 * 解析笔记顶部的简单前言。只认 `key: value` 这种单行字段。
 * @param {string} raw 文件全文
 * @returns {{ data: Record<string, string>, body: string }}
 */
function parseFrontmatter(raw) {
  const matched = String(raw).match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!matched) return { data: {}, body: String(raw) };
  const data = {};
  for (const line of matched[1].split(/\r?\n/)) {
    const field = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!field) continue;
    let value = field[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"'))
      || (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    data[field[1]] = value;
  }
  return { data, body: matched[2] };
}

/**
 * 确认一段路径片段不会逃出输出目录。
 * @param {string} slug
 * @param {string} file 出错时用来指出来源
 * @returns {string}
 */
function safeSlug(slug, file) {
  const value = String(slug || '').trim();
  if (!value || value.includes('/') || value.includes('\\') || value.includes('..')) {
    throw new Error(`${file} 的 slug 不能包含斜杠或 ..`);
  }
  return value;
}

/**
 * 读取 content/posts 下的全部笔记，按日期从新到旧排列。
 * @returns {object[]}
 */
function readPosts() {
  if (!fs.existsSync(postsDir)) return [];
  const files = fs.readdirSync(postsDir).filter((name) => name.endsWith('.md'));
  return files.map((name) => {
    const file = path.join(postsDir, name);
    const { data, body } = parseFrontmatter(fs.readFileSync(file, 'utf8'));
    const slug = safeSlug(data.slug || name.replace(/\.md$/, ''), name);
    if (!data.title) throw new Error(`${name} 缺少 title`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date || '')) {
      throw new Error(`${name} 的 date 需要写成 YYYY-MM-DD`);
    }
    const content = body.replace(/^\n/, '');
    return {
      title: data.title,
      slug,
      date: data.date,
      category: data.category || '',
      excerpt: data.excerpt || '',
      content,
      html: renderMarkdown(content),
      minutes: readingMinutes(content),
      search: `${data.title}\n${data.excerpt || ''}\n${content}`.replace(/\s+/g, ' ').trim(),
    };
  }).sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'zh'));
}

/**
 * 按站点里声明的顺序排列有笔记的分类。没声明的分类排在后面。
 * @param {object[]} posts
 * @param {string[]} order
 * @returns {{ name: string, count: number }[]}
 */
function categoriesOf(posts, order) {
  const counts = new Map();
  for (const post of posts) {
    if (!post.category) continue;
    counts.set(post.category, (counts.get(post.category) || 0) + 1);
  }
  const names = [...counts.keys()].sort((a, b) => {
    const ai = order.indexOf(a);
    const bi = order.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b, 'zh');
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
  return names.map((name) => ({ name, count: counts.get(name) }));
}

/**
 * 切出一页。页码超出范围时收回到最后一页。
 * @param {object[]} items
 * @param {number} page
 * @param {number} perPage
 * @returns {{ items: object[], page: number, pages: number, total: number }}
 */
function paginate(items, page, perPage) {
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(Math.max(page, 1), pages);
  const start = (current - 1) * perPage;
  return {
    items: items.slice(start, start + perPage),
    page: current,
    pages,
    total: items.length,
  };
}

/**
 * 第 1 页用栏目本身的地址，其后用 /page/N/。
 * @param {string} base 以 / 结尾，首页是 /
 * @param {number} page
 * @returns {string}
 */
function pageHref(base, page) {
  if (page <= 1) return base;
  return base === '/' ? `/page/${page}/` : `${base}page/${page}/`;
}

/**
 * 页头。首页、搜索和分类都高亮「首页」。
 * @param {string} siteName
 * @param {string} current
 * @returns {string}
 */
function renderNav(siteName, current) {
  const onList = current === '/' || current.startsWith('/search') || current.startsWith('/category/');
  const item = (href, label, on) => `<a href="${href}" class="${on ? 'is-on' : ''}">${label}</a>`;
  return `<header class="top">
  <div class="top-inner">
    <a class="brand" href="/"><span class="brand-name">${escapeHtml(siteName)}</span></a>
    <nav class="nav" aria-label="主导航">
      ${item('/', '首页', onList)}
      ${item('/archive/', '归档', current.startsWith('/archive'))}
      ${item('/about/', '关于', current.startsWith('/about'))}
      <button type="button" class="theme-toggle" data-theme-toggle aria-label="切换明暗主题" title="切换明暗主题">
        <svg class="icon-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
        <svg class="icon-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
      </button>
    </nav>
  </div>
</header>`;
}

/**
 * 页脚。
 * @param {{ name: string, tagline: string }} site
 * @returns {string}
 */
function renderFooter(site) {
  const tagline = site.tagline ? `<span>${escapeHtml(site.tagline)}</span>` : '';
  return `<footer class="foot">
  <div class="foot-inner">
    <div><strong>${escapeHtml(site.name)}</strong>${tagline}</div>
    <nav aria-label="页脚导航">
      <a href="/">首页</a>
      <a href="/archive/">归档</a>
      <a href="/about/">关于</a>
    </nav>
  </div>
</footer>`;
}

/**
 * 分类标签和搜索框。active 为 null 时不点亮任何标签。
 * @param {{ name: string, count: number }[]} categories
 * @param {number} total
 * @param {string|null} active
 * @param {string} q
 * @returns {string}
 */
function renderFilters(categories, total, active, q) {
  const chips = categories.map((category) => {
    const on = active === category.name ? ' is-on' : '';
    const href = `/category/${encodeURIComponent(category.name)}/`;
    return `<a class="chip${on}" href="${href}">${escapeHtml(category.name)}<span>${category.count}</span></a>`;
  }).join('\n    ');
  const allOn = active === '' ? ' is-on' : '';
  return `<div class="toolbar">
  <nav class="chips" aria-label="分类">
    <a class="chip${allOn}" href="/">全部<span>${total}</span></a>
    ${chips}
  </nav>
  <form class="search" action="/search/" method="get" role="search">
    <input type="search" name="q" value="${escapeHtml(q)}" placeholder="搜索文章" aria-label="搜索文章">
    <button type="submit" aria-label="搜索">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
    </button>
  </form>
</div>`;
}

/**
 * 一篇文章的卡片。搜索页先藏起来，等关键字匹配后再显示。
 * @param {object} post
 * @param {boolean} [concealed]
 * @returns {string}
 */
function renderCard(post, concealed = false) {
  const excerpt = post.excerpt ? `<p class="post-card-excerpt">${escapeHtml(post.excerpt)}</p>` : '';
  const category = post.category ? `<span>${escapeHtml(post.category)}</span>` : '';
  const href = `/posts/${encodeURIComponent(post.slug)}/`;
  const hidden = concealed ? ' hidden' : '';
  return `<article class="post-card"${hidden} data-search="${escapeHtml(post.search)}">
  <div class="post-card-body">
    <h2><a href="${href}">${escapeHtml(post.title)}</a></h2>
    ${excerpt}
    <p class="post-meta">
      <time datetime="${post.date}">${post.date}</time>
      <span>${post.minutes} 分钟读完</span>
      ${category}
    </p>
  </div>
</article>`;
}

/**
 * 上一页、下一页。只有一页时不输出。
 * @param {string} base
 * @param {{ page: number, pages: number }} pagination
 * @returns {string}
 */
function renderPager(base, pagination) {
  if (!pagination || pagination.pages <= 1) return '';
  const prev = pagination.page > 1
    ? `<a class="btn btn-ghost btn-sm" href="${pageHref(base, pagination.page - 1)}">上一页</a>`
    : '';
  const next = pagination.page < pagination.pages
    ? `<a class="btn btn-ghost btn-sm" href="${pageHref(base, pagination.page + 1)}">下一页</a>`
    : '';
  return `<nav class="pager" aria-label="分页">${prev}<span>${pagination.page} / ${pagination.pages}</span>${next}</nav>`;
}

/**
 * 套上全站共有的头部、导航和页脚。
 * @param {{ site: { name: string, tagline: string }, title: string, current: string, main: string, extraScript?: string }} page
 * @returns {string}
 */
function layout(page) {
  const script = page.extraScript ? `\n  <script src="${page.extraScript}"></script>` : '';
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>${escapeHtml(page.title)} · ${escapeHtml(page.site.name)}</title>
  <link rel="stylesheet" href="/css/app.css">
  <script src="/js/site.js"></script>
</head>
<body class="site">
${renderNav(page.site.name, page.current)}
${page.main}
${renderFooter(page.site)}${script}
</body>
</html>
`;
}

/**
 * 列表页：标题、筛选、卡片或空状态、分页。
 * @param {object} options
 * @returns {string}
 */
function renderListing(options) {
  const lead = options.lead ? `<p>${escapeHtml(options.lead)}</p>` : '';
  const body = options.posts.length
    ? `<div class="post-cards">${options.posts.map((post) => renderCard(post)).join('\n')}</div>`
    : `<section class="empty"><h2>${escapeHtml(options.emptyTitle)}</h2><p>${escapeHtml(options.emptyHint)}</p></section>`;
  return layout({
    site: options.site,
    title: options.title,
    current: options.current,
    main: `<main class="wrap">
  <header class="intro"><h1>${escapeHtml(options.heading)}</h1>${lead}</header>
  ${options.filters}
  ${body}
  ${renderPager(options.base, options.pagination)}
</main>`,
  });
}

/**
 * 把生成的页面写到 dist。rel 使用正斜杠。
 * @param {string} rel
 * @param {string} html
 * @returns {void}
 */
function writePage(rel, html) {
  const file = path.join(distDir, ...rel.split('/'));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

/**
 * 生成一个栏目的每一页。
 * @param {object} options
 * @returns {void}
 */
function writePagedListing(options) {
  const pageCount = Math.max(1, Math.ceil(options.posts.length / options.perPage));
  for (let page = 1; page <= pageCount; page += 1) {
    const pagination = paginate(options.posts, page, options.perPage);
    const html = renderListing({ ...options, posts: pagination.items, pagination });
    const rel = page === 1 ? options.firstFile : `${options.restDir}/page/${page}/index.html`;
    writePage(rel, html);
  }
}

/**
 * 清空 dist，再根据 content 和 public 生成整个静态站点。
 * @returns {void}
 */
function build() {
  const site = readSite();
  const posts = readPosts();
  const categories = categoriesOf(posts, site.categoryOrder);
  const filters = (active, q) => renderFilters(categories, posts.length, active, q);

  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  writePagedListing({
    site,
    title: '首页',
    heading: site.name,
    lead: site.tagline,
    posts,
    perPage: HOME_PAGE_SIZE,
    current: '/',
    base: '/',
    filters: filters('', ''),
    emptyTitle: '这贴还没开封',
    emptyHint: '还没有笔记。在 content/posts 里加一篇 Markdown。',
    firstFile: 'index.html',
    restDir: '',
  });

  const groups = new Map();
  for (const post of posts) {
    const month = post.date.slice(0, 7);
    if (!groups.has(month)) groups.set(month, []);
    groups.get(month).push(post);
  }
  const archive = [...groups.entries()].map(([month, items]) => {
    const list = items.map((post) => {
      const category = post.category ? `<span class="archive-cat">${escapeHtml(post.category)}</span>` : '';
      return `<li>
            <time datetime="${post.date}">${post.date.slice(5)}</time>
            <a href="/posts/${encodeURIComponent(post.slug)}/">${escapeHtml(post.title)}</a>
            ${category}
          </li>`;
    }).join('\n');
    return `<section class="month"><h2>${formatMonth(month)}</h2><ul class="archive-list">${list}</ul></section>`;
  }).join('\n');
  const archiveEmpty = posts.length
    ? archive
    : '<section class="empty"><h2>这贴还没开封</h2><p>还没有笔记。</p></section>';
  writePage('archive/index.html', layout({
    site,
    title: '归档',
    current: '/archive/',
    main: `<main class="wrap">
  <header class="intro"><h1>归档</h1><p>共 ${posts.length} 篇</p></header>
  ${filters(null, '')}
  ${archiveEmpty}
</main>`,
  }));

  for (const category of categories) {
    const matched = posts.filter((post) => post.category === category.name);
    writePagedListing({
      site,
      title: category.name,
      heading: category.name,
      lead: `共 ${matched.length} 篇`,
      posts: matched,
      perPage: CATEGORY_PAGE_SIZE,
      current: `/category/${encodeURIComponent(category.name)}/`,
      base: `/category/${encodeURIComponent(category.name)}/`,
      filters: filters(category.name, ''),
      emptyTitle: '这里还是空的',
      emptyHint: '这个分类下还没有笔记。',
      firstFile: `category/${category.name}/index.html`,
      restDir: `category/${category.name}`,
    });
  }

  const aboutHtml = renderMarkdown(fs.readFileSync(path.join(contentDir, 'about.md'), 'utf8'));
  writePage('about/index.html', layout({
    site,
    title: '关于',
    current: '/about/',
    main: `<main class="wrap"><article class="article"><header class="article-head"><h1>关于</h1></header><div class="prose">${aboutHtml}</div></article></main>`,
  }));

  for (const post of posts) {
    const category = post.category
      ? `<span><a href="/category/${encodeURIComponent(post.category)}/">${escapeHtml(post.category)}</a></span>`
      : '';
    writePage(`posts/${post.slug}/index.html`, layout({
      site,
      title: post.title,
      current: `/posts/${encodeURIComponent(post.slug)}/`,
      main: `<main class="wrap"><article class="article">
    <header class="article-head">
      <p class="post-meta">
        <time datetime="${post.date}">${post.date}</time>
        ${category}
        <span>${post.minutes} 分钟读完</span>
      </p>
      <h1>${escapeHtml(post.title)}</h1>
      ${post.excerpt ? `<p class="article-lead">${escapeHtml(post.excerpt)}</p>` : ''}
    </header>
    <div class="prose">${post.html}</div>
  </article></main>`,
    }));
  }

  const searchCards = posts.map((post) => renderCard(post, true)).join('\n');
  writePage('search/index.html', layout({
    site,
    title: '搜索',
    current: '/search/',
    extraScript: '/js/search.js',
    main: `<main class="wrap">
  <header class="intro"><h1>搜索</h1><p id="search-lead"></p></header>
  ${filters(null, '')}
  <div class="post-cards" id="search-results">${searchCards}</div>
  <section class="empty" id="search-empty" hidden>
    <h2 id="search-empty-title">想找点什么</h2>
    <p id="search-empty-hint">输入关键字后再搜索。</p>
  </section>
</main>`,
  }));

  writePage('404.html', layout({
    site,
    title: '未找到',
    current: '',
    main: `<main class="wrap"><section class="notfound">
    <p class="notfound-code">404</p>
    <h1>这一页不在</h1>
    <p>地址可能写错了，或者这篇笔记还没写。</p>
    <a class="btn" href="/">回首页</a>
  </section></main>`,
  }));

  fs.cpSync(publicDir, distDir, { recursive: true });
  console.log(`已生成 ${posts.length} 篇笔记到 dist/`);
}

if (require.main === module) {
  build();
}

module.exports = { build };
