# Rundvandringar

Rundvandringar på museer och i parker för musikundervisningen. Varje besök ligger i en egen mapp och får en egen adress:

- `nationalmuseum-romantiken/` → https://dodadey.github.io/rundvandringar/nationalmuseum-romantiken/

Startsidan (`index.html` här i roten) listar alla rundvandringar. Lägg till en rad där när en ny mapp tillkommer.

Elevernas svar sparas bara i deras egen webbläsare och skickas ingenstans.

## Insamling av svar

När en elev trycker ”Markera stationen som klar” skickas stationens svar till en Google Apps Script-webbapp (`apps-script/insamling.gs`). Svaren sparas i kalkylarket *Rundvandringar – svar* och samlas i ett dokument per rundvandring, sorterat under stationernas och frågornas rubriker. Skickar eleven samma station igen ersätts de gamla svaren. Utan nät köas svaren och skickas när telefonen har kontakt igen.

Sätta upp (en gång, gäller alla framtida rundvandringar):

1. Gå till script.google.com och skapa ett nytt projekt.
2. Ersätt innehållet i `Kod.gs` med `apps-script/insamling.gs`.
3. Välj funktionen `setup` och tryck *Kör*. Godkänn behörigheterna.
4. *Distribuera → Ny distribution → Webbapp*. Kör som: *Jag*. Vem har åtkomst: *Alla*.
5. Klistra in webbappens adress (slutar på `/exec`) i `INSAMLING` i rundvandringens `index.html`.

Öppna webbappens adress i en webbläsare för att få länkar till kalkylarket och dokumenten.
