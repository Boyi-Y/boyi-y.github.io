// Case-study helpers: highlight the section in view in "In this project", and the before/after switch.
(function () {
  var links = [].slice.call(document.querySelectorAll('.a-toc a'));
  if (links.length && 'IntersectionObserver' in window) {
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.remove('on'); });
        var a = byId[e.target.id]; if (a) a.classList.add('on');
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    Object.keys(byId).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }
  // .ba: buttons carry data-state; every [data-s] inside the figure shows when it matches
  [].slice.call(document.querySelectorAll('.ba')).forEach(function (fig) {
    var btns = [].slice.call(fig.querySelectorAll('.ba-tabs button'));
    function set(state) {
      fig.dataset.state = state;
      btns.forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.state === state)); });
      [].slice.call(fig.querySelectorAll('[data-s]')).forEach(function (el) { el.classList.toggle('on', el.dataset.s === state); });
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { set(b.dataset.state); }); });
    set(fig.dataset.state || 'after');
  });
})();
