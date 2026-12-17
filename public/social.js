/* Happy Labs friends, notifications and game invites. Needs cloud.js first.
   Tables: profiles, friendships, game_invites (see README). Row level security does the privacy work. */
(function () {
  'use strict';
  var C = window.HLCloud;
  if (!C) return;
  var sb = null, prof = null, info = {}, pch = null, presence = {}, activity = 'online', hbT = 0, friends = [], reqIn = [], reqOut = [], invites = [], names = {}, listeners = [], chan = null, reloadT = 0, pollT = 0, started = false, loaded = false;
  var INVITE_MS = 30 * 60 * 1000;

  function uid() { var u = C.user(); return u && u.id; }
  function emit() { listeners.slice().forEach(function (f) { try { f(api) } catch (e) { console.error(e) } }); paintBar(); }
  function count() { return reqIn.length + invites.length; }
  function nameOf(id) { return names[id] || 'Player'; }

  /* ---------- data ---------- */
  var EXT = 'user_id,username,display_name,avatar_url,avatar_emoji,avatar_bg,accent,show_online';
  var EXTF = 'user_id,username,display_name,avatar_url,avatar_emoji,avatar_bg,accent,status,last_seen,show_online';
  function ownProfile(id) {
    return sb.from('profiles').select(EXT).eq('user_id', id).maybeSingle().then(function (r) {
      if (r && r.error) return sb.from('profiles').select('user_id,username').eq('user_id', id).maybeSingle();
      return r;
    });
  }
  function load() {
    var id = uid();
    if (!id || !sb) { prof = null; friends = []; reqIn = []; reqOut = []; invites = []; loaded = false; emit(); return Promise.resolve(); }
    return Promise.all([
      ownProfile(id),
      sb.from('friendships').select('id,requester,addressee,status,created_at'),
      sb.from('game_invites').select('id,from_user,to_user,game,room,status,created_at').eq('to_user', id).eq('status', 'pending').gte('created_at', new Date(Date.now() - INVITE_MS).toISOString())
    ]).then(function (r) {
      prof = (r[0] && r[0].data) || null;
      var fs = (r[1] && r[1].data) || [], inv = (r[2] && r[2].data) || [];
      friends = []; reqIn = []; reqOut = [];
      var ids = {};
      fs.forEach(function (f) {
        var other = f.requester === id ? f.addressee : f.requester; ids[other] = 1;
        if (f.status === 'accepted') friends.push({ rowId: f.id, userId: other });
        else if (f.addressee === id) reqIn.push({ rowId: f.id, userId: other, at: f.created_at });
        else reqOut.push({ rowId: f.id, userId: other });
      });
      invites = inv.map(function (i) { ids[i.from_user] = 1; return { id: i.id, from: i.from_user, game: i.game, room: i.room, at: i.created_at }; });
      var need = Object.keys(ids).filter(function (k) { return !names[k]; });
      if (prof) { names[id] = prof.username; info[id] = prof; }
      var all = Object.keys(ids);
      if (!all.length) return null;
      return sb.from('profiles').select(EXTF).in('user_id', all).then(function (p) {
        if (p && p.error) return sb.from('profiles').select('user_id,username').in('user_id', all);
        return p;
      }).then(function (p) { ((p && p.data) || []).forEach(function (x) { names[x.user_id] = x.username; info[x.user_id] = x; }); });
    }).then(function () { loaded = true; friends.sort(function (a, b) { return nameOf(a.userId).localeCompare(nameOf(b.userId)); }); emit(); })
      .catch(function (e) { console.warn('[HLSocial]', e && e.message); });
  }
  function reloadSoon() { clearTimeout(reloadT); reloadT = setTimeout(load, 250); }

  function subscribe() {
    unsubscribe();
    var id = uid(); if (!id || !sb || !sb.channel) return;
    try {
      chan = sb.channel('hl-social-' + id)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, reloadSoon)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'game_invites' }, reloadSoon)
        .subscribe();
    } catch (e) { console.warn('[HLSocial] realtime', e && e.message); }
    clearInterval(pollT); pollT = setInterval(function () { if (!document.hidden) load(); }, 60000);
  }
  function startPresence() {
    stopPresence();
    var id = uid(); if (!id || !sb || !sb.channel) return;
    try {
      pch = sb.channel('hl-presence', { config: { presence: { key: id } } });
      pch.on('presence', { event: 'sync' }, function () { try { presence = pch.presenceState() || {}; } catch (e) { presence = {}; } emit(); });
      pch.subscribe(function (st) { if (st === 'SUBSCRIBED') trackNow(); });
    } catch (e) { console.warn('[HLSocial] presence', e && e.message); }
    clearInterval(hbT); hbT = setInterval(heartbeat, 120000); heartbeat();
  }
  function stopPresence() { try { if (pch && sb) sb.removeChannel(pch); } catch (e) { } pch = null; presence = {}; clearInterval(hbT); }
  function trackNow() {
    if (!pch) return;
    try { if (prof && prof.show_online === false) pch.untrack(); else pch.track({ s: activity, t: Date.now() }); } catch (e) { }
  }
  function heartbeat() {
    if (!sb || !uid() || (prof && prof.show_online === false) || document.hidden) return;
    sb.from('profiles').update({ last_seen: new Date().toISOString() }).eq('user_id', uid()).then(function () { }, function () { });
  }
  function presenceOf(id) {
    var a = presence[id];
    if (a && a.length) return a[a.length - 1].s || 'online';
    return 'off';
  }
  function setActivity(a) { a = a || 'online'; if (a === activity) return; activity = a; trackNow(); }
  function unsubscribe() { try { if (chan && sb) sb.removeChannel(chan); } catch (e) { } chan = null; clearInterval(pollT); }

  /* ---------- actions ---------- */
  function setUsername(raw) {
    var u = String(raw || '').trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(u)) return Promise.resolve({ error: 'Use 3 to 20 letters, numbers or underscores.' });
    return sb.from('profiles').insert({ user_id: uid(), username: u }).then(function (r) {
      if (r.error) return { error: r.error.code === '23505' ? 'That username is taken. Try another.' : r.error.message };
      return load().then(function () { return {}; });
    });
  }
  function sendRequest(raw) {
    var u = String(raw || '').trim().toLowerCase().replace(/^@/, '');
    if (!u) return Promise.resolve({ error: 'Enter a username.' });
    return sb.from('profiles').select('user_id,username').eq('username', u).maybeSingle().then(function (r) {
      var t = r && r.data;
      if (!t) return { error: 'No player with that username.' };
      if (t.user_id === uid()) return { error: 'That is you.' };
      names[t.user_id] = t.username;
      if (friends.some(function (f) { return f.userId === t.user_id; })) return { error: 'You are already friends with ' + t.username + '.' };
      if (reqOut.some(function (f) { return f.userId === t.user_id; })) return { error: 'You already sent ' + t.username + ' a request.' };
      var inc = reqIn.filter(function (f) { return f.userId === t.user_id; })[0];
      if (inc) return accept(inc.rowId).then(function () { return { ok: 'You and ' + t.username + ' are now friends.' }; });
      return sb.from('friendships').insert({ requester: uid(), addressee: t.user_id }).then(function (r2) {
        if (r2.error) return { error: r2.error.code === '23505' ? 'A request already exists with ' + t.username + '.' : r2.error.message };
        return load().then(function () { return { ok: 'Request sent to ' + t.username + '.' }; });
      });
    });
  }
  function accept(rowId) { return sb.from('friendships').update({ status: 'accepted' }).eq('id', rowId).then(load); }
  function removeRow(rowId) { return sb.from('friendships').delete().eq('id', rowId).then(load); }
  function inviteFriend(userId, game, room) {
    return sb.from('game_invites').insert({ from_user: uid(), to_user: userId, game: game, room: room }).then(function (r) { return r.error ? { error: r.error.message } : {}; });
  }
  function answerInvite(id, status) { return sb.from('game_invites').update({ status: status }).eq('id', id).then(load); }

  /* ---------- top bar ---------- */
  function $(i) { return document.getElementById(i); }
  function paintBar() {
    var signed = !!uid(), fb = $('friendsBtn'), bb = $('bellBtn'), bn = $('bellN');
    if (fb) fb.hidden = !signed || !prof;
    if (bb) bb.hidden = !signed || !prof;
    if (bn) { var n = count(); bn.hidden = !n; bn.textContent = n > 9 ? '9+' : String(n); }
    if (bb) bb.setAttribute('aria-label', count() ? 'Notifications, ' + count() + ' new' : 'Notifications');
  }

  /* ---------- panels ---------- */
  var tab = 'notes';
  function open(t) {
    if (!uid()) { C.openAuth(); return; }
    if (!prof) { promptUsername(); return; }
    tab = t || tab; draw();
  }
  function draw() {
    C.modal(function (card, close, el) {
      card.appendChild(el('h2', null, 'Friends'));
      var tabs = el('div', 'hlc-tabs'); tabs.setAttribute('role', 'tablist');
      [['notes', 'Notifications' + (count() ? ' (' + count() + ')' : '')], ['list', 'Friends (' + friends.length + ')'], ['add', 'Add friend']].forEach(function (t) {
        var b = el('button', t[0] === tab ? 'on' : '', t[1]); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', t[0] === tab ? 'true' : 'false');
        b.onclick = function () { tab = t[0]; draw(); }; tabs.appendChild(b);
      });
      card.appendChild(tabs);
      var body = el('div', 'hls-body'); card.appendChild(body);
      var msg = el('div', 'hlc-msg'); msg.setAttribute('role', 'status');
      function row(text, sub, btns) {
        var r = el('div', 'hls-row'), t = el('div', 'hls-t'); t.appendChild(el('b', null, text)); if (sub) t.appendChild(el('span', null, sub)); r.appendChild(t);
        var bw = el('div', 'hls-b'); (btns || []).forEach(function (b) { var x = el('button', b[2] || 'hls-btn', b[0]); x.type = 'button'; x.onclick = b[1]; bw.appendChild(x); }); r.appendChild(bw); return r;
      }
      if (tab === 'notes') {
        if (!count()) body.appendChild(el('p', 'hls-empty', 'Nothing new. Friend requests and game invites show up here.'));
        invites.forEach(function (i) {
          var GN = { 'last-snowflake': 'Last Snowflake', 'one-trillion': 'One Trillion' }, gid = /^[a-z0-9-]{2,40}$/.test(i.game || '') ? i.game : 'last-snowflake';
          body.appendChild(row(nameOf(i.from) + ' invited you to play', (GN[gid] || gid) + ' · ' + ago(i.at), [
            ['Join game', function () { answerInvite(i.id, 'accepted').then(function () { location.href = '/' + gid + '/?join=' + encodeURIComponent(i.room) + '&host=' + encodeURIComponent(i.from); }); }, 'hls-btn hls-pri'],
            ['Decline', function () { answerInvite(i.id, 'declined'); }]]));
        });
        reqIn.forEach(function (f) {
          body.appendChild(row(nameOf(f.userId) + ' sent you a friend request', ago(f.at), [
            ['Accept', function () { accept(f.rowId); }, 'hls-btn hls-pri'], ['Decline', function () { removeRow(f.rowId); }]]));
        });
      } else if (tab === 'list') {
        if (!friends.length) body.appendChild(el('p', 'hls-empty', 'No friends yet. Add one by username.'));
        friends.forEach(function (f) { body.appendChild(row(nameOf(f.userId), null, [['Remove', function () { removeRow(f.rowId); }]])); });
        reqOut.forEach(function (f) { body.appendChild(row(nameOf(f.userId), 'Request sent', [['Cancel', function () { removeRow(f.rowId); }]])); });
      } else {
        body.appendChild(el('p', null, 'Your username is ' + prof.username + '. Ask a friend for theirs.'));
        var l = el('label', null, 'Friend\'s username'); l.htmlFor = 'hls-un'; body.appendChild(l);
        var inp = el('input'); inp.type = 'text'; inp.id = 'hls-un'; inp.autocomplete = 'off'; inp.autocapitalize = 'none'; inp.maxLength = 20; body.appendChild(inp);
        var go = el('button', 'hlc-go', 'Send request'); go.type = 'button'; body.appendChild(go);
        var run = function () { go.disabled = true; msg.textContent = 'Sending…'; msg.className = 'hlc-msg'; sendRequest(inp.value).then(function (r) { go.disabled = false; msg.textContent = r.error || r.ok || ''; msg.className = 'hlc-msg ' + (r.error ? 'err' : 'ok'); if (r.ok) inp.value = ''; }); };
        go.onclick = run; inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') run(); });
        setTimeout(function () { inp.focus(); }, 30);
      }
      card.appendChild(msg);
      var cl = el('button', 'hlc-ghost', 'Close'); cl.type = 'button'; cl.onclick = close; card.appendChild(cl);
    });
  }
  function ago(iso) { var m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : Math.round(m / 60) + ' h ago'; }

  function promptUsername() {
    C.modal(function (card, close, el) {
      card.appendChild(el('h2', null, 'Pick a username'));
      card.appendChild(el('p', null, 'Friends find you by this name. Use 3 to 20 lowercase letters, numbers or underscores. You can\'t change it later.'));
      var l = el('label', null, 'Username'); l.htmlFor = 'hls-nm'; card.appendChild(l);
      var inp = el('input'); inp.type = 'text'; inp.id = 'hls-nm'; inp.autocomplete = 'off'; inp.autocapitalize = 'none'; inp.maxLength = 20; card.appendChild(inp);
      var go = el('button', 'hlc-go', 'Save username'); go.type = 'button'; card.appendChild(go);
      var msg = el('div', 'hlc-msg'); msg.setAttribute('role', 'status'); card.appendChild(msg);
      var run = function () { go.disabled = true; msg.textContent = 'Saving…'; setUsername(inp.value).then(function (r) { go.disabled = false; if (r.error) { msg.textContent = r.error; msg.className = 'hlc-msg err'; } else close(); }); };
      go.onclick = run; inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') run(); });
      var n = el('button', 'hlc-ghost', 'Later'); n.type = 'button'; n.onclick = close; card.appendChild(n);
      setTimeout(function () { inp.focus(); }, 30);
    });
  }

  /* ---------- start ---------- */
  var css = '.hls-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px;background:#0d0d0e;border:1px solid #2a2b2e;border-radius:12px;margin:0 0 8px}' +
    '.hls-t{min-width:0}.hls-t b{display:block;font-weight:700;word-break:break-word}.hls-t span{display:block;font-size:13px;color:#9b9b96}' +
    '.hls-b{display:flex;gap:6px;flex:none}.hls-btn{border:1px solid #2a2b2e;background:#161718;color:#f3f2ee;border-radius:999px;padding:8px 14px;font-weight:700;font-size:13px;font-family:inherit;cursor:pointer}' +
    '.hls-pri{background:#ffd600;color:#111214;border-color:#ffd600}.hls-empty{color:#9b9b96;font-size:14px;margin:6px 0 10px}.hls-body{max-height:46vh;overflow:auto;margin-bottom:4px}';
  function start() {
    if (started) return; started = true;
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var fb = $('friendsBtn'), bb = $('bellBtn');
    if (fb) fb.addEventListener('click', function () { open('list'); });
    if (bb) bb.addEventListener('click', function () { open('notes'); });
    C.onChange(function (u) { sb = C.sb(); if (u) { load().then(function () { subscribe(); startPresence(); if (!prof && !window.HLSocialQuiet) promptUsername(); }); } else { unsubscribe(); stopPresence(); prof = null; friends = []; reqIn = []; reqOut = []; invites = []; loaded = false; emit(); } });
    C.init().then(function (ok) { if (!ok) return; sb = C.sb(); if (uid()) load().then(function () { subscribe(); startPresence(); if (!prof && !window.HLSocialQuiet) promptUsername(); }); });
  }

  function paintAvatar(el, p) {
    if (!el) return; p = p || {};
    el.textContent = ''; el.style.backgroundImage = ''; el.style.backgroundSize = 'cover'; el.style.backgroundPosition = 'center';
    if (p.avatar_url && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(p.avatar_url)) { el.style.backgroundImage = 'url(' + p.avatar_url + ')'; el.style.background = ''; el.style.backgroundImage = 'url(' + p.avatar_url + ')'; el.style.backgroundSize = 'cover'; return; }
    var bg = /^#[0-9a-fA-F]{6}$/.test(p.avatar_bg || '') ? p.avatar_bg : '#ffd600'; el.style.background = bg; el.style.color = ((parseInt(bg.substr(1,2),16)*299+parseInt(bg.substr(3,2),16)*587+parseInt(bg.substr(5,2),16)*114)/1000>150) ? '#111214' : '#fff';
    el.textContent = p.avatar_emoji || String(p.display_name || p.username || '?').charAt(0).toUpperCase();
  }
  var api = {
    start: start, open: open, promptUsername: promptUsername,
    username: function () { return prof && prof.username; },
    me: function () { return prof; }, info: function (id) { return info[id] || null; },
    display: function (id) { var i = info[id]; return (i && (i.display_name || i.username)) || nameOf(id); },
    reload: load, presenceOf: presenceOf, setActivity: setActivity, addFriend: sendRequest, removeRow: removeRow, acceptRow: accept,
    requestsIn: function () { return reqIn.slice(); }, requestsOut: function () { return reqOut.slice(); },
    paintAvatar: paintAvatar,
    userId: uid, ready: function () { return loaded; },
    friends: function () { return friends.map(function (f) { return { userId: f.userId, rowId: f.rowId, username: nameOf(f.userId) }; }); },
    invites: function () { return invites.slice(); },
    count: count, nameOf: nameOf, inviteFriend: inviteFriend, answerInvite: answerInvite,
    onChange: function (f) { listeners.push(f); }
  };
  window.HLSocial = api;
  start();
})();
