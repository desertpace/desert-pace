/* Desert Pace: Coachella Valley movement calendar
   Public calendar + approved-leader posting, backed by Supabase.
   No build step: this file runs as-is in the browser. */
(() => {
'use strict';

const CFG = window.DESERT_PACE_CONFIG || {};
const OWNER = CFG.ownerName || 'the calendar owner';
const sb = (CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase && window.supabase.createClient)
  ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey)
  : null;

/* ---------- constants ---------- */
const TYPES = [
  { id: 'run', label: 'Road run' },
  { id: 'trail', label: 'Trail run' },
  { id: 'ride', label: 'Ride' },
  { id: 'swim', label: 'Swim' },
  { id: 'hike', label: 'Hike' },
  { id: 'fitness', label: 'Gym & classes' },
  { id: 'mind', label: 'Yoga & mobility' },
  { id: 'race', label: 'Race or special event' },
  { id: 'other', label: 'Other' }
];
const TYPE_BY_ID = Object.fromEntries(TYPES.map(t => [t.id, t]));
const CITIES = ['Palm Springs', 'Cathedral City', 'Rancho Mirage', 'Palm Desert', 'Indian Wells', 'La Quinta', 'Indio', 'Coachella', 'Desert Hot Springs', 'Thousand Palms', 'Bermuda Dunes', 'Other'];
const DOW_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const REPEATS = ['none', 'weekly', 'biweekly', 'monthly'];

/* ---------- small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const startOfWeek = d => addDays(d, -d.getDay());
const todayDate = () => { const t = new Date(); t.setHours(12, 0, 0, 0); return t; };
const ordinal = n => ['', '1st', '2nd', '3rd', '4th', '5th'][n] || n + 'th';
const fmt = o => new Intl.DateTimeFormat('en-US', o);
const fMonthYear = fmt({ month: 'long', year: 'numeric' });
const fShort = fmt({ month: 'short', day: 'numeric' });
const fShortY = fmt({ month: 'short', day: 'numeric', year: 'numeric' });
const fLong = fmt({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const fMon = fmt({ month: 'short' });

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
function timeParts(t) {
  const [hh, mm] = t.split(':').map(Number);
  return [((hh + 11) % 12 + 1) + ':' + pad(mm), hh >= 12 ? 'PM' : 'AM'];
}
function fmtTime(t) { if (!t) return ''; const [a, b] = timeParts(t); return a + ' ' + b; }

/* ---------- database rows <-> events ---------- */
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
function cleanEvent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const ev = {
    id: str(raw.id, 40), title: str(raw.title, 80), club: str(raw.club, 80),
    type: TYPE_BY_ID[raw.type] ? raw.type : 'other',
    date: str(raw.date, 10), start: str(raw.start, 5), end: str(raw.end, 5),
    repeat: REPEATS.includes(raw.repeat) ? raw.repeat : 'none',
    days: Array.isArray(raw.days) ? raw.days.filter(n => Number.isInteger(n) && n >= 0 && n <= 6) : [],
    until: str(raw.until, 10),
    city: CITIES.includes(raw.city) ? raw.city : '',
    place: str(raw.place, 120), notes: str(raw.notes, 500),
    url: /^https:\/\//.test(str(raw.url, 300)) ? str(raw.url, 300) : '',
    skips: Array.isArray(raw.skips) ? raw.skips.filter(s => typeof s === 'string' && DATE_RE.test(s)).slice(0, 200) : []
  };
  if (!ev.id || !ev.title || !DATE_RE.test(ev.date) || !TIME_RE.test(ev.start)) return null;
  if (ev.end && !TIME_RE.test(ev.end)) ev.end = '';
  if (ev.until && !DATE_RE.test(ev.until)) ev.until = '';
  return ev;
}
function fromRow(r) {
  const ev = cleanEvent({
    id: r.id, title: r.title, club: r.club, type: r.type, date: r.date,
    start: (r.start_time || '').slice(0, 5), end: (r.end_time || '').slice(0, 5),
    repeat: r.repeat, days: r.days, until: r.until || '', city: r.city, place: r.place,
    notes: r.notes, url: r.url, skips: r.skips
  });
  if (ev) ev.owner = r.owner_id || null;
  return ev;
}
function toRow(d) {
  return {
    title: d.title, club: d.club, type: d.type, date: d.date, start_time: d.start, end_time: d.end || null,
    repeat: d.repeat, days: d.days, until: d.until || null, city: d.city, place: d.place,
    notes: d.notes, url: d.url, skips: d.skips
  };
}

