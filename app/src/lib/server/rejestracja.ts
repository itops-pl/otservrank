/** Rejestracja jest otwarta tylko przy OTSR_REJESTRACJA=1 (plik compose.yml). */
export function rejestracjaOtwarta(): boolean {
	return process.env.OTSR_REJESTRACJA === '1';
}
