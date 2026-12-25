# Hovedlinjen, bevist i Lean

25.12.2026 ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462), [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059777415), økt 2). Metodeprøve, ikke vedtak. Modellen er skrevet fra svarene, reglene og funnene, uten å lese utkast 12. Svar 13, 15 og 16 kom mens arbeidet pågikk. 13 og 15 er tatt inn, og 16 endrer ikke noe i modellen.

**Modellen er under retting.** En uavhengig kontroll fant feil i definisjonene som bevisene ikke fanget, blant dem F1, F2 og F4. De er bekreftet ved kjøring og ikke rettet ennå. Se [rettingene](rettingene.md).

**Kort:** Alle de tolv egenskapene er bevist for alle forløp, uansett antall brev, kravposter, frister og varsler, men fire av dem bare med unntak: E1, E3, E8 og E12. Unntakene er skrevet ut, og hvert har et moteksempel med datoer og beløp.

- **Bevist** betyr at Lean har kontrollert beviset for alle forløp. Ingen bevis bruker `sorry` eller egne aksiomer.
- **Kjørt** betyr at utfallet er regnet ut for bestemte forløp.
- **Antatt** er valgene og avgrensningene nederst. Lean kontrollerer ikke at reglene er de riktige, bare hva som følger av dem.

## Slik kontrolleres det

```
./kontroller.sh [mappe til Lean]
```

Kommandoen henter Lean 4.15.0 med kontrollsum til `~/.cache/lean-4.15.0` (om lag 1,4 GB utpakket, utenfor repoet), kontrollerer alle filene, avviser `sorry` og egne aksiomer og skriver `resultater/`. Den tar om lag ett minutt når Lean er hentet. [`resultater/aksiomer.txt`](resultater/aksiomer.txt) har `#print axioms` for hvert bevis. Bare de tre aksiomene som følger med Lean, er brukt.

| Fil | Innhold |
| --- | --- |
| [`Modell.lean`](Modell.lean) | Definisjonene, med kilden til hver regel |
| `Grunnlag.lean`, `Kilder.lean` | Hjelpesetninger |
| `E1.lean` til `E12.lean` | Bevisene. E4 står i `E3.lean`, og E11 i `E7.lean` |
| [`Eksempler.lean`](Eksempler.lean) | Eksemplene fra kildene, med forventningen etter kilden |
| [`Proever.lean`](Proever.lean) | Én regel slått av om gangen, og moteksemplene M1–M8 |
| [`streng/Streng.lean`](streng/Streng.lean) | En egen, liten utgave der et registrert dokument aldri endrer utfallet av seg selv. Spørsmålet er ikke besvart |
| `Kjoer.lean`, `tell_rekkefolgen.py` | Utfallet for alle korte forløp, og tellingen av rekkefølgen |

## Modellen på ti linjer

En sak har én rekke for hvert emne: forholdet, hver kravpost, hver frist og hvert varsel. Et brev fra løsningen legges sist i rekkene det sier noe om. Et registrert dokument går inn i en rekke når det er sikkert nyere enn det siste der. Ellers står det ved siden av, med merket. Før det første brevet er sendt fra løsningen, settes dokumentene inn der datoen sier.

Et utsagn om et varsel vurderes i tillegg for hver post som bygger på varselet. Har noen sagt noe nyere om posten, står utsagnet ved siden av for den posten. Et krav bygger på varslene totalentreprenøren oppgir der eller i et senere kort brev byggherren har svart på, og på varselet etter 32.2 når påberopelsen har et.

Utfallet regnes bare ut av rekkene. Kravposter og frister har de samme reglene. Bare summene skiller mellom dem.

## Egenskapene