/* ---------- talking to the database ---------- */
function refused() { const e = new Error('Not allowed'); e.code = '42501'; return e; }
const api = {
  async events() {
    const { data, error } = await sb.from('events').select('*').order('date', { ascending: true }).range(0, 999);
    if (error) throw error;
    return data || [];
  },
  async insertEvent(d) {
    const { error } = await sb.from('events').insert(toRow(d));
    if (error) throw error;
  },
  async updateEvent(id, d) {
    const { data, error } = await sb.from('events').update(toRow(d)).eq('id', id).select('id');
    if (error) throw error;
    if (!data || !data.length) throw refused();
  },
  async patchSkips(id, skips) {
    const { data, error } = await sb.from('events').update({ skips }).eq('id', id).select('id');
    if (error) throw error;
    if (!data || !data.length) throw refused();
  },
  async deleteEvent(id) {
    const { data, error } = await sb.from('events').delete().eq('id', id).select('id');
    if (error) throw error;
    if (!data || !data.length) throw refused();
  },
  async myLeader() {
    const { data, error } = await sb.rpc('my_leader');
    if (error) throw error;
    return data && data[0] ? data[0] : null;
  },
  async leaders() {
    const { data, error } = await sb.from('leaders').select('*').order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  },
  async addLeader(l) {
    const { error } = await sb.from('leaders').insert(l);
    if (error) throw error;
  },
  async setApproved(email, approved) {
    const { data, error } = await sb.from('leaders').update({ approved }).eq('email', email).select('email');
    if (error) throw error;
    if (!data || !data.length) throw refused();
  },
  async removeLeader(email) {
    const { data, error } = await sb.from('leaders').delete().eq('email', email).select('email');
    if (error) throw error;
    if (!data || !data.length) throw refused();
  }
};

function friendly(e) {
  const c = (e && e.code) || '', m = (e && e.message) || '';
  if (c === '42501' || /row-level security/i.test(m)) return 'Your account is not approved to do that. Ask ' + OWNER + ' to add your email.';
  if (c === 'P0001') return m;
  if (c === '23514') return 'One of the fields is not valid. Check that the link starts with https:// and the text is not too long.';
  if (c === '23505') return 'That one is already on the list.';
  if (/failed to fetch|network/i.test(m)) return 'No connection. Check your internet and try again.';
  return 'That did not save. Try again in a moment.';
}

/* ---------- recurrence ---------- */
function occursOn(ev, d) {
  const ds = iso(d);
  if (ds < ev.date) return false;
  if (ev.until && ds > ev.until) return false;
  if (ev.skips && ev.skips.includes(ds)) return false;
  const s = parse(ev.date);
  switch (ev.repeat) {
    case 'weekly':
    case 'biweekly': {
      const days = ev.days && ev.days.length ? ev.days : [s.getDay()];
      if (!days.includes(d.getDay())) return false;
      if (ev.repeat === 'biweekly') {
        const weeks = Math.round((startOfWeek(d) - startOfWeek(s)) / 604800000);
        return weeks % 2 === 0;
      }
      return true;
    }
    case 'monthly':
      return d.getDay() === s.getDay() && Math.ceil(d.getDate() / 7) === Math.ceil(s.getDate() / 7);
    default:
      return ds === ev.date;
  }
}
function occurrences(events, from, to) {
  const out = [];
  for (let d = new Date(from); d <= to; d = addDays(d, 1)) {
    const ds = iso(d);
    for (const ev of events) if (occursOn(ev, d)) out.push({ ev, ds, d: new Date(d) });
  }
  out.sort((a, b) => a.ds.localeCompare(b.ds) || a.ev.start.localeCompare(b.ev.start) || a.ev.title.localeCompare(b.ev.title));
  return out;
}
function nextDate(ev) {
  const t = todayDate();
  for (let i = 0; i < 400; i++) { const d = addDays(t, i); if (occursOn(ev, d)) return d; }
  return null;
}
function repeatText(ev) {
  const s = parse(ev.date);
  if (ev.repeat === 'weekly' || ev.repeat === 'biweekly') {
    const days = (ev.days && ev.days.length ? ev.days : [s.getDay()]).slice().sort((a, b) => a - b).map(n => DOW_SHORT[n]);
    const list = days.length > 1 ? days.slice(0, -1).join(', ') + ' & ' + days[days.length - 1] : days[0];
    return (ev.repeat === 'weekly' ? 'Every ' : 'Every other ') + list;
  }
  if (ev.repeat === 'monthly') return ordinal(Math.ceil(s.getDate() / 7)) + ' ' + DOW_LONG[s.getDay()] + ' of each month';
  return 'One time';
}

/* ---------- sample week, shown only while nothing real has been posted ---------- */
function sampleEvents() {
  const base = iso(addDays(startOfWeek(todayDate()), -28));
  const mk = (id, title, club, type, o) => ({ id: 'sample-' + id, title: 'Sample: ' + title, club, type, date: base, start: '06:00', end: '', repeat: 'weekly', days: [], until: '', city: 'Palm Springs', place: 'Sample meeting spot', notes: 'This is a sample listing so you can see how an event looks.', url: '', skips: [], sample: true, ...o });
  return [
    mk('a', 'Sunrise 5K', 'Sample Run Club', 'run', { days: [1, 3], start: '06:00', end: '07:00' }),
    mk('b', 'Saturday trail run', 'Sample Trail Crew', 'trail', { days: [6], start: '06:30', end: '08:30', city: 'Palm Desert', place: 'Sample trailhead', notes: 'All paces welcome. Bring water and a headlamp in winter.' }),
    mk('c', 'Gravel group ride', 'Sample Cycling Club', 'ride', { days: [0], start: '07:00', end: '10:00', city: 'Rancho Mirage' }),
    mk('d', 'Canyon hike', 'Sample Hiking Group', 'hike', { repeat: 'biweekly', days: [6], start: '08:00', end: '11:00', city: 'Cathedral City' }),
    mk('e', 'Strength circuit', 'Sample Gym', 'fitness', { days: [2, 4], start: '17:30', end: '18:30', city: 'La Quinta' }),
    mk('f', 'Sunset yoga', 'Sample Studio', 'mind', { days: [5], start: '17:00', end: '18:00', city: 'Indio' }),
    mk('g', 'Monthly social run', 'Sample Run Club', 'run', { repeat: 'monthly', date: iso(addDays(startOfWeek(todayDate()), -22)), start: '07:30', end: '09:00' }),
    mk('h', 'Community 10K', 'Sample Race Series', 'race', { repeat: 'none', date: iso(addDays(todayDate(), 3)), start: '07:00', end: '', city: 'Palm Springs' })
  ];
}

