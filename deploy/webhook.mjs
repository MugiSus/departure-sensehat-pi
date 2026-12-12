import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';

const { CREDENTIALS_DIRECTORY, STATE_DIRECTORY, DEPARTURE_REPOSITORY, DEPARTURE_UPDATE_REF } = process.env;
const SECRET = (await readFile(join(CREDENTIALS_DIRECTORY, 'github-webhook-secret'), 'utf8')).trim();
const PENDING = join(STATE_DIRECTORY, 'pending');
const MAX_PAYLOAD_BYTES = 25 * 1024 * 1024;

if (!SECRET || !DEPARTURE_REPOSITORY || !DEPARTURE_UPDATE_REF?.startsWith('refs/heads/')) {
  throw new Error('Webhook secret, repository, and update branch are required');
}

async function receive(request, response) {
  if (request.method !== 'POST' || request.url !== '/github-webhook') {
    response.writeHead(404).end();
    return;
  }

  const signature = request.headers['x-hub-signature-256'];
  if (typeof signature !== 'string' || !/^sha256=[0-9a-f]{64}$/.test(signature)) {
    response.writeHead(403).end();
    return;
  }

  const chunks = [];
  const hmac = createHmac('sha256', SECRET);
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > MAX_PAYLOAD_BYTES) {
      response.writeHead(413, { Connection: 'close' }).end();
      return;
    }
    hmac.update(chunk);
    chunks.push(chunk);
  }

  if (!timingSafeEqual(Buffer.from(signature.slice(7), 'hex'), hmac.digest())) {
    response.writeHead(403).end();
    return;
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.concat(chunks, length).toString('utf8'));
  } catch {
    response.writeHead(400).end();
    return;
  }

  if (request.headers['x-github-event'] !== 'push' ||
      payload?.repository?.full_name !== DEPARTURE_REPOSITORY ||
      payload.ref !== DEPARTURE_UPDATE_REF || payload.deleted) {
    response.writeHead(204).end();
    return;
  }

  // The path unit starts the updater; a marker received during an update queues another run.
  await writeFile(PENDING, '', { flag: 'a', mode: 0o600 });
  console.log('Queued a push for the deployment branch');
  response.writeHead(202).end();
}

const server = createServer({
  headersTimeout: 5_000,
  requestTimeout: 9_000,
  connectionsCheckingInterval: 1_000,
}, (request, response) => {
  receive(request, response).catch(error => {
    console.error('Webhook request failed', error.code ?? '');
    if (!response.headersSent) response.writeHead(500).end();
  });
});
server.maxConnections = 4;
server.listen(8770, '127.0.0.1', () => console.log('GitHub webhook ready'));
