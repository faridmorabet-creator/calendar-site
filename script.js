(() => {
  const state = { user: null, events: {} };
  const START_RANGE = 3; // years to display from startYear
  const USERS_KEY = 'calendar_users_v1';
  const USER_KEY = 'calendar_current_user_v1';
  const EVENTS_PREFIX = 'calendar_events_v1_';

  const authOverlay = document.getElementById('authOverlay');
  const authForm = document.getElementById('authForm');
  const emailInput = document.getElementById('emailInput');
  const passwordInput = document.getElementById('passwordInput');
  const authError = document.getElementById('authError');

  const app = document.getElementById('app');
  const yearsContainer = document.getElementById('yearsContainer');
  const startYearInput = document.getElementById('startYear');
  const prevYearRange = document.getElementById('prevYearRange');
  const nextYearRange = document.getElementById('nextYearRange');
  const logoutBtn = document.getElementById('logoutBtn');

  const modal = document.getElementById('eventModal');
  const modalDate = document.getElementById('modalDate');
  const eventForm = document.getElementById('eventForm');
  const eventTitle = document.getElementById('eventTitle');
  const eventTime = document.getElementById('eventTime');
  const eventColor = document.getElementById('eventColor');
  const existingEvents = document.getElementById('existingEvents');
  const closeModalBtn = document.getElementById('closeModal');

  let modalContext = { year: null, month: null, day: null };

  // Storage helpers
  const hashPassword = (value) => btoa(value);
  const normalizeEmail = (value) => value.trim().toLowerCase();
  const getUsers = () => JSON.parse(localStorage.getItem(USERS_KEY) || '{}');
  const saveUsers = (users) => localStorage.setItem(USERS_KEY, JSON.stringify(users));
  const eventsKeyForUser = (user) => `${EVENTS_PREFIX}${user}`;
  const loadEvents = (user) => JSON.parse(localStorage.getItem(eventsKeyForUser(user)) || '{}');
  const saveEvents = (user, events) => localStorage.setItem(eventsKeyForUser(user), JSON.stringify(events));

  // Tooltip element
  const tooltip = document.createElement('div');
  tooltip.className = 'tooltip hidden';
  document.body.appendChild(tooltip);

  function positionTooltip(e) {
    const padding = 12;
    const { clientX, clientY } = e;
    tooltip.style.left = `${Math.min(clientX + padding, window.innerWidth - tooltip.offsetWidth - padding)}px`;
    tooltip.style.top = `${Math.min(clientY + padding, window.innerHeight - tooltip.offsetHeight - padding)}px`;
  }

  function showTooltip(html, e) {
    if (!html) return;
    tooltip.innerHTML = html;
    tooltip.classList.remove('hidden');
    positionTooltip(e);
  }

  function hideTooltip() {
    tooltip.classList.add('hidden');
  }

  function setAuthError(message = '') {
    authError.textContent = message;
  }

  // Auth flow (local only)
  function completeLogin(email) {
    state.user = email;
    state.events = loadEvents(email);
    localStorage.setItem(USER_KEY, email);
    authOverlay.style.display = 'none';
    app.hidden = false;
    initYears();
  }

  function handleAuth(event) {
    event.preventDefault();
    setAuthError('');
    const email = normalizeEmail(emailInput.value || '');
    const password = passwordInput.value;
    if (!email || !password) {
      setAuthError('Email and password are required.');
      return;
    }

    const users = getUsers();
    const hash = hashPassword(password);
    const existingUser = users[email];

    if (existingUser) {
      if (existingUser.password !== hash) {
        setAuthError('Incorrect password for this email.');
        return;
      }
      completeLogin(email);
      return;
    }

    users[email] = { password: hash };
    saveUsers(users);
    completeLogin(email);
  }

  function logout() {
    state.user = null;
    state.events = {};
    localStorage.removeItem(USER_KEY);
    setAuthError('');
    authOverlay.style.display = 'grid';
    app.hidden = true;
  }

  // Calendar rendering
  function initYears() {
    const currentYear = new Date().getFullYear();
    startYearInput.value = startYearInput.value || currentYear;
    renderYears();
  }

  function renderYears() {
    const baseYear = parseInt(startYearInput.value, 10) || new Date().getFullYear();
    yearsContainer.innerHTML = '';
    for (let i = 0; i < START_RANGE; i += 1) {
      const year = baseYear + i;
      yearsContainer.appendChild(renderYearBlock(year));
    }
  }

  function renderYearBlock(year) {
    const wrapper = document.createElement('div');
    wrapper.className = 'year-block';
    const title = document.createElement('h2');
    title.textContent = year;
    wrapper.appendChild(title);

    const months = document.createElement('div');
    months.className = 'months';
    for (let m = 0; m < 12; m += 1) {
      months.appendChild(renderMonth(year, m));
    }

    wrapper.appendChild(months);
    return wrapper;
  }

  const monthNames = [
    'January','February','March','April','May','June',
    'July','August','September','October','November','December'
  ];
  const weekdayNames = ['S','M','T','W','T','F','S'];

  function renderMonth(year, month) {
    const monthEl = document.createElement('div');
    monthEl.className = 'month';

    const header = document.createElement('div');
    header.className = 'month-header';
    header.textContent = monthNames[month];
    monthEl.appendChild(header);

    const weekdays = document.createElement('div');
    weekdays.className = 'weekdays';
    weekdayNames.forEach((name) => {
      const span = document.createElement('span');
      span.textContent = name;
      weekdays.appendChild(span);
    });
    monthEl.appendChild(weekdays);

    const daysGrid = document.createElement('div');
    daysGrid.className = 'days';

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let i = 0; i < firstDay; i += 1) {
      const empty = document.createElement('div');
      empty.className = 'day empty';
      daysGrid.appendChild(empty);
    }

    for (let d = 1; d <= daysInMonth; d += 1) {
      daysGrid.appendChild(renderDay(year, month, d));
    }

    monthEl.appendChild(daysGrid);
    return monthEl;
  }

  function getEventsForDay(year, month, day) {
    return state.events?.[year]?.[month]?.[day] || [];
  }

  function renderDay(year, month, day) {
    const dayEl = document.createElement('button');
    dayEl.type = 'button';
    dayEl.className = 'day';
    dayEl.textContent = day;
    dayEl.addEventListener('click', () => openModal(year, month, day));

    const events = getEventsForDay(year, month, day);
    if (events.length) {
      const hoverHtml = buildTooltipHtml(year, month, day, events);
      dayEl.addEventListener('mouseenter', (e) => showTooltip(hoverHtml, e));
      dayEl.addEventListener('mousemove', positionTooltip);
      dayEl.addEventListener('mouseleave', hideTooltip);
    }

    if (events.length) {
      const dots = document.createElement('div');
      dots.className = 'event-dots';
      events.slice(0, 2).forEach((evt) => {
        const dot = document.createElement('span');
        dot.className = 'event-dot';
        dot.style.background = evt.color || '#2f80ed';
        dot.title = [evt.time, evt.title].filter(Boolean).join(' - ');
        dots.appendChild(dot);
      });
      if (events.length > 2) {
        const more = document.createElement('span');
        more.className = 'event-more';
        more.textContent = `+${events.length - 2}`;
        dots.appendChild(more);
      }
      dayEl.appendChild(dots);
    }

    return dayEl;
  }

  // Modal
  function openModal(year, month, day) {
    modalContext = { year, month, day };
    modalDate.textContent = `${monthNames[month]} ${day}, ${year}`;
    eventForm.reset();
    eventColor.value = '#ff4757';
    renderExistingEvents(year, month, day);
    modal.classList.remove('hidden');
  }

  function closeModal() {
    modal.classList.add('hidden');
    hideTooltip();
  }

  function renderExistingEvents(year, month, day) {
    const events = getEventsForDay(year, month, day);
    existingEvents.innerHTML = '';
    if (!events.length) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = 'No events yet for this day.';
      existingEvents.appendChild(p);
      return;
    }

    events.forEach((evt, idx) => {
      const card = document.createElement('div');
      card.className = 'event-card';

      const meta = document.createElement('div');
      meta.className = 'event-meta';

      const chip = document.createElement('span');
      chip.className = 'color-chip';
      chip.style.background = evt.color || '#2f80ed';

      const text = document.createElement('div');
      const title = document.createElement('div');
      title.textContent = evt.title;
      const time = document.createElement('div');
      time.className = 'muted small';
      time.textContent = evt.time || 'Any time';

      text.appendChild(title);
      text.appendChild(time);
      meta.appendChild(chip);
      meta.appendChild(text);

      const remove = document.createElement('button');
      remove.className = 'ghost';
      remove.type = 'button';
      remove.textContent = 'Delete';
      remove.addEventListener('click', () => deleteEvent(year, month, day, idx));

      card.appendChild(meta);
      card.appendChild(remove);
      existingEvents.appendChild(card);
    });
  }

  function deleteEvent(year, month, day, index) {
    const events = getEventsForDay(year, month, day);
    events.splice(index, 1);
    persistEvents(year, month, day, events);
    renderYears();
    renderExistingEvents(year, month, day);
  }

  function persistEvents(year, month, day, events) {
    if (!state.events[year]) state.events[year] = {};
    if (!state.events[year][month]) state.events[year][month] = {};
    state.events[year][month][day] = events;
    saveEvents(state.user, state.events);
  }

  // Event handlers
  authForm.addEventListener('submit', handleAuth);
  logoutBtn.addEventListener('click', logout);

  prevYearRange.addEventListener('click', () => {
    startYearInput.value = (parseInt(startYearInput.value, 10) || new Date().getFullYear()) - START_RANGE;
    renderYears();
  });

  nextYearRange.addEventListener('click', () => {
    startYearInput.value = (parseInt(startYearInput.value, 10) || new Date().new Date().getFullYear()) + START_RANGE;
    renderYears();
  });

  startYearInput.addEventListener('change', renderYears);

  eventForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const { year, month, day } = modalContext;
    const title = eventTitle.value.trim();
    const time = eventTime.value;
    const color = eventColor.value || '#2f80ed';
    if (!title) return;

    const events = getEventsForDay(year, month, day).slice();
    events.push({ title, time, color });
    persistEvents(year, month, day, events);
    renderYears();
    closeModal();
  });

  closeModalBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  function buildTooltipHtml(year, month, day, events) {
    if (!events.length) return '';
    const title = `<div class="tooltip-title">${monthNames[month]} ${day}, ${year}</div>`;
    const list = events.map((evt) => {
      const time = evt.time || 'Any time';
      return `<div class="tooltip-item"><span class="tooltip-dot" style="background:${evt.color || '#2f80ed'}"></span><span class="tooltip-text">${evt.title}</span><span class="tooltip-time">${time}</span></div>`;
    }).join('');
    return title + list;
  }

  // 🔁 BULK IMPORT HELPER
  // Call window.bulkImportEvents([...]) from the browser console
  // Each item: { date: 'YYYY-MM-DD', time: 'HH:MM', title: '...', color: '#hex' }
  window.bulkImportEvents = function (importList) {
    if (!state.user) {
      alert('Log in first before importing events.');
      return;
    }

    importList.forEach((item) => {
      if (!item.date || !item.title) return;

      const [yearStr, monthStr, dayStr] = item.date.split('-');
      const year = parseInt(yearStr, 10);
      const month = parseInt(monthStr, 10) - 1; // 0–11
      const day = parseInt(dayStr, 10);

      if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return;

      if (!state.events[year]) state.events[year] = {};
      if (!state.events[year][month]) state.events[year][month] = {};
      if (!state.events[year][month][day]) state.events[year][month][day] = [];

      state.events[year][month][day].push({
        title: item.title,
        time: item.time || '',
        color: item.color || '#2f80ed',
      });
    });

    saveEvents(state.user, state.events);
    renderYears();
    alert('Imported ' + importList.length + ' events!');
  };

  // Auto-login last user
  const lastUser = localStorage.getItem(USER_KEY);
  if (lastUser) {
    const users = getUsers();
    if (users[lastUser]) {
      completeLogin(lastUser);
    }
  }
})();
