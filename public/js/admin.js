(function () {
  document.querySelectorAll('form[data-confirm]').forEach(function (form) {
    form.addEventListener('submit', function (event) {
      var message = form.getAttribute('data-confirm') || '确定继续？';
      if (!window.confirm(message)) event.preventDefault();
    });
  });

  var editor = document.querySelector('#post-form .editor');
  if (!editor) return;

  var textarea = editor.querySelector('textarea');
  var preview = editor.querySelector('#preview');
  var tabs = editor.querySelectorAll('[data-view-tab]');
  var timer = null;
  var latest = 0;

  /**
   * 让右栏滚到和左栏相同的比例位置。
   * @returns {void}
   */
  function syncScroll() {
    var range = textarea.scrollHeight - textarea.clientHeight;
    var ratio = range > 0 ? textarea.scrollTop / range : 0;
    preview.scrollTop = ratio * (preview.scrollHeight - preview.clientHeight);
  }

  /**
   * 把当前正文交给服务端转成消毒后的 HTML，再写进右栏。
   * 只采用最后一次请求的结果，避免慢的响应盖掉新的内容。
   * @returns {void}
   */
  function render() {
    var ticket = ++latest;
    var body = new URLSearchParams();
    body.set('content', textarea.value);
    fetch('/admin/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    }).then(function (res) {
      if (!res.ok) throw new Error('preview failed');
      return res.json();
    }).then(function (data) {
      if (ticket !== latest) return;
      preview.innerHTML = data.html || '';
      syncScroll();
    }).catch(function () {
      if (ticket !== latest) return;
      preview.textContent = '预览失败。登录可能已过期，刷新页面后再试。';
    });
  }

  /**
   * 输入停顿 300 毫秒后再刷新预览。
   * @returns {void}
   */
  function schedule() {
    window.clearTimeout(timer);
    timer = window.setTimeout(render, 300);
  }

  /**
   * 窄屏下在撰写和预览之间切换。宽屏两栏同时显示，这个状态不起作用。
   * @param {'write'|'preview'} view
   * @returns {void}
   */
  function setView(view) {
    editor.setAttribute('data-view', view);
    tabs.forEach(function (tab) {
      tab.classList.toggle('is-on', tab.getAttribute('data-view-tab') === view);
    });
  }

  textarea.addEventListener('input', schedule);
  textarea.addEventListener('scroll', syncScroll);
  // 正文为空时浏览器要聚焦输入框，先切回撰写，保证它是可见的
  textarea.addEventListener('invalid', function () {
    setView('write');
  });

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      setView(tab.getAttribute('data-view-tab'));
    });
  });

  render();
})();
