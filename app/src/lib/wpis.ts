// Stałe formularza wpisu serwera, wspólne dla stron i sprawdzania danych.
export const TYPY_PVP = ['pvp', 'no_pvp', 'pvp_enforced', 'war', 'fun', 'other'] as const;
export const TYPY_MAPY = ['real', 'custom', 'evo', 'other'] as const;
export const JEZYKI = ['en', 'pt', 'es', 'pl', 'de', 'sv', 'nl', 'fr', 'it', 'tr', 'ru', 'id', 'fil', 'ar'] as const;
export const MAKS_OPIS = 4000;

// ISO 3166-1 alpha-2 (bez terytoriów niezamieszkanych).
export const KRAJE = (
	'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ ' +
	'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM ' +
	'FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM ' +
	'JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO ' +
	'MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT ' +
	'PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL ' +
	'TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'
).split(' ');

/** Dane wpisu w postaci przyjmowanej przez bazę. */
export interface DaneWpisu {
	name: string;
	website: string | null;
	discord: string | null;
	country: string | null;
	languages: string[];
	pvp: string | null;
	map: string | null;
	android: boolean;
	launchAt: string | null;
	description: string | null;
}

/** Wartości pól tak, jak wracają do formularza po błędzie (same teksty). */
export interface PolaWpisu {
	name: string;
	host: string;
	port: string;
	website: string;
	discord: string;
	country: string;
	languages: string[];
	pvp: string;
	map: string;
	android: boolean;
	launch: string;
	description: string;
}

export type BladPola = 'nazwa' | 'host' | 'port' | 'strona' | 'discord' | 'kraj' | 'start' | 'opis';
