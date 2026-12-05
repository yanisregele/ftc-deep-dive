# FTC Deep Dive — BIOBUZZ

Joc trivia FTC independent, inspirat de mecanica Krillion, cu pixel art original și robot care coboară în stup. Interfață în română. Fără conturi, servicii externe sau chei.

## Pornire locală

Node.js 20.9+; `npm install`, apoi `npm run dev`. Deschide http://127.0.0.1:3000 .

`npm test` verifică regulile; `npm run typecheck` verifică TypeScript; `npm run build` compilează aplicația. Nu este configurat niciun deploy.

## Conținut

60 de întrebări, 1081 răspunsuri, 10 categorii. Editează `src/content/games/deep-dive-questions.json`; păstrează ID-uri unice, sinonimele, punctajele 10/15/30/60/85/100 și sursele. Raritatea este estimată. Seturile închise au mai puține de 25 de răspunsuri, documentat în date. Sursele și licențele sunt în `reports/deep-dive` și lângă fonturi.

## Stare snapshot

Export separat din site-ul AlphaBit, fără codul, fotografiile sau configurația de producție a site-ului. Logica originală a trecut 17 teste dedicate; noua extracție trebuie verificată separat. Verificarea vizuală finală a animației de coborâre era în curs când s-a cerut oprirea: poziția robotului după coborâre necesită reverificare. Nu este o copie a codului sau asset-urilor Krillion.
