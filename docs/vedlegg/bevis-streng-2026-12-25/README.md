# Den strenge regelen, bevist i Lean

25.12.2026 ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462)). Metodeprøve, ikke vedtak. Modellen er skrevet på nytt fra svarene 1–28, [avklaringen om begge parter](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061262138) og avvikene i [8060780872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060780872). Utkast 12 og 13 er ikke lest. Den [forrige modellen](../bevis-hovedlinjen-2026-12-25/README.md) er brukt til sammenligning. TE er totalentreprenøren, BH er byggherren.

**Regelen:** Bare et brev fra løsningen endrer utfallet. Et registrert dokument står ved siden av, med merket. Den andre parten kan svare på det eller godta det i et brev, og da går begge deler inn. Unntaket er en endringsordre på papir, som virker som en utsendt.

- **Bevist** betyr at Lean har kontrollert beviset for alle forløp. Ingen bevis bruker `sorry` eller egne aksiomer.
- **Kjørt** betyr at utfallet er regnet ut for bestemte forløp.
- **Antatt** er valgene og avgrensningene nederst. Lean kontrollerer ikke at reglene er de riktige.

## Slik kontrolleres det

```
./kontroller.sh [mappe til Lean]
```

Kommandoen henter Lean 4.15.0 med kontrollsum til `~/.cache/lean-4.15.0` (om lag 1,4 GB utpakket, utenfor repoet), kontrollerer alle filene, avviser `sorry` og egne aksiomer og skriver `resultater/`. Den tar om lag 20 sekunder når Lean er hentet. [`resultater/aksiomer.txt`](resultater/aksiomer.txt) har `#print axioms` for hvert bevis.

| Fil | Innhold |
| --- | --- |
| [`Modell.lean`](Modell.lean) | Definisjonene, med kilden til hver regel |
| [`Eksempler.lean`](Eksempler.lean) | Eksemplene fra kildene, med forventningen etter kilden |
| [`Forloep.lean`](Forloep.lean) | De harde forløpene H1–H9 mot den strenge regelen |
| [`Proever.lean`](Proever.lean) | Én regel slått av om gangen |
| `Bevis1.lean` til `Bevis5.lean` | Bevisene: E1, E3, E4, E6 og E11, så E2, E5 og E7, så E8, så E9 og E12, og til slutt E10 |
| `Korte.lean`, `Kjoer.lean` | Alle korte forløp, som JSON og som tellinger |
| `Sammenlign.lean` | De samme forløpene i den forrige modellen |

## Modellen på ti linjer

Utfallet er en tilstand. Hver post har en stilling: ikke krevd, krevd med eller uten svar, godtatt eller trukket. Hvert varsel har en stilling for hver post. Forholdet har én. Et brev endrer tilstanden utsagn for utsagn. Et dokument legges bare på en liste.

Merket regnes ut av lista og brevene. Det faller bort når den som skrev dokumentet, sier noe om det samme i et brev eller frafaller det, og når den andre parten svarer på det eller godtar det. En innsigelse beholder merket også når byggherren har sagt noe annet før den ble registrert.

Det den andre parten kan svare på eller godta, er det avsenderen ikke har sendt et brev om den samme dagen eller senere. Regelen er den samme for begge parter (`registrert` i `Modell.lean`).

## Egenskapene

| Nr. | Egenskapen, slik den er bevist | Unntak |
| --- | --- | --- |
| **E1** | Et registrert dokument endrer aldri utfallet eller fristen | Ingen |
| **E2** | Et dokument står alltid på lista. Merket forsvinner bare når avsenderen følger opp dokumentet i et brev, når den andre parten svarer på det eller godtar det, eller når endringsordren er sendt. Godtar TE den samme innsigelsen fra et annet dokument, forsvinner det også | Ingen |
| **E3** | Et brev som ikke nevner en post, forholdet eller et varsel posten bygger på eller et ubesvart kort brev viser til, endrer ikke utfallet for posten | Ingen |
| **E4** | Et brev bare om varsler endrer ikke kravene, svarene eller forholdet. En innsigelse for én post endrer ikke det BH har sagt om varselet for en annen. En post de ikke har svart for, kan bare bli uavklart | Ingen |
| **E5** | Et sammenfall om et beløp krever et krav fra TE og et svar fra BH. Hver av dem står i et brev eller et dokument parten selv har registrert, og BHs svar eller TEs godtakelse står i et brev. 0 kr fordi kravet er tapt, krever en innsigelse og en godtakelse av den. Et ubesvart krav er aldri 0 kr eller 0 dager | Ingen |
| **E6** | Et brev endrer ikke det den andre parten har sagt i brevene. Det kan bare svare på det, eller ta inn det den andre selv har registrert og ikke gått fra | Ingen |
| **E7** | Det som er med i summen, er et sammenfall der forholdet er godkjent, og ingen innsigelse er åpen eller uavklart | Ingen |
| **E8** | Partene kan med ett brev hver komme til et utfall uten merker og innsigelser, der alt som er krevd, er i sammenfall. En part kan også alene fjerne alle sine egne merker uten å endre utfallet | Etter endringsordren. Da er merkene borte, men en innsigelse i et brev står |
| **E9** | Svarer ingen brev på et dokument, kan alle datoene byttes ut uten at utfallet endres. Ellers leser utfallet bare om dokumentet er eldre enn eller fra samme dag som et brev fra den samme parten. Klokkeslettet finnes ikke | Se V1 |
| **E10** | Byttes alle beløpene ut med andre, er utfallet det samme med de nye. Ingen regel leser om det er kroner eller dager | Ingen |
| **E11** | Etter endringsordren endrer ingenting utfallet eller fristen, og ingen dokumenter har merket. En endringsordre på papir virker som en utsendt | Ingen |
| **E12** | To forløp med de samme brevene i samme rekkefølge og de samme dokumentene gir samme utfall, uansett når og i hvilken rekkefølge dokumentene er registrert. Et brev må bare komme etter dokumentet det svarer på | Ingen |

