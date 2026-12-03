declare global {
	namespace App {
		interface Locals {
			lang: 'en' | 'pl';
			/** Zalogowane konto: undefined = jeszcze nie sprawdzano, null = gość. */
			konto?: { id: number; email: string; admin: boolean } | null;
		}
	}
}

export {};
