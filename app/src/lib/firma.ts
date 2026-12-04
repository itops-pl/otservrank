// Dane usługodawcy i administratora danych. Pokazujemy je wyłącznie w regulaminie i polityce
// prywatności (wymóg prawa), nigdzie indziej na stronie ani w wiadomościach.
// Puste pola: dokumenty pokazują w ich miejscu informację, że dane zostaną uzupełnione.
export const FIRMA = {
	nazwa: '',
	adres: '',
	nip: '',
	regon: '',
	krs: ''
};

// Data wejścia w życie obecnej wersji dokumentów (zmieniamy przy każdej zmianie treści).
export const WERSJA_DOKUMENTOW = '2026-12-04';

export const daneFirmyGotowe = (): boolean => Boolean(FIRMA.nazwa && FIRMA.adres && FIRMA.nip);
