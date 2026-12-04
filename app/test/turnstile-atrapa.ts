// Udawany serwer weryfikacji Turnstile dla testów (sieć testowa nie ma internetu).
// Token „dobry-vote” / „dobry-register” przechodzi z odpowiednią akcją, „inna-domena” ma złą domenę,
// każdy inny jest odrzucany. Zły klucz tajny daje błąd konfiguracji.
import { createServer } from 'node:http';

const SEKRET = process.env.SEKRET ?? '';
createServer((req, res) => {
	let cialo = '';
	req.on('data', (c) => (cialo += c));
	req.on('end', () => {
		const p = new URLSearchParams(cialo);
		let odp: Record<string, unknown>;
		const token = p.get('response') ?? '';
		if (req.method !== 'POST' || req.url !== '/siteverify') odp = { success: false, 'error-codes': ['bad-request'] };
		else if (p.get('secret') !== SEKRET) odp = { success: false, 'error-codes': ['invalid-input-secret'] };
		else if (token.startsWith('dobry-')) odp = { success: true, hostname: 'otservrank.com', action: token.slice(6) };
		else if (token === 'inna-domena') odp = { success: true, hostname: 'zly.example', action: 'vote' };
		else odp = { success: false, 'error-codes': ['invalid-input-response'] };
		res.writeHead(200, { 'content-type': 'application/json' });
		res.end(JSON.stringify(odp));
	});
}).listen(8080, '0.0.0.0');
