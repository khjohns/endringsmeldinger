---
paths:
  - "kjerne/**"
---

# Kjernen

Reglene som gjelder hele kjernen, og at den er ren kode, står i `CLAUDE.md` under
«Domenekjernen». Denne fila har hvordan det håndheves, og det som gjelder modulene i
`kjerne/` og flyttinger mellom dem (#1695).

Arkitekturtesten i `kjerne/tester/` håndhever at kjernen ikke importerer noe utenfor mappa,
og hva reglene leser. Regelversjonsvakten i CI krever nye versjoner når kjernen endres
(«Versjonene» under). Lagringstestene mot testbasen i SQL Server står i
`sprakprove/kjernelagring/`.

## Hva reglene leser

Arkitekturtesten i `kjerne/tester/` håndhever hva reglene leser: hvert felt og hver importert verdi som er deklarert i kjernen, står i hvitelisten `LESBART` med en klasse, som utsagn, relasjon, frosset eller predikat, og eventuelt de modulene eller funksjonene som får lese det. En oppsummering har ingen klasse, så et nytt felt eller en ny import med en oppsummering gir rød test til den er klassifisert. Testen ser ikke alt, for eksempel ikke en status som en funksjon i samme modul regner ut og returnerer; grensene står i modulheaderen i testen. Radene i `LESBART` står i `kjerne/tester/lesbart/`, i én fil per område i kjernen (dokumentene, utledningen, utregningen, regelsettet, kommandoene, formatet, journalraden og brevteksten), og klassene i `lesbart/klasse.ts`. Et nytt felt reglene leser, klassifiseres i fila for området som leser det. Søk først etter eieren og feltet i alle filene: en rad uten `steder` tillater alle lesere, også der en annen rad har en begrensning. Kjente avvik står i en lukket liste med issuet som fjerner dem.

## Versjonene

Regelsettet står i `kjerne/regler/`; endres det, økes `REGELVERSJON` der. Endres resten av kjernen, økes `PROJEKSJONSVERSJON` i `kjerne/versjon.ts`. `kjerne/frosset/` bestemmer hva beslutningsgrunnlaget fryser, så endres en fil der eller frysingen eller teksten i et spor (`kjerne/spor/<spor>/frysing.ts` og `tekst.ts`), økes begge. Regelversjonsvakten i CI krever det, men ikke for en flytting som bare endrer importstiene, og heller ikke når bare kommentarene er endret (#1549). Ordlyden (`frosset/ordlyd.ts` og `ordlyd.ts` i sporene) krever bare `PROJEKSJONSVERSJON`, fordi en endring som bare gjelder ordene, ikke gir ny regelversjon (MM-U58, #2298, #2596). En flytting fra sammensetningen til ordlyden krever likevel `REGELVERSJON`, fordi dekningen ikke krymper ved en flytting.

Vakten sammenlikner med `main` slik den er når jobben kjører, så en annen kjerne-PR som
merges først, kan kreve et nytt tall. Orkestratoren oppdaterer da PR-en med
`.github/scripts/oppdater_kjerne_pr.py`, som fletter, øker og skriver de genererte
filene i én push ([orkestreringsskillen](../skills/orkestrering/merge.md#4-merge)). Løs
ikke en konflikt i `REGELVERSJON` eller `PROJEKSJONSVERSJON` ved å ta grenens tall: det
nye tallet må være høyere enn det `main` har.

## De faste journalene

`docs/domenetabell/journalsett/` har saker slik kjernen har skrevet dem, og hver ny utgave
skal lese dem (#1058). Settet kan bare utvides, og `.github/scripts/journalvakt.py` håndhever det.

- **En sak blir ikke forstått** (`journalsett.test.ts`): rett kjernen, ikke settet. Et felt som
  skifter navn eller blir påkrevd, må fortsatt kunne leses slik det er lagret.
- **Et nytt krav til innholdet prøves når brevet sendes**, i `kommandoer/`, og ikke når et lagret
  brev leses (MM-U43 punkt 8). Leseren og `utledning/kontroller.ts` avviser bare det som gjør
  at dataene ikke henger sammen.
- **Utledningen sier noe annet om en sak**: er det meningen, kjør
  `node kjerne/tester/journalsett.ts --les-paa-nytt`. Skriv i PR-en hvilke saker som leses
  annerledes, og hvorfor (MM-U60 punkt 12).
- **En ny form mangler i settet** (`journalsettformene.test.ts`): kjør
  `node kjerne/tester/journalsett.ts --legg-til <issuenummer>`. Hver PR får sin egen fil.
- **Settet kan lages på nytt** fram til første ekte sak, for eksempel når formatet endres og de
  gamle radene ikke skal leses:
  `node kjerne/tester/journalsett.ts --lag-paa-nytt <issuenummer> "<grunn>"`. Kommandoen fører
  grunnen i `omstarter.json`. Etter første ekte sak er settet låst av `FOERSTE_EKTE_SAK` i
  `.github/scripts/journalvakt.py`.

## ID-en til en ny feilinnføring

En ny feilinnføring i `kjerne/tester/feilinnfoering.ts` får nummeret til issuet den hører
til, og en liten bokstav: `F2280a`, `F2280b` og så videre, uten bindestrek. Da velger to
parallelle PR-er ikke samme ID. ID-en må være unik i lista; `--ankre` stopper ved like
ID-er. Eksisterende ID-er, som `F797` og `F12b`, endres ikke.

Nye poster legges til på slutten av lista. Får grenen konflikt der mot `main`, fletter
`oppdater_kjerne_pr.py` lista: lista i `main`, så grenens nye poster. Har `main` alt
ID-en, får grenens post neste ledige ID, og skriptet skriver omnummereringen. En post
grenen har endret, tas med når `main` ikke har endret den. Skriptet stopper når grenen
fjerner en post, eller når begge sider har endret samme post ulikt (#2342).

## Hvor koden hører hjemme

- **En domeneregel ligger i `regler/` eller `utledning/`, ikke i `frosset/`.** En kontroll
  av en vurdering etter en bestemmelse, for eksempel punkt 34.1.2 eller punkt 34.2.2, er en regel
  og står i `regler/`. `frosset/` leser kravet, regner ut og fryser svaret og skriver
  teksten. Kontrollen etter OV-U23 står i utregningen fordi den er en del av lesingen av
  postene i kravet.
- **`regler/` når ikke `frosset/`**, heller ikke frysingen og teksten i et spor eller gjennom
  en annen modul. Arkitekturtesten håndhever det. En regel som trenger noe fra kravet, tar
  verdien den trenger, som kategoriene som tekst, og ikke `Krav`
  (`regler/svarkontroll.ts`).
- **`format/` når ikke `frosset/`**, heller ikke formatfila i et spor eller gjennom en annen
  modul, så leseren og teksten ikke importerer hverandre (#2844). Arkitekturtesten håndhever
  det. Det leseren prøver i brevet løsningen har frosset, som punktene, den låste teksten,
  merkingen og tittelopplysningene, står i `format/brevet.ts`, og `frosset/` leser det derfra.
- **Kravinnholdet og utregningen i svaret leses gjennom formatfila for sporet**
  (`spor/<spor>/format.ts`), med typen for sporet. En ny lesing av `Krav.innhold` eller
  `Svar.utregning` legges der, ikke som en ny typekonvertering hos kalleren. Det gjelder også
  serveren og visningen.
- **Teksten står i tekstlaget**, delt i sammensetning og ordlyd (MM-U58, #2297).
  Sammensetningen er brevteksten i `frosset/brevtekst.ts`, byggeklossene den deler med teksten
  i sporene i `frosset/brevdeler.ts`, brevblanketten i `frosset/blankett.ts` med byggeklossene
  i `frosset/blankettdeler.ts`, titlene i `frosset/brevtittel.ts`, linjen for byggherrens
  standpunkt i `frosset/linje.ts`, det de deler med visningen i `frosset/tekst.ts` og teksten
  som er sporets egen, i `spor/<spor>/tekst.ts`. Den gjør oppslagene i journalen, velger
  punktene, lagene og forbeholdene, avviser det som ikke kan uttrykkes, og kan lese regler.
  Ordlyden står i `frosset/ordlyd.ts` og `spor/<spor>/ordlyd.ts`. Den gjør ferdig sammensatte
  data om til tekst med bare ordlyd- og typeimporter og uten avvisninger.
- **Det som er sporets eget, står i `kjerne/spor/<spor>/`**, i én fil per rolle (#1783):
  `format.ts` (`format/`), `frysing.ts`, `tekst.ts` og `ordlyd.ts` (`frosset/`), `utledning.ts` og
  `visning.ts` (`utledning/`, og visningen er visning) og `kommando.ts` (`kommandoer/`). En
  rollefil hører til mappen rollen står for, så grensene og versjonene for den mappen gjelder
  den, og arkitekturtesten avviser en annen fil i `spor/`. Rollene står i `ROLLER` i
  arkitekturtesten, og vaktene i Python prøves mot dem. Den felles modulen slår opp i sporet
  gjennom en `Record<Spor, …>` for rollen. Regelsettet for sporet står i `regler/`.
- **Tabellene et spor fyller** (#1877). Hver rollefil gir et innslag `<TABELL>_I_<SPORET>` til
  en `Record<Spor, …>` i den felles modulen, og typen i tabellen er kontrakten. Les typen, ikke
  et annet spor:

  | Rollefil | Tabellen og typen |
  | --- | --- |
  | `format.ts` | `TILLATTE_STANDPUNKTER` (`format/format.ts`), `SVARLESING` (`Svarlesing`, `format/leser.ts`) og `UTREGNINGSSKJEMA` i kravsporene. `STANDPUNKT` i `format/format.ts` slås opp etter standpunktsart, ikke spor, og sporet gir skjemaene for sine arter |
  | `frysing.ts` | `FRYSING` (`Svarsfrysing`, `frosset/standpunkt.ts`), `UTREGNING` (`Svarsutregning`, `frosset/utregning.ts`) og `SAMMENLIKNES` i kravsporene |
  | `tekst.ts` | `BREVTEKST` (`Sporsbrevtekst` og `Kravsporsbrevtekst`) og standpunktene (`frosset/brevtekst.ts`), `LINJE` (`Sporslinje`, `frosset/linje.ts`) |
  | `utledning.ts` | `KONTROLLER` (`Sporskontroller`, `utledning/kontroller.ts`) |
  | `visning.ts` | `VISNING` (`Sporsvisning`, `utledning/visning.ts`) |
  | `kommando.ts` | `KRAVFORM` (`Kravform`), `FORUTSETNINGER` (`Sporsforutsetninger`), `NYTTELAST` (`Sporsnyttelast`), `SKRIVING` (`Sporsskriving`), `STANDPUNKTER` (`Sporsstandpunkter`), `ENIGHETSVEI` (`Sporsenighetsvei`, bare i kravsporene) og `LAG` (`Sporslag`, med `lagI<Sporet>`) i `kommandoer/` |

  `ordlyd.ts` fyller ingen felles tabell; ordene leses av `tekst.ts` i sporet. En ny regel i ett
  spor legges i rollefilen og i typen den fyller, ikke som en gren på sporet i den felles
  modulen.
- **Et navn betyr én ting i sporet** (#1783). To rollefiler i samme spor har ikke samme
  navn på toppnivå, og arkitekturtesten håndhever det. Et innslag har sporet etter `_I_`, og
  et nytt innslag heter som den felles tabellen det fyller (`KRAVFORM_I_FRISTEN` i
  `KRAVFORM`). Eldre tabeller med andre navn på innslagene, som `LINJE`, `BREVTEKST` og
  `SVARLESING`, beholder dem. Navnene som er byttet, står i
  [domenetabellen](../../docs/domenetabell/README.md#navn-i-kjernen).

## En ny kommandotype eller utsagnsart

Stedene står i rekkefølgen arbeidet går, med `'trekk'` som eksempel (#2844). Les hvert sted
for det det krever; oppskriften gjengir ikke innholdet.

1. **Raden i [handlingsregisteret](../../docs/datamodell/handlinger.toml)** og vedtaket
   OV-U97 krever, før koden endres (leveranseskillen, «Før kode endres»). Raden har
   handlingsnøkkelen og kommandotypen. Arten og feltene i journalen føres i
   `docs/datamodell/kjernehendelser.toml`. `handlingsregister.test.ts` og `register.test.ts`
   prøver begge mot kjernen.
2. **Typen.** En kommandotype legges i `Kommando` (`kommandoer/kommando.ts`), en utsagnsart i
   `Utsagn` (`typer.ts`), og en ny handlingsnøkkel i `Handlingsnoekkel`
   (`kommandoer/forutsetninger.ts`).
3. **Kjør `npx tsc -p kjerne/tsconfig.json`.** Hver tabell med typen som nøkkel og hver
   `switch` som må svare, gir en typefeil til den nye verdien har sin gren: skjemaene
   (`SKJEMA`, `UTSAGN`), hvem som sier det (`PART_FOR_UTSAGN`, `PART`), handlingsnøklene til
   kommandoen (`handlingsnoekler`), forutsetningene for nøkkelen, nyttelasten, skrivingen, utledningen (`utled.ts`) og teksten i brevet (`utsagnstekst`).
   En ny standpunktsart gir på samme måte `STANDPUNKT` og byggeklossene, og sporets tabeller
   i «Hvor koden hører hjemme».
4. **Stedene typesjekken ikke ser**, fordi en verdi som mangler, er et gyldig svar. Ta stilling
   til hvert:
   - om brevet får tittel av utsagnet: `UTSAGN_MED_TITTEL` (`format/brevet.ts`) og
     `tittelen` (`frosset/brevtittel.ts`);
   - om utsagnet kan endre utfallet: `ENDRER_UTFALLET` (`utledning/registreringen.ts`);
   - om utsagnet får virkning når brevet sendt utenfor løsningen legges til:
     `REGISTRERT_MED_VIRKNING` (`utledning/registreringen.ts`);
   - om et annet brev kan vise til det: `typenAv` (`frosset/brevtekst.ts`);
   - om handlingen tilbys: typene `handlinger` går gjennom (`kommandoer/handlinger.ts`);
   - om utledningen sender den nye lista videre, som `trekk` til `kontroller.ts` og
     `utfylling.ts`.
5. **`LESBART`** for hvert nytt felt reglene leser («Hva reglene leser»).
6. **Testene**: kommandoen i `kjerne/tester/klient.ts` (`PART` og kommandoen fra handlingen),
   bevis-sakene og en feilinnføring etter «ID-en til en ny feilinnføring».
7. **Utenfor kjernen**: kommandoen og teksten på handlingen i Varden
   (`src/lib/components/varden/kommandoer.ts` og `tekster/handlingene.ts`), og stedet nøkkelen
   åpnes fra: skjemaet i `skjema` i raden i handlingsregisteret, eller `Sporlesing.svelte` for en
   handling uten felt, som går rett til brevkontrollen. Uten det svarer knappen at handlingen
   ikke er tilgjengelig.
8. **Versjonene og følgefilene**, etter avsnittene om dem.

Vi legger ikke en `utenGren` i `default` på disse switchene. Med `strict` og en returtype uten
`undefined` gir en manglende gren alt TS2366, og en `default` som samler resten, gir en typefeil
når verdien ikke passer typen der (`utled.ts`). `utenGren` (`typer.ts`) brukes der en gren
ellers ville falle gjennom uten å returnere.

## Når kode flyttes mellom moduler

- `fil` i feilinnføringene følger koden. Ankerstrengene beholdes, også innrykket når det
  lar seg gjøre. Endres bare innrykket, sier commiten det.
- `LESBART` (`kjerne/tester/lesbart/`) følger funksjonen. En leser som var i samme modul,
  var ikke oppført; når den havner i en annen modul, føres den som leser. Lista over lesere
  utvides ikke ut over stedene som leste før flyttingen.
- Referansene `fil#funksjon` i `docs/domenetabell/regler.json` oppdateres, og README
  skrives med `docs/verktoy/domenetabell.py --skriv`. Søk også i den levende
  dokumentasjonen, ikke i daterte vurderinger og auditer.
- Regelversjonsvakten godtar en flytting uten nye versjoner bare i tilfellene
  `.github/scripts/flytting.py` avgjør (#309, #1549). En deling er ikke et av dem, så
  `REGELVERSJON` og `PROJEKSJONSVERSJON` økes, og startjournalene skrives på nytt med `node kjerne/tester/brukerforloep.ts --skriv`.

## Følgefilene til en regelendring

En regelendring fører med seg filer utenfor koden. Søk i dem, og les bare treffene: alt
som leses, sendes på nytt i hvert senere kall til modellen (#2745).

Bygges arbeidet på en fasegren, rettes `LESBART`, startjournalene, registrene og
feilinnføringene ikke i hver PR, men samlet før grenen går til `main`
([orkestreringsskillen](../skills/orkestrering/SKILL.md#2-fordel-og-skriv-oppdragene),
«Stort arbeid bygges i faser»).

**Genereres. Kjør kommandoen og se på `git diff --stat`; les fila bare når vakttesten er rød.**

| Fil | Kommando |
| --- | --- |
| `docs/domenetabell/brukerforlop/startjournaler.json`, `rapportprosjekt.json` og `dekning.md` | `node kjerne/tester/brukerforloep.ts --skriv` |
| Tabellen og sporbarhetsblokken i `docs/domenetabell/README.md` | `python3 docs/verktoy/domenetabell.py --skriv` |

**Skrives for hånd. Finn stedene med oppslagsverktøyet, og les bare dem.**

```bash
python3 docs/verktoy/folgefiler.py <regelkode | rad-ID | fil#funksjon | funksjon | sti> ...
```

Svaret er `sti:linje` og ID-en per fil, for radene i `docs/domenetabell/regler.json`,
bevis-sakene i `bevis-saker-maalmodell.json`, kontrollpunktene i `brukerforlop/BF-*.json`,
radene i `LESBART` (`kjerne/tester/lesbart/*.ts`) og feilinnføringene i
`kjerne/tester/feilinnfoering.ts`. Hva verktøyet følger, står i docstringen.
`node kjerne/tester/feilinnfoering.ts --ankre` sier hvilke ankre endringen brøt.
