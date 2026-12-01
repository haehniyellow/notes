/**
 * 把标题整理成 URL slug。
 * 顺序：trim → 小写 → 空白变 '-' → 只保留数字、字母、下划线、中文和 '-'
 * → 压缩连续 '-' → 去掉首尾 '-' → 最长 80。
 * 结果为空时用 post-时间戳。
 * @param {string} input 原始标题或自定义 slug
 * @returns {string}
 */
function slugify(input) {
  const slug = String(input || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^0-9a-z_\u4e00-\u9fff-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

  if (!slug) return `post-${Date.now()}`;
  return slug;
}

/**
 * 生成不冲突的 slug。base 可用就用 base，否则试 base-2、base-3…
 * @param {string} base 首选 slug
 * @param {(slug: string) => boolean} isTaken 返回 true 表示已被占用
 * @returns {string}
 */
function uniqueSlug(base, isTaken) {
  if (!isTaken(base)) return base;
  let n = 2;
  while (isTaken(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

module.exports = { slugify, uniqueSlug };