/* ---------- state ---------- */
const state = {
  view: 'week', anchor: todayDate(),
  types: new Set(), city: '', club: '', q: '',
  events: [], status: sb ? 'loading' : 'demo', // loading | live | demo | error
  session: null, me: null, leaders: [], canPost: false, isAdmin: false,
  viewerKey: null, viewerReady: !sb, loadedAt: 0
};
const myId = () => (state.session && state.session.user ? state.session.user.id : null);
const myEmail = () => (state.session && state.session.user && state.session.user.email ? state.session.user.email.toLowerCase() : '');

function visible() {
  const ready = state.status === 'live' || state.status === 'demo';
  if (!state.events.length && ready) return { events: sampleEvents(), sample: true };
  return { events: state.events, sample: false };
}
function matches(ev) {
  if (state.types.size && !state.types.has(ev.type)) return false;
  if (state.city && ev.city !== state.city) return false;
  if (state.club && ev.club !== state.club) return false;
  if (state.q) {
    const hay = [ev.title, ev.club, ev.place, ev.city, ev.notes].join(' ').toLowerCase();
    if (!hay.includes(state.q)) return false;
  }
  return true;
}

/* ---------- static UI built once ---------- */
function buildStatic() {
  const ribbon = $('#ribbon');
  // Bands from the Desert Pace logo: the sun, then the dunes (slate, sage, terracotta, clay).
  ['#CF8F2E', '#44484B', '#6E7764', '#A75526', '#7A3E1B'].forEach(c => ribbon.append(h('span', { style: '--c:' + c })));
  const chips = $('#typeChips');
  TYPES.forEach(t => chips.append(h('button', {
    class: 'chip', type: 'button', 'aria-pressed': 'false', text: t.label, style: '--c:var(--c-' + t.id + ')',
    onclick: e => {
      if (state.types.has(t.id)) state.types.delete(t.id); else state.types.add(t.id);
      e.currentTarget.setAttribute('aria-pressed', String(state.types.has(t.id)));
      render();
    }
  })));
  $('#f-type').append(...TYPES.map(t => h('option', { value: t.id, text: t.label })));
  $('#f-city').append(...CITIES.map(c => h('option', { value: c, text: c })));
  const days = $('#days');
  DOW_SHORT.forEach((n, i) => days.append(h('label', null, h('input', { type: 'checkbox', name: 'day', value: String(i) }), h('span', { text: n }))));
}

