# Varden i skoggrønt – videre arbeid

Start med [systemet](../../../../.interface-design/system.md), [språket](../../../sprak.md) og [formstudiene](README.md). Referansen i appen er sporsiden for forholdet og totalentreprenørens vederlagskrav. Skissene for svar og brevkontroll er forenklede eksempler. Behold appens regler, tekster, rekkefølge og fullstendige brev.

## Gjenta prøven

Følg [nettleserveiledningen](../../../../.claude/skills/mockup-nettleser/saksruta.md) med testbasen. Kjør fra roten.

```sh
node .claude/skills/mockup-nettleser/saksrute.ts --forlop BF-03 --til te-har-mottatt-svaret --spor forhold --behold
```

1. Åpne saken som totalentreprenør. Brev 1 og 2 skal ha hake. Brev 3 og 4 gjelder vederlaget og skal være uten hake. Åpne brev 2 og sjekk at streken flytter seg uten at hakene endres. Datolinjene forklarer enigheten. Haken er skjult for skjermlesere.
2. Åpne Vederlagsjustering og velg «Oppdater kravet». Behold P1 på 100 000 kr. Legg til «Ekstra graving» som regningsarbeid med overslag 150 000 kr og PNS 21. Legg til «Tilpasning av rør» som fast sum 120 000 kr og PNS 31.
3. Kontroller at faste beløp summeres til 220 000 kr. Overslaget står separat. Åpne P2 på nytt og velg «Ferdig». Prøv «Se brevet før sending» uten å sende. Dette er en utvidet BF-03. BF-14 er grunnlaget for formstudien og har andre beløp.
4. Prøv 390, 768, 1181, 1280 og 1440 px. Sjekk særlig kolonnene ved 1181 px og lange titler på mobil. Prøv lys og mørk modus.

## Neste økt

- Begynn med byggherrens svar på vederlagskravet i BF-44. Bruk oversikten over lagene i [svarskissen](svarskjema-vederlag.html). Kontroller hvilke vilkår hvert beløp gjelder under, og hvordan det leses på mobil.
- Gå gjennom fristkrav, svar, ny sak og brevkontroll. De deler tema og komponenter med referansen. De har ikke fått en egen gjennomgang. Se særlig på vedlegg, feilmeldinger og lange beløp.
- Prøv sidepanelet ved 1900 px og større, tastaturnavigasjon, forstørring og skjermleser. Prøv en betinget enighet og flere spor i samme brev. Behold kjernens tilstand via `flaten` i brevtråden.
- Bruk `theme.css` og `Arbeidsflate.svelte` for felles mål. Behold Oslo Sans i grensesnittet og de eksisterende brevskriftene. Det nye symbolet i formstudien er bare en skisse.
- Ta før- og etterbilder i saksruta. Kjør komponenttestene, kontrastprøvene i `src/lib/fargetokens.test.ts` og axe på den aktuelle visningen.
