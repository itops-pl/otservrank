// Klient protokołu statusu Open Tibia (zapytanie XML "info").
// Łączy się wyłącznie z podanym, wcześniej sprawdzonym adresem IPv4.
// Twardy limit czasu całego zapytania i rozmiaru odpowiedzi.

import { Socket, isIPv4 } from 'node:net';

// 2 bajty długości (6, little endian), 0xFF (status), 0xFF (XML), "info".
export const STATUS_REQUEST: Buffer = Buffer.from([0x06, 0x00, 0xff, 0xff, 0x69, 0x6e, 0x66, 0x6f]);

export interface FetchOptions {
  timeoutMs: number; // limit na całość: połączenie + odpowiedź
  maxBytes: number; // większa odpowiedź = błąd i zerwanie połączenia
}

export const DEFAULT_FETCH: FetchOptions = { timeoutMs: 5000, maxBytes: 64 * 1024 };

export class StatusError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
    this.name = 'StatusError';
  }
}

const END_TAG = Buffer.from('</tsqp>');

export function fetchStatusRaw(ip: string, port: number, opts: FetchOptions = DEFAULT_FETCH): Promise<Buffer> {
  if (!isIPv4(ip)) return Promise.reject(new StatusError('not_ip'));
  return new Promise((resolve, reject) => {
    const socket = new Socket();
    const chunks: Buffer[] = [];
    let total = 0;
    let tail: Buffer = Buffer.alloc(0);
    let settled = false;

    const finish = (err: Error | null, data?: Buffer) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.removeAllListeners();
      socket.on('error', () => {}); // późne błędy po zamknięciu
      socket.destroy();
      if (err) reject(err);
      else resolve(data as Buffer);
    };

    const timer = setTimeout(() => finish(new StatusError('timeout')), opts.timeoutMs);

    socket.setNoDelay(true);
    socket.on('connect', () => socket.write(STATUS_REQUEST));
    socket.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > opts.maxBytes) return finish(new StatusError('too_large'));
      chunks.push(chunk);
      // Nie czekamy na zamknięcie, jeśli dostaliśmy już cały dokument.
      // Szukamy w końcówce poprzednich danych + nowym kawałku (znacznik może być pocięty na wiele części).
      const window = Buffer.concat([tail, chunk]);
      if (window.includes(END_TAG)) return finish(null, Buffer.concat(chunks, total));
      tail = window.subarray(Math.max(0, window.length - (END_TAG.length - 1)));
    });
    socket.on('end', () => finish(null, Buffer.concat(chunks, total)));
    socket.on('close', () => finish(null, Buffer.concat(chunks, total)));
    socket.on('error', (e: NodeJS.ErrnoException) => {
      const code = e.code === 'ECONNREFUSED' ? 'refused' : e.code === 'EHOSTUNREACH' || e.code === 'ENETUNREACH' ? 'unreachable' : 'socket_error';
      finish(new StatusError(code));
    });

    socket.connect({ host: ip, port, family: 4 });
  });
}
