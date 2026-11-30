// Forward the Python acquisition process's newest frames. No frame replay or synthetic fallback.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { createSessionMonitor } from './sessionMonitor.mjs';
const host = process.env.MYO_HOST || '127.0.0.1',
  port = Number(process.env.MYO_PORT || 8765);
const server = new WebSocketServer({
  host,
  port,
  maxPayload: 4096,
  perMessageDeflate: false
});
let worker;
const monitor = createSessionMonitor();
server.on('listening', () => {
  console.error('Sensor bridge listening on ws://' + host + ':' + port);
  worker = spawn(process.env.MYO_PYTHON || 'python3', [fileURLToPath(new URL('./acquire.py', import.meta.url)), ...process.argv.slice(2)], {
    stdio: ['ignore', 'pipe', 'inherit']
  });
  const lines = createInterface({
    input: worker.stdout
  });
  lines.on('line', line => {
    const preview = line.startsWith('{"kind":"preview",');
    for (const client of server.clients) {
      if (client.control) continue;
      if (client.preview !== preview) continue;
      if (preview && client.bufferedAmount > 0) continue;
      if (client.bufferedAmount > 32000) {
        client.terminate();
        continue;
      }
      if (client.readyState === WebSocket.OPEN) client.send(line);
    }
  });
  worker.on('error', e => {
    console.error(e.message);
    stop(1);
  });
  worker.on('exit', code => stop(code ?? 0));
});
server.on('connection', (client, request) => {
  if (monitor.handle(client, request)) return;
  client.preview = request.url === '/preview';
  client.on('error', () => client.terminate());
  client.on('message', () => client.close(1008, 'Read-only stream'));
});
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  monitor.dispose();
  process.exitCode = code;
  for (const client of server.clients) client.terminate();
  worker?.kill();
  server.close();
}
server.on('error', e => {
  console.error(e.message);
  stop(1);
});
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
