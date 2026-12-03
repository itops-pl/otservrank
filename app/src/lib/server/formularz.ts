// Sprawdzanie danych z formularza wpisu serwera. Reguły są takie same jak ograniczenia w bazie
// (db/migrations/001_init.sql), żeby błąd wracał do formularza, a nie kończył się błędem bazy.
import { JEZYKI, KRAJE, MAKS_OPIS, TYPY_MAPY, TYPY_PVP } from '#lib/wpis.ts';
import type { BladPola, DaneWpisu, PolaWpisu } from '#lib/wpis.ts';
import { normalizujHost, portDozwolony } from './adres.ts';

const tekst = (f: FormData, pole: string, maks: number): string => {
	const w = f.get(pole);
	return typeof w === 'string' ? w.slice(0, maks) : '';
};

/** Usuwa znaki sterujące i niewidoczne znaki kierunku pisma, skleja odstępy. */
export function czystaLinia(s: string): string {
	return s.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/gu, ' ').trim();
}

/** Tekst wielowierszowy: zostają tylko znaki nowej linii, najwyżej dwie puste linie z rzędu. */
export function czystyOpis(s: string): string {
	return s
		.replace(/\r\n?/g, '\n')
		.replace(/\t/g, ' ')
		.replace(/[^\P{Cc}\n]|[\p{Cf}\p{Zl}\p{Zp}]/gu, '')
		.replace(/[ \t]+\n/g, '\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}

export function slugZNazwy(nazwa: string): string {
	const s = nazwa
		.normalize('NFKD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/ł/g, 'l')
		.replace(/ø/g, 'o')
		.replace(/ß/g, 'ss')
		.replace(/æ/g, 'ae')
		.replace(/đ/g, 'd')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 48)
		.replace(/-+$/, '');
	return s || 'server';
}

const WWW = /^https:\/\/[A-Za-z0-9.-]+(:[0-9]{1,5})?(\/[^\s"'<>\\`]*)?$/;
// Adres strony tylko z widocznych znaków ASCII (inne trzeba zapisać procentowo).
const WIDOCZNE_ASCII = /^[\x21-\x7e]+$/;
// Litery, które nic nie rysują (np. „wypełniacze” hangul, pusty znak Braille'a).
const PUSTE_LITERY = /[\u115f\u1160\u2800\u3164\uffa0]/g;
const DISCORD = /^https:\/\/(discord\.gg|discord\.com\/invite)\/[A-Za-z0-9-]{2,32}$/;
const START = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export function polaZFormularza(f: FormData): PolaWpisu {
	return {
		name: tekst(f, 'name', 200),
		host: tekst(f, 'host', 300),
		port: tekst(f, 'port', 8),
		website: tekst(f, 'website', 300).trim(),
		discord: tekst(f, 'discord', 100).trim(),
		country: tekst(f, 'country', 4),
		languages: f
			.getAll('languages')
			.filter((x): x is string => typeof x === 'string')
			.slice(0, 20),
		pvp: tekst(f, 'pvp', 16),
		map: tekst(f, 'map', 16),
		android: f.get('android') === 'on',
		launch: tekst(f, 'launch', 20),
		description: tekst(f, 'description', MAKS_OPIS * 2)
	};
}

export interface WynikWpisu {
	dane: DaneWpisu;
	bledy: BladPola[];
}

/** Dane właściciela (wszystko poza adresem). */
export function sprawdzWpis(p: PolaWpisu, teraz = Date.now()): WynikWpisu {
	const bledy: BladPola[] = [];

	// Nazwa: jedna postać zapisu (NFKC), bez pustych liter, z co najmniej jedną literą albo cyfrą
	// i bez stosów znaków łączących (tzw. tekst „zalgo”).
	const name = czystaLinia(p.name.normalize('NFKC').replace(PUSTE_LITERY, ' '));
	const dl = Array.from(name).length;
	if (dl < 2 || dl > 64 || !/[\p{L}\p{N}]/u.test(name) || (name.match(/\p{M}/gu) ?? []).length > 6) bledy.push('nazwa');

	let website: string | null = null;
	if (p.website) {
		if (p.website.length <= 200 && WIDOCZNE_ASCII.test(p.website) && WWW.test(p.website)) website = p.website;
		else bledy.push('strona');
	}
	let discord: string | null = null;
	if (p.discord) {
		if (DISCORD.test(p.discord)) discord = p.discord;
		else bledy.push('discord');
	}
	let country: string | null = null;
	if (p.country) {
		if (KRAJE.includes(p.country)) country = p.country;
		else bledy.push('kraj');
	}
	const languages = JEZYKI.filter((j) => p.languages.includes(j)).slice(0, 8);
	const pvp = (TYPY_PVP as readonly string[]).includes(p.pvp) ? p.pvp : null;
	const map = (TYPY_MAPY as readonly string[]).includes(p.map) ? p.map : null;

	let launchAt: string | null = null;
	if (p.launch) {
		const m = START.exec(p.launch);
		const t = m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : NaN;
		// Data musi istnieć w kalendarzu (bez 31 lutego) i mieścić się w rozsądnym zakresie.
		const zgodna = m && !Number.isNaN(t) && new Date(t).toISOString().slice(0, 16) === p.launch;
		if (zgodna && t > Date.UTC(2000, 0, 1) && t < teraz + 2 * 365 * 86_400_000) launchAt = new Date(t).toISOString();
		else bledy.push('start');
	}

	let description: string | null = czystyOpis(p.description);
	if (Array.from(description).length > MAKS_OPIS) bledy.push('opis');
	if (!description) description = null;

	return { dane: { name, website, discord, country, languages: [...languages], pvp, map, android: p.android, launchAt, description }, bledy };
}

export interface WynikAdresu {
	host: string | null;
	port: number | null;
	bledy: BladPola[];
}

export function sprawdzAdres(p: PolaWpisu): WynikAdresu {
	const bledy: BladPola[] = [];
	const host = normalizujHost(p.host);
	if (!host) bledy.push('host');
	const port = /^\d{1,5}$/.test(p.port.trim()) ? Number(p.port.trim()) : NaN;
	const portOk = portDozwolony(port);
	if (!portOk) bledy.push('port');
	return { host, port: portOk ? port : null, bledy };
}