Dessuten er dette bevist:

- **Trekk:** Et trukket krav kommer aldri tilbake før TE krever eller godtar i et brev, eller BH svarer på et nytt krav TE har registrert, fra en senere dag enn trekket (`trukket_staar`, `eldre_enn_trekket`).
- **21 B:** Det som vises som godtatt, er alltid det siste svaret i brevene (`godtatt_er_siste_svar`).
- **15 A:** Et kort brev om et eldre varsel endrer ikke utfallet før BH svarer (`kort_brev_venter`).
- **Begge parter:** BH kan svare på et registrert krav, og TE kan godta et registrert svar (`B_byggherren`, `B_totalentreprenoeren`).
- **Antall brev:** Har den andre parten registrert dokumentene sine, er ett brev nok, uansett hvor mange poster det er (`ett_brev_fra_…`). Er ingenting registrert, er tre brev nok (`tre_brev`).

**Nesten sant av definisjonen:** E1 og E11 følger rett av regelen. Innholdet i den strenge regelen er E12, E6 og `trukket_staar`: Heller ikke svarene på dokumentene gjør at registreringen betyr noe, eller lar en part ta tilbake det den andre har sagt.

**Forutsetningene:** E12 forutsetter at dokumentene har ulike numre, og at et brev bare svarer på et dokument som er registrert. Eksemplene oppfyller dem.

## Én regel slått av om gangen

Hver rad er et forløp i [`Proever.lean`](Proever.lean) der egenskapen ikke lenger holder.

| Regelen som slås av | Det som skjer | Faller |
| --- | --- | --- |
| Bare brev virker | Et krav på 600 000 kr fra 4.10 erstatter 400 av 500 000 kr. Rekkefølgen to e-poster registreres i, avgjør om 400 000 kr er godtatt | E1, E12 |
| Endringsordren på papir virker | Fristen er uendret | E11 |
| Endringsordren stenger saken | Et brev etterpå endrer dagene | E11 |
| Begge kan svare på det registrerte | Ingen av svarene går inn | B |
| Bare det avsenderen ikke har gått fra, kan besvares | Et trukket krav kommer tilbake. TE godtar en innsigelse BH har gått fra | Trekk, E6 |
| Et trukket krav er trukket | BH henter det fram ved å svare | Trekk |
| Trekk av påberopelsen trekker kravene (F1) | 100 000 kr kommer tilbake i summen | Trekk |
| En henvisning venter på svaret | Innsigelsen forsvinner når TE viser til en e-post | 15 A |
| Svaret på et varsel gjelder per post (F2) | «For sent for P2» gjør P1 uavklart | E4 |
| Postene BH ikke nevnte, er uavklarte (T1) | P2 er i summen uten at BH har svart for den | N2 |
| Grunnen må framgå (N5) | En e-post uten grunnen flytter datoen | N5 |
| Innsigelsen rammer det som bygger på varselet | Stein rammer vinterarbeidet | E3, E4 |
| Å godta er å godta et svar | 500 000 kr er sammenfall uten at BH har svart | E5 |
| Et nytt svar må godtas på nytt | 400 000 kr står som godtatt etter et svar på 350 000 kr | 21 B |
| Summen er uten forutsetninger | 100 000 kr er med mens innsigelsen er åpen | E7 |
| En oppgjørsform gjelder uansett (F17) | Sammenfallet om formen forsvinner | F17 |
| Bare egne utsagn | BH trekker kravet til TE | E6 |
| Merket, og merket på innsigelsen | Dokumentet og innsigelsen vises uten merke | E2 |
| Å frafalle tar bort merket | Merket står | E8 |
| Merkene er borte etter endringsordren | Merket står, og ingen kan fjerne det | E11 |

