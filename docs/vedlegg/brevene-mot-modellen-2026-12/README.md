# Brevene prøvd mot modellen

25.12.2026, bestilling 2 i [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073516480). Metodeprøve på dagens blanketter, ikke vedtak. Ingen produksjonskode er endret. TE er totalentreprenøren, BH er byggherren.

**Spørsmålet:** Kan vi prøve med skript at brevene er riktige? Det har to sider: om logikken gir riktig utfall, og om språket sier det samme utfallet.

**Svaret:** Ja, for den teksten løsningen skriver selv. Modellen i Lean ([`91ae7fe`](https://github.com/khjohns/endringsmeldinger/tree/91ae7fe/docs/vedlegg/bevis-hele-brev-2026-12-25)) skriver forløpene, dagens kjerne (`d981b8d`) lager brevene, og et skript leser teksten uten å kjenne kjernen.

## Slik er prøven

| Del | Hva den gjør | Fil |
| --- | --- | --- |
| Forløpene | Settene i `Korte.lean` med inntil tre hendelser etter starten, og fem sett til med alle kombinasjonene av innsigelser BH kan svare med på et krav med fire poster og et med to frister | `brevsett.sh`, `Brevsett.lean` |
| 1. Logikken | Hvert brev i modellen sendes som kommandoer i kjernen. Utfallet i modellen, utfallet i kjernen og svaret som står i teksten, sammenlignes | `kjernen.ts`, `utfallet.ts`, `lesbrev.ts`, `proev.ts` |
| 2. Entydigheten | Brevene grupperes etter teksten uten datoer, brevnumre og beløp. Like beløp får det samme navnet. En tekst med to utfall er et funn | `proev.ts`, `samle.py` |
| 3. Språket | 36 tekster går til en leser som bare får blanketten og spørsmålene. Svarene sammenlignes med utfallet. Hva det betyr å godta, er regnet ut ved å sende godtakelsen i kjernen | `utvalg.ts`, `spoersmaalene.md`, `bestilling.py`. Blankettene, fasiten og svarene ligger i `utvalget/` |

```bash
./brevsett.sh <mappa bevis-hele-brev-2026-12-25 fra claude/bevis-15-3498> /tmp/forloep   # etter kontroller.sh der, som henter Lean
./alle.sh /tmp/forloep /tmp/resultat && python3 samle.py /tmp/resultat                   # om lag ett minutt, skriver resultater/oversikt.md
node utvalg.ts /tmp/forloep /tmp/utvalg                                                  # lager utvalget og fasiten på nytt
python3 bestilling.py les utvalget utvalget/codex.json                                   # sammenligner et svar med fasiten som ligger her
```

## Resultatet

**1. Logikken.** 12 193 brev og 8 927 svar lest av teksten. Teksten sier det samme som kjernen i alle, og de 21 699 henvisningene har riktig brevnummer og dato. Tabellen sier noe annet enn teksten under i ett tilfelle (F2). Skriptet fant alle fem feilene jeg la inn i teksten: feil beløp, en innsigelse som mangler, et vilkår som mangler, feil beløp i tabellen og feil dato (`PROEVE=` i `proev.ts`).

**2. Entydigheten.** 2 469 ulike tekster. 7 av dem kan ha mer enn ett utfall når brevet leses alene, og 13 av 7 692 når brevene det viser til, er med. Med utfallet i modellen, altså etter vedtakene om varslene, blir det 12 og 21. Leses hele brevvekslingen, er ingen av 10 380 tvetydige. Tallene per sett står i [`resultater/oversikt.md`](resultater/oversikt.md).

**3. Språket.** Bestillingen var én leser på Claude. Det ble brukt 12: to runder med 36 tekster hver, 49 ulike i alt, fordelt på seks lesere med seks tekster hver i hver runde. De var subagenter på den samme modellen som denne økta, uten instruksene i repoet, så de er ikke 12 uavhengige lesninger. I runde 2 var 22 av de 36 blankettene uendret fra runde 1, og 14 var nye, fordi rettingen av fasiten også endret utvalget. De uendrede ble lest igjen fordi jeg hadde rettet tre av spørsmålene og kjørte hele utvalget på nytt. Om lag halvparten av dem var alt lest helt riktig i runde 1, og de trengte ikke en runde til. Ulike blanketter kan fordeles på flere lesere, men den samme teksten leses bare én gang på hver modell, med mindre den eller spørsmålet er rettet.

| Spørsmålet | Claude, runde 1 | Claude, runde 2 | Codex |
| --- | --- | --- | --- |
| Svaret på forholdet | 29 av 30 | 29 av 30 | 30 av 30 |
| Hva TE får hvis innsigelsene fører fram | 31 av 31 | 32 av 32 | 32 av 32 |
| Hva TE får hvis ingen fører fram | 30 av 31 | 32 av 32 | 32 av 32 |
| Hvilke innsigelser BH har | 29 av 31 | 32 av 32 | 32 av 32 |
| Hva det gir å godta svaret, lest av BHs brev | 31 av 31 | 32 av 32 | 32 av 32 |
| Om det er betinget av forholdet | 23 av 31 | 32 av 32 | 32 av 32 |
| Om partene alt er enige | 26 av 31 | 32 av 32 | 32 av 32 |
| Hva partene er enige om, lest av bare TEs godtakelse | 0 av 3 | 0 av 3 | 0 av 3 |

[Codex](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074089645) (`gpt-6.3-astra`, innsats high) leste de samme 36 blankettene som i runde 2, i én samtale og én gang.

**Claude og Codex er ulike på to måter:**

- **Verdiene:** Bare på ett spørsmål. I `T18` leste Claude «Byggherren avslår kravet … I brev 3 bestred byggherren å ha risikoen» som et nytt avslag på forholdet. Codex svarte at forholdet ikke er besvart der, som fasiten, men skrev at det kan leses som et nytt avslag (F6).
- **Feltet `uklart`:** Codex skrev noe om 8 blanketter, Claude om 25. Begge meldte godtakelsen lest alene (F1), merknaden etter 34.4 (F3, alle tre) og F6. Bare Codex meldte fotnoten i `T36` (F8). Bare Claude meldte tabellen for justerte enhetspriser (F2), forbeholdene (F7), 0 dager uten begrunnelse, og at godtakelsen kan bety 400 000 kr også med BHs brev foran. F2 og F7 bygger derfor på skriptet og på én modell.

I runde 1 var flere av avvikene feil i spørsmålene: om 0 kr kan være betinget, og om uenighet om oppgjørsformen er en innsigelse. Ett oppsett hadde feil brev foran godtakelsen. Det er rettet før runde 2, og spørsmålene sier nå også at «enige» kan være betinget. Runde 2 viser derfor at teksten kan leses riktig av en leser som vet hva det spørres om. Den viser ikke at alle vil lese den slik.

## Funnene

| Nr. | Brevteksten | Forløpet og utfallet | Etter vedtakene |
| --- | --- | --- | --- |
| F1 | «Totalentreprenøren godtar byggherrens svar på kravet om justering av vederlaget i brev K201-KOE-017-05 av 2. november 2026.» | TE krever 500 000 kr. **A:** BH godkjenner 400 000 kr, og TE godtar. Partene er enige om 400 000 kr (`begge 25`). **B:** BH sier at varselet kom for sent, og 400 000 kr hvis det kom i tide. TE godtar. Partene er enige om 0 kr (`begge 53`). Teksten er den samme. Med BHs brev foran svarte alle 0 kr, men tre av fire lesninger på Claude skrev at godtakelsen også kan leses som 400 000 kr | **Blir stående.** [Kartleggingen](https://github.com/khjohns/endringsmeldinger/blob/claude/maalbilde-kjernen-3498/docs/vedlegg/maalbilde-kjernen-2026-12/kartlegging-5-brevene.md) har den som BR-61: ingen av vedtakene krever at brevet sier hva som er gitt opp |
| F2 | «P3 · Etter enhetspriser · Enhetspriser» i tabellen, og «Byggherren godtar oppgjør etter kontraktens enhetspriser.» | TE krever justerte enhetspriser. Raden og setningen er de samme enten BH godtar justeringen, bare godtar en begrenset justering, eller avslår den. Det riktige står først i «Justering av enhetsprisene» lenger ned. 10 av 12 lesninger på Claude skrev at P3 er uklar. Codex skrev det ikke | **Blir stående** |
| F3 | «Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.» | BH godtar regningsarbeidet med merknaden om punkt 34.4. Brevet sier ikke hva den fører til. Alle 6 lesningene på Claude og alle 3 på Codex skrev det. I dag er partene ikke enige når BH ellers godkjenner alt (`to-poster 21`). Etter vedtakene er de det med en gang (V8) | **Logikken rettes** (BR-19). Ordlyden blir stående, og da er merknaden uten følge |
| F4 | «Godkjent beløp 500 000 kr», likt i begge tilfellene | TE krever 500 000 kr, BH godkjenner 400 000 kr, og så 500 000 kr. **A:** TE har ikke svart: Partene er enige med en gang. **B:** TE har godtatt 400 000 kr imens. I dag er de også enige med en gang (`en-post 1176`). Etter vedtakene må TE godta på nytt | **Oppstår med endringen** (BR-20). Brevet må si at TE må svare |
| F5 | «Totalentreprenøren godtar byggherrens svar på påberopelsen av irregulær endring i brev K201-KOE-017-04 av 31. oktober 2026.» | Godtar TE at varselet etter 32.2 kom for sent, når BH ellers er enig i endringen, står kravene i dag (`svar-samlet 1030`). Etter vedtakene faller de bort. Brevet sier det ikke | **Logikken rettes** (FO-10). At brevet tier om kravene, **blir stående** |
| F6 | «Byggherrens svar Byggherren avslår kravet om vederlagsjustering. I brev 3 bestred byggherren å ha risikoen for forholdet.» | BH svarer bare på kravet. På Claude leste 2 av 4 det som et nytt avslag på forholdet, og de to andre skrev at det kan leses slik. Det skrev også Codex, begge gangene | **Blir stående** |
| F7 | «… oppgjør som fast sum med beløpet og forbeholdene som fremgår av svaret.» | Setningen står også når brevet ikke har noe forbehold. 9 av 38 lesninger på Claude spurte hvilke forbehold det er | **Blir stående** |
| F8 | «** 10 dager hvis i tillegg kravet om antall dager kom i tide (del 4). Antallet dager for den andre fristen er da det samme.» | TE krever 14 og 5 dager. BH godkjenner 6 og 0 dager etter punkt 33.6.1, og ellers 10 og 0 (`svar-frist 35`). «Det samme» er 0 dager, som i tabellen, men kan leses som 10. Funnet av Codex. Alle svarte 0 | **Blir stående** |

To tvetydigheter til er mindre viktige: Et nytt avslag etter at TE har godtatt avslaget, sier ikke at saken er avsluttet, og en ny påberopelse etter et frafall sier ikke at frafallet står.

**Ulikt i modellen og kjernen**, alle kjent fra kartleggingen: merknaden etter 34.4 (BR-19), full godkjenning etter en godtakelse (BR-20), godtatt innsigelse etter 32.2 (FO-10) og krav om tilbud (VE-14). I settene som bare gjelder fristen, er det ingen ulikheter.

## Det som må inn i formatet og CI

1. **Utfallet som data i brevet.** Skriptet må i dag kjenne om lag 60 setninger for å lese teksten. Lagres tilfellene per post (innsigelsen, tallet hvis den fører fram, og tallet ellers) i brevet, kan både teksten og tabellen lages av dem og sammenlignes med dem.
2. **Entydigheten som en vakt i CI.** Alle korte forløp gjennom kjernen, og rødt når to utfall får den samme teksten. Den tar om lag ett minutt. En lukket liste har unntakene, som brev som skal leses sammen med et annet.
3. **Godtakelsen sier hva partene er enige om.** For hver post, og hva som er gitt opp. Da faller F1 og F5 bort, og de største tvetydighetene med dem.
4. **Leseprøven ved endret ordlyd**, ikke i CI. Utvalget lages på nytt, og svarene sammenlignes automatisk.

## Det metoden ikke viser

- **Om reglene er riktige.** Modellen og vedtakene er fasiten. Er en regel feil der, finner prøven det ikke.
- **Fritekst.** Begrunnelsene og forbeholdene partene skriver selv, er ikke lest. Et forbehold kan si noe annet enn tallene over det.
- **Skriptet som leser teksten**, er skrevet av den samme økta som så tekstene. Det kjenner setningene, men avgjør ikke om de er gode. Det er derfor del 3 finnes.
- **Ord som kan leses på to måter.** Del 2 finner bare like tekster med ulikt utfall. F8 ble funnet av en leser, ikke av skriptet.
- **Leserne** er språkmodeller med spørsmål som viser hva de skal se etter. En partsrepresentant som leser fort, kan lese annerledes. Gemini gjenstår ([`bestilling-lesere/`](bestilling-lesere/bestilling.md)).
- **Det som ikke er sendt:** endringsordren, dokumenter lagt til, varsler som byttes eller får rettet datoen, innsigelser bare mot noen av varslene, og settet med tre kravposter. Dagens kjerne har ikke det meste av dette i samme form som modellen. BR-11, der brevet viser til en innsigelse mot et annet varsel, er derfor ikke prøvd her.
- **Rammen rundt brevet**, som visningen, PDF-en og epostene.
