/* Motor das cenas animadas. Uma cena e uma funcao registrada por nome e
   montada dentro de <figure class="scene" data-scene="nome">. */
(function () {
  'use strict';

  var registry = {};
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STOP = {};

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(label, onClick, cls) {
    var b = el('button', 'sc-btn' + (cls ? ' ' + cls : ''), label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  function mount(figure) {
    var setup = registry[figure.getAttribute('data-scene')];
    if (!setup || figure.dataset.mounted) return;
    figure.dataset.mounted = '1';

    var lang = (document.documentElement.lang || 'pt').slice(0, 2) === 'en' ? 'en' : 'pt';
    var stage = el('div', 'sc-stage');
    var caption = figure.querySelector('figcaption');
    figure.insertBefore(stage, caption);

    var visible = false;
    var generation = 0;

    function start() {
      var mine = ++generation;
      stage.textContent = '';

      // Espera que so avanca com a cena na tela. Um restart cancela as antigas.
      function sleep(ms) {
        if (reduced) return Promise.resolve();
        return new Promise(function (resolve, reject) {
          var left = ms;
          var last = performance.now();
          function tick(now) {
            if (mine !== generation) return reject(STOP);
            if (visible) left -= Math.min(now - last, 100);
            last = now;
            if (left <= 0) resolve();
            else requestAnimationFrame(tick);
          }
          requestAnimationFrame(tick);
        });
      }

      function play(fn) {
        fn().catch(function (error) {
          if (error !== STOP) console.error(error);
        });
      }

      setup({
        stage: stage,
        lang: lang,
        reduced: reduced,
        el: el,
        button: button,
        sleep: sleep,
        play: play,
        restart: start
      });
    }

    start();

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
      }, { threshold: 0.25 }).observe(figure);
    } else {
      visible = true;
    }
  }

  window.HCScenes = {
    register: function (name, setup) {
      registry[name] = setup;
      document.querySelectorAll('figure.scene[data-scene="' + name + '"]').forEach(mount);
    }
  };
})();
