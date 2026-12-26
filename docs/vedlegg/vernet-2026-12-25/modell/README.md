# Modellen med hele brev, i Lean

26.12.2026, i [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498). Metodeprøve, ikke vedtak. TE er totalentreprenøren, BH er byggherren. Modellen er en uavhengig beskrivelse nummer to, og ikke en fasit ([V37](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082)). **Ingen andre har kontrollert denne versjonen.**

Den er skrevet om fra [`be917fe`](https://github.com/khjohns/endringsmeldinger/tree/be917fed4/docs/vedlegg/vernet-2026-12-25/modell) etter [76 D og 77 D](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088037418), [78 C](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089001897), [79 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088940672), 75 A, V30–V33 og [V38](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086856496). Reglene som ikke står under, er uendret og beskrevet i README-fila der.

- **Bevist** er at Lean har kontrollert beviset for alle forløp, uansett lengde.
- **Kjørt** er at utfallet er regnet ut for bestemte forløp.
- Lean kontrollerer ikke at definisjonene er riktige.

`./kontroller.sh` bygger og kontrollerer alt, og skriver [`resultater/`](resultater/). Den avviser `sorry`, egne aksiomer og `native_decide`.

## Reglene som er nye eller endret

| Regelen | Definisjon | Kilde |
| --- | --- | --- |
| Varselet etter 33.4 og 34.1.2 gjelder forholdet. Kravet viser til alle som er sendt i saken til og med kravet, og til dem TE viser til i et dokument eller i en annen sak, i kravet eller i et kort brev. Det er selv et varsel når det ikke viser til et annet, eller når TE sier det. | `varsleneEtter`, `erSelvVarsel` | 76 D punkt 2, 77 D, 79 A |
| BH kan svare på et varsel for seg til et krav viser til det. | `varseletKanBesvares` | 76 D punkt 2, P16 |
| BH skriver selv tallet for hver innsigelse på hver kravpost og frist. Løsningen setter tallene i rekkefølge og regner ikke ut noe. Hvert tall forutsetter at innsigelsen og alle de neste fører fram, og at de foran ikke gjør det. | `Utfylling`, `leddene` | 78 C, 76 D punkt 6 |
| Innsigelsene etter 33.4, 33.6.2 og 34.1.2 gjøres for hele kravet. BH kan si at innsigelsen ikke gjelder en kravpost eller en frist, og da finnes ikke leddet der. Sier de ikke noe, er tallet 0, og godkjenner de en oppgjørsform uten beløp, er kravposten tapt. | `Sagt`, `Sagt.foran` | 78 C, 77 D |
| En innsigelse gjelder minst én kravpost eller frist. **Arbeidsvalg, se under.** | `svaretKanSendes` | OV-U115 punkt 25 |
| BH kan svare med en oppgjørsform på en kravpost med fast sum. De sier da ikke hva som gjelder hvis TE får rett om den faste summen, og beskriver med ord det som står igjen etter 34.1.2. Et beløp kan de ikke skrive der. | `Rest.stemmer`, `Sagt.stemmer` | [arbeidsvalg 2](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088403261), OV-U115 punkt 24 |
| BH svarer samlet på om forholdet ble varslet i tide etter 32.2. Mener de at et av varslene kom i tide, har de ingen innsigelse. Fører innsigelsen fram, er retten til å påberope endringen tapt. | `svaretOmForholdetKanSendes` | [80 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089609400) |
| Har BH innsigelsen etter 34.3.3, og mener de at en annen oppgjørsform gjelder, sier de også om enhetsprisene justeres hvis de likevel gjelder. | `Rest.justeringenErBesvart` | OV-U115 punkt 23, RS-31 |
| Ber BH om tilbud, kan ikke standpunktet som står først, være at oppgjørsformen til TE gjelder. For det tilfellet at det ikke fører fram, kan de si om prisene justeres. | `Rest.avslaarFormen` | [81 A og arbeidsvalg 1](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089715637), OV-U115 punkt 5a |
| Avslår BH justeringen og har en innsigelse, er rekkefølgen en annen oppgjørsform, avslaget, 34.1.3 og 34.3.3. Avslaget er enhetsprisene uten justering, og begrensningen etter 34.1.3 gjelder i hvert ledd foran den. Det gjelder også når de ber om tilbud (81 A). | `formene` | VS-U158, V30, V31, V33, V38 |
| BH kan be om dagene så lenge saken er åpen. TE sier hvilke forespørsler et brev svarer på, også fra en annen sak eller i et dokument. Krever TE dager etterpå uten å si det, vises kravet, også når BH spurte i en annen sak. | `Forespoersel.etterTe`, `svarerPaaKanStemme` | 76 D punkt 4, 70 A |
| Innsigelsen etter 33.6.2 viser til en forespørsel BH har sendt i et brev, også i en annen sak. | `svaretKanSendes` | 76 D punkt 5, 71 B |
| Den nye saken viser hvordan den forrige ble avsluttet. | `Arv.avsluttet` | P20 |
| Et brev sier noe, og TE kan bare trekke kravposter som står i kravet. | `Brev.sierNoe`, `kravetKanSendes` | funn 12 |

**Falt bort:** delene av dagene og beløpene, hvilket varsel en frist bygger på etter 33.4, hvilket varsel en kravpost bygger på etter 34.1.2, forespørselen om ett varsel, grensen på én forespørsel, byttet som svar på forespørselen (V35), og når et standpunkt først ble gitt. 53 regler kan slås av, mot 59 i `be917fe`.

## Bevist

| | Egenskapen | Setning i [`Bevis5.lean`](Bevis5.lean) når ikke annet står |
| --- | --- | --- |
| a | Et senere varsel, eller et kort brev om et annet varsel, endrer ikke kravet, svaret, utfallet eller om godtakelsen tas imot. Etter et varsel tas også de samme svarene imot | `et_senere_varsel_endrer_ikke`, `godtakelsen_etter_et_varsel`, `svaret_etter_et_varsel` |
| b | To forløp har den samme avklarte enigheten, uansett hvilke varsler TE har sendt og vist til. Forutsetningene er at brevene er like mange og i samme rekkefølge, med det samme kravet, det samme trekket og den samme godtakelsen, at forholdet er avklart i begge eller ingen av dem, og at svarene for hver kravpost har det samme første tallet, begge en innsigelse eller ingen, og begge et ønske om tilbud eller ingen. **Like tall er ikke nok:** 14 av 14 dager gir enighet med en gang uten en innsigelse, men først når TE godtar svaret med en | `utfallet_avhenger_ikke_av_varslene`, `Samme` |
| c | Godtar TE svaret, gjelder det første leddet for hver kravpost, der alle innsigelsene fører fram. Et beløp er aldri høyere enn kravet. En oppgjørsform er ikke sammenlignet med kravet. **En kravpost BH ber om tilbud for, er ikke med:** Den er det ikke enighet om (OV-U115 punkt 5a) | `godtakelsen_gir_det_foerste`, `H6`, `H8_sammenfallet` ([`Bevis2.lean`](Bevis2.lean)) |
| d | Ingen av tallene er bedre for TE enn det neste, eller enn kravet. En oppgjørsform uten beløp er ikke sammenlignet | `H8`, `H8_tall` ([`Bevis2.lean`](Bevis2.lean)) |
| e | Sier BH ikke noe om innsigelsen etter 33.4, 34.1.2 eller 33.6.2, er det første tallet 0, eller kravposten er tapt | `foerste_ledd`, `foerste_ledd_33_6_2` |
| f | Brevene som er tatt imot, gir hele saken når de kjøres på nytt i den samme rekkefølgen. Uten en endringsordre | `brevene_gir_saken` |
| 78 C | Sier BH at innsigelsen etter 33.4, 34.1.2 eller 33.6.2 ikke gjelder en kravpost eller en frist, er leddene der de samme som uten innsigelsen, og TE får det samme for den når det er sammenfall. *Når* det blir sammenfall, kan være ulikt, se under | `gjelder_ikke_leddene`, `gjelder_ikke`, og de samme med `_33_6_2` |
| | BH kan alltid skrive de tallene de vil for et beløp når de har innsigelsene etter 34.1.2 og 34.1.3 | `beloepet_kan_alltid_besvares` |
| | BH kan svare med en oppgjørsform på en fast sum, og beskrive med ord det som står igjen. De kan ikke skrive et beløp for innsigelsen etter 34.1.2 da | `fast_sum_kan_besvares_med_en_form`, `ikke_beloep_med_en_form` |
| | BH kan alltid gjøre innsigelsene mot fristen, hver for seg og sammen, med de tallene de vil. *Ikke bevist* sammen med hindringen | `fristen_kan_alltid_besvares` |
| | BH kan alltid be om dagene i en åpen sak, og løsningen viser hver forespørsel og brevene etterpå | `bh_kan_alltid_spoerre`, `forespoerselen_varer`, `brevet_vises_ved_forespoerselen` |
| | Har BH innsigelsen etter 34.3.3, sier svaret at enhetsprisene bare justeres slik de måtte forstå hvis den fører fram. Det gjelder også når de ber om tilbud | `begrensningen_er_med` |
| 81 A | Kan svaret sendes, kan det også sendes med innsigelsen, uten at BH tar bort et annet valg. Se tabellen under | [`Bevis6.lean`](Bevis6.lean) |
| | Avslår BH justeringen, får TE aldri justerte priser ved å godta. Kom varselet etter 34.1.3 for sent, er begrensningen alltid med | `avslaget_staar`, `utgiftene_er_med` |

**81 A, ingen valg i svaret fjerner en innsigelse:**

| Innsigelsen | Når den finnes | Det BH må si mer | Setning |
| --- | --- | --- | --- |
| 33.4 og 34.1.2 | Alltid etter 33.4. Etter 34.1.2 når TE ikke har påberopt en endring | – | `varselet_kan_alltid_angripes` |
| 33.6.2 | BH har bedt om dagene i et brev | Et tall for hver frist når et tall foran er over 0 | `svaret_kan_alltid_angripes` |
| 33.6.1 | Alltid | Et tall for fristen | `dagene_kan_alltid_angripes` |
| 34.1.3 | TE har krevd kravposten særskilt | Et tall når den har et beløp | `saerskilt_varsel_kan_alltid_angripes` |
| 34.3.3 | TE krever justerte enhetspriser | Om prisene justeres, når BH mener at en annen form gjelder | `justeringsvarselet_kan_alltid_angripes` |
| 34.4 (merknaden) | TE krever regningsarbeid | – | `merknaden_kan_alltid_legges_til` |
| 32.2 | TE har påberopt en endring, og BH frafaller ikke pålegget | – | `varselet_etter_32_2_kan_angripes` |

For innsigelsene mot én kravpost eller frist gjelder det hele svaret (`egne_innsigelser_kan_alltid_legges_til`). Kontrollen `innsigelseneKanLeggesTil` prøver det samme i forløpene, uten å bruke setningene.

**Unntaket:** Frafaller BH pålegget, kan de ikke ha innsigelsen etter 32.2 i det samme svaret (GR-U41 punkt 2, `frafallet_utelukker_innsigelsen`). De kan gjøre den i et nytt svar (HF-U27).

**Valgene til TE avgjør også hvilke innsigelser som finnes.** Har TE ikke krevd kravposten særskilt, kan BH ikke ha innsigelsen etter 34.1.3 mot den. Påberoper TE en endring, kan BH ikke ha innsigelsen etter 34.1.2, heller ikke når de mener at det ikke er en endring. Begge er kjørt i `Funnene.lean`.

**Når det blir sammenfall:** BH godkjenner betongen helt, og har innsigelsen etter 34.1.2 bare mot armeringen. Da er det ikke enighet om betongen før TE godtar hele svaret. Uten innsigelsen, og med full godkjenning av begge, er det enighet med en gang. Det følger av OV-U115 punkt 25, og er kjørt i `Funnene.lean`.

H1–H10, H12, 59 B, 24-11, datoene og de andre setningene om forholdet og endringsordren fra `be917fe` er bevist på nytt i `Bevis1`–`Bevis4`.

## Kjørt

- [`Funnene.lean`](Funnene.lean): de fire forløpene fra bestillingen av 76 D, de tolv funnene fra Codex og forløpene for 78 C, hver med vedtaket den prøver.
- **Eksempelet i 78 C** ([`Eksempler.lean`](Eksempler.lean), `betong`): betong 120 000 kr (34.1.3, 40 000 står igjen) og armering 80 000 kr (34.1.2, 0), der innsigelsen etter 34.1.2 ikke gjelder betongen. Godtatt svar gir 40 000 kr. Sier BH ikke noe om betongen, gir det 0 kr.
- **Avslaget i 78 C** (`samlet`): BH avslår en samlet kravpost, og TE sender to nye. Det nye kravet viser fortsatt til det første varselet etter 34.1.2.
- [`Eksempler.lean`](Eksempler.lean): et utvalg av eksemplene i spørsmålene. **Fila er kortere enn før:** Eksemplene om deling av dager er borte, og flere eldre eksempler om reglene som ikke er endret, er ikke ført over.
- [`oversikt.md`](resultater/oversikt.md): alle korte forløp i sju sett, og 2 000 lange, tilfeldige. Kontrollene leser utfallet av brevene på nytt.
- [`Proever.lean`](Proever.lean): de 53 reglene, én av om gangen. For hver faller minst én egenskap.

## Valgene

1. **En innsigelse som ikke gjelder noen av kravpostene eller fristene, tas ikke imot.** BH fjerner den i stedet. Ellers kunne svaret både ha en innsigelse og gi enighet uten at TE godtar det (OV-U115 punkt 25). Arbeidsvalg, bekreftet av orkestratoren 26.12.
2. **Mener BH at en fast sum er regningsarbeid, kan de ikke skrive et beløp for innsigelsen etter 34.1.2, bare ord.** Skriver de ikke noe, er kravposten tapt når innsigelsen fører fram. Vil de godkjenne et lavere fast beløp, svarer de med fast sum. Arbeidsvalg fra orkestratoren 26.12, etter OV-U115 punkt 24.
3. «Har alt krevd dager» gjelder kravet som står når BH spør, ikke et trukket.
4. BH kan mene både at et varsel kom for sent, og at et annet mangler. Det er én innsigelse med ett tall ([arbeidsvalg 1](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088403261)). Modellen skiller ikke de to.
5. Har BH innsigelsen etter 34.3.3, må de si om enhetsprisene justeres, også når de avslår oppgjørsformen uten å si hvilken som gjelder. OV-U115 punkt 23 nevner bare regningsarbeid. Arbeidsvalg, bekreftet av orkestratoren 26.12.

## Ikke dekket

- Når den ene innsigelsen fører fram, og en av de neste ikke gjør det. Svaret har ikke noe tall for det (76 D punkt 6).
- Tallene for innsigelsene etter 33.6.1 og 34.1.3 må skrives. Vedtaket sier 0 bare for 33.4, 33.6.2 og 34.1.2.
- Når en forespørsel ble levert til prosjekthotellet (75 A), begrunnelsene og tekstene, og når et standpunkt først ble gitt (funn 11).
- Et krav som bestrider en endringsordre.
- At datoene på varslene kravet viser til automatisk, ikke er senere enn kravet. Modellen krever ikke at brevene kommer i datorekkefølge.

## Forløpene

[`forloepene.jsonl.gz`](resultater/forloepene.jsonl.gz) er forløpene til CI, 27 790 hendelser, og [`funnene.jsonl`](resultater/funnene.jsonl) er funnene for seg. `./forloep.sh <mappe>` skriver flere. [`Json.lean`](Json.lean) definerer formen, som er endret siden `031f4a31a`: `deler` er borte, og `hvisForSent`, `hvisSvaretForSent`, `hvis34_1_3` og `godkjenner` er nye eller har fått nye verdier. Innsigelsen etter 32.2 har ikke lenger `mot`. **`mot-modellen.ts` er ikke tilpasset eller kjørt mot disse filene.**

**Hver linje er én hendelse:**

| Felt | Innhold |
| --- | --- |
| `sett`, `nr` | Settet, og nummeret på linja i settet. Et tilfeldig forløp er et eget sett, `tilfeldig-<frø>` |
| `etter` | Linja hendelsen kommer etter, eller `null` når en sak begynner. De korte settene er trær, og de andre er rekker |
| `arv` | Bare der `etter` er `null`: det den nye saken vet om de andre. Mangler den, vet saken ingenting |
| `hendelse` | `{brev}`, `{dokument}` eller `{ordre: {paaPapir, fristen: [{navn, dager}]}}`. Et dokument har samme form som et brev |
| `avvist` | Om hendelsen avvises. Da er saken uendret, og `utfall` mangler |
| `utfall` | Saken etter hendelsen |

**Felles:** `varsel` er `{punkt, sted, gjelder}`, og `gjelder` er 0 etter 33.4 og 34.1.2. `sted` er `{brev: nr}` eller `{dokument: nr}`. `form` er `enhetspriser`, `justerteEnhetspriser` eller `regning`. `datoer` er `[{nr, dato}]` for dokumenter.

**Brevet** har `nr`, `dato`, `datoer` og `fra`.

| Fra | Felt | Innhold |
| --- | --- | --- |
| TE | `forholdet` | `null`, `trekker`, `godtarAvslaget`, `{paaberoper: {grunn, dato, varsler}}`, `{viserTil: [{foer, naa}]}` eller `{korrigererDatoen}` |
| TE | `vederlaget`, `fristen` | `null`, `trekker`, `godtar`, kravet eller det korte brevet |
| TE | – kravet | `{krever: [{navn, oppgjoer, saerskilt, varsler}], trekkerKravposter: [navn], viserTil: [varsel], selvVarsel}`. `oppgjoer` er et tall eller en form. `varsler` er etter 33.6.1, 34.1.3, 34.3.3 og 34.4. `viserTil` og `selvVarsel` gjelder varselet etter 33.4 eller 34.1.2 |
| TE | – det korte brevet | `{bytter: [{navn, foer, naa}], viserTil: [varsel]}` |
| TE | `varsler`, `svarerPaa` | `[{punkt, gjelder}]` og `[sted]` |
| BH | `forholdet` | `null` eller `{hvis: [{innsigelse, svar}], ellers}` med `godkjent`, `avslaatt` eller `frafalt` |
| BH | `vederlaget`, `fristen` | `null` eller det BH fyller ut: `{forSent, svaretForSent: [brevnr], ikkeHindret, poster, ledd}` |
| BH | `omVarsler`, `spoer` | `[{varsel, innsigelse}]`, og sant når BH ber om dagene |

**Det BH fyller ut:** `forSent` er innsigelsen etter 33.4 eller 34.1.2. Hver post har `berOmTilbud`, `merknad344`, og `hvisForSent` og `hvisSvaretForSent` med én av disse verdiene:

- `null`: BH sa ikke noe. Tallet er 0, eller kravposten er tapt når `godkjenner` er en form
- `"gjelderIkke"`: Innsigelsen gjelder ikke posten, og leddet finnes ikke der
- et tall, når `godkjenner` er et tall
- `{medOrd: nr}`: nummeret på teksten om det som står igjen, når `godkjenner` er en form

Posten har også ett av disse:

- dager: `hvis33_6_1` (tall eller `null`) og `godkjenner` (tall)
- beløp: `mot34_1_3: [varsel]`, `hvis34_1_3` (tall, eller `null` uten innsigelsen) og `godkjenner` (tall)
- form, også på en kravpost med fast sum: `mot34_1_3`, `mot34_3_3`, `godkjenner` (form eller `formenAvslaatt`) og `hvisKravetsForm` (form eller `null`)

**Leddene** er tallene i rekkefølge: `[{hvis: [{innsigelse, svar}], ellers, berOmTilbud, merknad344}]`, ett for hver post. `ledd` er `null` når det ikke står noe krav. `utfall` har dem i `svar`.

- `innsigelse`: `{forSent: punkt, mot?: [varsel]}`, `{forSent: "p33_6_2", forespoersler: [brevnr]}`, `ikkeHindret`, `annenForm` eller `ingenJustering`. `mot` står etter 34.1.3 og 34.3.3, og ikke etter 32.2.
- `svar` og `ellers`: et tall, en form, `{begrenset: form, etter: [punkt]}`, `tapt`, `formenAvslaatt`, `{staarIgjen: nr, av: svar}` eller `ikkeSagt`.

**Utfallet:** `forholdetStaar`, `forholdetAvklart`, `summen`, `forlengelsen: [{navn, dager}]`, `avsluttet`, `stengt`, og:

- `vederlaget` og `fristen`: `{krav: [{navn, oppgjoer}], svar, godtatt, sammenfall, avklart}`. De to siste er `null` eller `[{navn, oppgjoer}]`.
- `forespurt`: `[{sted, spurt, krevdFoer, annenSak, etter: [{nr, dato, dager: [{navn, dager}], svarer}]}]`. `svarer` er usann når TE krevde dager uten å si at det var et svar.
- `kravetViserTil`: `{vederlaget, fristen}`, hver `[{varsel, dato}]`.

**Arven:** `{avsluttet: {nr, dato, godtok} eller null, forespoersler (som forespurt), bygdPaa: [{sted, dato}], brevene: [{nr, dato}], datoer}`. I `datoer` gjelder den første for hvert dokument.

**Eksempel:** svaret i eksempelet i 78 C, uten `utfall`. Innsigelsen etter 34.1.2 gjelder ikke betongen.

```json
{"sett": "funn-2-ikke-betongen", "nr": 51, "etter": 50, "hendelse": {"brev": {"nr": 2, "dato": 7, "datoer": [], "fra": "BH", "forholdet": {"hvis": [], "ellers": "godkjent"},
  "vederlaget": {"forSent": true, "svaretForSent": [], "ikkeHindret": false,
    "poster": [
      {"hvisForSent": "gjelderIkke", "hvisSvaretForSent": null, "mot34_1_3": [{"punkt": "p34_1_3", "sted": {"dokument": 1}, "gjelder": 1}], "hvis34_1_3": 40000, "godkjenner": 120000, "berOmTilbud": false, "merknad344": []},
      {"hvisForSent": null, "hvisSvaretForSent": null, "mot34_1_3": [], "hvis34_1_3": null, "godkjenner": 80000, "berOmTilbud": false, "merknad344": []}],
    "ledd": [
      {"hvis": [{"innsigelse": {"forSent": "p34_1_3", "mot": [{"punkt": "p34_1_3", "sted": {"dokument": 1}, "gjelder": 1}]}, "svar": 40000}], "ellers": 120000, "berOmTilbud": false, "merknad344": []},
      {"hvis": [{"innsigelse": {"forSent": "p34_1_2"}, "svar": 0}], "ellers": 80000, "berOmTilbud": false, "merknad344": []}]},
  "fristen": null, "omVarsler": [], "spoer": false}}, "avvist": false}
```
