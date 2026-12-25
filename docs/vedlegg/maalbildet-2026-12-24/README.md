# Målbildet for eldre brev: holder modell 2?

Trinn 5 i [#3462](https://github.com/khjohns/endringsmeldinger/issues/3462), 24.12.2026. En vurdering med prøvekode. Ingenting her er vedtatt, oppdragsgiver har ikke valgt modell, og ingen produksjonskode er endret. Kjernen er `main` på `a7ec08a`.

**Del 1 er ferdig: Modell 2 holder, i en enklere form enn i trinn 4.** Etterpå foreslo oppdragsgiver en annen hovedkandidat. Den er prøvd likt med modell 2 i [resultatet for hovedlinjen](hovedlinjen-resultat.md). Resten av denne fila gjelder modell 2.

| Fil | Hva |
| --- | --- |
| [`forventninger.md`](forventninger.md) | Forventningene. Pushet i `98b5a9a`, før noe ble kjørt, og ikke endret etterpå |
| [`modellen.md`](modellen.md) | Nøytral beskrivelse av modellen, til den som prøver den etterpå |
| [`hovedlinjen.md`](hovedlinjen.md) og [forventningene](forventninger-hovedlinjen.md) | Regelen for hovedlinjen, pushet i `cc83acb` før noe ble kjørt. Rettelsene står nederst |
| [`hovedlinjen-resultat.md`](hovedlinjen-resultat.md) | Hovedlinjen mot modell 2 |
| [`til-sparring.md`](til-sparring.md) | Nøytral beskrivelse av begge, uten anbefaling |
| [Resultatet av del 2](hovedlinjen-resultat.md#del-2-løsningen-spør-med-en-gang) | «Ja» og «nei» når løsningen spør med en gang |
| [`tre-modeller.md`](tre-modeller.md) og [resultatet](tre-modeller-resultat.md) | Hovedlinjen, modell 2 og datorekkefølge med synlig konflikt over ni faktorer. Reglene og forventningene ble pushet i `687e098` før noe ble kjørt |
| [`forbedret-hovedlinje.md`](forbedret-hovedlinje.md) og [resultatet](forbedret-hovedlinje-resultat.md) | De åtte reglene kjørt samlet mot modell 2 med det samme merket |
| [`maalbildet.md`](maalbildet.md) | **Målbildet for hovedlinjen:** hva som lagres, regnes ut og vises, prøven i kjernen og PR-ene |
| `proeven/` | Endringene i kjernen og testene |
| `resultater/` | Utskriftene, for dagens kjerne og modell 2 |

## Én regel i stedet for flere

I trinn 4 hadde prøven en egen betingelse for hver feil. Alle fire vilkårene følger av dette:

> **Et brev gjelder brevet det viser til. Dagene brevene ble sendt, avgjør bare hvilket krav og hvilket svar som er det siste.**

- **Vilkår 1:** Godtakelsen følger svaret, også når en dato endres.
- **Vilkår 2:** Totalentreprenøren kan godta byggherrens siste svar på et krav som er falt bort. Det kravet står da igjen, og ikke resten.
- **Vilkår 3:** Svaret på det gamle kravet står, og innsigelsen gjelder varselet. Det trengs ikke noe unntak. «Betingelsen» fra trinn 4 er borte.

**«Modell 5» fra Codex er det samme** når modell 2 har denne regelen. Historikken over når noe ble lagt til, som Codex ba om, finnes alt i journalen.

## Kjørt: moteksemplene og vilkårene

I alle rekkefølger brevene kan legges til. «Rett» er at saken er som i forventningene.

| | Dagens kjerne | Modell 2 |
| --- | --- | --- |
| C1, to innsigelser i ett brev | 2 av 4 rett | 4 av 4 |
| C2 a og b, datoen for svaret | a rett. b: godtakelsen avvises i 2 av 3 | alle rett, også når datoen endres etterpå |
| C3, frist | falt bort i 6 av 24, ellers 8 dager | falt bort i 24 av 24 |
| C3, vederlag samme dag | avhenger av rekkefølgen | avhenger av rekkefølgen, og vises som «ikke avklart» |
| C3b, dagen etter | 300 000 kr, men også 8 dager | 300 000 kr, og ikke noe fristkrav |
| C4 slik det står | kan ikke kjøres | kan ikke kjøres |
| C4 nærmeste | rett | rett |
| Vilkår 1 (V1a–V1e) | V1d og V1e avhenger av rekkefølgen | rett i alle |
| Vilkår 2 (V2a–V2d) | kravene faller ikke bort i 14 av 16 | rett i alle |
| Vilkår 3 (V3a–V3e) | innsigelsen mangler i flere rekkefølger | rett i alle |

- **C4** kan ikke kjøres fordi svarskjemaet krever at byggherren svarer på alle postene og fristene i kravet. Det gjelder i begge modellene, og har ikke noe med rekkefølgen å gjøre.
- **C1 med svaret fra løsningen** kan ikke kjøres. Byggherren må da ta stilling til varselet og kan ikke la være å nevne det.
- **V3f** (innsigelsen etter 32.2) gir samme sak i alle rekkefølger, men prøven leser ikke ut om innsigelsen vises. Ikke bekreftet.

## Kjørt: andre kontroller

- **De 470 forløpene** i det tredje, uavhengige brevsettet fra målingen: ingen brev avvist og ingen feil sak i 2340 rekkefølger. Settet der noen brev er sendt fra løsningen: 444 forløp, 971 rekkefølger, det samme.
- **Alle åtte forløpene** fra #3448, #3449, #3481, #3490 og #3492 gir samme sak i begge rekkefølgene.
- **Et eldre krav med en kravpost som mangler i det siste kravet** (P03): løst. 60 av 60 rekkefølger er like. Kravposten er ikke krevd i det siste kravet. Bare et krav fra løsningen må si at en post er trukket.
- **Rettet dato:** Totalentreprenørens retting flytter nå kravet. Byggherrens svar flyttes på samme måte når den lagrede datoen endres, men kommandoen finnes ikke.
- **Samme dag:** Saken leses i begge rekkefølgene. Er de like, betyr rekkefølgen ingenting. Er de ulike, er det «ikke avklart». Fem av ti forløp var like. Et senere svar gjør det avklart igjen.

## De åtte ekte feilene

Alle er rettet innenfor modellen. Seks tester er grønne uten endring. De to andre feiler bare på linja som sier at kravet står «utenfor rekken», som ikke finnes i modellen. Uten den linja er merkingen riktig, og endringsordren får ikke virkning for det nye kravet.

## De røde testene

128 kjernetester er røde, mot 122 i trinn 4: 31 ble grønne og 37 nye ble røde. De nye kommer av at regelen er enklere enn dagens. I tillegg er 20 vakttester for arkitekturen røde av prøvekoden.

| Årsak | Antall |
| --- | --- |
| Testen leser «utenfor rekken» eller plassen i lista | 53 |
| Regelen endres, for eksempel at et svar på et erstattet krav avvises | 52 |
| Prøven mangler noe: rettinger og korrigeringer sendt senere, kunnskapsdatoen, nytt svar bare på varselet | 14 |
| Teksten i neste kravbrev, som alt i dag avhenger av rekkefølgen (#3486) | 9 |

[Lista](resultater/roede-tester.md) er sortert etter feilmeldingen. Jeg har lest alle feilmeldingene, men ikke hver test helt ut.

**Stikkprøven:** 24 av de 110 testene fra trinn 4 ble trukket med et fast tall. **4 var feil sortert.** Én var en ekte feil: Et gyldig brev stoppet lagringen (OV-U120 vilkår 3). Den er rettet. De tre andre fastsatte dagens regel, og sto som mangler i prøvekoden. I tillegg skjulte de fem røde testene for brukerforløpet BF-49 to ekte feil i prøven. De er rettet, og BF-49 feiler nå bare på «utenfor rekken».

## Fjerner den flere særregler enn den trenger?

**Ja.** Talt etter definisjonen i forventningene:

| Faller bort | Trengs |
| --- | --- |
| Krav utenfor rekken (OV-U102) | Et brev leses aldri før brevet det viser til |
| Svar utenfor rekken (OV-U103) | Bare en påberopelse kan leses før den første påberopelsen |
| Svaret eller godtakelsen måtte gjelde det siste den dagen (OV-U123 punkt 16) | En post som ikke er med i et brev lagt til, er ikke krevd der |
| Hva som er det siste, låses når brevet legges til (OV-U123 punkt 17) | |
| Hva et eldre krav prøves mot (OV-U118) | |
| Unntaket når byggherren har svart etterpå (OV-U146 punkt 1) | |
| Unntaket for det som er sendt senere (OV-U144 punkt 4) | |
| Svar på et krav som er falt bort (#3448) | |

Samme dag kommer i tillegg i begge modellene.

## Det som ikke er kontrollert

Serveren, visningen, brevteksten, utregningen av vederlaget når innsigelsen etter 34.1.3 eller 34.3.3 endres, og mer enn to brev samme dag. Prøven legger til 454 linjer i 15 filer uten å fjerne dagens regler. Hvor mye som kan fjernes, er ikke målt.