## De harde forløpene

Alle er kjørt i [`Forloep.lean`](Forloep.lean).

- **H1, en sak ført på e-post (24 A).** Krav på 500 000 kr 3.10, 400 000 kr godkjent 12.10 og godtatt 14.10. Løsningen viser 0 kr og tre merker. Har begge registrert sine e-poster, er **ett brev fra TE nok** til 400 000 kr, godtatt, uten merker. Det godtar det BH har registrert om forholdet og kravet. Ett brev fra BH viser kravet og svaret, men TE må godta selv.
- **H2, en part som aldri sender brevet.** Har BH registrert godkjenningen, kan TE godta den. *TE taper* når BH ikke registrerer noe: Da er kravet ubesvart. Trekker TE bare på e-post, står 500 000 kr i summen med merket til TE sender brevet eller BH godtar trekket. *BH taper* når de bare gjør innsigelse på e-post: Beløpet står i summen med merket til de selv eller TE gjør noe.
- **H3, en godtakelse på e-post.** TE godtar 400 000 kr på e-post 14.10. BH svarer 350 000 kr i løsningen 16.10. Brevet fra TE 20.10 som skal følge opp e-posten, godtar **350 000 kr**. Brevet må vise beløpet, og skjemaet må si fra når det ikke er beløpet i e-posten.
- **H4, et varsel med kort frist.** Regelen koster ingenting for TE. Kravet i løsningen viser til e-posten og datoen med en gang. Gjør BH innsigelse på e-post 28.10 og i brev 1.12, viser utfallet ikke når innsigelsen først kom. Brevet må ha begge datoene, ellers kan det se ut som BH ventet for lenge.
- **H5, endringsordren på papir.** Datoen på papiret betyr ingenting for hva som er med. Et krav TE sendte 15.10, er med hvis BH registrerer ordren 20.10, og uten virkning hvis de registrerer den 14.10. Merkene er borte når ordren er sendt, så skjemaet for ordren må vise dem.
- **H6, den andre velger dokument.** BH har godkjent 400 000 kr på e-post 12.10 og bare 350 000 kr på e-post 16.10. TE godtar den første, og utfallet er 400 000 kr. BH har på samme måte valget når TE har registrert et lavere krav enn det i løsningen.
- **H7, samme dag.** TE registrerer en e-post fra 15.10 med et krav på 300 000 kr og trekker kravet i et brev samme dag. Kunne BH svare på et dokument fra samme dag som brevet, kom kravet tilbake selv om TE trakk det etter registreringen. Modellen lar dem derfor ikke gjøre det.
- **H8, flere poster i ett dokument.** BH svarer på P1. P2 beholder merket.
- **H9, en innsigelse BH har gått fra.** BH sa «i tide» 12.10 og registrerer så en e-post fra 6.10 om at varselet kom for sent. Den har merket, men TE kan ikke godta den.

## Mot den forrige modellen

| | Den forrige | Den strenge |
| --- | --- | --- |
| Definisjonene, linjer med kode i `Modell.lean` | 452 | 394 |
| Bevisene, linjer med kode | 2 504 | 2 078 |
| Egenskaper av E1–E12 med unntak | 4 (E1, E3, E8, E12) | 1 (E8) |
| Moteksempler mot egenskapene | 8 (M1–M8) | Bare M6 står, og den er valgt med 21 B |
| Sett av de samme brevene og dokumentene der registreringen avgjør beløpet (`en-post`) | 46 | 0 |
| Forløp med dokument der saken har et merke (`en-post`) | 544 av 1 780 | 1 186 av 1 780 |
| Forløp uten dokument der modellene gir ulikt beløp | 0 av 343 | |

Den strenge har også med F1, F2, F10, F17, N5, registrerte endringsordrer og svar på det den andre har registrert. Det har ikke den forrige. Mindre kode er altså ikke hele forskjellen. Det som er borte, er rekkene, sorteringen, «ved siden av for noen poster», avslutningen av saken og «vises med datoen».

### `streng/Streng.lean` i den forrige grenen (`7d9695a`)

Den er lest etter at denne var ferdig. De er enige om hovedregelen, F1, F2, F10 og F17. Tre forløp er feil der (kjørt):

1. TE krever 1 200 000 kr, BH svarer 400 000 kr, TE krever 1 900 000 kr og godtar. Godtakelsen har ingen virkning. Etter 8049635843 er 400 000 kr godtatt.
2. TE krever 700 000 kr i et brev 10.10 og registrerer en e-post fra 4.10 med 600 000 kr. BH svarer på e-posten. Kravet fra 10.10 blir erstattet, selv om TE har gått fra det eldre.
3. Et dokument krever P1 og P2. BH svarer på P1. Merket forsvinner også for P2, og kravet på P2 vises ingen steder.

