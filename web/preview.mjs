import {
  DEMO_COUNTDOWN_MS, MATRIX_SIZE, announcementFor, compileTimetable, cycleRoute, departureAnimationFor,
  displayFor, displayRefreshMs, formatJst, matrixRgb, nextDeparture,
} from './engine.mjs';

const { timetable: data, label } = JSON.parse(document.getElementById('timetable').textContent);
const timetable = compileTimetable(data);
const matrix = document.getElementById('matrix');
const matrixLabel = document.getElementById('matrix-label');
const routeName = document.getElementById('route-name');
const routePath = document.getElementById('route-path');
const departureTime = document.getElementById('departure-time');
const service = document.getElementById('service');
const seconds = document.getElementById('seconds');
const demo = document.getElementById('demo');

const cells = Array.from({ length: MATRIX_SIZE ** 2 }, () => document.createElement('span'));
matrix.append(...cells);
document.getElementById('schedule-label').textContent = label;

let routeIndex = 0;
let announcementAt = null;
let demoUntil = null;
let lastFrame;
let refreshTimer;

function updateText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function refresh() {
  const now = Date.now();
  const route = timetable.routes[routeIndex];
  const departure = nextDeparture(timetable, route, now);
  const remainingMs = departure === null ? null : departure.at - now;

  updateText(departureTime, departure === null ? '発車予定なし' : formatJst(departure.at));
  updateText(service, departure?.service ?? '');
  service.hidden = !departure?.service;
  updateText(seconds, remainingMs === null ? '—' : String(Math.floor(remainingMs / 1000)));

  const elapsedClock = performance.now();
  const demoRemainingMs = demoUntil === null ? null : Math.max(0, demoUntil - elapsedClock);
  const announcement = announcementFor(route, announcementAt, elapsedClock);
  const display = announcement
    ?? (demoRemainingMs === null ? departureAnimationFor(timetable, route, now) : null)
    ?? displayFor(route, departure, now, demoRemainingMs);
  const frame = display?.key ?? '';
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(refresh, displayRefreshMs(display));
  if (frame !== lastFrame) {
    const pixels = matrixRgb(display);
    cells.forEach((cell, index) => {
      const rgb = pixels[index];
      const lit = rgb.some(channel => channel > 0);
      cell.classList.toggle('lit', lit);
      if (lit) cell.style.setProperty('--led-color', `rgb(${rgb.join(', ')})`);
    });
    lastFrame = frame;
  }

  let ledValue = '消灯';
  if (display?.kind === 'announcement') ledValue = display.text;
  if (display?.kind === 'glider') ledValue = 'グライダー';
  if (display?.kind === 'mwss') ledValue = '中型宇宙船（MWSS）';
  if (display?.kind === 'countdown') ledValue = `${display.digits}${display.unit === 'min' ? '分' : '秒'}`;
  const label = announcement !== null || demoUntil === null ? 'LED表示' : 'デモ表示';
  updateText(matrixLabel, `${label} · ${ledValue}`);
}

function showRoute() {
  const route = timetable.routes[routeIndex];
  routeName.textContent = route.name;
  routePath.textContent = `${route.from} → ${route.to}`;
  refresh();
}

function move(direction) {
  routeIndex = cycleRoute(routeIndex, direction, timetable.routes.length);
  announcementAt = performance.now();
  showRoute();
}

document.getElementById('route-up').addEventListener('click', () => move('up'));
document.getElementById('route-down').addEventListener('click', () => move('down'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    announcementAt = null;
    refresh();
    return;
  }
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
  event.preventDefault();
  if (!event.repeat) move(event.key === 'ArrowUp' ? 'up' : 'down');
});

function updateDemo() {
  demoUntil = demo.checked ? performance.now() + DEMO_COUNTDOWN_MS : null;
  refresh();
}

demo.addEventListener('change', updateDemo);
demo.checked = false;
showRoute();
document.addEventListener('visibilitychange', refresh);
