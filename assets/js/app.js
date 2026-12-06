/* Kaaval Jobs - frontend logic v2 (plain JavaScript, talks to api/api.php) */
(function () {
  'use strict';
  var ROOT = document.currentScript.src.replace(/assets\/js\/app\.js.*$/, '');
  var API = ROOT + 'api/api.php';
  var SITE = 'Kaaval Jobs';
  var CATS = ['IT & Software', 'Design', 'Data & Analytics', 'Marketing', 'Customer Support', 'Finance & Accounts', 'Sales', 'HR', 'Engineering', 'Education'];
  var TYPES = ['Full-time', 'Internship', 'Part-time', 'Contract'];
  var EXP = ['Fresher', '0-1 years', '1-3 years', '3-5 years', '5+ years'];
  var STATUS_LABEL = { applied: 'Applied', shortlisted: 'Shortlisted', hired: 'Hired', rejected: 'Not selected' };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var qs = new URLSearchParams(location.search);
  var user = null;

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function initials(n) { var p = String(n || '?').trim().split(/\s+/); return ((p[0] || '')[0] + (p[1] ? p[1][0] : '')).toUpperCase() || '?'; }
  function avClass(s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return 'av' + (h % 6); }
  function timeAgo(d) {
    var t = new Date(String(d).replace(' ', 'T')).getTime(), s = (Date.now() - t) / 1000;
    if (s < 3600) return Math.max(1, Math.floor(s / 60)) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' hr ago';
    if (s < 86400 * 30) { var dd = Math.floor(s / 86400); return dd + (dd === 1 ? ' day ago' : ' days ago'); }
    return new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function chips(sk, max, cls) { return String(sk || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, max || 5).map(function (x) { return '<span class="chip ' + (cls || '') + '">' + esc(x) + '</span>'; }).join(''); }
  function chipList(list, max, cls) { return (list || []).slice(0, max || 99).map(function (x) { return '<span class="chip ' + cls + '">' + esc(x) + '</span>'; }).join(''); }
  function statusPill(s) { return '<span class="status st-' + esc(s) + '">' + esc(STATUS_LABEL[s] || s) + '</span>'; }
  function opts(list, sel) { return list.map(function (x) { return '<option' + (x === sel ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); }
  function tierOf(n) { return n >= 75 ? 'strong' : n >= 50 ? 'good' : n >= 30 ? 'partial' : 'low'; }

  function api(action, o) {
    o = o || {};
    var url = API + '?action=' + action + (o.query ? '&' + new URLSearchParams(o.query).toString() : '');
    var init = { credentials: 'same-origin', headers: { 'X-Requested-With': 'fetch' } };
    if (o.body !== undefined) {
      init.method = 'POST';
      if (o.body instanceof FormData) init.body = o.body;
      else { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(o.body); }
    }
    return fetch(url, init).then(function (r) { return r.json(); }).catch(function () { return { ok: false, error: 'Cannot reach the server. Is Apache running and is the api folder in place?' }; });
  }

  function flash(type, msg, keep) {
    var box = $('#flash'); if (!box) return;
    var el = document.createElement('div');
    el.className = 'flash flash-' + type; el.setAttribute('role', 'status'); el.textContent = msg;
    box.appendChild(el);
    if (type === 'success' && !keep) setTimeout(function () { el.style.transition = 'opacity .4s'; el.style.opacity = 0; setTimeout(function () { el.remove(); }, 400); }, 4500);
  }
  function flashNext(type, msg) { sessionStorage.setItem('flash', JSON.stringify([type, msg])); }
  function go(path) { location.href = ROOT + path; }

  /* ---------- icons ---------- */
  var P = {
    pin: '<path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    bag: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2"/>',
    rupee: '<path d="M6 4h12M6 9h12M9 4c6 0 6 9 0 9H6l8 7"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
    doc: '<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    scan: '<path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z"/><path d="M9 14l2 2 4-4"/>',
    list: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    login: '<path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
    plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M17 4.5a3.5 3.5 0 010 7M22 20c0-2.6-1.7-4.3-4-5"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    filter: '<path d="M3 5h18M6 12h12M10 19h4"/>'
  };
  function ic(n, s, sw) { return '<svg width="' + (s || 14) + '" height="' + (s || 14) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[n] + '</svg>'; }

  /* ---------- ATS ring + bars (animate in after paint) ---------- */
  function ring(score, tier, cls) {
    var big = /lg|xl/.test(cls || '');
    return '<div class="ring t-' + tier + ' ' + (cls || '') + '" data-p="' + score + '" style="--p:0" role="img" aria-label="' + score + ' percent match"><b>' + score + (big ? '%' : '') + '</b></div>';
  }
  function animate(root) {
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      $$('.ring[data-p]', root).forEach(function (r) { r.style.setProperty('--p', r.dataset.p); });
      $$('.bar u[data-w]', root).forEach(function (b) { b.style.width = b.dataset.w + '%'; });
    }); });
  }
  function bars(parts) {
    var rows = [['Skills', parts.skills], ['Keywords', parts.keywords], ['Experience', parts.experience], ['Profile', parts.profile]];
    return '<div class="bars">' + rows.filter(function (r) { return r[1] != null; }).map(function (r) {
      return '<div class="bar"><span>' + r[0] + '</span><i><u data-w="' + r[1] + '"></u></i><b>' + r[1] + '%</b></div>';
    }).join('') + '</div>';
  }

  function jobCard(j) {
    var hasM = j.match != null;
    return '<a class="job-card' + (hasM ? '' : ' noring') + '" href="' + ROOT + 'job.html?id=' + j.id + '">' +
      '<div class="avatar ' + avClass(j.company) + '">' + esc(initials(j.company)) + '</div>' +
      '<div class="job-main"><h3>' + esc(j.title) + '</h3><p class="company">' + esc(j.company) + '</p>' +
      '<ul class="meta"><li>' + ic('pin') + esc(j.location) + '</li><li>' + ic('bag') + esc(j.experience) + '</li>' + (j.salary ? '<li>' + ic('rupee') + esc(j.salary) + '</li>' : '') + '</ul>' +
      '<div class="chips">' + chips(j.skills, 4) + '</div></div>' +
      '<div class="job-side">' + (hasM ? ring(j.match, j.tier) + '<span class="ago">match</span>' : '<span class="tag tag-' + esc(j.job_type.toLowerCase().replace(/\s/g, '')) + '">' + esc(j.job_type) + '</span><span class="ago">' + timeAgo(j.created_at) + '</span>') + '</div></a>';
  }

  /* ---------- header / tab bar / footer ---------- */
  var page = document.body.dataset.page, role = document.body.dataset.role;
  var NAVKEY = { job: 'jobs' };

  function layout() {
    var cur = NAVKEY[page] || page, items;
    if (user && user.role === 'admin') items = [['admin', 'Dashboard', 'admin/index.html', 'grid'], ['adminjobs', 'Jobs', 'admin/jobs.html', 'bag'], ['applicants', 'Applicants', 'admin/applicants.html', 'users'], ['postjob', 'Post job', 'admin/post-job.html', 'plus']];
    else if (user) items = [['home', 'Home', 'index.html', 'home'], ['jobs', 'Jobs', 'jobs.html', 'search'], ['check', 'ATS check', 'student/resume-check.html', 'scan'], ['applications', 'Applied', 'student/applications.html', 'list'], ['profile', 'Profile', 'student/profile.html', 'user']];
    else items = [['home', 'Home', 'index.html', 'home'], ['jobs', 'Jobs', 'jobs.html', 'search'], ['login', 'Log in', 'login.html', 'login'], ['register', 'Sign up', 'register.html', 'user']];

    var DESK = { jobs: 'Browse jobs', check: 'ATS resume check', applications: 'My applications', profile: 'My profile' };
    var links = !user ? ['<a href="' + ROOT + 'jobs.html"' + (cur === 'jobs' ? ' class="on"' : '') + '>Browse jobs</a>', '<a href="' + ROOT + 'candidates.html"' + (cur === 'candidates' ? ' class="on"' : '') + '>For candidates</a>', '<a href="' + ROOT + 'employers.html"' + (cur === 'employers' ? ' class="on"' : '') + '>For employers</a>', '<a href="' + ROOT + 'about.html"' + (cur === 'about' ? ' class="on"' : '') + '>About</a>', '<a href="' + ROOT + 'contact.html"' + (cur === 'contact' ? ' class="on"' : '') + '>Contact</a>'] :
      items.filter(function (i) { return user.role === 'admin' || i[0] !== 'home'; }).map(function (i) {
        return '<a href="' + ROOT + i[2] + '"' + (cur === i[0] ? ' class="on" aria-current="page"' : '') + '>' + (DESK[i[0]] || i[1]) + '</a>';
      });
    var actions = user
      ? '<span class="user-pill"><span class="avatar sm av1">' + esc(initials(user.name)) + '</span>' + esc(user.name.split(' ')[0]) + '</span><button class="btn btn-ghost btn-sm" id="logout">Log out</button>'
      : '<a class="btn btn-ghost" href="' + ROOT + 'login.html">Log in</a><a class="btn btn-primary" href="' + ROOT + 'register.html">Register free</a>';
    $('#app-header').innerHTML = '<div class="container nav"><a class="brand" href="' + ROOT + 'index.html"><span class="brand-mark">K</span>' + SITE + '</a>' +
      '<nav class="nav-links" aria-label="Main">' + links.join('') + '</nav><div class="nav-actions">' + actions + '</div></div>';

    var tb = document.createElement('nav'); tb.className = 'tabbar'; tb.setAttribute('aria-label', 'Main');
    tb.innerHTML = items.map(function (i) { return '<a href="' + ROOT + i[2] + '"' + (cur === i[0] ? ' class="on" aria-current="page"' : '') + '><i>' + ic(i[3], 22, 1.9) + '</i>' + i[1] + '</a>'; }).join('');
    var old = $('.tabbar'); if (old) old.remove();
    document.body.appendChild(tb);

    $('#app-footer').innerHTML = '<div class="container foot"><div><a class="brand" href="' + ROOT + 'index.html"><span class="brand-mark">K</span>' + SITE + '</a><p>Recruitment consultancy for freshers and hiring companies.</p></div>' +
      '<div class="foot-links"><a href="' + ROOT + 'jobs.html">Browse jobs</a><a href="' + ROOT + 'register.html">Create account</a><a href="' + ROOT + 'candidates.html">For candidates</a><a href="' + ROOT + 'employers.html">For employers</a><a href="' + ROOT + 'about.html">About</a><a href="' + ROOT + 'contact.html">Contact</a><a href="' + ROOT + 'login.html">Log in</a></div></div>' +
      '<div class="container copy">&copy; ' + new Date().getFullYear() + ' ' + SITE + '. All rights reserved.</div>';

    if (!user && !$('.call-fab')) { var fab = document.createElement('div'); fab.className = 'call-fab'; fab.innerHTML = '<a class="wa" href="https://wa.me/910000000000" target="_blank" rel="noopener">WhatsApp</a><a href="tel:+910000000000">Call now</a>'; document.body.appendChild(fab); }
    var lo = $('#logout');
    if (lo) lo.addEventListener('click', function () { api('logout', { body: {} }).then(function () { flashNext('success', 'You have been logged out.'); go('login.html'); }); });
  }

  /* ---------- shared widgets ---------- */
  function pwWidgets() {
    $$('.pw-toggle').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = b.parentNode.querySelector('input'), show = i.type === 'password';
        i.type = show ? 'text' : 'password'; b.textContent = show ? 'Hide' : 'Show';
        b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      });
    });
    var pw = $('input[name="password"][data-strength]'), bar = $('.strength i');
    if (pw && bar) pw.addEventListener('input', function () {
      var v = pw.value, s = 0;
      if (v.length >= 8) s++; if (/[A-Z]/.test(v)) s++; if (/[0-9]/.test(v)) s++; if (/[^A-Za-z0-9]/.test(v)) s++;
      bar.style.width = (s * 25) + '%'; bar.style.background = ['#C93A55', '#C93A55', '#F2C61F', '#0E9F6E', '#0E9F6E'][s];
    });
  }
  function counters(root) {
    $$('[data-count]', root).forEach(function (t) {
      var max = +t.dataset.count, out = t.parentNode.querySelector('.counter');
      function u() { if (out) out.textContent = t.value.length + ' / ' + max; }
      t.addEventListener('input', u); u();
    });
  }
  function busy(btn, on, label) { btn.disabled = on; if (on) { btn.dataset.l = btn.textContent; btn.textContent = label || 'Please wait...'; } else btn.textContent = btn.dataset.l || btn.textContent; }
  function clearFlash() { var b = $('#flash'); if (b) b.innerHTML = ''; }
  function skeleton(el, n) { el.innerHTML = new Array((n || 3) + 1).join('<div class="skeleton"></div>'); el.classList.add('job-list'); }

  /* ---------- resume text reader (PDF.js / mammoth, loaded only when a file is chosen) ---------- */
  var loaded = {};
  function loadScript(src) {
    if (loaded[src]) return loaded[src];
    return (loaded[src] = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Could not load ' + src)); }; document.head.appendChild(s); }));
  }
  function readResume(file) {
    var ext = file.name.split('.').pop().toLowerCase();
    if (ext === 'pdf') {
      var base = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
      return loadScript(base + 'pdf.min.js').then(function () {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js';
        return file.arrayBuffer();
      }).then(function (buf) { return window.pdfjsLib.getDocument({ data: buf }).promise; }).then(function (pdf) {
        var jobs = []; for (var i = 1; i <= Math.min(pdf.numPages, 6); i++) jobs.push(pdf.getPage(i).then(function (pg) { return pg.getTextContent(); }));
        return Promise.all(jobs);
      }).then(function (pagesText) {
        return pagesText.map(function (tc) {
          var out = '', line = '', lastY = null;
          tc.items.forEach(function (it) { var y = it.transform[5]; if (lastY !== null && Math.abs(y - lastY) > 2) { out += line.trim() + '\n'; line = ''; } line += it.str + ' '; lastY = y; });
          return out + line.trim();
        }).join('\n').trim();
      });
    }
    if (ext === 'docx') {
      return loadScript('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js').then(function () { return file.arrayBuffer(); })
        .then(function (buf) { return window.mammoth.extractRawText({ arrayBuffer: buf }); }).then(function (r) { return (r.value || '').trim(); });
    }
    return Promise.resolve('');
  }
  function wordCount(t) { return (t.match(/[A-Za-z0-9]+/g) || []).length; }

  /* ---------- pages ---------- */
  var pages = {};

  pages.home = function () {
    animate($('.hero'));
    var cta = $('#cta-check'); if (cta) cta.href = ROOT + (user && user.role === 'student' ? 'student/resume-check.html' : 'register.html');
    skeleton($('#latest'), 3);
    api('home').then(function (r) {
      if (!r.ok) { $('#latest').innerHTML = '<p class="empty">' + esc(r.error) + '</p>'; return; }
      $('#stat-jobs').textContent = r.stats.jobs; $('#stat-companies').textContent = r.stats.companies;
      $('#cats').innerHTML = r.categories.map(function (c) { return '<a class="cat" href="' + ROOT + 'jobs.html?category=' + encodeURIComponent(c.category) + '">' + esc(c.category) + '<b>' + c.n + '</b></a>'; }).join('');
      $('#latest').innerHTML = r.latest.length ? r.latest.map(jobCard).join('') : '<p class="empty">No jobs yet. Check back soon.</p>';
      animate($('#latest'));
    });
  };

  pages.contact = function () {
    var f = $('#contact-form'); if (!f) return;
    var sel = f.topic; function sync() { f.classList.toggle('hire-on', sel.value === 'hire'); }
    if (qs.get('topic') === 'hire') sel.value = 'hire'; sel.addEventListener('change', sync); sync();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var b = f.querySelector('button[type=submit]'); b.disabled = true;
      var d = {}; new FormData(f).forEach(function (v, k) { d[k] = v; });
      api('contact', { body: d }).then(function (r) {
        b.disabled = false;
        if (!r.ok) { flash('error', r.error); return; }
        f.reset(); $('#contact-done').classList.remove('hidden'); f.classList.add('hidden');
      });
    });
  };

  pages.jobs = function () {
    function radios(name, list) { return list.concat(['']).map(function (t) { return '<label class="radio"><input type="radio" name="' + name + '" form="jobs-form" value="' + esc(t) + '"' + ((qs.get(name) || '') === t ? ' checked' : '') + '> ' + (t || 'Any') + '</label>'; }).join(''); }
    $('#f-type').innerHTML = radios('type', TYPES); $('#f-exp').innerHTML = radios('exp', EXP);
    $('#f-cat').innerHTML = '<option value="">All categories</option>' + opts(CATS, qs.get('category'));
    $('[name="q"]').value = qs.get('q') || ''; $('[name="location"]').value = qs.get('location') || '';

    /* mobile filter sheet */
    var sheet = $('.filters'), fb = $('#open-filters'), scrim = document.createElement('div'); scrim.className = 'scrim'; document.body.appendChild(scrim);
    var active = ['type', 'exp', 'category'].filter(function (k) { return qs.get(k); }).length;
    fb.innerHTML = ic('filter', 16) + 'Filters' + (active ? ' (' + active + ')' : '');
    function sheetOpen(o) { sheet.classList.toggle('open', o); scrim.classList.toggle('show', o); document.body.style.overflow = o ? 'hidden' : ''; }
    fb.addEventListener('click', function () { sheetOpen(true); });
    scrim.addEventListener('click', function () { sheetOpen(false); });
    $('.filter-close').addEventListener('click', function () { sheetOpen(false); });

    if (user && user.role === 'student') {
      var cur = qs.get('sort') || 'match';
      $('#sort-slot').innerHTML = '<select name="sort" form="jobs-form" aria-label="Sort jobs"><option value="match"' + (cur === 'match' ? ' selected' : '') + '>Best match</option><option value="new"' + (cur === 'new' ? ' selected' : '') + '>Newest</option></select>';
      $('#sort-slot select').addEventListener('change', function () { $('#jobs-form').requestSubmit(); });
    }
    skeleton($('#results'), 4);
    var query = Object.fromEntries(qs.entries()); if (user && user.role === 'student' && !query.sort) query.sort = 'match';
    api('jobs', { query: query }).then(function (r) {
      if (!r.ok) { $('#results').innerHTML = '<p class="empty">' + esc(r.error) + '</p>'; return; }
      $('#count').innerHTML = '<b>' + r.total + '</b> job' + (r.total === 1 ? '' : 's') + ' found' + (r.can_match ? ' <span class="muted">&middot; match % uses your profile and resume</span>' : '');
      $('#results').innerHTML = r.jobs.length ? r.jobs.map(jobCard).join('') :
        '<div class="empty-box"><h3>No jobs match these filters</h3><p>Try a different keyword or clear the filters.</p><a class="btn btn-primary" href="jobs.html">Clear filters</a></div>';
      var p = '';
      if (r.pages > 1) for (var i = 1; i <= r.pages; i++) { var q2 = new URLSearchParams(qs); q2.set('page', i); p += '<a class="' + (i === r.page ? 'on' : '') + '" href="jobs.html?' + q2.toString() + '">' + i + '</a>'; }
      $('#pager').innerHTML = p; animate($('#results'));
    });
  };

  function matchPanel(m, j) {
    var h = '<section class="panel match-panel" id="match"><div class="match-top">' + ring(m.score, m.tier, 'lg') + '<div><h2>Your resume match</h2><span class="tier t-' + m.tier + '">' + m.label + '</span></div></div>';
    if (!m.has_resume) h += '<p class="note">Upload your resume in your <a href="' + ROOT + 'student/profile.html">profile</a> to get an accurate score. Right now only your profile skills are counted.</p>';
    else if (!m.has_text) h += '<p class="note">We could not read text from your saved resume. Upload it again as a PDF or DOCX in your <a href="' + ROOT + 'student/profile.html">profile</a>.</p>';
    h += bars(m.parts);
    if (m.matched.length) h += '<h3>Skills you have</h3><div class="chips">' + chipList(m.matched, 12, 'ok') + '</div>';
    if (m.missing.length) h += '<h3>Skills to add if you have them</h3><div class="chips">' + chipList(m.missing, 12, 'miss') + '</div>';
    return h + '<a class="btn btn-ghost btn-block" style="margin-top:1.2rem" href="' + ROOT + 'student/resume-check.html?job=' + j.id + '">Improve my resume for this job</a></section>';
  }

  pages.job = function () {
    var id = qs.get('id');
    api('job', { query: { id: id } }).then(function (r) {
      if (!r.ok) { $('#job-root').innerHTML = '<div class="container section"><div class="empty-box"><h3>' + esc(r.error) + '</h3><a class="btn btn-primary" href="jobs.html">Browse jobs</a></div></div>'; return; }
      var j = r.job, m = r.match; document.title = j.title + ' at ' + j.company + ' | ' + SITE;
      var box, bar = '';
      var info = m ? ring(m.score, m.tier) + '<span><b>' + m.score + '% match</b>' + m.label + '</span>' : '<span><b>' + esc(j.title) + '</b>' + esc(j.company) + '</span>';
      if (j.status === 'closed') { box = '<div class="flash flash-error">This job is no longer accepting applications.</div>'; bar = '<div class="apply-bar"><div class="ab-info"><span><b>Closed</b>No longer accepting applications</span></div></div>'; }
      else if (!user) { box = '<a class="btn btn-primary btn-block" href="' + ROOT + 'login.html?next=' + encodeURIComponent('job.html?id=' + j.id) + '">Log in to apply</a><p class="auth-alt">No account? <a href="' + ROOT + 'register.html">Register free</a></p>'; bar = '<div class="apply-bar"><div class="ab-info">' + info + '</div><a class="btn btn-primary" href="' + ROOT + 'login.html?next=' + encodeURIComponent('job.html?id=' + j.id) + '">Log in to apply</a></div>'; }
      else if (user.role === 'admin') box = '<a class="btn btn-ghost btn-block" href="' + ROOT + 'admin/applicants.html?job=' + j.id + '">View applicants</a>';
      else if (r.applied) { box = '<div class="flash flash-success">You applied ' + timeAgo(r.applied.created_at) + '. Status: <b>' + esc(STATUS_LABEL[r.applied.status]) + '</b></div><a class="btn btn-ghost btn-block" href="' + ROOT + 'student/applications.html">Track my applications</a>'; bar = '<div class="apply-bar"><div class="ab-info"><span><b>Applied</b>' + esc(STATUS_LABEL[r.applied.status]) + '</span></div><a class="btn btn-ghost" href="' + ROOT + 'student/applications.html">Track</a></div>'; }
      else { box = '<form id="apply-form"><label class="field"><span>Note to employer <small>(optional)</small></span><textarea name="cover_note" rows="3" maxlength="600" data-count="600" placeholder="Why are you a good fit?"></textarea><small class="counter"></small></label><button class="btn btn-primary btn-block" type="submit">Apply now</button></form><p class="hint">Your saved profile and resume are sent with this application.</p>'; bar = '<div class="apply-bar"><div class="ab-info">' + info + '</div><a class="btn btn-primary" href="#apply" id="goto-apply">Apply now</a></div>'; }

      var teaser = !user ? '<section class="panel match-panel"><div class="match-top"><div class="ring lg t-good" style="--s:112px"><b>?</b></div><div><h2>Your resume match</h2><p>Log in to see how your resume scores against this job.</p></div></div><a class="btn btn-ghost btn-block" href="' + ROOT + 'register.html">Create a free account</a></section>' : '';

      $('#job-root').innerHTML =
        '<section class="job-hero"><div class="container"><a class="back" href="' + ROOT + 'jobs.html">&larr; All jobs</a><div class="jh-row"><div class="avatar lg ' + avClass(j.company) + '">' + esc(initials(j.company)) + '</div><div><h1>' + esc(j.title) + '</h1><p class="company">' + esc(j.company) + '</p>' +
        '<ul class="meta big"><li>' + ic('pin', 16) + esc(j.location) + '</li><li>' + ic('bag', 16) + esc(j.experience) + '</li>' + (j.salary ? '<li>' + ic('rupee', 16) + esc(j.salary) + '</li>' : '') + '<li>' + esc(j.job_type) + '</li></ul></div></div></div></section>' +
        '<section class="section tight"><div class="container detail-grid"><article class="panel"><h2>About this job</h2><div class="prose">' + esc(j.description).replace(/\n/g, '<br>') + '</div><h2>Skills required</h2><div class="chips">' + chips(j.skills, 20) + '</div></article>' +
        '<aside class="side-stack"><div class="panel apply-box" id="apply"><dl class="facts"><div><dt>Posted</dt><dd>' + timeAgo(j.created_at) + '</dd></div><div><dt>Openings</dt><dd>' + j.openings + '</dd></div><div><dt>Category</dt><dd>' + esc(j.category) + '</dd></div><div><dt>Applicants</dt><dd>' + r.applicants + '</dd></div></dl>' + box + '</div>' + (m ? matchPanel(m, j) : teaser) + '</aside></div></section>' + bar;

      counters($('#job-root')); animate($('#job-root'));
      var f = $('#apply-form');
      if (f) f.addEventListener('submit', function (e) {
        e.preventDefault(); var b = $('button', f); busy(b, true, 'Sending...'); clearFlash();
        api('apply', { body: { job_id: j.id, cover_note: f.cover_note.value } }).then(function (a) {
          if (a.ok) { flashNext('success', 'Application sent. You can track it under My applications.'); location.reload(); }
          else { busy(b, false); if (a.error.indexOf('resume') > -1) { flashNext('error', a.error); go('student/profile.html'); } else flash('error', a.error); }
        });
      });
    });
  };

  pages.login = function () {
    pwWidgets();
    $('#login-form').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, b = $('button[type=submit]', f); busy(b, true, 'Logging in...'); clearFlash();
      api('login', { body: { email: f.email.value, password: f.password.value } }).then(function (r) {
        if (!r.ok) { busy(b, false); return flash('error', r.error); }
        var next = qs.get('next') || '';
        if (r.user.role === 'admin') go('admin/index.html');
        else go(/^[a-z0-9\-]+\.html(\?[a-z0-9=&%_\-]*)?$/i.test(next) ? next : 'index.html');
      });
    });
  };

  pages.register = function () {
    pwWidgets();
    $('#reg-form').addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, b = $('button[type=submit]', f); clearFlash();
      var err = '';
      if (f.name.value.trim().length < 2) err = 'Enter your full name.';
      else if (!/^\S+@\S+\.\S+$/.test(f.email.value)) err = 'Enter a valid email address.';
      else if (f.password.value.length < 8) err = 'Password must be at least 8 characters.';
      else if (f.password.value !== f.confirm.value) err = 'Passwords do not match.';
      if (err) return flash('error', err);
      busy(b, true, 'Creating account...');
      api('register', { body: { name: f.name.value, email: f.email.value, phone: f.phone.value, password: f.password.value, confirm: f.confirm.value } }).then(function (r) {
        if (!r.ok) { busy(b, false); return flash('error', r.error); }
        flashNext('success', 'Account created. Add your skills and resume so we can match you to jobs.'); go('student/profile.html');
      });
    });
  };

  pages.profile = function () {
    var f = $('#profile-form'), extracted = null;
    $('[name=experience]', f).innerHTML = opts(EXP, '');
    function skillPreview() { $('#skill-preview').innerHTML = chips(f.skills.value, 14); }
    f.skills.addEventListener('input', skillPreview);
    api('profile').then(function (r) {
      if (!r.ok) return flash('error', r.error);
      var p = r.profile;
      ['name', 'phone', 'headline', 'location', 'college', 'education', 'grad_year', 'skills', 'about'].forEach(function (k) { f[k].value = p[k] || ''; });
      f.experience.value = p.experience || 'Fresher';
      counters(f); showCard(p, r.pct); skillPreview();
      if (p.resume_name && r.resume_chars < 80) note('warn', 'Your saved resume has no readable text, so ATS matching ignores it. Upload a text PDF or DOCX.');
    });
    function showCard(p, pct) {
      $('#pc-av').textContent = initials(p.name); $('#pc-name').textContent = p.name; $('#pc-head').textContent = p.headline || 'Add a headline'; $('#pc-mail').textContent = p.email;
      $('#pc-pct').textContent = pct + '%'; setTimeout(function () { $('#pc-bar').style.width = pct + '%'; }, 100);
      $('#pc-resume').innerHTML = p.resume_name ? ic('doc', 16) + esc(p.resume_name) : '';
      $('#pc-hint').classList.toggle('hidden', pct >= 100);
    }
    function note(type, msg) { var n = $('#resume-note'); n.className = 'resume-note ' + type; n.textContent = msg; }
    var fi = $('.dropzone input');
    fi.addEventListener('change', function () {
      var l = $('[data-file-label]'), dz = fi.closest('.dropzone'), file = fi.files[0];
      extracted = null; $('#resume-note').className = 'resume-note hidden';
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) { l.textContent = 'File is larger than 2 MB'; fi.value = ''; dz.classList.remove('has'); return; }
      l.textContent = file.name; dz.classList.add('has');
      if (/\.doc$/i.test(file.name)) return note('warn', 'Old .doc files are hard for ATS software to read. Save it as PDF or DOCX for better results.');
      note('info', 'Reading your resume...');
      readResume(file).then(function (t) {
        extracted = t;
        var w = wordCount(t);
        if (w < 40) note('warn', 'We could not read text from this file. If it is a scanned image or a design export, ATS software cannot read it either. Export a text PDF or DOCX.');
        else note('ok', 'Readable by ATS: ' + w + ' words found. Check it against a job on the ATS check page.');
      }).catch(function () { note('info', 'Resume selected. Text will be read on the server.'); });
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var b = $('button[type=submit]', f); busy(b, true, 'Saving...'); clearFlash();
      var fd = new FormData(f); if (extracted) fd.append('resume_text', extracted);
      api('profile_save', { body: fd }).then(function (r) {
        busy(b, false);
        if (!r.ok) return flash('error', r.error);
        flash('success', 'Profile saved.'); window.scrollTo({ top: 0, behavior: 'smooth' });
        api('profile').then(function (x) { if (x.ok) { showCard(x.profile, x.pct); $('[data-file-label]').textContent = 'Choose a file'; $('.dropzone').classList.remove('has'); fi.value = ''; extracted = null; user.name = x.profile.name; layout(); } });
      });
    });
  };

  pages.check = function () {
    var jobSel = $('#c-job'), form = $('#check-form'), upText = '', saved = false;
    api('job_options').then(function (r) {
      if (!r.ok) return flash('error', r.error);
      jobSel.innerHTML = '<option value="">No job - only check my resume</option>' + r.jobs.map(function (j) { return '<option value="' + j.id + '"' + (qs.get('job') === String(j.id) ? ' selected' : '') + '>' + esc(j.title) + ' - ' + esc(j.company) + '</option>'; }).join('');
    });
    api('profile').then(function (r) {
      saved = r.ok && r.resume_chars >= 80;
      var s = $('#src-saved'); s.disabled = !saved; $('#saved-hint').textContent = saved ? r.profile.resume_name : 'No readable resume saved yet';
      (saved ? s : $('#src-upload')).checked = true; srcChange();
    });
    function srcChange() { var v = $('input[name=src]:checked').value; $('#box-upload').classList.toggle('hidden', v !== 'upload'); $('#box-paste').classList.toggle('hidden', v !== 'paste'); }
    $$('input[name=src]').forEach(function (i) { i.addEventListener('change', srcChange); });
    var fi = $('#c-file'), fn = $('#c-file-name');
    fi.addEventListener('change', function () {
      var file = fi.files[0]; upText = ''; if (!file) return;
      if (file.size > 2 * 1024 * 1024) { fn.textContent = 'File is larger than 2 MB'; fi.value = ''; return; }
      fn.textContent = 'Reading ' + file.name + '...';
      readResume(file).then(function (t) { upText = t; fn.textContent = file.name + (wordCount(t) < 40 ? ' - no readable text found' : ' - ' + wordCount(t) + ' words read'); }).catch(function () { fn.textContent = file.name + ' - could not read in browser'; });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault(); clearFlash();
      var src = $('input[name=src]:checked').value, text = '';
      if (src === 'upload') { text = upText; if (!text) return flash('error', 'Choose a PDF or DOCX file with readable text.'); }
      if (src === 'paste') { text = $('#c-text').value.trim(); if (text.length < 80) return flash('error', 'Paste your full resume text first.'); }
      var b = $('button[type=submit]', form); busy(b, true, 'Checking...');
      api('ats_check', { body: { job_id: +jobSel.value || 0, text: text } }).then(function (r) {
        busy(b, false); if (!r.ok) return flash('error', r.error);
        render(r); $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    function render(r) {
      var m = r.match, out = '', pass = r.checks.filter(function (c) { return c.level === 'pass'; }).length, tips = [];
      if (m) {
        out += '<section class="panel"><div class="result-head">' + ring(m.score, m.tier, 'xl') + '<div><h2>' + m.score + '% match for ' + esc(r.job.title) + '</h2><span class="tier t-' + m.tier + '">' + m.label + '</span><p class="muted small" style="margin-top:.4rem">' + esc(r.job.company) + '</p></div></div>' + bars(m.parts) +
          (m.matched.length ? '<h3 class="small strong">Found in your resume</h3><div class="chips" style="margin:.4rem 0 1rem">' + chipList(m.matched.concat(m.keywords_hit), 20, 'ok') + '</div>' : '') +
          (m.missing.length || m.keywords_miss.length ? '<h3 class="small strong">Not found</h3><div class="chips" style="margin-top:.4rem">' + chipList(m.missing.concat(m.keywords_miss), 20, 'miss') + '</div>' : '') + '</section>';
      }
      r.checks.forEach(function (c) { if (c.level === 'fail') tips.push(c.hint); });
      if (m && m.missing.length) tips.push('Add these to your Skills section only if you have really used them: ' + m.missing.join(', ') + '.');
      if (m && m.keywords_miss.length) tips.push('The job post also mentions ' + m.keywords_miss.slice(0, 5).join(', ') + '. Use these exact words in project descriptions where it is true.');
      r.checks.forEach(function (c) { if (c.level === 'warn') tips.push(c.hint); });
      out += '<section class="panel"><div class="section-head" style="margin-bottom:.4rem"><h2 style="margin:0">Resume health</h2><span class="tier ' + (pass === r.checks.length ? 't-strong' : pass >= r.checks.length * .6 ? 't-good' : 't-low') + '">' + pass + ' of ' + r.checks.length + ' passed</span></div><ul class="checks">' +
        r.checks.map(function (c) { return '<li class="' + c.level + '"><span class="ico">' + (c.level === 'pass' ? '&#10003;' : c.level === 'warn' ? '!' : '&#10005;') + '</span><div><strong>' + esc(c.label) + '</strong><span class="h">' + esc(c.hint) + '</span></div></li>'; }).join('') + '</ul></section>';
      if (tips.length) out += '<section class="panel"><h2>What to fix first</h2><ol class="tips">' + tips.slice(0, 6).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol></section>';
      $('#result').innerHTML = '<div class="result-stack">' + out + '</div>'; animate($('#result'));
    }
  };

  function ar(label, html, cls) { return '<td' + (cls ? ' class="' + cls + '"' : '') + ' data-label="' + label + '">' + html + '</td>'; }

  pages.applications = function () {
    api('my_applications').then(function (r) {
      if (!r.ok) return flash('error', r.error);
      var a = r.applications, c = function (s) { return a.filter(function (x) { return x.status === s; }).length; };
      $('#stats').innerHTML = [['Applied', a.length], ['Shortlisted', c('shortlisted')], ['Hired', c('hired')], ['Not selected', c('rejected')]].map(function (x) { return '<div class="stat"><b>' + x[1] + '</b><span>' + x[0] + '</span></div>'; }).join('');
      $('#list').innerHTML = !a.length ? '<div class="empty-box"><h3>No applications yet</h3><p>Find a job that fits you and apply in one click.</p><a class="btn btn-primary" href="' + ROOT + 'jobs.html">Browse jobs</a></div>' :
        '<div class="table-wrap"><table class="table"><thead><tr><th>Job</th><th>Location</th><th>Match</th><th>Applied</th><th>Status</th></tr></thead><tbody>' + a.map(function (x) {
          return '<tr>' + ar('Job', '<a class="strong" href="' + ROOT + 'job.html?id=' + x.job_id + '">' + esc(x.title) + '</a><br><small class="muted">' + esc(x.company) + '</small>', 'full') + ar('Location', esc(x.location)) +
            ar('ATS match', x.match_score != null ? '<span class="tier t-' + tierOf(+x.match_score) + '">' + x.match_score + '%</span>' : '-') + ar('Applied', timeAgo(x.created_at)) + ar('Status', statusPill(x.status)) + '</tr>';
        }).join('') + '</tbody></table></div>';
    });
  };

  pages.admin = function () {
    api('admin_stats').then(function (r) {
      if (!r.ok) return flash('error', r.error);
      var s = r.stats;
      $('#stats').innerHTML = [['Total jobs', s.jobs], ['Open jobs', s.open_jobs], ['Students', s.students], ['Applications', s.apps]].map(function (x) { return '<div class="stat"><b>' + x[1] + '</b><span>' + x[0] + '</span></div>'; }).join('');
      $('#recent').innerHTML = !r.recent.length ? '<div class="empty-box"><h3>No applications yet</h3><p>Applications appear here as students apply.</p></div>' :
        '<div class="table-wrap"><table class="table"><thead><tr><th>Student</th><th>Job</th><th>Applied</th><th>Status</th></tr></thead><tbody>' + r.recent.map(function (x) {
          return '<tr>' + ar('Student', '<span class="strong">' + esc(x.name) + '</span>') + ar('Job', esc(x.title) + '<br><small class="muted">' + esc(x.company) + '</small>') + ar('Applied', timeAgo(x.created_at)) + ar('Status', statusPill(x.status)) + '</tr>';
        }).join('') + '</tbody></table></div><p style="margin-top:1rem"><a class="link" href="applicants.html">View all applicants</a></p>';
    });
  };

  pages.adminjobs = function () {
    function load() {
      api('admin_jobs').then(function (r) {
        if (!r.ok) return flash('error', r.error);
        $('#jobs').innerHTML = !r.jobs.length ? '<div class="empty-box"><h3>You have not posted any jobs</h3><a class="btn btn-primary" href="post-job.html">Post your first job</a></div>' :
          '<div class="table-wrap"><table class="table"><thead><tr><th>Job</th><th>Type</th><th>Applicants</th><th>Status</th><th>Actions</th></tr></thead><tbody>' + r.jobs.map(function (j) {
            return '<tr>' + ar('Job', '<a class="strong" href="' + ROOT + 'job.html?id=' + j.id + '">' + esc(j.title) + '</a><br><small class="muted">' + esc(j.company) + ' &middot; ' + esc(j.location) + '</small>', 'full') + ar('Type', esc(j.job_type)) +
              ar('Applicants', '<a class="link" href="applicants.html?job=' + j.id + '">' + j.apps + ' ranked</a>') + ar('Status', '<span class="status ' + (j.status === 'open' ? 'st-hired' : 'st-rejected') + '">' + (j.status === 'open' ? 'Open' : 'Closed') + '</span>') +
              '<td class="actions"><a class="btn btn-sm btn-ghost" href="post-job.html?id=' + j.id + '">Edit</a><button class="btn btn-sm btn-ghost" data-act="toggle_job" data-id="' + j.id + '">' + (j.status === 'open' ? 'Close' : 'Reopen') + '</button><button class="btn btn-sm btn-danger" data-act="delete_job" data-id="' + j.id + '">Delete</button></td></tr>';
          }).join('') + '</tbody></table></div>';
      });
    }
    $('#jobs').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-act]'); if (!b) return;
      if (b.dataset.act === 'delete_job' && !confirm('Delete this job and all its applications?')) return;
      api(b.dataset.act, { body: { id: +b.dataset.id } }).then(function (r) { clearFlash(); if (r.ok) { flash('success', b.dataset.act === 'delete_job' ? 'Job deleted.' : 'Job status changed.'); load(); } else flash('error', r.error); });
    });
    load();
  };

  pages.postjob = function () {
    var f = $('#job-form'), id = +(qs.get('id') || 0);
    f.job_type.innerHTML = opts(TYPES, ''); f.category.innerHTML = opts(CATS, ''); f.experience.innerHTML = opts(EXP, '');
    if (id) {
      $('#title').textContent = 'Edit job'; f.submit_btn.textContent = 'Save changes';
      api('get_job_admin', { query: { id: id } }).then(function (r) { if (!r.ok) return flash('error', r.error); ['title', 'company', 'location', 'job_type', 'category', 'experience', 'salary', 'skills', 'description', 'openings'].forEach(function (k) { f[k].value = r.job[k] || ''; }); });
    }
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var b = f.submit_btn; clearFlash(); busy(b, true, 'Saving...');
      var d = {}; ['title', 'company', 'location', 'job_type', 'category', 'experience', 'salary', 'skills', 'description', 'openings'].forEach(function (k) { d[k] = f[k].value; }); d.id = id;
      api('save_job', { body: d }).then(function (r) {
        if (!r.ok) { busy(b, false); return flash('error', r.error); }
        flashNext('success', id ? 'Job updated.' : 'Job posted. Students can apply now.'); go('admin/jobs.html');
      });
    });
  };

  pages.applicants = function () {
    var job = qs.get('job') || '', all = [], fStatus = '', fMin = 0;
    if (job) $('#show-all').classList.remove('hidden');
    function paint() {
      var list = all.filter(function (a) { return (!fStatus || a.status === fStatus) && a.match >= fMin; });
      $('#count').innerHTML = '<b>' + list.length + '</b> of ' + all.length + ' applicants &middot; ranked by ATS match';
      $('#list').innerHTML = !all.length ? '<div class="empty-box"><h3>No applicants yet</h3><p>Students who apply will show up here, ranked by how well their resume matches the job skills.</p></div>' :
        !list.length ? '<div class="empty-box"><h3>No applicants match this filter</h3><p>Try a lower match score or a different status.</p></div>' :
        '<div class="cand-list">' + list.map(function (a) {
          var edu = ((a.education || '') + (a.college ? ' at ' + a.college : '') + (a.grad_year ? ', ' + a.grad_year : '')).trim();
          return '<article class="cand"><div class="avatar ' + avClass(a.name) + '">' + esc(initials(a.name)) + '</div>' +
            '<div class="cand-main"><h3>' + esc(a.name) + ' ' + statusPill(a.status) + '</h3><p class="muted">' + esc(a.headline || 'No headline') + '</p>' + (edu ? '<p class="small">' + esc(edu) + '</p>' : '') +
            (a.matched.length ? '<div class="kw"><small>Has</small>' + chipList(a.matched, 6, 'ok') + '</div>' : '') +
            (a.missing.length ? '<div class="kw"><small>Missing</small>' + chipList(a.missing, 5, 'miss') + '</div>' : '') +
            (a.cover_note ? '<blockquote>' + esc(a.cover_note).replace(/\n/g, '<br>') + '</blockquote>' : '') +
            '<p class="small muted">' + (job ? '' : 'For <b>' + esc(a.title) + '</b> at ' + esc(a.company) + ' &middot; ') + timeAgo(a.created_at) + ' &middot; <a href="mailto:' + esc(a.email) + '">' + esc(a.email) + '</a>' + (a.phone ? ' &middot; ' + esc(a.phone) : '') + '</p></div>' +
            '<div class="cand-score">' + ring(a.match, a.tier, 'lg') + '<span class="tier t-' + a.tier + '">' + a.label + '</span></div>' +
            '<div class="cand-actions">' + (a.has_resume ? '<a class="btn btn-sm btn-ghost" href="' + API + '?action=resume&id=' + a.user_id + '">Download resume</a>' : '<span class="small muted">No resume uploaded</span>') +
            (a.status === 'applied' ? '<button class="btn btn-sm btn-primary" data-q="shortlisted" data-id="' + a.id + '">Shortlist</button><button class="btn btn-sm btn-danger" data-q="rejected" data-id="' + a.id + '">Reject</button>' : '') +
            '<select data-id="' + a.id + '" aria-label="Change status">' + Object.keys(STATUS_LABEL).map(function (k) { return '<option value="' + k + '"' + (a.status === k ? ' selected' : '') + '>' + STATUS_LABEL[k] + '</option>'; }).join('') + '</select></div></article>';
        }).join('') + '</div>';
      animate($('#list'));
    }
    api('applicants', { query: { job: job, sort: 'match' } }).then(function (r) {
      if (!r.ok) return flash('error', r.error);
      all = r.applicants; if (job && all[0]) $('#title').textContent = 'Applicants for ' + all[0].title; paint();
    });
    $('#f-status').addEventListener('click', function (e) {
      var b = e.target.closest('.pill'); if (!b) return; fStatus = b.dataset.s;
      $$('.pill', this).forEach(function (p) { p.classList.toggle('on', p === b); }); paint();
    });
    $('#f-min').addEventListener('change', function () { fMin = +this.value; paint(); });
    function setStatus(id, st) {
      api('set_status', { body: { id: id, status: st } }).then(function (r) {
        clearFlash(); if (!r.ok) return flash('error', r.error);
        all.forEach(function (a) { if (a.id === id) a.status = st; }); flash('success', 'Status updated.'); paint();
      });
    }
    $('#list').addEventListener('change', function (e) { var s = e.target.closest('select[data-id]'); if (s) setStatus(+s.dataset.id, s.value); });
    $('#list').addEventListener('click', function (e) { var b = e.target.closest('button[data-q]'); if (b) setStatus(+b.dataset.id, b.dataset.q); });
  };

  /* ---------- boot ---------- */
  api('me').then(function (r) {
    user = r.ok ? r.user : null;
    var guest = document.body.dataset.guest;
    if (guest && user) return go(user.role === 'admin' ? 'admin/index.html' : 'index.html');
    if (role && (!user || user.role !== role)) {
      if (!user) { flashNext('error', 'Please log in to continue.'); return go('login.html'); }
      return go('index.html');
    }
    if (user) document.body.dataset.user = user.role;
    layout();
    var f = sessionStorage.getItem('flash');
    if (f) { sessionStorage.removeItem('flash'); f = JSON.parse(f); flash(f[0], f[1]); }
    if (pages[page]) pages[page]();
  });
})();
