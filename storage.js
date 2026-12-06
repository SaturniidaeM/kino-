// Сохранение билетов в localStorage с проверкой структуры.
// Один ключ приложения; повреждённые записи не ломают страницу.

const STORAGE_KEY = 'orion-cinema.bookings.v1';

const CORRUPT_MESSAGE = 'Сохранённые билеты повреждены и не показаны. Сбросьте мои билеты, чтобы начать заново.';
const PARTIAL_MESSAGE = 'Часть сохранённых билетов не прошла проверку и скрыта.';

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanName(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, 60);
}

function readRaw() {
  try {
    return { raw: window.localStorage.getItem(STORAGE_KEY), error: '' };
  } catch (error) {
    return {
      raw: null,
      error: 'Браузер не разрешает доступ к хранилищу. Билеты не будут сохранены после перезагрузки.',
    };
  }
}

/**
 * Проверяет массив записей и возвращает только корректные.
 * Отбрасывает неизвестные сеансы и места, повторы, занятые изначально места
 * и суммы, которые не совпадают с ценами мест.
 */
function validateBookings(rawList) {
  if (!Array.isArray(rawList)) {
    return { bookings: [], message: CORRUPT_MESSAGE };
  }

  const bookings = [];
  const usedIds = new Set();
  const usedSeats = new Map();
  let dropped = 0;

  for (const candidate of rawList) {
    const booking = sanitizeBooking(candidate, usedIds, usedSeats);
    if (!booking) {
      dropped += 1;
      continue;
    }

    bookings.push(booking);
    usedIds.add(booking.id);

    if (!usedSeats.has(booking.sessionId)) {
      usedSeats.set(booking.sessionId, new Set());
    }
    booking.seats.forEach((seatId) => usedSeats.get(booking.sessionId).add(seatId));
  }

  let message = '';
  if (dropped > 0) {
    message = bookings.length === 0 ? CORRUPT_MESSAGE : PARTIAL_MESSAGE;
  }

  return { bookings, message };
}

function sanitizeBooking(candidate, usedIds, usedSeats) {
  if (!isPlainObject(candidate)) return null;

  const { id, sessionId, seats, total, createdAt } = candidate;
  const name = cleanName(candidate.name);

  if (typeof id !== 'string' || id.length < 1 || id.length > 60 || usedIds.has(id)) return null;
  if (!sessionById.has(sessionId)) return null;
  if (name.length < 2) return null;
  if (!Array.isArray(seats) || seats.length < 1 || seats.length > SEATS.length) return null;
  if (!Number.isInteger(total)) return null;

  const session = sessionById.get(sessionId);
  const seen = new Set();
  let expectedTotal = 0;

  for (const seatId of seats) {
    if (typeof seatId !== 'string') return null;

    const seat = seatById.get(seatId);
    if (!seat) return null;
    if (session.occupied.includes(seatId)) return null;
    if (seen.has(seatId)) return null;

    const sessionSeats = usedSeats.get(sessionId);
    if (sessionSeats && sessionSeats.has(seatId)) return null;

    seen.add(seatId);
    expectedTotal += seat.price;
  }

  if (total !== expectedTotal) return null;

  const timestamp = typeof createdAt === 'string' ? Date.parse(createdAt) : NaN;
  if (!Number.isFinite(timestamp)) return null;

  const number = Number.isInteger(candidate.number) && candidate.number > 0
    ? candidate.number
    : null;

  return {
    id,
    number,
    sessionId,
    name,
    seats: [...seen],
    total: expectedTotal,
    createdAt: new Date(timestamp).toISOString(),
  };
}

function readBookings() {
  const { raw, error } = readRaw();

  if (error) {
    return { bookings: [], message: error };
  }

  if (raw === null) {
    return { bookings: [], message: '' };
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (parseError) {
    return { bookings: [], message: CORRUPT_MESSAGE };
  }

  return validateBookings(parsed);
}

function saveBookings(bookings) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
    return '';
  } catch (error) {
    return 'Не удалось сохранить билеты в браузере. Они останутся только до перезагрузки.';
  }
}

function clearBookings() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return '';
  } catch (error) {
    return 'Не удалось очистить сохранённые билеты в браузере.';
  }
}
