/* THOMAS FUGATE — site + reservation logic */
(function () {
  'use strict';
  var C = window.TF_CONFIG;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isPhone = function () { return window.matchMedia('(max-width: 600px)').matches; };
  var isNarrow = function () { return window.matchMedia('(max-width: 900px)').matches; };
  var money = function (n) { return '$' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
  var svcById = function (id) { return C.services.filter(function (s) { return s.id === id; })[0]; };
  var bare = function (name) { return name.replace(/^The /, ''); };
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var BRAND = (window.TF_BRAND && window.TF_BRAND.name) || 'Thomas Fugate';
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  // Private founding à la carte rate (retired; C.founding is null). Kept so the server and site stay in step if it returns.
  var FOUNDER = (function () {
    if (!C.founding) return false;
    var q = new URLSearchParams(location.search).get('rate'), on = q === C.founding.key;
    try { if (on) localStorage.setItem('tf_rate', C.founding.key); on = on || localStorage.getItem('tf_rate') === C.founding.key; } catch (e) {}
    return on;
  })();
  var P = function (s) { return FOUNDER && s.founding ? s.founding : s.price; };
  var priceHtml = function (s) {
    return (s.from ? '<small class="from">from </small>' : '') +
      (FOUNDER && s.founding ? '<s class="was">' + money(s.price) + '</s>' : '') + money(P(s));
  };

  /* ---------------- availability ---------------- */
  function dayKey(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function fromKey(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function hash(str) { // deterministic 0..1 so the same slot is always "taken"
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }
  function fmtTime(mins) {
    var h = Math.floor(mins / 60), m = mins % 60, ap = h >= 12 ? 'PM' : 'AM';
    return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + ap;
  }
  function slotsFor(date, svc) {
    var hrs = C.hours[date.getDay()];
    if (!hrs) return [];
    var out = [], cutoff = Date.now() + C.leadHours * 3600e3;
    var t0 = new Date(); t0.setHours(0, 0, 0, 0);
    var ahead = Math.round((date - t0) / 864e5);
    var rate = ahead < C.bookedOutDays ? 1 : ahead < C.bookedOutDays + 7 ? 0.82 : C.demand;
    for (var t = hrs[0] * 60; t + svc.mins <= hrs[1] * 60; t += C.slotStep) {
      var at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Math.floor(t / 60), t % 60);
      var taken = hash(dayKey(date) + '|' + t) < rate;
      for (var k = C.slotStep; k < svc.mins && !taken; k += C.slotStep) taken = hash(dayKey(date) + '|' + (t + k)) < rate * 0.55;
      out.push({ t: t, label: fmtTime(t), open: !taken && at.getTime() > cutoff });
    }
    return out;
  }
  function upcomingDays() {
    var d = new Date(); d.setHours(0, 0, 0, 0);
    var arr = [];
    for (var i = 0; i < C.windowDays; i++) { arr.push(new Date(d)); d.setDate(d.getDate() + 1); }
    return arr;
  }
  function relDay(date) {
    var t = new Date(); t.setHours(0, 0, 0, 0);
    var diff = Math.round((date - t) / 864e5);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    return DAYS[date.getDay()] + ', ' + MONTHS[date.getMonth()] + ' ' + date.getDate();
  }
  function longDay(d) { return DAYS_LONG[d.getDay()] + ', ' + MONTHS_LONG[d.getMonth()] + ' ' + d.getDate(); }
  function firstOpenDay() {
    var svc = svcById('signature'), days = upcomingDays();
    for (var i = 0; i < days.length; i++) {
      if (slotsFor(days[i], svc).some(function (x) { return x.open; })) return days[i];
    }
    return null;
  }

  /* ---------------- hero: the week ahead ---------------- */
  // Shows demand instead of claiming it: the next working days, struck through when booked.
  function renderWeek() {
    var svc = svcById('signature'), d = new Date(), cells = [];
    d.setHours(0, 0, 0, 0);
    for (var i = 0; i < 10 && cells.length < 5; i++, d.setDate(d.getDate() + 1)) {
      var hrs = C.hours[d.getDay()];
      if (!hrs) continue;
      if (i === 0 && new Date().getHours() >= hrs[1] - C.leadHours) continue; // today is over
      cells.push({ d: new Date(d), open: slotsFor(d, svc).filter(function (x) { return x.open; }).length });
    }
    $('#weekDays').innerHTML = cells.map(function (c) {
      var booked = !c.open, label = longDay(c.d) + (booked ? ', booked. Join the waitlist' : ', ' + c.open + ' open');
      return '<button type="button" class="wd ' + (booked ? 'booked' : 'open') + '"' + (booked ? ' data-waitlist' : ' data-day="' + dayKey(c.d) + '"') + ' aria-label="' + label + '">' +
        '<span class="dw" aria-hidden="true">' + DAYS[c.d.getDay()] + '</span><span class="dn" aria-hidden="true">' + c.d.getDate() + '</span>' +
        '<span class="st" aria-hidden="true">' + (booked ? 'Booked' : c.open === 1 ? '1 left' : c.open + ' left') + '</span></button>';
    }).join('');
  }
  function renderNextOpening() {
    var fo = firstOpenDay(), b = $('#nextOpening'), m = $('#nextOpeningM'), f = $('#finalDate');
    [b, m].forEach(function (el) {
      if (fo) { el.setAttribute('data-day', dayKey(fo)); el.removeAttribute('data-waitlist'); el.setAttribute('aria-label', 'Reserve ' + longDay(fo)); }
      else { el.setAttribute('data-waitlist', ''); el.removeAttribute('data-day'); el.setAttribute('aria-label', 'Join the waitlist'); }
    });
    b.textContent = fo ? longDay(fo) : 'By waitlist';
    m.textContent = fo ? relDay(fo) : 'By waitlist';
    f.textContent = fo ? longDay(fo) + '.' : 'by waitlist.';
  }

  function renderProof() {
    $$('[data-rating]').forEach(function (el) { el.innerHTML = '<span aria-hidden="true">★</span> ' + esc(C.rating.score) + ' · ' + C.rating.count + ' five-star reviews'; });
    $$('[data-instagram]').forEach(function (el) { el.href = C.instagram; });
  }

  /* ---------------- page rendering ---------------- */
  function renderMenu() {
    var half = Math.ceil(C.categories.length / 2), cols = [C.categories.slice(0, half), C.categories.slice(half)];
    $('#menuCols').innerHTML = cols.map(function (cats) {
      return '<div>' + cats.map(function (cat) {
        return '<div class="menu-group"><h3>' + esc(cat) + '</h3>' + C.services.filter(function (s) { return s.cat === cat; }).map(function (s) {
          return '<div class="svc"><div class="svc-top"><h4>' + esc(s.name) + '</h4><span class="dots"></span><span class="price">' + priceHtml(s) + '</span></div>' +
            '<p>' + esc(s.desc) + '</p><div class="svc-foot"><span class="small-caps">' + (s.request ? 'By request · ' : '') + s.mins + ' minutes</span><button class="svc-book" data-book="' + s.id + '" aria-label="Reserve ' + esc(s.name) + '">Reserve →</button></div></div>';
        }).join('') + '</div>';
      }).join('') + '</div>';
    }).join('');
    var ag = $('.addons-group'); if (ag) ag.hidden = !C.addons.length;
    $('#addonList').innerHTML = C.addons.map(function (a) { return '<span><em>' + esc(a.name) + '</em><b>+' + money(a.price) + '</b></span>'; }).join('');
  }
  var TERM = 'charter', tiersShown = false, ROMAN = ['I', 'II', 'III', 'IV'];
  function memberPrice(m, term) { return term === 'charter' ? m.price * C.charter.paidMonths : m.price; }
  function renderTiers() {
    var ch = TERM === 'charter', CH = C.charter;
    $('#termToggle').innerHTML = '<button type="button" data-term="charter" aria-pressed="' + ch + '" class="' + (ch ? 'on' : '') + '">' + esc(CH.name) + '</button><button type="button" data-term="monthly" aria-pressed="' + !ch + '" class="' + (ch ? '' : 'on') + '">Monthly</button>';
    $('#charterNote').innerHTML = ch
      ? '<b>' + esc(CH.name) + '</b> is six months of standing, paid once, at five months’ rate. Twenty-five seats, and the first choice of hours.' +
        '<span class="charter-perks">' + CH.perks.map(function (p) { return '<span>' + esc(p) + '</span>'; }).join('') + '</span>'
      : 'Billed monthly. Pause or cancel before your next billing date.';
    $('#tiers').innerHTML = C.memberships.map(function (m, i) {
      var total = memberPrice(m, TERM);
      return '<div class="tier rv' + (tiersShown ? ' in' : '') + (i ? ' rv-d' + i : '') + (m.feature ? ' feature' : '') + '">' +
        '<span class="small-caps">' + ROMAN[i] + '</span><h3>' + esc(m.name) + '</h3>' +
        (ch ? '<div class="t-price">' + money(total) + '<small>/ six months</small></div>' +
              '<div class="t-save">' + money(Math.round(total / CH.months)) + ' a month, held through 2027</div>'
            : '<div class="t-price">' + money(m.price) + '<small>/ month</small></div>' +
              '<div class="t-save">' + esc(m.per || '') + '</div>') +
        '<ul>' + m.perks.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' +
        '<button class="btn ' + (m.feature ? '' : 'ghost') + '" data-member="' + m.id + '" data-mterm="' + TERM + '">' + (ch ? 'Reserve a seat' : 'Hold my hour') + ' <span class="arrow"></span></button></div>';
    }).join('');
  }
  function renderHours() {
    var order = [2, 3, 4, 5, 6, 0, 1], today = new Date().getDay();
    $('#hoursList').innerHTML = order.map(function (d) {
      var h = C.hours[d];
      var txt = h ? fmtTime(h[0] * 60).replace(':00', '') + ' – ' + fmtTime(h[1] * 60).replace(':00', '') : 'Closed';
      return '<li class="hours-row' + (d === today ? ' today' : '') + '"><span>' + DAYS[d] + '</span><span>' + txt + '</span></li>';
    }).join('');
    $('#yr').textContent = new Date().getFullYear();
  }

  /* ---------------- chrome: intro, nav, reveal ---------------- */
  function intro() {
    var pl = $('#preloader'), seen = !!store.get('tf_seen');
    try { if (sessionStorage.getItem('tf_seen') === '1') seen = true; sessionStorage.setItem('tf_seen', '1'); } catch (e) {}
    store.set('tf_seen', 1);
    if (seen || reduced) { pl.style.display = 'none'; document.body.classList.add('ready'); return; }
    setTimeout(function () { pl.classList.add('done'); }, 700);
    setTimeout(function () { document.body.classList.add('ready'); }, 750);
    setTimeout(function () { pl.style.display = 'none'; }, 1500);
  }
  var navTick, heroVisible = true, finalVisible = false;
  function setBar() {
    var bar = $('#mBar'), show = !heroVisible && !finalVisible && !document.body.classList.contains('locked') && !document.body.classList.contains('menu-open');
    bar.classList.toggle('show', show);
    bar.setAttribute('aria-hidden', !show);
    $$('button', bar).forEach(function (b) { b.tabIndex = show ? 0 : -1; });
  }
  function navBehaviour() {
    var nav = $('#nav'), last = 0;
    function onScroll() {
      if (navTick) return;
      navTick = requestAnimationFrame(function () {
        navTick = 0;
        var y = window.scrollY;
        nav.classList.toggle('scrolled', y > 40);
        var menuOpen = document.body.classList.contains('menu-open');
        nav.classList.toggle('hide', !menuOpen && y > last && y > window.innerHeight * 0.9 && !nav.contains(document.activeElement));
        last = y;
        parallax();
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    // the sticky bar only appears when neither the hero's "Now reserving" nor the final call to action is on screen
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.target.id === 'week') heroVisible = en.isIntersecting; else finalVisible = en.isIntersecting; });
        setBar();
      }, { threshold: 0 });
      io.observe($('#week')); io.observe($('#final'));
    }
    var burger = $('#burger'), menu = $('#mobileMenu');
    function setMenu(open) {
      document.body.classList.toggle('menu-open', open);
      burger.setAttribute('aria-expanded', open);
      document.body.classList.toggle('locked', open);
      ['top', 'mBar'].forEach(function (id) { var el = document.getElementById(id); if (el) el.inert = open; });
      $('footer').inert = open;
      if (open) setTimeout(function () { var a = $('a', menu); if (a) a.focus({ preventScroll: true }); }, 300);
      setBar();
    }
    burger.addEventListener('click', function () { setMenu(!document.body.classList.contains('menu-open')); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a, button')) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { setMenu(false); burger.focus(); } });
  }
  var parEls = [];
  function parallax() {
    if (reduced || isNarrow()) return;
    parEls.forEach(function (img) {
      var r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      var p = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
      img.style.transform = 'translate3d(0,' + (p * -9 - 7) + '%,0)';
    });
  }
  function reveal() {
    parEls = $$('[data-parallax]');
    var els = $$('.rv, .clip');
    if (reduced || !('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { (en.target._rv || en.target).classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    // a fully clip-path'd element never "intersects" in Chrome, so watch its parent instead
    els.forEach(function (e) {
      if (e.classList.contains('clip')) { var p = e.parentElement; p._rv = e; io.observe(p); } else io.observe(e);
    });
  }

  /* ---------------- inert helpers (dialogs) ---------------- */
  function setInert(on, except) {
    ['top', 'nav', 'mBar', 'mobileMenu'].forEach(function (id) { var el = document.getElementById(id); if (el && el !== except) el.inert = on; });
    var f = $('footer'); if (f) f.inert = on;
  }

  /* ---------------- lightbox ---------------- */
  function lightbox() {
    var lb = $('#lightbox'), items = $$('#gallery .g-item'), idx = 0, opener = null, x0 = null;
    function show(i) {
      idx = (i + items.length) % items.length;
      var it = items[idx], img = $('img', it);
      $('img', lb).src = img.currentSrc || img.src; $('img', lb).alt = img.alt;
      $('p', lb).textContent = $('b', it).textContent;
    }
    function open(i) { opener = document.activeElement; show(i); lb.classList.add('open'); document.body.classList.add('locked'); setInert(true); setBar(); setTimeout(function () { $('.lb-close', lb).focus({ preventScroll: true }); }, 60); }
    function close() { lb.classList.remove('open'); document.body.classList.remove('locked'); setInert(false); setBar(); if (opener && document.contains(opener)) opener.focus({ preventScroll: true }); }
    items.forEach(function (it, i) {
      it.addEventListener('click', function () { open(i); });
      it.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); } });
    });
    $('.lb-close', lb).addEventListener('click', close);
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    $('.lb-prev', lb).addEventListener('click', function () { show(idx - 1); });
    $('.lb-next', lb).addEventListener('click', function () { show(idx + 1); });
    lb.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(idx + (dx < 0 ? 1 : -1)); x0 = null; });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(idx - 1);
      if (e.key === 'ArrowRight') show(idx + 1);
    });
  }

  /* =========================================================
     RESERVATION DRAWER
     ========================================================= */
  var FLOWS = {
    book: [['service', 'Service'], ['time', 'Time'], ['details', 'Details'], ['pay', 'Payment'], ['done', '']],
    gift: [['gift', 'Gift'], ['pay', 'Payment'], ['done', '']],
    member: [['member', 'Standing'], ['pay', 'Payment'], ['done', '']],
    waitlist: [['waitlist', 'Waitlist'], ['done', '']]
  };
  var WAIT_TIMES = ['Morning', 'Afternoon', 'Evening'];
  var S = {
    flow: 'book', step: 0, svc: null, addons: [], date: null, time: null, plan: 'deposit', tip: 20,
    giftAmt: 150, member: null, term: 'charter', prefDay: null, code: '', wSvc: 'signature', wDays: [], wTimes: []
  };
  var rsv = $('#rsv'), lastFocus = null, busy = false;
  var ME_KEY = 'tf_me';

  function prefill(me) {
    if (!me) return;
    [['fName', me.first], ['lName', me.last], ['phone', me.phone], ['email', me.email]].forEach(function (p) { var el = $('#' + p[0]); if (el && !el.value) el.value = p[1] || ''; });
    if ($('#wName') && !$('#wName').value) $('#wName').value = ((me.first || '') + ' ' + (me.last || '')).trim();
    if ($('#wPhone') && !$('#wPhone').value) $('#wPhone').value = me.phone || '';
  }
  function openRsv(flow, opts) {
    opts = opts || {};
    lastFocus = document.activeElement;
    S.flow = flow; S.step = 0;
    var me = store.get(ME_KEY);
    if (flow === 'book') {
      if (opts.svc) { S.svc = opts.svc; S.date = opts.date || null; S.time = null; S.step = 1; }
      else if (me && me.svc && svcById(me.svc)) { S.svc = me.svc; S.addons = (me.addons || []).filter(function (a) { return C.addons.some(function (x) { return x.id === a; }); }); S.date = null; S.time = null; S.step = 1; }
    }
    prefill(me);
    if (flow === 'waitlist' && opts.svc) S.wSvc = opts.svc;
    if (flow === 'gift' && opts.amt) S.giftAmt = opts.amt;
    if (flow === 'member' && opts.member) S.member = opts.member;
    if (flow === 'member') S.term = opts.term || TERM;
    rsv.classList.add('open'); document.body.classList.add('locked');
    setInert(true, rsv); setBar();
    render();
    requestAnimationFrame(focusPaneHeading);
  }
  function closeRsv() {
    if (busy) return;
    rsv.classList.remove('open'); document.body.classList.remove('locked');
    setInert(false); setBar();
    if ($('[data-pane="done"]').classList.contains('on')) resetState();
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  function resetState() {
    S.svc = null; S.addons = []; S.date = null; S.time = null; S.plan = 'deposit'; S.tip = 20; S.member = null; S.prefDay = null; S.wDays = []; S.wTimes = [];
    $$('#rsv form').forEach(function (f) { f.reset(); });
  }
  function focusPaneHeading() {
    var h = $('.pane.on h2', rsv); if (!h) return;
    h.id = h.id || 'rsvTitle-' + curPane();
    h.setAttribute('tabindex', '-1');
    rsv.setAttribute('aria-labelledby', h.id); rsv.removeAttribute('aria-label');
    h.focus({ preventScroll: true });
  }

  function curPane() { return FLOWS[S.flow][S.step][0]; }

  function totals() {
    if (S.flow === 'gift') return { sub: S.giftAmt, due: S.giftAmt, lines: [['Gift card', money(S.giftAmt)]] };
    if (S.flow === 'member') {
      var m = C.memberships.filter(function (x) { return x.id === S.member; })[0];
      var mp = m ? memberPrice(m, S.term) : 0, chT = S.term === 'charter';
      return { sub: mp, due: mp, lines: m ? [[(chT ? C.charter.name + ' · ' : '') + m.name, money(mp) + (chT ? ' / 6 mo' : '/mo')]] : [], m: m, charter: chT };
    }
    if (S.flow === 'waitlist') return { sub: 0, due: 0, lines: [] };
    var svc = svcById(S.svc), lines = [], sub = 0;
    if (svc) { lines.push([svc.name, (svc.from ? 'from ' : '') + money(P(svc))]); sub += P(svc); }
    S.addons.forEach(function (id) { var a = C.addons.filter(function (x) { return x.id === id; })[0]; if (a) { lines.push([a.name, '+' + money(a.price)]); sub += a.price; } });
    var dep = svc && svc.deposit != null ? svc.deposit : C.payments.deposit;
    var tipAmt = S.plan === 'full' ? Math.round(sub * S.tip) / 100 : 0;
    var due = S.plan === 'full' ? sub + tipAmt : Math.min(dep, sub || dep);
    return { sub: sub, dep: dep, tipAmt: tipAmt, due: svc ? due : 0, balance: S.plan === 'full' ? 0 : Math.max(sub - dep, 0), lines: lines, svc: svc };
  }
  function payLabel() {
    var T = totals();
    if (S.flow === 'book' && T.due === 0) return 'Hold my chair';
    return 'Pay ' + money(T.due) + (S.flow === 'member' && !T.charter ? '/mo' : '');
  }

  function render() {
    var flow = FLOWS[S.flow], pane = curPane();
    $('#stepList').innerHTML = flow.filter(function (f) { return f[1]; }).map(function (f, i) {
      var cls = i < S.step ? 'done' : (i === S.step ? 'on' : '');
      return '<li class="' + cls + '"' + (i === S.step ? ' aria-current="step"' : '') + '><span>0' + (i + 1) + '</span> <span class="lbl">' + f[1] + '</span></li>';
    }).join('');
    $('#stepList').style.visibility = pane === 'done' ? 'hidden' : '';
    $$('.pane', rsv).forEach(function (p) { p.classList.toggle('on', p.dataset.pane === pane); });
    $('#rsvBody').scrollTop = 0;

    if (pane === 'service') renderService();
    if (pane === 'time') renderTime();
    if (pane === 'details') renderDetails();
    if (pane === 'gift') renderGift();
    if (pane === 'member') renderMember();
    if (pane === 'pay') renderPay();
    if (pane === 'waitlist') renderWaitlist();

    var foot = $('#rsvFoot');
    foot.style.display = pane === 'done' ? 'none' : '';
    $('#backBtn').hidden = S.step === 0;
    $('#nextBtn').firstChild.textContent = (pane === 'waitlist' ? 'Join the waitlist' : pane === 'pay' ? payLabel() : 'Continue') + ' ';
    $('#checkoutErr') && $('#checkoutErr').remove();
    updateSummary();
    validateStep(false);
  }

  /* ---- step: service ---- */
  function renderService() {
    var html = '';
    C.categories.forEach(function (cat) {
      html += '<div class="opt-group" role="radiogroup" aria-label="' + esc(cat) + '"><span class="small-caps">' + esc(cat) + '</span>';
      C.services.filter(function (s) { return s.cat === cat; }).forEach(function (s) {
        html += '<label class="opt' + (S.svc === s.id ? ' on' : '') + '" data-svc="' + s.id + '"><input type="radio" name="svc"' + (S.svc === s.id ? ' checked' : '') + '><span class="tick"></span>' +
          '<span><b>' + esc(s.name) + '</b><span class="desc">' + esc(s.desc) + '</span></span>' +
          '<span class="meta"><span class="p">' + priceHtml(s) + '</span><span class="small-caps">' + s.mins + ' min</span></span></label>';
      });
      html += '</div>';
    });
    $('#svcOptions').innerHTML = html;
    $('#addonOptions').parentElement.hidden = !C.addons.length;
    $('#addonOptions').innerHTML = C.addons.map(function (a) {
      var on = S.addons.indexOf(a.id) > -1;
      return '<label class="opt check' + (on ? ' on' : '') + '" data-addon="' + a.id + '"><input type="checkbox"' + (on ? ' checked' : '') + '><span class="tick"></span>' +
        '<span><b>' + esc(a.name) + '</b><span class="desc">' + esc(a.desc) + '</span></span><span class="meta"><span class="p">+' + money(a.price) + '</span></span></label>';
    }).join('');
  }

  /* ---- step: time ---- */
  function welcomeLine() {
    var me = store.get(ME_KEY), svc = svcById(S.svc);
    if (!me || !me.first || S.flow !== 'book') return '';
    return '<p class="welcome">Welcome back, ' + esc(me.first) + ' · ' + esc(svc ? bare(svc.name) : '') +
      ' · <button type="button" class="txt-btn" data-goto="service">change</button> · <button type="button" class="txt-btn" data-forget>not you?</button></p>';
  }
  function renderTime() {
    var svc = svcById(S.svc), days = upcomingDays();
    $('#timeSub').innerHTML = welcomeLine() + (svc.request
      ? 'Choose a date and a preferred window. Tom will text you within a few hours to set the exact time.'
      : 'Tom books weeks ahead, so the first opening may be a few weeks out. Allow about ' + svc.mins + ' minutes.');
    var first = null;
    $('#dates').innerHTML = days.map(function (d) {
      var k = dayKey(d), label = '', disabled = false;
      if (svc.request) {
        label = 'Request';
        var t0 = new Date(); t0.setHours(0, 0, 0, 0);
        if (d.getTime() === t0.getTime()) { disabled = true; label = '—'; }
      } else {
        var open = slotsFor(d, svc).filter(function (x) { return x.open; }).length;
        if (!C.hours[d.getDay()]) { disabled = true; label = 'Closed'; }
        else if (!open) { disabled = true; label = 'Full'; }
        else label = open <= 3 ? open + ' left' : '';
      }
      if (!disabled && !first) first = k;
      return '<button type="button" class="date' + (S.date === k ? ' on' : '') + '" data-date="' + k + '" aria-pressed="' + (S.date === k) + '" aria-label="' + longDay(d) + (label ? ', ' + label : '') + '"' + (disabled ? ' disabled' : '') + '>' +
        '<span class="dw">' + DAYS[d.getDay()] + '</span><span class="dn">' + d.getDate() + '</span><span class="dm">' + MONTHS[d.getMonth()] + '</span><span class="dl">' + label + '</span></button>';
    }).join('');
    if (S.date) { var cur = $('.date[data-date="' + S.date + '"]'); if (!cur || cur.disabled) S.date = null; }
    if (!S.date) { S.date = first; S.time = null; }
    var btn = $('.date[data-date="' + S.date + '"]');
    if (btn) { btn.classList.add('on'); btn.setAttribute('aria-pressed', 'true'); setTimeout(function () { btn.scrollIntoView({ block: 'nearest', inline: 'center' }); }, 50); }
    renderSlots();
  }
  function renderSlots() {
    var svc = svcById(S.svc), wrap = $('#slotsWrap');
    if (!S.date) {
      wrap.innerHTML = '<div class="empty-day">Tom is fully booked for the next six weeks.<br>Cancellations go to the waitlist first.<br><button type="button" class="link-line" data-waitlist>Join the waitlist</button></div>';
      return;
    }
    var d = fromKey(S.date);
    $('#monthLabel').textContent = MONTHS_LONG[d.getMonth()] + ' ' + d.getFullYear();
    if (svc.request) {
      wrap.innerHTML = '<div class="slot-period"><span class="small-caps">' + DAYS_LONG[d.getDay()] + ' · preferred window</span><div class="slots slots-wide">' +
        C.requestWindows.map(function (w, i) { return '<button type="button" class="slot' + (S.time === 'w' + i ? ' on' : '') + '" aria-pressed="' + (S.time === 'w' + i) + '" data-time="w' + i + '">' + esc(w) + '</button>'; }).join('') + '</div></div>';
      return;
    }
    var phone = isPhone(), sl = slotsFor(d, svc), open = sl.filter(function (x) { return x.open; }).length;
    var show = function (a) { return phone ? a.filter(function (s) { return s.open; }) : a; };
    var groups = [['Morning', show(sl.filter(function (s) { return s.t < 720; }))], ['Afternoon', show(sl.filter(function (s) { return s.t >= 720 && s.t < 1020; }))], ['Evening', show(sl.filter(function (s) { return s.t >= 1020; }))]];
    wrap.innerHTML = '<div class="slots-head"><span class="slots-day">' + longDay(d) + '</span><span class="small-caps gold">' + open + (open === 1 ? ' opening' : ' openings') + ' left</span></div>' +
      groups.filter(function (g) { return g[1].length; }).map(function (g) {
        return '<div class="slot-period"><span class="small-caps">' + g[0] + '</span><div class="slots">' + g[1].map(function (s) {
          return '<button type="button" class="slot' + (S.time === s.t ? ' on' : '') + '" data-time="' + s.t + '" aria-pressed="' + (S.time === s.t) + '"' + (s.open ? '' : ' disabled aria-label="' + s.label + ' booked"') + '>' + s.label + '</button>';
        }).join('') + '</div></div>';
      }).join('') +
      '<p class="wait-link">No time that works? <button type="button" data-waitlist>Join the waitlist</button>; cancellations go there first.</p>';
    if (phone) { var f = $('.slot:not([disabled])', wrap); if (f && S.time === null) setTimeout(function () { f.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); }, 120); }
  }

  /* ---- step: details ---- */
  function renderDetails() {
    var me = store.get(ME_KEY);
    $('#detailsSub').innerHTML = me && me.first
      ? 'Booking as ' + esc(me.first) + '. Your confirmation and the suite address go to this number and email. <button type="button" class="txt-btn" data-forget>Not you?</button>'
      : 'Your confirmation and the suite address go to this number and email.';
  }

  /* ---- step: waitlist ---- */
  function renderWaitlist() {
    var pick = ['signature', 'cutbeard', 'shavebeard', 'quick', 'beard', 'plusone'];
    $('#wSvc').innerHTML = pick.map(function (id) { var s = svcById(id); return '<button type="button" class="tip' + (S.wSvc === id ? ' on' : '') + '" aria-pressed="' + (S.wSvc === id) + '" data-wsvc="' + id + '">' + esc(bare(s.name)) + '</button>'; }).join('');
    var open = [2, 3, 4, 5, 6].filter(function (d) { return C.hours[d]; });
    var wd = $('#wDays'); wd.style.gridTemplateColumns = 'repeat(' + open.length + ',1fr)';
    wd.innerHTML = open.map(function (d) { var on = S.wDays.indexOf(d) > -1; return '<button type="button" class="tip multi' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-wday="' + d + '">' + DAYS[d] + '</button>'; }).join('');
    $('#wTimes').innerHTML = WAIT_TIMES.map(function (t) { var on = S.wTimes.indexOf(t) > -1; return '<button type="button" class="tip multi' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-wtime="' + t + '">' + t + '</button>'; }).join('');
  }
  function toggle(arr, v) { var i = arr.indexOf(v); if (i > -1) arr.splice(i, 1); else arr.push(v); }

  /* ---- step: gift ---- */
  function renderGift() {
    $('#giftAmtOpts').innerHTML = C.giftAmounts.map(function (a) { return '<button type="button" class="tip amt-tip' + (S.giftAmt === a ? ' on' : '') + '" aria-pressed="' + (S.giftAmt === a) + '" data-gamt="' + a + '">' + money(a) + '</button>'; }).join('');
    var gd = $('#gDate'); if (!gd.value) { var t = new Date(); gd.value = dayKey(t); gd.min = dayKey(t); }
  }
  /* ---- step: member ---- */
  function renderMember() {
    var chT = S.term === 'charter';
    $('#mTerm').innerHTML = '<button type="button" class="tip' + (chT ? ' on' : '') + '" aria-pressed="' + chT + '" data-mtermpick="charter">' + esc(C.charter.name) + '<small>six months, paid once</small></button>' +
      '<button type="button" class="tip' + (chT ? '' : ' on') + '" aria-pressed="' + !chT + '" data-mtermpick="monthly">Monthly<small>billed each month</small></button>';
    $('#memberOptions').innerHTML = '<div role="radiogroup" aria-label="Standing">' + C.memberships.map(function (m) {
      return '<label class="opt' + (S.member === m.id ? ' on' : '') + '" data-mem="' + m.id + '"><input type="radio" name="mem"' + (S.member === m.id ? ' checked' : '') + '><span class="tick"></span><span><b>' + esc(m.name) + '</b><span class="desc">' + esc(m.perks[0]) + '</span></span><span class="meta"><span class="p">' + money(memberPrice(m, S.term)) + '</span><span class="small-caps">' + (chT ? 'six months' : 'per month') + '</span></span></label>';
    }).join('') + '</div>';
    var open = [2, 3, 4, 5, 6].filter(function (d) { return C.hours[d]; });
    var pd = $('#prefDay'); pd.style.gridTemplateColumns = 'repeat(' + open.length + ',1fr)';
    pd.innerHTML = open.map(function (d) { return '<button type="button" class="tip' + (S.prefDay === d ? ' on' : '') + '" aria-pressed="' + (S.prefDay === d) + '" data-pday="' + d + '">' + DAYS[d] + '</button>'; }).join('');
  }
  /* ---- step: pay ---- */
  function renderPay() {
    var T = totals(), isBook = S.flow === 'book';
    $('#payPlan').hidden = !isBook;
    $('#tipGroup').hidden = !(isBook && S.plan === 'full');
    $('#payEyebrow').textContent = isBook ? 'Step four' : 'Step two';
    $('#payTitle').innerHTML = isBook ? 'Hold your <em>hour.</em>' : S.flow === 'gift' ? 'Seal the <em>envelope.</em>' : T.charter ? 'Take your <em>seat.</em>' : 'Hold your <em>standing.</em>';
    $('#paySub').textContent = isBook ? 'Hold with a card, or settle everything now. Payments are handled by Stripe; your card never touches this site.' : 'Payments are handled by Stripe; your card never touches this site.';
    $('#policyText').innerHTML = isBook
      ? '<b>Cancellation:</b> free up to ' + C.payments.lateCancelHours + ' hours before your appointment. Inside ' + C.payments.lateCancelHours + ' hours, ' + C.payments.lateCancelPct + '% of the service is charged to the card on file; a no-show is charged in full.' + (T.svc && T.svc.request ? ' Request deposits are refunded in full if Tom cannot confirm your time.' : '')
      : S.flow === 'gift' ? '<b>Gift cards</b> never expire and can be used toward any service, enhancement or standing appointment.'
      : T.charter ? '<b>' + esc(C.charter.name) + '</b> is paid once and covers six months from your first visit. Afterward it continues month to month at your held rate unless you cancel. If Tom is ever unable to serve your remaining months, the unused balance is refunded.'
      : '<b>Standing appointments</b> renew monthly. Pause or cancel anytime before your next billing date; unused cuts carry over for 30 days.';
    if (isBook) {
      $$('#payPlan .opt').forEach(function (o) { var on = o.dataset.plan === S.plan; o.classList.toggle('on', on); $('input', o).checked = on; });
      var hold = T.dep === 0;
      $('#payPlan .opt[data-plan="deposit"] b').textContent = hold ? 'Hold with a card' : 'Hold with a deposit';
      $('#payPlan .opt[data-plan="deposit"] .p').textContent = hold ? '$0 today' : money(T.dep);
      $('#payPlan .opt[data-plan="deposit"] .desc').textContent = hold
        ? 'Nothing is charged today. Pay in the chair; the card only covers a late cancellation.'
        : money(T.dep) + ' today, applied to your service. Pay the balance in the chair.';
      $('#fullPrice').textContent = money(T.sub);
      $('#tipOpts').innerHTML = C.tipOptions.map(function (p) {
        return '<button type="button" class="tip' + (S.tip === p ? ' on' : '') + '" aria-pressed="' + (S.tip === p) + '" data-tip="' + p + '">' + (p ? p + '%' : 'Later') + '<small>' + (p ? money(Math.round(T.sub * p) / 100) : 'in the chair') + '</small></button>';
      }).join('');
    }
    $('#payBtn').innerHTML = payLabel() + ' <span class="arrow"></span>';
    $('#nextBtn').firstChild.textContent = payLabel() + ' ';
  }

  /* ---- summary + footer total ---- */
  function updateSummary() {
    var T = totals(), body = '', tot = '', pane = curPane();
    if (S.flow === 'book') {
      $('#sumTitle').textContent = 'Your reservation';
      if (!T.svc) body = '<p class="sum-empty">Choose a service to begin.</p>';
      else {
        body = '<div class="sum-lines">' + T.lines.map(function (l) { return '<div class="sum-line"><span>' + esc(l[0]) + '</span><span>' + l[1] + '</span></div>'; }).join('') + '</div>';
        if (S.date && S.time !== null) body += '<div class="sum-when"><span class="small-caps">When</span><b>' + whenText() + '</b></div>';
        tot = '<div class="row"><span>Service total</span><span>' + (T.svc.from ? 'from ' : '') + money(T.sub) + '</span></div>' +
          (S.plan === 'full' && T.tipAmt ? '<div class="row"><span>Gratuity ' + S.tip + '%</span><span>' + money(T.tipAmt) + '</span></div>' : '') +
          (S.plan === 'deposit' ? '<div class="row"><span>Due at your appointment</span><span>' + money(T.balance) + '</span></div>' : '') +
          '<div class="row big"><span>Due today</span><span>' + money(T.due) + '</span></div>';
      }
    } else if (S.flow === 'waitlist') {
      $('#sumTitle').textContent = 'The waitlist';
      var ws = svcById(S.wSvc);
      body = '<div class="sum-lines"><div class="sum-line"><span>' + esc(ws.name) + '</span><span>' + money(P(ws)) + '</span></div>' +
        '<div class="sum-line muted"><span>Days</span><span>' + (S.wDays.length ? S.wDays.slice().sort().map(function (d) { return DAYS[d]; }).join(', ') : 'Any') + '</span></div>' +
        '<div class="sum-line muted"><span>Times</span><span>' + (S.wTimes.length ? S.wTimes.join(', ') : 'Any') + '</span></div></div>' +
        '<p class="sum-empty" style="margin-top:22px">Nothing is charged to join. When a matching time opens, Tom texts you; reply to claim it.</p>';
    } else if (S.flow === 'gift') {
      $('#sumTitle').textContent = 'Your gift';
      body = '<div class="sum-lines"><div class="sum-line"><span>' + esc(BRAND) + ' gift card</span><span>' + money(S.giftAmt) + '</span></div><div class="sum-line muted"><span>Delivery</span><span>By email</span></div></div>';
      tot = '<div class="row big"><span>Due today</span><span>' + money(S.giftAmt) + '</span></div>';
    } else {
      $('#sumTitle').textContent = T.charter ? C.charter.name : 'Your standing';
      body = T.m ? '<div class="sum-lines">' + T.m.perks.map(function (p) { return '<div class="sum-line muted"><span>' + esc(p) + '</span><span></span></div>'; }).join('') + '</div>' : '<p class="sum-empty">Choose a standing to begin.</p>';
      tot = T.m ? '<div class="row"><span>Billed</span><span>' + (T.charter ? 'Once · covers six months' : 'Monthly') + '</span></div><div class="row big"><span>Due today</span><span>' + money(T.due) + '</span></div>' : '';
    }
    $('#sumBody').innerHTML = body;
    $('#sumTotal').innerHTML = tot;
    // footer total (phones): "Total" before payment, "Due today" on the payment step, hidden on the waitlist
    var mw = $('.m-total'), ml = $('.m-total small'), mt = $('#mTotal');
    mw.style.display = S.flow === 'waitlist' ? 'none' : '';
    if (S.flow === 'book') {
      var atPay = pane === 'pay';
      ml.textContent = atPay ? 'Due today' : 'Total';
      mt.textContent = !T.svc ? '—' : atPay ? money(T.due) : (T.svc.from ? 'from ' : '') + money(T.sub);
    } else { ml.textContent = 'Due today'; mt.textContent = T.due ? money(T.due) : '—'; }
  }
  function whenText() {
    var d = fromKey(S.date), svc = svcById(S.svc);
    if (svc && svc.request) return longDay(d) + ' · ' + C.requestWindows[+String(S.time).slice(1)];
    return longDay(d) + ' · ' + fmtTime(S.time);
  }

  /* ---- validation ---- */
  var emailOk = function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); };
  var phoneOk = function (v) { return v.replace(/\D/g, '').length >= 10; };
  function checkFields(ids, show) {
    var ok = true, firstBad = null;
    ids.forEach(function (id) {
      var el = $('#' + id), v = el.value.trim(), f = el.closest('.field'), msg = '';
      if (!v) msg = 'Required';
      else if (el.type === 'email' && !emailOk(v)) msg = 'Enter a valid email';
      else if (el.type === 'tel' && !phoneOk(v)) msg = 'Enter a 10-digit mobile number';
      if (msg) { ok = false; firstBad = firstBad || el; }
      if (show) {
        f.classList.toggle('err', !!msg); $('.msg', f).textContent = msg;
        el.setAttribute('aria-invalid', !!msg); el.setAttribute('aria-describedby', id + '-msg');
      }
    });
    if (show && firstBad) { firstBad.focus({ preventScroll: true }); firstBad.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }); }
    return ok;
  }
  function validateStep(show) {
    var p = curPane(), ok = true;
    if (p === 'service') ok = !!S.svc;
    if (p === 'time') ok = !!S.date && S.time !== null;
    if (p === 'details') ok = checkFields(['fName', 'lName', 'phone', 'email'], show);
    if (p === 'gift') ok = checkFields(['gTo', 'gToEmail', 'gFrom', 'gFromEmail'], show);
    if (p === 'member') {
      var pick = !!S.member && S.prefDay !== null;
      var msg = !S.member ? 'Choose a standing.' : S.prefDay === null ? 'Choose the day that suits you.' : '';
      var fields = checkFields(['mName', 'mPhone', 'mEmail'], show && pick);
      if (show) {
        $('#memberMsg').textContent = msg;
        if (!pick) { var tgt = !S.member ? $('#memberOptions') : $('#prefDay'); tgt.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }); }
      } else if (pick) $('#memberMsg').textContent = '';
      ok = pick && fields;
    }
    if (p === 'waitlist') ok = checkFields(['wName', 'wPhone'], show);
    var formStep = p === 'details' || p === 'gift' || p === 'member' || p === 'waitlist' || p === 'pay';
    $('#nextBtn').disabled = !ok && !formStep;
    return ok;
  }
  function next() {
    if (curPane() === 'pay') { pay(); return; }
    if (!validateStep(true)) return;
    if (curPane() === 'waitlist') { // no payment: save and confirm (demo: simulated)
      busy = true; $('#processing').classList.add('on');
      setTimeout(function () { $('#processing').classList.remove('on'); busy = false; confirmDone(); }, 1100);
      return;
    }
    S.step = Math.min(S.step + 1, FLOWS[S.flow].length - 1);
    render();
    focusPaneHeading();
  }
  function back() { if (S.step > 0) { S.step--; render(); focusPaneHeading(); } }

  /* ---- payment ---- */
  function payload() {
    var T = totals();
    return {
      flow: S.flow, rate: FOUNDER ? C.founding.key : null, service: S.svc, addons: S.addons, date: S.date, time: S.time, plan: S.plan, tipPct: S.plan === 'full' ? S.tip : 0,
      giftAmount: S.flow === 'gift' ? S.giftAmt : null, membership: S.member, term: S.term, prefDay: S.prefDay,
      customer: S.flow === 'book' ? { first: $('#fName').value.trim(), last: $('#lName').value.trim(), phone: $('#phone').value.trim(), email: $('#email').value.trim(), notes: $('#notes').value.trim(), firstVisit: $('#firstVisit').checked, sms: $('#smsOk').checked }
        : S.flow === 'gift' ? { name: $('#gFrom').value.trim(), email: $('#gFromEmail').value.trim(), to: $('#gTo').value.trim(), toEmail: $('#gToEmail').value.trim(), deliver: $('#gDate').value, note: $('#gNote').value.trim() }
        : { name: $('#mName').value.trim(), phone: $('#mPhone').value.trim(), email: $('#mEmail').value.trim() },
      expectedTotal: T.due
    };
  }
  function pay() {
    var proc = $('#processing');
    busy = true; proc.classList.add('on');
    if (C.payments.mode === 'stripe') {
      fetch(C.payments.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload()) })
        .then(function (r) { if (!r.ok) throw new Error('Checkout unavailable'); return r.json(); })
        .then(function (d) { window.location.href = d.url; })
        .catch(function () {
          busy = false; proc.classList.remove('on');
          var p = document.createElement('p'); p.id = 'checkoutErr'; p.className = 'msg form-msg'; p.setAttribute('role', 'alert');
          p.textContent = 'Checkout could not start. Please try again in a moment.';
          $('.pane.on', rsv).appendChild(p);
        });
      return;
    }
    setTimeout(function () { proc.classList.remove('on'); busy = false; confirmDone(); }, 1700);
  }
  function makeCode() {
    var a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', s = '';
    var buf = new Uint32Array(5); (window.crypto || window.msCrypto).getRandomValues(buf);
    for (var i = 0; i < 5; i++) s += a[buf[i] % a.length];
    return 'TF-' + s;
  }
  function confirmDone() {
    S.code = makeCode();
    var T = totals(), html = '', rows = [];
    var mark = '<svg class="mark" viewBox="0 0 100 100" fill="none" stroke="#c8a96a" stroke-width="1.2" aria-hidden="true"><circle cx="50" cy="50" r="46"/><path d="M30 51 l13 13 l27 -29"/></svg>';
    if (S.flow === 'book') {
      var first = $('#fName').value.trim();
      if ($('#rememberMe').checked) store.set(ME_KEY, { first: first, last: $('#lName').value.trim(), phone: $('#phone').value.trim(), email: $('#email').value.trim(), svc: S.svc, addons: S.addons });
      else store.del(ME_KEY);
      rows = [['Confirmation', '<span class="code">' + S.code + '</span>'], ['Service', esc(T.svc.name) + (S.addons.length ? ' + ' + S.addons.length + ' enhancement' + (S.addons.length > 1 ? 's' : '') : '')], ['When', whenText()], T.due === 0 ? ['Today', 'Card held · nothing charged'] : ['Paid today', money(T.due)]];
      if (S.plan === 'deposit') rows.push(['Due at your appointment', money(T.balance)]);
      html = mark + '<span class="eyebrow plain">' + (T.svc.request ? 'Request received' : 'Reservation confirmed') + '</span><h2>' + (T.svc.request ? 'Tom will be in touch, <em>' + esc(first) + '.</em>' : 'The chair is yours, <em>' + esc(first) + '.</em>') + '</h2>' +
        ticket(rows) +
        '<p class="note">' + (T.svc.request ? 'Expect a personal text from Tom within a few hours to set the exact time and place.' : 'Your confirmation is on its way. The suite address arrives by text the day before your appointment.') + '</p>' +
        '<div class="confirm-actions">' + (T.svc.request ? '' : '<button class="btn" id="icsBtn">Add to calendar <span class="arrow"></span></button>') + '<button class="btn ghost" data-close>Done</button></div>';
    } else if (S.flow === 'waitlist') {
      var wsv = svcById(S.wSvc);
      rows = [['Service', esc(wsv.name)], ['Days', S.wDays.length ? S.wDays.slice().sort().map(function (d) { return DAYS_LONG[d]; }).join(', ') : 'Any day'], ['Times', S.wTimes.length ? S.wTimes.join(', ') : 'Any time'], ['Text to', esc($('#wPhone').value.trim())]];
      html = mark + '<span class="eyebrow plain">On the list</span><h2>Tom will text you, <em>' + esc($('#wName').value.trim().split(' ')[0]) + '.</em></h2>' + ticket(rows) +
        '<p class="note">When a matching time opens, you’ll hear before it goes online. Reply first and it’s yours.</p><div class="confirm-actions"><button class="btn ghost" data-close>Done</button></div>';
    } else if (S.flow === 'gift') {
      var gday = fromKey($('#gDate').value || dayKey(new Date())), today = relDay(gday) === 'Today';
      rows = [['Gift code', '<span class="code">' + S.code + '</span>'], ['For', esc($('#gTo').value.trim())], ['Amount', money(S.giftAmt)], ['Delivers', esc(relDay(gday))]];
      html = mark + '<span class="eyebrow plain">' + (today ? 'Gift sent' : 'Gift scheduled') + '</span><h2>It’s <em>on its way.</em></h2>' + ticket(rows) +
        '<p class="note">The card arrives by email at ' + esc($('#gToEmail').value.trim()) + (today ? '' : ' on ' + esc(longDay(gday))) + ', with your note. Your receipt is in your inbox.</p><div class="confirm-actions"><button class="btn ghost" data-close>Done</button></div>';
    } else {
      var nm = esc($('#mName').value.trim().split(' ')[0]);
      rows = [['Confirmation', '<span class="code">' + S.code + '</span>'], ['Standing', esc(T.m.name)], ['Preferred day', DAYS_LONG[S.prefDay]], ['Paid', T.charter ? money(T.due) + ' once · six months' : money(T.m.price) + ' monthly']];
      html = mark + '<span class="eyebrow plain">' + (T.charter ? esc(C.charter.name) : 'The Standing Appointment') + '</span><h2>' + (T.charter ? 'Your seat is <em>held, ' + nm + '.</em>' : 'Your hour is <em>held, ' + nm + '.</em>') + '</h2>' + ticket(rows) +
        '<p class="note">' + (T.charter ? 'Your numbered card follows by text. ' : '') + 'Tom will text you within one business day to set your standing hour.</p><div class="confirm-actions"><button class="btn ghost" data-close>Done</button></div>';
    }
    $('#confirmBox').innerHTML = html;
    S.step = FLOWS[S.flow].length - 1;
    render();
    focusPaneHeading();
    var ics = $('#icsBtn'); if (ics) ics.addEventListener('click', downloadIcs);
  }
  function ticket(rows) {
    return '<div class="ticket"><div class="ticket-brand"><svg viewBox="0 0 120 120" aria-hidden="true" focusable="false"><use href="#tf"/></svg><span>' + esc(BRAND) + '</span></div>' +
      rows.map(function (r) { return '<div class="ticket-row"><span>' + r[0] + '</span><span>' + r[1] + '</span></div>'; }).join('') + '</div>';
  }
  function downloadIcs() {
    var svc = svcById(S.svc), d = fromKey(S.date);
    var start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(S.time / 60), S.time % 60);
    var end = new Date(start.getTime() + svc.mins * 60e3);
    var f = function (x) { return x.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); };
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Thomas Fugate//Reservations//EN', 'BEGIN:VEVENT',
      'UID:' + S.code + '@thomasfugate', 'DTSTAMP:' + f(new Date()), 'DTSTART:' + f(start), 'DTEND:' + f(end),
      'SUMMARY:' + svc.name + ' with ' + BRAND, 'DESCRIPTION:Confirmation ' + S.code + '. The suite address arrives by text the day before.',
      'LOCATION:Cincinnati\\, Ohio', 'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:' + BRAND + ' in 2 hours', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    var a = document.createElement('a'), url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.href = url; a.download = 'thomas-fugate-' + S.date + '.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  /* ---- events ---- */
  var FOCUS_KEYS = ['data-svc', 'data-addon', 'data-plan', 'data-tip', 'data-gamt', 'data-mem', 'data-wsvc', 'data-wday', 'data-wtime', 'data-mtermpick', 'data-pday', 'data-date', 'data-time'];
  function keyFor(el) { for (var i = 0; i < FOCUS_KEYS.length; i++) if (el.hasAttribute(FOCUS_KEYS[i])) return '[' + FOCUS_KEYS[i] + '="' + el.getAttribute(FOCUS_KEYS[i]) + '"]'; return null; }
  function onDocClick(e) {
    var b = e.target.closest('[data-book]');
    if (b) { e.preventDefault(); var id = b.getAttribute('data-book'); openRsv('book', id ? { svc: id } : {}); return; }
    var wl = e.target.closest('[data-waitlist]');
    if (wl) { e.preventDefault(); openRsv('waitlist', { svc: S.svc || 'signature' }); return; }
    var wkd = e.target.closest('[data-day]');
    if (wkd) { e.preventDefault(); openRsv('book', { svc: (store.get(ME_KEY) || {}).svc || 'signature', date: wkd.getAttribute('data-day') }); return; }
    var m = e.target.closest('[data-member]');
    if (m) { e.preventDefault(); openRsv('member', { member: m.getAttribute('data-member'), term: m.getAttribute('data-mterm') || TERM }); return; }
    var tt = e.target.closest('[data-term]');
    if (tt) { TERM = tt.getAttribute('data-term'); tiersShown = true; renderTiers(); var nb = $('[data-term="' + TERM + '"]'); if (nb) nb.focus({ preventScroll: true }); return; }
    if (e.target.closest('[data-close]')) { closeRsv(); return; }
    if (!rsv.classList.contains('open')) return;

    if (e.target.closest('[data-forget]')) { store.del(ME_KEY); ['fName', 'lName', 'phone', 'email'].forEach(function (i) { $('#' + i).value = ''; }); render(); return; }
    var go = e.target.closest('[data-goto]');
    if (go) { var gi = FLOWS[S.flow].map(function (f) { return f[0]; }).indexOf(go.getAttribute('data-goto')); if (gi > -1) { S.step = gi; render(); focusPaneHeading(); } return; }
    var o = e.target.closest('[data-svc]');
    if (o) { e.preventDefault(); if (S.svc !== o.dataset.svc) { S.svc = o.dataset.svc; S.date = null; S.time = null; } renderService(); updateSummary(); validateStep(false); return; }
    var ad = e.target.closest('[data-addon]');
    if (ad) { e.preventDefault(); toggle(S.addons, ad.dataset.addon); renderService(); updateSummary(); return; }
    var dt = e.target.closest('[data-date]');
    if (dt && !dt.disabled) { S.date = dt.dataset.date; S.time = null; $$('.date', rsv).forEach(function (x) { var on = x === dt; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); renderSlots(); updateSummary(); validateStep(false); return; }
    var tm = e.target.closest('[data-time]');
    if (tm && !tm.disabled) { var v = tm.dataset.time; S.time = v.charAt(0) === 'w' ? v : +v; $$('.slot', rsv).forEach(function (x) { var on = x === tm; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); updateSummary(); validateStep(false); return; }
    var pl = e.target.closest('[data-plan]');
    if (pl) { e.preventDefault(); S.plan = pl.dataset.plan; renderPay(); updateSummary(); return; }
    var tp = e.target.closest('[data-tip]');
    if (tp) { S.tip = +tp.dataset.tip; renderPay(); updateSummary(); return; }
    var ga = e.target.closest('[data-gamt]');
    if (ga) { S.giftAmt = +ga.dataset.gamt; renderGift(); updateSummary(); return; }
    var mo = e.target.closest('[data-mem]');
    if (mo) { e.preventDefault(); S.member = mo.dataset.mem; renderMember(); updateSummary(); validateStep(false); return; }
    var wsv = e.target.closest('[data-wsvc]');
    if (wsv) { S.wSvc = wsv.dataset.wsvc; renderWaitlist(); updateSummary(); return; }
    var wdy = e.target.closest('[data-wday]');
    if (wdy) { toggle(S.wDays, +wdy.dataset.wday); renderWaitlist(); updateSummary(); return; }
    var wtm = e.target.closest('[data-wtime]');
    if (wtm) { toggle(S.wTimes, wtm.dataset.wtime); renderWaitlist(); updateSummary(); return; }
    var mtp = e.target.closest('[data-mtermpick]');
    if (mtp) { S.term = mtp.getAttribute('data-mtermpick'); renderMember(); updateSummary(); return; }
    var pd = e.target.closest('[data-pday]');
    if (pd) { S.prefDay = +pd.dataset.pday; renderMember(); validateStep(false); return; }
  }
  function wire() {
    // re-renders replace the clicked control, so put focus back on its replacement
    document.addEventListener('click', function (e) {
      var hot = e.target.closest(FOCUS_KEYS.map(function (a) { return '[' + a + ']'; }).join(',')), sel = hot && keyFor(hot);
      onDocClick(e);
      if (sel && rsv.classList.contains('open') && (!document.contains(document.activeElement) || document.activeElement === document.body)) {
        var el = $(sel, rsv); if (el) (el.tagName === 'LABEL' ? $('input', el) : el).focus({ preventScroll: true });
      }
    });
    $('#nextBtn').addEventListener('click', next);
    $('#backBtn').addEventListener('click', back);
    $('#payBtn').addEventListener('click', pay);
    $$('#rsv input, #rsv textarea').forEach(function (el) {
      el.addEventListener('input', function () {
        var f = el.closest('.field'); validateStep(!!(f && f.classList.contains('err')));
      });
    });
    // iPhone keyboard: "next" moves to the following field, "go" submits the step
    $$('#rsv input[enterkeyhint="next"]').forEach(function (el) {
      el.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        var all = $$('input:not([type=checkbox]):not([type=date]), textarea', el.form), i = all.indexOf(el);
        if (all[i + 1]) all[i + 1].focus(); else next();
      });
    });
    $$('#rsv form').forEach(function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); next(); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && rsv.classList.contains('open') && !busy) closeRsv(); });
    // keep the drawer above the on-screen keyboard
    if (window.visualViewport) {
      var vv = window.visualViewport;
      var fit = function () { if (!rsv.classList.contains('open') || !isNarrow()) { rsv.style.height = ''; rsv.style.top = ''; return; } rsv.style.top = vv.offsetTop + 'px'; rsv.style.height = vv.height + 'px'; };
      vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit);
    }

    // gift band amount chips
    $$('#giftAmounts .amt').forEach(function (b) {
      b.addEventListener('click', function () { $$('#giftAmounts .amt').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); S.giftAmt = +b.dataset.amt; });
    });
    var onAmt = $('#giftAmounts .amt.on'); if (onAmt) S.giftAmt = +onAmt.dataset.amt;
    var showAmt = function () { $$('[data-gift-amt]').forEach(function (el) { el.textContent = money(S.giftAmt); }); };
    showAmt();
    $$('#giftAmounts .amt').forEach(function (b) { b.addEventListener('click', showAmt); });
    $('#giftBtn').addEventListener('click', function () { openRsv('gift', { amt: S.giftAmt }); });

    // returning from Stripe Checkout
    var q = new URLSearchParams(location.search);
    if (q.get('booked')) { history.replaceState(null, '', location.pathname); }
  }

  /* ---------------- boot ---------------- */
  try {
    renderMenu(); renderTiers(); renderHours(); renderWeek(); renderNextOpening(); renderProof();
    wire(); navBehaviour(); reveal(); lightbox(); intro();
    window.__tfBooted = true;
    if (location.hash && document.querySelector(location.hash)) setTimeout(function () { document.querySelector(location.hash).scrollIntoView(); }, 60);
  } catch (err) {
    document.documentElement.classList.remove('js');
    var pl = document.getElementById('preloader'); if (pl) pl.style.display = 'none';
    if (window.console) console.error(err);
  }
})();
