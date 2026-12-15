# Workshop-kit

Utgangspunktet for et produkt dere bygger på to dager: en app med innlogging og tunnel ut til testere, en kø som lar Claude Code bygge mens dere jobber videre, og instruksjoner til chatten som planlegger med dere.
Dere snakker med chatten, chatten skriver jobber i køen, og dere tester det som blir bygget på ekte brukere.

## Start

1. Lag din egen kopi: åpne malen på https://github.com/mrHaugen/ai-workshop-kit (privat; Brage legger til deltakerne), trykk «Use this template» og velg «Create a new repository».
2. Klon kopien og gi prosjektet et navn (små bokstaver, sifre og bindestrek). Skriptet sier hva som mangler på maskinen, med kommandoen som fikser det:

   ```
   git clone https://github.com/<bruker>/<repo>.git
   cd <repo>
   node tools/setup.mjs <navn>
   ```

3. Legg inn din egen e-post, start databasen og appen:

   ```
   echo "din@epost.no" >> app/dev-access.txt
   pnpm db:start
   pnpm dev
   ```

4. Åpne http://localhost:5173, skriv e-posten din, og hent koden i terminalen der `pnpm dev` kjører.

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

Første jobb er en klikkbar skisse med funnet data, og første test er av den skissen (`playbook/build.md`).

## En test

1. Chatten hjelper dere med oppgavene og testerbrevet. Testerens e-post står i `app/dev-access.txt`.
2. Køen er tom. Kjør `pnpm db:start` og `pnpm tunnel`, og lag testen i uxlab med tunneladressen.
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
