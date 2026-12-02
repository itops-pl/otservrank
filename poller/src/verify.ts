// Weryfikacja właściciela: kod wpisany w MOTD (albo nazwę serwera) w config.lua.
// Udowadnia kontrolę nad samym serwerem gry, nie tylko nad stroną.

import { randomBytes } from 'node:crypto';
import type { StatusInfo } from './parse.ts';

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'; // bez mylących znaków
export const TOKEN_PREFIX = 'otservrank-';

export function newVerificationToken(): string {
  const bytes = randomBytes(12);
  let s = '';
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return TOKEN_PREFIX + s;
}

export function isValidTokenFormat(token: string): boolean {
  return new RegExp(`^${TOKEN_PREFIX}[${ALPHABET}]{12}$`).test(token);
}

export function hasVerificationToken(info: StatusInfo, token: string): boolean {
  if (!isValidTokenFormat(token)) return false;
  const haystacks = [info.motd, info.serverName].filter((x): x is string => typeof x === 'string');
  return haystacks.some((h) => h.toLowerCase().includes(token));
}
