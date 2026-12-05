# FTC Deep Dive — BIOBUZZ

Joc trivia FTC independent, inspirat de mecanica Krillion, cu pixel art original și robot care coboară în stup. Interfață în română. Fără conturi, servicii externe sau chei.

## Pornire locală

Node.js 20.9+; `npm install`, apoi `npm run dev`. Deschide http://127.0.0.1:3000 .

`npm test` verifică regulile; `npm run typecheck` verifică TypeScript; `npm run build` compilează aplicația. Nu este configurat niciun deploy.

## Conținut

60 de întrebări, 1081 răspunsuri, 10 categorii. Editează `src/content/games/deep-dive-questions.json`; păstrează ID-uri unice, sinonimele, punctajele 10/15/30/60/85/100 și sursele. Raritatea este estimată. Seturile închise au mai puține de 25 de răspunsuri, documentat în date. Sursele și licențele sunt în `reports/deep-dive` și lângă fonturi.

## Stare snapshot

Export separat din site-ul AlphaBit, fără codul, fotografiile sau configurația de producție a site-ului. Nu este o copie a codului sau asset-urilor Krillion.

Prezentarea BIOBUZZ folosește acum fullscreen, cinci straturi de parallax și atmosferă separată, patru biomi, sprites animate și o singură cameră sincronizată cu punctajul și rigla. Logica, banca de întrebări și salvările originale sunt nemodificate.

Verificări: 28 teste (17 originale + 11 pentru prezentare), TypeScript și build de producție. Scena a fost verificată în browser pe 16:9, 21:9, 4:3, mobil portret și landscape scund; Clasic până la 700 cm și Endless până la 1.000 cm. Detalii, surse art, prompturi și constante de reglaj: [ASSETS.md](ASSETS.md). Raport: [presentation-check.md](reports/deep-dive/presentation-check.md).
