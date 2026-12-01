(function () {
  var KEY = 'wantong-theme';
  var root = document.documentElement;
  var media = window.matchMedia('(prefers-color-scheme: dark)');

  /**
   * 读取访客手动选过的主题。没选过或存储不可用时返回 null。
   * @returns {'light'|'dark'|null}
   */
  function stored() {
    try {
      var value = window.localStorage.getItem(KEY);
      return value === 'light' || value === 'dark' ? value : null;
    } catch (err) {
      return null;
    }
  }

  /**
   * 把主题写到 html 元素上，样式表据此切换颜色变量。
   * @param {'light'|'dark'} theme
   * @returns {void}
   */
  function apply(theme) {
    root.setAttribute('data-theme', theme);
  }

  /**
   * 在明暗之间切换，并记住这次选择。
   * @returns {void}
   */
  function toggle() {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    apply(next);
    try {
      window.localStorage.setItem(KEY, next);
    } catch (err) {
      // 存储不可用时只在本页生效
    }
  }

  // 这个脚本在 head 里加载，页面第一次绘制前主题就已经定好
  apply(stored() || (media.matches ? 'dark' : 'light'));

  media.addEventListener('change', function (event) {
    if (!stored()) apply(event.matches ? 'dark' : 'light');
  });

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-theme-toggle]').forEach(function (button) {
      button.addEventListener('click', toggle);
    });
  });
})();