function refreshFilterOptions(events) {
  const cities = [...new Set(events.map(e => e.city).filter(Boolean))].sort();
  const clubs = [...new Set(events.map(e => e.club).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const fill = (sel, first, items, cur) => {
    sel.replaceChildren(h('option', { value: '', text: first }), ...items.map(v => h('option', { value: v, text: v })));
    sel.value = items.includes(cur) ? cur : '';
  };
  fill($('#cityF'), 'All cities', cities, state.city);
  fill($('#clubF'), 'All clubs', clubs, state.club);
  state.city = $('#cityF').value; state.club = $('#clubF').value;
  $('#clearF').hidden = !(state.types.size || state.city || state.club || state.q);
}

/* ---------- notices and who is signed in ---------- */
function setNotice() {
  const n = $('#notice');
  const { sample } = visible();
  let node = null;
  if (state.status === 'loading') node = ['Loading the calendar.', ' Connecting to the latest events.'];
  else if (state.status === 'error') node = ['The calendar could not load.', ' Check your connection and try again in a minute.'];
  else if (state.status === 'demo') node = ['Demo mode.', ' This site is not connected to its database yet, so you are seeing sample events.'];
  else if (sample) node = ['These are sample events.', ' They show how the calendar will look and disappear as soon as the first club posts a real one.'];
  n.hidden = !node;
  if (node) n.replaceChildren(h('b', { text: node[0] }), node[1]);
}
function setViewerNote() {
  const n = $('#viewerNote');
  let msg = '';
  if (state.session && state.viewerReady) {
    if (!state.me) msg = 'You are signed in as ' + myEmail() + ', but that email is not on the approved leader list yet. You can browse the calendar. To post events, ask ' + OWNER + ' to add it.';
    else if (!state.me.approved) msg = 'Your leader access is paused. Contact ' + OWNER + ' to turn it back on.';
  }
  n.hidden = !msg;
  n.textContent = msg;
}
function applyViewer() {
  const signedIn = !!state.session;
  $('#signInBtn').hidden = !sb || signedIn;
  $('#signOutBtn').hidden = !signedIn;
  const who = $('#whoami');
  who.hidden = !signedIn;
  who.textContent = signedIn ? ((state.me && state.me.name) || myEmail()) : '';
  $('#postBtn').hidden = !state.canPost;
  $('#tabMine').hidden = !state.canPost;
  $('#tabLeaders').hidden = !state.isAdmin;
  $('#leaderNote').hidden = state.canPost;
  $('#googleBtn').hidden = !CFG.enableGoogle;
  if (state.view === 'mine' && !state.canPost) state.view = 'week';
  if (state.view === 'leaders' && !state.isAdmin) state.view = 'week';
  setViewerNote();
}

/* ---------- rendering ---------- */
function occRow(o, sample) {
  const ev = o.ev, t = TYPE_BY_ID[ev.type] || TYPE_BY_ID.other;
  const [big, ap] = timeParts(ev.start);
  const where = [ev.place, ev.city].filter(Boolean).join(' · ');
  return h('button', { class: 'occ', type: 'button', style: '--c:var(--c-' + ev.type + ')', onclick: () => openDetail(o) },
    h('span', { class: 'occ-time' }, h('b', { text: big }), h('i', { text: ap }), ev.end ? h('small', { text: 'until ' + fmtTime(ev.end) }) : null),
    h('span', { class: 'occ-main' },
      h('span', { class: 'occ-title', text: ev.title }),
      h('span', { class: 'occ-sub', text: t.label + ' · ' + ev.club }),
      where ? h('span', { class: 'occ-where', text: where }) : null,
      ev.notes && !ev.sample ? h('span', { class: 'occ-notes', text: ev.notes }) : null),
    sample ? h('span', { class: 'tag', text: 'Sample' }) : null);
}

function renderWeek(events, sample) {
  const ws = startOfWeek(state.anchor), we = addDays(ws, 6);
  $('#period').textContent = fShort.format(ws) + ' – ' + fShort.format(we) + ', ' + we.getFullYear();
  const occs = occurrences(events.filter(matches), ws, we);
  $('#count').textContent = occs.length + (occs.length === 1 ? ' event' : ' events') + ' this week';
  const t = iso(todayDate());
  const wrap = h('div');
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i), ds = iso(d);
    const list = occs.filter(o => o.ds === ds);
    wrap.append(h('section', { class: 'day' + (ds === t ? ' today' : ''), 'aria-label': fLong.format(d) },
      h('div', { class: 'day-label' },
        h('span', { class: 'dow', text: DOW_SHORT[d.getDay()] }),
        h('span', { class: 'num', text: String(d.getDate()) }),
        h('span', { class: 'mon', text: fMon.format(d) }),
        ds === t ? h('span', { class: 'today-tag', text: 'Today' }) : null),
      h('div', { class: 'day-events' }, list.length ? list.map(o => occRow(o, sample)) : h('p', { class: 'empty-day', text: 'Nothing posted' }))));
  }
  return wrap;
}

function renderMonth(events) {
  const a = state.anchor, first = new Date(a.getFullYear(), a.getMonth(), 1, 12);
  const dim = new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate();
  const weeks = Math.ceil((first.getDay() + dim) / 7);
  const gs = startOfWeek(first), ge = addDays(gs, weeks * 7 - 1);
  $('#period').textContent = fMonthYear.format(first);
  const occs = occurrences(events.filter(matches), gs, ge);
  const inMonth = occs.filter(o => o.d.getMonth() === first.getMonth()).length;
  $('#count').textContent = inMonth + (inMonth === 1 ? ' event' : ' events') + ' this month';
  const t = iso(todayDate());
  const grid = h('div', { class: 'month' }, h('div', { class: 'mhead' }, DOW_SHORT.map(n => h('div', { text: n }))));
  for (let w = 0; w < weeks; w++) {
    const row = h('div', { class: 'mrow' });
    for (let i = 0; i < 7; i++) {
      const d = addDays(gs, w * 7 + i), ds = iso(d);
      const list = occs.filter(o => o.ds === ds);
      row.append(h('div', { class: 'mcell' + (d.getMonth() !== first.getMonth() ? ' out' : '') + (ds === t ? ' today' : '') },
        h('button', { class: 'mday', type: 'button', 'aria-label': 'Open week of ' + fLong.format(d), onclick: () => { state.view = 'week'; state.anchor = d; render(); window.scrollTo(0, 0); } },
          h('span', { text: String(d.getDate()) })),
        h('div', { class: 'mchips' },
          list.slice(0, 3).map(o => h('button', { class: 'mchip', type: 'button', style: '--c:var(--c-' + o.ev.type + ')', title: o.ev.title, onclick: () => openDetail(o) }, fmtTime(o.ev.start).replace(':00', '').replace(' ', '').toLowerCase() + ' ' + o.ev.title)),
          list.length > 3 ? h('span', { class: 'mmore', text: '+' + (list.length - 3) + ' more' }) : null),
        list.length ? h('div', { class: 'mdots', 'aria-hidden': 'true' }, list.slice(0, 8).map(o => h('span', { style: '--c:var(--c-' + o.ev.type + ')' }))) : null));
    }
    grid.append(row);
  }
  return grid;
}

