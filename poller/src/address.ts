// Walidacja celu odpytywania: tylko publiczne IPv4, bezpieczne porty.
// Chroni przed SSRF (zapytania do sieci prywatnej, hosta, metadanych chmury)
// i przed użyciem listy jako skanera portów.

import { BlockList, isIP, isIPv4 } from 'node:net';
import { Resolver as DnsResolver } from 'node:dns/promises';

export class TargetError extends Error {
  code: string;
  constructor(code: string, message?: string) {
    super(message ?? code);
    this.code = code;
    this.name = 'TargetError';
  }
}

// Zakresy specjalnego przeznaczenia (IANA IPv4 Special-Purpose Address Registry).
const BLOCKED_V4: ReadonlyArray<readonly [string, number]> = [
  ['0.0.0.0', 8], // "ta sieć"
  ['10.0.0.0', 8], // prywatne
  ['100.64.0.0', 10], // CGNAT
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link-local, metadane chmury
  ['172.16.0.0', 12], // prywatne (w tym sieci Dockera)
  ['192.0.0.0', 24], // IETF
  ['192.0.2.0', 24], // TEST-NET-1
  ['192.88.99.0', 24], // 6to4 relay
  ['192.168.0.0', 16], // prywatne
  ['198.18.0.0', 15], // testy wydajności
  ['198.51.100.0', 24], // TEST-NET-2
  ['203.0.113.0', 24], // TEST-NET-3
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // zarezerwowane + broadcast
];

const blocked = new BlockList();
for (const [net, prefix] of BLOCKED_V4) blocked.addSubnet(net, prefix, 'ipv4');

// Porty typowych usług, których nigdy nie odpytujemy (nawet >= 1024).
export const DENIED_PORTS: ReadonlySet<number> = new Set([
  1080, 1433, 1521, 2049, 2375, 2376, 2379, 2380, 3000, 3306, 3389, 4369, 5000, 5432,
  5672, 5900, 5984, 6379, 6443, 8000, 8080, 8086, 8443, 8888, 9000, 9042, 9090, 9200,
  9300, 10250, 11211, 15672, 27017, 50070,
]);

export const MIN_PORT = 1024;
export const MAX_PORT = 65535;

export interface TargetPolicy {
  // Publiczne adresy tego hosta. Wolno je odpytać tylko na portach statusu,
  // żeby lista mogła pokazywać serwery z tego samego VPS (np. Runarię).
  selfIps: ReadonlySet<string>;
  selfAllowedPorts: ReadonlySet<number>;
}

// Polityka z SELF_IPS (adresy IPv4 hosta, po przecinku). Brak = błąd startu:
// bez tej listy poller mógłby odpytać inne porty tego VPS (np. port gry 7172).
export function policyFromEnv(env: Record<string, string | undefined> = process.env): TargetPolicy {
  const ips = (env.SELF_IPS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (ips.length === 0) throw new TargetError('policy_unset', 'SELF_IPS musi zawierać publiczne adresy tego hosta');
  for (const ip of ips) if (!isIPv4(ip)) throw new TargetError('policy_bad_ip', `SELF_IPS: ${ip}`);
  return { selfIps: new Set(ips), selfAllowedPorts: new Set([7171]) };
}

function assertPolicy(policy: TargetPolicy): void {
  if (!policy || policy.selfIps.size === 0) throw new TargetError('policy_unset');
}

export function isPublicIPv4(ip: string): boolean {
  return isIPv4(ip) && !blocked.check(ip, 'ipv4');
}

export function checkPort(port: number, ip: string, policy: TargetPolicy): void {
  if (!Number.isInteger(port) || port < MIN_PORT || port > MAX_PORT) {
    throw new TargetError('bad_port');
  }
  if (DENIED_PORTS.has(port)) throw new TargetError('denied_port');
  if (policy.selfIps.has(ip) && !policy.selfAllowedPorts.has(port)) {
    throw new TargetError('denied_self_port');
  }
}

const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const RESERVED_SUFFIXES = ['localhost', 'local', 'internal', 'lan', 'home', 'arpa', 'test', 'invalid', 'example'];

// Zwraca znormalizowaną nazwę hosta albo literał IPv4. Odrzuca IPv6, porty w nazwie,
// znaki spoza ASCII (IDN trzeba podać w punycode) i nazwy zastrzeżone.
export function normalizeHost(input: string): string {
  if (typeof input !== 'string') throw new TargetError('bad_host');
  let host = input.trim().toLowerCase();
  if (host.endsWith('.')) host = host.slice(0, -1);
  if (host.length === 0 || host.length > 253) throw new TargetError('bad_host');
  if (isIP(host) === 6 || host.includes(':') || host.includes('[')) throw new TargetError('ipv6_unsupported');
  if (isIPv4(host)) return host;
  const labels = host.split('.');
  if (labels.length < 2) throw new TargetError('bad_host');
  if (!labels.every((l) => LABEL.test(l))) throw new TargetError('bad_host');
  const tld = labels[labels.length - 1];
  if (/^\d+$/.test(tld)) throw new TargetError('bad_host'); // np. "127.1", "0x7f.1" w formie nazwy
  if (RESERVED_SUFFIXES.includes(tld)) throw new TargetError('reserved_host');
  return host;
}

export type Resolver = (host: string) => Promise<string[]>;

// c-ares z krótkim limitem czasu (nie zajmuje puli wątków jak getaddrinfo
// i nie czyta /etc/hosts, więc "localhost"-owe sztuczki odpadają).
const dnsResolver = new DnsResolver({ timeout: 2000, tries: 1 });
export const systemResolver: Resolver = (host) => dnsResolver.resolve4(host);

// Rozwiązuje host do jednego adresu IPv4, z którym potem łączymy się bezpośrednio
// (bez ponownego DNS, więc podmiana rekordu w trakcie nic nie da).
// Jeśli KTÓRYKOLWIEK zwrócony adres jest niepubliczny, odrzucamy całość.
export async function resolveTarget(
  hostInput: string,
  port: number,
  policy: TargetPolicy,
  resolver: Resolver = systemResolver,
  preferIp?: string | null,
): Promise<string> {
  assertPolicy(policy);
  const host = normalizeHost(hostInput);
  let addrs: string[];
  if (isIPv4(host)) {
    addrs = [host];
  } else {
    try {
      addrs = await resolver(host);
    } catch {
      throw new TargetError('dns_failed');
    }
  }
  if (addrs.length === 0) throw new TargetError('dns_empty');
  if (addrs.length > 16) addrs = addrs.slice(0, 16);
  for (const a of addrs) {
    if (!isPublicIPv4(a)) throw new TargetError('private_address');
  }
  // Przy kilku adresach (round-robin) trzymamy się zweryfikowanego, żeby wpis nie „skakał”.
  const ip = preferIp && addrs.includes(preferIp) ? preferIp : addrs[0];
  checkPort(port, ip, policy);
  return ip;
}
