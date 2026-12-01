/**
 * 计算分页。总页数至少为 1，请求页码会被夹在有效范围内。
 * @param {number|string} page 请求页码
 * @param {number} total 总条数
 * @param {number} perPage 每页条数
 * @returns {{ page: number, pages: number, perPage: number, offset: number, total: number }}
 */
function paginate(page, total, perPage) {
  const count = Number(total) || 0;
  const size = Number(perPage) || 1;
  const pages = Math.max(1, Math.ceil(count / size));
  let current = Number(page) || 1;
  if (current < 1) current = 1;
  if (current > pages) current = pages;
  const offset = (current - 1) * size;
  return { page: current, pages, perPage: size, offset, total: count };
}

module.exports = { paginate };