function renderMine() {
  $('#period').textContent = 'Your events';
  const mine = state.events.filter(e => e.owner && e.owner === myId()).sort((a, b) => a.title.localeCompare(b.title));
  $('#count').textContent = mine.length + (mine.length === 1 ? ' listing' : ' listings');
  if (!mine.length) {
    return h('div', { class: 'blank' }, h('p', { text: 'You have not posted anything yet.' }), h('button', { class: 'btn primary', type: 'button', text: 'Post your first event', onclick: () => openForm(null) }));
  }
  const wrap = h('div', { class: 'mine' });
  for (const ev of mine) {
    const nd = nextDate(ev);
    const del = h('button', { class: 'btn small danger', type: 'button', text: 'Delete' });
    armDelete(del, () => removeEvent(ev.id));
    wrap.append(h('div', { class: 'mine-row', style: '--c:var(--c-' + ev.type + ')' },
      h('div', null,
        h('h3', { text: ev.title }),
        h('p', { text: (TYPE_BY_ID[ev.type] || TYPE_BY_ID.other).label + ' · ' + ev.club + ' · ' + repeatText(ev) + ' · ' + fmtTime(ev.start) }),
        h('p', { text: nd ? 'Next: ' + fLong.format(nd) : 'No upcoming dates' })),
      h('div', { class: 'mine-actions' }, h('button', { class: 'btn small', type: 'button', text: 'Edit', onclick: () => openForm(ev) }), del)));
  }
  return wrap;
}

function renderLeaders() {
  $('#period').textContent = 'Leaders';
  const n = state.leaders.length;
  $('#count').textContent = n + (n === 1 ? ' leader' : ' leaders');
  const wrap = h('div');

  const err = h('p', { class: 'err', id: 'l-err', role: 'alert', hidden: true });
  const form = h('form', { class: 'leader-form', id: 'leaderForm', novalidate: true, onsubmit: addLeader },
    h('h3', { text: 'Add a leader' }),
    h('p', { text: 'Enter the email they will sign in with. As soon as it is added, they can sign in on this site and post events.' }),
    h('div', { class: 'grid2' },
      h('div', { class: 'field' }, h('label', { for: 'l-email', text: 'Email' }), h('input', { class: 'input', id: 'l-email', type: 'email', autocomplete: 'off', inputmode: 'email', placeholder: 'leader@example.com' })),
      h('div', { class: 'field' }, h('label', { for: 'l-name', text: 'Name' }), h('input', { class: 'input', id: 'l-name', maxlength: '80', autocomplete: 'off' })),
      h('div', { class: 'field' }, h('label', { for: 'l-club', text: 'Club or group' }), h('input', { class: 'input', id: 'l-club', maxlength: '80', autocomplete: 'off' }))),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', id: 'l-admin' }), 'Can also manage leaders (admin)'),
    err,
    h('div', null, h('button', { class: 'btn primary', type: 'submit', id: 'l-add', text: 'Add leader' })));
  wrap.append(form);

  const list = h('div', { class: 'mine' });
  for (const l of state.leaders) {
    const isMe = l.email === myEmail();
    const count = l.user_id ? state.events.filter(e => e.owner === l.user_id).length : 0;
    const pills = h('div', { class: 'pills' },
      isMe ? h('span', { class: 'pill', text: 'You' }) : null,
      l.role === 'admin' ? h('span', { class: 'pill', text: 'Admin' }) : null,
      h('span', { class: 'pill ' + (l.approved ? 'ok' : 'warn'), text: l.approved ? 'Approved' : 'Paused' }),
      !l.user_id ? h('span', { class: 'pill', text: 'Has not signed in yet' }) : null,
      l.user_id ? h('span', { class: 'pill', text: count + (count === 1 ? ' event' : ' events') }) : null);
    const actions = h('div', { class: 'mine-actions' });
    if (!isMe) {
      actions.append(h('button', { class: 'btn small', type: 'button', text: l.approved ? 'Pause' : 'Approve', onclick: async () => {
        try { await api.setApproved(l.email, !l.approved); await refreshLeaders(); toast(l.approved ? 'Paused.' : 'Approved.'); } catch (e) { toast(friendly(e)); }
      } }));
      const rm = h('button', { class: 'btn small danger', type: 'button', text: 'Remove' });
      armDelete(rm, async () => { await api.removeLeader(l.email); await refreshLeaders(); toast('Leader removed. Their events stay until you remove them.'); }, 'Remove');
      actions.append(rm);
    }
    list.append(h('div', { class: 'lrow' },
      h('div', null, h('h3', { text: l.name || l.email }), h('p', { text: [l.club, l.email].filter(Boolean).join(' · ') }), pills),
      actions));
  }
  wrap.append(list);
  return wrap;
}
async function addLeader(e) {
  e.preventDefault();
  const email = $('#l-email').value.trim().toLowerCase(), box = $('#l-err');
  if (!/^\S+@\S+\.\S+$/.test(email)) { box.textContent = 'Enter a valid email address.'; box.hidden = false; return; }
  const btn = $('#l-add'); btn.disabled = true; box.hidden = true;
  try {
    await api.addLeader({ email, name: $('#l-name').value.trim().slice(0, 80), club: $('#l-club').value.trim().slice(0, 80), role: $('#l-admin').checked ? 'admin' : 'leader', approved: true });
    await refreshLeaders();
    toast('Leader added.');
  } catch (x) { box.textContent = friendly(x); box.hidden = false; btn.disabled = false; }
}
async function refreshLeaders() { state.leaders = await api.leaders(); render(); }