| Nr. | Egenskapen, slik den er bevist | Status |
| --- | --- | --- |
| **E1** | Et registrert dokument som ikke er sikkert nyere enn det siste om en post, endrer ikke utfallet for posten, heller ikke når det sier noe om et varsel posten bygger på | **Bevist, med to unntak:** Dokumentet sier noe nytt om forholdet (M1), eller ingen brev er sendt fra løsningen ennå (M2) |
| **E2** | Hvert standpunkt i hvert brev er i rekken, har merket, vises med datoen, er erstattet av avsenderens eget senere utsagn av samme slag, er frafalt eller fastholdt av avsenderen selv, er et krav byggherren har svart på, eller kom etter endringsordren. Det siste av hvert slag i rekken vises | **Bevist** |
| **E3** | Et brev som ikke sier noe om en post, om forholdet eller om et varsel posten bygger på, endrer ikke utfallet for posten | **Bevist** for hvert brev. Viser totalentreprenøren til et eldre varsel i et kort brev (svar 15), er utfallet uendret for alle postene til byggherren svarer. Men det første brevet fra løsningen avslutter sorteringen for alle postene, også dem det ikke nevner (M3) |
| **E4** | Et brev som bare sier noe om varsler, endrer ikke hva partene har sagt om posten, beløpene eller forholdet. Det rammer bare poster som bygger på et varsel brevet nevner, og svaret på de andre varslene er som før | **Bevist** |
| **E5** | Et sammenfall om et beløp krever et krav og et svar på nettopp det kravet, i hvert sitt brev fra hver sin part. 0 kr fordi kravet er tapt, krever en innsigelse og at totalentreprenøren har godtatt den. Et ubesvart krav er aldri 0 kr eller 0 dager | **Bevist** |
| **E6** | Et brev endrer ikke det den andre parten har i rekkene. Den andres merker står, unntatt når byggherren svarer på totalentreprenørens eldre krav. Et trukket krav er trukket uansett hva byggherren sender | **Bevist** |
| **E7** | Det som er med i summen, er et sammenfall om et beløp der forholdet er godkjent, og ingen innsigelse er åpen eller uavklart. Hver post telles én gang | **Bevist** |
| **E8** | Partene kan med ett brev hver komme til et utfall uten merker og innsigelser, der alt som er krevd, er i sammenfall. En part kan også alene fjerne alle sine egne merker uten å endre utfallet | **Bevist, med ett unntak:** Etter endringsordren er det ingen vei ut i den samme saken (M5) |
| **E9** | Er klokkeslettene oppgitt, er nøyaktig ett av to utsagn det eldste. I det samme møtereferatet er svaret etter kravet. Unntaket er to utsagn av samme slag fra samme minutt, som får merket. Det siste i rekken er alltid det nyeste. Skulle klokkeslettet mangle, går dokumentet ikke inn, og standpunktet får merket eller er alt fulgt av noe nyere fra samme part | **Bevist** |
| **E10** | Byttes alle tallene i et forløp ut med andre, er utfallet det samme med de nye tallene. Ingen regel før summene leser hvor stort et tall er, eller om det er kroner eller dager | **Bevist.** I tillegg gjelder alle bevisene for en vilkårlig type tall |
| **E11** | Etter en utsendt endringsordre endrer ingen brev utfallet, merkene, summene eller fristen, og et registrert dokument kan aldri endre fristen | **Bevist** |
| **E12** | *Før det første brevet fra løsningen* betyr rekkefølgen ingenting. *Etterpå* gir to dokumenter om den samme posten ulik rekke nøyaktig når begge er sikkert nyere enn det siste om posten, og det saken viser, er da ulikt nøyaktig når det nyeste ikke er av samme slag som det eldste (når datoene avgjør hvilket som er eldst). Dokumenter bare om andre poster betyr aldri noe | **Bevist** for to dokumenter om samme post, og for vilkårlig mange om andre poster (M4) |

**Forutsetningene i bevisene.** E9 (rekken er sortert) og E12 (før det første brevet) forutsetter at et brev sier høyst én ting om hvert emne. E1 og E8 forutsetter at et nytt brev har et nummer som ikke er brukt. Forutsetningene kan oppfylles, for eksemplene fra kildene gjør det.

### Det svar 13 gjør enklere

Når klokkeslettet alltid er oppgitt, er rekkefølgen sikker for alle utsagn om det samme, unntatt to av samme slag fra samme minutt (`E9_alltid_sikkert`). Da

