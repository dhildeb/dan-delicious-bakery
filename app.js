(() => {
const C = window.BAKERY, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const st = { cart: {}, size: { classic: 'full', wheat: 'full', specialty: 'full' }, type: 'one-time', ful: 'pickup',
  date: '', win: '', remaining: null, skew: 0, loaded: Date.now(), busy: false };
const now = () => Date.now() + st.skew;               // server-corrected clock (guards against wrong device clocks)
const money = n => '$' + (Math.round(n * 100) / 100).toString();
const units = id => id.endsWith('_half') ? 0.5 : 1;
const info = id => { const [k, z] = id.split('_'); const g = C.GROUPS.find(x => x.key === k); return { label: (z === 'half' ? 'Half ' : 'Full ') + g.name.toLowerCase(), price: g[z] }; };
const fmt12 = t => { let h = +t.split(':')[0]; const ap = h >= 12 ? 'PM' : 'AM'; return (h % 12 || 12) + ' ' + ap; };
const winLabel = w => w.split('-').map(fmt12).join(' to ');

// Time at wall-clock `date time` in the bakery's timezone, as epoch ms (DST-safe)
function zoned(date, time) {
  const [y, m, d] = date.split('-').map(Number), [h, mi] = time.split(':').map(Number), want = Date.UTC(y, m - 1, d, h, mi);
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: C.TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
  const wall = t => { const p = Object.fromEntries(fmt.formatToParts(t).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
  let t = want; for (let i = 0; i < 3; i++) t = want - (wall(t) - t);
  return t;
}
const slotOk = (d, w) => zoned(d, w.split('-')[0]) - now() >= C.MIN_LEAD_HOURS * 3600e3;

const cartUnits = () => Object.keys(st.cart).reduce((a, id) => a + units(id) * st.cart[id], 0);
const subtotal = () => Object.keys(st.cart).reduce((a, id) => a + info(id).price * st.cart[id], 0);
const dropFee = () => st.ful === 'dropoff' && subtotal() > 0 && subtotal() < C.FREE_DROP_AT ? C.DROP_FEE : 0;
const total = () => subtotal() + dropFee();

function renderGroups(focus) {
  $('#groups').innerHTML = C.GROUPS.map(g => {
    const s = st.size[g.key], id = g.key + '_' + s, q = st.cart[id] || 0;
    return `<div class="grp"><div><h3>${g.name}</h3><p>${g.desc}</p></div>
      <div class="seg" role="group" aria-label="Size for ${g.name}">${['full', 'half'].map(z =>
        `<button type="button" data-size="${g.key}:${z}" aria-pressed="${s === z}">${z === 'full' ? 'Loaf' : 'Half'} ${money(g[z])}</button>`).join('')}</div>
      <div class="step" style="grid-column:1/-1;justify-self:start"><button type="button" data-step="${id}:-1" aria-label="Remove one ${info(id).label}">−</button>
      <output aria-live="polite" aria-label="Quantity">${q}</output>
      <button type="button" data-step="${id}:1" aria-label="Add one ${info(id).label}">+</button></div></div>`;
  }).join('');
  if (focus) { const el = $(`[data-step="${focus}"]`) || $(`[data-size="${focus}"]`); if (el) el.focus(); }
}

function renderSummary() {
  const ids = Object.keys(st.cart).filter(i => st.cart[i] > 0);
  let h = ids.length ? ids.map(id => `<div class="row"><span>${st.cart[id]} × ${info(id).label}<button type="button" class="rm" data-rm="${id}">remove</button></span><span>${money(st.cart[id] * info(id).price)}</span></div>`).join('')
    : '<p class="note">Nothing in your basket yet.</p>';
  if (st.ful === 'dropoff' && ids.length) h += `<div class="row"><span>Drop-off fee</span><span>${dropFee() ? money(dropFee()) : 'Free'}</span></div>`;
  h += `<div class="row tot"><span>${st.type === 'subscription' ? 'Each month' : 'Total'}</span><span>${money(total())}</span></div>`;
  if (st.date && st.win) h += `<p class="note">${dayLabel(st.date)}, ${winLabel(st.win)}</p>`;
  h += `<p class="note">${st.type === 'subscription' ? 'Repeats monthly. ' : ''}Pay ${money(total())} by cash or Venmo at handoff.</p>`;
  $('#sumBody').innerHTML = h;
  $('#miniTotal').textContent = money(total());
  $('#payNote').textContent = `You'll owe ${money(total())}. Venmo: ${C.VENMO}`;
  $('#dropSmall').textContent = `${money(C.DROP_FEE)} per order, free over ${money(C.FREE_DROP_AT)}.`;
}

const dayLabel = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' });

function renderSlots() {
  const note = $('#slotStatus');
  if (!st.remaining) return;
  const u = cartUnits(), days = Object.keys(st.remaining).sort().filter(d => C.WINDOWS.some(w => slotOk(d, w)));
  if (st.date && !days.includes(st.date)) st.date = '';
  if (st.win && (!st.date || !slotOk(st.date, st.win))) { if (st.date && st.win) note.textContent = 'That time slipped inside the 24-hour window. Please pick another.'; st.win = ''; }
  else if (days.length) note.textContent = '';
  $('#days').innerHTML = days.length ? days.map(d => { const full = st.remaining[d] < Math.max(u, 0.5);
    return `<button type="button" class="day" data-day="${d}" aria-pressed="${st.date === d}" ${full ? 'disabled' : ''}>${dayLabel(d)}${full ? ' (full)' : ''}</button>`; }).join('') : '';
  if (!days.length) note.textContent = 'No open days right now. Check back soon, or email me.';
  $('#wins').innerHTML = st.date ? C.WINDOWS.map(w => `<button type="button" class="slot" data-win="${w}" aria-pressed="${st.win === w}" ${slotOk(st.date, w) ? '' : 'disabled'}>${winLabel(w)}</button>`).join('') : '';
}

async function loadAvail() {
  try {
    const r = await (await fetch(C.API_URL + '?action=availability')).json();
    if (r.ok) { st.remaining = r.remaining; st.skew = r.now - Date.now(); renderSlots(); renderSummary(); }
  } catch (e) { $('#slotStatus').textContent = 'Couldn\'t load open days. Please refresh the page.'; }
}

function setErr(msg, field) {
  $$('[aria-invalid]').forEach(i => i.removeAttribute('aria-invalid'));
  $('#err').textContent = msg;
  if (field) { const el = document.querySelector(`[name="${field}"]`); if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); return; } }
  if (msg) $('#err').focus();
}

document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.size) { const [k, z] = t.dataset.size.split(':'); st.size[k] = z; renderGroups(t.dataset.size); }
  else if (t.dataset.step) {
    const [id, dlt] = t.dataset.step.split(':'), q = (st.cart[id] || 0) + +dlt;
    if (q < 0 || q > 10) return;
    if (+dlt > 0 && cartUnits() + units(id) > C.CAP_PER_DAY) { $('#capNote').textContent = `I can bake up to ${C.CAP_PER_DAY} loaves a day, so that's the most per order.`; return; }
    $('#capNote').textContent = ''; st.cart[id] = q; renderGroups(t.dataset.step); renderSummary(); renderSlots();
  }
  else if (t.dataset.rm) { delete st.cart[t.dataset.rm]; renderGroups(); renderSummary(); renderSlots(); }
  else if (t.dataset.day) { st.date = t.dataset.day; st.win = ''; renderSlots(); renderSummary(); }
  else if (t.dataset.win) { st.win = t.dataset.win; renderSlots(); renderSummary(); }
  else if (t.id === 'sumToggle') { const o = $('#sum').classList.toggle('open'); t.setAttribute('aria-expanded', o); }
});