Nr. 2 viser at datoen ikke bare er til visning: Den avgjør hva den andre parten kan svare på. Svarene 25–28 og svar på det den andre har registrert, kom etter den.

## Hva som faller bort av F1–F17 og T1–T11

- **Trengs ikke:** F4 (21 B), F6, F7, F8, F9 og F14. T3, T4, T5 og T6.
- **T7** trengs bare for innsigelsen som alt er med i utfallet. Et svar på en erstattet versjon har merket til BH svarer på den nye.
- **Trengs fortsatt, og er med:** F1, F2, F3, F10 og F17. T1, T2, T8, T9 og T11.
- **T10** er utenfor modellen: TE sier i et innlegg at BH svarte for sent.

## Valgene kildene ikke avgjør

| Nr. | Valget i modellen | Det andre alternativet |
| --- | --- | --- |
| V1 | Den andre parten kan ikke svare på et dokument når avsenderen har sendt et brev om det samme den samme dagen eller senere. Et dokument fra samme dag kan altså ha merket (26 B) uten å kunne besvares (H7) | **«Når det har merket», ordrett.** Da kommer et trukket krav tilbake i H7. **Aldri når avsenderen har sendt et brev om det samme.** Da leser utfallet ingen datoer (bevist, `E9_uten_dato`), og BH kan ikke velge et lavere krav i H6. Men BH kan ikke svare på et eldre krav (R7), eller på et nytt krav på e-post etter et trekk, før TE sender et brev. De andre egenskapene er ikke bevist for de to alternativene |
| V2 | Har den samme parten registrert to dokumenter om det samme, kan den andre velge (H6) | Bare det nyeste kan besvares. Da betyr det igjen noe når dokumentene registreres |
| V3 | En innsigelse BH har gått fra i et nyere brev, har merket, men kan ikke godtas (H9). Det følger av V1 | «Når det har merket», ordrett. Da avgjør det om e-posten ble registrert før eller etter brevet |
| V4 | BH kan ikke svare på en registrert godtakelse | BH kan bekrefte den |
| V5 | Når TE godtar et registrert svar, sier brevet også hvilket krav det gjelder | Kravet hentes fra det som står |
| V6 | «I tide for P1» gjør ikke P2 uavklart. Bare en innsigelse gjør det | Begge gjør det |
| V7 | Et svar på et besvart krav tar med varslene i et kort brev, også når svaret ikke nevner dem (N6) | Skjemaet krever et svar på varselet |

## Kjørt

- **Eksemplene fra kildene** stemmer med forventningen.
- **Korte forløp:** Alle rekkefølger av tre hendelser etter det første kravet, i seks sett. 7 505 forløp. I ingen av dem avgjør registreringen utfallet. Se [`oversikt.md`](resultater/oversikt.md) og [`sammenligning.md`](resultater/sammenligning.md).

### Formatet

`lean --run Kjoer.lean <sett> <antall>` skriver ett forløp per linje som JSON. Settene er `en-post`, `frist`, `to-poster`, `forholdet`, `henvisningen` og `endringsordren`. [`en-post-1.jsonl`](resultater/en-post-1.jsonl) er et eksempel. `LEAN_PATH` må peke på de ferdige filene, slik `kontroller.sh` setter den.

- `hendelser` er forløpet, med `slag` (`brev`, `dokument` eller `endringsordre`), `nr`, `fra`, `tid` (måned og dag) og `utsagn`.
- `poster` har utfallet for hver post: `stilling`, `krav` (nummeret på brevet eller dokumentet), `krevd`, `svar`, innsigelsene, `sammenfall`, `avklart` og `fristen`. `null` er at det ikke er noe, og er noe annet enn 0.
- `merker` har nummeret på dokumentet og det merket gjelder.

## Det beviset ikke dekker

- **Om reglene er rettslig riktige,** og om vedtaksteksten sier det samme. Det skal kontrolleres av noen som ikke har sett bevisene.
- **Datoene i brevet:** at brevet viser til dokumentet og begge datoene, og om noe kom i tide.
- **En rettet dato** (svar 4). Utfallet er en tilstand, så en rettelse kan bare endre merket og hva som kan besvares senere.
- **At to brev krysses:** Serveren må avvise et svar som er skrevet mot en eldre versjon av kravet.
- **Fullmakten:** Et registrert svar fra BH går gjennom godkjenningen før TE kan godta det (OV-U123 punkt 6).
- **Hvilke felt skjemaene fyller ut, og brevteksten.**
- **Flere saker, byggherrens egne krav, forsering og sluttoppgjøret.**
- **Kjernen.** Den er ikke lest eller kjørt mot modellen.
