// Hasła: scrypt z biblioteki standardowej Node (bez dodatkowych zależności).
// Parametry N=2^15, r=8, p=3 to jeden z zestawów zalecanych przez OWASP (ok. 32 MB pamięci na liczenie).
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const LOG_N = 15;
const R = 8;
const P = 3;
const DLUGOSC = 32;

export class Zajete extends Error {}

// Liczenie skrótu jest celowo kosztowne (ok. 32 MB i ułamek sekundy procesora), więc jedno naraz
// i krótka kolejka. Kontener ma jeden procesor i 256 MB: dwa naraz nie byłyby szybsze, a zabrałyby pamięć.
let czynne = 0;
const kolejka: (() => void)[] = [];
const MAKS_CZEKAJACYCH = 16;

async function zLimitem<T>(praca: () => Promise<T>): Promise<T> {
	if (czynne >= 1) {
		if (kolejka.length >= MAKS_CZEKAJACYCH) throw new Zajete('za dużo haseł w kolejce');
		await new Promise<void>((dalej) => kolejka.push(dalej));
	}
	czynne++;
	try {
		return await praca();
	} finally {
		czynne--;
		kolejka.shift()?.();
	}
}

function licz(haslo: string, sol: Buffer, logN: number, r: number, p: number): Promise<Buffer> {
	return new Promise((ok, zle) => {
		scrypt(haslo.normalize('NFKC'), sol, DLUGOSC, { N: 2 ** logN, r, p, maxmem: 256 * 2 ** logN * r }, (e, klucz) =>
			e ? zle(e) : ok(klucz)
		);
	});
}

/** Skrót do zapisania w bazie: „s1$15$8$3$sól$skrót”. */
export async function skrotHasla(haslo: string): Promise<string> {
	const sol = randomBytes(16);
	const klucz = await zLimitem(() => licz(haslo, sol, LOG_N, R, P));
	return ['s1', LOG_N, R, P, sol.toString('base64url'), klucz.toString('base64url')].join('$');
}

export async function hasloPasuje(haslo: string, zapisany: string): Promise<boolean> {
	const cz = zapisany.split('$');
	if (cz.length !== 6 || cz[0] !== 's1') return false;
	const logN = Number(cz[1]);
	const r = Number(cz[2]);
	const p = Number(cz[3]);
	if (!(logN >= 14 && logN <= 17) || r !== 8 || !(p >= 1 && p <= 5)) return false;
	const sol = Buffer.from(cz[4], 'base64url');
	const wzor = Buffer.from(cz[5], 'base64url');
	if (sol.length < 8 || wzor.length !== DLUGOSC) return false;
	const klucz = await zLimitem(() => licz(haslo, sol, logN, r, p));
	return timingSafeEqual(klucz, wzor);
}

let atrapa: Promise<string> | null = null;

/** Liczenie „na pusto”, gdy konta nie ma: odpowiedź trwa tyle samo, co przy istniejącym koncie. */
export async function udawajSprawdzenie(haslo: string): Promise<void> {
	atrapa ??= skrotHasla(randomBytes(18).toString('base64url'));
	let wzor: string;
	try {
		wzor = await atrapa;
	} catch (e) {
		atrapa = null;
		throw e;
	}
	await hasloPasuje(haslo, wzor);
}
