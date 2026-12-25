# Prøving av utkast 13

Grunnlaget er `fire-vedtak.md` og beskjeden om dato i stedet for klokkeslett. Alle punktnumre og V-rader nedenfor viser til utkastet. Jeg har ikke lagt til regler fra NS 8407.

**Et krav kan komme tilbake uten at totalentreprenøren sier noe etter trekket.** Det krever bare fire hendelser. Det avgjørende valget er om et merke også gir adgang til å ta kravet opp igjen. Datoendringen bestemmer at merket skal vises. Den sier ikke uttrykkelig hvordan punkt 8 og 13 da skal virke sammen.

## Kjøring

`vedtak.py` beregner én overgang og visningen. `sok.py` prøver forløpene og kan også vise hvert trinn i ett forløp. Kjør i denne mappa med Python 3.10 eller nyere. Bare standardbiblioteket brukes. `-B` slår av skriving av mellomlagrede Python-filer.

```sh
python3 -B sok.py
python3 -B sok.py dokument a @k tA motk
python3 -B sok.py bytte a @v bytt nY
```

Første kommando er hele søket. For et enkeltforløp bruker du delrommet og hendelsene etter pilen i søkeresultatet. Sett anførselstegn rundt koder som `'<A'` og `'?A'` i skallet.

## Korteste forløp og årsaker

T er totalentreprenøren, BH er byggherren. A og B er kravposter, F er fristen. Alle hendelser nedenfor er **3. oktober 2026** hvis ingen annen dato står. Tall i kroner gjelder A. Et krav på 100 kr og et svar på 100 kr er to forskjellige utsagn. Hver kode etter delrommet teller ett trinn, også registrering og skifte av dato. Starttilstanden teller ikke. Kortest betyr færrest trinn blant alle undersøkte forløp for det aktuelle utslaget.

### 1. Registrering alene

* **Papirordre, ett trinn** (`dokument papir`). BH registrerer en papirordre på 9 dager. Saken stenges og fristen får 9 dager i ordre. Ingen pengeposter, sum 0 kr. **Teksten** gjør et uttrykkelig unntak i punkt 3 og 15. Det bryter den absolutte egenskapen, men følger utkastet.
* **Synlig svarstatus, to trinn** (`dokument a @s`). T krever 100 kr i brev. BH registrerer sitt eksterne svar på 60 kr. «Ubesvart» blir «bare registrert svar», og svaret får merke. Sum 0 kr både før og etter. **Teksten**, definisjonen av utfall og punkt 3, 5 og 7, gir utslag hvis statusen regnes med. Ingen ordinær registrering endret krav, brevsvaret, innsigelsene, summen eller dagene.

### 4. Hva den andre parten har sagt

Jeg prøvde både om noen kunne endre innhold uten kilde hos den andre, og om noen kunne endre hvilket standpunkt som virker for den andre. **Ingen kildefeil ble funnet** i kontrollen av part, post, beløp og trekk. Det andre spørsmålet ga disse utslagene.

| Korteste forløp i `dokument` | Hva som skjer | Vurdering |
|---|---|---|
| `@k motk` | T registrerer krav 120 kr. BH svarer 100 kr. T får et virksomt krav på 120 kr. Sum 0 kr. | Punkt 3, 6 og 8 gjør dette direkte. |
| `a @s mots` | T krever 100 kr. BH registrerer svar 60 kr. T godtar det. BH får et virksomt svar på 60 kr. Sum 60 kr. | Punkt 3, 8 og 11 gjør dette direkte. |
| `a @k motk` | T krever 100 kr i brev og registrerer krav 120 kr. BH svarer 100 kr på dokumentet. Det viste kravet blir 120 kr. Sum 0 kr. | Punkt 4, 8–10 og mitt valg om hvilken versjon som går foran. |
| `a =A @s mots` | T krever 100 kr. BH godkjenner 100 kr i brev og registrerer et svar på 60 kr. T godtar 60 kr. Summen faller fra 100 til 60 kr. | Punkt 4, 8–11 og samme valg. Datoen sier ikke hvilket av BHs utsagn som var sist. |
| `a @t mott` | T krever 100 kr og registrerer et trekk. BH godtar trekket i brev. A blir trukket. Sum 0 kr. | Mitt valg om at punkt 8 også gjelder trekk etter punkt 13. T har selv dokumentert trekket. |

