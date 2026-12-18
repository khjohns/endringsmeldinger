# Vurdering: rapportering på saksnivå og prosjektnivå

Dato 02.12.2026. Kontrollert mot `main` på commit `69158f7d`. Grunnlaget er metodeprøven i
utkastet PR #1124 (21.10), issuet #554 og vedtakene som er lenket under. Vurderingen er ikke
vedtatt. Den samler vurderingen fram til rapporteringen bygges, og innholdet i tabellene
avgjøres da etter [HF-U3](plans/vedtak.md#hf-u3).

## Spørsmålet

Hvilke data trenger prosjektlederen og partene på to nivåer: én KOE-sak, og alle KOE-sakene i
prosjektet? Hvordan lages dataene, uten at rapporten blir en ny kilde for regler?

## Hva som står fra PR #1124

PR #1124 prøvde rapportmodellen mot et syntetisk forløp før vedtakene om endringsordren.
Dette står:

- Rapporttabellene lages av brevene gjennom kjernen. De kan lages på nytt og brukes aldri til
  en bindende handling ([HF-U3](plans/vedtak.md#hf-u3), [B-10](plans/vedtak.md#b-10)).
- Grain for faktaraden er sak × spor × saksversjon: totalentreprenørens krav, byggherrens
  standpunkt (også det subsidiære), enigheten, hvem som venter, og ID-ene til brevene.
- Testtilfellene: en erstattet kravversjon telles ikke to ganger, en sen varseldato endrer ikke
  et historisk målegrunnlag, og en frosset rapport kan gjenskapes fra sitt prefiks.

Hendelsestypene, kommandoene og feltene prøven leser, er sannsynligvis utdatert. Prøven
mangler EO-sakene helt. Den brukes som underlag, ikke som kode å rette.

## Hva vedtakene om endringsordren betyr

Kilden er [samlevedtaket for endringsordren, versjon 3](plans/vedtak.md#samlevedtak-eo-3)
([EO-U39](plans/vedtak.md#eo-u39)), med [EO-U40](plans/vedtak.md#eo-u40) og
[EO-U41](plans/vedtak.md#eo-u41).

- **EO-saken er en egen sak.** Den omfatter én eller flere hele KOE-saker, og en KOE-sak inngår
  i høyst én endringsordre. En endringsordre kan stå alene uten KOE-sak (EO-U39 punkt 5–7
  og 22).
- **Det er endringsordren som lukker KOE-saken**, også når uenigheten består (punkt 9).
  Godkjenning av forholdet lukker den ikke (punkt 10). Det er to milepæler.
- **Enighet registreres i KOE-saken** ([HF-U9](plans/vedtak.md#hf-u9)). Vederlag og frist i en
  endringsordre er byggherrens tilbud, eller en gjengivelse av en registrert enighet (punkt
  21). Totalentreprenøren godtar ikke et utsagn i endringsordren, og fravær av protest
  registreres ikke som enighet (EO-U40).
- **Uenighet etter endringsordren går i en ny KOE**, og et utsagn som gjør opp et bestridt
  utsagn, erstatter det (punkt 35–40, [EO-U29](plans/vedtak.md#eo-u29)).
- **Løsningen avgjør ikke** hvilken av flere enigheter om samme oppgjør som gjelder, eller om
  endringsordren endrer det som er avtalt (punkt 59–64).

Følger for rapporteringen:

1. **Summen i endringsordrene kalles ikke «avtalt».** Ordene er «krevd», «byggherrens svar»,
   «registrert enighet», «i endringsordre» og «bestridt».
2. **Dobbelttelling gjelder to kjeder:** kravversjonene i KOE-saken, og utsagnene som erstatter
   hverandre i endringsordrene, med differanseregelen for en KOE som bestrider et utsagn
   ([EO-U28](plans/vedtak.md#eo-u28), EO-U29).
3. **Kilden vises.** En registrert endringsordre telles i summen, og summen viser
   registreringen, ikke brevet ([EO-U27](plans/vedtak.md#eo-u27),
   [EO-U33](plans/vedtak.md#eo-u33)).
4. **Endepunktet for en KOE-sak er at den lukkes**, av en endringsordre eller etter
   [GR-U27](plans/vedtak.md#gr-u27). Enighet er en egen milepæl. Det svarer langt på vei på det
   andre åpne spørsmålet i PR #1124 om hva som avslutter «tid uavklart».

## Nivåene

Oppdragsgiver svarte 02.12 ja til begge anbefalingene under. Svarene er ikke ført som vedtak.

| Nivå | Innhold |
| --- | --- |
| KOE-sak | Krav, svar og enighet per spor, og milepælene. Merket «Inngår i EO-…» sier bare at saken er knyttet til endringsordren ([EO-U13](plans/vedtak.md#eo-u13)) |
| EO-sak | KOE-sakene den omfatter, og utsagnene per spor og post, hvert med status: står, bestridt i en ny KOE, eller erstattet |
| Endringsforløpet | Kjeden fra første KOE til siste endringsordre: KOE → EO → ny KOE → ny EO. Et eget nivå (oppdragsgiver 02.12) |
| Prosjekt | Aggregat over forløpene. Kategoriene følger nøkkeltallene i [MM-U38](plans/vedtak.md#mm-u38) og [OV-U61](plans/vedtak.md#ov-u61), med tid og historikk lagt til (oppdragsgiver 02.12) |

Fra MM-U38 følger at dagene ikke summeres (punkt 33.5), at ukjent beløp telles for seg og ikke
som 0, og at krav i saker som ingen endringsordre omfatter, og endringsordrene, står side om
side.

Mål som følger av vedtakene: saker med godkjent forhold som ikke er formalisert i en
endringsordre, og hvor lenge; endringsordrer med bestridte utsagn; fristforlengelse regnet fra
endringsordren (EO-U41).

## Egne tabeller for rapporteringen

Anbefalingen er egne tabeller, som en avledet projeksjon i et eget skjema.

**Hvorfor:** `koe.kjernebuffer` lagrer visningen per sak som et dokument, og det lar seg ikke
aggregere i SQL over prosjektet. Historikk og rapport per dato krever rader per
gyldighetsperiode. Fabric bør speile flate tabeller, ikke journalen, så domenereglene ikke
kopieres dit.

**Prinsippene:**

1. **Kjernen lager radene, og SQL bare summerer.** Kjernen klassifiserer hver rad (kategori
   etter MM-U38, og om raden teller i summen), så `SUM` og `COUNT` blir riktige uten
   domeneregler i T-SQL eller Fabric.
2. **Tabellene kan bygges på nytt fra journalen.** Hver rad bærer projeksjonsversjonen,
   regelversjonen og saksversjonen, som kjernebufferen. En ny regelversjon gir en full
   gjenoppbygging.
3. **Tabellene skrives etter hendelsen, ikke i samme transaksjon**, så en rapport aldri kan
   hindre et varsel. Rapporten oppgir saksversjonen den er regnet fra.
4. **Ingen regel og ingen skrivesti leser tabellene** (B-10). En arkitekturtest bør håndheve
   det.
5. **Samme tilgang som ellers:** `prosjekt_id` på hver rad, bare sendte brev, aldri interne
   notater eller utkast. Nivået som kan speiles til Fabric, venter på IKT (#78).

**Skisse:**

| Tabell | Grain |
| --- | --- |
| `sak` | Én rad per KOE- eller EO-sak: type, forløp, kategorien av forholdet og milepælene (opprettet, forhold godkjent, inngått i EO, lukket) |
| `spor_tilstand` | Sak × spor × gyldighetsperiode: krav, svar prinsipalt og subsidiært, registrert enighet og kategori etter MM-U38 |
| `eo_utsagn` | Ett utsagn i en endringsordre: spor eller post, beløp eller dager, kilde (sendt eller registrert), status og etterfølger |
| `forloep_kobling` | Kantene i forløpet: KOE → EO → ny KOE |

**Tidspunktet:** tabellene kan lages av journalen når som helst, så ingenting går tapt ved å
vente til etter første ekte sak. Det som må være riktig fra start, er at journalen lagrer det
kjernen leser.

## Sammenheng mellom forholdet og kravene over flere saker

Dette kan leses uten nye data:

- kategorien av forholdet (hovedkategori og underkategori) i hver KOE-sak, krysset med kravene
  og svarene;
- byggherrens standpunkt til forholdet: godkjent, avslått eller preklusjon påberopt;
- endringsordren, som samler saker som henger sammen ([EO-U30](plans/vedtak.md#eo-u30));
- forløpet og sakene som viser til hverandre ([OV-U57](plans/vedtak.md#ov-u57)).

Det som mangler, er en strukturert kobling «disse sakene gjelder samme hendelse». Vedtakene
holder løsningen unna en slik vurdering ([EO-U11](plans/vedtak.md#eo-u11), OV-U61).

| | Hva | Vurdering |
| --- | --- | --- |
| A | Bare koblingene over | Ingen nye data og ingen rettsvirkning. Anbefales nå |
| B | Partene oppgir koblingen i brevet | Blir et utsagn med mulig juridisk vekt, for eksempel om et varsel dekker flere saker. Krever et vedtak |
| C | Hvert team grupperer sakene for eget bruk | Ingen rettsvirkning, utenfor journalen som notatene, skjermet per team og kan endres. Dekker behovet til prosjektlederen |

Anbefalingen er A nå og C når rapporteringen bygges. En sum over en gruppe opplyser at krav i
flere saker kan gjelde samme kostnad (OV-U61).

## Svar fra oppdragsgiver 18.12

Oppdragsgiver svarte 18.12 på fem spørsmål om første versjon. Svarene står ordrett i #3098 og
#3102, og er ikke ført som vedtak. Fabric vurderes ikke nå.

| Spørsmål | Svar | Følges i |
| --- | --- | --- |
| Hvem leser rapporten | Begge parter, med samme tall og bare sendte brev | #3099 |
| Hvor lenge et krav har stått ubesvart | Vises som datoer og antall dager, uten vurdering av frister eller preklusjon | #3098, #3100 |
| Stand per dato | Venter. Første versjon viser standen nå | #3102 |
| Egne rapporttabeller | Venter. Rapporten utleder sakene fra journalen ved hvert kall, som sakslisten | #554 |
| Rapportside eller Excel | Begge, med Excel-eksporten først | #3099, #3100, #3101 |

Svaret om rapporttabellene går foran anbefalingen i «Egne tabeller for rapporteringen». Skissen
der står som underlag for #554. PR #1124 er lukket uten merge.

## Åpne spørsmål

1. Skal svarene om hvem som leser rapporten, og om dagene et krav har stått ubesvart, føres som
   vedtak? Avklares før bygging (#3098).
2. Gruppering på tvers av saker: A, B eller C?
3. Tidsmålene for varsling fra PR #1124: egne mål for det første varselet løsningen kjenner og
   for et varsel partene oppgir.

## Verifikasjon og grenser

Lest ut av vedtaksfila og vedtaksregisteret: EO-U10–EO-U41, samlevedtaket for endringsordren
versjon 3, HF-U3, HF-U9, MM-U37, MM-U38, OV-U57 og OV-U61. Lest fra PR #1124: beskrivelsen og
`tabeller.md`. Lest i koden: `KATEGORIER` i `kjerne/regler/typer.ts` og
`kjerne/utledning/buffer.ts`, og `koe.kjernebuffer` i `docs/datamodell/tabeller.toml`.

Ikke kontrollert: om dagens kjerne utleder alle feltene i skissen, hvor dyr en full
gjenoppbygging er, og Azure SQL eller Fabric. Ingen kode er kjørt.