function render() {
  const { events, sample } = visible();
  refreshFilterOptions(events);
  setNotice();
  for (const [id, view] of [['tabWeek', 'week'], ['tabMonth', 'month'], ['tabMine', 'mine'], ['tabLeaders', 'leaders']]) $('#' + id).setAttribute('aria-pressed', String(state.view === view));
  const calView = state.view === 'week' || state.view === 'month';
  $('#filters').hidden = !calView;
  for (const id of ['prevBtn', 'todayBtn', 'nextBtn']) $('#' + id).hidden = !calView;
  const c = $('#content');
  if (state.status === 'loading' || !state.viewerReady) { c.replaceChildren(); $('#count').textContent = ''; $('#period').textContent = ''; return; }
  const node = state.view === 'month' ? renderMonth(events)
    : state.view === 'mine' ? renderMine()
    : state.view === 'leaders' ? renderLeaders()
    : renderWeek(events, sample);
  c.replaceChildren(node);
}

/* ---------- two-step delete ---------- */
function armDelete(btn, action, label = 'Delete') {
  let timer = null;
  btn.addEventListener('click', async () => {
    if (!btn.classList.contains('armed')) {
      btn.classList.add('armed'); btn.textContent = 'Tap again to confirm';
      timer = setTimeout(() => { btn.classList.remove('armed'); btn.textContent = label; }, 4000);
      return;
    }
    clearTimeout(timer); btn.disabled = true;
    try { await action(); } catch (e) { toast(friendly(e)); btn.disabled = false; btn.classList.remove('armed'); btn.textContent = label; }
  });
}

/* ---------- detail dialog ---------- */
const findEvent = id => state.events.find(e => e.id === id) || null;
function openDetail(o) {
  const ev = o.ev, t = TYPE_BY_ID[ev.type] || TYPE_BY_ID.other;
  const facts = h('dl', { class: 'facts' });
  const add = (k, v) => v && facts.append(h('div', null, h('dt', { text: k }), h('dd', null, v)));
  add('When', fLong.format(o.d) + ', ' + fmtTime(ev.start) + (ev.end ? ' to ' + fmtTime(ev.end) : ''));
  add('Repeats', ev.sample ? 'Sample schedule' : repeatText(ev));
  add('Activity', t.label);
  add('Host', ev.club);
  add('Where', [ev.place, ev.city].filter(Boolean).join(', '));
  add('Details', ev.notes);
  const foot = h('div', { class: 'dlg-foot' });
  if (ev.url) foot.append(h('a', { class: 'btn primary', href: ev.url, target: '_blank', rel: 'noopener noreferrer', text: 'Open event page' }));
  const isMine = !ev.sample && ev.owner && ev.owner === myId() && state.canPost;
  if (isMine) {
    foot.append(h('button', { class: 'btn', type: 'button', text: 'Edit', onclick: () => { $('#detailDlg').close(); openForm(findEvent(ev.id)); } }));
    if (ev.repeat !== 'none') foot.append(h('button', { class: 'btn', type: 'button', text: 'Cancel this date', onclick: async () => {
      try { await api.patchSkips(ev.id, [...new Set([...(ev.skips || []), o.ds])]); await loadEvents(); $('#detailDlg').close(); toast('That date is cancelled.'); } catch (e) { toast(friendly(e)); }
    } }));
  }
  if (!ev.sample && state.isAdmin && !isMine) {
    const lead = state.leaders.find(l => l.user_id && l.user_id === ev.owner);
    facts.append(h('div', null, h('dt', { text: 'Posted by' }), h('dd', { text: lead ? (lead.name || lead.email) : 'A club leader' })));
    const rm = h('button', { class: 'btn danger', type: 'button', text: 'Remove from calendar' });
    armDelete(rm, async () => { await removeEvent(ev.id); $('#detailDlg').close(); }, 'Remove from calendar');
    foot.append(rm);
  }
  foot.append(h('button', { class: 'btn', type: 'button', 'data-close': '', text: 'Close' }));
  $('#detailBody').replaceChildren(
    h('div', { class: 'dlg-head' }, h('h2', { id: 'detailTitle', text: ev.title }), h('button', { class: 'icon-btn', type: 'button', 'data-close': '', 'aria-label': 'Close', text: '×' })),
    h('div', { class: 'dlg-body' }, facts),
    foot);
  $('#detailDlg').showModal();
}
async function removeEvent(id) { await api.deleteEvent(id); await loadEvents(); toast('Event removed.'); }