- trengs ikke regelen om at et dokument uten klokkeslett står ved siden av, og heller ikke `E9_ukjent`
- faller forutsetningen om sikker rekkefølge i E12 nesten bort: Før det første brevet betyr rekkefølgen ingenting, også for brev fra samme dag
- finnes ikke M8 og valget V10.

Modellen har fortsatt regelen, så den også sier hva som skjer hvis klokkeslettet mangler. M8 viser at det er nok at det mangler i det *første* dokumentet.

### Egenskaper som nesten er sanne av definisjonen

- **E11** følger rett av regelen om at saken er stengt. Beviset sier bare at ingenting går utenom den regelen.
- **E7:** Forutsetningene står i definisjonen av summen. Innholdet er E7 sammen med E5: Hver krone i summen kan føres tilbake til to brev.
- **E3:** Hver post har sin egen rekke. Innholdet er at varslene, forholdet og avslutningen er de eneste andre veiene.
- **E6:** At et utsagn fra feil part ikke går inn, er en regel. Innholdet er merkene, sorteringen og det trukkede kravet.
- **E9:** At et dokument uten klokkeslett står ved siden av, er regelen i svar 9. Innholdet er at det aldri skjer i stillhet, og at rekken alltid er sortert.

## Reglene slått av én om gangen

Lean beviser at egenskapen i høyre kolonne ikke lenger gjelder ([`Proever.lean`](Proever.lean)).

| Regelen som slås av | Det som skjer | Faller |
| --- | --- | --- |
| Et eldre dokument står ved siden av | 400 000 av 500 000 kr blir til 600 000 kr, ubesvart | E1 |
| Innsigelsen vurderes for hver post | 500 000 kr faller ut av summen når en eldre e-post legges til | E1 |
| Merket | En innsigelse fra 6.10 forsvinner | E2 |
| En innsigelse får alltid merket | Den samme innsigelsen forsvinner når byggherren sa «i tide» 12.10 | E2 |
| Et eldre krav vises med datoen etter en godtakelse | Kravet på 1 900 000 kr forsvinner | E2 |
| Innsigelsen rammer bare det som bygger på varselet | Innsigelsen mot stein rammer vinterarbeidet på 40 000 kr | E3, E4 |
| En henvisning til et eldre varsel venter på svaret | Innsigelsen mot kravet av 26.10 faller bort når totalentreprenøren viser til en e-post fra 9.10 | E3 |
| Å godta er å godta et svar | 500 000 kr blir sammenfall uten at byggherren har svart | E5 |
| Et svar gjelder versjonen det viser til | Et svar på 500 000 kr til kravet på 600 000 kr blir sammenfall om et nytt krav på 500 000 kr | E5 |
| Bare parten selv meddeler standpunktet | Byggherren trekker totalentreprenørens krav | E6 |
| Bare avsenderen fjerner merket | Byggherren fjerner merket for et krav på 600 000 kr | E6 |
| Summen er uten forutsetninger | 100 000 kr er med mens innsigelsen står | E7 |
| Et nytt brev fjerner merket | Merket blir stående uansett hva partene sender | E8 |
| Manglende klokkeslett står ved siden av | 350 000 kr erstatter 400 000 kr | E9 |
| Endringsordren stenger saken | En e-post endrer dagene etterpå | E11 |
| Sorteringen før det første brevet | To e-poster gir ulikt krav etter rekkefølgen de registreres i | E12 |

E10 har ingen egen regel å slå av.

## Moteksemplene

De gjelder med alle reglene på. TE er totalentreprenøren, BH er byggherren.