Ved alle fem går merket bort ved motpartens brev. De to første er bare brudd hvis egenskapen også skal beskytte hvem som får et utsagn inn i utfallet. Ingen av dem viser at et brev eller dokument ble skrevet om.

### 5. Et trukket krav kommer tilbake

* **Fire trinn** (`dokument a @k tA motk`). T krever 100 kr, registrerer sitt krav på 120 kr og trekker A i brev. Dokumentet beholder merket. BH svarer 100 kr på de 120 kr. Nå står A som et krav på 120 kr med svar 100 kr. Ingen aksept, sum 0 kr. Her var dokumentet allerede registrert før trekket. **Mitt valg ved punkt 8, 9 og 13** lar motpartens svar virke også når dokumentet ikke kan være sendt etter trekket. Alternativet er å beholde merket som bestemt, men kreve et nytt utsagn fra T for å oppheve trekket.
* **Fem trinn** (`dokument a tA dag @l motl`). T krever og trekker 100 kr 3. oktober. Datoen skifter. T registrerer et krav på 120 kr datert 4. oktober. BH svarer 100 kr samme dag. Kravet kommer tilbake, sum 0 kr. **Punkt 3, 8 og 13** gir dette når det nye dokumentet teller som at T krever på nytt. Det bryter bare en strengere regel om at T selv må sende det utløsende brevet. T har faktisk sagt noe nytt her.

### 7. Videre uten å måtte gjøre innsigelse

**Tre trinn til hindringen** (`bytte a @v bytt`). T krever 100 kr på grunnlag av X fra 2. oktober. T registrerer Y fra 1. oktober og ber i brev om bytte til Y. Ingen innsigelse er gjort. Ingen merker, sum 0 kr. Prøv som fjerde trinn `nY` eller `=A`. Selv et fullt svar på 100 kr lar byttet stå uavklart. Gjentatte slike svar endrer aldri om det har vært en innsigelse.

**Mitt valg ved punkt 1, 18 og 23** krever at brevet identifiserer Y. Punkt 23 sier at brevet ikke nevner varselet når det aldri har vært innsigelse. Hvis svaret på spørsmålet i skjemaet er tilstrekkelig når brevet sendes, forsvinner hindringen. Det er ingen full lås. BH kan gjøre innsigelse, og T kan sende et nytt krav. Ingen andre kontrollerte veier videre sviktet.

## Øvrige kontroller

* **2, punkt 6–10 og 15.** 17 867 sammenlikninger uten forskjell. Brev, registreringsplasser og datoskifter ble holdt faste. Ved minst to registreringer ble alle gyldige rekkefølger i samme gruppe sammenliknet med den første. Hele sluttilstanden, inkludert kildene til merkene, måtte være lik. Forløp som ikke kan utføres i en annen rekkefølge, gir ingen slik sammenlikning.
* **3, punkt 16–23.** Ingen endring på uvedkommende poster eller frister ved innsigelse, godtakelse eller frafall. Kontrollen omfatter også et eldre godtatt svar og et bedt om, men uavklart, bytte. To poster som deler X, er begge berørt. Etter `delt ab =B iXA` mister summen 200 kr fra B mens BH må avklare B. Innsigelsen er likevel bare rettet mot A. Dette er punkt 19.
* **6, punkt 5, 11–13 og 19–23.** En separat beregning sjekket versjon, siste svar, godtakelse, rett til noe, ventende poster og innsigelser fra de lagrede opplysningene. Den sammenliknet både hver post, kronesummen og dagene, også ved 0. Ingen avvik. Beregningene deler overgangsregler og kan derfor dele en fortolkningsfeil.
* **7, punkt 8, 13–15, 18–19 og 23.** Fra hver tilstand, også ved lengdegrensen, forsøkte programmet å fjerne hvert merke ved eget frafall, åpne avsluttede saker, svare på og trekke aktive krav, avklare andre poster ved delvis innsigelse og fullføre bytter. Dette er konkrete forsøk med modellens handlinger, også utenfor delrommets alfabet. De teller ikke som nye søkte forløp. En ordre er en lovlig slutt. Det er ingen garanti for at partene faktisk handler eller noen gang blir enige.

