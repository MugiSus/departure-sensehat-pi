const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const JST_OFFSET_MS = 9 * 60 * MINUTE_MS;
const DAY_TYPES = ['weekday', 'saturday', 'holiday'];

export const COUNTDOWN_MS = 10 * MINUTE_MS;
export const MATRIX_SIZE = 8;
export const DISPLAY_REFRESH_MS = 50;

const GLIDER_PERIOD_MS = 10_000;
const GLIDER_STEP_MS = 250;
const GLIDER_WAIT_MS = 20 * MINUTE_MS;
const ANNOUNCEMENT_STEP_MS = 100;
const LETTER_ADVANCE = 4;

const DIGITS = [
  ['111', '101', '101', '101', '111'],
  ['010', '110', '010', '010', '111'],
  ['111', '001', '111', '100', '111'],
  ['111', '001', '111', '001', '111'],
  ['101', '101', '111', '001', '001'],
  ['111', '100', '111', '001', '111'],
  ['111', '100', '111', '101', '111'],
  ['111', '001', '010', '010', '010'],
  ['111', '101', '111', '101', '111'],
  ['111', '101', '111', '001', '111'],
];

const LETTERS = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['111', '100', '100', '100', '111'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['111', '100', '101', '101', '111'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '111'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['101', '111', '111', '111', '101'],
  O: ['111', '101', '101', '101', '111'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['111', '101', '101', '111', '001'],
  R: ['110', '101', '110', '101', '101'],
  S: ['111', '100', '111', '001', '111'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  '↑': ['010', '111', '010', '010', '010'],
  '↓': ['010', '010', '010', '111', '010'],
};

// Four Conway glider generations repeat one column left and one row up.
const GLIDER_PHASES = [
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 2]],
  [[1, -1], [0, 0], [1, 0], [0, 1], [2, 1]],
  [[0, -1], [1, -1], [0, 0], [2, 0], [0, 1]],
  [[0, -1], [1, -1], [-1, 0], [0, 0], [1, 1]],
];

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function readColor(value, field) {
  if (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) {
    throw new Error(`${field} must be a #RRGGBB color`);
  }
  return value;
}

function readDate(value, field) {
  const ms = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? Date.parse(`${value}T00:00:00Z`)
    : NaN;
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) {
    throw new Error(`${field} must be a valid YYYY-MM-DD date`);
  }
  return ms / DAY_MS;
}

function readDepartures(values, field, routeColor) {
  if (!Array.isArray(values)) throw new Error(`${field} must be an array`);

  const departures = new Map();
  for (const [index, value] of values.entries()) {
    const entry = typeof value === 'string' ? { time: value } : value;
    const entryField = `${field}[${index}]`;
    const time = isRecord(entry) && typeof entry.time === 'string'
      ? /^([01]\d|2[0-5]):([0-5]\d)$/.exec(entry.time)
      : null;
    if (time === null) throw new Error(`${entryField} must have a time from 00:00 to 25:59`);

    const minute = Number(time[1]) * 60 + Number(time[2]);
    const color = entry.color === undefined ? routeColor : readColor(entry.color, `${entryField}.color`);
    const service = entry.service;
    if (service !== undefined && (typeof service !== 'string' || !service.trim())) {
      throw new Error(`${entryField}.service must be nonempty text`);
    }

    if (!departures.has(minute)) departures.set(minute, { minute, color, service });
  }

  return [...departures.values()].sort((a, b) => a.minute - b.minute);
}

export function compileTimetable(data) {
  if (!isRecord(data) || !Array.isArray(data.holidays) || !Array.isArray(data.routes) || !data.routes.length) {
    throw new Error('Expected a holidays array and at least one route');
  }

  const holidays = new Set(data.holidays.map((date, index) => readDate(date, `holidays[${index}]`)));
  const ids = new Set();
  const routes = data.routes.map((route, index) => {
    const field = `routes[${index}]`;
    if (!isRecord(route)) throw new Error(`${field} must be an object`);
    const { id, name, from, to, shortName } = route;
    if (typeof id !== 'string' || !/^[!-~]+$/.test(id) || ids.has(id)) {
      throw new Error(`${field}.id must be a unique printable ASCII identifier without spaces`);
    }
    ids.add(id);

    for (const key of ['name', 'from', 'to']) {
      if (typeof route[key] !== 'string' || !route[key].trim()) {
        throw new Error(`${field}.${key} must be nonempty text`);
      }
    }
    const color = readColor(route.color, `${field}.color`);
    if (shortName !== undefined && (typeof shortName !== 'string' || !/^[A-Z↑↓]+(?: [A-Z↑↓]+)*$/.test(shortName))) {
      throw new Error(`${field}.shortName must use uppercase letters, spaces, or ↑ and ↓`);
    }
    if (!isRecord(route.schedule)) throw new Error(`${field}.schedule must be an object`);

    const schedule = Object.fromEntries(DAY_TYPES.map(type => [
      type, readDepartures(route.schedule[type], `${field}.schedule.${type}`, color),
    ]));

    const overrides = new Map();
    if (route.overrides !== undefined) {
      if (!isRecord(route.overrides)) throw new Error(`${field}.overrides must be an object`);
      for (const [date, values] of Object.entries(route.overrides)) {
        const overrideField = `${field}.overrides[${date}]`;
        overrides.set(readDate(date, overrideField), readDepartures(values, overrideField, color));
      }
    }

    const hasRegularService = Object.values(schedule).some(departures => departures.length > 0);
    const overrideDays = [...overrides.keys()].filter(day => overrides.get(day).length > 0).sort((a, b) => a - b);
    return { name, from, to, color, shortName, schedule, overrides, hasRegularService, overrideDays };
  });

  return { holidays, routes };
}

