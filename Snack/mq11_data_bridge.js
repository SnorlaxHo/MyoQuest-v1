import { decode } from './mq11_data_protocol';
export function connect(url, publish) {
  if (!url) {
    publish('Set bridge address', null);
    return () => {};
  }
  let closed = false,
    socket,
    retry,
    timer,
    previous,
    received,
    base,
    origin;
  function start() {
    if (closed) return;
    previous = null;
    received = 0;
    base = null;
    publish('Connecting', null);
    try {
      socket = new WebSocket(url);
    } catch {
      publish('Invalid address', null);
      return;
    }
    const ws = socket;
    const stop = () => {
      try {
        ws.close();
      } catch {}
    };
    const deadline = setTimeout(stop, 4500);
    ws.onopen = () => {
      clearTimeout(deadline);
      if (!closed) publish('Awaiting data', null);
    };
    ws.onmessage = e => {
      if (closed || ws !== socket) return;
      try {
        const d = decode(e.data, previous),
          now = performance.now();
        if (base === null) {
          base = d.t;
          origin = now;
        }
        previous = d;
        if (now - origin - (d.t - base) > 600) {
          publish('Delayed stream', null);
          stop();
          return;
        }
        received = now;
        publish('Connected', d);
      } catch {
        publish('Invalid packet', null);
      }
    };
    timer = setInterval(() => {
      if (received && performance.now() - received > 500) {
        received = 0;
        publish('Stream stale', null);
      }
    }, 100);
    ws.onerror = () => {
      if (!closed) publish('Bridge unavailable', null);
      stop();
    };
    ws.onclose = () => {
      clearTimeout(deadline);
      clearInterval(timer);
      if (!closed) {
        publish('Reconnecting', null);
        retry = setTimeout(start, 1600);
      }
    };
  }
  start();
  return () => {
    closed = true;
    clearTimeout(retry);
    clearInterval(timer);
    socket?.close();
  };
}
