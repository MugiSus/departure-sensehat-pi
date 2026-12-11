import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import {
  announcementFor, cycleRoute, departureAnimationFor, displayFor, displayRefreshMs, matrixRgb, nextDeparture,
} from './engine.mjs';

export function startPi(timetable, label) {
  const bridgeFile = fileURLToPath(new URL('../hardware/sense_hat_bridge.py', import.meta.url));
  const bridge = spawn('python3', ['-u', bridgeFile], { stdio: ['pipe', 'pipe', 'inherit'] });
  let routeIndex = 0;
  let announcementAt = null;
  let lastFrame;
  let lastFrameJson;
  let refreshTimer;
  let stopTimer;
  let stopping = false;

  function refresh() {
    const now = Date.now();
    const route = timetable.routes[routeIndex];
    const departure = nextDeparture(timetable, route, now);
    const display = announcementFor(route, announcementAt, performance.now())
      ?? departureAnimationFor(timetable, route, now)
      ?? displayFor(route, departure, now);
    const frame = display?.key ?? '';
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, displayRefreshMs(display));

    if (frame === lastFrame || bridge.stdin.writableNeedDrain) return;
    const frameJson = JSON.stringify(matrixRgb(display, { linearOutput: true }));
    if (frameJson !== lastFrameJson) {
      bridge.stdin.write(`${frameJson}\n`);
      lastFrameJson = frameJson;
    }
    lastFrame = frame;
  }

  function stop(error) {
    if (stopping) return;
    stopping = true;
    clearTimeout(refreshTimer);
    if (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
    // EOF gives the bridge time to clear the LEDs before it exits.
    bridge.stdin.end();
    stopTimer = setTimeout(() => bridge.kill('SIGKILL'), 3000);
    stopTimer.unref();
  }

  process.once('SIGINT', () => stop());
  process.once('SIGTERM', () => stop());
  bridge.on('error', stop);
  bridge.stdin.on('error', stop);
  bridge.on('close', (code, signal) => {
    if (!stopping) stop(new Error(`Sense HAT bridge exited (${signal ?? `code ${code}`})`));
    clearTimeout(stopTimer);
  });

  const messages = createInterface({ input: bridge.stdout });
  messages.on('line', line => {
    if (stopping) return;
    if (line === 'ready' && refreshTimer === undefined) {
      console.log(`Sense HAT ready (${label})`);
      refresh();
    } else if ((line === 'up' || line === 'down') && refreshTimer !== undefined) {
      routeIndex = cycleRoute(routeIndex, line, timetable.routes.length);
      announcementAt = performance.now();
      refresh();
    } else if (line === 'middle' && announcementAt !== null) {
      announcementAt = null;
      refresh();
    }
  });
}