## Valg ved utførelsen

| Punkt | Alternativer og valgt løsning |
|---|---|
| Ordene, 1–5, 7 | Én samlet visning eller egne opplysninger om brev og dokumenter. Jeg skiller beregnet utfall, synlig svarstatus og merker. Et registrert svar gjelder første A. Et tidligere svar på en annen versjon skjuler ikke at en ny versjon mangler svar. Uoppgitt beløp lagres særskilt fra null. |
| 3–4, 8–10 | Dokumentdato eller datoen for brevet som gjør utsagnet virksomt. Jeg beholder dokumentdatoen ved merket og bruker det utløsende brevets plass i brevrekken ved beregningen. Brev samme dag ordnes etter sending. Det brukes ingen innbyrdes tid for dokumenter. |
| 4, 11 | Ett samlet versjonsnummer eller én versjon for hver berørt post. Bare nevnte poster skifter versjon. Et nytt brev som gjentar kravet, er en ny versjon. Ved godtakelse av et eldre svar beholdes det nyere kravet og det eldre svarets grunnlag. Et nytt svar erstatter det forrige, også ved likt beløp. |
| 6–10 | Ett merke per emne eller ett per dokument. Jeg beholder hvert uavklarte dokument. Bare et senere datert eget brev om samme emne rydder automatisk. Direkte behandling etter punkt 8 rydder akkurat det dokumentet også samme dag. Et kort frafallsbrev er selv et emnebrev. Utsettelse er fravær av behandling. |
| 8, 9, 13 | Trekket kan sperre for gjenopptak selv med merke, eller alle merkede krav kan behandles etter punkt 8. Jeg valgte det siste. Jeg lar også BH godta et dokumentert trekk. Et vanlig svar på et trukket brevkrav gjenåpner det aldri. |
| 11–12, 20–23 | Godtakelse av en svarrad kan knyttes til hele svaret eller bare den raden. Jeg valgte raden. Et beløp kan være godtatt med vilkår. Ved nytt beløpssvar må det godtas igjen, med unntak for full ubetinget godkjenning. Godtatt helt tap gir null når det er svart på posten. Ubesvarte poster blir stående ubesvart. |
| 12–15 | Start med eller uten godkjent forhold. Jeg bruker godkjent forhold unntatt i `sak`, som starter uavklart. Ny påberopelse nullstiller godkjenningen, men bevarer frafalt pålegg. Etter trukket påberopelse kreves ny påberopelse og nytt krav. Godtatt avslag omfatter her trekk av alt. Ordren behandles som grunnlag etter punkt 12 og stenger saken. Jeg viser avtalte dager og ordredager hver for seg. |
| 16–18, 25 | Bytte straks eller når det er besvart. Jeg lagrer ønsket for seg og bruker gammel kobling frem til svar. X og Y er identiteter, ikke bare bestemmelsesnumre. I bytteforsøket er forholdet kjent 1. oktober, X fra 2. oktober og Y fra 1. oktober. Datoene velges på forhånd innenfor punkt 25. |
| 18, 23 | La et sendt svar uten omtale av varselet fullføre byttet eller kreve omtale. Jeg krever omtale. En tidligere innsigelse mot posten gjør omtale mulig. |
| 19, 21–23 | Ved delvis innsigelse kunne en generelt formulert beløpsbesvarelse avklart resten. Jeg krever særskilt avklaring. Øvrige og nye poster på samme varsel venter. Ved delvis frafall bevares innsigelsen for resten. Gjentakelse krever ny godtakelse. Et ordinært svar uten omtale beholder innsigelsen. |
| 19–23 og tabellen | Jeg bruker alle kombinasjoner av hvilke innsigelser som står. Godtatt helt tap går foran begrenset tap. Godtakelse av én rad avgjør ikke en innsigelse. Ved svar på et varsel om allerede besvarte poster har jeg valgt brev der BH gjentar fullt beløp i grenen uten innsigelser. V8 påvirker ikke tallene. Ny V3 får egen identitet. |
| 2, 24–25 | I stedet for å simulere fristberegning og bevisførsel bruker jeg oppgitte hendelser og datoer. Verken taushet, påstått sen besvarelse eller en antakelse om kontraktens virkning endrer tallene. |

