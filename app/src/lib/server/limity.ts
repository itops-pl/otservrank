// Liczniki prób w pamięci procesu (jedna kopia strony, więc wystarczy). Po restarcie startują od zera.

/** Licznik zdarzeń w przesuwanym oknie czasu, osobno dla każdego klucza. */
export class Licznik {
	private readonly dane = new Map<string, number[]>();
	private readonly okno: number;
	private readonly maksKluczy: number;
	private readonly maksNaKlucz: number;

	/** maksNaKlucz musi być większe od najwyższego limitu sprawdzanego tym licznikiem. */
	constructor(oknoMs: number, maksKluczy = 20_000, maksNaKlucz = 200) {
		this.okno = oknoMs;
		this.maksKluczy = maksKluczy;
		this.maksNaKlucz = maksNaKlucz;
	}

	/** Liczba zdarzeń dla klucza w oknie. */
	ile(klucz: string, teraz = Date.now()): number {
		const t = this.dane.get(klucz);
		if (!t) return 0;
		const od = teraz - this.okno;
		let i = 0;
		while (i < t.length && t[i] <= od) i++;
		if (i > 0) t.splice(0, i);
		if (t.length === 0) this.dane.delete(klucz);
		return t.length;
	}

	dodaj(klucz: string, teraz = Date.now()): void {
		this.ile(klucz, teraz);
		const t = this.dane.get(klucz) ?? [];
		t.push(teraz);
		// Nie rośnie bez końca: pamiętamy tylko ostatnie zdarzenia na klucz.
		if (t.length > this.maksNaKlucz) t.shift();
		// Ponowne wstawienie przesuwa klucz na koniec, więc najstarsze nieużywane wypadają pierwsze.
		this.dane.delete(klucz);
		this.dane.set(klucz, t);
		if (this.dane.size > this.maksKluczy) {
			const pierwszy = this.dane.keys().next().value;
			if (pierwszy !== undefined) this.dane.delete(pierwszy);
		}
	}

	wyczysc(klucz: string): void {
		this.dane.delete(klucz);
	}
}

const MIN = 60_000;

// Nieudane logowania.
export const bledyLogowaniaIp = new Licznik(15 * MIN);
export const bledyLogowaniaPara = new Licznik(15 * MIN);
export const bledyLogowaniaEmail = new Licznik(60 * MIN);
export const LIMIT_IP = 30;
export const LIMIT_PARA = 8;
export const LIMIT_EMAIL = 100;

// Wszystkie próby logowania i rejestracji razem (ochrona przed zalewem z wielu adresów).
export const LIMIT_PROB_NA_MINUTE = 300;
export const wszystkieProby = new Licznik(MIN, 4, LIMIT_PROB_NA_MINUTE + 1);

// Wszystkie próby logowania z jednego adresu (także udane), żeby nikt nie mnożył sesji i wpisów dziennika.
export const logowaniaZAdresu = new Licznik(60 * MIN);
export const LIMIT_LOGOWAN_Z_ADRESU = 60;

// Próby założenia konta z jednego adresu na dobę (liczone przed kosztownym skrótem hasła).
export const rejestracjeZAdresu = new Licznik(24 * 60 * MIN);
export const LIMIT_REJESTRACJI_Z_ADRESU = 8;

// Nowe konta w całym serwisie na godzinę.
export const LIMIT_KONT_NA_GODZINE = Math.min(5000, Math.max(1, Number(process.env.OTSR_KONTA_NA_GODZINE) || 30));
export const noweKonta = new Licznik(60 * MIN, 4, LIMIT_KONT_NA_GODZINE + 1);

// Głosowanie: próby wysłania głosu z jednego adresu na godzinę (każda kosztuje zapytanie do Cloudflare)
// i wszystkie próby w serwisie na minutę.
export const probyGlosu = new Licznik(60 * MIN, 20_000, 61);
export const LIMIT_PROB_GLOSU = 60;
export const wszystkieGlosy = new Licznik(MIN, 4, 1201);
export const LIMIT_GLOSOW_NA_MINUTE = 1200;