function dayType(day, holidays) {
  const weekday = new Date(day * DAY_MS).getUTCDay();
  if (weekday === 0 || holidays.has(day)) return 'holiday';
  return weekday === 6 ? 'saturday' : 'weekday';
}

function* candidateDays(route, firstDay) {
  if (route.hasRegularService) {
    // The weekly schedule repeats beyond the finite set of overrides.
    for (let day = firstDay; ; day += 1) yield day;
  } else {
    for (const day of route.overrideDays) {
      if (day >= firstDay) yield day;
    }
  }
}

export function nextDeparture(timetable, route, now) {
  const yesterday = Math.floor((now + JST_OFFSET_MS) / DAY_MS) - 1;
  let next = null;

  for (const day of candidateDays(route, yesterday)) {
    const midnight = day * DAY_MS - JST_OFFSET_MS;
    if (next !== null && midnight >= next.at) break;

    const departures = route.overrides.get(day) ?? route.schedule[dayType(day, timetable.holidays)];
    const departure = departures.find(({ minute }) => midnight + minute * MINUTE_MS >= now);
    if (!departure) continue;

    // Late service can overlap the first trips from the following service day.
    const at = midnight + departure.minute * MINUTE_MS;
    if (next === null || at < next.at) next = { at, color: departure.color, service: departure.service };
  }

  return next;
}

export function cycleRoute(index, direction, routeCount) {
  const step = direction === 'up' ? -1 : 1;
  return (index + step + routeCount) % routeCount;
}

export function formatJst(at) {
  return new Date(at + JST_OFFSET_MS).toISOString().slice(0, 16).replace('T', ' ');
}

export function announcementFor(route, startedAt, now) {
  const text = route.shortName;
  if (startedAt === null || text === undefined) return null;

  const column = MATRIX_SIZE - 1 - Math.floor((now - startedAt) / ANNOUNCEMENT_STEP_MS);
  const width = text.length * LETTER_ADVANCE - 1;
  if (column + width <= 0) return null;
  return { kind: 'announcement', text, column, color: '#FFFFFF', brightness: 1, key: `announcement/${text}/${column}` };
}

function countdown(remainingMs) {
  if (remainingMs === null || remainingMs < 0 || remainingMs > COUNTDOWN_MS) return null;

  const seconds = remainingMs < 100_000;
  const value = seconds ? Math.floor(remainingMs / 1000) : Math.ceil(remainingMs / MINUTE_MS);
  const dim = seconds && Math.floor((100_000 - remainingMs) / 500) % 2 === 1;
  return { digits: String(value).padStart(2, '0'), unit: seconds ? 's' : 'min', brightness: dim ? 0.5 : 1 };
}

export function displayFor(route, departure, now, demoRemainingMs = null) {
  const remainingMs = departure === null ? null : departure.at - now;
  const value = countdown(demoRemainingMs ?? remainingMs);
  if (value !== null) {
    const color = departure?.color ?? route.color;
    const key = `${color}/${value.digits}/${value.unit}/${value.brightness}`;
    return { kind: 'countdown', ...value, color, key };
  }

  if (demoRemainingMs === null && (remainingMs === null || remainingMs >= GLIDER_WAIT_MS)) {
    const elapsed = now - Math.floor(now / GLIDER_PERIOD_MS) * GLIDER_PERIOD_MS;
    const generation = Math.floor(elapsed / GLIDER_STEP_MS);
    return { kind: 'glider', generation, color: route.color, brightness: 1, key: `${route.color}/glider/${generation}` };
  }

  return null;
}

function drawGlyph(pixels, glyph, left, top) {
  for (let x = 0; x < 3; x += 1) {
    const column = left + x;
    if (column < 0 || column >= MATRIX_SIZE) continue;
    for (let y = 0; y < 5; y += 1) {
      if (glyph[y][x] === '1') pixels[(top + y) * MATRIX_SIZE + column] = true;
    }
  }
}

export function matrixPixels(display) {
  const pixels = new Array(MATRIX_SIZE * MATRIX_SIZE).fill(false);
  if (display === null) return pixels;

  if (display.kind === 'glider') {
    const phase = GLIDER_PHASES[display.generation % GLIDER_PHASES.length];
    const offset = MATRIX_SIZE - 1 - Math.floor(display.generation / GLIDER_PHASES.length);
    for (const [x, y] of phase) {
      const column = offset + x;
      const row = offset + y;
      if (column >= 0 && column < MATRIX_SIZE && row >= 0 && row < MATRIX_SIZE) {
        pixels[row * MATRIX_SIZE + column] = true;
      }
    }
    return pixels;
  }

  if (display.kind === 'announcement') {
    for (const [index, letter] of Array.from(display.text).entries()) {
      if (letter !== ' ') drawGlyph(pixels, LETTERS[letter], display.column + index * LETTER_ADVANCE, 1);
    }
    return pixels;
  }

  // The bottom five rows hold two glyphs with one column between them.
  for (const [index, digit] of Array.from(display.digits).entries()) {
    drawGlyph(pixels, DIGITS[Number(digit)], index === 0 ? 1 : 5, 3);
  }
  return pixels;
}

export function ledRgb(color, brightness) {
  return [1, 3, 5].map(start => Math.round(Number.parseInt(color.slice(start, start + 2), 16) * brightness));
}
