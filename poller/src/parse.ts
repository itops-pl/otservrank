// Bezpieczne odczytanie odpowiedzi statusu OT.
// Celowo NIE używamy pełnego parsera XML: dokument ma stały, płaski kształt,
// a własny odczyt nie rozwija encji (brak XXE i "bomb" typu billion laughs),
// nie śledzi DTD i ma ograniczone długości pól.

export class ParseError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
    this.name = 'ParseError';
  }
}

export interface StatusInfo {
  serverName: string | null;
  reportedIp: string | null;
  reportedPort: number | null;
  location: string | null;
  url: string | null;
  software: string | null;
  softwareVersion: string | null;
  client: string | null;
  uptimeSec: number | null;
  ownerName: string | null; // e-maila właściciela celowo nie odczytujemy (RODO)
  players: { online: number; unique: number | null; max: number | null; peak: number | null };
  monsters: number | null;
  npcs: number | null;
  rates: { experience: number | null; skill: number | null; loot: number | null; magic: number | null; spawn: number | null };
  map: { name: string | null; author: string | null; width: number | null; height: number | null };
  motd: string | null;
}

const MAX_DOC = 64 * 1024;
const MAX_INT = 1_000_000_000;

const NAMED: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|[a-z]{2,4});/g, (m, body: string) => {
    if (body[0] === '#') {
      const cp = body[1] === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return '';
      return String.fromCodePoint(cp);
    }
    return NAMED[body] ?? m;
  });
}

// Znaki niewidoczne lub mylące: sterujące (Cc), formatujące (Cf: kierunek tekstu, zero-width,
// miękki dywiz, znaczniki), prywatne (Co), nieprzypisane (Cn), separatory linii, wypełniacze
// Hangul i selektory wariantów.
const INVISIBLE = /[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Zl}\p{Zp}ᅟᅠㅤﾠ︀-️\u{e0100}-\u{e01ef}]/gu;

// Usuwa znaki niewidoczne, normalizuje do NFC, skleja białe znaki, przycina.
export function cleanText(raw: string | undefined, maxLen: number): string | null {
  if (raw === undefined) return null;
  const s = decodeEntities(raw)
    .normalize('NFC')
    .replace(INVISIBLE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (s.length === 0) return null;
  return Array.from(s).slice(0, maxLen).join('');
}

// Adres strony z odpowiedzi serwera: tylko http/https, bez danych logowania w adresie.
export function cleanUrl(raw: string | undefined): string | null {
  const s = cleanText(raw, 200);
  if (s === null || /\s/.test(s)) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (u.username || u.password) return null;
    return u.href.length <= 200 ? u.href : null;
  } catch {
    return null;
  }
}

export function toInt(raw: string | undefined, max: number = MAX_INT): number | null {
  if (raw === undefined) return null;
  const s = raw.trim();
  if (!/^\d{1,10}$/.test(s)) return null;
  const n = Number(s);
  return n <= max ? n : null;
}

// Mnożniki bywają ułamkowe (np. "1.5").
export function toRate(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const s = raw.trim();
  if (!/^\d{1,6}(\.\d{1,4})?$/.test(s)) return null;
  const n = Number(s);
  return n <= 100_000 ? n : null;
}

const ATTR = /([A-Za-z_][\w.-]{0,31})\s*=\s*(?:"([^"<]{0,2048})"|'([^'<]{0,2048})')/g;

function readAttrs(doc: string, element: string): Record<string, string> | null {
  // element pochodzi wyłącznie z listy stałych nazw poniżej
  const m = new RegExp(`<${element}[\\s/>]`).exec(doc);
  if (!m) return null;
  const from = m.index + element.length + 1;
  const end = doc.indexOf('>', from);
  if (end < 0 || end - from > 8192) return null;
  const out: Record<string, string> = Object.create(null);
  const body = doc.slice(from, end);
  if (body.includes('<')) return null;
  let a: RegExpExecArray | null;
  ATTR.lastIndex = 0;
  let count = 0;
  while ((a = ATTR.exec(body)) !== null && count < 32) {
    const key = a[1].toLowerCase();
    if (!(key in out)) out[key] = a[2] ?? a[3] ?? '';
    count++;
  }
  return out;
}

export function parseStatus(buf: Buffer): StatusInfo {
  if (buf.length === 0) throw new ParseError('empty');
  if (buf.length > MAX_DOC) throw new ParseError('too_large');
  const doc = buf.toString('utf8');
  const start = doc.indexOf('<');
  // Część silników poprzedza XML kilkoma bajtami nagłówka.
  if (start < 0 || start > 16) throw new ParseError('not_xml');
  if (/<!(DOCTYPE|ENTITY|\[CDATA\[)/i.test(doc)) throw new ParseError('forbidden_markup');
  if (!/<tsqp[\s>]/.test(doc)) throw new ParseError('not_status');

  const si = readAttrs(doc, 'serverinfo') ?? {};
  const owner = readAttrs(doc, 'owner') ?? {};
  const pl = readAttrs(doc, 'players');
  if (!pl) throw new ParseError('no_players');
  const online = toInt(pl.online, 1_000_000);
  if (online === null) throw new ParseError('bad_players');
  const monsters = readAttrs(doc, 'monsters') ?? {};
  const npcs = readAttrs(doc, 'npcs') ?? {};
  const rates = readAttrs(doc, 'rates') ?? {};
  const map = readAttrs(doc, 'map') ?? {};
  const motdMatch = /<motd>([^<]{0,4096})<\/motd>/.exec(doc);

  return {
    serverName: cleanText(si.servername, 64),
    reportedIp: cleanText(si.ip, 64),
    reportedPort: toInt(si.port, 65535),
    location: cleanText(si.location, 32),
    url: cleanUrl(si.url),
    software: cleanText(si.server, 32),
    softwareVersion: cleanText(si.version, 32),
    client: cleanText(si.client, 16),
    uptimeSec: toInt(si.uptime),
    ownerName: cleanText(owner.name, 64),
    players: {
      online,
      unique: toInt(pl.unique, 1_000_000),
      max: toInt(pl.max, 1_000_000),
      peak: toInt(pl.peak, 1_000_000),
    },
    monsters: toInt(monsters.total, 100_000_000),
    npcs: toInt(npcs.total, 10_000_000),
    rates: {
      experience: toRate(rates.experience),
      skill: toRate(rates.skill),
      loot: toRate(rates.loot),
      magic: toRate(rates.magic),
      spawn: toRate(rates.spawn),
    },
    map: {
      name: cleanText(map.name, 64),
      author: cleanText(map.author, 64),
      width: toInt(map.width, 100_000),
      height: toInt(map.height, 100_000),
    },
    motd: cleanText(motdMatch?.[1], 512),
  };
}

// Proste sygnały do późniejszej oceny wiarygodności (nie wyrok, tylko flagi).
export function sanityFlags(info: StatusInfo): string[] {
  const f: string[] = [];
  const { online, unique, max } = info.players;
  if (unique !== null && unique > online) f.push('unique_gt_online');
  if (max !== null && max > 0 && online > max * 1.1) f.push('online_gt_max');
  if (unique === null) f.push('no_unique');
  if (info.uptimeSec !== null && info.uptimeSec < 600 && online > 200) f.push('many_players_right_after_start');
  return f;
}
