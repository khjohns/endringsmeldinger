# Målbildet for hovedlinjen

25.12.2026 ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462)). En vurdering med prøvekode. Ingenting er vedtatt, og ingen produksjonskode er endret. Kjernen er `main` på fletningen `76844ef`. Reglene står i [kommentaren om hovedlinjen](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8049952802).

![Målbildet](maalbildet.svg)

| | Lagres | Regnes ut | Vises |
| --- | --- | --- | --- |
| **Et brev** | Som i dag: innholdet, dagen det ble sendt, og hva det viser til. Det endres aldri (MM-U50) | Om det er nyere enn det siste om det samme | I tråden, med datoen |
| **Utfallet** | Ingenting | Av brevene på hovedlinjen, med reglene som finnes | Ved forholdet, hver kravpost og hver frist |
| **Et brev ved siden av** | Ingenting nytt | Hvilket brev det er eldre enn, og om parten har sagt noe nyere eller frafalt det | Merket ved utfallet, summen, sakslisten, skjemaene og endringsordren |
| **Spørsmålet** | **Nytt:** at standpunktet står eller er frafalt, brevet det gjelder, og datoen slik parten oppga den. «Ikke nå» lagres ikke | Om det er noe å spørre om | Med en gang brevet legges til, og neste gang parten sender noe |
| **Motparten viser til et eldre brev** | Det samme utsagnet, med «vist til» | Endrer ikke utfallet | I brevet |
| **Et eldre varsel** | Som i dag | Med som totalentreprenørens opplysning, også når varselet er et eldre krav | Ved varselet |
| **En rettet dato** | Eget brev, som i dag. Byggherren må også kunne gjøre det | Brevet leses med den rettede datoen | Begge datoene |
| **To brev samme dag** | Ingenting | Et brev lagt til er eldre enn det siste fra samme dag, unntatt brevet det viser til (utkast 11) | Som andre brev ved siden av |
| **Fristen** | Ingenting nytt | Av utsendte endringsordrer | Godkjente dager som ikke er med i en endringsordre, for seg |

## Hvor hovedlinjen finnes i kjernen

**I `utledKravOmEndringsordre`, før hvert brev leses inn i sporene.** Steget sier hvilke elementer i et brev lagt til som står ved siden av. Reglene kan stå urørt: Prøven endrer ingen fil i `kjerne/regler/`, `kjerne/frosset/` eller `kjerne/spor/`. Den er én ny fil på 167 linjer, der om lag 40 er sorteringen, og 54 linjer i tre andre filer ([`steget.diff`](proeven/i-kjernen/steget.diff)).

Fire ting måtte rettes underveis, og hver av dem må stå i bygget:

1. **«Om det samme» er ikke sporet.** Et svar bare på varselet skjulte et eldre svar på selve kravet. Et svar på ett varsel skjulte et svar på et annet. Krav måles mot krav, svar på krav og godtakelser. Svar på et varsel måles mot svar på det samme varselet og på kravet.
2. **Et eldre krav må fortsatt leses som varsel.** Uten det ble 73 tester i de tre testfilene om eldre krav røde.
3. **Et brev ved siden av skrives mot saken slik den sto da det ble sendt.** Funksjonen finnes (`slikDenSto`). Uten den stopper et svar på et krav som senere falt bort.
4. **Et brev som er datert før det det viser til, avvises fortsatt.** Datoen kan ikke stemme.

Ett brev kan bli delt: Svaret på forholdet kan stå ved siden av mens svaret på vederlaget går inn. Merket må derfor gjelde hvert standpunkt.

## Testene

| | Dagens kjerne | Prøven |
| --- | --- | --- |
| Røde kjernetester, av 4 610 | 0 | **65** (tidligere øvre grense: 187) |
| Røde tester i visningen og serveren, av 3 831 som ble kjørt | ikke kjørt | **3**, i to filer om innsigelsen. Kjørt før den siste rettingen (punkt 3). 2 019 tester ble hoppet over, trolig fordi de krever SQL Server |
| Alle rekkefølger av inntil tre brev, mot [fasiten](resultater/i-kjernen/fasiten.txt) | 1 005 av 1 049 like. 34 avvises og 10 er ulike | **1 049 av 1 049** |
| Inntil fire brev, hvert 24. forløp | ikke kjørt | 5 656 av 5 658 |

