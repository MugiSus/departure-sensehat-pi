import { ANNOUNCEMENT_GLYPHS } from './sense-hat-font.mjs';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const JST_OFFSET_MS = 9 * 60 * MINUTE_MS;
const DAY_TYPES = ['weekday', 'saturday', 'holiday'];

export const COUNTDOWN_MS = 30 * MINUTE_MS;
export const DEMO_COUNTDOWN_MS = 10 * MINUTE_MS;
export const MATRIX_SIZE = 8;
const DISPLAY_REFRESH_MS = 50;
const SECONDS_REFRESH_MS = 1_000 / 60;
const METER_PAIR_COUNT = MATRIX_SIZE / 2;
const RGB_MAX = 255;
const LED_BRIGHTNESS = 0.5;
const LED_GAMMA = 2.2;
// Convert half the light output into the input level used by the renderer.
const COUNTDOWN_DIM_LEVEL = 0.5 ** (1 / LED_GAMMA);

const GLIDER_STEP_MS = 250;
const GLIDER_INTERVAL_GENERATIONS = 26;
const GLIDER_PERIOD_MS = GLIDER_INTERVAL_GENERATIONS * GLIDER_STEP_MS;
const DEPARTURE_ANIMATION_MS = 5_000;
const MWSS_STEP_MS = 125;
const ANNOUNCEMENT_STEP_MS = 100;
const LETTER_GAP = 1;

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

const WIDE_DIGIT_OVERRIDES = {
  1: ['0010', '1110', '0010', '0010', '1111'],
  4: ['1010', '1010', '1111', '0010', '0010'],
  7: ['1111', '0001', '0010', '0100', '0100'],
};
const WIDE_DIGITS = DIGITS.map((glyph, digit) => WIDE_DIGIT_OVERRIDES[digit] ??
  glyph.map(([left, middle, right]) => `${left}${middle}${middle}${right}`));

// Four Conway glider generations repeat one column left and one row up.
const GLIDER_PHASES = [
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 2]],
  [[1, -1], [0, 0], [1, 0], [0, 1], [2, 1]],
  [[0, -1], [1, -1], [0, 0], [2, 0], [0, 1]],
  [[0, -1], [1, -1], [-1, 0], [0, 0], [1, 1]],
];

