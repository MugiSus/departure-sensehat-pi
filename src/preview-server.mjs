import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const HOST = '127.0.0.1';
const ASSETS = [
  ['/style.css', '../web/style.css', 'text/css'],
  ['/preview.mjs', '../web/preview.mjs', 'text/javascript'],
  ['/engine.mjs', './engine.mjs', 'text/javascript'],
  ['/sense-hat-font.mjs', './sense-hat-font.mjs', 'text/javascript'],
];

export async function startPreview(timetable, label) {
  const port = Number(process.env.PORT ?? 8766);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535');
  }

  const template = await readFile(new URL('../web/index.html', import.meta.url), 'utf8');
  // Escape '<' so a timetable string cannot close the HTML data element.
  const payload = JSON.stringify({ timetable, label }).replaceAll('<', '\\u003c');
  const page = template.replace('<!-- TIMETABLE -->', () => payload);
  const assets = await Promise.all(ASSETS.map(async ([path, file, type]) => [
    path, { type, contents: await readFile(new URL(file, import.meta.url)) },
  ]));
  const files = new Map(assets);
  files.set('/', { type: 'text/html', contents: Buffer.from(page) });

  const server = createServer((request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; base-uri 'none'; form-action 'none'");

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Method not allowed\n');
      return;
    }

    const file = files.get(request.url.split('?')[0]);
    if (!file) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Not found\n');
      return;
    }

    response.writeHead(200, {
      'Content-Type': `${file.type}; charset=utf-8`,
      'Content-Length': file.contents.length,
    });
    response.end(request.method === 'HEAD' ? undefined : file.contents);
  });

  server.on('error', error => {
    console.error(`Preview server: ${error.message}`);
    process.exitCode = 1;
  });

  function stop() {
    const deadline = setTimeout(() => server.closeAllConnections?.(), 3000);
    deadline.unref();
    server.close(() => clearTimeout(deadline));
    server.closeIdleConnections?.();
  }

  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  server.listen(port, HOST, () => console.log(`Preview listening on http://${HOST}:${port}/ (${label})`));
}
