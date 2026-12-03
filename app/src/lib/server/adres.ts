// Sprawdzenie adresu serwera podanego w formularzu. Te same reguły co w pollerze
// (poller/src/address.ts): tylko publiczne IPv4 albo nazwa hosta, bezpieczne porty.
// Strona nie rozwiązuje nazw i z nikim się nie łączy: robi to poller, który sprawdza adres jeszcze raz.
import { BlockList, isIP, isIPv4 } from 'node:net';

const ZABLOKOWANE: ReadonlyArray<readonly [string, number]> = [
	['0.0.0.0', 8],
	['10.0.0.0', 8],
	['100.64.0.0', 10],
	['127.0.0.0', 8],
	['169.254.0.0', 16],
	['172.16.0.0', 12],
	['192.0.0.0', 24],
	['192.0.2.0', 24],
	['192.88.99.0', 24],
	['192.168.0.0', 16],
	['198.18.0.0', 15],
	['198.51.100.0', 24],
	['203.0.113.0', 24],
	['224.0.0.0', 4],
	['240.0.0.0', 4]
];
const blokada = new BlockList();
for (const [siec, maska] of ZABLOKOWANE) blokada.addSubnet(siec, maska, 'ipv4');

const ZAKAZANE_PORTY: ReadonlySet<number> = new Set([
	1080, 1433, 1521, 2049, 2375, 2376, 2379, 2380, 3000, 3306, 3389, 4369, 5000, 5432, 5672, 5900, 5984, 6379,
	6443, 8000, 8080, 8086, 8443, 8888, 9000, 9042, 9090, 9200, 9300, 10250, 11211, 15672, 27017, 50070
]);

const ETYKIETA = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const ZASTRZEZONE = ['localhost', 'local', 'internal', 'lan', 'home', 'arpa', 'test', 'invalid', 'example'];

/** Nazwa hosta małymi literami albo publiczny adres IPv4. null, gdy adres jest niedopuszczalny. */
export function normalizujHost(wejscie: string): string | null {
	let host = wejscie.trim().toLowerCase();
	if (host.endsWith('.')) host = host.slice(0, -1);
	if (host.length === 0 || host.length > 253) return null;
	if (isIP(host) === 6 || /[:\[\]/@\s]/.test(host)) return null;
	if (isIPv4(host)) return blokada.check(host, 'ipv4') ? null : host;
	const czesci = host.split('.');
	if (czesci.length < 2 || !czesci.every((c) => ETYKIETA.test(c))) return null;
	const tld = czesci[czesci.length - 1];
	if (/^\d+$/.test(tld)) return null;
	if (ZASTRZEZONE.includes(tld)) return null;
	return host;
}

export function portDozwolony(port: number): boolean {
	return Number.isInteger(port) && port >= 1024 && port <= 65535 && !ZAKAZANE_PORTY.has(port);
}