- **M1, forholdet (E1).** BH godkjenner forholdet 4.10 og 100 000 kr 12.10. BH registrerer en e-post fra 8.10 som avslår forholdet. Den er nyere enn det siste om forholdet, og de 100 000 kr faller ut av summen, uten merke. Var e-posten en innsigelse etter 32.2 i stedet, ville de 100 000 kr stått, med merket. To brev med samme virkning og samme dato behandles altså ulikt.
- **M2, før det første brevet (E1).** TE registrerer kravet på 500 000 kr fra 3.10 og godtakelsen fra 14.10. BH registrerer svaret på 400 000 kr fra 12.10. Utfallet går fra ubesvart til 400 000 kr, godtatt. Det er meningen med sorteringen.
- **M3, et brev om noe annet (E3).** Som M2, men TE har sendt et brev bare om P2 fra løsningen 20.10, før svaret registreres. Da er P1 fortsatt ubesvart, og svaret på 400 000 kr får merket.
- **M4, rekkefølgen (E12).** TE sender kravet på 500 000 kr 3.10. Svaret på 400 000 kr fra 12.10 og godtakelsen fra 14.10 er e-poster. Registreres svaret først, er 400 000 kr godtatt. Registreres godtakelsen først, er kravet ubesvart, og begge må sende et nytt brev.
- **M5, etter endringsordren (E8).** En innsigelse fra 6.10 har merket når endringsordren sendes 20.10. BH kan ikke fjerne det.
- **M6, gjentatt svar.** TE godtar 400 000 kr 14.10. BH sender et nytt brev 20.10 med de samme 400 000 kr. Beløpet er ute av summen til TE godtar på nytt. Godtakelsen vises med datoen.
- **M7, felles varsel.** P1 og P2 bygger på det samme varselet. BH godkjente 100 000 kr for P1 12.10 og har ikke svart på P2. En e-post fra 6.10 om at varselet kom for sent, står ved siden av for P1, men gjelder P2. Den gjelder også en ny P3 fra 20.10.
- **M8, klokkeslettet.** BHs e-post fra 12.10 med 400 000 kr er registrert uten klokkeslett, for det var ikke noe annet fra den dagen. TE registrerer så sin godtakelse fra 12.10 klokka 15. Den får merket, selv om TE har oppgitt klokkeslettet. Det er BHs klokkeslett som mangler.

## Valgene kildene ikke avgjør

| Nr. | Valget i modellen | Det andre alternativet | Se |
| --- | --- | --- | --- |
| V1 | Et dokument om forholdet sammenlignes bare med det siste om forholdet. Regel 3 nevner bare kravposten og fristen | Vurder det også for hver post, som en innsigelse etter 32.2 | M1 |
| V2 | Sorteringen slutter for hele saken når det første brevet er sendt (ordlyden i regel 2) | Den slutter for hver post for seg | M3 |
| V3 | I det samme dokumentet er en godtakelse etter svaret. Svar 13 sier det bare om svaret og kravet. Orkestratoren leser det likt | Får merket | |
| V4 | En innsigelse som står ved siden av for én post, gjelder likevel andre og nye poster med det samme varselet | Den står ved siden av for alle | M7 |
| V5 | Et gjentatt svar må godtas på nytt | Et likt svar endrer ikke sammenfallet | M6 |
| V6 | Et registrert trekk eller frafall virker som et brev. OV-U123 punkt 3 sier at det er dokumentasjon | Som OV-U123 | |
| V7 | Bare en endringsordre sendt fra løsningen stenger saken | Også en registrert endringsordre | |
| V8 | Et eldre krav fra før TEs egen godtakelse får ikke merket (svar 1 A), men vises med datoen (regel 10) | Merket | |
| V9 | Et nytt varsel om forholdet må besvares på nytt, unntatt når pålegget er frafalt | Det forrige svaret står | |
| V10 | Mangler klokkeslettet likevel, gjelder siste ledd i svar 9 A | Klokkeslettet oppgis alltid, som datoen | M8 |
| V11 | Svarer byggherren på en henvisning uten et nytt svar på et besvart krav, står det gamle svaret med de nye varslene. Skjemaet må kreve det nye svaret (svar 15) | Avvis brevet | |

## Kjørt

- **Eksemplene fra kildene:** De stemmer med forventningen, blant dem A2, A3, A5 og A8, C og N1–N4 og N6, de fire brevene med 400 000 kr godtatt, møtereferatet, to grunner i ett brev og 250 000 kr etter et godtatt avslag.
- **Korte forløp:** Kravet og inntil tre brev til, registrert i alle rekkefølger. Se [`oversikt.md`](resultater/oversikt.md) og tabellen under.

