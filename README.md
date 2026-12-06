# FTC Deep Dive — BIOBUZZ

## Joc public — GitHub Pages

https://yanisregele.github.io/ftc-deep-dive/

Publicat la cererea proprietarului. `gh-pages` conține exportul static;
codul de lucru rămâne pe `codex/biobuzz-camera-journey`. Un simplu push al
codului nu actualizează automat jocul public. Pentru actualizare:
`npm run deploy:pages` (Git Credential Manager autentificat este necesar).
`npm run build:pages` produce doar exportul în `out/`, ignorat în branch-ul sursă.
Scriptul adaptează căile asset-urilor la `/ftc-deep-dive/`.
Rularea locală prin `npm run dev` păstrează rutele normale.
Debug cu răspunsuri: http://127.0.0.1:3000/?debug=1 sau
https://yanisregele.github.io/ftc-deep-dive/?debug=1 . Exportul Pages permite explicit
acest mod; linkul fără parametru păstrează răspunsurile ascunse. Acesta nu este
un mod privat: oricine are linkul debug îl poate folosi.
Verificare publică: loader complet, răspuns acceptat în Clasic, Pas în Endless,
fără erori sau avertismente în consola tabului nou.

## Scena și colonia — 6 decembrie 2026

Casa este așezată pe aceeași linie de sol cu robotul. Platforma din ilustrația
originală este ascunsă prin clipping; imaginea originală este păstrată. Secțiunea
de pământ are rădăcini variate, pietre și o cavernă care continuă sub ușă.
Fagurii ilustrați au revenit în straturi mari; decoruri distincte marchează
mierea, larvele, polenul (420 cm), adâncul bioluminescent și camera reginei.
Zoomul rămâne 0.5. Robotul așteaptă lateral pe desktop și deasupra pe telefon;
între poziții trece pe deasupra cardului.

`hive-colony.ts` gestionează aparițiile aleatorii, șase tipuri de albine și zece
comportamente. `BeeArt` și `ZoneRelics` sunt SVG-uri originale. Coborârile au
linii pe tot ecranul, fragmente, praf, raze și propulsoare. Nu s-au adăugat
dependențe și nu s-a lucrat la o nouă etapă de optimizare.

Verificări ale acestei revizii: 57 teste, TypeScript, Clasic 285/700 și Endless
920 puncte / 20 runde, cele patru dimensiuni 1920×1080, 1366×768, 2560×1080,
390×844, fără overflow sau suprapunere robot/card. Buildul final a trecut.
Detaliul mestecării este verificat numeric în test; cropul din browser a fost
neconcludent. Capturile CUA și secvențele WebP sunt dovezi locale generate în
`reports/deep-dive/colony-2026-12-06/`, excluse din commit. Alte rapoarte sunt istorice.
La cererea proprietarului, această versiune se salvează pe branch-ul curent,
`codex/biobuzz-camera-journey`, în `yanisregele/ftc-deep-dive`. Fără deploy.

Actualizare locală, 6 decembrie 2026: cameră depărtată, robot animat, pajiște cu
patru planuri și faguri pe mai multe straturi. `CAMERA_ZOOM = 0.5` arată cu 60%
mai mult din lume față de valoarea precedentă 0.8. Reglajul este în
`src/components/games/hive-scene-config.ts`.

## Pornire locală

În `C:/Users/yanis/Desktop/ftc-deep-dive`, rulează `npm install` dacă lipsesc
dependențele, apoi `npm run dev`. Deschide http://127.0.0.1:3000/ . Serverul
ascultă pe 127.0.0.1. Rutele `/jocuri` și `/jocuri/ftc-deep-dive` folosesc același joc.
Fără conturi, servicii externe, chei sau configurare de deploy.
Ajutoarele cu răspunsuri apar cu `?debug=1` în dezvoltare și în exportul Pages,
unde sunt permise explicit prin `NEXT_PUBLIC_GAME_DEBUG=true` la compilare.

## Date și structură

60 de întrebări, 1081 răspunsuri, 10 categorii. Editează
`src/content/games/deep-dive-questions.json`; păstrează ID-uri unice, sinonimele,
punctajele 10/15/30/60/85/100 și sursele. Raritatea este estimată. Seturile închise
au mai puține de 25 de răspunsuri, documentat în date.
Regulile, banca, controllerul și cheile salvărilor sunt păstrate.

`hive-journey.ts` mapează punctele în distanță: .5/.8/1.5/3/4.5/6 ecrane.
`hive-life.ts` conține springs, idle și calitatea adaptivă; `hive-scenery.tsx`
conține atlasul SVG original; `hive-scene.tsx` mișcă lumea și camera.
Loaderul este stilizat din HTML și numără 19 resurse încărcate/decodate, cu retry.
Sunetele sunt procedurale, opționale. Nu sunt copiate cod sau asset-uri Krillion.
Surse art, parametri și licențe: [ASSETS.md](ASSETS.md).

## Verificări

`npm test`, `npm run typecheck`, `npm run build`. Nu există comandă de lint
configurată. Testele acoperă regulile, validarea, scorul, bateriile, timpul,
întrebările fără repetare, camera, distanțele, resursele, springs și bugetele grafice.
Dovezi actuale: `reports/deep-dive/living-2026-12-06/validation.json`.
Capturi înainte/după și secvențe WebP eșantionate sunt în același director.
Rapoartele `journey-2026-12-05` și `deep-2026-12-06` descriu versiuni anterioare.

Măsurătorile rAF în browserul activ sunt separate de taburile limitate în fundal.
Nu sunt benchmark-uri GPU sau pe telefon fizic. CPU throttle real și schimbarea
setării OS reduced motion nu au fost disponibile; variantele lente și reduced
motion sunt verificate prin harness. Rețeaua lentă/fără cache și retry au fost
verificate prin proxy local în revizia precedentă. Fără merge sau deploy;
checkpointul actual pe GitHub este cerut explicit de proprietar.
