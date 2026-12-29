// Game of Farms — on the phone: the playbook behind the ? at the top (js/playbook.js has its words),
// and the play-along tutorial's box under the farmer's name (js/tutor.js picks the step).
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { PLAYBOOK, TUTOR, BF_ART, FARM_PAYOUTS } = root;
  const KEPT = 'hpp-farms-tutor';

  // io: { message(): the last state message, tab(), own(): what this farmer has, or null }
  function create(io) {
    const tutor = TUTOR.create({
      get: () => { try { return localStorage.getItem(KEPT); } catch (e) { return null; } },
      set: (x) => { try { localStorage.setItem(KEPT, x); } catch (e) { /* private mode */ } },
    });
    let at = null;      // null: closed; 'home', 'tutor', or a chapter's id
    let was = null;     // the moment before this one
    let step = null;    // the step in the box
    let shown = '';     // the last step the screen scrolled up for
    const glow = document.head.appendChild(document.createElement('style'));

    // redrawn only when it changes, so a finger on a button isn't interrupted
    const fill = (el, html) => { if (el.kept === html) return false; el.innerHTML = html; el.kept = html; return true; };
    const inGame = (st) => !!st && st.phase !== 'lobby' && st.you >= 0 && !!st.farms;
    const now = () => { const st = io.message(); return inGame(st) ? TUTOR.context(st, io.tab()) : null; };
    const about = () => { const st = io.message(); return { target: st ? st.target : null, icon: (k) => BF_ART.ICONS[k] || '', chart: () => '<div class="pay-chart"></div>' }; };

    // ---- the playbook ---------------------------------------------------------------------
    const nav = (title) => `<div class="bk-nav"><button class="bk-back" data-go="home" aria-label="Back">‹</button><h2>${title}</h2></div>`;
    function homePage() {
      const c = now(), p = c && PLAYBOOK.page(TUTOR.pageNow(c));
      const row = (ch) => `<button class="bk-row" data-go="${ch.id}"><b>${ch.title}</b><small>${ch.pages.map((x) => x.title).join(' · ')}</small></button>`;
      return '<div class="bk-nav"><h2>Playbook</h2></div>' +
        (p ? `<button class="bk-row now" data-page="${p.id}"><small>About right now</small><b>${p.title}</b></button>` : '') +
        `<button class="bk-row" data-go="tutor"><b>Play-along tutorial <em>${PLAYBOOK.parts.some((x) => tutor.on(x.id)) ? 'On' : 'Off'}</em></b><small>Shows you what to do, step by step, as it comes up</small></button>` +
        `<h3>The rules</h3>${PLAYBOOK.chapters().map(row).join('')}`;
    }
    function chapterPage(ch) {
      const c = about();
      return nav(ch.title) + (ch.pages.length > 2 ? `<div class="bk-jump">${ch.pages.map((p) => `<button data-page="${p.id}">${p.title}</button>`).join('')}</div>` : '') +
        ch.pages.map((p) => `<section class="bk-page" data-id="${p.id}"><h3>${p.title}</h3>${p.html(c)}</section>`).join('');
    }
    const toggle = (id, name, on) => `<button class="bk-switch" role="switch" aria-checked="${on}" data-part="${id}"><span>${name}</span><i></i></button>`;
    function tutorPage() {
      return `${nav('Play-along tutorial')}<p>It explains each part of the game the first time it comes up for you. It only changes your own phone, and you can switch it at any time.</p>` +
        PLAYBOOK.parts.map((p) => toggle(p.id, p.name, tutor.on(p.id))).join('') +
        '<p class="dim">Switching one off and on again starts it from the beginning.</p>';
    }
    function drawBook() {
      const help = $('help');
      help.classList.toggle('hidden', !io.message());
      help.classList.toggle('open', !!at);
      help.setAttribute('aria-label', at ? 'Close the playbook' : 'Playbook');
      help.setAttribute('aria-expanded', String(!!at));
      $('book').classList.toggle('hidden', !at);
      if (!at) return;
      const ch = PLAYBOOK.chapters().find((x) => x.id === at);
      const fresh = fill($('book-page'), at === 'tutor' ? tutorPage() : ch ? chapterPage(ch) : homePage());
      const chart = fresh && $('book-page').querySelector('.pay-chart');
      if (chart) FARM_PAYOUTS.wire(chart, io.own());
      // the game doesn't wait for a reader: say when it needs them
      const c = now();
      const call = !c || c.over || c.busy ? '' : c.offer ? 'Answer the trade offer' : c.reaping ? 'Roll for your harvest' : c.mine ? 'Back to your turn' : '';
      fill($('book-foot'), call ? `<button class="big" data-shut="1">${call}</button>` : '');
    }
    function jump(id) {
      const el = $('book-page').querySelector(`[data-id="${id}"]`);
      if (el && el.previousElementSibling.classList.contains('bk-page')) el.scrollIntoView();
      else $('book-page').scrollTop = 0;
    }
    function open(where, page) {
      at = where;
      draw();
      $('book-page').scrollTop = 0;
      if (page) jump(page);
    }
    function toPage(id) { const p = PLAYBOOK.page(id); if (p) open(p.chapter, id); }
    const close = () => { at = null; draw(); };

    $('help').addEventListener('click', () => (at ? close() : open('home')));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && at) close(); });
    $('book').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.shut) close();
      else if (d.go) open(d.go);
      else if (d.page) { if (at === 'home') toPage(d.page); else jump(d.page); }
      else if (d.part) { tutor.set(d.part, !tutor.on(d.part)); draw(); }
    });

    // ---- the tutorial -----------------------------------------------------------------------
    function drawCoach() {
      const c = now();
      if (c && was) tutor.watch(was, c);
      was = c;
      step = c && !at ? tutor.next(c) : null;
      $('coach').classList.toggle('hidden', !step);
      fill($('coach'), step ? `<div class="coach-in" role="status"><b>${step.title}</b><p>${step.text}</p><div><button data-coach="ok">Got it</button><button class="plain" data-coach="more">Read more</button></div></div>` : '');
      if (step && step.key !== shown) { shown = step.key; $('game').scrollTop = 0; }
      // (with the die up, whatever is under it is reached through its button)
      const css = step && step.point ? `#game :is(${step.point})${/tray|payouts/.test(step.point) ? '' : ', #game.rolling #tray-back'} { animation: point 1.5s ease-in-out infinite; }` : '';
      if (glow.textContent !== css) glow.textContent = css;
    }
    $('coach').addEventListener('click', (e) => {
      const b = e.target.closest('[data-coach]');
      if (!b || !step) return;
      const { key, page } = step;
      if (b.dataset.coach === 'more') toPage(page); else { tutor.learn(key); draw(); }
    });
    // before a game, each player can switch all of it on for themselves
    const all = () => PLAYBOOK.parts.every((p) => tutor.on(p.id));
    $('wait-tutor').addEventListener('click', () => { const yes = !all(); for (const p of PLAYBOOK.parts) tutor.set(p.id, yes); draw(); });

    function draw() {
      const st = io.message();
      if (st) tutor.hear(st.tutor);
      drawCoach();
      drawBook();
      fill($('wait-tutor'), '<span><b>Play-along tutorial</b><small>New to the game? It shows you what to do as you play.</small></span><i></i>');
      $('wait-tutor').setAttribute('aria-checked', String(all()));
    }
    return { draw };
  }

  root.BOOK = { create };
})(window);
