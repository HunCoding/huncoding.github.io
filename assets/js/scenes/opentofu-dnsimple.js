/* Cenas do post sobre a migracao da DNSimple para o OpenTofu. */
(function () {
  'use strict';

  var TEXT = {
    pt: {
      run: 'RODAR PLAN', rebase: 'REBASE NA MAIN', again: 'RECOMEÇAR',
      main: 'main', branch: 'branch antiga', missing: 'não existe nesta branch',
      idle: 'Esta branch foi criada antes da migração. Rode o plan.',
      gone: 'O prevent_destroy não protege o que saiu do código.',
      safe: 'Depois do rebase, a branch enxerga os três recursos.',
      names: ['bucket do state', 'chave KMS', 'identidade do runner']
    },
    en: {
      run: 'RUN PLAN', rebase: 'REBASE ON MAIN', again: 'START OVER',
      main: 'main', branch: 'old branch', missing: 'not in this branch',
      idle: 'This branch was created before the migration. Run the plan.',
      gone: 'prevent_destroy cannot protect what left the code.',
      safe: 'After the rebase, the branch sees all three resources.',
      names: ['state bucket', 'KMS key', 'runner identity']
    }
  };

  var ADDRESS = ['aws_s3_bucket.state', 'aws_kms_key.state', 'aws_iam_role.runner'];

  window.HCScenes.register('branch-destroy', function (s) {
    var t = TEXT[s.lang];
    var el = s.el;

    var cols = el('div', 'sc-cols');
    var main = el('div', 'sc-panel');
    var branch = el('div', 'sc-panel');
    main.appendChild(el('div', 'sc-title', t.main));
    branch.appendChild(el('div', 'sc-title', t.branch));

    var mainRows = [];
    var branchRows = [];
    t.names.forEach(function (name, i) {
      var a = el('div', 'sc-res is-state');
      a.appendChild(el('span', null, name));
      a.appendChild(el('span', 'sc-tag', 'prevent_destroy'));
      main.appendChild(a);
      mainRows.push(a);

      var b = el('div', 'sc-res is-missing');
      b.appendChild(el('span', null, t.missing));
      b.appendChild(el('span', 'sc-tag', ''));
      branch.appendChild(b);
      branchRows.push(b);
    });
    cols.appendChild(main);
    cols.appendChild(branch);

    var term = el('div', 'sc-term');
    var note = el('div', 'sc-note', t.idle);
    note.setAttribute('aria-live', 'polite');
    var bar = el('div', 'sc-bar');

    var run = s.button(t.run, function () { s.play(planOld); }, 'is-primary');
    var rebase = s.button(t.rebase, function () { s.play(doRebase); });
    var reset = s.button(t.again, s.restart, 'is-quiet');
    rebase.hidden = true;
    reset.hidden = true;
    bar.appendChild(run);
    bar.appendChild(rebase);
    bar.appendChild(reset);

    s.stage.appendChild(cols);
    s.stage.appendChild(term);
    s.stage.appendChild(note);
    s.stage.appendChild(bar);

    function line(text, cls) {
      var row = el('div', cls, text);
      term.appendChild(row);
      return row;
    }

    async function planOld() {
      run.hidden = true;
      term.textContent = '';
      note.textContent = '';
      line('$ tofu plan', 'sc-dim');
      for (var i = 0; i < ADDRESS.length; i++) {
        await s.sleep(550);
        line('  - ' + ADDRESS[i], 'sc-red');
        mainRows[i].classList.add('is-doomed');
        branchRows[i].classList.add('is-alarm');
      }
      await s.sleep(450);
      line('Plan: 0 to add, 0 to change, 3 to destroy.', 'sc-strong');
      note.textContent = t.gone;
      note.classList.add('is-bad');
      rebase.hidden = false;
      reset.hidden = false;
    }

    async function doRebase() {
      rebase.hidden = true;
      term.textContent = '';
      note.textContent = '';
      note.classList.remove('is-bad');
      line('$ git rebase main', 'sc-dim');
      for (var i = 0; i < ADDRESS.length; i++) {
        await s.sleep(350);
        var row = branchRows[i];
        row.className = 'sc-res is-state is-in';
        row.firstChild.textContent = t.names[i];
        row.lastChild.textContent = 'prevent_destroy';
        mainRows[i].classList.remove('is-doomed');
      }
      await s.sleep(500);
      line('$ tofu plan', 'sc-dim');
      await s.sleep(600);
      line('Plan: 0 to add, 0 to change, 0 to destroy.', 'sc-strong sc-green');
      note.textContent = t.safe;
    }
  });

  function num(n, lang) {
    return String(n).replace(/\B(?=(\d{3})+$)/g, lang === 'en' ? ',' : '.');
  }

  function box(s, cls, parent, text) {
    var node = s.el('div', cls, text);
    parent.appendChild(node);
    return node;
  }

  window.HCScenes.register('config-diff', function (s) {
    var en = s.lang === 'en';
    var rows = [
      ['TXT', 'v=spf1 -all', '"v=spf1 -all"'],
      ['AAAA', '2001:0db8:0000:0000:0000:0000:0000:0001', '2001:db8::1'],
      ['CNAME', 'app.example.com.', 'app.example.com']
    ];
    var pending = rows.length;

    var head = box(s, 'sc-diff sc-title', s.stage);
    box(s, '', head, '');
    box(s, '', head, en ? 'in the code' : 'no código');
    box(s, '', head, en ? 'the API returns' : 'a API devolve');
    box(s, '', head, '');

    var list = rows.map(function (def) {
      var row = box(s, 'sc-diff sc-res is-alarm', s.stage);
      box(s, 'sc-strong', row, def[0]);
      var code = box(s, 'sc-value', row, def[1]);
      box(s, 'sc-value', row, def[2]);
      var fix = s.button(en ? 'FIX CODE' : 'CORRIGIR', function () {
        code.textContent = def[2];
        row.className = 'sc-diff sc-res is-ok sc-in';
        fix.disabled = true;
        fix.textContent = 'ok';
        pending--;
        update();
      });
      row.appendChild(fix);
      return row;
    });

    var term = box(s, 'sc-note sc-strong', s.stage, '');
    term.setAttribute('aria-live', 'polite');
    var note = box(s, 'sc-note', s.stage, '');
    var bar = box(s, 'sc-bar', s.stage);
    bar.appendChild(s.button(en ? 'START OVER' : 'RECOMEÇAR', s.restart, 'is-quiet'));

    function update() {
      term.textContent = 'Plan: 3 to import, 0 to add, ' + pending + ' to change, 0 to destroy.';
      term.classList.toggle('sc-green', pending === 0);
      term.classList.toggle('sc-red', pending > 0);
      note.textContent = pending
        ? (en ? 'Same record, written differently. Applying now would touch real DNS.'
              : 'Mesmo registro, escrito de outro jeito. Aplicar agora mexeria no DNS real.')
        : (en ? 'Now the plan only imports.' : 'Agora o plan só importa.');
    }
    update();
  });

  window.HCScenes.register('state-toggle', function (s) {
    var en = s.lang === 'en';
    var bar = box(s, 'sc-bar', s.stage);
    var without = s.button(en ? 'WITHOUT STATE' : 'SEM STATE', function () { show(false); });
    var withIt = s.button(en ? 'WITH STATE' : 'COM STATE', function () { show(true); });
    bar.appendChild(without);
    bar.appendChild(withIt);

    var stats = box(s, 'sc-stats', s.stage);
    var labels = en ? ['import blocks', 'empty commits', 'repos re-sent'] : ['blocos import', 'commits vazios', 'repos reenviados'];
    var values = [678, 123, 87];
    var cards = labels.map(function (label) {
      var card = box(s, 'sc-stat', stats);
      var n = box(s, 'sc-huge', card, '0');
      box(s, '', card, label);
      return { card: card, n: n };
    });
    var out = box(s, 'sc-note sc-strong', s.stage, '');
    out.setAttribute('aria-live', 'polite');

    var turn = 0;
    function show(hasState) {
      var mine = ++turn;
      without.classList.toggle('is-primary', !hasState);
      withIt.classList.toggle('is-primary', hasState);
      without.setAttribute('aria-pressed', String(!hasState));
      withIt.setAttribute('aria-pressed', String(hasState));
      cards.forEach(function (c) {
        c.card.className = 'sc-stat ' + (hasState ? 'is-good' : 'is-bad');
        c.n.textContent = '0';
      });
      out.textContent = '';
      s.play(async function () {
        if (hasState) {
          await s.sleep(500);
          if (mine === turn) out.textContent = 'No changes.';
          return;
        }
        for (var step = 1; step <= 30; step++) {
          await s.sleep(70);
          if (mine !== turn) return;
          cards.forEach(function (c, k) { c.n.textContent = num(Math.round(values[k] * step / 30), s.lang); });
        }
        out.textContent = en ? 'What rebuilding would have involved.' : 'O que a reconstrução envolveria.';
      });
    }
    show(false);
  });
})();
