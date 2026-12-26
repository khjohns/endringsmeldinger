# Modellen med hele brev, i Lean

26.12.2026, i [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498). Metodeprøve, ikke vedtak. TE er totalentreprenøren, BH er byggherren. Modellen er en uavhengig beskrivelse nummer to, og ikke en fasit ([V37](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082)). **Ingen andre har kontrollert denne versjonen.**

Den er skrevet om fra [`be917fe`](https://github.com/khjohns/endringsmeldinger/tree/be917fed4/docs/vedlegg/vernet-2026-12-25/modell) etter [76 D og 77 D](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088037418), 74 A for beløp, 75 A, V30–V33 og [V38](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086856496). Reglene som ikke står under, er uendret og beskrevet i README-fila der.

- **Bevist** er at Lean har kontrollert beviset for alle forløp, uansett lengde.
- **Kjørt** er at utfallet er regnet ut for bestemte forløp.
- Lean kontrollerer ikke at definisjonene er riktige.

`./kontroller.sh` bygger og kontrollerer alt, og skriver [`resultater/`](resultater/). Den avviser `sorry`, egne aksiomer og `native_decide`.

## Reglene som er nye eller endret

| Regelen | Definisjon | Kilde |
| --- | --- | --- |
| Varselet etter 33.4 og 34.1.2 gjelder forholdet. Kravet viser til alle som er sendt i saken til og med kravet, og til dem TE viser til i et dokument eller i en annen sak, i kravet eller i et kort brev. Det er selv et varsel når det ikke finnes et annet, eller når TE sier det. | `varsleneEtter`, `erSelvVarsel` | 76 D punkt 2, 77 D |
| BH kan svare på et varsel for seg til et krav viser til det. | `varseletKanBesvares` | 76 D punkt 2, P16 |
| BH fyller ut svaret, og løsningen regner ut leddene. Hvert tall forutsetter at innsigelsen og alle de neste fører fram, og at de foran ikke gjør det. | `Utfylling`, `regnUt` | 76 D punkt 6, 74 A |
| Innsigelsene etter 33.4, 33.6.2 og 34.1.2 er ett standpunkt for hele kravet, med ett tall for hver frist eller kravpost. Skriver BH ikke noe, er det 0. **Arbeidsvalg, se under.** | `Utfylt.ledd`, `skrevet` | 76 D punkt 3 og 5, 77 D |
| Har kravposten ikke et beløp, er den tapt etter 34.1.2, eller det BH beskriver med ord, står igjen av det de ellers sier om formen. | `Utfylt.naarForSent` | 77 D |
| Et beløp kan ha deler etter varslene etter 34.1.3. Delene er til sammen kravet. | `Del`, `Del.stemmer` | 74 A |
| Avslår BH justeringen og har en innsigelse, er rekkefølgen en annen oppgjørsform, avslaget, 34.1.3 og 34.3.3. Avslaget er enhetsprisene uten justering, og begrensningen etter 34.1.3 gjelder i hvert ledd foran den. | `formene` | VS-U158, V30, V31, V33, V38 |
| BH kan be om dagene så lenge saken er åpen. TE sier hvilke forespørsler et brev svarer på, også fra en annen sak eller i et dokument. Krever TE dager etterpå uten å si det, vises kravet. | `Forespoersel.etterTe`, `svarerPaaKanStemme` | 76 D punkt 4, 70 A |
| Innsigelsen etter 33.6.2 viser til en forespørsel BH har sendt i et brev, også i en annen sak. | `svaretKanSendes` | 76 D punkt 5, 71 B |
| Den nye saken viser hvordan den forrige ble avsluttet. | `Arv.avsluttet` | P20 |
| Et brev sier noe, og TE kan bare trekke kravposter som står i kravet. | `Brev.sierNoe`, `kravetKanSendes` | funn 12 |

**Falt bort:** delene av dagene, hvilket varsel en frist bygger på etter 33.4, hvilket varsel en kravpost bygger på etter 34.1.2, forespørselen om ett varsel, grensen på én forespørsel, byttet som svar på forespørselen (V35), og når et standpunkt først ble gitt. Av de 59 reglene som kan slås av, er 15 borte og 6 nye.

## Bevist

| | Egenskapen | Setning i [`Bevis5.lean`](Bevis5.lean) når ikke annet står |
| --- | --- | --- |
| a | Et senere varsel, eller et kort brev om et annet varsel, endrer ikke kravet, svaret, utfallet eller om godtakelsen tas imot. Etter et varsel tas også de samme svarene imot | `et_senere_varsel_endrer_ikke`, `godtakelsen_etter_et_varsel`, `svaret_etter_et_varsel` |
| b | To forløp der brevene krever, svarer med og godtar de samme tallene, har det samme utfallet, uansett varslene. Forutsetningen er at forholdet er avklart i begge eller ingen av dem | `utfallet_avhenger_ikke_av_varslene` |
| c | Godtar TE svaret, gjelder det første leddet, der alle innsigelsene fører fram, og aldri mer enn kravet | `godtakelsen_gir_det_foerste`, `H6`, `H8_sammenfallet` ([`Bevis2.lean`](Bevis2.lean)) |
| d | Ingen av tallene er bedre for TE enn det neste, eller enn kravet. En oppgjørsform uten beløp er ikke sammenlignet | `H8`, `H8_tall` ([`Bevis2.lean`](Bevis2.lean)) |
| e | Skriver BH ikke noe for innsigelsen etter 33.4, 34.1.2 eller 33.6.2, er det første tallet 0, eller kravposten er tapt | `foerste_ledd`, `foerste_ledd_33_6_2` |
| f | Brevene som er tatt imot, gir hele saken når de kjøres på nytt i den samme rekkefølgen. Uten en endringsordre | `brevene_gir_saken` |
| | BH kan alltid gjøre innsigelsene mot fristen, hver for seg og sammen, med de tallene de vil. *Ikke bevist* sammen med hindringen | `fristen_kan_alltid_besvares` |
| | BH kan alltid be om dagene i en åpen sak, og løsningen viser hver forespørsel og brevene etterpå | `bh_kan_alltid_spoerre`, `forespoerselen_varer`, `brevet_vises_ved_forespoerselen` |
| | Tallene som regnes ut av delene, kan ikke motsi hverandre | `delene_stemmer_alltid` |
| | Avslår BH justeringen, får TE aldri justerte priser ved å godta. Kom varselet etter 34.1.3 for sent, er begrensningen alltid med | `avslaget_staar`, `utgiftene_er_med` |

H1–H10, H12, 59 B, 24-11, datoene og de andre setningene om forholdet og endringsordren fra `be917fe` er bevist på nytt i `Bevis1`–`Bevis4`.

## Kjørt

- [`Funnene.lean`](Funnene.lean): de fire forløpene fra bestillingen og de tolv funnene fra Codex, hver med vedtaket den prøver.
- [`Eksempler.lean`](Eksempler.lean): et utvalg av eksemplene i spørsmålene. **Fila er kortere enn før:** Eksemplene om deling av dager er borte, og flere eldre eksempler om reglene som ikke er endret, er ikke ført over.
- [`oversikt.md`](resultater/oversikt.md): alle korte forløp i sju sett, og 2 000 lange, tilfeldige. Kontrollene leser utfallet av brevene på nytt.
- [`Proever.lean`](Proever.lean): 50 regler, én av om gangen. For hver faller minst én egenskap.

## Valgene

1. **Innsigelsen er samlet for hele kravet.** Gjelder den bare frist A, skriver BH tallet for frist B også. Ellers er det 0. Arbeidsvalg fra orkestratoren 26.12. Det følger av 76 D punkt 3, men VS-U146 punkt 15 kan leses annerledes.
2. **Tallet for innsigelsen etter 34.1.2 skriver BH selv,** også når beløpet er delt etter 34.1.3. Skriver de ikke noe, er det 0. Arbeidsvalg fra orkestratoren 26.12. Det følger av 77 D, men 74 A kan leses slik at løsningen regner det ut.
3. «Har alt krevd dager» gjelder kravet som står når BH spør, ikke et trukket.
4. Innsigelsen etter 32.2 kan gjelde bare noen av varslene. Er et annet varsel igjen, kan BH godkjenne forholdet.
5. BH kan mene både at et varsel kom for sent, og at et annet mangler. Det er én innsigelse med ett tall ([arbeidsvalg 1](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088403261)). Modellen skiller ikke de to.

## Ikke dekket

- Når den ene innsigelsen fører fram, og en av de neste ikke gjør det. Svaret har ikke noe tall for det (76 D punkt 6).
- Tallet for innsigelsen etter 33.6.1 må skrives. Vedtaket sier 0 bare for de andre.
- Når en forespørsel ble levert til prosjekthotellet (75 A), begrunnelsene og tekstene, og når et standpunkt først ble gitt (funn 11).
- **BH mener at en kravpost med et beløp er regningsarbeid** ([arbeidsvalg 2](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088403261)). Modellen avviser en oppgjørsform som svar på et beløp.
- Et krav som bestrider en endringsordre.
- At datoene på varslene kravet viser til automatisk, ikke er senere enn kravet. Modellen krever ikke at brevene kommer i datorekkefølge.

## Forløpene

[`forloepene.jsonl.gz`](resultater/forloepene.jsonl.gz) er forløpene til CI, 25 381 hendelser, og [`funnene.jsonl`](resultater/funnene.jsonl) er funnene for seg. `./forloep.sh <mappe>` skriver flere. [`Json.lean`](Json.lean) definerer formen, som er endret siden `be917fe`. **`mot-modellen.ts` er ikke tilpasset eller kjørt mot disse filene.**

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

**Det BH fyller ut:** `forSent` er innsigelsen etter 33.4 eller 34.1.2. Hver post har `hvisForSent` og `hvisSvaretForSent` (tall, eller `null` når BH ikke skrev noe), `berOmTilbud`, `merknad344` og ett av disse:

- dager: `hvis33_6_1` (tall eller `null`) og `godkjenner` (tall)
- beløp: `mot34_1_3: [varsel]` og `deler: [{varsler, krevd, godkjenner, begrenset}]`, med én del når beløpet ikke er delt
- form: `mot34_1_3`, `mot34_3_3`, `godkjenner` (form eller `formenAvslaatt`) og `hvisKravetsForm` (form eller `null`)

For en post uten beløp er `hvisForSent` nummeret på teksten om det som står igjen.

**Leddene** er det modellen regner ut: `[{hvis: [{innsigelse, svar}], ellers, berOmTilbud, merknad344}]`, ett for hver post. `ledd` er `null` når det ikke står noe krav. `utfall` har dem i `svar`.

- `innsigelse`: `{forSent: punkt, mot?: [varsel]}`, `{forSent: "p33_6_2", forespoersler: [brevnr]}`, `ikkeHindret`, `annenForm` eller `ingenJustering`. `mot` står etter 32.2, 34.1.3 og 34.3.3.
- `svar` og `ellers`: et tall, en form, `{begrenset: form, etter: [punkt]}`, `tapt`, `formenAvslaatt`, `{staarIgjen: nr, av: svar}` eller `ikkeSagt`.

**Utfallet:** `forholdetStaar`, `forholdetAvklart`, `summen`, `forlengelsen: [{navn, dager}]`, `avsluttet`, `stengt`, og:

- `vederlaget` og `fristen`: `{krav: [{navn, oppgjoer}], svar, godtatt, sammenfall, avklart}`. De to siste er `null` eller `[{navn, oppgjoer}]`.
- `forespurt`: `[{sted, spurt, krevdFoer, annenSak, etter: [{nr, dato, dager: [{navn, dager}], svarer}]}]`. `svarer` er usann når TE krevde dager uten å si at det var et svar.
- `kravetViserTil`: `{vederlaget, fristen}`, hver `[{varsel, dato}]`.

**Arven:** `{avsluttet: {nr, dato, godtok} eller null, forespoersler (som forespurt), bygdPaa: [{sted, dato}], brevene: [{nr, dato}], datoer}`. I `datoer` gjelder den første for hvert dokument.

**Eksempel:** svaret i forløp 4, uten `utfall`. BH skrev ikke noe tall for innsigelsen etter 33.4, så det er 0.

```json
{
 "sett": "to-innsigelser",
 "nr": 29,
 "etter": 28,
 "hendelse": {
  "brev": {
   "nr": 4,
   "dato": 28,
   "datoer": [],
   "fra": "BH",
   "forholdet": {
    "hvis": [],
    "ellers": "godkjent"
   },
   "vederlaget": null,
   "fristen": {
    "forSent": true,
    "svaretForSent": [
     2
    ],
    "ikkeHindret": false,
    "poster": [
     {
      "hvisForSent": null,
      "hvisSvaretForSent": 6,
      "hvis33_6_1": null,
      "godkjenner": 11,
      "berOmTilbud": false,
      "merknad344": []
     }
    ],
    "ledd": [
     {
      "hvis": [
       {
        "innsigelse": {
         "forSent": "p33_4"
        },
        "svar": 0
       },
       {
        "innsigelse": {
         "forSent": "p33_6_2",
         "forespoersler": [
          2
         ]
        },
        "svar": 6
       }
      ],
      "ellers": 11,
      "berOmTilbud": false,
      "merknad344": []
     }
    ]
   },
   "omVarsler": [],
   "spoer": false
  }
 },
 "avvist": false
}
```