De 65 røde ([lista](resultater/i-kjernen/rode-tester.txt)):

- **57 er regler som endres.** Et eldre svar, en eldre godtakelse eller en eldre innsigelse virker i dag, og står nå ved siden av.
- **8 mangler i prøven:** seks i arkitekturtesten (hvitelisten), en fast journal som leses annerledes, og et feil tall som ikke lenger avvises i et brev ved siden av.
- **Ingen ekte feil gjenstår.** Punkt 1–4 over ble funnet slik.

*Stikkprøve:* Jeg har lest feilmeldingen for alle, og testkoden for omtrent 15. Tre av de første røde testene viste en ekte feil i prøven (punkt 1). De er rettet, og testene er grønne.

**Avvises fortsatt i begge:** 95 av 641 forløp med inntil tre brev, også når de legges til i riktig rekkefølge. 24 av dem er et svar på et krav totalentreprenøren har erstattet. PR 8 må slippe det til. I to forløp er fasiten og kjernen uenige om et avslag som er godtatt. Kjernen følger trolig KA-U92.

**De to ulike med fire brev er slik i dagens kjerne også (kjørt).** Byggherren sier at varselet kom for sent. Totalentreprenøren legger til et eldre krav, som blir varselet. Et senere svar lagt til som ikke nevner varselet, leses da uten innsigelsen. Det strider mot at innsigelsen står til byggherren frafaller den.

**Samme dag:** Med regelen i utkast 11 er 82 kjernetester røde. En godtakelse fra samme dag som svaret må også regnes som nyere enn svaret. Utkastet sier det bare om et svar og kravet.

## Hva som kan slettes

Målt ved å slette det i en kopi. [Diffen](proeven/i-kjernen/slettingen.diff).

| | Linjer |
| --- | --- |
| Svar utenfor rekken | −74 |
| «Sendt samme dag» i kjernen | −70 |
| **Netto i kjernen** | **−144**. Anslaget var 300–500 |
| «Sendt samme dag» i visningen | om lag 60, ikke slettet i prøven |

21 tester til blir røde, og alle leser feltene som er borte. **Listen over eldre krav kan ikke slettes,** fordi et eldre krav kan være varselet. Kjernen blir altså ikke mindre, men om lag 20 linjer større uten sorteringen. Gevinsten er én regel og at ingen brev avvises fordi de legges til sent.

## Formatet før den første ekte saken

| Må være med før (B-17) | Kan vente |
| --- | --- |
| **Ett nytt utsagn om et eldre brev:** elementet det gjelder, datoen slik parten oppga den, og `står`, `frafalt` eller `vist til`. Det dekker begge parter. Uten det går det tapt hva parten sa i brevene som sendes før det bygges | Trekk lagt til og byggherrens retting av en dato. Utsagnene finnes. Et trekk registrert som dokumentasjon kan legges til på nytt |
| | «Ved siden av», merket og spørsmålet, som regnes ut |

**Lagres det parten sa?** Ja: at standpunktet står, og datoen. Ikke bare det nye tallet. «Ikke nå» er ikke sagt til motparten og lagres ikke.

Hvordan saken *leses*, er ikke format. Men en endring etter den første ekte saken gir en ekte sak et annet utfall. PR 3, 8 og 9 bør derfor også være ferdige før den.

## Registreringen, merket og serveren

- **Et trekk** er bare dokumentasjon i dag. Det må kunne legges til med datoen.
- **Byggherren** kan ikke rette en dato. `rettingen` godtar bare totalentreprenørens varsler og krav (lest).
- **Merket** må stå ved utfallet i hvert spor, summen, sakslisten, rapporten, skjemaene og endringsordreskjemaet.
- **Serveren** kjører den samme kjernen, så utfallet følger med. Nytt er ett felt i linjen i sakslisten og i rapporten. Jeg fant ingen kontroll av utsagnsartene i `database/`, så en migrering trengs trolig ikke (antatt).
- **Et brev legges til mens motparten fyller ut:** Serveren avviser sendingen med 409, og saken lastes på nytt (lest). Et brev ved siden av endrer ikke kravet eller svaret, så utkastet kan stå. Skjemaet må vise merket før parten sender på nytt.

