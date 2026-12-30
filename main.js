/* ============================================================
   POG Live Band — Management System
   Pure HTML/CSS/JS. Data persists in localStorage.
   ============================================================ */

(function () {
  'use strict';

  /* ---------- Storage helpers ---------- */
  const DB = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
      catch { return fallback; }
    },
    set(key, val) { localStorage.setItem(key, JSON.stringify(val)); },
    remove(key) { localStorage.removeItem(key); }
  };

  const STORE = {
    auth: 'pog_auth',        // { hash, salt }
    session: 'pog_session',  // { role, ts }
    settings: 'pog_settings',
    bookings: 'pog_bookings',
    expenses: 'pog_expenses',
    equipment: 'pog_equipment',
    theme: 'pog_theme'
  };

  /* ---------- Default data ---------- */
  const DEFAULT_EQUIP = [
    { id: uid(), name: 'Grand Piano', icon: 'fa-solid fa-music', qty: 1, status: 'available' },
    { id: uid(), name: 'Keyboard', icon: 'fa-solid fa-keyboard', qty: 2, status: 'available' },
    { id: uid(), name: 'Bass Guitar', icon: 'fa-solid fa-guitar', qty: 2, status: 'available' },
    { id: uid(), name: 'Lead Guitar', icon: 'fa-solid fa-guitar', qty: 2, status: 'available' },
    { id: uid(), name: 'Drum Set', icon: 'fa-solid fa-drum', qty: 1, status: 'available' },
    { id: uid(), name: 'Congas', icon: 'fa-solid fa-drum', qty: 2, status: 'available' },
    { id: uid(), name: 'Microphones', icon: 'fa-solid fa-microphone', qty: 6, status: 'available' },
    { id: uid(), name: 'Monitor Speakers', icon: 'fa-solid fa-volume-high', qty: 4, status: 'available' },
    { id: uid(), name: 'PA Speakers', icon: 'fa-solid fa-volume-high', qty: 4, status: 'available' },
    { id: uid(), name: 'Mixer', icon: 'fa-solid fa-sliders', qty: 1, status: 'available' },
    { id: uid(), name: 'Amplifiers', icon: 'fa-solid fa-bolt', qty: 4, status: 'available' },
    { id: uid(), name: 'Stage Lights', icon: 'fa-solid fa-lightbulb', qty: 8, status: 'available' },
    { id: uid(), name: 'Power Generator', icon: 'fa-solid fa-plug', qty: 1, status: 'available' },
    { id: uid(), name: 'Cables', icon: 'fa-solid fa-plug-circle-bolt', qty: 20, status: 'available' },
    { id: uid(), name: 'Stands', icon: 'fa-solid fa-music', qty: 8, status: 'available' }
  ];

  const DEFAULT_SETTINGS = {
    company: 'POG Live Band',
    logo: 'POG',
    phone: '0248499949',
    email: 'OseiSolomon49@gmail.com',
    footer: 'Thank you for choosing POG Live Band. We bring the stage to life.',
    waNotify: true,
    timeout: true
  };

  /* ---------- Band imagery (Pexels) ---------- */
  const BAND_IMAGES = [
    { url: 'https://images.pexels.com/photos/8186275/pexels-photo-8186275.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', label: 'Live Performance' },
    { url: 'https://images.pexels.com/photos/5648599/pexels-photo-5648599.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', label: 'Drummer' },
    { url: 'https://images.pexels.com/photos/29718780/pexels-photo-29718780.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', label: 'Keyboardist' },
    { url: 'https://images.pexels.com/photos/18368848/pexels-photo-18368848.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', label: 'Lead Guitarist' },
    { url: 'https://images.pexels.com/photos/4073982/pexels-photo-4073982.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', label: 'Singer' },
    { url: 'https://images.pexels.com/photos/4889280/pexels-photo-4889280.jpeg?auto=compress&cs=tinysrgb&h=650&w=940', label: 'Sound Engineer' }
  ];

  /* ---------- Utilities ---------- */
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  const fmtMoney = (n) => 'GHS ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtDate = (d) => { if (!d) return '—'; const dt = new Date(d); return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); };
  const todayISO = () => new Date().toISOString().slice(0, 10);

  // ===== WHATSAPP BOOKING NUMBER — change it HERE, in this one place only =====
  // Local (0599846316) or international (233599846316) format both work; no spaces or "+" needed.
  const WHATSAPP_NUMBER = '0599846316';
  function toWhatsAppIntl(localNumber) {
    let digits = (localNumber || '').replace(/[^0-9]/g, '');
    if (digits.startsWith('0')) digits = '233' + digits.slice(1); // Ghana country code
    return digits;
  }

  async function hashPassword(pass, salt) {
    const enc = new TextEncoder();
    const data = enc.encode(salt + pass);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /* ---------- State ---------- */
  let bookings = DB.get(STORE.bookings, []);
  let expenses = DB.get(STORE.expenses, []);
  let equipment = DB.get(STORE.equipment, null);
  if (!equipment) { equipment = DEFAULT_EQUIP; DB.set(STORE.equipment, equipment); }
  let settings = Object.assign({}, DEFAULT_SETTINGS, DB.get(STORE.settings, {}));
  let manualFinance = DB.get('pog_manual_finance', { totals: {}, months: {} });
  function manualMoney(value) { return value === '' || value == null ? '—' : fmtMoney(value); }
  function saveManualFinance() { DB.set('pog_manual_finance', manualFinance); }
  function loadManualMonth() {
    const entry = manualFinance.months[$('#manual-month').value] || {};
    $('#manual-month-revenue').value = entry.revenue ?? '';
    $('#manual-month-expenses').value = entry.expenses ?? '';
  }
  let currentView = 'dashboard';
  let charts = {};

  /* ---------- DOM ---------- */
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg, type = 'info') {
    const el = $('#toast');
    el.className = 'toast ' + type;
    el.innerHTML = `<i class="fa-solid ${type === 'success' ? 'fa-circle-check' : type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-info'}"></i> ${msg}`;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  /* ---------- Confirm dialog ---------- */
  let confirmCb = null;
  function confirmDialog(msg, cb) {
    $('#confirm-msg').textContent = msg;
    $('#confirm-modal').classList.remove('hidden');
    confirmCb = cb;
  }
  $('#confirm-yes').addEventListener('click', () => { $('#confirm-modal').classList.add('hidden'); if (confirmCb) confirmCb(true); confirmCb = null; });
  $('#confirm-no').addEventListener('click', () => { $('#confirm-modal').classList.add('hidden'); confirmCb = null; });

  /* ============================================================
     AUTH
     ============================================================ */
  const auth = DB.get(STORE.auth, null);
  const authForm = $('#auth-form');
  const authHint = $('#auth-hint');

  function initAuth() {
    if (!auth) {
      // First run: create master password
      $('#auth-role-wrap').classList.add('hidden');
      $('#auth-confirm-wrap').classList.remove('hidden');
      $('#auth-pass-label').textContent = 'Create master password';
      $('#auth-submit').textContent = 'Set Password';
      authHint.textContent = 'First-time setup: create the master password for Owner & Secretary.';
    } else {
      $('#auth-role-wrap').classList.remove('hidden');
      $('#auth-confirm-wrap').classList.add('hidden');
      $('#auth-pass-label').textContent = 'Master password';
      $('#auth-submit').textContent = 'Sign In';
      authHint.textContent = 'Enter the master password to access the dashboard.';
    }
  }

  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pass = $('#auth-pass').value;
    if (!pass) return;
    if (!auth) {
      const confirm = $('#auth-confirm').value;
      if (pass.length < 4) { authHint.textContent = 'Password too short (min 4 characters).'; return; }
      if (pass !== confirm) { authHint.textContent = 'Passwords do not match.'; return; }
      const salt = uid();
      const hash = await hashPassword(pass, salt);
      DB.set(STORE.auth, { hash, salt });
      startSession('owner');
      toast('Master password created. Welcome!', 'success');
    } else {
      const hash = await hashPassword(pass, auth.salt);
      if (hash === auth.hash) {
        startSession($('#auth-role').value || 'owner');
        toast('Signed in successfully.', 'success');
      } else {
        authHint.textContent = 'Incorrect password. Try again.';
        $('#auth-pass').value = '';
      }
    }
  });

  function startSession(role) {
    DB.set(STORE.session, { role, ts: Date.now() });
    $('#auth-screen').classList.add('hidden');
    $('#app').classList.remove('hidden');
    bootApp();
  }

  function logout() {
    confirmDialog('Log out of the dashboard?', (ok) => {
      if (!ok) return;
      DB.remove(STORE.session);
      $('#app').classList.add('hidden');
      $('#auth-screen').classList.remove('hidden');
      $('#auth-pass').value = '';
      $('#auth-confirm').value = '';
      initAuth();
      Object.values(charts).forEach(c => { try { c.destroy(); } catch {} });
      charts = {};
    });
  }
  $('#logout-btn').addEventListener('click', logout);

  /* Session timeout */
  let timeoutTimer;
  function resetTimeout() {
    if (!settings.timeout) return;
    clearTimeout(timeoutTimer);
    timeoutTimer = setTimeout(() => { logout(); toast('Session expired due to inactivity.', 'info'); }, 15 * 60 * 1000);
  }
  ['click', 'keydown', 'mousemove', 'scroll'].forEach(ev => document.addEventListener(ev, () => { if (DB.get(STORE.session)) resetTimeout(); }));

  /* ============================================================
     APP BOOT
     ============================================================ */
  function bootApp() {
    applyTheme();
    renderBandStrip();
    renderEquipment();
    renderExpenses();
    renderDashboard();
    renderBookingsTable();
    populateFilters();
    resetTimeout();
  }

  /* ============================================================
     THEME
     ============================================================ */
  function applyTheme() {
    const theme = DB.get(STORE.theme, 'dark');
    document.documentElement.setAttribute('data-theme', theme);
    $('#theme-toggle').innerHTML = theme === 'dark' ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
  }
  $('#theme-toggle').addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    DB.set(STORE.theme, next);
    applyTheme();
    if (DB.get(STORE.session)) { renderDashboard(); renderAnalytics(); }
  });

  /* ============================================================
     NAVIGATION
     ============================================================ */
  $$('.nav-item[data-view]').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  function switchView(view) {
    currentView = view;
    $$('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.view === view));
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    $('#view-title').textContent = view.charAt(0).toUpperCase() + view.slice(1);
    $('#sidebar').classList.remove('open');
    if (view === 'dashboard') renderDashboard();
    if (view === 'analytics') renderAnalytics();
    if (view === 'bookings') renderBookingsTable();
    if (view === 'expenses') renderExpenses();
    if (view === 'equipment') renderEquipment();
  }
  $('#menu-toggle').addEventListener('click', () => $('#sidebar').classList.toggle('open'));

  /* ============================================================
     DASHBOARD
     ============================================================ */
  $('#manual-finance-form').addEventListener('submit', e => {
    e.preventDefault();
    manualFinance.totals = {
      revenue: $('#manual-revenue').value, advance: $('#manual-advance').value,
      balance: $('#manual-balance').value, expenses: $('#manual-expenses').value
    };
    saveManualFinance(); renderDashboard(); renderExpenses(); toast('Manual summary saved.', 'success');
  });
  $('#manual-month').addEventListener('change', loadManualMonth);
  $('#manual-month-form').addEventListener('submit', e => {
    e.preventDefault();
    manualFinance.months[$('#manual-month').value] = {
      revenue: $('#manual-month-revenue').value, expenses: $('#manual-month-expenses').value
    };
    saveManualFinance(); renderDashboard(); toast('Manual month saved.', 'success');
  });
  function renderDashboard() {
    const t = manualFinance.totals;
    $('#manual-revenue').value = t.revenue ?? '';
    $('#manual-advance').value = t.advance ?? '';
    $('#manual-balance').value = t.balance ?? '';
    $('#manual-expenses').value = t.expenses ?? '';
    if (!$('#manual-month').value) $('#manual-month').value = todayISO().slice(0, 7);
    loadManualMonth();
    const { revenue: totalRevenue, advance: totalAdvance, balance: totalBalance, expenses: totalExpenses } = manualFinance.totals;
    const totalBookings = bookings.length;
    const now = new Date();
    const upcoming = bookings.filter(b => b.dates.some(d => new Date(d) >= now) && b.status !== 'cancelled').length;
    const completed = bookings.filter(b => b.status === 'completed').length;

    const stats = [
      { label: 'Total Revenue', value: manualMoney(totalRevenue), icon: 'fa-coins', sub: 'Manual total' },
      { label: 'Advance Payments', value: manualMoney(totalAdvance), icon: 'fa-hand-holding-dollar', sub: 'Manual total' },
      { label: 'Outstanding Balance', value: manualMoney(totalBalance), icon: 'fa-scale-balanced', sub: 'Manual total' },
      { label: 'Total Expenses', value: manualMoney(totalExpenses), icon: 'fa-receipt', sub: 'Manual total' },
      { label: 'Total Bookings', value: totalBookings, icon: 'fa-calendar-check', sub: 'All time' },
      { label: 'Upcoming Events', value: upcoming, icon: 'fa-clock', sub: 'Scheduled' },
      { label: 'Completed Events', value: completed, icon: 'fa-circle-check', sub: 'Delivered' }
    ];
    $('#stat-grid').innerHTML = stats.map((s, i) => `
      <div class="stat-card" style="animation-delay:${i * 0.06}s">
        <div class="stat-icon"><i class="fa-solid ${s.icon}"></i></div>
        <div class="stat-label">${s.label}</div>
        <div class="stat-value">${s.value}</div>
        <div class="stat-sub">${s.sub}</div>
      </div>`).join('');

    // Upcoming list
    const upcomingList = bookings
      .filter(b => b.status !== 'cancelled' && b.dates.some(d => new Date(d) >= now))
      .sort((a, b) => new Date(a.dates[0]) - new Date(b.dates[0]))
      .slice(0, 6);
    if (upcomingList.length === 0) {
      $('#upcoming-list').innerHTML = '<div class="mini-empty">No upcoming events.</div>';
    } else {
      $('#upcoming-list').innerHTML = upcomingList.map(b => {
        const d = new Date(b.dates[0]);
        return `<div class="mini-item">
          <div class="mi-date"><span>${d.getDate()}</span><span>${d.toLocaleString('en', { month: 'short' })}</span></div>
          <div class="mi-info"><strong>${esc(b.customer)}</strong><small>${esc(b.program)} · ${esc(b.location)}</small></div>
        </div>`;
      }).join('');
    }

    renderRevenueChart();
  }

  function renderRevenueChart() {
    const ctx = $('#chart-revenue');
    if (!ctx) return;
    if (charts.revenue) charts.revenue.destroy();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const year = new Date().getFullYear();
    const entries = months.map((_, i) => manualFinance.months[year + '-' + String(i + 1).padStart(2, '0')] || {});
    const revByMonth = entries.map(e => e.revenue ?? null);
    const expByMonth = entries.map(e => e.expenses ?? null);
    charts.revenue = new Chart(ctx, {
      type: 'bar',
      data: { labels: months, datasets: [
        { label: 'Revenue', data: revByMonth, backgroundColor: 'rgba(212,175,55,0.7)', borderRadius: 6 },
        { label: 'Expenses', data: expByMonth, backgroundColor: 'rgba(255,93,93,0.6)', borderRadius: 6 }
      ]},
      options: chartOpts()
    });
  }

  function renderBandStrip() {
    $('#band-strip').innerHTML = BAND_IMAGES.map(img =>
      `<div class="band-tile" data-label="${img.label}"><img src="${img.url}" alt="${img.label}" loading="lazy" /></div>`
    ).join('');
  }

  /* ============================================================
     BOOKINGS
     ============================================================ */
  let selectedDates = [];

  $('#new-booking-btn').addEventListener('click', () => openBookingModal());
  $('#booking-close').addEventListener('click', closeBookingModal);
  $('#booking-cancel').addEventListener('click', closeBookingModal);

  function openBookingModal(booking) {
    $('#booking-modal-title').textContent = booking ? 'Edit Booking' : 'New Booking';
    $('#bk-id').value = booking ? booking.id : '';
    $('#bk-customer').value = booking ? booking.customer : '';
    $('#bk-phone').value = booking ? booking.phone : '';
    $('#bk-email').value = booking ? booking.email : '';
    $('#bk-program').value = booking ? booking.program : '';
    $('#bk-type').value = booking ? booking.type : '';
    $('#bk-service').value = booking ? (booking.serviceType || 'Live Band') : 'Live Band';
    $('#bk-location').value = booking ? booking.location : '';
    $('#bk-venue').value = booking ? booking.venue : '';
    $('#bk-total').value = booking ? booking.total : '';
    $('#bk-advance').value = booking ? (booking.advance ?? '') : '';
    $('#bk-balance').value = booking ? (booking.balance ?? '') : '';
    selectedDates = booking ? [...booking.dates] : [];
    renderDateChips();
    $('#booking-modal').classList.remove('hidden');
  }
  function closeBookingModal() {
    $('#booking-modal').classList.add('hidden');
    $('#booking-form').reset();
    $('#bk-id').value = '';
    selectedDates = [];
    renderDateChips();
  }


  $('#add-date-btn').addEventListener('click', () => {
    const d = $('#bk-date-input').value;
    if (!d) return;
    if (!selectedDates.includes(d)) { selectedDates.push(d); selectedDates.sort(); renderDateChips(); }
    $('#bk-date-input').value = '';
  });
  $('#add-week-btn').addEventListener('click', () => {
    const start = $('#bk-date-input').value;
    if (!start) { toast('Pick a start date first.', 'info'); return; }
    const sd = new Date(start);
    for (let i = 0; i < 7; i++) {
      const d = new Date(sd); d.setDate(sd.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      if (!selectedDates.includes(iso)) selectedDates.push(iso);
    }
    selectedDates.sort();
    renderDateChips();
    $('#bk-date-input').value = '';
  });
  $('#clear-dates-btn').addEventListener('click', () => { selectedDates = []; renderDateChips(); });

  function renderDateChips() {
    $('#date-count').textContent = selectedDates.length;
    $('#date-chips').innerHTML = selectedDates.map((d, i) =>
      `<span class="date-chip">${fmtDate(d)} <button type="button" data-i="${i}"><i class="fa-solid fa-xmark"></i></button></span>`
    ).join('');
    $$('#date-chips button').forEach(b => b.addEventListener('click', () => {
      selectedDates.splice(parseInt(b.dataset.i), 1); renderDateChips();
    }));
  }

  $('#booking-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (selectedDates.length === 0) { toast('Add at least one booking date.', 'error'); return; }
    const total = num($('#bk-total').value);
    const advance = num($('#bk-advance').value);
    const balance = num($('#bk-balance').value);
    const progType = $('#bk-type').value.trim();
    if (!progType) { toast('Enter the program type.', 'error'); return; }
    const id = $('#bk-id').value;
    const data = {
      id: id || uid(),
      customer: $('#bk-customer').value.trim(),
      phone: $('#bk-phone').value.trim(),
      email: $('#bk-email').value.trim(),
      program: $('#bk-program').value.trim(),
      type: progType,
      serviceType: $('#bk-service').value,
      location: $('#bk-location').value.trim(),
      venue: $('#bk-venue').value.trim(),
      total, advance, balance,
      dates: [...selectedDates],
      status: id ? (bookings.find(b => b.id === id)?.status || 'upcoming') : 'upcoming',
      receiptNo: id ? (bookings.find(b => b.id === id)?.receiptNo || genReceipt()) : genReceipt(),
      createdAt: id ? (bookings.find(b => b.id === id)?.createdAt || Date.now()) : Date.now()
    };
    if (id) {
      const idx = bookings.findIndex(b => b.id === id);
      bookings[idx] = data;
    } else {
      bookings.push(data);
    }
    DB.set(STORE.bookings, bookings);
    closeBookingModal();
    renderBookingsTable();
    populateFilters();
    renderDashboard();
    toast('Booking saved. Opening WhatsApp, and downloading PDF + Excel…', 'success');
    showReceipt(data);
    downloadReceiptPDF(data);
    exportExcel();
    sendNotifications(data);
  });

  function genReceipt() { return 'POG-' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 90 + 10); }

  function renderBookingsTable() {
    const search = $('#search-input').value.toLowerCase().trim();
    const fStatus = $('#filter-status').value;
    const fMonth = $('#filter-month').value;
    const fYear = $('#filter-year').value;
    const fLoc = $('#filter-location').value;
    const fService = $('#filter-service').value;

    let rows = bookings.slice().sort((a, b) => new Date(b.dates[0]) - new Date(a.dates[0]));
    if (search) {
      rows = rows.filter(b =>
        b.customer.toLowerCase().includes(search) ||
        b.phone.toLowerCase().includes(search) ||
        b.location.toLowerCase().includes(search) ||
        b.program.toLowerCase().includes(search) ||
        b.receiptNo.toLowerCase().includes(search) ||
        b.dates.some(d => d.includes(search))
      );
    }
    if (fStatus) rows = rows.filter(b => cap(b.status) === fStatus);
    if (fMonth) rows = rows.filter(b => b.dates.some(d => new Date(d).getMonth() === parseInt(fMonth)));
    if (fYear) rows = rows.filter(b => b.dates.some(d => new Date(d).getFullYear() == fYear));
    if (fLoc) rows = rows.filter(b => b.location === fLoc);
    if (fService) rows = rows.filter(b => (b.serviceType || 'Live Band') === fService);

    const tbody = $('#bookings-table tbody');
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="10" class="empty-row">No bookings found.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(b => {
      const pill = b.status === 'completed' ? 'pill-done' : b.status === 'cancelled' ? 'pill-cancel' : 'pill-up';
      const service = b.serviceType || 'Live Band';
      const servicePill = service === 'LED Screen' ? 'pill-led' : service === 'Both' ? 'pill-both' : 'pill-band';
      const datesStr = b.dates.length === 1 ? fmtDate(b.dates[0]) : `${fmtDate(b.dates[0])} (+${b.dates.length - 1})`;
      return `<tr>
        <td><strong>${b.receiptNo}</strong></td>
        <td>${esc(b.customer)}<br><small style="color:var(--text-dim)">${esc(b.phone)}</small></td>
        <td>${esc(b.program)}<br><small style="color:var(--text-dim)">${esc(b.type)}</small></td>
        <td><span class="pill ${servicePill}">${esc(service)}</span></td>
        <td>${datesStr}</td>
        <td>${esc(b.location)}</td>
        <td>${fmtMoney(b.total)}</td>
        <td>${fmtMoney(b.balance)}</td>
        <td><span class="pill ${pill}">${cap(b.status)}</span></td>
        <td class="row-actions">
          <button class="icon-btn" data-act="receipt" data-id="${b.id}" title="Receipt"><i class="fa-solid fa-receipt"></i></button>
          <button class="icon-btn" data-act="edit" data-id="${b.id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
          <button class="icon-btn" data-act="status" data-id="${b.id}" title="Toggle status"><i class="fa-solid fa-rotate"></i></button>
          <button class="icon-btn" data-act="delete" data-id="${b.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>
        </td>
      </tr>`;
    }).join('');

    $$('#bookings-table tbody .icon-btn').forEach(btn => btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const act = btn.dataset.act;
      const b = bookings.find(x => x.id === id);
      if (act === 'receipt') showReceipt(b);
      else if (act === 'edit') openBookingModal(b);
      else if (act === 'delete') confirmDialog('Delete this booking? This cannot be undone.', (ok) => {
        if (!ok) return;
        bookings = bookings.filter(x => x.id !== id);
        DB.set(STORE.bookings, bookings);
        renderBookingsTable(); populateFilters(); renderDashboard();
        toast('Booking deleted.', 'info');
      });
      else if (act === 'status') cycleStatus(b);
    }));
  }

  function cycleStatus(b) {
    const order = ['upcoming', 'completed', 'cancelled'];
    b.status = order[(order.indexOf(b.status) + 1) % order.length];
    DB.set(STORE.bookings, bookings);
    renderBookingsTable(); renderDashboard();
    toast('Status changed to ' + cap(b.status), 'info');
  }

  $('#search-input').addEventListener('input', renderBookingsTable);
  ['#filter-status', '#filter-month', '#filter-year', '#filter-location', '#filter-service'].forEach(s => $(s).addEventListener('change', renderBookingsTable));
  $('#bookings-export-pdf').addEventListener('click', () => exportPDFReport('pdf-summary'));
  $('#bookings-export-excel').addEventListener('click', () => exportExcel());

  function populateFilters() {
    const months = [...new Set(bookings.flatMap(b => b.dates.map(d => new Date(d).getMonth())))].sort();
    const years = [...new Set(bookings.flatMap(b => b.dates.map(d => new Date(d).getFullYear())))].sort();
    const locs = [...new Set(bookings.map(b => b.location))].sort();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    $('#filter-month').innerHTML = '<option value="">All months</option>' + months.map(m => `<option value="${m}">${monthNames[m]}</option>`).join('');
    $('#filter-year').innerHTML = '<option value="">All years</option>' + years.map(y => `<option>${y}</option>`).join('');
    $('#filter-location').innerHTML = '<option value="">All locations</option>' + locs.map(l => `<option>${esc(l)}</option>`).join('');
  }

  /* ============================================================
     EXPENSES
     ============================================================ */
  $('#add-expense-btn').addEventListener('click', () => {
    const name = $('#exp-name').value.trim();
    const desc = $('#exp-desc').value.trim();
    const amount = num($('#exp-amount').value);
    const date = $('#exp-date').value || todayISO();
    if (!name || amount <= 0) { toast('Enter expense name and amount.', 'error'); return; }
    expenses.push({ id: uid(), name, desc, amount, date });
    DB.set(STORE.expenses, expenses);
    $('#exp-name').value = ''; $('#exp-desc').value = ''; $('#exp-amount').value = ''; $('#exp-date').value = '';
    renderExpenses(); renderDashboard();
    toast('Expense added.', 'success');
  });

  function renderExpenses() {
    $('#expense-total').textContent = manualMoney(manualFinance.totals.expenses);
    const tbody = $('#expenses-table tbody');
    if (expenses.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-row">No expenses recorded.</td></tr>';
      return;
    }
    tbody.innerHTML = expenses.slice().sort((a, b) => new Date(b.date) - new Date(a.date)).map(e => `
      <tr>
        <td><strong>${esc(e.name)}</strong></td>
        <td>${esc(e.desc) || '—'}</td>
        <td>${fmtMoney(e.amount)}</td>
        <td>${fmtDate(e.date)}</td>
        <td class="row-actions">
          <button class="icon-btn" data-act="edit" data-id="${e.id}" title="Edit"><i class="fa-solid fa-pen"></i></button>
          <button class="icon-btn" data-act="delete" data-id="${e.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>
        </td>
      </tr>`).join('');
    $$('#expenses-table .icon-btn').forEach(btn => btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const e = expenses.find(x => x.id === id);
      if (btn.dataset.act === 'delete') {
        confirmDialog('Delete this expense?', (ok) => {
          if (!ok) return;
          expenses = expenses.filter(x => x.id !== id);
          DB.set(STORE.expenses, expenses);
          renderExpenses(); renderDashboard();
          toast('Expense deleted.', 'info');
        });
      } else if (btn.dataset.act === 'edit') {
        $('#exp-name').value = e.name;
        $('#exp-desc').value = e.desc;
        $('#exp-amount').value = e.amount;
        $('#exp-date').value = e.date;
        expenses = expenses.filter(x => x.id !== id);
        DB.set(STORE.expenses, expenses);
        renderExpenses();
        toast('Edit the fields and click Add to save changes.', 'info');
      }
    }));
  }

  /* ============================================================
     EQUIPMENT
     ============================================================ */
  $('#add-equip-btn').addEventListener('click', () => {
    const name = prompt('Equipment name:');
    if (!name) return;
    equipment.push({ id: uid(), name: name.trim(), icon: 'fa-solid fa-music', qty: 1, status: 'available' });
    DB.set(STORE.equipment, equipment);
    renderEquipment();
    toast('Equipment added.', 'success');
  });

  function renderEquipment() {
    const total = equipment.reduce((s, e) => s + e.qty, 0);
    const avail = equipment.filter(e => e.status === 'available').reduce((s, e) => s + e.qty, 0);
    const inUse = equipment.filter(e => e.status === 'in-use').reduce((s, e) => s + e.qty, 0);
    const maint = equipment.filter(e => e.status === 'maintenance').reduce((s, e) => s + e.qty, 0);
    $('#equip-stats').innerHTML = [
      { label: 'Total Equipment', value: total, icon: 'fa-guitar', color: 'var(--gold)' },
      { label: 'Available', value: avail, icon: 'fa-circle-check', color: 'var(--success)' },
      { label: 'In Use', value: inUse, icon: 'fa-circle-play', color: 'var(--info)' },
      { label: 'Maintenance', value: maint, icon: 'fa-screwdriver-wrench', color: 'var(--warning)' }
    ].map(s => `
      <div class="stat-card">
        <div class="stat-icon" style="color:${s.color};background:${s.color}1a"><i class="fa-solid ${s.icon}"></i></div>
        <div class="stat-label">${s.label}</div>
        <div class="stat-value">${s.value}</div>
      </div>`).join('');

    $('#equip-grid').innerHTML = equipment.map(e => `
      <div class="equip-card">
        <div class="ec-icon"><i class="${e.icon}"></i></div>
        <div class="ec-name">${esc(e.name)}</div>
        <div class="ec-qty">
          <button data-act="dec" data-id="${e.id}">−</button>
          <span>${e.qty}</span>
          <button data-act="inc" data-id="${e.id}">+</button>
        </div>
        <div class="equip-status">
          <button class="${e.status === 'available' ? 'active-avail' : ''}" data-act="avail" data-id="${e.id}">Available</button>
          <button class="${e.status === 'in-use' ? 'active-use' : ''}" data-act="use" data-id="${e.id}">In Use</button>
          <button class="${e.status === 'maintenance' ? 'active-maint' : ''}" data-act="maint" data-id="${e.id}">Maintenance</button>
        </div>
        <button class="ec-remove" data-act="remove" data-id="${e.id}"><i class="fa-solid fa-trash"></i> Remove</button>
      </div>`).join('');

    $$('#equip-grid button').forEach(btn => btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const e = equipment.find(x => x.id === id);
      const act = btn.dataset.act;
      if (act === 'inc') e.qty++;
      else if (act === 'dec' && e.qty > 0) e.qty--;
      else if (act === 'avail') e.status = 'available';
      else if (act === 'use') e.status = 'in-use';
      else if (act === 'maint') e.status = 'maintenance';
      else if (act === 'remove') { confirmDialog('Remove ' + e.name + '?', (ok) => { if (!ok) return; equipment = equipment.filter(x => x.id !== id); DB.set(STORE.equipment, equipment); renderEquipment(); toast('Equipment removed.', 'info'); }); return; }
      DB.set(STORE.equipment, equipment);
      renderEquipment();
    }));
  }

  /* ============================================================
     RECEIPT
     ============================================================ */
  $('#receipt-close').addEventListener('click', () => $('#receipt-modal').classList.add('hidden'));
  $('#receipt-print').addEventListener('click', () => {
    const body = $('#receipt-body').innerHTML;
    const w = window.open('', '_blank');
    w.document.write(`<html><head><title>Receipt</title><style>
      body{font-family:Inter,Arial,sans-serif;padding:30px;color:#1a1a1a;max-width:420px;margin:auto}
      .r-logo{font-family:Georgia,serif;font-size:24px;font-weight:800;color:#b8941f;text-align:center}
      .r-sub{text-align:center;font-size:11px;letter-spacing:4px;color:#666}
      .receipt-row{display:flex;justify-content:space-between;padding:6px 0;font-size:13px;border-bottom:1px dotted #ddd}
      h5{font-size:12px;text-transform:uppercase;color:#b8941f;margin:14px 0 6px}
      .receipt-foot{text-align:center;font-size:11px;color:#888;margin-top:16px;border-top:2px dashed #d4af37;padding-top:12px}
      #receipt-qr{display:flex;justify-content:center;margin:12px 0}
    </style></head><body>${body}</body></html>`);
    w.document.close(); setTimeout(() => w.print(), 400);
  });
  $('#receipt-pdf').addEventListener('click', () => downloadReceiptPDF(currentReceipt));

  let currentReceipt = null;
  function showReceipt(b) {
    currentReceipt = b;
    const body = `
      <div class="receipt">
        <div class="receipt-head">
          <div class="r-logo">${esc(settings.logo)} LIVE BAND</div>
          <div class="r-sub">${esc(settings.company)}</div>
        </div>
        <div class="receipt-row"><span>Receipt No.</span><strong>${b.receiptNo}</strong></div>
        <div class="receipt-row"><span>Date</span><strong>${fmtDate(todayISO())}</strong></div>
        <div class="receipt-row"><span>Customer</span><strong>${esc(b.customer)}</strong></div>
        <div class="receipt-row"><span>Phone</span><strong>${esc(b.phone)}</strong></div>
        ${b.email ? `<div class="receipt-row"><span>Email</span><strong>${esc(b.email)}</strong></div>` : ''}
        <div class="receipt-row"><span>Program</span><strong>${esc(b.program)} (${esc(b.type)})</strong></div>
        <div class="receipt-row"><span>Service</span><strong>${esc(b.serviceType || 'Live Band')}</strong></div>
        <div class="receipt-section"><h5>Booking Dates (${b.dates.length})</h5>${b.dates.map(d => `<div class="receipt-row"><span>${fmtDate(d)}</span></div>`).join('')}</div>
        <div class="receipt-row"><span>Location</span><strong>${esc(b.location)}</strong></div>
        ${b.venue ? `<div class="receipt-row"><span>Venue</span><strong>${esc(b.venue)}</strong></div>` : ''}
        <div class="receipt-section"><h5>Payment</h5>
          <div class="receipt-row"><span>Total Payment</span><strong>${fmtMoney(b.total)}</strong></div>
          <div class="receipt-row"><span>Advance Paid</span><strong>${fmtMoney(b.advance)}</strong></div>
          <div class="receipt-row"><span>Balance</span><strong>${fmtMoney(b.balance)}</strong></div>
        </div>
        <div class="receipt-section"><h5>Equipment</h5>${equipment.slice(0, 6).map(e => `<div class="receipt-row"><span>${esc(e.name)}</span><strong>${e.qty} (${e.status})</strong></div>`).join('')}</div>
        <div id="receipt-qr"></div>
        <div class="receipt-foot">${esc(settings.footer)}</div>
      </div>`;
    $('#receipt-body').innerHTML = body;
    $('#receipt-qr').innerHTML = '';
    if (window.QRCode) new QRCode(document.getElementById('receipt-qr'), { text: b.receiptNo, width: 90, height: 90 });
    $('#receipt-modal').classList.remove('hidden');
  }

  function downloadReceiptPDF(b) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'a5' });
    const W = doc.internal.pageSize.getWidth();
    doc.setFillColor(10, 10, 10); doc.rect(0, 0, W, 70, 'F');
    doc.setTextColor(212, 175, 55); doc.setFont('helvetica', 'bold'); doc.setFontSize(20);
    doc.text(settings.logo + ' LIVE BAND', W / 2, 35, { align: 'center' });
    doc.setTextColor(200, 200, 200); doc.setFontSize(9); doc.setFont('helvetica', 'normal');
    doc.text(settings.company, W / 2, 52, { align: 'center' });
    doc.setTextColor(20, 20, 20); doc.setFontSize(11);
    let y = 95;
    const line = (l, v) => { doc.text(l, 30, y); doc.setFont('helvetica', 'bold'); doc.text(v, W - 30, y, { align: 'right' }); doc.setFont('helvetica', 'normal'); y += 18; };
    line('Receipt No:', b.receiptNo); line('Date:', fmtDate(todayISO())); line('Customer:', b.customer); line('Phone:', b.phone);
    if (b.email) line('Email:', b.email);
    line('Program:', b.program + ' (' + b.type + ')'); line('Service:', b.serviceType || 'Live Band'); line('Location:', b.location);
    if (b.venue) line('Venue:', b.venue);
    y += 6; doc.setDrawColor(212, 175, 55); doc.line(30, y, W - 30, y); y += 16;
    doc.setFont('helvetica', 'bold'); doc.text('Booking Dates (' + b.dates.length + ')', 30, y); y += 16; doc.setFont('helvetica', 'normal');
    b.dates.forEach(d => { doc.text(fmtDate(d), 30, y); y += 14; });
    y += 6; doc.setDrawColor(212, 175, 55); doc.line(30, y, W - 30, y); y += 16;
    doc.setFont('helvetica', 'bold'); doc.text('Payment', 30, y); y += 16; doc.setFont('helvetica', 'normal');
    line('Total Payment:', fmtMoney(b.total)); line('Advance Paid:', fmtMoney(b.advance)); line('Balance:', fmtMoney(b.balance));
    y += 10; doc.setDrawColor(212, 175, 55); doc.line(30, y, W - 30, y); y += 20;
    doc.setFontSize(8); doc.setTextColor(120, 120, 120);
    doc.text(doc.splitTextToSize(settings.footer, W - 60), W / 2, y, { align: 'center' });
    doc.save('Receipt_' + b.receiptNo + '.pdf');
  }

  /* ============================================================
     NOTIFICATIONS (WhatsApp only)
     Opens WhatsApp with the booking pre-filled. The message is NOT sent
     until the person presses Send inside WhatsApp.
     ============================================================ */
  function buildBookingMessage(b) {
    const lines = [
      'NEW BOOKING REQUEST',
      '',
      `Customer Name: ${b.customer}`,
      `Customer Phone: ${b.phone}`
    ];
    if (b.email) lines.push(`Customer Email: ${b.email}`);
    lines.push(
      `Event: ${b.program} (${b.type})`,
      `Service: ${b.serviceType || 'Live Band'}`,
      `Event Date${b.dates.length > 1 ? 's' : ''}: ${b.dates.map(d => fmtDate(d)).join(', ')}`,
      `Event Location: ${b.location}`
    );
    if (b.venue) lines.push(`Venue: ${b.venue}`);
    lines.push(
      `Total: ${fmtMoney(b.total)}`,
      `Advance: ${fmtMoney(b.advance)}`,
      `Balance: ${fmtMoney(b.balance)}`,
      `Receipt: ${b.receiptNo}`,
      '',
      'Please contact me regarding this booking.'
    );
    return lines.join('\n');
  }

  function sendNotifications(b) {
    if (!settings.waNotify) return;
    const wa = `https://wa.me/${toWhatsAppIntl(WHATSAPP_NUMBER)}?text=${encodeURIComponent(buildBookingMessage(b))}`;
    const w = window.open(wa, '_blank');
    if (!w) toast('WhatsApp could not open (pop-up blocked). Allow pop-ups for this page and save again.', 'error');
  }

  /* ============================================================
     ANALYTICS
     ============================================================ */
  function renderAnalytics() {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const year = new Date().getFullYear();
    const monthly = new Array(12).fill(0);
    const revTrend = months.map((_, i) => manualFinance.months[year + '-' + String(i + 1).padStart(2, '0')]?.revenue ?? null);
    bookings.forEach(b => { const d = new Date(b.dates[0]); if (d.getFullYear() === year) monthly[d.getMonth()]++; });
    makeChart('chart-monthly', 'bar', months, [{ label: 'Bookings', data: monthly, backgroundColor: 'rgba(212,175,55,0.7)', borderRadius: 6 }]);

    makeChart('chart-rev-trend', 'line', months, [{ label: 'Revenue', data: revTrend, borderColor: 'rgba(212,175,55,1)', backgroundColor: 'rgba(212,175,55,0.15)', fill: true, tension: 0.4 }]);

    // Display recorded expense amounts individually, without summing them.
    const expLabels = expenses.map(e => e.name);
    const expData = expenses.map(e => num(e.amount));
    makeChart('chart-expense', 'doughnut', expLabels.length ? expLabels : ['No data'], [{ data: expData.length ? expData : [0], backgroundColor: palette(expLabels.length || 1) }], { legend: true });

    // Outstanding balances by customer
    const bal = bookings.filter(b => num(b.balance) > 0).map(b => ({ x: b.customer, y: num(b.balance) }));
    makeChart('chart-balance', 'bar', bal.map(b => b.x), [{ label: 'Balance', data: bal.map(b => b.y), backgroundColor: 'rgba(255,181,71,0.7)', borderRadius: 6 }], { legend: false });

    // Equipment usage
    const eqStatus = { available: 0, 'in-use': 0, maintenance: 0 };
    equipment.forEach(e => eqStatus[e.status] += e.qty);
    makeChart('chart-equip', 'doughnut', ['Available', 'In Use', 'Maintenance'], [{ data: [eqStatus.available, eqStatus['in-use'], eqStatus.maintenance], backgroundColor: ['rgba(61,220,132,0.7)', 'rgba(77,171,255,0.7)', 'rgba(255,181,71,0.7)'] }], { legend: true });

    // Weekly bookings (last 8 weeks)
    const weeks = []; const wLabels = [];
    for (let i = 7; i >= 0; i--) { const w = []; const ref = new Date(); ref.setDate(ref.getDate() - i * 7);
      for (let j = 0; j < 7; j++) { const d = new Date(ref); d.setDate(ref.getDate() + j); w.push(d.toISOString().slice(0, 10)); }
      wLabels.push('W' + (8 - i)); weeks.push(w); }
    const wkData = weeks.map(w => bookings.filter(b => b.dates.some(d => w.includes(d))).length);
    makeChart('chart-weekly', 'line', wLabels, [{ label: 'Bookings', data: wkData, borderColor: 'rgba(77,171,255,1)', backgroundColor: 'rgba(77,171,255,0.15)', fill: true, tension: 0.4 }]);
  }

  function makeChart(id, type, labels, datasets, opts) {
    const ctx = document.getElementById(id);
    if (!ctx) return;
    if (charts[id]) charts[id].destroy();
    charts[id] = new Chart(ctx, { type, data: { labels, datasets }, options: chartOpts(opts) });
  }

  function chartOpts(extra) {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const grid = dark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)';
    const tick = dark ? '#a8a8a8' : '#6a6a6a';
    const o = {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false, labels: { color: tick } } },
      scales: { x: { ticks: { color: tick }, grid: { color: grid } }, y: { ticks: { color: tick }, grid: { color: grid }, beginAtZero: true } }
    };
    if (extra && extra.legend) o.plugins.legend.display = true;
    if (extra && extra.legend === false) o.plugins.legend.display = false;
    return o;
  }

  function palette(n) {
    const c = ['rgba(212,175,55,0.7)', 'rgba(77,171,255,0.7)', 'rgba(61,220,132,0.7)', 'rgba(255,181,71,0.7)', 'rgba(255,93,93,0.7)', 'rgba(180,120,255,0.7)', 'rgba(80,200,200,0.7)', 'rgba(255,140,80,0.7)'];
    return Array.from({ length: n }, (_, i) => c[i % c.length]);
  }

  /* ============================================================
     REPORTS / EXPORTS
     ============================================================ */
  $$('.report-card').forEach(btn => btn.addEventListener('click', () => {
    const t = btn.dataset.export;
    if (t === 'excel-all') exportExcel();
    else exportPDFReport(t);
  }));

  function exportPDFReport(type) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const dark = false;
    doc.setFillColor(10, 10, 10); doc.rect(0, 0, 210, 30, 'F');
    doc.setTextColor(212, 175, 55); doc.setFont('helvetica', 'bold'); doc.setFontSize(18);
    doc.text(settings.logo + ' LIVE BAND', 14, 18); doc.setFontSize(9); doc.setTextColor(200, 200, 200); doc.setFont('helvetica', 'normal');
    doc.text(settings.company, 14, 25);
    doc.setTextColor(20, 20, 20); doc.setFontSize(14); doc.setFont('helvetica', 'bold');
    const titles = { 'pdf-summary': 'Booking Summary', 'pdf-finance': 'Financial Summary', 'pdf-expense': 'Expense Report', 'pdf-equip': 'Equipment Report', 'pdf-revenue': 'Revenue Report' };
    doc.text(titles[type] || 'Report', 14, 45);
    doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(120, 120, 120);
    doc.text('Generated: ' + fmtDate(todayISO()), 14, 52);

    let head, body;
    if (type === 'pdf-summary') {
      head = [['Receipt', 'Customer', 'Program', 'Service', 'Dates', 'Location', 'Status']];
      body = bookings.map(b => [b.receiptNo, b.customer, b.program, b.serviceType || 'Live Band', b.dates.map(d => fmtDate(d)).join('; '), b.location, cap(b.status)]);
    } else if (type === 'pdf-finance') {
      head = [['Receipt', 'Customer', 'Total', 'Advance', 'Balance']];
      body = bookings.map(b => [b.receiptNo, b.customer, fmtMoney(b.total), fmtMoney(b.advance), fmtMoney(b.balance)]);
      const t = manualFinance.totals;
      body.push(['Manual totals', '', manualMoney(t.revenue), manualMoney(t.advance), manualMoney(t.balance)]);
    } else if (type === 'pdf-expense') {
      head = [['Name', 'Description', 'Amount', 'Date']];
      body = expenses.map(e => [e.name, e.desc, fmtMoney(e.amount), fmtDate(e.date)]);
      body.push(['Manual total', '', manualMoney(manualFinance.totals.expenses), '']);
    } else if (type === 'pdf-equip') {
      head = [['Equipment', 'Qty', 'Status']];
      body = equipment.map(e => [e.name, e.qty, cap(e.status)]);
    } else if (type === 'pdf-revenue') {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const year = new Date().getFullYear();
      head = [['Month', 'Revenue']];
      body = months.map((m, i) => [m, manualMoney(manualFinance.months[year + '-' + String(i + 1).padStart(2, '0')]?.revenue)]);
    }
    doc.autoTable({ startY: 58, head, body, theme: 'striped', headStyles: { fillColor: [212, 175, 55], textColor: 20 }, styles: { fontSize: 8 } });
    doc.save((titles[type] || 'Report').replace(/\s/g, '_') + '.pdf');
  }

  function exportExcel() {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(bookings.map(b => ({
      Receipt: b.receiptNo, Customer: b.customer, Phone: b.phone, Email: b.email, Program: b.program, Type: b.type, Service: b.serviceType || 'Live Band',
      Location: b.location, Venue: b.venue, Dates: b.dates.join('; '), Days: b.dates.length, Total: b.total, Advance: b.advance, Balance: b.balance, Status: b.status
    }))), 'Bookings');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expenses), 'Expenses');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(equipment.map(e => ({ Name: e.name, Qty: e.qty, Status: e.status }))), 'Equipment');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const year = new Date().getFullYear();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(months.map((m, i) => ({ Month: m, Revenue: manualFinance.months[year + '-' + String(i + 1).padStart(2, '0')]?.revenue ?? '' }))), 'Revenue');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(bookings.map(b => ({ Customer: b.customer, Balance: b.balance, Phone: b.phone, Location: b.location }))), 'Balances');
    XLSX.writeFile(wb, 'POG_Live_Band_Export.xlsx');
    toast('Excel exported.', 'success');
  }

  /* ============================================================
     SETTINGS
     ============================================================ */
  function loadSettingsForm() {
    $('#set-company').value = settings.company;
    $('#set-logo').value = settings.logo;
    $('#set-phone').value = settings.phone;
    $('#set-email').value = settings.email;
    $('#set-footer').value = settings.footer;
    $('#set-wa').checked = settings.waNotify;
    $('#set-timeout').checked = settings.timeout;
  }
  $('#save-settings-btn').addEventListener('click', () => {
    settings = {
      company: $('#set-company').value.trim() || 'POG Live Band',
      logo: $('#set-logo').value.trim() || 'POG',
      phone: $('#set-phone').value.trim(),
      email: $('#set-email').value.trim(),
      footer: $('#set-footer').value.trim(),
      waNotify: $('#set-wa').checked,
      timeout: $('#set-timeout').checked
    };
    DB.set(STORE.settings, settings);
    $$('.sidebar-logo .logo-mark').forEach(el => el.textContent = settings.logo);
    renderDashboard();
    toast('Settings saved.', 'success');
  });
  $('#change-pass-btn').addEventListener('click', async () => {
    const newPass = prompt('Enter new master password (min 4 chars):');
    if (!newPass) return;
    if (newPass.length < 4) { toast('Password too short.', 'error'); return; }
    const salt = uid();
    const hash = await hashPassword(newPass, salt);
    DB.set(STORE.auth, { hash, salt });
    toast('Master password changed.', 'success');
  });

  $('#backup-btn').addEventListener('click', () => {
    const data = { bookings, expenses, equipment, settings, manualFinance, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'POG_Backup.json'; a.click();
    toast('Backup downloaded.', 'success');
  });
  $('#restore-btn').addEventListener('click', () => $('#restore-file').click());
  $('#restore-file').addEventListener('change', (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const d = JSON.parse(ev.target.result);
        confirmDialog('Restore backup? Current data will be replaced.', (ok) => {
          if (!ok) return;
          if (d.bookings) { bookings = d.bookings; DB.set(STORE.bookings, bookings); }
          if (d.expenses) { expenses = d.expenses; DB.set(STORE.expenses, expenses); }
          if (d.equipment) { equipment = d.equipment; DB.set(STORE.equipment, equipment); }
          if (d.settings) { settings = d.settings; DB.set(STORE.settings, settings); }
          if (d.manualFinance && typeof d.manualFinance.totals === 'object' && typeof d.manualFinance.months === 'object') {
            manualFinance = d.manualFinance; saveManualFinance();
          }
          bootApp(); toast('Backup restored.', 'success');
        });
      } catch { toast('Invalid backup file.', 'error'); }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  /* ============================================================
     HELPERS
     ============================================================ */
  function num(v) { const n = parseFloat(v); return isNaN(n) ? 0 : n; }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
  function esc(s) { const d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }

  /* ============================================================
     INIT
     ============================================================ */
  function init() {
    // Apply theme before auth
    applyTheme();
    // Set logo text
    $$('.sidebar-logo .logo-mark, .auth-logo .logo-mark').forEach(el => el.textContent = settings.logo);
    initAuth();
    const session = DB.get(STORE.session, null);
    if (session) {
      $('#auth-screen').classList.add('hidden');
      $('#app').classList.remove('hidden');
      bootApp();
    } else {
      $('#auth-screen').classList.remove('hidden');
    }
    // Hide loader
    setTimeout(() => { $('#loader').style.opacity = '0'; setTimeout(() => $('#loader').classList.add('hidden'), 400); }, 700);
    loadSettingsForm();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
