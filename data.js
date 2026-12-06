// Кино «Орион»: зал, места, сеансы и стартовая занятость.
// Скрипт подключается обычным <script defer> — сайт работает и без сервера.

const CATEGORIES = [
  { id: 'parter', label: 'Партер', price: 650 },
  { id: 'balcony', label: 'Балкон', price: 450 },
];

const SEATS_PER_ROW = 6;

const ROWS = [
  { row: 1, categoryId: 'parter' },
  { row: 2, categoryId: 'parter' },
  { row: 3, categoryId: 'balcony' },
  { row: 4, categoryId: 'balcony' },
];

const SEATS = ROWS.flatMap(({ row, categoryId }) => {
  const category = CATEGORIES.find((item) => item.id === categoryId);

  return Array.from({ length: SEATS_PER_ROW }, (_, index) => ({
    id: `r${row}s${index + 1}`,
    row,
    number: index + 1,
    categoryId,
    categoryLabel: category.label,
    price: category.price,
  }));
});

const SESSIONS = [
  {
    id: 's1',
    time: '18:30',
    film: 'Носферату',
    year: 1922,
    country: 'Германия',
    director: 'Ф. В. Мурнау',
    duration: 94,
    note: 'симфония ужаса',
    hall: 'Большой зал',
    poster: 'nosferatu',
    description: 'Тень над Висборгом: граф Орлок приносит в город чуму, а страх ползёт по стенам.',
    // Изначально занятые места именно этого сеанса.
    occupied: ['r1s2', 'r1s5', 'r2s3', 'r2s6', 'r3s1', 'r3s4', 'r4s3', 'r4s6'],
  },
  {
    id: 's2',
    time: '21:15',
    film: 'Кабинет доктора Калигари',
    year: 1920,
    country: 'Германия',
    director: 'Роберт Вине',
    duration: 76,
    note: 'сны наяву',
    hall: 'Большой зал',
    poster: 'caligari',
    description: 'Ярмарочный гипнотизёр, сомнамбула Чезаре и город, где стены и разум искривлены.',
    occupied: ['r1s1', 'r1s6', 'r2s2', 'r2s5', 'r3s3', 'r3s6', 'r4s1', 'r4s5'],
  },
];

const HALL = {
  name: 'Большой зал',
  rows: ROWS.length,
  seatsPerRow: SEATS_PER_ROW,
};

const seatById = new Map(SEATS.map((seat) => [seat.id, seat]));
const sessionById = new Map(SESSIONS.map((session) => [session.id, session]));
const categoryById = new Map(CATEGORIES.map((category) => [category.id, category]));

function seatsOfRow(row) {
  return SEATS.filter((seat) => seat.row === row);
}

function seatsOfCategory(categoryId) {
  return categoryId === 'all'
    ? SEATS
    : SEATS.filter((seat) => seat.categoryId === categoryId);
}
