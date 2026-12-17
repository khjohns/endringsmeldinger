# Samlevedtak: endringsordren, versjon 4

Kartlegging 17.12.2026, kontrollert på `f568f95` (`main`). Del av #2999. Kriteriet er «motstrid» i
punkt 3 i [#2726](https://github.com/khjohns/endringsmeldinger/issues/2726#issuecomment-7462800128):
EO-U48 endrer «Fullmakt og verdi» og punkt 35 i [EO-U39](../plans/vedtak.md#samlevedtak-eo-3), og
GFK-U35 har alt endret og GFK-U37 presisert «Fullmakt og verdi». `vedtaksregister.py --sjekk` varsler
også om størrelsen: 49 274 tegn og 18 tillegg. Fila viser til punktene uten å gjengi dem, setter ingen
ID-er og skriver ikke i `vedtak.toml`.

**Grensen.** Versjon 4 tar inn tilleggene etter versjon 3 og ikke mer. Nummereringen står, og nye
punkter kommer til slutt. GFK-U34 er et eget samlevedtak: versjon 4 viser til det det endrer, men
skriver det ikke om. De andre samlevedtakene under «Andre samlevedtak» i `--gjeldende EO-U39` tas ikke
inn. Valgretten etter punkt 33.8 (#3063) og rigg og drift (S3 i #2999) er ikke med.

## Endringene

`--gjeldende EO-U39`, `--kjede EO-U39` og `--vis`. Spørsmålene og svarene bak EO-U45–EO-U48 og GFK-U38
står i [spørsmålsfila](../vedlegg/endringsordren-del2-2026-12-17/sporsmal.md).

| Kilde | Forhold | Hva den endrer i versjon 3 |
| --- | --- | --- |
| EO-U40 (14.11) | endrer | Totalentreprenøren godtar ikke et utsagn: punkt 29–34, 40, 55, 56 og 65. Dagene i endringsordren for fullmakten |
| EO-U41 (14.11) | presiserer EO-U40 | Gjengir endringsordren en registrert enighet, telles forlengelsen fra endringsordren |
| VS-U89 (25.11) | endrer | Punkt 12: innsigelsen etter punkt 5 tredje ledd er ikke en egen handling |
| GFK-U31 (27.11) | presiserer | Beslutningsdelen: nytt nummer på brevet gir ny godkjenning. Tredje setning faller etter GFK-U34 E5 |
| MM-U63 (27.11) | endrer | Punkt 68 og designdelen: rettingen av datoen gjelder straks, uten aksept, og vises ikke som tilbud (Følge i MM-U63) |
| GFK-U34 (04.12) | endrer (eget samlevedtak) | E2: «krever hele kjeden» er ubegrenset fullmakt. E4: punkt 3 står |
| EO-U42 (15.12) | endrer og presiserer | Punkt 22 (utsagn uten krav), 23, 35, «Fullmakt og verdi»; andre setning i punkt 54 blir uten innhold |
| GFK-U35 (15.12) | endrer | «Fullmakt og verdi»: anslaget for enhetspriser og regningsarbeid |
| KA-U67 (07.11) og KA-U91 (15.12) | presiserer EO-U38 punkt 23 og EO-U39 punkt 23 | Kravpostene i utsagnet og oppgjørsformen |
| EO-U44 (16.12) | presiserer, beslutning | Punkt 28 i første versjon |
| GFK-U37 (16.12) | presiserer | «Fullmakt og verdi»: et fradrag teller 0 kr |
| EO-U45, EO-U46, EO-U47, EO-U48, GFK-U38 (17.12) | se Følge | Punkt 19, 21, 23, 35–40, «Fullmakt og verdi», designdelen |

Ikke tatt inn: VS-U95, MM-U64 og MM-U70 presiserer tillegg utenfor punktene i versjon 3. OV-U12,
OV-U46, OV-U124, LV-U53 og GR-U36 hører til kjeden for OV-U6. OV-U124 er i tråd med punkt 46, som står.

## Motsigelser

Alle kan leses sammen uten valg, unntatt M7. Sammenslåingen står i utkastet.

- **M1 «Fullmakt og verdi».** Versjon 3 sier at et utsagn uten samlet beløp krever hele kjeden.
  GFK-U35 krever et anslag, KA-U91 viser dit, og GFK-U37 og GFK-U38 setter et fradrag til 0 kr. «Der
  endringsordren ikke svarer på et krav som er sendt, gjelder kravet» står i versjon 3 og i EO-U42
  («og til kravene endringsordren ikke svarer på»). EO-U48 lar begge gjelde bare en registrert
  endringsordre. «Hele kjeden» er ubegrenset fullmakt etter GFK-U34 E2. GFK-U35, EO-U48 og GFK-U38
  sier selv at de endrer eller snevrer inn, så den senere regelen går foran.
- **M2 Dagene for fullmakten.** For en registrert endringsordre uten post om fristen teller dagene
  byggherren har godkjent (EO-U45), mens kravet gjelder for fullmakten (EO-U48, P1). De gjelder ulike
  ting: verdien av fristsporet regnes av kravet (GFK-U29 punkt 3), og de godkjente dagene flytter
  datoen hverdagene telles fra i andre saker (GFK-U29 punkt 7 og 8; S1 i #2999).
- **M3 Enigheten og datoen.** EO-U41 tar KOE-saken ut når endringsordren gjengir enigheten. EO-U46 og
  EO-U48 (P2) lar enigheten telle i datoen ved en post på 0 eller et avslag, fordi endringsordren da
  ikke gjengir den. Tilfellene utelukker hverandre. En post som avviker fra en registrert enighet uten å
  være 0 (punkt 25), er ikke dekket av noen av dem. Det er utenfor grensen for versjon 4, og utkastet
  fyller ikke hullet (se «Utenfor versjon 4»).
- **M4 Punkt 35.** EO-U42 og EO-U48 sier begge noe om den nye KOE-en. EO-U42 legger til utsagnet uten
  krav, og EO-U48 avslaget og grensen for en registrert endringsordre. Forbeholdet til S2 («om appen
  faktisk skal la TE opprette ny KOE og "plukke ut" den posten avgjør vi ikke nå») står i Følge i
  EO-U48, og versjon 4 sier ikke mer enn punkt 30.
- **M5 Punkt 23.** KA-U67 krever samme oppgjørsform, KA-U91 tillater ulik krevd oppgjørsform og gir
  utsagnet én. KA-U67 lar utsagnet vise til hver kravpost; EO-U42 og GFK-U38 har utsagn uten kravpost.
  KA-U91 og EO-U42 presiserer KA-U67.
- **M6 Punkt 19 og EO-U47.** EO-U47 sier både at setningen om sporene ikke er med, og hva den nevner.
  For en sak om svikt eller et annet forhold som ikke er en endring: uten noen post for saken er den ikke med. Med en post, også en post et krav i saken inngår i, nevner
  den sporene, men ikke et avslag. Byggherren tar uansett stilling til hvert krav etter EO-U48.
- **M7 «Post» og «utsagn».** Versjon 3 sier «utsagn». EO-U46–EO-U48 og GFK-U38 sier «post» om det
  samme, og EO-U48 skiller posten fra avslaget, som begge er utsagn. KA-U67 og KA-U91 bruker «post av
  de tre» om vederlagsjustering, særskilt vederlagsjustering og rigg og drift (spørsmål 1).

## Utkastet til versjon 4

Versjon 3 med disse endringene. Alternativ A er lagt til grunn i spørsmål 1 og 2. Kildene står i
parentes.

- **Punkt 12:** «innsigelser etter punkt 5 tredje ledd» tas ut av lista. Innsigelsen er ikke en egen
  handling, og et innlegg godtas alt. (VS-U89; E17)
- **Punkt 19:** en sak om svikt eller et annet forhold som ikke er en endring, kan inngå uten post, og
  saken lukkes. Den faste teksten og setningen om sporene er som i M6. (EO-U47; E28)
- **Punkt 21** får posten på 0 dager eller 0 kr, og avslaget som en tredje art utsagn. (EO-U46;
  EO-U48; E27; E29)
- **Punkt 22:** leddet «og ikke tilbud i et spor uten krav» tas ut. Byggherren kan gi et utsagn uten
  krav, også når endringsordren omfatter KOE-saker. Det viser ikke til en kravpost og binder etter
  punkt 27. En post et krav inngår i, er ikke et slikt utsagn. (EO-U42; EO-U48; E21)
- **Punkt 23** får kravpostene og oppgjørsformen som i M5, at et krav inngår i én post, at et fristkrav
  bare inngår i en post om fristen og en kravpost om vederlag bare i en post om vederlag, og at et
  fradrag uten beløp gjelder ingen kravpost. «Samles per post av de tre» står. (KA-U67; KA-U91;
  EO-U48; GFK-U38; E23; E29; E30)
- **Punkt 29–34, 40, 55, 56 og 65:** totalentreprenøren godtar ikke et utsagn. Punkt 31 og 32 blir
  uten innhold og står med en henvisning. Andre setning i punkt 33 er EO-U40. (EO-U40; E15)
- **Punkt 35:** uenighet i et utsagn, også et avslag og et utsagn uten krav, går gjennom en ny KOE som
  viser til endringsordren og utsagnet. «Eller er et krav ikke besvart» og kategorien for et krav
  endringsordren ikke svarte på gjelder bare en registrert endringsordre. (EO-U42; EO-U48; E21; E29)
- **Punkt 36–40:** avslaget er et utsagn i kjeden. Det som erstatter det, kan være en post, også på 0,
  eller et nytt avslag. (EO-U48, P4; EO-U46; E29)
- **Punkt 54:** andre setning blir uten innhold. (EO-U42; E21)
- **Punkt 68:** rettingen gjelder straks som totalentreprenørens siste opplysning og endrer ikke
  utfallet. Setningen om at byggherren ikke kan godta den, tas ut. (MM-U63; E20)
- **Punkt 69 (nytt):** valget for hvert krav og hver kravpost uten post, det brevet sier, og at
  sendingen stopper uten et valg for hvert krav. (EO-U48 s1–s6; E29)
- **Punkt 70 (nytt):** avslaget er byggherrens standpunkt, ikke et tilbud, også for et krav partene er
  enige om, og det løsningen ikke avgjør. (EO-U48, P2; E29)
- **Punkt 71 (nytt):** for en registrert endringsordre gjelder punkt 69 og 70 ikke. Brevet gjengis
  (punkt 54), og uten post om fristen teller de godkjente dagene. (EO-U48, P1; EO-U45 s1–s3; E26)
- **Designdelen:** skjemaet har valget i punkt 69, og brevet og skjemaet sier «avslår». En retting av
  datoen i en lukket sak vises ikke som et tilbud. (EO-U48, P5; MM-U63; E20; E29)
- **«Fullmakt og verdi»** settes sammen slik M1–M3 sier: utsagnet uten krav (EO-U42), anslaget og
  bekreftelsen (GFK-U35; KA-U91), fradraget (GFK-U37; GFK-U38), et avslått krav 0 og et krav som inngår,
  dekket av postens verdi og anslag (EO-U48), post på 0 og avslag om fristen (EO-U46; EO-U45 s4), dagene
  (EO-U40; EO-U41), og ubegrenset fullmakt for «hele kjeden» (GFK-U34 E2). Resten står. (E15; E16;
  E19; E21; E22; E25; E26; E27; E29; E30)
- **«Når saken inngår»** får ny godkjenning ved nytt nummer, slik GFK-U34 E5 har endret GFK-U31. (E18)
- **«Sum og kode»** får summen etter MM-U38 fra KA-U91, GFK-U35 og GFK-U37. (E22; E23; E25)
- **Punkt 28** får en henvisning til avsnittet om første versjon i beslutningsdelen.
  **Beslutningsdelen, nytt avsnitt:** regningsarbeid i første versjon. (EO-U44; E24)

**Endret innhold i versjon 4.** E15 EO-U40. E16 EO-U41. E17 VS-U89. E18 GFK-U31 med GFK-U34 E5. E19
GFK-U34 E2 og E4, som henvisning. E20 MM-U63. E21 EO-U42. E22 GFK-U35. E23 KA-U67 og KA-U91. E24
EO-U44. E25 GFK-U37. E26 EO-U45. E27 EO-U46. E28 EO-U47. E29 EO-U48. E30 GFK-U38. E31 forholdene etter
spørsmål 2: versjon 4 tar over forholdene i Følge til EO-U39. Forholdene til OV-U12, OV-U46, OV-U124,
LV-U53 og GR-U36 står etter OV-U92 (c): versjon 4 rører del F (punkt 54 og 55), men ikke det de
endrer i kjeden for OV-U6.

## Spørsmålene til oppdragsgiver

1. **«Post» og «utsagn» i versjon 4.**
   - **A (anbefalt):** «En post er et utsagn om vederlag eller frist som er byggherrens tilbud eller
     gjengir en registrert enighet. Et avslag er et utsagn, men ikke en post. ‹Utsagn› i punkt 1–68
     står. ‹Post av de tre› i punkt 23 er vederlagsjustering, særskilt vederlagsjustering og rigg og
     drift.» Forhold: presiserer EO-U46, EO-U47, EO-U48 og GFK-U38; i tråd med KA-U67.
   - **B:** «post» erstatter «utsagn» i hele versjon 4 for det byggherren gir, og avslaget kalles
     «avslag». Avslaget er fortsatt et utsagn i kjeden i punkt 35–40 (EO-U48, P4). Forhold: endrer
     ordet i punkt 21–40 og 54–58, ikke innholdet.

   Belegg: EO-U48, «det utsagnet som erstatter det, kan være en post, også på 0, eller et nytt avslag»,
   og P3 i #2999. Anbefaling: A. Den følger EO-U48 og skriver ikke om punktene. Begge alternativene gir «post» to
   betydninger i punkt 23; A sier dem uttrykkelig. Styrer: ordene i versjon 4 og i domenetabellen; brevteksten følger språkfila.
2. **Formen (prosess).**
   - **A (anbefalt):** en ny post opphever EO-U39, slik versjon 3 opphevet versjon 2 (svar 4 A i
     #1534), og tar over forholdene i Følge til EO-U39. Den samler EO-U40, EO-U41, EO-U42, EO-U44,
     EO-U45, EO-U46, EO-U47, EO-U48, GFK-U35, GFK-U37, GFK-U38, KA-U67 og KA-U91 og opphever dem ikke.
     VS-U89, GFK-U31 og MM-U63 står med sine forhold, fordi det meste av innholdet deres hører til andre
     temaer. Forholdene til postene som samles, står (OV-U92 (c)). Forholdet «KA-U67 presiserer EO-U38»
     står også etter (c); versjon 4 samler KA-U67 og har selv innholdet.
   - **B:** versjon 4 opphever postene den tar hele innholdet fra (OV-U92 (a), «henvisningene gjelder
     samlevedtaket»).

   Belegg: README-fila for registeret, «Forholdene», og OV-U92. Anbefaling: A. Postene beholder
   spørsmålet og svaret som bevis, og en henvisning til dem gjelder samlevedtaket. Styrer: vedtaks-PR-en.

## Svaret

Oppdragsgiver 17.12, ordrett: «1A 2A på samlevedtaket» (orkestratoren, ført i PR #3079). Spørsmålene
over står slik de ble stilt.

- **1: A.** B er forkastet.
- **2: A.** B er forkastet. Utkastet til versjon 4 gjelder slik det står.

## Verifikasjon og grenser

Lest, ikke kjørt: `--gjeldende`, `--kjede` og `--vis` for postene i tabellen, GFK-U34 med `--gjeldende`,
GFK-U29 punkt 3, 7 og 8, spørsmålsfila for #2999, kommentarene 6623423185 og 7462800128 og vurderingen
av versjon 3. `--sjekk` er kjørt for varselet om EO-U39. NS 8407 er ikke slått opp: ingen motsigelse
avhenger av ordlyden. Anslaget etter GFK-U35 gjelder etter ordlyden også en registrert endringsordre («hvert utsagn i en
endringsordre»), og «Gir byggherren et overslag i brevet, er overslaget anslaget» passer med det.
Alternativene og utkastet er prøvd én gang mot vedtakene av en subagent 17.12, og de ti funnene er rettet.

## Utenfor versjon 4

- Om en registrert enighet teller i datoen når endringsordren har en post som avviker fra enigheten
  uten å være 0 (punkt 25), sier ingen post. EO-U41 gjelder en gjengivelse og EO-U46 en post på 0.
  Det er et eget spørsmål, ført i [#2999](https://github.com/khjohns/endringsmeldinger/issues/2999#issuecomment-7808067947).
