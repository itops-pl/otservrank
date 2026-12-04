<script lang="ts">
	import Firma from './Firma.svelte';
	import { WERSJA_DOKUMENTOW } from '#lib/firma.ts';
	import { KONTAKT } from '#lib/i18n.ts';
</script>

<h1>Regulamin serwisu OTServRank</h1>
<p class="slaby">Obowiązuje od {WERSJA_DOKUMENTOW}.</p>

<h2>§ 1. Usługodawca</h2>
<p>Serwis otservrank.com (dalej „Serwis”) prowadzi:</p>
<Firma lang="pl" />
<p>Kontakt we wszystkich sprawach, także dla organów państwowych i zgłoszeń nielegalnych treści: <a href={'mailto:' + KONTAKT}>{KONTAKT}</a>. Odpowiadamy po polsku i po angielsku.</p>
<p>Serwis jest niezależną listą serwerów Open Tibia. Nie jest związany z firmą CipSoft GmbH ani z twórcami gry Tibia i nie prowadzi żadnego z serwerów pokazanych na liście.</p>

<h2>§ 2. Pojęcia</h2>
<ul>
	<li><b>Użytkownik</b>: każda osoba korzystająca z Serwisu.</li>
	<li><b>Konto</b>: konto w Serwisie zakładane adresem e-mail i hasłem.</li>
	<li><b>Właściciel serwera</b>: Użytkownik z Kontem, który dodał wpis serwera i potwierdził go kodem.</li>
	<li><b>Wpis</b>: strona serwera na liście razem z jego opisem i danymi z pomiarów.</li>
	<li><b>Głos</b>: oddanie głosu na serwer w Serwisie.</li>
</ul>

<h2>§ 3. Usługi</h2>
<p>Serwis bezpłatnie udostępnia:</p>
<ul>
	<li>przeglądanie listy i rankingu serwerów oraz ich stron (bez Konta),</li>
	<li>Konto oraz dodawanie i edycję Wpisów,</li>
	<li>oddawanie Głosów (bez Konta).</li>
</ul>
<p>Umowa o korzystanie z Serwisu bez Konta trwa przez czas przeglądania. Umowa o prowadzenie Konta zawierana jest na czas nieokreślony z chwilą jego założenia. Płatne usługi, jeśli zostaną wprowadzone, będą opisane w osobnym cenniku i w tym regulaminie przed ich udostępnieniem.</p>

<h2>§ 4. Wymagania techniczne</h2>
<p>Do korzystania z Serwisu wystarczy aktualna przeglądarka internetowa. Do zalogowania potrzebne jest jedno niezbędne ciasteczko sesji. Głosowanie i niektóre formularze korzystają z zabezpieczenia Cloudflare Turnstile, które wymaga włączonej obsługi JavaScriptu.</p>

<h2>§ 5. Konto</h2>
<ul>
	<li>Konto może założyć osoba, która ukończyła 16 lat, albo młodsza za zgodą rodzica lub opiekuna.</li>
	<li>Jedna osoba zakłada jedno Konto. Nie wolno zakładać Kont automatycznie ani hurtowo.</li>
	<li>Hasło trzeba chronić. Za działania wykonane na Koncie odpowiada jego posiadacz, chyba że doszło do nich bez jego winy.</li>
	<li>Konto można w każdej chwili usunąć, pisząc z adresu e-mail Konta na {KONTAKT}. Usuwamy je w ciągu 14 dni razem z Wpisami.</li>
</ul>

<h2>§ 6. Wpisy</h2>
<ul>
	<li>Dodać można tylko serwer, którym się zarządza. Potwierdzeniem jest kod wpisany w wiadomość powitalną (MOTD) lub nazwę serwera.</li>
	<li>Dane we Wpisie muszą być prawdziwe. Zabronione jest podawanie fałszywych liczb graczy, sztuczne zawyżanie wyników (np. przez fałszywe połączenia albo zmienione odpowiedzi statusu) i podszywanie się pod inny serwer.</li>
	<li>We Wpisie nie wolno umieszczać treści niezgodnych z prawem, naruszających prawa innych osób (w tym autorskie i do znaków towarowych), wulgarnych, nawołujących do nienawiści, treści dla dorosłych ani linków do złośliwego oprogramowania i oszustw.</li>
	<li>Właściciel serwera udziela Usługodawcy nieodpłatnej, niewyłącznej licencji na wyświetlanie opisu, nazwy i danych serwera w Serwisie i w materiałach o Serwisie przez czas istnienia Wpisu.</li>
	<li>Wpis niepotwierdzony znika po 7 dniach.</li>