## Kontrollen i CI

Alle rekkefølger av inntil tre brev tar **18 sekunder fordelt på fire prosesser** (70 sekunder prosessortid). Hele kjernetesten tar 114 sekunder. Kjør tre brev i hver PR, og et utvalg med fire brev sjeldnere (hvert 24. forløp: 90 sekunder).

**Det dekker** ett spor (fristen), forholdet, varselet etter 33.4 og brev som er lagt til. **Det dekker ikke** flere kravposter, vederlaget, trekk, endringsordren, samme dag, brev lagt til mellom brev fra løsningen, brevteksten, serveren og visningen. Fasiten er skrevet i samme arbeid som reglene, så den kan ha den samme misforståelsen. Den må kontrolleres mot vedtaksteksten av en annen.

## PR-ene

| | Hva | Omfang | Risiko | Må være vedtatt |
| --- | --- | --- | --- | --- |
| **1** | **Merket ved utfallet** for krav og svar som alt står utenfor rekken i dag. Ingen regel endres | Lite. Én funksjon i `utledning/`, én komponent, `Sporlesing`, summen | Lav | Utkast 11, vedtak 1 punkt 4 |
| **2** | **Fasiten for korte forløp i CI,** med dagens 44 avvik som kjent liste | Lite. Bare tester | Lav | Ingenting |
| **3** | **Hovedlinjen i kjernen.** Lukker #3448, #3449, #3490 og #3492, og tilfelle 1 og 2 i #3481 | Middels. `hovedlinjen.ts`, `utled.ts`, `skriving.ts`, `typer.ts`, hvitelisten, om lag 60 tester og `Lagttilmerknader` | **Høy** | Vedtak 1 punkt 2–5 |
| **4** | **Slettingen** | Middels, 13 filer i kjernen. Ingen ny atferd utenom merknaden om samme dag | Lav | Som 3 |
| **5** | **Utsagnet om et eldre brev:** format, kommando, brevtekst og registrene | Middels | Middels. Et lagret navn | Vedtak 1 punkt 5 og 6 |
| **6** | **Spørsmålet med de tre svarene** i skjemaene, etter designsløyfa | Størst. Krav, tre svarskjemaer, godtakelsen og sakslisten | Middels | Som 5 |
| **7** | **Trekk lagt til, og byggherrens retting av dato** | Middels | Middels | Punkt 3, og spørsmål 1 under |
| **8** | **Godta det siste svaret** også etter et nyere krav, og la byggherren svare på et eldre krav | Middels. Å tillate godtakelsen gir 14 røde tester (kjørt). Visningen kommer i tillegg | Middels | Punkt 7 |
| **9** | **Sorteringen før det første brevet** fra løsningen | Lite, om lag 40 linjer. Uten den er 12 % av de andre rekkefølgene med tre brev ulike | **Høy.** 30 av 1 049 er fortsatt feil i prøven, fordi varselet er frosset i svaret | Punkt 3 |
| **10** | **Fristen følger utsendte endringsordrer.** Uavhengig av resten | Middels. `server/forlengelser.ts`, `fullmakt.ts`, `kontraktsfrister.ts` og fristen i kjernen og visningen | Middels | Punkt 9 |

PR 3 kan ikke gå før PR 1, for da mangler merket mens brevene slutter å virke. PR 5 bygger på 3, og 6 på 5. PR 2 og 10 kan gå når som helst.

## Issuene og de åpne PR-ene

