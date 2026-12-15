# Workshop-kit

Utgangspunktet for et produkt dere bygger på to dager: en app med innlogging og tunnel ut til testere, en kø som lar Claude Code bygge mens dere jobber videre, og instruksjoner til chatten som planlegger med dere.
Dere snakker med chatten, chatten skriver jobber i køen, og dere tester det som blir bygget på ekte brukere.

## Start

**Før du starter:** Maskinen trenger Node 22.17 eller nyere, pnpm, git, Claude Code og devtunnel. Sjekk Node med `node --version`. Oppsettet i steg 2 sjekker alt dette og skriver kommandoen for det som mangler.

1. Lag din egen kopi: åpne malen på https://github.com/mrHaugen/ai-workshop-kit (privat; du må være lagt til), trykk «Use this template» og velg «Create a new repository».
2. Klon kopien og kjør oppsettet:

   ```
   git clone https://github.com/<bruker>/<repo>.git
   cd <repo>
   node tools/setup.mjs
   ```

   Skriptet spør hva prosjektet skal hete, om e-posten din og om e-posten til makkeren din. Så installerer det, lagrer navnet i git og sier hva som mangler på maskinen, med kommandoen som fikser det. Kjør kommandoene, og kjør skriptet igjen til det sier «Ingenting mangler». Til slutt spør det om appen skal starte.

3. Åpne http://localhost:5173, skriv e-posten din, og hent koden i terminalen der appen kjører.

Tre kommandoer, fra rotmappen:

- `pnpm start` starter databasen hvis den ikke kjører, og så appen.
- `pnpm tunnel` åpner appen for en tester (se «En test»).
- `pnpm stop` stopper alt, for eksempel ved dagens slutt. Ctrl+C stopper bare appen; databasen går videre, så neste start går fort.

## Chatten

Lag et prosjekt i Claude-appen på Macen, og koble til mappen dere klonet. Kopier instruksjonene og lim dem inn i prosjektets instruksjoner:

```
pbcopy < playbook/chat.md
```

## Køen

Start køen i en egen terminal i rotmappen, og la den stå:

```
pnpm queue
```

Kjør prøvejobben fra en annen terminal. Den endrer ingenting, men viser at alt er på plass. Svaret kommer i `queue/done/00-test.log`.

```
cp queue/drafts/00-test.md queue/pending/
```

## Fire ord

- **Jobb**: én fil i køen, omtrent 15 minutter arbeid for Claude Code.
- **Runde**: alt mellom to tester, som regel flere jobber.
- **Test**: én test i uxlab med én tester.
- **Funn**: én observasjon fra en test.

## En runde

Første jobb er en klikkbar prototype med funnet data, og første test er av den prototypen (`playbook/build.md`).

## En test

1. Chatten hjelper dere med oppgavene og testerbrevet. Testerens e-post står i `app/dev-access.txt`.
2. Køen er tom. Kjør `pnpm tunnel`, og lag testen i uxlab med adressen i rammen. Den starter databasen hvis den ikke kjører, og tar over appen hvis `pnpm start` kjører. Bruk tunneladressen selv også mens den kjører. Første gang testeren åpner tunneladressen, viser Microsoft en advarselsside; trykk «Continue». Koden testeren ber om, står i terminalen der `pnpm tunnel` kjører. Stopp tunnelen med Ctrl+C etter testen, eller alt med `pnpm stop`.
3. Én leder testen. De andre observerer i stillhet, etter `playbook/observator.md`.
4. Testen tar under 20 minutter. Etterpå skriver alle sine tre alvorligste problemer før noen snakker.
5. Last ned eksporten fra uxlab til `tests/`. Chatten skriver funnene til `app/docs/tests/`.

## Hvor ting er

| Mappe | Hva |
|---|---|
| `app/` | Appen. `app/CLAUDE.md` er reglene Claude Code følger. |
| `app/docs/` | Beslutninger, veikart, brief, skisser og funnrapporter. |
| `playbook/` | Instruksjonene chatten leser. |
| `queue/` | Køen: `drafts/`, `pending/`, `running/` og `done/`. |
| `tools/` | Oppsettet og køen som kjører jobbene. |
| `tests/` | Eksporter fra uxlab. Ikke i git. |