| Sett, tre brev etter kravet | Forløp | Brevsett med flere utfall, alt på e-post | Brevsett med flere utfall når kravet er sendt fra løsningen | SHA-256 |
| --- | --- | --- | --- | --- |
| `en-post` | 26 364 | 0 av 2 197 | 669 av 2 197 | `e9db7375…` |
| `frist` | 26 364 | 0 av 2 197 | 669 av 2 197 | `233b05b9…` |
| `to-poster` | 12 000 | 0 av 1 000 | 373 av 1 000 | `f1591bb7…` |
| `forholdet` | 12 000 | 0 av 1 000 | 311 av 1 000 | `2e492155…` |
| `henvisningen` | 4 116 | 0 av 343 | 162 av 343 | `3ff28b63…` |

Utfallet avviker fra datorekkefølgen i 6 879 forløp. I alle unntatt to har saken et merke eller et utsagn med datoen. I de to svarer byggherren på en henvisning som ikke er registrert ennå, og totalentreprenøren har sendt den samme henvisningen på nytt. Den eldre er da erstattet av deres egen (E2). `en-post` og `frist` gir det samme når kroner byttes med dager. Tallene kommer fra `lean --run Kjoer.lean <sett> 3 | python3 tell_rekkefolgen.py`, og hvert sett tar om lag ett minutt.

Kjøringen fant to feil bevisene ikke viste, og begge er rettet. Den første E2 godtok at et eldre krav var «erstattet» av en godtakelse, og da sto det ingen steder. Og et trukket krav kom tilbake når TE godtok uten at BH hadde svart. Bevisene er altså ikke bedre enn egenskapene de er skrevet for.

### Formatet

`lean --run Kjoer.lean <sett> <antall brev etter kravet>` skriver ett forløp per linje som JSON. Settene er `en-post`, `frist`, `to-poster`, `forholdet`, `endringsordren`, `henvisningen` og `samme-dag`. [`en-post-1.jsonl`](resultater/en-post-1.jsonl) er et eksempel. `LEAN_PATH` må peke på de ferdige filene, slik `kontroller.sh` setter den.

- `brev` er forløpet i den rekkefølgen brevene sendes og registreres, med `nr`, `fra`, `kanal` (`sendt` eller `registrert`), `dag`, `klokke` og `deler`.
- `poster` har utfallet for hver kravpost og frist: `stilling`, `krav` (nummeret på brevet), `krevd`, `beloep`, innsigelsene, `sammenfall` og `iSummen`. `null` er at det ikke er noe, og er noe annet enn 0. `"tapt"` er 0 fordi innsigelsen er godtatt.
- `merker`, `medDatoen` og `etterEndringsordren` er det som står utenfor utfallet.

## Det beviset ikke dekker

- **Om reglene er rettslig riktige,** og om vedtaksteksten sier det samme som modellen. Det skal kontrolleres av noen som ikke har sett bevisene.
- **En rettet dato** (svar 4), og at et svar ikke kan ha et tidligere klokkeslett enn kravet (svar 13). Det siste er en kontroll i skjemaet.
- **Et varsel uten grunnen** (N5). Modellen har bare varsler der det er sagt hva de gjelder, eller der byggherren avgrenser innsigelsen til enkelte poster.
- **Særreglene om fristene for å svare, om når et krav må besvares, og om forespørselen etter 33.6.2** (A6, A9). Modellen viser hva partene har sagt, ikke om det kom i tide.
- **Spørsmålene løsningen stiller, det som er fylt ut på forhånd, og brevteksten.** «Ikke nå» er ikke et utsagn, og finnes derfor ikke i modellen.
- **Flere saker** (svar 12), registrerte endringsordrer, byggherrens egne krav, forsering og sluttoppgjøret.
- **Kjernen.** Den er ikke lest eller kjørt mot modellen.
