# HexGebra

HexGebra er GeoGebra Classic (på norsk) med et sidepanel for Matte 1P, del 2. Du skriver inn funksjonen og
velger hva oppgaven spør om. HexGebra lager det som trengs i GeoGebra, og gir deg ferdige svarsetninger
du kan lime inn i Word. Appen virker helt uten internett.

**Kun til personlig bruk.** Ikke til salgs, og den skal ikke deles videre.

## Last ned

Den ferdig bygde Windows-versjonen ligger på **[rosvold.dev/hexgebra](https://rosvold.dev/hexgebra)** og krever
en kode. Koden står ikke her og deles bare privat.

Du laster ned et installasjonsprogram (`HexGebra-Setup.exe`). Det installerer HexGebra i din egen brukermappe, uten administratorrettigheter, og lager snarvei på skrivebordet og i Start-menyen. Etter det starter appen på et par sekunder, også uten internett. Kan Windows vise «Windows beskyttet PC-en» når du kjører installasjonsprogrammet? Velg «Mer info» og deretter «Kjør likevel».

## Hva den kan

**1 · Funksjonen fra oppgaven:** f(x), navn på funksjonen (f.eks. K), fra x / til x og navn på aksene.

**2 · Hva spør oppgaven om?** 15 spørsmålstyper, valgt ut etter hva som faktisk kommer på 1P-eksamen:

| # | Spørsmål | Hva HexGebra gjør |
|---|---|---|
| 1 | Tegn grafen | Tegner f på intervallet og zoomer riktig |
| 2 | Finn y-verdien når x = … | Lager linjen x = a og skjæringspunktet med grafen |
| 3 | Når er f(x) lik …? | Lager linjen y = k og skjæringspunktene (eller løser f(x) = g(x)) |
| 4 | Når er f(x) over/under …? | Finner intervallene og hvor lange de er |
| 5 | Høyeste / laveste verdi | Toppunkt, bunnpunkt og største/minste verdi i endepunktene |
| 6 | Stigningstall | Linjen gjennom to punkter på grafen, stigningstallet med «Stigning» og en praktisk tolkning |
| 7 | Gjennomsnittlig vekstfart | Linjen gjennom to punkter og stigningstallet |
| 8 | Momentan vekstfart | Tangenten og stigningstallet i punktet |
| 9 | Når er to grafer like? | Skjæringspunktene mellom f og g |
| 10 | Funksjon fra to punkter | Lineær (stigningstall, konstantledd) og/eller eksponentiell (vekstfaktor, prosent) |
| 11 | Regresjonsanalyse (finn modell fra tabell) | Fyller regnearket og velger beste modell etter R². Har også en knapp som åpner GeoGebras regresjonsvindu |
| 12 | Er modellen god? Gyldighetsområde | Tabell med x, data, modell og avvik, pluss forslag til svarsetninger |
| 13 | Systematisk oversikt (regneark) | Regneark med ekte formler, der raden med størst/minst verdi er markert |
| 14 | Vekstfaktor og prosent | Vekstfaktor, verdi etter n perioder og prosentvis endring |
| 15 | To ukjente (likningssett) | Skjæringspunktet mellom to linjer |

**Veiviser (steg for steg):** HexGebra åpner med tre store valg: «Funksjonen står i oppgaven», «Regresjon: tabell med tall» og «To ukjente». For en funksjon skriver du den inn, sjekker ledd for ledd at den stemmer med oppgaven, skriver start og slutt og aksetitler, og grafen tegnes. Deretter velger du hva hver deloppgave spør om, og fyller bare inn det ene som trengs (f.eks. x = 5). Etter hver kjøring, også fra sidepanelet, kommer «Ferdig»-vinduet med svarteksten og knappene «Kopier teksten» og «Ta skjermbilde». Teksten limes inn i Word med svaret understreket. Alle 15 oppgavetypene ligger bak en lenke i første vindu.

**Annet:**
- Pilen på kanten av sidepanelet trekker panelet inn, så bare «Ta skjermbilde» står igjen og GeoGebra (og skjermbildene) blir større. Et nytt klikk trekker det ut igjen.
- Bruker GeoGebra lang tid på å starte, står det «Starter GeoGebra …», og appen venter. Den gir ikke opp av seg selv.
- «Gjør det i GeoGebra» gir svarsetninger med desimalkomma og valgfritt antall desimaler. Hver setning har en «Kopier»-knapp.
- «Ta skjermbilde» kopierer GeoGebra-feltet, så du kan lime det rett inn i Word med Ctrl+V.
- Knapperad med π, x², x³, ^, √, ·, brøk, e, ≤, ≥ og %.
- Verktøylinjen er kortet ned til verktøyene 1P trenger, inkludert «Stigning». Hele GeoGebra-menyen er der fortsatt.
- Arbeidet lagres automatisk hvert 30. sekund, og du kan hente det tilbake etter et krasj.

## Bygg selv

```
npm install
npm run dist
```

Installasjonsprogrammet havner i `dist/`: `HexGebra-Setup-<versjon>.exe`, og den utpakkede appen i
`dist/win-unpacked/HexGebra.exe`. Det krever internett bare under byggingen, når GeoGebra lastes ned.

## Tester

```
npm test          # enhetstester for regning og svarsetninger
npm run selftest  # starter den ekte appen uten nett og kjører alle spørsmålene mot ekte GeoGebra
```

## Lisens

GeoGebra lastes ned ved bygging (`vendor/geogebra/`, ikke en del av dette repoet) og brukes under
GeoGebras lisens for ikke-kommersiell bruk.
