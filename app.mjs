import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileTimetable } from './src/engine.mjs';

const localFile = fileURLToPath(new URL('./local/shonandai.json', import.meta.url));
const exampleFile = fileURLToPath(new URL('./data/example.json', import.meta.url));

async function loadTimetable(piMode) {
  const configuredFile = process.env.SCHEDULE_FILE;
  let file = configuredFile ? resolve(configuredFile) : localFile;
  let contents;
  try {
    contents = await readFile(file, 'utf8');
  } catch (error) {
    if (configuredFile || error.code !== 'ENOENT') throw error;
    if (piMode) throw new Error('Pi mode requires local/shonandai.json or a path in SCHEDULE_FILE');
    file = exampleFile;
    contents = await readFile(file, 'utf8');
  }

  try {
    const data = JSON.parse(contents);
    const timetable = compileTimetable(data);
    const label = file === exampleFile ? 'サンプル時刻表（架空）' : 'ローカル時刻表';
    return { data, timetable, label };
  } catch (error) {
    throw new Error(`Invalid timetable at ${file}: ${error.message}`);
  }
}

const [mode, ...extraArgs] = process.argv.slice(2);
const usage = 'Usage: node app.mjs [--pi]';

try {
  if (extraArgs.length || (mode !== undefined && mode !== '--pi' && mode !== '--help')) {
    throw new Error(usage);
  }

  if (mode === '--help') {
    console.log(usage);
  } else {
    const piMode = mode === '--pi';
    const { data, timetable, label } = await loadTimetable(piMode);
    if (piMode) {
      const { startPi } = await import('./src/pi.mjs');
      startPi(timetable, label);
    } else {
      const { startPreview } = await import('./src/preview-server.mjs');
      await startPreview(data, label);
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
