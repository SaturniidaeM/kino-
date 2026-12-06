// Кинотеатр «Орион»: выбор сеанса и мест, расчёт суммы, учебная бронь.
// Состояние хранится в одном объекте; схема, список и карточка заказа
// перерисовываются из него.

const money = new Intl.NumberFormat('ru-RU');

const state = {
  sessionId: SESSIONS[0].id,
  categoryId: 'all',
  selected: new Set(),
  bookings: [],
  storageMessage: '',
  successMessage: '',
  notice: '',
  formErrors: { seats: '', name: '' },
  submitting: false,
};

const refs = {
  live: document.getElementById('live'),
  sessionList: document.getElementById('session-list'),
  categoryFilter: document.getElementById('category-filter'),
  resetFilters: document.getElementById('reset-filters'),
  freeCount: document.getElementById('free-count'),
  filterNotice: document.getElementById('filter-notice'),
  hall: document.getElementById('hall'),
  hallNote: document.getElementById('hall-note'),
  seatList: document.getElementById('seat-list'),
  orderSession: document.getElementById('order-session'),
  orderEmpty: document.getElementById('order-empty'),
  orderSeats: document.getElementById('order-seats'),
  orderSummary: document.getElementById('order-summary'),
  orderForm: document.getElementById('order-form'),
  nameInput: document.getElementById('viewer-name'),
  nameError: document.getElementById('name-error'),
  seatsError: document.getElementById('seats-error'),
  confirmBtn: document.getElementById('confirm-btn'),
  orderStatus: document.getElementById('order-status'),
  bookingsList: document.getElementById('bookings-list'),
  bookingsEmpty: document.getElementById('bookings-empty'),
  bookingsCount: document.getElementById('bookings-count'),
  bookingsTitle: document.getElementById('bookings-title'),
  resetBookings: document.getElementById('reset-bookings'),
  storageMessage: document.getElementById('storage-message'),
};

/* ------------------------------------------------------------
   Утилиты
   ------------------------------------------------------------ */

function formatMoney(value) {
  return `${money.format(value)} ₽`;
}

function pluralTickets(count) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return 'билет';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'билета';
  return 'билетов';
}

function announce(message) {
  if (!refs.live || !message) return;
  refs.live.textContent = '';
  window.setTimeout(() => {
    refs.live.textContent = message;
  }, 40);
}

function setNotice(message) {
  state.notice = message;
  refs.filterNotice.textContent = message;
  refs.filterNotice.hidden = message === '';
}

