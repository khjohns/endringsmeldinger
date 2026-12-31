# Målbildet for kjernen: grunnlaget

> **31.12.2026 · [VS-U178](../../plans/vedtak.md#vs-u178) og [VS-U179](../../plans/vedtak.md#vs-u179).** I forløp 7 bestemmer det siste svaret fortsatt utfallet. Brevet må også si at byggherren ikke har noen innsigelse. Det prøver verken utfallsdelen eller [sammenligningen med modellen](proeven/README.md).

26.12.2026. En vurdering, ikke et vedtak. Bygger på [kartleggingen](kartleggingen.md) og prøvene i [`proeven/`](proeven/). [Kortversjonen](kortversjon.md) er til oppdragsgiver. Hvordan det bygges, står i [byggemåten](byggemaaten.md), og rekkefølgen i [byggestegene](byggestegene.md).

**Brevet får den formen vedtakene beskriver, og en liten, ny del regner ut utfallet av brevene.** Kravet viser til varslene, og svaret har innsigelsene mot hver kravpost og frist og det byggherren godkjenner. Varselet etter punkt 33.4 og 34.1.2 gjelder årsaken, så kravet viser til alle i saken ([76 D og 77 D](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088068658)). Byggherren skriver tallet for hver innsigelse på hver kravpost og frist, og løsningen setter dem bare i rekkefølge ([78 C](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089001897), [formatet](formatet.md#leddene-i-svaret)).

- Utfallsdelen får bare to ting: det saken husker, og ett brev. Et dokument har en annen type og kan ikke nå den.
- Kontrollen før sending, brevteksten og visningen spør utfallsdelen om stillingen i stedet for å regne den ut selv.
- **Utfallsdelen trenger likevel en oversettelse for å prøves mot modellen,** 114 linjer i prøven av kjernen. Utkastet før denne sa at den ikke gjorde det.

## Roten

Kjernen gjetter det totalentreprenøren og byggherren kunne sagt. Den velger varselet etter datoene, fører innsigelsen videre fra svar til svar og regner ut hva som gjaldt «på dagen» for hvert dokument. De fleste unntakene kommer derfra. Med vedtakene står alt dette i brevet. Rettes bare reglene, og ikke det brevet lagrer, må kjernen fortsette å gjette.

## Hva prøvene viser

| Prøven | Resultat | Hva det ikke viser |
| --- | --- | --- |
| [Utfallsdelen](proeven/utfall.ts), [kontrollen](proeven/kansendes.ts) og [leddene](proeven/ledd.ts) mot alle korte forløp og de tilfeldige som følger modellen, [`2b495adc8`](https://github.com/khjohns/endringsmeldinger/tree/2b495adc8/docs/vedlegg/vernet-2026-12-25/modell) | 32 281 og 224 hendelser, 0 ulike | At reglene er riktige. Kontrollen er skrevet etter modellen, så de kan ha den samme feilen |
| En regel endres med vilje i `ledd.ts` eller `kansendes.ts` | 28 av 30 ble fanget før den samlede kontrollen, og alle de 9 som ble endret etter den. Tre av dem fanges bare av forløpene her, og ikke av dem fra modellen | At andre feil blir fanget |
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
| 5 | Byggherren har svart. Totalentreprenøren viser til et eldre varsel, og godtar svaret | Finnes ikke | 0, etter svaret. Det eldre varselet endrer ikke svaret | Likt. Formatet avgjør |
| 6 | 10 dager i svaret på forespørselen, 14 i neste krav. Byggherren sier at dagene kom for sent, og godkjenner 8 | Avvises | 8 / 14 tas imot. Begge ser at 10 av dagene sto i svaret (67 B) | Likt. Det hører til visningen. Utfallet er prøvd i `formatkontroll.ts` (RS-14). |
| 7 | Byggherren angrer innsigelsen og sender et nytt svar som godkjenner alt | De må uttrykkelig gi den opp | Sammenfall om 100 med en gang | 1: 480 linjer om innsigelsen faller i begge. 3: det siste svaret er alt den vet |
| 8 | Totalentreprenøren retter datoen for et varsel til samme dag som kravet, eller dagen etter | Begge tas imot | Samme dag tas imot. Dagen etter avvises | Likt |
| 9 | Varsel 3.10, trekk 6.10, ny sak 8.10, og krav der 9.10 som viser til varselet | Varselet er borte | Det kan brukes. Partene viser selv til en forespørsel i den gamle saken | Likt. Formatet avgjør (59 B) |
| 10 | Sammenfall om 20 dager. Endringsordren gir 15 | Fristen regnes med 20 | 15 | Likt. Egen PR |

**Hva partene merker** står i [kortversjonen](kortversjon.md).

## Slik henger delene sammen

| Delen | Får | Gir | I dag |
| --- | --- | --- | --- |
| Leseren (`format/`) | Raden i journalen | Et brev eller et dokument, som to typer | Én type |
| **Utfallsdelen (`utfall/`, ny)** | Stillingen og ett brev, eller endringsordren | Den nye stillingen: siste krav, siste svar, godtatt, godtatt før, forholdet og frafallet av pålegget. Med ID-ene, så visningen finner brevet | Spredt i `gjeldende`, `bortfallet`, `utfylling`, `aksepten`, `godtattavslag` og `spor/forhold/utledning` |
| Kontrollen før sending (`kommandoer/`) | Stillingen, varslene i saken, tidligere svar og forespørselen | Avvisningen med feilkoden | Uendret plass |
| Tidligere svar fra byggherren | Det byggherren meddelte i sendte svar i saken | Brevet, datoen, standpunktet og hva det gjaldt. Skjemaet, brevteksten og leseren bruker samme oppslag | Se [tidligere svar om et varsel](formatet.md#tidligere-svar-om-et-varsel) |
| Varslene kravet bygger på | Kravet og tidspunktet oppslaget gjelder | Varselet, datoen, dokumentet og fila. Kravet, svaret, vedlegget og leseren bruker samme oppslag | Et sendt brev beholder sitt grunnlag når dokumentet rettes (MM-U50) |
| Brevteksten (`frosset/`) | Stillingen, brevet og opplysningene fra de to oppslagene | Teksten | Se [#3661](https://github.com/khjohns/endringsmeldinger/issues/3661) |
| Visningen og serveren | Stillingen, dokumentene og endringsordrene | Betegnelsene, lista og fristene | Leser `Utledning`. Felt som faller, står i [kartleggingen av dokumentene](kartlegging-4-dokumentene.md) |

**Tallene i svaret** leses av kravposten og svaret, uten stillingen ([prøven](proeven/ledd.ts)). Kontrollen før sending, brevteksten, visningen og utfallsdelen bruker den samme lesingen, så byggherren ser tallene før de sender svaret.

**Det modellen ikke har,** må utfallsdelen likevel ha: hva som falt bort og ved hvilket brev (K-19).

**Vedtaket gjelder til det er endret.** At kjernen og modellen er like, viser bare at de to beskrivelsene er like ([byggemåten](byggemaaten.md#hva-som-er-fasit)).

## Tekniske valg

| Valget | Anbefaling | Hvorfor |
| --- | --- | --- |
| Dokumentet som egen hendelsestype, eller samme type med et felt | Egen type | Ellers holder det å glemme ett sted. Prisen er en endring i `koe_api.skriv_hendelse` ([formatet](formatet.md#dokumentet-som-egen-art)) |
| Lean i CI, eller ferdige forløp i repoet | Ferdige forløp lages av Lean når modellen endres, og CI kjører dem. En nattlig jobb lager nye, tilfeldige | Lean er 1,4 GB utpakket, og forløpene kjører på sekunder uten |
| Rette feilene i dagens kjerne først | Nei, i steget de hører til | Se [issuene i byggestegene](byggestegene.md#issuene-som-finnes) |
| Hvor entydigheten prøves | For hvert spor, i steg 1b, 3 og 4 | To ulike utfall skal aldri få det samme brevet. Lesingen med språkmodeller kjøres bare ved ny ordlyd, og ikke i CI |
| Navnene i formatet | Godkjennes før steg 1a, fra [lista](formatet.md#navnene) | De blir lagrede kontrakter |

## Ikke kontrollert

- Prøven er skrevet av den samme økta som anbefaler alternativet, etter modellen. En annen bør prøve alternativene uten anbefalingen.
- Alternativene i «regel for regel» i tabellen over forløpene er ikke bygd.
- Skjemaene er bare prøvd for vederlaget med fast sum.
- De lange, tilfeldige forløpene er bare kjørt i utvalget som ligger i repoet. Modellen kan lage flere.