| | Anbefaling |
| --- | --- |
| **#3482** (PR) | **Lukkes.** Prøven tar begge tilfellene uten den. Forløpene i testene flyttes til PR 3 |
| **#3456** (PR) | **Beholdes som utkast,** og oppdateres etter PR 3. Den gjelder et svar bare på varselet, som ikke endres av hovedlinjen (bare beskrivelsen er lest) |
| **#3448, #3449** | Lukkes av PR 3 (kjørt) |
| **#3481** | Tilfelle 1 og 2 løses av PR 3 (kjørt). Tilfelle 3 er ikke prøvd og beholdes |
| **#3490** | Lukkes av PR 3 (kjørt). Innsigelsen vises med merket |
| **#3492** | Lukkes av PR 3, men «riktig» er skrevet om: I tilfelle 1 står bortfallet, med merket, til byggherren sender et nytt brev |
| **#3496** | Beholdes. Punkt 1 kan rettes nå, og punkt 2 løses av PR 10 |
| **#3486** | Gjøres før PR 5, og utvides med setninger som sier at noe ikke er varslet eller besvart |
| **#3491** | Beholdes, uavhengig. Det samme brevet lagt til to ganger ville nå gitt et merke |
| **#3426** | Er lukket. Gjelder ikke |

## Vedtakene som må endres

Lest, ikke uttømmende.

| | Hva |
| --- | --- |
| OV-U123 punkt 3 | Et trekk som legges til, får virkning |
| OV-U123 punkt 13 | Et brev fra samme dag er eldre |
| OV-U123 punkt 14–16 | Erstattes av hovedlinjen. Et eldre brev registreres alltid |
| OV-U123 punkt 17 | En rettet dato kan flytte et brev |
| OV-U118 | Utgår. Et eldre krav prøves ikke mot kravversjonene |
| OV-U143 | Setningene om hva som er gjeldende, og om å stå som dokumentasjon |
| OV-U144 punkt 4, OV-U146 punkt 1 | En eldre godtakelse av avslaget får ikke krav til å falle bort |
| OV-U147 | Om et eldre krav holder saken åpen (spørsmål 2) |
| KA-U52 punkt 3, KA-U88 punkt 7 og 8, KA-U92 | Det siste svaret kan godtas også etter et nyere krav om vederlag eller frist |
| VS-U111, VS-U112 | Utgår for eldre svar |
| VS-U137 punkt 4 | «Det siste» er på hovedlinjen, ikke etter dagen |
| MM-U59 punkt 8 og 18 | Også byggherren kan rette en dato |
| VS-U88 punkt 15, GR-U38, GR-U39, KA-U77 | Fristen følger utsendte endringsordrer |

OV-U119, OV-U123 punkt 18, MM-U50, MM-U63 og VS-U131 kan trolig stå.

## Spørsmål til oppdragsgiver

**1. Kan en rettet dato ta bort noe motparten har svart på?** Byggherren svarer 100 000 kr 8. oktober og godkjenner 300 000 kr i en e-post 12. oktober. Totalentreprenøren godtar 300 000 kr 14. oktober. Så retter byggherren datoen på e-posten til 5. oktober. *Anbefaling:* Godtakelsen står. Et brev motparten har svart på, flyttes ikke. Rettingen vises med merket.

**2. Er saken åpen når det eneste som venter, er et eldre krav?** Totalentreprenøren har godtatt avslaget på forholdet, og saken er avsluttet. Så legger de til et krav fra før det. *Anbefaling:* Saken er fortsatt avsluttet, med merket. Totalentreprenøren blir spurt, og et nytt brev åpner den.

## Kjørt, lest og antatt

- **Kjørt:** alle tallene over, i egne arbeidskopier. Koden ligger i [`proeven/i-kjernen/`](proeven/i-kjernen/), og [utfallet for issuene](resultater/i-kjernen/sakene-proeven.txt) kan sammenlignes med [dagens](resultater/i-kjernen/sakene-dagens.txt).
- **Lest:** serveren, rettingen, vedtakene og PR-beskrivelsene. Fristen er bare søkt opp.
- **Antatt:** omfanget av skjemaene og merket, og at basen ikke må migreres.
- **Ikke bygget:** merket, spørsmålet, det nye utsagnet, trekk lagt til, svaret på et eldre krav, den rettede datoen og regelen om at et brev motparten svarer på, går inn.