$('#form').addEventListener('change', e => {
  if (e.target.name === 'type') { st.type = e.target.value; $('#subNote').hidden = st.type !== 'subscription'; }
  if (e.target.name === 'ful') { st.ful = e.target.value; $('#addr').hidden = st.ful !== 'dropoff'; }
  renderSummary();
});

$('#form').addEventListener('submit', async e => {
  e.preventDefault(); if (st.busy) return;
  const f = Object.fromEntries(new FormData(e.target).entries()), items = Object.keys(st.cart).filter(i => st.cart[i] > 0).map(id => ({ id, qty: st.cart[id] }));
  if (!items.length) return setErr('Add at least one loaf to your basket.');
  if (!st.date || !st.win) return setErr('Pick a day and a time window.');
  if (!slotOk(st.date, st.win)) { renderSlots(); return setErr('That time is now less than 24 hours away. Please pick another.'); }
  if (st.ful === 'dropoff') {
    if (!f.street.trim()) return setErr('Add your street address for drop-off.', 'street');
    if (!f.city.trim()) return setErr('Add your city.', 'city');
    if (!C.ZIPS.includes(f.zip.trim())) return setErr('That zip code is outside my drop-off area. Pickup is always available.', 'zip');
  }
  if (!f.name.trim()) return setErr('Add your name.', 'name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return setErr('That email address doesn\'t look right.', 'email');
  setErr(''); st.busy = true; $('#go').disabled = true; $('#go').textContent = 'Placing your order...';
  try {
    const res = await fetch(C.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'submit', items, type: st.type, fulfillment: st.ful, date: st.date, window: st.win,
        name: f.name, email: f.email, phone: f.phone, notes: f.notes, street: f.street, city: f.city, zip: f.zip,
        deliveryNotes: f.deliveryNotes, website: f.website, elapsed: Math.round((Date.now() - st.loaded) / 1000) }) });
    const r = await res.json();
    if (!r.ok) { setErr(r.error); if (/full|filled/i.test(r.error)) loadAvail(); }
    else return showDone(r, f.email);
  } catch (x) { setErr('Couldn\'t reach the server. Please check your connection and try again. Your order was not placed twice.'); }
  st.busy = false; $('#go').disabled = false; $('#go').textContent = 'Place order';
});

function showDone(r, email) {
  const main = $('#main'), safe = s => s.replace(/[&<>"]/g, '');
  main.className = 'done';
  main.innerHTML = `<h2>One more step: check your email</h2>
    <p>I sent a link to <b>${safe(email)}</b>. Click it within ${r.holdMinutes || C.HOLD_MINUTES} minutes to lock in your order. If it's not there, check spam.</p>
    <p>Your confirmation code:</p><span class="code" id="codeTxt">${safe(r.code)}</span><button class="btn alt" id="copy" type="button">Copy code</button>
    <p>Keep this code. You'll need it, plus your email, to cancel.</p>
    <p><b>Amount due at handoff: ${money(r.total)}</b>, cash or Venmo (${C.VENMO}).</p>
    <p><a href="./">Place another order</a></p>`;
  $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(r.code); $('#copy').textContent = 'Copied'; } catch (x) { $('#copy').textContent = 'Select and copy'; } };
  window.scrollTo(0, 0); main.setAttribute('tabindex', '-1'); main.focus();
}

$('#pickNote').textContent = C.PICKUP_NOTE; $('#hold').textContent = C.HOLD_MINUTES;
renderGroups(); renderSummary(); loadAvail();
setInterval(() => { renderSlots(); renderSummary(); }, 30000);                 // slots expire if the page is left open
setInterval(loadAvail, 120000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadAvail(); });
})();
