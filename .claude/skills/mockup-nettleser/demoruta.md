# Demoruta i nettleseren

Del av [skillen `mockup-nettleser`](SKILL.md).

## Demoruta for brukerforløpene

`/demo/<ID>` viser saksvisningen for et brukerforløp mot en journal i minnet, uten
innlogging og uten server (#1330). Formatet og demoruta står i
[README for brukerforløpene](../../../docs/domenetabell/brukerforlop/README.md).

```bash
node .claude/skills/mockup-nettleser/demoruta.mjs [--forlop BF-04] [--url http://localhost:5173] [--utdata <mappe>]
```

Skriptet starter `vite dev` hvis ingen svarer, og driver BF-01, eller forløpet i `--forlop`
(BF-01 og BF-04 har kontrollpunktene skriptet bruker): forløpet fra begynnelsen,
så fra kontrollpunktet der BH har mottatt vederlagskravet. BH svarer i skjemaet med
«Kom for sent» og 60 000 kr subsidiært, kontrollerer brevet og sender det. Demoruta har ingen godkjenner, så svaret sendes direkte der.
Godkjenningen kjøres i [saksruta](saksruta.md). TE bytter side,
ser svaret og godtar det når forløpet har kontrollpunktet `te-har-godtatt-svaret`. Til slutt startes forløpet på nytt, og et bilde tas på 390 px.
Det skriver brevtekstene og stopper med exit 1 når brevet ikke har lagene fra standpunktet i
kontrollpunktet `te-har-mottatt-svaret` og det subsidiære beløpet, når TE fortsatt får godta etter aksepten, og ved
JavaScript-feil. Kontrollene med kilde kjøres i komponenttesten
`src/lib/components/brukerforlop/__tests__/Demoforloep.test.ts`, ikke her.

Skriptet kjører alltid Varden, den eneste saksvisningen. `--visning varden` godtas og er
standard, og en annen verdi avvises. Skjermbildene får samme navn ved hvert kontrollpunkt. I Varden skriver skriptet også listen «Gjelder hvis» bak ordet
«Subsidiært» over oppgjørsformen, som beløpet viser til (KA-U72), og stopper når den ikke har ett punkt per
lag foran beløpet: avslaget av
forholdet når forløpet har kontrollpunktet `forholdet-er-avslaatt`, og innsigelsen om sen
varsling. I BF-04 er det to (#1400, #1410). Demopanelet starter lukket, og
skriptet åpner det bare for å bytte side og starte på nytt, fordi det står over saken når det
er åpent. Med `?brukertest` i adressen vises saken uten panelet. `/demo/komponenter` viser
bare Varden (#1371, #1471).
Kontrollene med kilde for Varden står i `src/lib/components/varden/__tests__/Varden.test.ts`.
