<script lang="ts">
	import Firma from './Firma.svelte';
	import { WERSJA_DOKUMENTOW } from '#lib/firma.ts';
	import { KONTAKT } from '#lib/i18n.ts';
</script>

<h1>Polityka prywatności</h1>
<p class="slaby">Obowiązuje od {WERSJA_DOKUMENTOW}.</p>

<h2>1. Administrator danych</h2>
<p>Administratorem danych osobowych przetwarzanych w serwisie otservrank.com jest:</p>
<Firma lang="pl" />
<p>We wszystkich sprawach dotyczących danych pisz na <a href={'mailto:' + KONTAKT}>{KONTAKT}</a>.</p>

<h2>2. Jakie dane, po co i na jakiej podstawie</h2>
<table class="tabela-tekst">
	<thead><tr><th>Sytuacja</th><th>Dane</th><th>Cel i podstawa (RODO)</th><th>Jak długo</th></tr></thead>
	<tbody>
		<tr>
			<td>Każda wizyta</td>
			<td>adres IP, data i godzina, adres strony, przeglądarka (logi serwera; zapytań z głosami nie zapisujemy)</td>
			<td>bezpieczeństwo i ochrona przed atakami, art. 6 ust. 1 lit. f</td>
			<td>14 dni</td>
		</tr>
		<tr>
			<td>Konto</td>
			<td>adres e-mail, hasło w postaci nieodwracalnego skrótu, adres IP przy zakładaniu, daty logowań, data akceptacji regulaminu</td>
			<td>prowadzenie Konta, art. 6 ust. 1 lit. b; ochrona przed nadużyciami, art. 6 ust. 1 lit. f</td>
			<td>do usunięcia Konta</td>
		</tr>
		<tr>
			<td>Dziennik zdarzeń</td>
			<td>rodzaj działania (logowanie, dodanie wpisu itp.), adres IP, czas</td>
			<td>bezpieczeństwo Kont i wyjaśnianie nadużyć, art. 6 ust. 1 lit. f</td>
			<td>90 dni</td>
		</tr>
		<tr>
			<td>Wpis serwera</td>
			<td>dane serwera podane przez Właściciela; są publiczne</td>
			<td>prowadzenie listy, art. 6 ust. 1 lit. b</td>
			<td>do usunięcia Wpisu</td>
		</tr>
		<tr>
			<td>Głosowanie</td>
			<td>pseudonimizowany identyfikator łącza: skrót adresu IP z tajnym kluczem (dla IPv6 skrót sieci /56) oraz skrót szerszej sieci IPv6 /32. Samego adresu nie przechowujemy, ale znając klucz, moglibyśmy sprawdzić, czy dany adres głosował. Do tego czas i serwer, na który oddano głos</td>
			<td>jeden głos na dobę, limity głosów i ochrona przed oszustwami, art. 6 ust. 1 lit. f</td>
			<td>48 godzin; dalej tylko liczba głosów bez danych osobowych</td>
		</tr>
		<tr>
			<td>Kontakt e-mail</td>
			<td>adres e-mail i treść wiadomości</td>
			<td>odpowiedź i obsługa zgłoszeń, art. 6 ust. 1 lit. f</td>
			<td>do 3 lat (okres przedawnienia roszczeń)</td>
		</tr>
	</tbody>
</table>
<p>Podanie danych jest dobrowolne, ale bez adresu e-mail nie da się założyć Konta. Nie podejmujemy decyzji wywołujących wobec Ciebie skutki prawne wyłącznie automatycznie. Automatycznie działa jedynie nieliczenie głosów z serwerowni i sieci VPN (adres sprawdzamy na publicznych listach takich sieci) oraz dzienne limity głosów z łącza i z sieci.</p>

<h2>3. Komu przekazujemy dane</h2>
<ul>
	<li><b>OVHcloud</b> (centrum danych w UE): serwer, na którym działa Serwis.</li>
	<li><b>Cloudflare</b>: pośredniczy w ruchu do Serwisu i chroni przed atakami; obsługuje też zabezpieczenie Turnstile przy głosowaniu i formularzach. Cloudflare może przetwarzać dane poza Europejskim Obszarem Gospodarczym; przekazanie opiera się na decyzji Komisji Europejskiej o odpowiednim stopniu ochrony (EU-US Data Privacy Framework) i standardowych klauzulach umownych.</li>
	<li><b>Backblaze</b> (centrum danych w UE): kopie zapasowe bazy, szyfrowane przed wysłaniem.</li>
</ul>
<p>Nie sprzedajemy danych i nie korzystamy z reklam śledzących ani zewnętrznych statystyk odwiedzin. Dane możemy przekazać organom państwowym tylko wtedy, gdy wymaga tego prawo.</p>

<h2>4. Ciasteczka</h2>
<p>Używamy tylko ciasteczek niezbędnych:</p>
<ul>
	<li><code>__Host-otsr</code>: sesja po zalogowaniu (do 30 dni od ostatniej wizyty),</li>
	<li>ciasteczka Cloudflare służące bezpieczeństwu (np. <code>__cf_bm</code>, <code>cf_clearance</code>) i Turnstile.</li>
</ul>
<p>Ciasteczka niezbędne nie wymagają zgody. Możesz je usunąć w przeglądarce; bez nich nie da się zalogować.</p>

<h2>5. Twoje prawa</h2>
<p>Masz prawo do dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania, przeniesienia oraz sprzeciwu wobec przetwarzania opartego na art. 6 ust. 1 lit. f. Napisz na {KONTAKT}; odpowiemy w ciągu miesiąca. Możesz też złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych (ul. Stawki 2, 00-193 Warszawa, uodo.gov.pl).</p>

<h2>6. Bezpieczeństwo</h2>
<p>Połączenia są szyfrowane (HTTPS). Hasła przechowujemy wyłącznie jako skróty scrypt, sesje jako skróty losowych identyfikatorów. Dostęp do serwera mają tylko upoważnione osoby.</p>

<h2>7. Zmiany</h2>
<p>O zmianach tej polityki informujemy na stronie. Aktualna wersja jest zawsze pod tym adresem.</p>
