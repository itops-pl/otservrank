<script lang="ts">
	import Firma from './Firma.svelte';
	import { WERSJA_DOKUMENTOW } from '#lib/firma.ts';
	import { KONTAKT } from '#lib/i18n.ts';
</script>

<h1>OTServRank terms of service</h1>
<p class="slaby">In force from {WERSJA_DOKUMENTOW}. The Polish version (<a href="/pl/terms">Regulamin</a>) is the binding one; this is a translation.</p>

<h2>1. Service provider</h2>
<p>otservrank.com (the “Service”) is run by:</p>
<Firma lang="en" />
<p>Contact for all matters, including authorities and reports of illegal content: <a href={'mailto:' + KONTAKT}>{KONTAKT}</a>. We answer in English and Polish.</p>
<p>The Service is an independent list of Open Tibia servers. It is not affiliated with CipSoft GmbH or the makers of Tibia and does not run any of the listed servers.</p>

<h2>2. Definitions</h2>
<ul>
	<li><b>User</b>: anyone using the Service.</li>
	<li><b>Account</b>: an account in the Service created with an e-mail address and password.</li>
	<li><b>Server owner</b>: a User with an Account who added a server entry and confirmed it with a code.</li>
	<li><b>Entry</b>: a server's page on the list with its description and measured data.</li>
	<li><b>Vote</b>: a vote for a server cast in the Service.</li>
</ul>

<h2>3. Services</h2>
<p>Free of charge, the Service offers:</p>
<ul>
	<li>browsing the server list, ranking and server pages (no Account needed),</li>
	<li>an Account, and adding and editing Entries,</li>
	<li>casting Votes (no Account needed).</li>
</ul>
<p>The agreement for using the Service without an Account lasts while you browse. The Account agreement is concluded for an indefinite period when the Account is created. Paid services, if introduced, will be described in a separate price list and in these terms before they become available.</p>

<h2>4. Technical requirements</h2>
<p>A current web browser is enough. Logging in needs one strictly necessary session cookie. Voting and some forms use Cloudflare Turnstile protection, which requires JavaScript.</p>

<h2>5. Account</h2>
<ul>
	<li>You must be at least 16 years old, or younger with a parent's or guardian's consent.</li>
	<li>One person, one Account. Accounts may not be created automatically or in bulk.</li>
	<li>Keep your password safe. The Account holder is responsible for actions taken with the Account unless they happened through no fault of theirs.</li>
	<li>You can delete your Account at any time by writing from its e-mail address to {KONTAKT}. We delete it, together with its Entries, within 14 days.</li>
</ul>

<h2>6. Entries</h2>
<ul>
	<li>You may only add a server you manage. Proof is a code placed in the server's welcome message (MOTD) or name.</li>
	<li>Entry data must be true. Faking player numbers, inflating results (e.g. with fake connections or altered status responses) and impersonating another server are forbidden.</li>
	<li>Entries must not contain illegal content, content infringing the rights of others (including copyright and trademarks), obscene or hateful content, adult content, or links to malware or scams.</li>
	<li>The Server owner grants the provider a free, non-exclusive licence to display the server's description, name and data in the Service and in materials about the Service while the Entry exists.</li>
	<li>An unconfirmed Entry is removed after 7 days.</li>
</ul>

<h2>7. Measurements and ranking</h2>
<p>Every few minutes the Service connects to the status port of listed servers and records the data they report (players, version, uptime). See <a href="/bot">/bot</a>. The ranking (the default order of the list) is based on unique players. The data comes from the servers and may be inaccurate; the Service guarantees neither a ranking position nor uninterrupted measurements. Votes are shown in a separate column and the list can be sorted by them, but they do not change the ranking position.</p>

<h2>8. Votes</h2>
<ul>
	<li>One Vote per server per day from one internet connection (an IPv4 address or an IPv6 /56 network). One IPv6 /32 network can give a server at most 50 Votes per day.</li>
	<li>We try not to count Votes from data centres, VPNs and proxies or Votes cast by bots. For this we use public lists of such networks and the Cloudflare Turnstile check; these measures are not perfect.</li>
	<li>Buying Votes, paying others to vote and any other artificial way of getting Votes is forbidden.</li>
	<li>Votes cast against these rules are removed. For repeated abuse we may hide a server's vote count or block the Entry.</li>
</ul>

<h2>9. Moderation and reports</h2>
<ul>
	<li>Illegal content or content breaking these terms can be reported to {KONTAKT}. A report should give the page address, a description of the problem, why the content is not allowed, and the reporter's details (not required for reports of certain crimes).</li>
	<li>We may remove or hide content and block an Entry or Account that breaks the law or these terms. We tell the person concerned about the decision and the reasons by e-mail to the Account address, unless the law forbids it.</li>
	<li>You can appeal a decision within 6 months by writing to {KONTAKT}. Appeals are handled by a person, not automatically.</li>
	<li>Some decisions are automatic: not counting Votes from data centres and VPNs, the daily Vote limits, and removing unconfirmed Entries.</li>
</ul>

<h2>10. Liability</h2>
<p>Listed servers are run by people independent of the provider. The provider is not responsible for their operation, content, game rules, in-game payments, or the websites Entries link to. We try to keep the Service running without interruptions, but technical breaks and failures can happen. Nothing in this section limits consumer rights under mandatory law.</p>

<h2>11. Complaints</h2>
<p>Send complaints about the Service to {KONTAKT}. We answer within 14 days.</p>

<h2>12. Changes</h2>
<p>We may change these terms for important reasons (changes in law, new features, security). We announce changes on the website at least 14 days before they take effect. If you do not accept a change, you can delete your Account before that date.</p>

<h2>13. Final provisions</h2>
<p>Polish law applies. Consumers keep the protection given by the law of their country of residence. How we process personal data is described in the <a href="/privacy">privacy policy</a>.</p>
