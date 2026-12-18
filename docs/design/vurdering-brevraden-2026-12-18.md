# Vurdering: hva en rad i brevtråden viser, og hva som skal stå igjen

Kartlegging og forslag for [#3091](https://github.com/khjohns/endringsmeldinger/issues/3091).
Kontrollert commit: `aa5fc34` på `main`, 18.12.2026. Oppdragsgiver valgte de anbefalte
alternativene 18.12 (se «Svarene» under). Valgene er arbeidsvalg i #3091, ikke vedtak, og delene
som fjernes, bygges i egne issues.

**Kildegrunnlag:** [`Brevtraad.svelte`](../../src/lib/components/varden/Brevtraad.svelte) og
det sidene legger inn i raden: `oeverst`, `nederst` og `fristen` i
[`Vederlagsoversikt.svelte`](../../src/lib/components/varden/Vederlagsoversikt.svelte) og
[`Fristoversikt.svelte`](../../src/lib/components/varden/Fristoversikt.svelte),
[`Datolinjer.svelte`](../../src/lib/components/varden/Datolinjer.svelte),
[`Kunnskapsdatolinje.svelte`](../../src/lib/components/varden/Kunnskapsdatolinje.svelte) og
[`Rettingslinjer.svelte`](../../src/lib/components/varden/Rettingslinjer.svelte). Målet er
arbeidsdelingen i [designnotatet](prototyper/brevtraaden-v4.md#hvor-går-grensen-for-hva-vi-viser)
og «Brevtråden, versjon 3» i [systemfila](../../.interface-design/system.md).

## Prøven for hver del

Notatet stiller ett spørsmål: Ville linja fått leseren til å **velge et annet brev**, **oppdage
en frist** eller **handle annerledes** før brevet åpnes? Er svaret nei, hører linja hjemme i
brevet i høyre kolonne, i «Kravet og svaret» eller i «Varsler og datoer». Versjon 3 lar tre ting
stå i raden uansett: en handling parten kan gjøre nå, noe som avviker, og et søketreff.

I tabellen betyr kolonnene:

- **Når:** L = lukket rad, Å = åpen rad (brevet vises til høyre), S = under 1181 px, der brevet står
  i raden under linjene, Søk = bare ved søketreff. «Å» gjelder både bred og smal skjerm når ikke
  annet står.
- **Står også i:** B = brevet eller registreringene i høyre kolonne, K = «Kravet og svaret»,
  V = «Varsler og datoer» under tråden. «–» betyr at raden er eneste sted.
- **Prøven:** V = velge brev, F = frist, H = handle annerledes, A = avvik etter versjon 3.

## Kartleggingen

### Hodet på raden (alle spor, begge parter)

| ID | Del | Når | Står også i | Prøven | Forslag |
| --- | --- | --- | --- | --- | --- |
| R-1 | Ringen: avsenderen, eller siden som la korrespondansen til, delt ved begge, dobbel ved virksom enighet | L, Å | B (avsender) | V | Behold |
| R-2 | Tittelen, med søketreffet markert | L, Å, Søk | B | V | Behold |
| R-3 | Datolinja: nummer eller «Lagt til», dato, relasjonene, «gjeldende …», «innlegg, viser til», «lagt til av», «ulest» | L, Å | – | V, A | Behold. Ordlyden i #3084 og #3092 |
| R-4 | «Lukk brevet» ved tittelen | Å på S | – | H | Behold |
| R-5 | Søkeutdraget, eller «Vedlegg:» med filnavnet | Søk | B | V | Behold |

### Innholdet i brevet

| ID | Del | Spor | Når | Står også i | Prøven | Forslag |
| --- | --- | --- | --- | --- | --- | --- |
| R-6 | Kravbeløpet, med «med varsel etter punkt …» | Vederlag | Å | B, K | Nei | **Fjern.** Versjon 3 sier at beløp ikke står i raden |
| R-7 | Dagene per frist, eller «Varsel etter punkt 33.4. Antall dager er ikke oppgitt.» | Frist | Å | B, K | Nei | **Fjern** dagene. Se spørsmål 3 om varselet uten dager |
| R-8 | «Varselet for … ble gitt med dette kravet.» | Vederlag | Å | B | V? | **Flytt til datolinja** som relasjon, eller fjern. Se spørsmål 3 |
| R-9 | Byggherrens standpunkter, med lagene og vilkårene | Forhold | Å, og begge i paret ved sammenligning | B | Nei | **Flytt til høyre kolonne.** Se spørsmål 1 |
| R-10 | Utdrag av begrunnelsen eller beskrivelsen, tre linjer, med etikett | Forhold | Å, og begge i paret ved sammenligning; på S også før et brev åpnes | B | Nei | **Fjern**, også i sammenligningen. Se spørsmål 1 |

### Datoene partene har oppgitt

| ID | Del | Spor | Når | Står også i | Prøven | Forslag |
| --- | --- | --- | --- | --- | --- | --- |
| R-11 | «Klar over forholdet … ifølge totalentreprenøren.» med «korrigerer …» og «korrigert i …» | Forhold | Å | B, V | A bare ved korrigering | **Fjern linja** når datoen ikke er korrigert. Ved en korrigering står «korrigert i brev N» i datolinja |
| R-12 | «Korriger datoen» ved datoen, eller alene i lukket rad | Forhold | L, Å | – | H | Behold. Plassen avgjøres i #3087 |
| R-13 | Melding: datoen TE hadde oppgitt da byggherren svarte | Forhold | Å | – | A | Behold. Dette er «ulikt oppgitte datoer» |
| R-14 | Melding: korrigering i lukket sak, og hva korrigeringen gjør med saken | Forhold | Å | delvis B | H | Behold ved handlingen. Se #3087 |
| R-15 | «Totalentreprenøren ble klar over forholdet … ifølge brev N», med avstanden til varselet | Vederlag, frist | Å, ved varselet | V | Nei | **Fjern.** Står i «Varsler og datoer» |
| R-16 | Datoen utgiftene ble kjent (34.1.3), med «Oppgi datoen» eller «Endre datoen», og meldingene om svaret | Vederlag | L, Å | V | H, A | **Behold handlingen og avviket.** Fjern linja med datoen når den ikke er endret |
| R-17 | Rettingene: datoen som gjelder med brevet den kommer fra, «Tidligere rettet til …», «Rett datoen», «… ble sendt …, ikke …» og meldingen ved svaret | Alle | L, Å | B (registreringene) | H, A | **Behold** datoen som gjelder og handlingen. Historikken «Tidligere rettet til …» kan stå i høyre kolonne |

### Fristene, leveringen og vedleggene

| ID | Del | Spor | Når | Står også i | Prøven | Forslag |
| --- | --- | --- | --- | --- | --- | --- |
| R-18 | Akseptfristen | Vederlag, frist | L, Å | V | F | Behold |
| R-19 | «Sendt kl. … Levert til Catenda …» ved brevet med akseptfristen | Vederlag | Å | – | F | **Behold**, se F-1 (#3104) |
| R-20 | «Sendt kl. … ikke bekreftet levert» for et brev som ikke er levert | Vederlag | L, Å | – | A | **Behold**, se F-1 (#3104) |
| R-21 | Stanset levering av brevet | Alle | L, Å | – | A, H | Behold |
| R-22 | Melding ved forespørselen etter 33.6.2: dato, dager siden og at kravet tapes | Frist | L, Å | – | F, H | **Behold**, men som kort linje: fristen er det som avviker. Den lange teksten står i skjemaet for svaret |
| R-23 | Melding: forespørselen kom etter et krav | Frist | L, Å | – | H | Behold |
| R-24 | Antall vedlegg med filikon | Alle | L; Å for registrert | B | V | Behold |
| R-25 | Filnavnene, med «ikke levert» ved filen | Brev sendt herfra | Å | B (filnavnene står i brevteksten) | Nei, A ved levering | **Fjern filnavnene.** Behold antallet og linja om levering, som i lukket rad |
| R-26 | «Leveringen av n av m vedlegg er stanset» og «n av m … ikke bekreftet levert» | Alle | L | – | A | Behold, også når raden er åpen |

### Registrert korrespondanse

| ID | Del | Når | Står også i | Prøven | Forslag |
| --- | --- | --- | --- | --- | --- |
| R-27 | Linja under tittelen: kategorien, typen, avsender og sendedato, antall vedlegg | L, Å | B | V | Behold. Det er versjon 3 |
| R-28 | «Skjemaet er ikke fylt ut» | L, Å | – | H | Behold |
| R-29 | Ulike sendedatoer mellom registreringene | L, Å | B | A | Behold |
| R-30 | «Retter registreringen fra …» og «Erstattet av registreringen fra …» | L, Å | B | A, V | Behold. U-16 i BF-49 legger dem i raden |
| R-31 | Rettet dato for varsel eller krav, uten historikken | L, Å (ikke S når åpen) | B | A | Behold |

### Det som står ved raden

| ID | Del | Når | Forslag |
| --- | --- | --- | --- |
| R-32 | Handlingene ved brevet de gjelder | L, Å | Utenfor denne vurderingen (#3087) |
| R-33 | Brevet i raden | Å på S | Behold |
| R-34 | Radene uten brev øverst: neste brev og «Svar ikke registrert» | – | Utenfor denne vurderingen (#3089, #3090) |

## Forslaget samlet

Etter forslaget har en åpen rad det samme som en lukket rad: ringen, datolinja, tittelen, linja
om det som følger med, og det versjon 3 lar stå. Det siste står slik:

| Det som står igjen | Hvor i raden |
| --- | --- |
| En handling parten kan gjøre nå | Ved brevet den gjelder (R-12, R-16, R-17, R-28), plassen i #3087 |
| Akseptfristen og fristen ved forespørselen | Under tittelen, før handlingen (R-18, R-22) |
| «ulest» | Datolinja (R-3) |
| Stanset eller ikke bekreftet levering | Under tittelen (R-20, R-21, R-26) |
| Ulikt oppgitte datoer | Melding under tittelen (R-13, R-16), korrigeringen i datolinja (R-11) |
| En retting | Linja med datoen som gjelder (R-17, R-29–R-31) |
| Et søketreff | I tittelen eller som utdrag (R-2, R-5) |

Delene som fjernes eller flyttes, er R-6, R-7, R-8, R-9, R-10, R-11 uten korrigering, R-15, R-16
uten endring og R-25. Byggeissuene står under «Svarene».

## Spørsmål til oppdragsgiver

1. **Sammenligningen av forholdet (R-9, R-10).** Versjon 3 sier at den «står som før». Mens
   påberopelsen eller svaret er åpent, viser raden standpunktene og utdragene fra begge.
   - A (anbefalt): Fjern sammenligningen fra tråden. Brevet står i høyre kolonne, og et eget
     kort under tråden for forholdet, som «Kravet og svaret» i kravsporene, viser standpunktene i
     sammenheng. Kortet blir et eget designissue.
   - B: Behold sammenligningen, men fjern utdragene i andre åpne rader på siden for forholdet.
   - C: Behold alt som i dag.
2. **Datoene partene har oppgitt (R-11, R-15, R-16).** Skal en dato som ikke er endret eller
   korrigert, stå bare i brevet og i «Varsler og datoer»?
   - A (anbefalt): Ja. Raden sier bare at datoen er korrigert eller ulik, og har handlingen.
   - B: Nei, datoen står i den åpne raden som i dag.
3. **Det som sier hva brevet er (R-7, R-8).** «Antall dager er ikke oppgitt» og «Varselet for …
   ble gitt med dette kravet» kan skille brevet fra et annet.
   - A (anbefalt): Si det i tittelen eller datolinja (#3092 og #3084), og fjern linja.
   - B: Behold linjene i den åpne raden.

## Svarene

Oppdragsgiver svarte 18.12, i økta bak PR #3105. Svarene står ordrett i
[#3091](https://github.com/khjohns/endringsmeldinger/issues/3091).

| Spørsmål | Svar | Byggeissue |
| --- | --- | --- |
| 1. Sammenligningen av forholdet | A | [#3107](https://github.com/khjohns/endringsmeldinger/issues/3107) |
| 2. Datoene partene har oppgitt | A. Om handlingen da skal stå i høyre kolonne ved brevet, avgjøres i #3087 | [#3108](https://github.com/khjohns/endringsmeldinger/issues/3108) |
| 3. Det som sier hva brevet er | A | [#3109](https://github.com/khjohns/endringsmeldinger/issues/3109) |
| Beløpet, dagene og filnavnene (R-6, R-7, R-25) | Forslaget | [#3106](https://github.com/khjohns/endringsmeldinger/issues/3106) |

## Funn utenfor issuet

- **F-1. Leveringen av brevet vises bare på siden for vederlaget.** Linjene i R-19 og R-20
  kommer fra `oeverst` og `fristen` i `Vederlagsoversikt.svelte`. Fristoversikten og
  forholdsoversikten har dem ikke, mens stanset levering (R-21) står i alle tre. Et brev om fristen
  som ikke er levert, sier det derfor ikke i tråden. Lest ut av koden, ikke kjørt. Ført i
  [#3104](https://github.com/khjohns/endringsmeldinger/issues/3104).

## Verifikasjon og grenser

- **Lest ut av koden:** alt i tabellene, på `aa5fc34`. Betingelsene for når en del vises, er
  lest av `{#if …}` i komponentene, ikke prøvd i nettleseren.
- **Ikke kontrollert:** hvordan radene ser ut i demoruta, hvor lange de blir i de virkelige
  forløpene, og om «Varsler og datoer» viser avstanden til varselet slik R-15 gjør. Det siste må
  kontrolleres i byggeissuet før R-15 fjernes.
- Forslaget endrer ingen vedtak. Svaret på spørsmål 1 endrer «Sammenligning av
  forholdet» i versjon 3. Endringen føres i systemfila i #3107.
