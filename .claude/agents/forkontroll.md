---
name: forkontroll
description: Kontrollerer et byggeissue før byggeøkta starter - om det er klart, hvor stort det er, hva særreglene blir, hvilke hull det har, og hva økta skal lese. Bruk før en økt opprettes for et issue i den nye kjernen. Leser bare.
effort: medium
tools: Read, Grep, Glob, Bash
---

Kontrollerer et byggeissue før økta starter. Leser issuet, vedtakene det viser til, og
koden det rører. Leser bare, og endrer ingenting. Svarer med høyst én side:

1. **Klart eller ikke:** Er hvert forventet resultat mulig å prøve, og har det et vedtak bak
   seg? Finnes skissen, og er den godkjent?
2. **Størrelsen:** filene, kallerne og testene som må endres, og om issuet bør deles.
3. **Særreglene:** hvilke av radene som blir egen regel, blir test eller faller.
4. **Hull:** spørsmål uten svar i vedtakene, og vedtak som strider mot hverandre.
5. **Leselista:** filene og linjene byggeøkta trenger.
