(() => {
  const C = window.BAKERY, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const st = {
    cart: {}, size: { classic: 'full', wheat: 'full', specialty: 'full' }, type: 'one-time', ful: 'pickup', zip: '',
    date: '', win: '', rules: null, remaining: null, skew: 0, loaded: Date.now(), busy: false, picker: false, msg: '',
    reqId: Date.now().toString(36) + Math.random().toString(36).slice(2)
  };
  const now = () => Date.now() + st.skew;                         // server-corrected clock (guards against wrong device clocks)
  const money = n => '$' + (Math.round(n * 100) / 100);
  const units = id => id.endsWith('_half') ? 0.5 : 1;
  const info = id => { const [k, z] = id.split('_'), g = C.GROUPS.find(x => x.key === k); return { label: (z === 'half' ? 'half ' : '') + g.name.toLowerCase(), price: g[z] }; };
  const fmt12 = t => { const h = +t.split(':')[0]; return (h % 12 || 12) + (h >= 12 ? ' PM' : ' AM'); };
  const winLabel = w => w.split('-').map(fmt12).join(' to ');
  const DAYS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const dayLabel = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const dow = d => ((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7) + 1;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Epoch ms of a wall-clock time in the bakery's timezone (DST-safe)
  function zoned(date, time) {
    const [y, m, d] = date.split('-').map(Number), [h, mi] = time.split(':').map(Number), want = Date.UTC(y, m - 1, d, h, mi);
    const f = new Intl.DateTimeFormat('en-US', { timeZone: C.TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    const wall = t => { const p = Object.fromEntries(f.formatToParts(t).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
    let t = want; for (let i = 0; i < 3; i++) t = want - (wall(t) - t);
    return t;
  }
  const slotOk = (d, w) => zoned(d, w.split('-')[0]) - now() >= C.MIN_LEAD_HOURS * 3600e3;

  const cartUnits = () => Object.keys(st.cart).reduce((a, id) => a + units(id) * st.cart[id], 0);
  const subtotal = () => Object.keys(st.cart).reduce((a, id) => a + info(id).price * st.cart[id], 0);
  const dropFee = () => st.ful === 'dropoff' && subtotal() > 0 && subtotal() < C.FREE_DROP_AT ? C.DROP_FEE : 0;
  const total = () => subtotal() + dropFee();

  /* ---- days & areas (rules come from the server) ---- */
  const areaOf = z => st.rules && Object.keys(st.rules.areas).find(a => st.rules.areas[a].zips.includes(z));
  function allowedDays() {
    if (!st.rules) return null;
    if (st.ful === 'pickup') return st.rules.pickupDays;
    const a = areaOf(st.zip); return a ? st.rules.areas[a].days : null;
  }
  const isFull = d => st.remaining[d] < Math.max(cartUnits(), 0.5);
  const dayOk = d => st.remaining[d] !== undefined && (allowedDays() || []).includes(dow(d)) && st.rules.windows.some(w => slotOk(d, w));
  const defaultWin = d => slotOk(d, st.rules.defaultWindow) ? st.rules.defaultWindow : (st.rules.windows.find(w => slotOk(d, w)) || '');

  /* ---- rendering ---- */
  function renderGroups(focus) {
    $('#groups').innerHTML = C.GROUPS.map(g => `<div class="grp"><h3>${g.name}</h3><p>${g.desc}</p>` + ['full', 'half'].map(z => {
      const id = g.key + '_' + z, q = st.cart[id] || 0, nm = z === 'full' ? 'Whole loaf' : 'Half loaf', what = nm.toLowerCase() + ' of ' + g.name.toLowerCase();
      return `<div class="line"><span class="ln">${nm}</span><span class="pr">${money(g[z])}</span><div class="step"><button type="button" data-step="${id}:-1" aria-label="Remove one ${what}">−</button><output aria-live="polite" aria-label="Quantity">${q}</output><button type="button" data-step="${id}:1" aria-label="Add one ${what}">+</button></div></div>`;
    }).join('') + '</div>').join('');
    if (focus) { const el = $(`[data-step="${focus}"]`) || $(`[data-size="${focus}"]`); if (el) el.focus(); }
  }

  const dayList = a => { const n = a.map(i => DAYS[i]); return n.length < 3 ? n.join(' and ') : n.slice(0, -1).join(', ') + ', and ' + n[n.length - 1]; };
  function areasText() {                                           // e.g. "Nampa & Caldwell: Fri/Sat · Meridian: Mon/Tue" (from the server's rules)
    if (!st.rules) return ''; const by = {};
    Object.keys(st.rules.areas).forEach(a => { const d = st.rules.areas[a].days, k = d.join(); (by[k] = by[k] || { d, n: [] }).n.push(a[0].toUpperCase() + a.slice(1)); });
    return 'Drop-off areas: ' + Object.values(by).map(g => g.n.join(' & ') + ' ' + g.d.map(i => DAYS[i]).join('/')).join(' · ');
  }
  function renderSummary() {
    const ids = Object.keys(st.cart).filter(i => st.cart[i] > 0);
    let h = ids.length ? ids.map(id => `<div class="row"><span>${st.cart[id]} × ${info(id).label}<button type="button" class="rm" data-rm="${id}">remove</button></span><span>${money(st.cart[id] * info(id).price)}</span></div>`).join('')
      : '<p class="note">Your basket is empty. Let\'s fix that 🥖</p>';
    if (st.ful === 'dropoff' && ids.length) h += `<div class="row"><span>Drop-off fee</span><span>${dropFee() ? money(dropFee()) : 'Free'}</span></div>`;
    h += `<div class="row tot"><span>${{ weekly: 'Each week', monthly: 'Each month' }[st.type] || 'Total'}</span><span>${money(total())}</span></div>`;
    if (st.date) h += `<p class="note">${dayLabel(st.date)}${st.win ? ', ' + winLabel(st.win) : ''}</p>`;
    $('#sumBody').innerHTML = h;
    const mt = $('#miniTotal'); if (st.lt !== undefined && st.lt !== total()) { mt.classList.remove('bump'); void mt.offsetWidth; mt.classList.add('bump'); }
    st.lt = total(); mt.textContent = money(total());
    if (!st.busy) $('#go').textContent = total() > 0 ? 'Place my order · ' + money(total()) : 'Place my order';
    $('#areaNote').textContent = areasText();
    $('#payNote').textContent = ids.length ? `You'll pay ${money(total())} at handoff, cash or Venmo (${C.VENMO}).` : '';
    $('#dropSmall').textContent = `${money(C.DROP_FEE)}, free over ${money(C.FREE_DROP_AT)}.`;
  }

  // Month calendar: only days I actually offer can be tapped (the browser's date input can't grey out single days)
  function renderCal() {
    const today = new Date(now()).toLocaleDateString('en-CA', { timeZone: C.TZ }), cur = today.slice(0, 7), last = Object.keys(st.remaining).sort().pop().slice(0, 7);
    if (!st.cal) st.cal = cur;
    const [y, m] = st.cal.split('-').map(Number), lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
    let h = `<div class="calhd"><button type="button" data-cal="-1" aria-label="Previous month" ${st.cal <= cur ? 'disabled' : ''}>‹</button><b>${new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><button type="button" data-cal="1" aria-label="Next month" ${st.cal >= last ? 'disabled' : ''}>›</button></div><div class="calgrid">`
      + ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(n => `<span class="cw">${n}</span>`).join('') + '<span></span>'.repeat(lead);
    for (let d = 1; d <= dim; d++) {
      const ds = `${st.cal}-${String(d).padStart(2, '0')}`, ok = dayOk(ds) && !isFull(ds);
      h += `<button type="button" class="cd" ${ok ? `data-day="${ds}"` : 'disabled'} aria-label="${dayLabel(ds)}">${d}</button>`;
    }
    $('#cal').innerHTML = h + '</div><p class="note">Greyed-out days aren\'t available.</p>';
  }

  function renderSlots() {
    const note = $('#slotStatus'), box = $('#days'), wins = $('#wins'), more = $('#moreWrap');
    let msg = st.msg; st.msg = '';
    if (!st.remaining || !st.rules) return;
    const al = allowedDays();
    if (!al) {
      st.date = st.win = ''; box.innerHTML = wins.innerHTML = ''; more.hidden = true;
      note.textContent = st.zip.length === 5 ? 'That zip code is outside my drop-off area. Pickup is always available.' : 'Enter your zip code above to see drop-off days.';
      return;
    }
    if (st.date && !(dayOk(st.date) && !isFull(st.date))) { msg = msg || 'That day is no longer available. Please pick another.'; st.date = st.win = ''; }
    if (st.date && (!st.win || !slotOk(st.date, st.win))) { if (st.win) msg = msg || 'That time slipped inside the 24-hour window, so I moved you to the next one.'; st.win = defaultWin(st.date); }

    if (st.date) {
      box.innerHTML = `<span class="chosen">✓ ${dayLabel(st.date)}</span><button type="button" class="linkbtn" data-day="${st.date}">Change</button>`;
      more.hidden = true;
      wins.innerHTML = `<p class="note" style="width:100%;margin:0">Time is up to you. Otherwise I'll plan on ${winLabel(st.rules.defaultWindow)}.</p>` +
        st.rules.windows.map(w => `<button type="button" class="slot" data-win="${w}" aria-pressed="${st.win === w}" ${slotOk(st.date, w) ? '' : 'disabled'}>${winLabel(w)}</button>`).join('');
      note.textContent = msg;
    } else {
      const ds = Object.keys(st.remaining).sort().filter(d => dayOk(d) && !isFull(d));
      box.innerHTML = st.picker ? '' : ds.slice(0, 7).map(d => `<button type="button" class="day" data-day="${d}" aria-pressed="false">${dayLabel(d)}</button>`).join('');
      wins.innerHTML = ''; more.hidden = false;
      $('#moreBtn').hidden = st.picker;
      $('#moreBtn').setAttribute('aria-expanded', st.picker);
      $('#cal').hidden = !st.picker;
      if (st.picker) renderCal();
      note.textContent = msg || (st.picker ? 'Choose a date from the calendar.' : (ds.length ? `${st.ful === 'pickup' ? 'Pickup' : 'Drop-off'} days: ${dayList(al)}. Tap a day.` : 'No open days right now. Check back soon, or email me.'));
    }
  }

  async function loadAvail() {
    try {
      const r = await (await fetch(C.API_URL + '?action=availability')).json();
      if (r.ok) { st.remaining = r.remaining; st.rules = r.rules; st.skew = r.now - Date.now(); renderSlots(); renderSummary(); }
    } catch (e) { $('#slotStatus').textContent = 'Couldn\'t load open days. Please refresh the page.'; }
  }

  function setErr(msg, field) {
    $$('[aria-invalid]').forEach(i => i.removeAttribute('aria-invalid'));
    $('#err').textContent = msg;
    const el = field && document.querySelector(`[name="${field}"]`);
    if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } else if (msg) $('#err').focus();
  }

  /* ---- events ---- */
  const refresh = () => { renderSlots(); renderSummary(); };
  document.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.step) {
      const [id, dlt] = t.dataset.step.split(':'), q = (st.cart[id] || 0) + +dlt;
      if (q < 0 || q > 10) return;
      if (+dlt > 0 && cartUnits() + units(id) > C.CAP_PER_DAY) { $('#capNote').textContent = `I bake up to ${C.CAP_PER_DAY} loaves a day, so that's the most per order.`; return; }
      $('#capNote').textContent = ''; st.cart[id] = q; renderGroups(t.dataset.step); refresh();
    }
    else if (t.dataset.rm) { delete st.cart[t.dataset.rm]; renderGroups(); refresh(); }
    else if (t.dataset.day) { const d = t.dataset.day; st.picker = false; if (st.date === d) { st.date = st.win = ''; } else { st.date = d; st.win = defaultWin(d); } refresh(); }
    else if (t.dataset.win) { st.win = t.dataset.win; refresh(); }
    else if (t.id === 'moreBtn') { st.picker = !st.picker; renderSlots(); if (st.picker) { const b = $('#cal button:not(:disabled)'); if (b) b.focus(); } }
    else if (t.dataset.cal) { const [y, m] = st.cal.split('-').map(Number), x = new Date(Date.UTC(y, m - 1 + +t.dataset.cal, 1)); st.cal = x.toISOString().slice(0, 7); renderSlots(); const b = $(`[data-cal="${t.dataset.cal}"]`); if (b && !b.disabled) b.focus(); }
    else if (t.id === 'sumToggle') { const o = $('#sum').classList.toggle('open'); t.setAttribute('aria-expanded', o); }
  });

  $('#form').addEventListener('change', e => {
    if (e.target.name === 'type') {
      st.type = e.target.value; const n = $('#subNote');
      n.hidden = st.type === 'one-time';
      n.textContent = st.type === 'weekly'
        ? 'Same order every week, on the same day and time. I schedule 12 weeks at a time and check in before they run out. Cancel anytime with your order code, up to 24 hours before the next one.'
        : 'Same order every month, on the same weekday (say, the 2nd Saturday). If a month has no 5th Saturday, it moves to the last one. I schedule 12 months at a time. Cancel anytime with your order code, up to 24 hours before the next one.';
    }
    if (e.target.name === 'ful') { st.ful = e.target.value; $('#addr').hidden = st.ful !== 'dropoff'; }
    refresh();
  });
  $('#form').addEventListener('input', e => { if (e.target.name === 'zip') { st.zip = e.target.value.trim(); refresh(); } });

  $('#form').addEventListener('submit', async e => {
    e.preventDefault(); if (st.busy) return;
    const f = Object.fromEntries(new FormData(e.target).entries()), items = Object.keys(st.cart).filter(i => st.cart[i] > 0).map(id => ({ id, qty: st.cart[id] }));
    if (!items.length) return setErr('Add at least one loaf to your basket.');
    if (st.ful === 'dropoff') {
      if (!f.street.trim()) return setErr('Add your street address for drop-off.', 'street');
      if (!f.city.trim()) return setErr('Add your city.', 'city');
      if (!areaOf(f.zip.trim())) return setErr('That zip code is outside my drop-off area. Pickup is always available.', 'zip');
    }
    if (!st.date) return setErr('Tap a day for your order.');
    if (!st.win || !slotOk(st.date, st.win)) { refresh(); return setErr('That time is now less than 24 hours away. Please pick another.'); }
    if (!f.name.trim()) return setErr('Add your name.', 'name');
    if (!f.email.trim() && !f.phone.trim()) return setErr('Add an email or a phone number so I can reach you.', 'email');
    if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return setErr('That email address doesn\'t look right.', 'email');
    if (f.phone.trim() && f.phone.replace(/\D/g, '').length < 10) return setErr('That phone number looks too short.', 'phone');
    setErr(''); st.busy = true; $('#go').disabled = true; $('#go').textContent = 'Placing your order...';
    try {
      const r = await (await fetch(C.API_URL, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'submit', reqId: st.reqId, items, type: st.type, fulfillment: st.ful, date: st.date, window: st.win,
          name: f.name, email: f.email, phone: f.phone, notes: f.notes, street: f.street, city: f.city, zip: f.zip,
          deliveryNotes: f.deliveryNotes, website: f.website, elapsed: Math.round((Date.now() - st.loaded) / 1000)
        })
      })).json();
      if (r.ok) return showDone(r);
      setErr(r.error); if (/full|filled/i.test(r.error)) loadAvail();
    } catch (x) { setErr('Couldn\'t reach the server. Check your connection and tap Place my order again. It won\'t be ordered twice.'); }
    st.busy = false; $('#go').disabled = false; renderSummary();
  });

  function showDone(r) {
    const o = r.order, main = $('#main'); main.className = 'done';
    const when = o ? `${dayLabel(o.dates[0])}, ${winLabel(o.window)}` : '';
    main.innerHTML = `<h2>Your bread order is in!</h2>
    <p>Order code:</p><span class="code">${esc(r.code)}</span><button class="btn alt" id="copy" type="button">Copy code</button>
    <p>Save this code. You'll need it, plus your email or phone, if you ever need to cancel.</p>
    ${o ? `<p><b>${when}</b> (${o.fulfillment === 'dropoff' ? 'drop-off' : 'pickup'}${o.type !== 'one-time' ? ', repeating ' + o.type : ''})</p>` : ''}
    ${o && o.pickupAddress ? `<p>Pickup address: ${esc(o.pickupAddress)}<br>${esc(o.pickupNotes)}</p>` : ''}
    <p><b>${money(r.total)} due at handoff</b>, cash or Venmo (${esc(C.VENMO)}).</p>
    ${r.emailed ? '<p>A copy is on its way to your email.</p>' : ''}
    ${r.calendar ? `<div class="calendar-actions"><a class="btn alt" href="${esc(r.calendar.gcal)}" target="_blank" rel="noopener">Add to Google Calendar</a><button class="btn alt" id="ics" type="button">Apple / Outlook (.ics)</button></div>` : ''}
    <p>Made a mistake? <a href="cancel/?c=${encodeURIComponent(r.code)}">Cancel this order</a>. <a href="./">Place another order</a></p>`;
    const ics = $('#ics'); if (ics) ics.onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([r.calendar.ics], { type: 'text/calendar' })); a.download = 'dan-delicious-bread.ics'; document.body.appendChild(a); a.click(); a.remove(); };
    $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(r.code); $('#copy').textContent = 'Copied'; } catch (x) { $('#copy').textContent = 'Select the code to copy'; } };
    window.scrollTo(0, 0); main.setAttribute('tabindex', '-1'); main.focus();
  }

  $('#pickNote').textContent = C.PICKUP_NOTE;
  renderGroups(); renderSummary(); loadAvail();
  setInterval(refresh, 30000);                                     // slots expire if the page is left open
  setInterval(loadAvail, 120000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loadAvail(); });
})();
