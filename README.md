# Film-Hitster

Sällskapsspel i Hitster-stil med filmklipp. Ren HTML/CSS/JS, ingen backend.

## Publicera på GitHub Pages
1. Skapa ett repo på GitHub och ladda upp alla filer i roten (index.html, style.css, script.js, clips.js, admin.html, admin.js).
2. Settings → Pages → Source: *Deploy from a branch*, branch `main`, mapp `/ (root)` → Save.
3. Efter någon minut finns sidan på `https://<användare>.github.io/<repo>/`. Spelet: `…/?clip=001`. Admin: `…/admin.html`.
HTTPS ingår automatiskt (krävs av YouTube-spelaren).

## Lägg till filmer och skapa QR-koder
1. Öppna `admin.html` (gärna på den publicerade adressen så att QR-koderna får rätt URL; kontrollera fältet "Spelets webbadress").
2. Klistra in YouTube-länk, ange start/slut (`90` eller `1:30`), titel, år och bildförhållande. Spara.
3. Tryck **QR** → **Ladda ner PNG** och skriv ut på spelkortet. Tryck **Testa** för att prova.
4. Tryck **Exportera clips.js**, ersätt `clips.js` i repot, commit/push. Klippet fungerar när Pages byggts om.
Ändra aldrig ett ID efter att QR-koden tryckts.

## Bildförhållande
YouTubes API avslöjar inte videons proportioner, så de anges per klipp (`aspect`: `16:9`, `4:3`, `21:9`, `9:16` …). Spelarens ram anpassas efter det och skärmen; videon beskärs eller sträcks aldrig.
Anger du fel värde får du svarta kanter, inte förvrängning.

## YouTubes tekniska begränsningar
- **Titel/kontroller:** `controls=0`, `modestbranding`, `rel=0`, `iv_load_policy=3`, `fs=0` och `disablekb=1` minimerar gränssnittet, men YouTube kan fortfarande visa titel eller logotyp ett ögonblick vid inladdning/paus. Sidan lägger ett eget svart lock över spelaren när inget spelar (före start, vid paus, efter slut) och blockerar klick i spelaren. Under själva uppspelningen styr YouTube vad som syns.
- **Slutskärm:** `rel=0` stänger inte av rekommendationer helt (kan visas från samma kanal); locket döljer dem efter klippet.
- **Autoplay:** Mobilwebbläsare kräver ofta en tryckning; då visas en startknapp.
- **Inbäddning:** Vissa videor tillåter inte inbäddning (fel 101/150) – testa varje klipp. Videor kan tas bort eller göras privata.
- **Starttid/sluttid:** Sätts via `loadVideoById` (`startSeconds`/`endSeconds`) plus en 100 ms-kontroll. Exakthet är ungefärlig (nyckelbildruta/buffring), räkna med ±0,5 s.
- **Reklam:** YouTube kan visa annonser före klipp. Det går inte att stänga av.
- **Säkerhet:** Svaren ligger i `clips.js` och är publika för den som läser källkoden.