</ul>

<h2>§ 7. Pomiary i ranking</h2>
<p>Serwis co kilka minut łączy się z portem statusu serwerów na liście i zapisuje podane przez nie dane (liczba graczy, wersja, czas działania). Zasady opisuje strona <a href="/bot">/bot</a>. Ranking (domyślna kolejność listy) ustalamy według liczby unikalnych graczy. Dane pochodzą od serwerów i mogą być niedokładne; Serwis nie gwarantuje miejsca w rankingu ani ciągłości pomiarów. Głosy pokazujemy w osobnej kolumnie i można według nich posortować listę, ale nie zmieniają miejsca w rankingu.</p>

<h2>§ 8. Głosy</h2>
<ul>
	<li>Z jednego łącza (adres IPv4 albo sieć IPv6 /56) można oddać jeden Głos na dany serwer na dobę. Z jednej sieci IPv6 /32 serwer dostaje najwyżej 50 Głosów na dobę.</li>
	<li>Staramy się nie liczyć Głosów z serwerowni, sieci VPN i serwerów pośredniczących ani Głosów oddanych przez automaty. Służą do tego publiczne listy takich sieci i zabezpieczenie Cloudflare Turnstile; nie są one doskonałe.</li>
	<li>Zabronione jest kupowanie Głosów, zlecanie ich innym za pieniądze i każde inne sztuczne ich pozyskiwanie.</li>
	<li>Głosy oddane wbrew tym zasadom usuwamy. Przy powtarzających się nadużyciach możemy ukryć licznik Głosów serwera albo zablokować Wpis.</li>
</ul>

<h2>§ 9. Moderacja i zgłoszenia</h2>
<ul>
	<li>Treści niezgodne z prawem lub z regulaminem można zgłosić na {KONTAKT}. Zgłoszenie powinno wskazywać adres strony, opis problemu i powód, dla którego treść jest niedozwolona, oraz dane zgłaszającego (nie dotyczy zgłoszeń niektórych przestępstw).</li>
	<li>Możemy usunąć lub ukryć treść, zablokować Wpis albo Konto, jeśli naruszają prawo lub regulamin. O decyzji i jej powodach informujemy zainteresowanego na adres e-mail Konta, chyba że zabrania tego prawo.</li>
	<li>Od decyzji można się odwołać w ciągu 6 miesięcy, pisząc na {KONTAKT}. Odwołanie rozpatruje osoba, a nie automat.</li>
	<li>Część decyzji zapada automatycznie: nieliczenie Głosów z serwerowni i VPN, dzienne limity Głosów oraz usuwanie niepotwierdzonych Wpisów.</li>
</ul>

<h2>§ 10. Odpowiedzialność</h2>
<p>Serwery na liście prowadzą niezależne od Usługodawcy osoby. Usługodawca nie odpowiada za ich działanie, treści, zasady gry, płatności w grach ani za strony, do których prowadzą linki we Wpisach. Dokładamy starań, żeby Serwis działał bez przerw, ale mogą zdarzyć się przerwy techniczne i awarie. Postanowienia tego paragrafu nie ograniczają praw konsumenta wynikających z bezwzględnie obowiązujących przepisów.</p>

<h2>§ 11. Reklamacje</h2>
<p>Reklamacje dotyczące Serwisu przyjmujemy na {KONTAKT}. Odpowiadamy w ciągu 14 dni. Konsument może skorzystać z pomocy miejskiego lub powiatowego rzecznika konsumentów albo organizacji konsumenckich.</p>

<h2>§ 12. Zmiany regulaminu</h2>
<p>Regulamin możemy zmienić z ważnych powodów (zmiana prawa, nowe funkcje, bezpieczeństwo). O zmianie informujemy na stronie co najmniej 14 dni przed jej wejściem w życie. Kto się z nią nie zgadza, może przed tym terminem usunąć Konto.</p>

<h2>§ 13. Postanowienia końcowe</h2>
<p>Do umów stosuje się prawo polskie. Konsument zachowuje ochronę, którą daje mu prawo kraju jego zamieszkania. Zasady przetwarzania danych osobowych opisuje <a href="/pl/privacy">polityka prywatności</a>.</p>