/* ---------- post / edit form ---------- */
let editing = null, formSkips = [], daysTouched = false;
function openForm(ev) {
  editing = ev ? ev.id : null; formSkips = ev ? (ev.skips || []).slice() : []; daysTouched = !!(ev && ev.days && ev.days.length);
  $('#formTitle').textContent = ev ? 'Edit event' : 'Post an event';
  $('#saveBtn').textContent = ev ? 'Save changes' : 'Post event';
  const lastClub = (() => { try { return localStorage.getItem('desert-pace-club') || ''; } catch (e) { return ''; } })();
  const mine = state.events.filter(e => e.owner && e.owner === myId());
  const mineClubs = [...new Set([...mine.map(e => e.club), state.me && state.me.club].filter(Boolean))];
  $('#clubList').replaceChildren(...mineClubs.map(c => h('option', { value: c })));
  $('#f-title').value = ev ? ev.title : '';
  $('#f-club').value = ev ? ev.club : (mineClubs[0] || lastClub);
  $('#f-type').value = ev ? ev.type : 'run';
  $('#f-date').value = ev ? ev.date : iso(todayDate());
  $('#f-start').value = ev ? ev.start : '06:00';
  $('#f-end').value = ev ? ev.end : '';
  $('#f-repeat').value = ev ? ev.repeat : 'none';
  $('#f-until').value = ev ? ev.until : '';
  $('#f-city').value = ev && ev.city ? ev.city : 'Palm Springs';
  $('#f-place').value = ev ? ev.place : '';
  $('#f-notes').value = ev ? ev.notes : '';
  $('#f-url').value = ev ? ev.url : '';
  syncRepeatUI(ev ? ev.days : null);
  renderSkips();
  $('#f-err').hidden = true;
  $('#formDlg').showModal();
  $('#f-title').focus();
}
function syncRepeatUI(days) {
  const r = $('#f-repeat').value;
  $('#untilField').hidden = r === 'none';
  $('#daysField').hidden = !(r === 'weekly' || r === 'biweekly');
  $('#f-date-label').textContent = r === 'none' ? 'Date' : 'First date';
  if (!$('#daysField').hidden) {
    const boxes = [...document.querySelectorAll('#days input')];
    if (days && days.length) boxes.forEach(b => { b.checked = days.includes(Number(b.value)); });
    else if (!daysTouched || !boxes.some(b => b.checked)) {
      const d = $('#f-date').value ? parse($('#f-date').value).getDay() : todayDate().getDay();
      boxes.forEach(b => { b.checked = Number(b.value) === d; });
    }
  }
}
function renderSkips() {
  $('#skipField').hidden = !formSkips.length;
  $('#skipChips').replaceChildren(...formSkips.sort().map(s => h('button', { type: 'button', text: fShortY.format(parse(s)) + '  ×', onclick: () => { formSkips = formSkips.filter(x => x !== s); renderSkips(); } })));
}
function readForm() {
  const repeat = $('#f-repeat').value;
  const days = repeat === 'weekly' || repeat === 'biweekly' ? [...document.querySelectorAll('#days input:checked')].map(b => Number(b.value)) : [];
  return {
    title: $('#f-title').value.trim(), club: $('#f-club').value.trim(), type: $('#f-type').value,
    date: $('#f-date').value, start: $('#f-start').value, end: $('#f-end').value,
    repeat, days, until: repeat === 'none' ? '' : $('#f-until').value,
    city: $('#f-city').value, place: $('#f-place').value.trim(), notes: $('#f-notes').value.trim(),
    url: $('#f-url').value.trim(), skips: formSkips.slice()
  };
}
function validate(d) {
  if (!d.title) return 'Add a name for the event.';
  if (!d.club) return 'Add your club or group name.';
  if (!d.date) return 'Pick a date.';
  if (!d.start) return 'Pick a start time.';
  if (d.end && d.end <= d.start) return 'The end time needs to be after the start time.';
  if ((d.repeat === 'weekly' || d.repeat === 'biweekly') && !d.days.length) return 'Pick at least one day of the week.';
  if (d.until && d.until < d.date) return 'The repeat end date is before the first date.';
  if (d.url && !/^https:\/\/\S+$/.test(d.url)) return 'The link needs to start with https://';
  return '';
}
$('#evForm').addEventListener('submit', async e => {
  e.preventDefault();
  const d = readForm(), err = validate(d), box = $('#f-err');
  if (err) { box.textContent = err; box.hidden = false; return; }
  if (!sb || !state.canPost) { box.textContent = 'Sign in as an approved leader to post events.'; box.hidden = false; return; }
  const btn = $('#saveBtn'); btn.disabled = true; box.hidden = true;
  try {
    if (editing) await api.updateEvent(editing, d); else await api.insertEvent(d);
    try { localStorage.setItem('desert-pace-club', d.club); } catch (x) { /* optional */ }
    const wasEditing = !!editing;
    $('#formDlg').close();
    await loadEvents();
    toast(wasEditing ? 'Changes saved.' : 'Event posted.');
  } catch (x) { box.textContent = friendly(x); box.hidden = false; }
  finally { btn.disabled = false; }
});
$('#f-repeat').addEventListener('change', () => syncRepeatUI(null));
$('#f-date').addEventListener('change', () => { if (!daysTouched) syncRepeatUI(null); });
$('#days').addEventListener('change', () => { daysTouched = true; });

