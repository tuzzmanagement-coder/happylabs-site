/* Happy Labs accounts and cloud saves. Shared by the home page and every game.
   Uses Supabase. The publishable key below is safe to be public: row level security
   on the "saves" table means each player can only read and write their own rows. */
(function () {
  'use strict';
  var URL_ = 'https://zyzytgnfdekjaeqgtsej.supabase.co';
  var KEY = 'sb_publishable_ANJuOPdYRv877TwcKSgSQA_M5B7wovz';
  var LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.112.4';

  var sb = null, user = null, listeners = [], readyP = null, failed = false;

  function emit() {
    setTimeout(function () {
      listeners.slice().forEach(function (f) { try { f(user) } catch (e) { console.error(e) } });
    }, 0);
  }
  function loadLib() {
    return new Promise(function (res, rej) {
      if (window.supabase && window.supabase.createClient) return res();
      var s = document.createElement('script');
      s.src = LIB; s.onload = function () { res() }; s.onerror = function () { rej(new Error('Could not load the account library')) };
      document.head.appendChild(s);
    });
  }
  function init() {
    if (readyP) return readyP;
    readyP = loadLib().then(function () {
      sb = window.supabase.createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      sb.auth.onAuthStateChange(function (ev, s) {
        var u = (s && s.user) || null, changed = (u && u.id) !== (user && user.id);
        user = u;
        if (ev === 'PASSWORD_RECOVERY') setTimeout(function () { openDlg('recover') }, 50);
        if (changed) emit();
      });
      return sb.auth.getSession().then(function (r) {
        user = r && r.data && r.data.session ? r.data.session.user : null;
        emit();
        return true;
      });
    }).catch(function (e) { failed = true; console.warn('[HLCloud]', e.message); emit(); return false; });
    return readyP;
  }

  /* ---------- dialog ---------- */
  try{if(!document.querySelector('link[data-hlg]')){var gl=document.createElement('link');gl.rel='stylesheet';gl.href='/glass.css';gl.setAttribute('data-hlg','1');document.head.appendChild(gl)}}catch(e){}
  var css = '.hlc-ov{position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;background:rgba(5,6,8,.78);padding:16px;font-family:"DM Sans","IBM Plex Sans",system-ui,sans-serif}' +
    '.hlc-ov.on{display:flex}' +
    '.hlc-card{width:min(400px,100%);max-height:100%;overflow:auto;background:#161718;color:#f3f2ee;border:1px solid #2a2b2e;border-radius:20px;padding:26px;box-shadow:0 30px 80px #000a}' +
    '.hlc-card h2{margin:0 0 6px;font:800 26px "Bricolage Grotesque","Arial Black",system-ui,sans-serif;letter-spacing:-.01em}' +
    '.hlc-card p{margin:0 0 14px;color:#b9b9b4;font-size:14px;line-height:1.5}' +
    '.hlc-tabs{display:flex;gap:6px;margin:0 0 16px;background:#0d0d0e;border:1px solid #2a2b2e;border-radius:999px;padding:4px}' +
    '.hlc-tabs button{flex:1;border:0;border-radius:999px;padding:9px 10px;background:transparent;color:#9b9b96;font-weight:700;font-size:14px;font-family:inherit;cursor:pointer}' +
    '.hlc-tabs button.on{background:#ffd600;color:#111214}' +
    '.hlc-card label{display:block;margin:12px 0 6px;font-weight:700;font-size:11px;font-family:inherit;letter-spacing:.12em;text-transform:uppercase;color:#9b9b96}' +
    '.hlc-card input{width:100%;box-sizing:border-box;background:#0d0d0e;border:1px solid #2a2b2e;color:#f3f2ee;border-radius:12px;padding:12px 14px;font-weight:500;font-size:16px;font-family:inherit}' +
    '.hlc-card input:focus{outline:2px solid #ffd600;outline-offset:1px}' +
    '.hlc-msg{min-height:20px;margin:12px 0 0;font-size:14px;color:#9b9b96}.hlc-msg.err{color:#ff8a80}.hlc-msg.ok{color:#7fe3a8}' +
    '.hlc-go{width:100%;margin-top:14px;border:0;border-radius:999px;padding:13px 20px;background:#ffd600;color:#111214;font:800 16px "Bricolage Grotesque","Arial Black",system-ui,sans-serif;cursor:pointer;box-shadow:0 5px 0 #b39500}' +
    '.hlc-go:active{transform:translateY(3px);box-shadow:0 2px 0 #b39500}.hlc-go[disabled]{opacity:.55;cursor:default}' +
    '.hlc-ghost{width:100%;margin-top:10px;background:transparent;color:#f3f2ee;border:1px solid #2a2b2e;border-radius:999px;padding:11px 18px;font-weight:700;font-size:15px;font-family:inherit;cursor:pointer}' +
    '.hlc-link{background:none;border:0;color:#9b9b96;font-weight:500;font-size:13px;font-family:inherit;text-decoration:underline;cursor:pointer;padding:8px 0 0}' +
    '.hlc-who{background:#0d0d0e;border:1px solid #2a2b2e;border-radius:12px;padding:12px 14px;font-weight:500;word-break:break-all;margin:0 0 6px}';
  var ov = null, mode = 'in', busy = false;

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  function ensureDlg() {
    if (ov) return;
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    ov = el('div', 'hlc-ov'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    // keep typing in the dialog away from game hotkeys
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { ov.addEventListener(t, function (e) { e.stopPropagation(); if (t === 'keydown' && e.key === 'Escape') closeDlg(); }); });
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) closeDlg(); });
    document.body.appendChild(ov);
  }
  function closeDlg() { if (ov) ov.classList.remove('on'); }
  function setMsg(t, kind) { var m = ov.querySelector('.hlc-msg'); if (m) { m.textContent = t || ''; m.className = 'hlc-msg' + (kind ? ' ' + kind : ''); } }

  function openDlg(m) {
    ensureDlg(); mode = m || 'in';
    if (!sb) { render(); ov.classList.add('on'); init().then(render); return; }
    render(); ov.classList.add('on');
  }
  function render() {
    ov.textContent = '';
    var card = el('div', 'hlc-card'); ov.appendChild(card);
    if (failed) {
      card.appendChild(el('h2', null, 'Accounts unavailable'));
      card.appendChild(el('p', null, 'Could not reach the account service. Check your connection and try again. Your game still saves on this device.'));
      var c0 = el('button', 'hlc-ghost', 'Close'); c0.type = 'button'; c0.onclick = closeDlg; card.appendChild(c0); return;
    }
    if (!sb) { card.appendChild(el('h2', null, 'Loading…')); return; }
    if (user && mode !== 'recover') {
      card.appendChild(el('h2', null, 'Your account'));
      card.appendChild(el('p', null, 'Signed in. Your game progress saves online and follows you to any device.'));
      card.appendChild(el('div', 'hlc-who', user.email || 'Signed in'));
      var so = el('button', 'hlc-go', 'Sign out'); so.type = 'button';
      so.onclick = function () { so.disabled = true; setMsg('Saving your progress…'); api.signOut().then(function (r) { if (r && r.error) { so.disabled = false; setMsg(r.error, 'err'); } else closeDlg(); }); };
      card.appendChild(so);
      var cl = el('button', 'hlc-ghost', 'Close'); cl.type = 'button'; cl.onclick = closeDlg; card.appendChild(cl);
      card.appendChild(el('div', 'hlc-msg')); return;
    }
    if (mode === 'recover') {
      card.appendChild(el('h2', null, 'New password'));
      card.appendChild(el('p', null, 'Choose a new password for your account.'));
      var lp = el('label', null, 'New password'); lp.htmlFor = 'hlc-np'; card.appendChild(lp);
      var ip = el('input'); ip.type = 'password'; ip.id = 'hlc-np'; ip.autocomplete = 'new-password'; ip.minLength = 8; card.appendChild(ip);
      var sv = el('button', 'hlc-go', 'Save password'); sv.type = 'button';
      sv.onclick = function () {
        if (ip.value.length < 8) { setMsg('Use at least 8 characters.', 'err'); return; }
        sv.disabled = true; sb.auth.updateUser({ password: ip.value }).then(function (r) { sv.disabled = false; if (r.error) setMsg(r.error.message, 'err'); else { setMsg('Password updated.', 'ok'); setTimeout(function () { mode = 'in'; closeDlg(); }, 900); } });
      };
      card.appendChild(sv); card.appendChild(el('div', 'hlc-msg')); return;
    }
    var up = mode === 'up';
    card.appendChild(el('h2', null, up ? 'Create account' : 'Sign in'));
    card.appendChild(el('p', null, 'Save your progress online and pick it up on any device. Playing without an account still works.'));
    var tabs = el('div', 'hlc-tabs'); tabs.setAttribute('role', 'tablist');
    [['in', 'Sign in'], ['up', 'Create account']].forEach(function (t) {
      var b = el('button', t[0] === mode ? 'on' : '', t[1]); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', t[0] === mode ? 'true' : 'false');
      b.onclick = function () { mode = t[0]; render(); }; tabs.appendChild(b);
    });
    card.appendChild(tabs);
    var le = el('label', null, 'Email'); le.htmlFor = 'hlc-em'; card.appendChild(le);
    var ie = el('input'); ie.type = 'email'; ie.id = 'hlc-em'; ie.autocomplete = 'email'; card.appendChild(ie);
    var lp2 = el('label', null, 'Password'); lp2.htmlFor = 'hlc-pw'; card.appendChild(lp2);
    var ipw = el('input'); ipw.type = 'password'; ipw.id = 'hlc-pw'; ipw.autocomplete = up ? 'new-password' : 'current-password'; ipw.minLength = 8; card.appendChild(ipw);
    var go = el('button', 'hlc-go', up ? 'Create account' : 'Sign in'); go.type = 'button'; card.appendChild(go);
    var msg = el('div', 'hlc-msg'); msg.setAttribute('role', 'status'); card.appendChild(msg);
    function submit() {
      var em = ie.value.trim(), pw = ipw.value;
      if (!em || em.indexOf('@') < 1) { setMsg('Enter a valid email.', 'err'); return; }
      if (pw.length < 8) { setMsg('Use at least 8 characters for the password.', 'err'); return; }
      go.disabled = true; setMsg(up ? 'Creating your account…' : 'Signing in…');
      (up ? api.signUp(em, pw) : api.signIn(em, pw)).then(function (r) {
        go.disabled = false;
        if (r.error) { setMsg(r.error, 'err'); return; }
        if (r.confirm) { setMsg('Account created. Check your email for a confirmation link, then come back and sign in.', 'ok'); return; }
        closeDlg();
      });
    }
    go.onclick = submit;
    [ie, ipw].forEach(function (i) { i.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); }); });
    if (!up) {
      var fg = el('button', 'hlc-link', 'Forgot password?'); fg.type = 'button';
      fg.onclick = function () {
        var em = ie.value.trim(); if (!em) { setMsg('Enter your email above first.', 'err'); return; }
        sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + '/' }).then(function (r) { if (r.error) setMsg(r.error.message, 'err'); else setMsg('If that email has an account, a reset link is on its way.', 'ok'); });
      };
      card.appendChild(fg);
    }
    var cl2 = el('button', 'hlc-ghost', 'Not now'); cl2.type = 'button'; cl2.onclick = closeDlg; card.appendChild(cl2);
    setTimeout(function () { ie.focus(); }, 30);
  }

  /* ---------- public api ---------- */
  var api = {
    init: init,
    available: function () { return !failed; },
    user: function () { return user; },
    email: function () { return user ? user.email : null; },
    onChange: function (f) { listeners.push(f); },
    beforeSignOut: null,
    openAuth: function () { openDlg('in'); },
    openAccount: function () { openDlg(user ? 'in' : 'in'); },
    signIn: function (email, pw) {
      return init().then(function () { return sb.auth.signInWithPassword({ email: email, password: pw }); })
        .then(function (r) { return r.error ? { error: nice(r.error) } : {}; });
    },
    signUp: function (email, pw) {
      return init().then(function () { return sb.auth.signUp({ email: email, password: pw, options: { emailRedirectTo: location.origin + '/' } }); })
        .then(function (r) {
          if (r.error) return { error: nice(r.error) };
          if (r.data && r.data.user && r.data.user.identities && r.data.user.identities.length === 0) return { error: 'That email already has an account. Try signing in.' };
          return r.data && r.data.session ? {} : { confirm: true };
        });
    },
    signOut: function () {
      var pre = api.beforeSignOut ? Promise.resolve(api.beforeSignOut()).catch(function () { return false; }) : Promise.resolve(true);
      return pre.then(function (ok) {
        if (ok === false) return { error: 'Could not upload your latest progress. Check your connection and try again.' };
        return sb.auth.signOut().then(function (r) { return r.error ? { error: r.error.message } : {}; });
      });
    },
    getSaves: function (game) {
      return init().then(function () { return sb.from('saves').select('slot,data,updated_at').eq('game', game); })
        .then(function (r) { return r.error ? { error: r.error.message } : { data: r.data || [] }; })
        .catch(function (e) { return { error: e.message }; });
    },
    putSave: function (game, slot, data) {
      if (!user) return Promise.resolve({ error: 'not signed in' });
      return sb.from('saves').upsert({ user_id: user.id, game: game, slot: slot, data: data, updated_at: new Date().toISOString() }, { onConflict: 'user_id,game,slot' })
        .then(function (r) { return r.error ? { error: r.error.message } : {}; })
        .catch(function (e) { return { error: e.message }; });
    },
    delSave: function (game, slot) {
      if (!user) return Promise.resolve({});
      return sb.from('saves').delete().eq('game', game).eq('slot', slot)
        .then(function (r) { return r.error ? { error: r.error.message } : {}; })
        .catch(function (e) { return { error: e.message }; });
    }
  };
  function nice(e) {
    var m = (e && e.message) || 'Something went wrong';
    if (/invalid login/i.test(m)) return 'Wrong email or password.';
    if (/email not confirmed/i.test(m)) return 'Confirm your email first. Check your inbox for the link.';
    if (/rate limit/i.test(m)) return 'Too many tries. Wait a few minutes and try again.';
    return m;
  }
  api.sb = function () { return sb; };
  // lets other modules (friends, invites) show a dialog in the same style
  api.modal = function (build) {
    ensureDlg(); ov.textContent = '';
    var card = el('div', 'hlc-card'); ov.appendChild(card);
    build(card, closeDlg, el); ov.classList.add('on');
  };
  api.closeModal = closeDlg;
  window.HLCloud = api;
})();
