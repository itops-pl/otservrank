<script lang="ts">
	import Firma from './Firma.svelte';
	import { WERSJA_DOKUMENTOW } from '#lib/firma.ts';
	import { KONTAKT } from '#lib/i18n.ts';
</script>

<h1>Privacy policy</h1>
<p class="slaby">In force from {WERSJA_DOKUMENTOW}. The Polish version (<a href="/pl/privacy">Polityka prywatności</a>) is the binding one; this is a translation.</p>

<h2>1. Controller</h2>
<p>The controller of personal data processed on otservrank.com is:</p>
<Firma lang="en" />
<p>For anything about your data, write to <a href={'mailto:' + KONTAKT}>{KONTAKT}</a>.</p>

<h2>2. What data, why, and on what legal basis</h2>
<table class="tabela-tekst">
	<thead><tr><th>When</th><th>Data</th><th>Purpose and basis (GDPR)</th><th>How long</th></tr></thead>
	<tbody>
		<tr>
			<td>Every visit</td>
			<td>IP address, date and time, page address, browser (server logs; voting requests are not logged)</td>
			<td>security and protection against attacks, Art. 6(1)(f)</td>
			<td>14 days</td>
		</tr>
		<tr>
			<td>Account</td>
			<td>e-mail address, password as a one-way hash, IP address at sign-up, login dates, date the terms were accepted</td>
			<td>running the Account, Art. 6(1)(b); preventing abuse, Art. 6(1)(f)</td>
			<td>until the Account is deleted</td>
		</tr>
		<tr>
			<td>Event log</td>
			<td>type of action (login, adding an entry etc.), IP address, time</td>
			<td>Account security and investigating abuse, Art. 6(1)(f)</td>
			<td>90 days</td>
		</tr>
		<tr>
			<td>Server entry</td>
			<td>server data provided by the owner; it is public</td>
			<td>running the list, Art. 6(1)(b)</td>
			<td>until the entry is deleted</td>
		</tr>
		<tr>
			<td>Voting</td>
			<td>a pseudonymised identifier of the connection: a keyed hash of the IP address (for IPv6, of the /56 network) and of the wider IPv6 /32 network. We do not store the address itself, but because we hold the key we could check whether a given address voted. Also the time and the server voted for</td>
			<td>one vote per day, vote limits and fraud prevention, Art. 6(1)(f)</td>
			<td>48 hours; after that only vote counts without personal data</td>
		</tr>
		<tr>
			<td>E-mail contact</td>
			<td>e-mail address and message</td>
			<td>replying and handling reports, Art. 6(1)(f)</td>
			<td>up to 3 years (limitation period for claims)</td>
		</tr>
	</tbody>
</table>
<p>Providing data is voluntary, but an Account cannot be created without an e-mail address. We make no decisions with legal effects about you solely by automated means. The only automated steps are not counting votes from data centres and VPNs (the address is checked against public lists of such networks) and the daily vote limits per connection and network.</p>

<h2>3. Who receives data</h2>
<ul>
	<li><b>OVHcloud</b> (EU data centre): the server the Service runs on.</li>
	<li><b>Cloudflare</b>: proxies traffic to the Service and protects it from attacks; also provides Turnstile protection for voting and forms. Cloudflare may process data outside the European Economic Area; transfers rely on the European Commission adequacy decision (EU-US Data Privacy Framework) and standard contractual clauses.</li>
	<li><b>Backblaze</b> (EU data centre): database backups, encrypted before upload.</li>
</ul>
<p>We do not sell data and use no tracking ads or third-party visitor analytics. We disclose data to public authorities only when the law requires it.</p>

<h2>4. Cookies</h2>
<p>We only use strictly necessary cookies:</p>
<ul>
	<li><code>__Host-otsr</code>: your session after logging in (up to 30 days after your last visit),</li>
	<li>Cloudflare security cookies (e.g. <code>__cf_bm</code>, <code>cf_clearance</code>) and Turnstile.</li>
</ul>
<p>Strictly necessary cookies do not require consent. You can delete them in your browser; without them you cannot log in.</p>

<h2>5. Your rights</h2>
<p>You have the right to access, rectify and erase your data, restrict processing, data portability, and to object to processing based on Art. 6(1)(f). Write to {KONTAKT}; we answer within one month. You can also complain to the Polish supervisory authority, the President of the Personal Data Protection Office (UODO, ul. Stawki 2, 00-193 Warsaw, uodo.gov.pl), or to the authority in your country.</p>

<h2>6. Security</h2>
<p>Connections are encrypted (HTTPS). Passwords are stored only as scrypt hashes and sessions as hashes of random identifiers. Only authorised people have access to the server.</p>

<h2>7. Changes</h2>
<p>We announce changes to this policy on the website. The current version is always at this address.</p>
