export type Lang = 'en' | 'pl';

/** Serwer w postaci używanej przez strony (dane z tabel servers i server_state). */
export interface Serwer {
	id: number;
	slug: string;
	name: string;
	host: string;
	port: number;
	country: string | null;
	languages: string[];
	pvp: string | null;
	map: string | null;
	android: boolean;
	launchAt: number | null;
	verifiedAt: number;
	online: number | null;
	unique: number | null;
	/** Liczba do rankingu: unikalni gracze, a gdy serwer ich nie podaje, liczba postaci. */
	players: number;
	/** true, gdy serwer nie podaje unikalnych graczy i liczymy postaci. */
	bezUnikalnych: boolean;
	max: number | null;
	peak: number | null;
	uptimeSec: number | null;
	version: string | null;
	versionGroup: string | null;
	software: string | null;
	exp: number | null;
	rates: Record<string, number>;
	lastOkAt: number | null;
	isOnline: boolean;
	/** Dostępność z ostatnich 7 dni, 0..1. */
	uptime7d: number | null;
	/** Głosy z ostatnich 30 dni (odświeżane co 10 minut). */
	votes30d: number;
	/** Zmiana liczby graczy względem pomiaru sprzed 24 godzin. */
	delta24h: number | null;
	/** Miejsce w rankingu ogólnym (tylko serwery online). */
	rank: number | null;
}

export interface Punkt {
	t: number;
	/** Średnia liczba graczy w przedziale; null, gdy serwer nie odpowiadał. */
	v: number | null;
	/** Część udanych pomiarów w przedziale, 0..1. */
	u: number;
}

export type Zakres = '24h' | '7d' | '30d' | '1y';
