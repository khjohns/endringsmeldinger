# Målbildet for kjernen: utkast

25.12.2026, del 2 av [bestillingen i #3498](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8072579501). Et utkast. **Ingenting er vedtatt, og ingen produksjonskode er endret.** Bygger på [kartleggingen](kartleggingen.md) og prøvene i [`proeven/`](proeven/).

## Anbefalingen

**Endre det brevet lagrer først, og la en liten, ny del regne ut utfallet rett av brevet.** Brevet får den formen vedtakene beskriver: Kravet sier hvilke varsler hver kravpost bygger på, og svaret har en ordnet liste med tall for hver kravpost. Da trenger utfallsdelen ingen oversettelse, og den kan prøves mot modellen direkte.

- Utfallsdelen får bare to ting: det saken husker, og ett brev. Et dokument har en annen type og kan ikke nå den.
- Kontrollen før sending, brevteksten og visningen blir i modulene sine. De spør utfallsdelen om stillingen i stedet for å regne den ut selv.
- Alt annet i kjernen rettes der det står.

**Utfallet er ikke det store arbeidet.** Det er feil i fem tilfeller i dag. Det store er varslene, innsigelsen, dokumentene og formatet, og det arbeidet er det samme i alle alternativene.

## Roten

Kjernen gjetter det totalentreprenøren og byggherren kunne sagt. Den velger varselet etter datoene, fører innsigelsen videre fra svar til svar og regner ut hva som gjaldt «på dagen» for hvert dokument. De fleste unntakene kommer derfra. Med vedtakene står alt dette i brevet. Rettes bare reglene, og ikke det brevet lagrer, må kjernen fortsette å gjette.

## Alternativene

| | 1. Rettes regel for regel | 2. Ny utfallsdel, på dagens format | 3. Formatet først, så utfallsdelen (anbefalt) | 4. Alt i en ny tilstand |
| --- | --- | --- | --- | --- |
| **I én setning** | Hver regel rettes der den står | En liten del avgjør utfallet, og en oversettelse gir den dagens brev | Brevet får vedtakenes form, og utfallsdelen leser det direkte | Utfallet, kontrollen før sending og visningen leser den samme nye tilstanden, og dagens utledning slettes |
| **Må skrives** | Ingen ny del | Utfallsdelen (161 linjer i prøven) og oversettelsen (om lag 110, uten beløpene) | Utfallsdelen (161) | Utfallsdelen (161), kontrollen (495 i prøven, uten feilkoder) og alt visningen trenger |
| **Slettes i tillegg til det vedtakene fjerner** | Ingenting | Inntil om lag 700 linjer (anslag), men ikke før oversettelsen er borte | Inntil om lag 700 linjer (anslag) | Inntil om lag 2 500 linjer (anslag) |
| **Hva hindrer at et dokument virker** | Hver regel må huske det | Typen | Typen | Typen |
| **Sammenlignes med modellen** | Bare gjennom en oversettelse av hele utledningen | Gjennom oversettelsen | Direkte, for navnene og formen er de samme | Direkte, også om et brev kan sendes |
| **Kan gå galt uten at noen ser det** | Ett sted av mange blir glemt | Oversettelsen er feil. I forrige runde lå tre av seks feil der | Rekkefølgen: Dokumentene må ikke slutte å virke før kravet kan vise til dem | Alt byttes samtidig, og feilkodene og tekstene kan endre seg |
| **Når rettes utfallet** | Med en gang | Tidlig | Sent, i PR 5 | Sist |

**Alternativ 4 faller** på prisen. Kontrollen før sending finnes, virker stort sett og har feilkoder skjemaene bruker. Modellen kan likevel brukes til å prøve den: Prøven viser at modellens regler for når et brev kan sendes, lar seg skrive i TypeScript.

**Alternativ 2 faller** på oversettelsen. Den må skrives, prøves og slettes, og den kan ikke gi utfallsdelen varslene eller tallene for hver kravpost, for de finnes ikke i dagens brev.

**1 mot 3 er det egentlige valget.** Begge gir det samme formatet, de samme varslene og de samme skjemaene. Forskjellen er om utfallet fortsatt skal regnes av funksjoner i om lag ti filer, eller av én del som er prøvd mot modellen.

## Hva prøvene viser

| Prøven | Resultat | Hva det ikke viser |
| --- | --- | --- |
| [Utfallsdelen](proeven/utfall.ts) og [kontrollen](proeven/kansendes.ts) mot alle korte forløp og 2 000 lange fra modellen, `e86aabf` | 243 697 hendelser, 0 ulike, på 11 sekunder | At reglene er riktige. Prøven er skrevet etter modellen, så de kan ha den samme feilen |
| En regel brytes med vilje, 13 ganger mot modellen på `c59effc` og 2 ganger mot `e86aabf`, for de to siste rettingene | Alle 15 ble fanget | At andre feil blir fanget |
| [Utfallsdelen mot dagens kjerne](proeven/mot-kjernen.ts) på de 262 lagrede KOE-sakene | Et annet utfall i 11 saker: 10 fordi et dokument virker i dag, og 1 fordi innsigelsen etter 32.2 er godtatt | Beløpene er ikke sammenlignet. Sakene har ingen tilfeller av de andre feilene i utfallet |
| Dokumentene slutter å virke, i en kopi av kjernen | 653 av 4 610 kjernetester røde | Hvilke som bare kan slettes |
| Godtakelsen på nytt, V8 og innsigelsen etter 32.2 rettes grovt i en kopi | 11 av 4 610 røde | Rettingen er ikke fullstendig. Kravet om tilbud og endringsordren som svar er ikke med |

**Fra [målbildet 25.12](https://github.com/khjohns/endringsmeldinger/tree/43a436d/docs/vedlegg/maalbilde-kjernen-2026-12-25) holder dette:** at utfallsdelen bare får brev, at brevet selv lagrer det det tar opp fra et dokument, at serveren lager kopien, og at sammenligningen med modellen står i CI før byttet. «Siste ord» for hver kravpost faller, for krav, svar og godtakelse gjelder nå hele kravet. Det enkleste er da å huske det siste kravet, det siste svaret og om det er godtatt.

## Ti forløp

Forholdet er godkjent når ikke annet står. Beløpene er i tusen kroner, og alle datoene er i oktober. «I dag» er kjørt i kjernen, unntatt nr. 5, som ikke kan sendes i dag, og «nå» er kjørt i [prøven](proeven/forloepene.ts). Alternativene gir det samme utfallet når de er bygd riktig, så kolonnen til høyre sier hva som skiller dem.

| Nr. | Forløpet | I dag | Nå | Regel for regel (1) mot utfallsdelen (3) |
| --- | --- | --- | --- | --- |
| 1 | Krav på 100. Byggherren godkjenner 60, som godtas 5.10, og så 100 6.10 | Sammenfall om 100 6.10 | Først når totalentreprenøren godtar | 1: fem steder (svaret, sammenfallet, godtakelsen, akseptfristen og skjemaet). 3: ett vilkår |
| 2 | Byggherren sier at varselet etter 32.2 kom for sent, og godkjenner ellers. Totalentreprenøren godtar 7.10. Byggherren godkjenner uten innsigelsen 8.10 | Sammenfallet om 100 virker igjen | Ikke noe krav. Saken er åpen | 1: tre steder. 3: ett sted |
| 3 | Krav på 20 dager og svar om 10. En e-post der svaret godtas, legges til | Sammenfall om 10 | Uendret, ikke sammenfall | 1: hvert sted som leser et dokument. 3: typen |
| 4 | 14 dager for overtakelsen og 5 for en delfrist. Innsigelse bare for overtakelsen, og svaret godtas | 0 og 0 | 0 og 5 | Likt. Formatet avgjør |
| 5 | Byggherren har svart. Totalentreprenøren bytter til et eldre varsel, og godtar svaret | Finnes ikke | 0, etter svaret som gjaldt det gamle varselet | Likt. Formatet avgjør |
| 6 | 10 dager i svaret på forespørselen, 14 i neste krav. Byggherren sier at dagene kom for sent | Avvises | 10 / 14 tas imot, og 8 / 14 avvises | Likt. Det hører til kontrollen før sending |
| 7 | Byggherren angrer innsigelsen og sender et nytt svar som godkjenner alt | De må uttrykkelig gi den opp | Sammenfall om 100 med en gang | 1: 480 linjer om innsigelsen faller i begge. 3: det siste svaret er alt den vet |
| 8 | Totalentreprenøren retter datoen for et varsel til samme dag som kravet, eller dagen etter | Begge tas imot | Samme dag tas imot. Dagen etter avvises | Likt |
| 9 | Varsel 3.10, trekk 6.10, ny påberopelse 8.10, og krav 9.10 som viser til varselet | Varselet er borte | Det kan brukes | 1: regelen om det som er falt bort, rettes. 3: varslene står i det saken husker |
| 10 | Sammenfall om 20 dager. Endringsordren gir 15 | Fristen regnes med 20 | 15 | Likt. Egen PR |

**Hva partene merker:** Totalentreprenøren må si hvilke varsler kravet bygger på, og taper et utilsiktet vern når dagene er nye (nr. 6). De vinner at et tidligere varsel ikke går tapt (nr. 9). Byggherren må ta stilling til hvert varsel i hvert svar, og slipper å holde fast ved eller gi opp gamle innsigelser (nr. 7). Begge ser utfallet av brevene alene (nr. 3).

## Slik henger delene sammen

| Delen | Får | Gir | I dag |
| --- | --- | --- | --- |
| Leseren (`format/`) | Raden i journalen | Et brev eller et dokument, som to typer | Én type |
| **Utfallsdelen (`utfall/`, ny)** | Stillingen og ett brev, eller endringsordren | Den nye stillingen: siste krav, siste svar, godtatt, godtatt før, forholdet og frafallet. Med ID-ene, så visningen finner brevet | Spredt i `gjeldende`, `bortfallet`, `utfylling`, `aksepten`, `godtattavslag` og `spor/forhold/utledning` |
| Kontrollen før sending (`kommandoer/`) | Stillingen, varslene i saken og forespørselen | Avvisningen med feilkoden | Uendret plass |
| Varslene i saken | Brevene og dokumentene | Hva totalentreprenøren kan vise til, og hva byggherren har hatt en innsigelse mot | Bytter ut valget etter dato |
| Brevteksten (`frosset/`) | Stillingen og brevet | Teksten | Får det alt gjennom `Saken`, så grensen er god |
| Visningen og serveren | Stillingen, dokumentene og endringsordrene | Betegnelsene, lista og fristene | Leser `Utledning`. Felt som faller, står i [kartleggingen av dokumentene](kartlegging-4-dokumentene.md) |

**Det modellen ikke har,** må utfallsdelen likevel ha: kravet om tilbud, V8, og hva som falt bort og ved hvilket brev (K-19).

## Rekkefølgen

Hver PR kan merges for seg, og `main` virker hele veien. PR 2–5 bygges etter hverandre, for de rører de samme filene. PR 1, 6 og 7 kan bygges samtidig med dem.

| PR | Innhold | Sletter | Virker etterpå | Risiko |
| --- | --- | --- | --- | --- |
| **1. Utfallsdelen og modellen i CI** | `kjerne/utfall/`, ikke koblet til noe, og alle korte forløp i CI. Modellen har nå kravet om tilbud, V8 og S1. Forespørselen etter 33.6.2 (S5) endres først, etter [svaret på 58](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073516480) | – | Alt som før | Lav |
| **2. Varslene i kravet** | Varselhenvisningen på hver kravpost, frist og påberopelse, også til et dokument, et tidligere krav og et varsel fra før et trekk, med kontrollen av datoen. «Krevd før forespørselen», og forespørselen for ett varsel etter 33.4. Kravskjemaene. Tema 5, 6, 11, 12 og 13 | Valget etter dato og avvisningene av eldre datoer, om lag 700 linjer | Totalentreprenøren velger varslene. Dokumentene virker fortsatt | **Høy**, størst endring i kravskjemaene |
| **3. Dokumentene slutter å virke** | Dokumentet som egen art, med hva det gjelder, og `skriv_hendelse` i basen. Tema 1, 3 og 16 (delen som faller) | Om lag 1 000 linjer i kjernen og 900 i `src/`. Flest tester: 653 blir røde | Bare brev virker. Kravet viser til dokumentet fra PR 2 | **Høy** i antall tester, lav i logikk |
| **4. Svaret for hver kravpost** | Innsigelsen og tallene for hver kravpost, frist og varsel. «Mangler», og når innsigelsen først ble gitt. Svarskjemaene og tallene i brevet. Tema 8, 9, 10 og 15 | Innsigelsen som følger varselet, og svar bare på varselet i et krav, om lag 1 100 linjer i kjernen og 650 i `src/` | Svaret har vedtakenes form | **Høyest** |
| **5. Byttet** | Kommandoene, brevet, visningen og serveren leser stillingen. Sammenfallet fryses ikke, bare om svaret godkjente hele kravet. Tema 2a–2e | Den gamle utregningen, inntil 700 linjer, og de gamle formatene | Utfallet er prøvd mot modellen i hver PR | Middels |
| **6. Fristen etter endringsordren** | EO-U77 i fristtabellen, fullmakten og visningen. Tema 4 | Om lag 40 linjer | Uavhengig av de andre | Lav |
| **7. Lista og «send som brev»** | Tema 14. Lista kan ikke vises før PR 3 | – | Begge parter ser det som ikke er sendt | Lav |
| **8. Kort brev, papirordren og flere utsagn i ett brev** | Tema 7, 16 og 17. Kan deles i tre. Papirordren er #3000 | Rettingen av datoer i dagens form | Alle punktene i OV-U150 og VS-U146 er bygd | Middels |

- **Forseringen (tema 18)** er en egen sakstype og hører ikke til rekkefølgen.
- **Hver PR tar med skjemaet den endrer,** ellers virker ikke `main`. Finpussen av designet kan komme etterpå.
- **Før den første ekte saken** må PR 1–6 være inne. PR 7 og 8 kan legges til uten migrering, men da mangler skjemaene punkt 5, 7 og 11. Det korte brevet i PR 8 bør likevel med: Uten det kan ikke en feil varseldato rettes.
- **De lagrede sakene** lages på nytt i PR 2–5, med grunnen i `omstarter.json`.
- **Rører de samme filene:** PR 6 og PR 2 rører begge `kjerne/spor/frist/utledning.ts`, men ikke de samme funksjonene. Alle kjerne-PR-ene øker versjonene, og `oppdater_kjerne_pr.py` løser det.
- **#3456 og #3482** bygger det motsatte av VS-U146 punkt 16 og OV-U150 punkt 1 og bør lukkes før PR 2.

## Det sterkeste argumentet mot

**Utfallet er nesten riktig i dag, så en ny del løser et lite problem.** Rettes de fem feilene der de står, er utfallet riktig med en gang. En grov retting av tre av dem gjør bare elleve tester røde. Med anbefalingen rettes de først i PR 5, og til da finnes det to utregninger i repoet.

Vi anbefaler den likevel, av tre grunner:

1. Oppdragsgiver har bestemt at utfallet skal prøves mot modellen ([50 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8068772428)). Uten en egen del må prøven gå gjennom en oversettelse, og der lå feilene sist.
2. Når dokumentene og innsigelsene er ute, er det lite igjen å regne ut. 161 linjer på ett sted er lettere å kontrollere enn funksjoner i ti filer.
3. Den koster lite å prøve. Viser PR 1 til 4 at dagens utregning holder, kan PR 5 bli alternativ 1 uten at noe annet må gjøres om.

## Arbeid for skjemaene og brevet

Dette endrer ikke utfallet og avgjøres når delen bygges:

| Hva | Når | Raden |
| --- | --- | --- |
| Når et dokument med flere standpunkter er ute av lista: når det første brevet viser til det, eller når alle er sendt | PR 7 | DO-52 |
| Om en rettet dato gjelder dokumentet, eller bare varselet rettingen nevner | PR 8 | DO-32, FR-24 |
| Ordene «avkall» ved trekket og «gjengir enigheten» i endringsordren | PR 5 | BR, spørsmål 1 og 2 |
| Om byggherren kan si at begrunnelsen ikke er et svar, også i senere svar. Det har ingen følge for dagene | PR 4 | FR, spørsmål 2 |

## Tekniske valg

| Valget | Anbefaling | Hvorfor |
| --- | --- | --- |
| Dokumentet som egen hendelsestype, eller samme type med et felt | Egen type | Ellers holder det å glemme ett sted. Prisen er en endring i `koe_api.skriv_hendelse` ([formatet](formatet.md#dokumentet-som-egen-art)) |
| Lean i CI, eller ferdige forløp i repoet | Ferdige forløp lages av Lean når modellen endres, og CI kjører dem. En nattlig jobb lager nye, tilfeldige | Lean er 1,4 GB utpakket, og forløpene kjører på sekunder uten |
| Rette de fem feilene i utfallet først | Nei | Ingen bruker løsningen, og rettingene slettes i PR 5. Skal noen vise løsningen fram før det, bør de rettes |
| Navnene i formatet | Avklares før PR 2, fra [lista](formatet.md#navnene) | De blir lagrede kontrakter. Vedtakene, modellen og kjernen bør ha de samme |

## Ikke kontrollert

- Prøven er skrevet av den samme økta som anbefaler alternativet, etter modellen. En annen bør prøve alternativene uten anbefalingen.
- Alternativ 1 og 4 er ikke bygd. Tallene for det som slettes utover vedtakene, er anslag av filstørrelsene.
- Skjemaene er ikke prøvd i nettleseren, og størrelsen på PR 2 og 4 i `src/` er usikker.
- De 13 bruddene på reglene fra `c59effc` er ikke kjørt på nytt etter at prøven ble oppdatert.
