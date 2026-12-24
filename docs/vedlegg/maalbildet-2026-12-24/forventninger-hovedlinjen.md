# Forventningene til hovedlinjen og modell 2, prøvd likt

Skrevet 24.12.2026, før noe om hovedlinjen ble kjørt (#3462). Rettes ikke etter kjøringen. Feil i dem føres i resultatet. Regelen står i [`hovedlinjen.md`](hovedlinjen.md), og ventet svar her følger lesning B. Fasiten for modell 2 er [`forventninger.md`](forventninger.md) og [forløpene](../fire-modeller-2026-12-24/forloep.md).

**Kildene:** Oppdragsgivers fire svar i [forslaget](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8048103720), [svaret om hvem som avgjør](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8048192342), og bildene i `grunnstrukturen-2026-12-24` for det som ikke gjelder eldre brev. Setning 7–9 i regelen har ingen kilde. De er mine forslag, og prøven skal vise om de trengs.

«Etterpå» er når den som skrev det eldre brevet, har svart «står» i neste skjema.

## Forløpene, når det siste brevet legges til etter at de andre står på hovedlinjen

| | Modell 2, straks | Hovedlinjen, straks | Den som skrev brevet, spørres om | Hovedlinjen etterpå |
| --- | --- | --- | --- | --- |
| D01 | 0 dager, 10 hvis | **10 dager** | Innsigelsen etter 33.4 | Som modell 2 |
| D02a | 10 dager | 10 dager | Ingenting. BH ga den opp uttrykkelig 28.9 | – |
| D02b | 0 dager, 10 hvis | Det samme. Brevet er det nyeste | – | – |
| D03 | Kravet falt bort | **300 000 kr av 500 000, forholdet godkjent** | Om kravet er gitt opp | Som modell 2 |
| D04 | Fristkravet venter på svar | Det samme. Ikke noe nyere i sporet | – | – |
| D05 | 200 000 kr venter på svar | Det samme | Ingenting. Trekket gjelder det gamle kravet | – |
| D06 steg 3 | 300 000 kr | 300 000 kr | – | – |
| D06 steg 4 | 400 000 kr | 400 000 kr, etter setning 8 | – | – |
| D07 | Ikke avklart | Det BH sier er det siste | – | – |
| D08 | 10 dager, endringsordren gjelder | Det samme | Ingen kan spørres. Saken er stengt | – |
| D09 | 100 000 kr | 100 000 kr | Ingenting som kan godtas | – |
| D10 | 15 dager | **0 dager, 15 hvis** | Innsigelsen etter 33.4 | Som modell 2 |
| C1 | 300 000 kr. 0 dager, 10 hvis | 300 000 kr. **10 dager** | Bare innsigelsen etter 33.4 | Som modell 2 |
| C2a | 300 000 kr, godtatt | Det samme | Ingenting | – |
| C2b | 100 000 kr, ikke godtatt | **300 000 kr, godtatt** | BH må sende et nytt svar | Som modell 2 |
| C3 | Fristen falt bort. Vederlaget ikke avklart | **300 000 kr, godtatt, og 8 dager** | Hvert krav for seg | Det TE sier |
| C3b | Fristen falt bort. 300 000 kr, godtatt | **300 000 kr, godtatt, og 8 dager** | Hvert krav for seg | Som modell 2 når TE gir opp bare fristen |
| C4 nærmeste | A 400 000, B 150 000, frist 10 og 3 | Det samme, ikke noe nyere i sporet | – | – |
| V1b | 300 000 kr, godtatt | Det samme | – | – |
| V1c | 300 000 kr, ikke godtatt | **100 000 kr, godtatt** | BH må sende et nytt svar | Som modell 2 |
| V1d | Kravene står | **Kravene falt bort 7.10** | Om forholdet er godkjent | Forholdet er godkjent, men TE må sende kravene på nytt. **Ikke som modell 2** |
| V1e | Kravene falt bort, forholdet godkjent | Det samme | – | – |
| V2a–d, godtakelsen av avslaget sist | Kravene falt bort | **BHs svar 12.10 gjelder** | Hvert krav for seg | Som modell 2 |
| V3a, V3c, V3d | 0, 25 dager (250 000 kr) hvis | Det samme etter setning 7 når svaret kommer sist. **Det gamle kravet når kravet kommer sist** | Kravet | Som modell 2 |
| V3b | 0, 20 hvis | Det samme | – | – |
| V3e | 25 dager venter på svar | **0, 20 hvis** | Kravet | Som modell 2 |

Er alt lagt til før det første brevet er sendt fra løsningen, skal hovedlinjen gi det samme som modell 2 (setning 3).

## Den uttømmende kjøringen

Én leser for begge modellene. Den leser en liste brev etter reglene som er like: Et brev gjelder brevet det viser til, innsigelsen står, et godtatt avslag tar kravene, og totalentreprenøren kan godta et krav tilbake. Modell 2 gir den brevene sortert, og hovedlinjen gir den i sin rekkefølge. Leseren prøves mot dagens kjerne på korte forløp der alt sendes i rekkefølge.

Forløpene er de i `tell.ts` (tillegget til bestillingen): inntil fem brev i ett spor og fire i to. Hver rekkefølge brevene kan legges til i. Så utvides det med én ting om gangen: to brev samme dag, to kravposter, ett varsel til, og endringsordren.

| | Det som måles | Ventet |
| --- | --- | --- |
| U1 | Hvor ofte modellene viser ulik sak rett etter at et eldre brev er lagt til | Mellom 10 og 40 % |
| U2 | Om lesning A, B og C slipper inn et brev som skulle stått ved siden av | A og C aldri. B kanskje |
| U3 | Om den som skrev brevet, alltid har et skjema å svare i | Ja, unntatt etter endringsordren |
| U4 | Om hovedlinjen blir lik modell 2 når alle svarer «står» | Ikke alltid. V1d er et eksempel |
| U5 | Om det betyr noe at motparten sender først | Ja, når motparten godtar noe |
| U6 | Hvor ofte et brev alt er sendt fra løsningen på et grunnlag som senere endres av et eldre brev | Modell 2: ofte. Hovedlinjen: aldri |
| U7 | Hvor mange spørsmål skjemaet må stille | Høyst tre slag |
| U8 | Samme dag: hvor ofte modell 2 viser «ikke avklart» | Under halvparten |

## Når hver modell er feil

**Hovedlinjen er feil tenkt** hvis et standpunkt kan bli borte uten at den som skrev brevet, blir spurt, hvis motparten kan avgjøre saken mens et eldre brev venter uten å få vite om det, eller hvis setning 7–9 trenger flere unntak enn de fjerner.

**Modell 2 er feil tenkt** hvis en part kan endre det motparten alt har bygget på, uten at motparten har gjort noe, og uten at det finnes en vei tilbake.

---

# Del 2: løsningen spør med en gang dokumentet legges til

Skrevet 24.12.2026, etter at del 1 var kjørt og postet, men før noe i del 2 ble kjørt. Del 1 er ikke endret.

**Kildene:** [flyten oppdragsgiver har foreslått](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8048487997) og [de fem presiseringene](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8048528947), som er fasit.

**Regelen i tillegg:** Når parten har lagt til de eldre dokumentene sine, spør løsningen én gang til slutt om parten vil sende et nytt brev som bygger på dem.

- **Ja:** Det nye brevet sendes med en gang og viser til datoen for det eldre. Virkningen kommer av det nye brevet.
- **Nei:** Betyr «ikke nå». Saken er uendret, merknaden står, og skjemaet spør igjen neste gang parten sender noe.
- **Stengt sak:** Løsningen informerer bare.

| | Det som prøves | Ventet |
| --- | --- | --- |
| J1 | «Ja» med en gang, mot modell 2. Ett eldre brev, lagt til sist | Lik i over 95 %. Avvikene er de samme som etter «står» i del 1 |
| J2 | «Nei», og så «ja» neste gang parten sender noe, mot «ja» med en gang | Samme sak, unntatt når det parten sender, sier noe om det samme |
| J3 | «Nei» hver gang | Som før dokumentet ble lagt til. Ulik modell 2 i de 21 % fra del 1 |
| J4 | To eldre dokumenter på rad fra samme part: ett spørsmål til slutt, mot ett for hvert | Samme sak, unntatt når dokumentene sier ulike ting om det samme. Da er ett spørsmål til slutt best |
| J5 | Totalentreprenøren: et eldre krav, en godtakelse, et trekk | Riktig for krav og trekk. En godtakelse av avslaget må spørres om for hvert krav |
| J6 | Endringsordren er sendt | Ingen spørres |
| J7 | Det nye brevet i dagens kjerne | Tas imot, unntatt når saken er avsluttet av et godtatt avslag |

**Eksempelet fra oppdragsgiver, J8:** Totalentreprenøren krever 500 000 kr 3.10. Byggherren godkjenner 500 000 kr fra løsningen 12.10 uten innsigelse. 20.10 legger byggherren til et brev fra 6.10: Varselet om vederlaget kom for sent.

- **Ventet i kjernen:** Et svar fra løsningen må si noe om varselet, så byggherren har sagt at det kom i tide. Da er eksempelet som D02a, ikke D01.
- **Modell 2:** 500 000 kr. Byggherrens siste ord 12.10 er at varselet kom i tide.
- **Hovedlinjen med regelen fra del 1:** Spør ikke, fordi byggherren har sagt noe nyere om varselet. **Det er feil etter flyten til oppdragsgiver.** Løsningen skal si fra om innsigelsen og spørre.
- **Rettet regel som prøves:** Løsningen spør også når parten senere har sagt det motsatte om et varsel, og viser det de sa. Etter «ja»: 0 kr, 500 000 kr hvis varselet kom i tide. Det er altså ikke som i modell 2, men et valg byggherren tar.
- Den rettede regelen måles mot den gamle: Hvor mange flere spørsmål gir den?
