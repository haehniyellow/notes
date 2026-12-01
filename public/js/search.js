(function () {
  var results = document.querySelector('#search-results');
  var empty = document.querySelector('#search-empty');
  var emptyTitle = document.querySelector('#search-empty-title');
  var emptyHint = document.querySelector('#search-empty-hint');
  var lead = document.querySelector('#search-lead');
  var input = document.querySelector('.search input[name="q"]');
  if (!results || !empty) return;

  var params = new URLSearchParams(window.location.search);
  var q = (params.get('q') || '').trim();
  if (input) input.value = q;

  var cards = Array.prototype.slice.call(results.querySelectorAll('article'));

  /**
   * 按关键字显示或藏起文章卡片。空关键字只显示提示。
   * @param {string} keyword
   * @returns {void}
   */
  function apply(keyword) {
    var needle = keyword.toLowerCase();
    var count = 0;
    cards.forEach(function (card) {
      var hay = (card.getAttribute('data-search') || '').toLowerCase();
      var show = needle !== '' && hay.indexOf(needle) !== -1;
      card.hidden = !show;
      if (show) count += 1;
    });

    var hasQuery = needle !== '';
    var found = count > 0;
    results.hidden = !found;
    empty.hidden = found;
    if (lead) lead.textContent = hasQuery ? '「' + keyword + '」共 ' + count + ' 篇' : '';
    if (!hasQuery) {
      emptyTitle.textContent = '想找点什么';
      emptyHint.textContent = '输入关键字后再搜索。';
    } else if (!found) {
      emptyTitle.textContent = '没有找到';
      emptyHint.textContent = '换个关键字试试。';
    }
  }

  apply(q);
})();