// The standard Conway MWSS repeats two columns to the left every four generations.
const MWSS_PHASES = [
  { left: 0, top: 0, glyph: ['000100', '010001', '100000', '100001', '111110'] },
  { left: -1, top: 2, glyph: ['011000', '110111', '011111', '001110'] },
  { left: -1, top: 2, glyph: ['111110', '100001', '100000', '010001', '000100'] },
  { left: -2, top: 1, glyph: ['001110', '011111', '110111', '011000'] },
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
    let announcement;
    if (shortName !== undefined) {
      if (typeof shortName !== 'string' || !/^[A-Za-z↑↓]+(?: [A-Za-z↑↓]+)*$/.test(shortName)) {
        throw new Error(`${field}.shortName must use English letters, spaces, or ↑ and ↓`);
      }
      const glyphs = Array.from(shortName, character => ANNOUNCEMENT_GLYPHS[character]);
      const width = glyphs.reduce((total, glyph) => total + glyph[0].length + LETTER_GAP, -LETTER_GAP);
      announcement = { text: shortName, glyphs, width };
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
    return { name, from, to, color, announcement, schedule, overrides, hasRegularService, overrideDays };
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
  if (startedAt === null || route.announcement === undefined) return null;

  const column = MATRIX_SIZE - 1 - Math.floor((now - startedAt) / ANNOUNCEMENT_STEP_MS);
  const { text, glyphs, width } = route.announcement;
  if (column + width <= 0) return null;
  return { kind: 'announcement', text, glyphs, column, color: '#FFFFFF', brightness: 1, key: `announcement/${text}/${column}` };
}

export function departureAnimationFor(timetable, route, now) {
  // Departures are minute-aligned, and the display resumes within that minute.
  const at = Math.floor(now / MINUTE_MS) * MINUTE_MS;
  const elapsed = now - at;
  if (elapsed === 0 || elapsed >= DEPARTURE_ANIMATION_MS) return null;

  const departed = nextDeparture(timetable, route, at);
  if (departed?.at !== at) return null;

  const generation = Math.floor(elapsed / MWSS_STEP_MS);
  const { left, top, glyph } = MWSS_PHASES[generation % MWSS_PHASES.length];
  const column = MATRIX_SIZE - 1 + left - 2 * Math.floor(generation / MWSS_PHASES.length);
  const { color } = departed;
  const key = column + glyph[0].length <= 0 ? 'mwss/offscreen' : `${color}/mwss/${generation}`;
  return { kind: 'mwss', glyph, column, top, color, brightness: 1, key };
}

function countdown(remainingMs) {
  if (remainingMs === null || remainingMs < 0 || remainingMs > COUNTDOWN_MS) return null;

  const seconds = remainingMs < MINUTE_MS;
  const unitMs = seconds ? 1_000 : MINUTE_MS;
  const value = Math.floor(remainingMs / unitMs);
  const elapsedMs = (seconds ? MINUTE_MS : COUNTDOWN_MS) - remainingMs;
  const brightnessInterval = seconds ? 500 : 1000;
  const dim = Math.floor(elapsedMs / brightnessInterval) % 2 === 1;
  const meter = Math.round((remainingMs % unitMs) * RGB_MAX * METER_PAIR_COUNT / unitMs);
  return { digits: String(value), unit: seconds ? 's' : 'min', meter, brightness: dim ? COUNTDOWN_DIM_LEVEL : 1 };
}

export function displayFor(route, departure, now, demoRemainingMs = null) {
  const remainingMs = departure === null ? null : departure.at - now;
  const value = countdown(demoRemainingMs ?? remainingMs);
  if (value !== null) {
    const color = departure?.color ?? route.color;
    const key = `${color}/${value.digits}/${value.unit}/${value.brightness}/${value.meter}`;
    return { kind: 'countdown', ...value, color, key };
  }

  if (demoRemainingMs === null && (remainingMs === null || remainingMs > COUNTDOWN_MS)) {
    const elapsed = now - Math.floor(now / GLIDER_PERIOD_MS) * GLIDER_PERIOD_MS;
    const generation = Math.floor(elapsed / GLIDER_STEP_MS);
    return { kind: 'glider', generation, color: route.color, brightness: 1, key: `${route.color}/glider/${generation}` };
  }

  return null;
}

export function displayRefreshMs(display) {
  return display?.unit === 's' ? SECONDS_REFRESH_MS : DISPLAY_REFRESH_MS;
}

function drawGlyph(pixels, glyph, left, top, brightness) {
  for (let x = 0; x < glyph[0].length; x += 1) {
    const column = left + x;
    if (column < 0 || column >= MATRIX_SIZE) continue;
    for (let y = 0; y < glyph.length; y += 1) {
      if (glyph[y][x] === '1') pixels[(top + y) * MATRIX_SIZE + column] = brightness;
    }
  }
}

function matrixLevels(display) {
  const pixels = new Array(MATRIX_SIZE * MATRIX_SIZE).fill(0);
  const { brightness } = display;

  if (display.kind === 'glider') {
    // The one-column shift and launch interval keep five cells visible through the overlap.
    for (const generation of [display.generation, display.generation + GLIDER_INTERVAL_GENERATIONS]) {
      const phase = GLIDER_PHASES[generation % GLIDER_PHASES.length];
      const offset = MATRIX_SIZE - 1 - Math.floor(generation / GLIDER_PHASES.length);
      for (const [x, y] of phase) {
        const column = offset + x + 1;
        const row = offset + y;
        if (column >= 0 && column < MATRIX_SIZE && row >= 0 && row < MATRIX_SIZE) {
          pixels[row * MATRIX_SIZE + column] = brightness;
        }
      }
    }
    return pixels;
  }

  if (display.kind === 'announcement') {
    let column = display.column;
    for (const glyph of display.glyphs) {
      drawGlyph(pixels, glyph, column, 0, brightness);
      column += glyph[0].length + LETTER_GAP;
    }
    return pixels;
  }

  if (display.kind === 'mwss') {
    drawGlyph(pixels, display.glyph, display.column, display.top, brightness);
    return pixels;
  }

  const digitTop = 1; // Leave one row empty above the bottom meter.
  if (display.digits.length === 1) {
    drawGlyph(pixels, WIDE_DIGITS[Number(display.digits)], 2, digitTop, brightness);
  } else {
    for (const [index, digit] of Array.from(display.digits).entries()) {
      drawGlyph(pixels, DIGITS[Number(digit)], index === 0 ? 1 : 5, digitTop, brightness);
    }
  }

  const bottom = (MATRIX_SIZE - 1) * MATRIX_SIZE;
  for (let edge = 0; edge < METER_PAIR_COUNT; edge += 1) {
    const innerPairs = METER_PAIR_COUNT - 1 - edge;
    const level = Math.max(0, Math.min(1, display.meter / RGB_MAX - innerPairs));
    pixels[bottom + edge] = level;
    pixels[bottom + MATRIX_SIZE - 1 - edge] = level;
  }
  return pixels;
}

function correctedChannel(channel, level, linearOutput) {
  const intensity = LED_BRIGHTNESS * (channel * level / RGB_MAX) ** LED_GAMMA;
  const output = linearOutput ? intensity : intensity ** (1 / LED_GAMMA);
  return Math.round(RGB_MAX * output);
}

export function matrixRgb(display, { linearOutput = false } = {}) {
  const off = [0, 0, 0];
  if (display === null) return new Array(MATRIX_SIZE * MATRIX_SIZE).fill(off);

  const rgb = [1, 3, 5].map(start => Number.parseInt(display.color.slice(start, start + 2), 16));
  return matrixLevels(display).map(level =>
    level === 0 ? off : rgb.map(channel => correctedChannel(channel, level, linearOutput)));
}