/* ---------- sign in ---------- */
function openAuth() {
  $('#a-err').hidden = true; $('#a-done').hidden = true; $('#a-send').disabled = false;
  $('#authDlg').showModal();
  $('#a-email').focus();
}
const returnUrl = () => location.origin + location.pathname;
$('#authForm').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('#a-email').value.trim().toLowerCase(), err = $('#a-err'), done = $('#a-done');
  err.hidden = true; done.hidden = true;
  if (!/^\S+@\S+\.\S+$/.test(email)) { err.textContent = 'Enter a valid email address.'; err.hidden = false; return; }
  const btn = $('#a-send'); btn.disabled = true;
  try {
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: returnUrl() } });
    if (error) throw error;
    done.textContent = 'Check your email for the sign-in link, then open it on this device. It can take a minute to arrive.';
    done.hidden = false;
  } catch (x) {
    const limited = (x && x.status === 429) || /rate limit|too many/i.test((x && x.message) || '');
    err.textContent = limited ? 'Too many sign-in emails right now. Wait a few minutes and try again.' : 'We could not send the link. Check the address and try again.';
    err.hidden = false; btn.disabled = false;
  }
});
$('#googleBtn').addEventListener('click', async () => {
  try { await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: returnUrl() } }); }
  catch (x) { const err = $('#a-err'); err.textContent = 'Google sign-in is not available right now.'; err.hidden = false; }
});
$('#signInBtn').addEventListener('click', openAuth);
$('#signOutBtn').addEventListener('click', async () => { try { await sb.auth.signOut(); } catch (e) { /* ignore */ } });

/* ---------- toast ---------- */
let toastTimer = null;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3500); }

/* ---------- wiring ---------- */
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest && t.closest('[data-close]')) { const dlg = t.closest('dialog'); if (dlg) dlg.close(); }
  else if (t.tagName === 'DIALOG') t.close();
});
$('#postBtn').addEventListener('click', () => openForm(null));
for (const [id, view] of [['tabWeek', 'week'], ['tabMonth', 'month'], ['tabMine', 'mine'], ['tabLeaders', 'leaders']]) {
  $('#' + id).addEventListener('click', () => { state.view = view; render(); });
}
$('#todayBtn').addEventListener('click', () => { state.anchor = todayDate(); render(); });
function step(dir) {
  const a = state.anchor;
  state.anchor = state.view === 'month' ? new Date(a.getFullYear(), a.getMonth() + dir, 1, 12) : addDays(a, 7 * dir);
  render();
}
$('#prevBtn').addEventListener('click', () => step(-1));
$('#nextBtn').addEventListener('click', () => step(1));
$('#q').addEventListener('input', e => { state.q = e.target.value.trim().toLowerCase(); render(); });
$('#cityF').addEventListener('change', e => { state.city = e.target.value; render(); });
$('#clubF').addEventListener('change', e => { state.club = e.target.value; render(); });
$('#clearF').addEventListener('click', () => {
  state.types.clear(); state.city = ''; state.club = ''; state.q = ''; $('#q').value = '';
  document.querySelectorAll('#typeChips .chip').forEach(c => c.setAttribute('aria-pressed', 'false'));
  render();
});

/* ---------- loading data and the signed-in person ---------- */
async function loadEvents() {
  try {
    const rows = await api.events();
    state.events = rows.map(fromRow).filter(Boolean);
    state.status = 'live'; state.loadedAt = Date.now();
  } catch (e) {
    console.error(e);
    state.status = state.events.length ? 'live' : 'error';
  }
  render();
}

async function onSession(session) {
  const key = session && session.user ? session.user.id : 'none';
  if (state.viewerKey === key && state.viewerReady) return;
  state.viewerKey = key; state.session = session || null;
  state.me = null; state.leaders = []; state.canPost = false; state.isAdmin = false;
  if (session) {
    state.viewerReady = false;
    try { state.me = await api.myLeader(); } catch (e) { console.error(e); }
    if (state.viewerKey !== key) return;
    state.canPost = !!(state.me && state.me.approved);
    state.isAdmin = !!(state.canPost && state.me.role === 'admin');
    if (state.isAdmin) { try { state.leaders = await api.leaders(); } catch (e) { console.error(e); } }
    if ($('#authDlg').open) { $('#authDlg').close(); toast('Signed in.'); }
  }
  state.viewerReady = true;
  applyViewer();
  render();
}

async function start() {
  buildStatic();
  applyViewer();
  render();
  if (!sb) return;
  sb.auth.onAuthStateChange((evt, session) => {
    if (evt === 'TOKEN_REFRESHED') return;
    setTimeout(() => onSession(session), 0); // never call the database from inside this callback
  });
  try { const { data } = await sb.auth.getSession(); setTimeout(() => onSession(data && data.session), 0); } catch (e) { setTimeout(() => onSession(null), 0); }
  await loadEvents();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - state.loadedAt > 120000) loadEvents();
  });
}
start();
})();
