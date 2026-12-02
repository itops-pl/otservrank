import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server, type Socket } from 'node:net';
import { fetchStatusRaw, STATUS_REQUEST } from '../src/status.ts';
import { IpGate, nextDelayMs, runLimited, BASE_INTERVAL_MS, MAX_BACKOFF_MS } from '../src/schedule.ts';

// Lokalne serwery testowe na 127.0.0.1. fetchStatusRaw sam nie sprawdza adresu
// (robi to resolveTarget), więc test może się z nimi połączyć.
function serve(handler: (s: Socket, req: Buffer) => void): Promise<{ srv: Server; port: number }> {
  return new Promise((resolve) => {
    const srv = createServer((s) => {
      s.on('error', () => {});
      s.once('data', (d) => handler(s, d));
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: (srv.address() as { port: number }).port }));
  });
}

const OK = '<?xml version="1.0"?><tsqp version="1.0"><players online="3"/></tsqp>';

test('poprawna odpowiedź i treść zapytania', async () => {
  let got: Buffer | null = null;
  const { srv, port } = await serve((s, req) => {
    got = req;
    s.end(OK);
  });
  const buf = await fetchStatusRaw('127.0.0.1', port, { timeoutMs: 2000, maxBytes: 65536 });
  assert.equal(buf.toString(), OK);
  assert.deepEqual(got, STATUS_REQUEST);
  srv.close();
});

test('nie czeka na zamknięcie po </tsqp>', async () => {
  const { srv, port } = await serve((s) => s.write(OK)); // bez end()
  const t0 = Date.now();
  const buf = await fetchStatusRaw('127.0.0.1', port, { timeoutMs: 3000, maxBytes: 65536 });
  assert.ok(Date.now() - t0 < 1000);
  assert.equal(buf.toString(), OK);
  srv.close();
});

test('znacznik końca pocięty na pojedyncze bajty', async () => {
  const { srv, port } = await serve((s) => {
    s.setNoDelay(true);
    const bytes = Buffer.from(OK);
    let i = 0;
    const iv = setInterval(() => {
      if (s.destroyed || i >= bytes.length) return clearInterval(iv);
      s.write(bytes.subarray(i, i + 1));
      i++;
    }, 2);
  });
  const buf = await fetchStatusRaw('127.0.0.1', port, { timeoutMs: 3000, maxBytes: 65536 });
  assert.equal(buf.toString(), OK);
  srv.close();
});

test('zamknięcie w połowie zwraca niepełne dane (odczyt je odrzuci)', async () => {
  const { srv, port } = await serve((s) => s.end(OK.slice(0, 30)));
  const buf = await fetchStatusRaw('127.0.0.1', port, { timeoutMs: 2000, maxBytes: 65536 });
  assert.equal(buf.toString(), OK.slice(0, 30));
  srv.close();
});

test('odpowiedź-bomba jest przerywana', async () => {
  const { srv, port } = await serve((s) => {
    const chunk = Buffer.alloc(16 * 1024, 0x41);
    const pump = () => {
      while (s.write(chunk)) {
        if (s.destroyed) return;
      }
      s.once('drain', pump);
    };
    s.on('close', () => s.removeAllListeners('drain'));
    pump();
  });
  await assert.rejects(fetchStatusRaw('127.0.0.1', port, { timeoutMs: 3000, maxBytes: 65536 }), /too_large/);
  srv.close();
});

test('powolny serwer kończy się limitem czasu', async () => {
  const { srv, port } = await serve((s) => {
    const iv = setInterval(() => (s.destroyed ? clearInterval(iv) : s.write('<')), 50);
  });
  await assert.rejects(fetchStatusRaw('127.0.0.1', port, { timeoutMs: 400, maxBytes: 65536 }), /timeout/);
  srv.close();
});

test('odmowa połączenia', async () => {
  const { srv, port } = await serve(() => {});
  await new Promise<void>((r) => srv.close(() => r()));
  await assert.rejects(fetchStatusRaw('127.0.0.1', port, { timeoutMs: 1000, maxBytes: 1024 }), /refused/);
});

test('nazwa zamiast IP jest odrzucana', async () => {
  await assert.rejects(fetchStatusRaw('localhost', 7171), /not_ip/);
});

test('IpGate i odstępy', async () => {
  const g = new IpGate(1000);
  assert.equal(g.tryAcquire('1.1.1.1', 0), true);
  assert.equal(g.tryAcquire('1.1.1.1', 500), false);
  assert.equal(g.tryAcquire('2.2.2.2', 500), true);
  assert.equal(g.tryAcquire('1.1.1.1', 1000), true);
  g.prune(5000);
  assert.equal(g.size, 0);
  assert.equal(nextDelayMs(0), BASE_INTERVAL_MS);
  assert.equal(nextDelayMs(1), BASE_INTERVAL_MS * 2);
  assert.equal(nextDelayMs(50), MAX_BACKOFF_MS);
  let active = 0;
  let peak = 0;
  const done: number[] = [];
  await runLimited([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
    active++;
    peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 10));
    active--;
    if (n === 4) throw new Error('x');
    done.push(n);
  });
  assert.equal(peak, 3);
  assert.equal(done.length, 6);
});