## Søkeomfang

Siste kjøring tok **25,36 sekunder**. Søket går gjennom alle gyldige, ikke-tomme prefikser i hvert av disse delrommene, uten tilfeldig utvalg. Samme hendelsesrekke kan forekomme i flere delrom. Tallene er antall forløp med delrom, ikke antall forskjellige sluttilstander.

| Delrom | Maks trinn | Antall | Hendelser i hovedtrekk |
|---|---:|---:|---|
| dokument | 5 | 34 490 | Krav, svar, trekk, registrering, avklaring, dato og papirordre |
| versjon | 6 | 201 823 | Nye versjoner, nytt grunnlag, svar med og uten beløp, aksept, trekk, innsigelse |
| delt | 5 | 55 195 | A og B, egne og felles varsler, delvis innsigelse og frafall |
| to | 6 | 32 838 | V5 og V6, betingede svar, godta beløp eller innsigelse |
| begrenset | 5 | 4 329 | V6 og V7 med to begrensede følger |
| merknad | 4 | 140 | V8, merknad og svar |
| bytte | 6 | 16 408 | Registrert eldre varsel, kort brev, svar og innsigelser |
| frist | 5 | 5 382 | V2 og V3, dager, trekk, svar og begge slags ordre |
| nyfrist | 6 | 2 450 | To versjoner med hver sin V3 |
| sak | 5 | 8 532 | Forhold, avslag, frafalt pålegg, trekk og ny påberopelse |
| felles | 5 | 181 693 | Begge poster og fristen, V7 og V4, dokumenter, forhold og papirordre |
| blandet | 5 | 11 299 | Begge poster og fristen, V1 felles og V4 for dager |
| **Sum** | | **554 579** | |

De eksakte hendelsene står i `ROM` i `sok.py`. `a`, `a2`, `b` og `f` krever 100 kr, 120 kr, 200 kr og 14 dager. `ab` krever begge postene på X. `ay`, `bx`, `axy` og `fxy` angir andre koblinger. `f3` lager ny V3. `=` gir fullt svar, `<` gir 20 kr mindre eller 8 dager, `~` svar uten beløp og `?` manglende beløp ved begrenset tap. Valgte reduserte svar er 40 eller 20 kr og 6 dager. `+` godtar raden uten innsigelser, `-` raden der alle står. `t` trekker. `i`, `g`, `u` og `n` betyr innsigelse, godtakelse, frafall og svar uten innsigelse. `@` registrerer et dokument fra `DOK` i `vedtak.py`. `hold`, `slipp` og `mot` er eget brev som fastholder eller frafaller, og motpartens svar eller godtakelse.

**Avgrensning.** Dette er ikke alle kombinasjoner av alfabetene. Ingen lengre forløp, frie beløp, vilkårlige datoer, flere saker, nye saker etter ordre eller flere frister. Jeg har ikke prøvd alle slags registrerte utsagn, blant annet eksterne godtakelser, alle kombinasjoner i ett brev, egne oppgjørsformer, overslag, uklare varsler, motstrid om hva et varsel gjelder, datorettelser, hele forespørselsløpet i V4, avtaleavvik eller fritekst. V-radene er prøvd ved utvalgte følger. Ingen kontroll av om innsigelsen rettslig fører fram.
