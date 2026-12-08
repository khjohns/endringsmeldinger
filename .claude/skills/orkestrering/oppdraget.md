# Oppdraget

Del av [orkestreringsskillen](SKILL.md). Leses når oppdragene til økter skrives.

**Oppdraget** går til én økt per gruppe av relaterte issues. Det er kort og gjengir
ikke de faste reglene i [arbeidsøkt-skillen](../arbeidsokt/SKILL.md). Det inneholder:

- issuenummerne, og at økta leser issuene, `CLAUDE.md` og skillen `arbeidsokt` først;
- oppgavetypen etter [«Oppgavetypene»](oppgavetyper.md), med skillene og kontrollene den gir. Punktene
  under om review, feilinnføring og nettleser gjelder bygging, ikke designsløyfa;
- branchnavn (`claude/<kort-navn>-<issue>`);
- filene de parallelle øktene arbeider i, som ikke røres så lenge PR-en som eier fila,
  er åpen, og uttrykkelig at fordelingen opphører når den PR-en er merget;
- avgjørelser oppdragsgiver allerede har tatt, ordrett;
- kildene som er fasit: issuet, bestillingen, vedtakene og kommentarene med
  arbeidsvalg. Oppdraget sier hvilken som er fasit, og gjengir eller tolker ikke
  innholdet. Funn fra kartleggingen er utgangspunkt, ikke krav. Peker issuet på en
  bestilling, er den fasit, og en skisse utenfor `docs/design/prototyper/` gjelder bare
  der bestillingen ikke endrer noe. For bygging i Varden er prototypene i
  `docs/design/prototyper/` og issuene fasit sammen (#1450); motstrid avklares med
  oppdragsgiver før byggeøkta starter, og oppdraget viser ikke til den gamle visningen
  som utgangspunkt. Bestillingen fra designsløyfa er fortsatt fasit der den finnes.
  Økta leser kildene selv og skriver akseptkriteriene ut fra dem, etter
  leveranseskillen. Avviker oppdraget fra en kilde, gjelder kilden, og økta skriver
  avviket i PR-en. En begrensning på lesingen, som «Les ikke historikken», gjelder
  aldri kildene som er fasit (#1492);
- for kjerne-oppgaver: svarene på domenespørsmålene fra kartleggingen;
- om ingen følger øktene, når oppdragsgiver har sagt det;
- hvilke relaterte issues økta tar etter hverandre, og i hvilken rekkefølge;
- sjekkene før push, og nettleserkontroll med skillen `mockup-nettleser` der issuet
  krever det. Endrer økta visningen, sier oppdraget at den følger `interface-design`,
  og hvem som kjører `/design-deslop` og `/design-review` etter leveranseskillen,
  «Review og funn». Demoruta viser ikke at den ekte saksruta virker; den kjøres med
  «Den ekte saksruta» i skillen. Det kontrollen ikke dekker, står i PR-beskrivelsen;
- hvem som kjører reviewet, etter «Review i byggeøkta» i arbeidsøkt-skillen, og
  `/simplify` før `/code-review` når orkestratoren har bestilt den;
- om PR-en skal ha review eller sparring fra verktøyøkta, med verktøyet og
  ID-en til verktøyøkta ([verktøyøkt-skillen](../verktoyokt/SKILL.md)). Et review
  bestilles når commiten `/code-review` skal gjelde, er pushet, etter `/simplify` når
  den er bestilt. Oppdraget skriver ikke «rett etter pushen»;
- svarene på det som ellers blir spørsmål: importlinjer i en annen økts fil kan endres
  i en egen commit uten å spørre, tekniske valg i egne filer tar økta og fører i PR-en,
  og `/simplify` står i oppdraget når et kriterium er kjent (oppdragsgiver 13.11).

`create_session` setter modellen med `model` og innsatsen med `effort`. Innsatsen
arves ikke fra orkestratoren; sett den bare når denne skillen eller oppdragsgiver gir
et nivå.
