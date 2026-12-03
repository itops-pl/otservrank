# Wygląd OTServRank (kierunek H2)

Stan: 2026-12-03. Właściciel wybrał kierunek H2 po czterech rundach makiet.
Makiety: https://claude.ai/artifact/VoogTH1QpoAo6LAGc4jEnW (karta „Runda 4”, plansze „H2” i „Logo H2”).

## Zasada nadrzędna

Strona ma wyglądać jak narzędzie zrobione przez kogoś ze sceny OTS, a nie jak szablon z generatora.

- Tabela zaczyna się od razu pod paskiem. Bez dużego nagłówka z hasłem, bez ilustracji.
- Gęsto: wiersz tabeli ok. 48 px (nazwa, pod nią flaga i adres), 20 serwerów na ekranie.
- Rogi 4–6 px, cienkie ramki 1 px, płaskie tła. Bez gradientów, poświat i cieni.
- Jeden kolor akcentu. Zieleń i czerwień tylko dla dostępności i zmian.
- Wyróżnione (płatne) wiersze są na górze tabeli, mają bursztynowe tło, pomarańczowy pasek z lewej i gwiazdkę. Nie mają numeru miejsca.
- Odrzucone przez właściciela: zaokrąglone kafelki, kolorowe kółka z inicjałami, wykresiki w każdym wierszu, szeryfy na kremowym tle, malowana ilustracja fantasy, logo w stylu arkusza brandingowego.

## Kolory

| Rola | Kolor |
| --- | --- |
| tło strony | `#1f2226` |
| pasek górny i stopka | `#1a1c20` |
| karta, tabela | `#272a30` |
| nagłówek tabeli | `#22252a` |
| wiersz pod kursorem | `#2e3239` |
| ramka karty | `#353a42` |
| linia między wierszami | `#30343b` |
| ramka pól i przycisków | `#3f444d` |
| tekst | `#d7dade` |
| tekst mocny (nazwy, liczby) | `#f2f3f5` |
| tekst słaby | `#9ba2ab` |
| akcent | `#f0a030` (na jasnym tle `#d9861a`) |
| tło wiersza wyróżnionego | `#3a3019` |
| dobrze / rośnie | `#7bc96f` |
| źle / spada | `#e2705c` |

Tekst na akcencie (przyciski, aktywna zakładka): `#1a1c20`.

## Pismo

- Tekst: IBM Plex Sans (400, 500, 600), zapas `system-ui`. Rozmiar bazowy 14 px w tabeli, 15 px na stronach tekstowych.
- Adresy serwerów i kod: IBM Plex Mono.
- Liczby w kolumnach: `font-variant-numeric: tabular-nums`.
- Pliki czcionek mają być serwowane z naszej domeny (bez Google Fonts). Do czasu ich dodania strony używają czcionki systemowej.

## Logo

Pliki w `deploy/www/static/`:

- `logo.svg`: znak i napis, na ciemne tło (nagłówek strony, 199×28).
- `logo-jasne-tlo.svg`: to samo na jasne tło.
- `znak.svg`: sam znak (siatka 17×16).
- `favicon.svg`, `favicon.ico` (16, 32, 48), `apple-touch-icon.png` (180).

Znak: zamek z trzema wieżami o wysokości rosnącej jak słupki rankingu, najwyższa w kolorze akcentu.
Napis OTSERVRANK: własne litery ze ściętymi rogami, rysowane kreską o grubości 1,2 na siatce 5×7
(odstęp liter 6,3). „OTSERV” w kolorze tekstu, „RANK” w kolorze akcentu. Nie zastępować czcionką.
Nie używać żadnych grafik z Tibii.

## Układ strony głównej (wdrożony w `app/`, styl w `app/src/app.css`)

1. Pasek 56 px: logo, menu (Ranking, Nowe, Startują wkrótce, Kraje, Pomoc), wyszukiwarka, PL/EN, Zaloguj, przycisk „Dodaj serwer”.
2. Linia tytułu: „Ranking serwerów Open Tibia”, liczba serwerów online i graczy, godzina aktualizacji.
3. Zakładki wersji (Wszystkie, 7.4, 7.72, 8.0, 8.60, 10.98, 12.x, 13.x, 15.x, Inne) i filtry: Typ, Kraj, Exp, Mapa.
4. Tabela: #, Serwer (nazwa, flaga, adres), Gracze (liczba / max, pasek zapełnienia), Uptime, Exp, Typ, Wersja.
5. Boczna kolumna 280 px: Startują wkrótce, Największy wzrost 24 h, Ostatnio dodane, Wersje, miejsce na reklamę.
6. Pod tabelą stronicowanie i zdanie o tym, jak liczymy graczy i czym są wiersze z gwiazdką.

## Strony statyczne

`deploy/www/index.html` („Wkrótce”) i `deploy/www/bot.html` korzystają z `deploy/www/static/otsr.css`.
Nie mają skryptów ani stylów w treści, więc w trybie „Wkrótce” nginx wysyła ścisłe Content-Security-Policy.

## Aplikacja

Style aplikacji są w jednym arkuszu `app/src/app.css`. W treści stron nie wolno używać atrybutu `style`
ani znaczników `<style>` i `<script>`: zablokuje je Content-Security-Policy. Szerokości pasków i wykresy
to atrybuty SVG. Kraj pokazujemy na razie jako dwuliterowy kod w ramce (bez obrazków flag).

## Formularze i strony konta

- Formularz to zwykła karta z polami jedno pod drugim, bez wyśrodkowanego „okna logowania”. Logowanie i rejestracja mają 380 px szerokości, formularz wpisu 720 px, oba przy lewej krawędzi.
- Etykieta nad polem (12 px, szara), pole 34 px wysokości na tle strony, podpowiedź pod polem (12 px). Błąd: czerwona ramka pola i czerwone zdanie pod nim.
- Przyciski: główny w kolorze akcentu (`.guzik`), poboczny z ramką (`.drugi`), groźny z czerwoną ramką (`.grozny`).
- Komunikaty (`.uwaga`): pasek z lewej w kolorze akcentu, zielony dla powodzenia, czerwony dla błędu.
- Stan wpisu jako etykieta: zielona „na liście”, bursztynowa „niepotwierdzony”, czerwona „zablokowany”.
- Kod do MOTD w ramce z pismem o stałej szerokości; kliknięcie zaznacza cały kod.