function makeBookingId() {
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    return window.crypto.randomUUID();
  }
  return `booking-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function sessionSeats(sessionId) {
  const session = sessionById.get(sessionId);
  return session ? session.occupied : [];
}

function isInitiallyOccupied(sessionId, seatId) {
  return sessionSeats(sessionId).includes(seatId);
}

function isSeatBooked(sessionId, seatId) {
  return state.bookings.some(
    (booking) => booking.sessionId === sessionId && booking.seats.includes(seatId),
  );
}

function isSeatOccupied(sessionId, seatId) {
  return isInitiallyOccupied(sessionId, seatId) || isSeatBooked(sessionId, seatId);
}

function visibleRows() {
  return state.categoryId === 'all'
    ? ROWS
    : ROWS.filter((row) => row.categoryId === state.categoryId);
}

function visibleSeats() {
  return seatsOfCategory(state.categoryId);
}

function selectedSeats() {
  return [...state.selected]
    .map((seatId) => seatById.get(seatId))
    .filter(Boolean)
    .sort((a, b) => a.row - b.row || a.number - b.number);
}

function orderTotal() {
  return selectedSeats().reduce((sum, seat) => sum + seat.price, 0);
}

function freeSeatCount(sessionId, categoryId) {
  const seats = categoryId === 'all' ? SEATS : seatsOfCategory(categoryId);
  return seats.filter((seat) => !isSeatOccupied(sessionId, seat.id)).length;
}

function seatLabel(seat) {
  return `Ряд ${seat.row}, место ${seat.number}`;
}

function seatStateText(seat) {
  if (isSeatOccupied(state.sessionId, seat.id)) return 'занято';
  return state.selected.has(seat.id) ? 'выбрано' : 'свободно';
}

function nextBookingNumber() {
  const numbers = state.bookings
    .map((booking) => booking.number)
    .filter((number) => Number.isInteger(number) && number > 0);
  return numbers.length ? Math.max(...numbers) + 1 : 1;
}

/* ------------------------------------------------------------
   Отрисовка сеансов и фильтра
   ------------------------------------------------------------ */

function createFilmCard(session) {
  const free = freeSeatCount(session.id, state.categoryId);
  const visible = (state.categoryId === 'all' ? SEATS : seatsOfCategory(state.categoryId)).length;
  const selected = session.id === state.sessionId;

  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'film-card';
  card.dataset.sessionId = session.id;
  card.setAttribute('aria-pressed', String(selected));
  card.setAttribute(
    'aria-label',
    `Сеанс ${session.time}, «${session.film}», ${session.year}, режиссёр ${session.director}. Свободно ${free} из ${visible} мест.`,
  );

  const poster = document.createElement('span');
  poster.className = `film-card__poster film-card__poster--${session.poster}`;
  poster.setAttribute('aria-hidden', 'true');

  const posterTitle = document.createElement('span');
  posterTitle.className = 'film-card__poster-title';
  posterTitle.textContent = session.film;

  const posterYear = document.createElement('span');
  posterYear.className = 'film-card__poster-year';
  posterYear.textContent = String(session.year);

  poster.append(posterTitle, posterYear);

  const body = document.createElement('span');
  body.className = 'film-card__body';

  const meta = document.createElement('span');
  meta.className = 'film-card__meta';
  meta.textContent = `${session.time} · ${session.hall}`;

  const title = document.createElement('span');
  title.className = 'film-card__title';
  title.textContent = `«${session.film}»`;

  const facts = document.createElement('span');
  facts.className = 'film-card__facts';
  facts.textContent = `${session.country} · ${session.year} · ${session.duration} мин · реж. ${session.director}`;

  const description = document.createElement('span');
  description.className = 'film-card__desc';
  description.textContent = session.description;

  const footer = document.createElement('span');
  footer.className = 'film-card__footer';

  const freeLabel = document.createElement('span');
  freeLabel.className = 'film-card__free';
  freeLabel.textContent = free > 0 ? `Свободно ${free} из ${visible}` : 'Свободных мест нет';

  const mark = document.createElement('span');
  mark.className = 'film-card__mark';
  mark.textContent = selected ? 'Выбран' : 'Выбрать';
  mark.setAttribute('aria-hidden', 'true');

  footer.append(freeLabel, mark);
  body.append(meta, title, facts, description, footer);
  card.append(poster, body);

  return card;
}

function renderSessions() {
  const fragment = document.createDocumentFragment();
  SESSIONS.forEach((session) => fragment.append(createFilmCard(session)));
  refs.sessionList.replaceChildren(fragment);
}

function renderFilters() {
  refs.categoryFilter.value = state.categoryId;

  const seats = visibleSeats();
  const free = seats.filter((seat) => !isSeatOccupied(state.sessionId, seat.id)).length;
  const category = state.categoryId === 'all' ? null : categoryById.get(state.categoryId);

  refs.freeCount.textContent = category
    ? `Свободно ${free} из ${seats.length} · ${category.label}`
    : `Свободно ${free} из ${seats.length} мест`;
}

/* ------------------------------------------------------------
   Схема зала
   ------------------------------------------------------------ */

function createSeatButton(seat) {
  const occupied = isSeatOccupied(state.sessionId, seat.id);
  const selected = state.selected.has(seat.id);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = `seat ${occupied ? 'seat--occupied' : selected ? 'seat--selected' : 'seat--free'}`;
  button.dataset.seatId = seat.id;
  button.textContent = String(seat.number);

  if (occupied) {
    button.disabled = true;
    button.setAttribute('aria-label', `${seatLabel(seat)}, ${seat.categoryLabel} — занято`);
  } else {
    button.setAttribute('aria-pressed', String(selected));
    button.setAttribute(
      'aria-label',
      `${seatLabel(seat)}, ${seat.categoryLabel}, ${formatMoney(seat.price)} — ${selected ? 'выбрано' : 'свободно'}`,
    );
  }

  const mark = document.createElement('span');
  mark.className = 'seat__mark';
  mark.setAttribute('aria-hidden', 'true');
  mark.textContent = occupied ? '×' : selected ? '✓' : '';
  button.append(mark);

  return button;
}

function renderHall() {
  const fragment = document.createDocumentFragment();
  const rows = visibleRows();

  rows.forEach((row) => {
    const category = categoryById.get(row.categoryId);
    const rowEl = document.createElement('div');
    rowEl.className = 'hall-row';
    rowEl.setAttribute('role', 'group');
    rowEl.setAttribute('aria-label', `Ряд ${row.row}, ${category.label}`);

    const meta = document.createElement('div');
    meta.className = 'hall-row__meta';

    const rowName = document.createElement('span');
    rowName.className = 'hall-row__name';
    rowName.textContent = `Ряд ${row.row}`;

    const rowCategory = document.createElement('span');
    rowCategory.className = 'hall-row__category';
    rowCategory.textContent = `${category.label} · ${formatMoney(category.price)}`;

    meta.append(rowName, rowCategory);

    const seatsEl = document.createElement('div');
    seatsEl.className = 'hall-row__seats';

    SEATS.filter((seat) => seat.row === row.row).forEach((seat) => {
      seatsEl.append(createSeatButton(seat));
    });

    rowEl.append(meta, seatsEl);
    fragment.append(rowEl);
  });

  if (rows.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'hall__empty';
    empty.textContent = 'В выбранной категории нет мест.';
    fragment.append(empty);
  }

  refs.hall.replaceChildren(fragment);

  const category = state.categoryId === 'all' ? null : categoryById.get(state.categoryId);
  refs.hallNote.textContent = category
    ? `Показаны места категории «${category.label}» — ${visibleSeats().length} из ${SEATS.length}.`
    : `Показаны все ${SEATS.length} мест зала.`;
}

/* ------------------------------------------------------------
   Список мест
   ------------------------------------------------------------ */

function createSeatChip(seat) {
  const occupied = isSeatOccupied(state.sessionId, seat.id);
  const selected = state.selected.has(seat.id);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = `seat-chip ${occupied ? 'seat-chip--occupied' : selected ? 'seat-chip--selected' : ''}`.trim();
  button.dataset.seatId = seat.id;

  if (occupied) {
    button.disabled = true;
    button.setAttribute('aria-label', `${seatLabel(seat)}, ${seat.categoryLabel} — занято`);
  } else {
    button.setAttribute('aria-pressed', String(selected));
    button.setAttribute(
      'aria-label',
      `${seatLabel(seat)}, ${seat.categoryLabel}, ${formatMoney(seat.price)} — ${selected ? 'выбрано' : 'свободно'}`,
    );
  }

  const name = document.createElement('span');
  name.className = 'seat-chip__name';
  name.textContent = `Ряд ${seat.row} · место ${seat.number}`;

  const meta = document.createElement('span');
  meta.className = 'seat-chip__meta';
  meta.textContent = `${seat.categoryLabel} · ${formatMoney(seat.price)}`;

  const status = document.createElement('span');
  status.className = 'seat-chip__status';
  status.textContent = occupied ? 'занято' : selected ? 'выбрано' : 'свободно';

  button.append(name, meta, status);
  return button;
}

function renderSeatList() {
  const fragment = document.createDocumentFragment();
  const rows = visibleRows();

  rows.forEach((row) => {
    const category = categoryById.get(row.categoryId);
    const group = document.createElement('section');
    group.className = 'seat-row';
    group.setAttribute('aria-label', `Ряд ${row.row}, ${category.label}`);

    const title = document.createElement('h3');
    title.className = 'seat-row__title';
    title.textContent = `Ряд ${row.row} · ${category.label} · ${formatMoney(category.price)}`;

    const grid = document.createElement('div');
    grid.className = 'seat-row__grid';

    SEATS.filter((seat) => seat.row === row.row).forEach((seat) => {
      grid.append(createSeatChip(seat));
    });

    group.append(title, grid);
    fragment.append(group);
  });

  if (rows.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'seat-list__empty';
    empty.textContent = 'В выбранной категории нет мест.';
    fragment.append(empty);
  }

  refs.seatList.replaceChildren(fragment);
}

/* ------------------------------------------------------------
   Заказ
   ------------------------------------------------------------ */

function renderOrder() {
  const session = sessionById.get(state.sessionId);
  const selected = selectedSeats();
  const total = orderTotal();

  refs.orderSession.textContent = `${session.time} · «${session.film}» (${session.year}) · ${session.hall}`;

  refs.orderEmpty.hidden = selected.length > 0;

  const seatFragment = document.createDocumentFragment();
  selected.forEach((seat) => {
    const chip = document.createElement('span');
    chip.className = 'order-seat';

    const name = document.createElement('span');
    name.className = 'order-seat__name';
    name.textContent = seatLabel(seat);

    const price = document.createElement('span');
    price.className = 'order-seat__price';
    price.textContent = formatMoney(seat.price);

    chip.append(name, price);
    seatFragment.append(chip);
  });
  refs.orderSeats.replaceChildren(seatFragment);

  const summaryFragment = document.createDocumentFragment();
  const byCategory = new Map();

  selected.forEach((seat) => {
    if (!byCategory.has(seat.categoryId)) {
      byCategory.set(seat.categoryId, { label: seat.categoryLabel, price: seat.price, count: 0 });
    }
    byCategory.get(seat.categoryId).count += 1;
  });

  byCategory.forEach((group) => {
    const row = document.createElement('div');
    row.className = 'order-summary__row';

    const term = document.createElement('dt');
    term.textContent = `${group.label} · ${group.count} × ${formatMoney(group.price)}`;

    const amount = document.createElement('dd');
    amount.textContent = formatMoney(group.count * group.price);

    row.append(term, amount);
    summaryFragment.append(row);
  });

  if (selected.length > 0) {
    const totalRow = document.createElement('div');
    totalRow.className = 'order-summary__row order-summary__row--total';

    const term = document.createElement('dt');
    term.textContent = 'Итого';

    const amount = document.createElement('dd');
    amount.textContent = formatMoney(total);

    totalRow.append(term, amount);
    summaryFragment.append(totalRow);
  }

  refs.orderSummary.replaceChildren(summaryFragment);

  const hasError = Boolean(state.formErrors.seats || state.formErrors.name);
  refs.seatsError.textContent = state.formErrors.seats;
  refs.seatsError.hidden = !state.formErrors.seats;
  refs.nameError.textContent = state.formErrors.name;
  refs.nameError.hidden = !state.formErrors.name;

  refs.confirmBtn.disabled = state.submitting;
  refs.confirmBtn.textContent = state.submitting ? 'Оформляем…' : 'Подтвердить билет';
  refs.orderForm.setAttribute('aria-busy', String(state.submitting));

  refs.orderStatus.textContent = state.successMessage;
  refs.orderStatus.hidden = state.successMessage === '';

  if (hasError) {
    refs.orderForm.classList.add('order-form--error');
  } else {
    refs.orderForm.classList.remove('order-form--error');
  }
}

/* ------------------------------------------------------------
   Мои билеты
   ------------------------------------------------------------ */

function formatCreatedAt(value) {
  const date = new Date(value);
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function createBookingCard(booking) {
  const session = sessionById.get(booking.sessionId);
  const seats = booking.seats
    .map((seatId) => seatById.get(seatId))
    .filter(Boolean)
    .sort((a, b) => a.row - b.row || a.number - b.number);

  const card = document.createElement('article');
  card.className = 'booking-card';

  const titleId = `booking-${booking.id}`;
  card.setAttribute('aria-labelledby', titleId);

  const head = document.createElement('div');
  head.className = 'booking-card__head';

  const title = document.createElement('h3');
  title.className = 'booking-card__title';
  title.id = titleId;
  title.textContent = `Билет № ${booking.number}`;

  const time = document.createElement('span');
  time.className = 'booking-card__time';
  time.textContent = session ? `${session.time}` : '';

  head.append(title, time);

  const film = document.createElement('p');
  film.className = 'booking-card__film';
  film.textContent = session ? `«${session.film}» (${session.year}) · ${session.hall}` : 'Сеанс не найден';

  const seatsLine = document.createElement('p');
  seatsLine.className = 'booking-card__seats';
  seatsLine.textContent = seats.map((seat) => seatLabel(seat)).join(', ');

  const totalLine = document.createElement('p');
  totalLine.className = 'booking-card__total';
  totalLine.textContent = `Итого: ${formatMoney(booking.total)}`;

  const details = document.createElement('p');
  details.className = 'booking-card__details';
  details.textContent = `Зритель: ${booking.name} · оформлен ${formatCreatedAt(booking.createdAt)}`;

  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'btn btn--ghost btn--small booking-card__cancel';
  cancel.dataset.bookingId = booking.id;
  cancel.textContent = 'Отменить';
  cancel.setAttribute('aria-label', `Отменить билет № ${booking.number}`);

  card.append(head, film, seatsLine, totalLine, details, cancel);
  return card;
}

function renderBookings() {
  const fragment = document.createDocumentFragment();
  state.bookings
    .slice()
    .sort((a, b) => b.number - a.number)
    .forEach((booking) => fragment.append(createBookingCard(booking)));

  refs.bookingsList.replaceChildren(fragment);
  refs.bookingsEmpty.hidden = state.bookings.length > 0;
  refs.resetBookings.disabled = state.bookings.length === 0 && state.storageMessage === '';

  const count = state.bookings.length;
  refs.bookingsCount.textContent = count === 0
    ? 'Пока ни одного билета'
    : `${count} ${pluralTickets(count)} · ${formatMoney(
      state.bookings.reduce((sum, booking) => sum + booking.total, 0),
    )}`;

  refs.storageMessage.textContent = state.storageMessage;
  refs.storageMessage.hidden = state.storageMessage === '';
}

/* ------------------------------------------------------------
   Общая отрисовка и фокус
   ------------------------------------------------------------ */

function restoreFocus(target) {
  if (!target) return;

  if (target.type === 'filter') {
    refs.categoryFilter.focus();
    return;
  }

  if (target.type === 'session') {
    const button = refs.sessionList.querySelector(`[data-session-id="${target.sessionId}"]`);
    if (button) {
      button.focus({ preventScroll: true });
    } else {
      refs.categoryFilter.focus();
    }
    return;
  }

  if (target.type === 'hall' || target.type === 'list') {
    const container = target.type === 'hall' ? refs.hall : refs.seatList;
    const seat = container.querySelector(`[data-seat-id="${target.seatId}"]`);
    if (seat) {
      seat.focus({ preventScroll: true });
    } else {
      refs.categoryFilter.focus();
    }
    return;
  }

  if (target.type === 'bookings') {
    refs.bookingsTitle.focus();
  }
}

function renderAll(options) {
  const settings = options || {};
  renderSessions();
  renderFilters();
  renderHall();
  renderSeatList();
  renderOrder();
  renderBookings();
  restoreFocus(settings.focus);
}

/* ------------------------------------------------------------
   Сценарии
   ------------------------------------------------------------ */

function selectSession(sessionId) {
  if (sessionId === state.sessionId || !sessionById.has(sessionId)) return;

  const hadSelection = state.selected.size > 0;
  state.sessionId = sessionId;
  state.selected.clear();
  state.formErrors = { seats: '', name: '' };
  state.successMessage = '';

  const session = sessionById.get(sessionId);
  renderAll({ focus: { type: 'session', sessionId } });
  setNotice(hadSelection ? 'Сеанс изменён — выбор мест сброшен.' : '');
  announce(`Сеанс ${session.time}, «${session.film}».${hadSelection ? ' Выбор мест сброшен.' : ''}`);
}

function selectCategory(categoryId) {
  state.categoryId = categoryId;

  let removed = 0;
  [...state.selected].forEach((seatId) => {
    const seat = seatById.get(seatId);
    if (categoryId !== 'all' && seat.categoryId !== categoryId) {
      state.selected.delete(seatId);
      removed += 1;
    }
  });

  state.formErrors.seats = '';
  state.successMessage = '';
  renderAll({ focus: { type: 'filter' } });
  setNotice(removed > 0 ? 'Фильтр скрыл выбранные места — выбор снят.' : '');

  if (removed > 0) {
    announce('Фильтр скрыл выбранные места — выбор снят.');
  }
}

function resetFilters() {
  const hadSelection = state.selected.size > 0;
  state.categoryId = 'all';
  state.sessionId = SESSIONS[0].id;
  state.selected.clear();
  state.formErrors = { seats: '', name: '' };
  state.successMessage = '';
  renderAll({ focus: { type: 'filter' } });
  setNotice('Фильтры сброшены.');
  announce(hadSelection ? 'Фильтры сброшены, выбор мест снят.' : 'Фильтры сброшены.');
}

function toggleSeat(seatId, source) {
  const seat = seatById.get(seatId);
  if (!seat || isSeatOccupied(state.sessionId, seatId)) return;

  if (state.selected.has(seatId)) {
    state.selected.delete(seatId);
  } else {
    state.selected.add(seatId);
  }

  state.formErrors.seats = '';
  state.successMessage = '';
  setNotice('');
  renderAll({ focus: { type: source, seatId } });

  const selectedNow = state.selected.has(seatId);
  announce(`${seatLabel(seat)}: ${selectedNow ? 'выбрано' : 'снято'}. Итого ${formatMoney(orderTotal())}.`);
}

function handleSubmit(event) {
  event.preventDefault();
  if (state.submitting) return;

  const name = refs.nameInput.value.trim();
  const errors = { seats: '', name: '' };

  if (state.selected.size === 0) {
    errors.seats = 'Выберите хотя бы одно место на схеме или в списке.';
  }

  if (name.length < 2) {
    errors.name = 'Введите имя зрителя — минимум 2 символа.';
  }

  const stale = [...state.selected].filter((seatId) => isSeatOccupied(state.sessionId, seatId));
  if (stale.length > 0) {
    stale.forEach((seatId) => state.selected.delete(seatId));
    errors.seats = 'Часть выбранных мест уже занята. Выбор обновлён — проверьте места.';
  }

  state.formErrors = errors;

  if (errors.seats || errors.name) {
    state.successMessage = '';
    renderAll();
    if (errors.name) {
      refs.nameInput.focus();
    } else {
      announce(errors.seats);
    }
    return;
  }

  state.submitting = true;
  state.successMessage = '';
  renderOrder();

  const seats = selectedSeats();
  const booking = {
    id: makeBookingId(),
    number: nextBookingNumber(),
    sessionId: state.sessionId,
    name,
    seats: seats.map((seat) => seat.id),
    total: seats.reduce((sum, seat) => sum + seat.price, 0),
    createdAt: new Date().toISOString(),
  };

  state.bookings.push(booking);
  const saveError = saveBookings(state.bookings);
  state.storageMessage = saveError;
  state.submitting = false;

  state.selected.clear();
  refs.nameInput.value = '';
  state.formErrors = { seats: '', name: '' };
  state.successMessage = `Билет № ${booking.number} оформлен. Места отмечены занятыми.`;
  setNotice('');

  renderAll({ focus: { type: 'bookings' } });
  announce(
    `Билет № ${booking.number} оформлен, ${seats.length} ${pluralTickets(seats.length)}.`
    + (saveError ? ` ${saveError}` : ''),
  );
}

function cancelBooking(bookingId) {
  const booking = state.bookings.find((item) => item.id === bookingId);
  if (!booking) return;

  state.bookings = state.bookings.filter((item) => item.id !== bookingId);
  const saveError = saveBookings(state.bookings);
  state.storageMessage = saveError;
  state.successMessage = `Билет № ${booking.number} отменён — места снова свободны.`;
  setNotice('');

  renderAll({ focus: { type: 'bookings' } });
  announce(state.successMessage + (saveError ? ` ${saveError}` : ''));
}

function resetBookings() {
  if (state.bookings.length === 0 && state.storageMessage === '') return;

  const question = state.bookings.length > 0
    ? 'Удалить все ваши билеты? Места снова станут свободными, а исходно занятые останутся занятыми.'
    : 'Удалить повреждённые сохранённые данные? Страница продолжит работать с чистыми билетами.';

  if (!window.confirm(question)) return;

  const error = clearBookings();
  state.storageMessage = error;
  state.bookings = [];
  state.successMessage = 'Мои билеты сброшены. Исходно занятые места остались занятыми.';
  state.selected.clear();
  state.formErrors = { seats: '', name: '' };
  setNotice('');

  renderAll({ focus: { type: 'bookings' } });
  announce('Мои билеты сброшены.');
}

/* ------------------------------------------------------------
   Запуск
   ------------------------------------------------------------ */

function fillCategoryOptions() {
  const all = document.createElement('option');
  all.value = 'all';
  all.textContent = 'Все категории';
  refs.categoryFilter.append(all);

  CATEGORIES.forEach((category) => {
    const option = document.createElement('option');
    option.value = category.id;
    option.textContent = `${category.label} · ${formatMoney(category.price)}`;
    refs.categoryFilter.append(option);
  });
}

function bindEvents() {
  refs.sessionList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-session-id]');
    if (button) selectSession(button.dataset.sessionId);
  });

  refs.categoryFilter.addEventListener('change', () => {
    selectCategory(refs.categoryFilter.value);
  });

  refs.resetFilters.addEventListener('click', resetFilters);

  refs.hall.addEventListener('click', (event) => {
    const button = event.target.closest('[data-seat-id]');
    if (button && !button.disabled) toggleSeat(button.dataset.seatId, 'hall');
  });

  refs.seatList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-seat-id]');
    if (button && !button.disabled) toggleSeat(button.dataset.seatId, 'list');
  });

  refs.orderForm.addEventListener('submit', handleSubmit);

  refs.nameInput.addEventListener('input', () => {
    if (state.formErrors.name) {
      state.formErrors.name = '';
      renderOrder();
    }
  });

  refs.bookingsList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-booking-id]');
    if (button) cancelBooking(button.dataset.bookingId);
  });

  refs.resetBookings.addEventListener('click', resetBookings);
}

function init() {
  fillCategoryOptions();

  const loaded = readBookings();
  state.bookings = loaded.bookings.map((booking, index) => ({
    ...booking,
    number: booking.number || index + 1,
  }));
  state.storageMessage = loaded.message;

  bindEvents();
  renderAll();

  if (loaded.message) {
    announce(loaded.message);
  }
}

init();
