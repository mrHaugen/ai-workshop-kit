# uxlab: klikklogg under en test

En test tas opp i uxlab (`https://uxlab.1618.no`). Lasteren i `src/app.html` gjør at uxlab også får en klikklogg fra appen. Den står i `<head>`, så den er med på hver side. Ikke fjern den.

## Hva lasteren gjør

- Den ser etter en testkode: etter `#testlog=` i adressen, i `?testlog=`, eller i fanens minne.
- **Uten testkode gjør den ingenting.** Den henter ingenting og kaller ikke uxlab. Vanlig bruk av appen merkes ikke.
- Med en testkode henter den loggeren fra `https://uxlab.1618.no/logger.js`. Loggeren sjekker koden mot uxlab og starter bare når koden hører til en test som pågår.
- Loggeren logger klikk, det som skrives i felt, sidebytter og feil. Passordfelt og kortfelt maskeres. Alt annet logges som det er, også e-post.
- Den stopper av seg selv når moderatoren avslutter testen, eller når koden går ut etter 24 timer.

Med loggingen sender appen også kontekst, som uxlab viser øverst i eksporten: prosjektnavnet, git-commiten appen er bygget fra (`dev-` foran i dev), miljøet (`dev` eller `preview`) og e-posten til den som er logget inn. Appen legger konteksten på siden i `src/routes/+layout.svelte`.

## Før en test

1. Start appen for testen: `pnpm db:start`, så `pnpm tunnel --prod`. Testpersonens e-post må stå i `dev-access.txt`. Innloggingskoden kommer i terminalen.
2. Lag testen i uxlab mot tunneladressen, og kopier testlenken.
3. **Sjekk lenken én gang**, i samme nettleser som testpersonen skal bruke. Det skal komme en liten rød prikk nederst i hjørnet. Et klikk på prikken viser «Testøkt pågår». Kommer ikke prikken, kom ikke koden fram, eller siden mangler lasteren.

## Testdata

Tester kjøres bare på testdata: testbrukere og data som er laget for testen, i den lokale databasen. Ingen ekte personer eller ekte data, siden det meste av det som skrives, havner i loggen.
