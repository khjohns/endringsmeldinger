# Modellen med hele brev, i Lean

26.12.2026, i [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498). Metodeprøve, ikke vedtak. TE er totalentreprenøren, BH er byggherren. Modellen er en uavhengig beskrivelse nummer to, og ikke en fasit ([V37](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082)). 

**Modellen er fryst 26.12.2026.** Codex og Gemini har kontrollert den, og [utfallet](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8090661433) er ført inn som prøver i byggestegene. Modellen rettes ikke mer, og tas fram igjen bare når et nytt prinsipp må prøves.

> **Avgrensning 31.12.2026 · [VS-U178](../../../plans/vedtak.md#vs-u178) og [VS-U179](../../../plans/vedtak.md#vs-u179).**
> [`varseletKanBesvares`](Modell.lean) og [`svar_bare_paa_varselet`](Bevis3.lean) bruker `v ∈ K.innsagt` i punkt 16. Det krever en tidligere innsigelse mot **det samme varselet** når BH svarer uten innsigelse, bortsett fra punkt 34.3.3. Har BH protestert mot A etter punkt 33.4 og vil svare uten innsigelse på B etter samme bestemmelse i saken, er A nok etter VS-U178. Modellen avviser dette når B er nytt og frittstående. Det er fortsatt et vilkår at verken påberopelsen eller et krav som står, bygger på B.
>
> I [Eksempler.lean](Eksempler.lean) gjelder `vs2` og `v42` **ulike** bestemmelser (34.1.2 og 33.4). Avvisningen der er fortsatt et relevant kontrolltilfelle. Feilinnføringen `svarBarePaaVarselTrengerGrunn` i [Proever.lean](Proever.lean) prøver et svar uten noen tidligere innsigelse. Ingen av prøvene skiller A fra B etter samme bestemmelse.
>
> [`varselet_for_seg_kan_angripes`](Bevis7.lean) gjelder et svar **med** innsigelse. [`merknaden_hindrer_ikke`](Bevis3.lean) gjelder sammenfall ved regningsarbeid. Ingen av dem beviser hva brevet skal si uten innsigelse etter punkt 34.4. Frafallet i `Forhold.avklart` gjelder pålegget, og `Tilfeller.foerst` er det første leddet i svaret.
>
> Bevisene og de lagrede forløpene gjelder definisjonene fra 26.12. Modellen mangler valgte henvisninger og skiller ikke gjennomgående mellom taushet og et meddelt «ingen innsigelse». Den kan derfor ikke kontrollere [brevteksten og gjenlesingen i #3661](../../maalbilde-kjernen-2026-12/formatet.md#tidligere-svar-om-et-varsel). VS-U178 opphever VS-U171 og VS-U176. Den fryste modellen var allerede uten datoen for første innsigelse.

Den er skrevet om fra [`be917fe`](https://github.com/khjohns/endringsmeldinger/tree/be917fed4/docs/vedlegg/vernet-2026-12-25/modell) etter [76 D og 77 D](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088037418), [78 C](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089001897), [79 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088940672), [82 B](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089885017), [83 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089945476), [ny ordlyd i VS-U167](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8090347303), 75 A, V30–V33 og [V38](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086856496). Reglene som ikke står under, er uendret og beskrevet i README-fila der.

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
| BH kan gjøre innsigelsen etter 32.2 og subsidiært frafalle pålegget, når det er deres eget (GR-U41 punkt 1). | `svaretOmForholdetKanSendes` | 82 B |
| BH kan alltid gjøre innsigelsene, også når de mener at TE krever noe som skulle vært varslet, uten å si det. Innsigelsen etter 34.3.3 gjelder bare en kravpost som er krevd etter enhetspriser, og merknaden etter 34.4 bare en som er krevd som regningsarbeid. Har TE ikke vist til noe varsel, sier BH at det mangler. | `Kravpost.kanAngripes`, `Rest.stemmer`, `svaretKanSendes`, `svaretOmForholdetKanSendes`, `varseletKanBesvares` | 83 A, VS-U167 |
| Krever TE justerte enhetspriser, har BH innsigelsen etter 34.3.3, og mener de at en annen oppgjørsform gjelder, sier de også om enhetsprisene justeres hvis de likevel gjelder. | `Rest.stemmer` | OV-U115 punkt 23, RS-31 |
| Ber BH om tilbud, kan ikke standpunktet som står først, være at oppgjørsformen til TE gjelder. For det tilfellet at det ikke fører fram, kan de si om prisene justeres. | `Rest.avslaarFormen` | [81 A og arbeidsvalg 1](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089715637), OV-U115 punkt 5a |
| Avslår BH justeringen og har en innsigelse, er rekkefølgen en annen oppgjørsform, avslaget, 34.1.3 og 34.3.3. Avslaget er enhetsprisene uten justering, og begrensningen etter 34.1.3 gjelder i hvert ledd foran den. Det gjelder også når de ber om tilbud (81 A). | `formene` | VS-U158, V30, V31, V33, V38 |
| BH kan be om dagene så lenge saken er åpen. TE sier hvilke forespørsler et brev svarer på, også fra en annen sak eller i et dokument. Krever TE dager etterpå uten å si det, vises kravet, også når BH spurte i en annen sak. | `Forespoersel.etterTe`, `svarerPaaKanStemme` | 76 D punkt 4, 70 A |
| Innsigelsen etter 33.6.2 viser til en forespørsel: et brev fra BH, også i en annen sak, eller et dokument med datoen BH oppgir. Partene avgjør om dokumentet er nok. | `Kjerne.kanViseTil`, `datoeneFraBhKanStemme` | 76 D punkt 5, 83 A, VS-U156 |
| Den nye saken viser hvordan den forrige ble avsluttet. | `Arv.avsluttet` | P20 |
| Et brev sier noe, og TE kan bare trekke kravposter som står i kravet. | `Brev.sierNoe`, `kravetKanSendes` | funn 12 |

**Falt bort:** delene av dagene og beløpene, hvilket varsel en frist bygger på etter 33.4, hvilket varsel en kravpost bygger på etter 34.1.2, forespørselen om ett varsel, grensen på én forespørsel, byttet som svar på forespørselen (V35), og når et standpunkt først ble gitt. 55 regler kan slås av, mot 59 i `be917fe`.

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
| | Krever TE justerte enhetspriser, og har BH innsigelsen etter 34.3.3, sier svaret at enhetsprisene bare justeres slik de måtte forstå hvis den fører fram. Det gjelder også når de ber om tilbud | `begrensningen_er_med` |
| 81 A, 82 B og 83 A | **Den generelle regelen.** Kan BH sende et brev, kan de også sende det med hver av innsigelsene, uten å ta bort et annet valg. Se under | `den_generelle_regelen` ([`Bevis7.lean`](Bevis7.lean)) |
| 82 B | Et svar med innsigelsen etter 32.2 gjør aldri forholdet avklart, heller ikke med et subsidiært frafall. Godtar TE svaret, er retten tapt, og kravene faller bort | `innsigelsen_avklarer_ikke`, `godtatt_innsigelse` ([`Bevis7.lean`](Bevis7.lean)) |
| | Avslår BH justeringen, får TE aldri justerte priser ved å godta. Kom varselet etter 34.1.3 for sent, eller mangler det, er begrensningen alltid med | `avslaget_staar`, `utgiftene_er_med` |

### Den generelle regelen

`den_generelle_regelen` gjelder hele brevet fra BH, etter hvert forløp. Den sier tre ting: Brevet med innsigelsen tas imot, innsigelsen er med, og alt BH ellers valgte, står. Den kan brukes på nytt på brevet den gir, så BH kan legge til flere innsigelser.

**Beviset er svakere enn det høres ut:** Setningen kan være oppfylt uten at innsigelsen er med, når brevet ikke svarer på sporet den gjelder, eller når den viser til en kravpost som ikke finnes ([C3](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8090647063)).

| Innsigelsen | Når BH kan gjøre den | Det BH må si mer | Setning i [`Bevis6.lean`](Bevis6.lean) når ikke annet står |
| --- | --- | --- | --- |
| 32.2 | Alltid. Også når de frafaller pålegget (82 B), og når TE ikke påberoper en endring (83 A) | – | `varselet_etter_32_2_kan_angripes` ([`Bevis7.lean`](Bevis7.lean)) |
| 33.4 | Alltid | – | `varselet_kan_alltid_angripes` |
| 33.6.1 | Alltid | Et tall for fristen | `dagene_kan_alltid_angripes` |
| 33.6.2 | Alltid når de viser til en forespørsel, i et brev eller i et dokument (83 A) | Et tall for hver frist når et tall foran er over 0. Datoen for et dokument | `svaret_kan_alltid_angripes` |
| 34.1.2 | Alltid. Også når TE påberoper en endring (83 A) | – | `varselet_kan_alltid_angripes` |
| 34.1.3 | Alltid. Også når TE ikke har krevd kravposten særskilt (83 A) | Et tall når den har et beløp | `saerskilt_varsel_kan_alltid_angripes` |
| 34.3.3 | **Når kravposten er krevd etter enhetspriser.** Også når TE ikke sier at de er justert (83 A) | Krever TE justerte enhetspriser: om prisene justeres hvis de gjelder | `justeringsvarselet_kan_alltid_angripes` |
| 34.4 (merknaden) | **Når kravposten er krevd som regningsarbeid** | – | `merknaden_kan_alltid_legges_til` |

Beviset sier at det finnes et tall som tas imot, og ikke at BH kan skrive hvilket som helst. Et tall kan fortsatt ikke være høyere enn det neste.

**Vilkåret for 34.3.3 og 34.4 er hva kravet gjelder.** TE avgjør det i kravet, og ikke BH i svaret. Vilkåret står i setningen (`h33` og `h44`), og `hva_kravet_gjelder` viser at det også er nødvendig: Mot en fast sum kan BH verken gjøre innsigelsen etter 34.3.3 eller ha merknaden, og mot regningsarbeid kan de ikke gjøre innsigelsen etter 34.3.3.

**Ingen valg BH gjør i svaret, er et unntak.** Vilkåret `finnes` sier hva innsigelsen handler om: Forespørselen står i et brev der BH har spurt, eller i et dokument, og varslene er blant dem kravposten viser til. Viser TE ikke til noe varsel, sier BH at det mangler.

Kontrollen `innsigelseneKanLeggesTil` prøver regelen i forløpene uten å bruke setningene. Den slår ut når reglene for 82 B og 83 A slås av (`Proever.lean`).

**Når det blir sammenfall:** BH godkjenner betongen helt, og har innsigelsen etter 34.1.2 bare mot armeringen. Da er det ikke enighet om betongen før TE godtar hele svaret. Uten innsigelsen, og med full godkjenning av begge, er det enighet med en gang. Det følger av OV-U115 punkt 25, og er kjørt i `Funnene.lean`.

H1–H10, H12, 59 B, 24-11, datoene og de andre setningene om forholdet og endringsordren fra `be917fe` er bevist på nytt i `Bevis1`–`Bevis4`.

## Kjørt

- [`Funnene.lean`](Funnene.lean): de fire forløpene fra bestillingen av 76 D, de tolv funnene fra Codex og forløpene for 78 C, 82 B og 83 A, hver med vedtaket den prøver.
- **Eksempelet i 78 C** ([`Eksempler.lean`](Eksempler.lean), `betong`): betong 120 000 kr (34.1.3, 40 000 står igjen) og armering 80 000 kr (34.1.2, 0), der innsigelsen etter 34.1.2 ikke gjelder betongen. Godtatt svar gir 40 000 kr. Sier BH ikke noe om betongen, gir det 0 kr.
- **Avslaget i 78 C** (`samlet`): BH avslår en samlet kravpost, og TE sender to nye. Det nye kravet viser fortsatt til det første varselet etter 34.1.2.
- [`Eksempler.lean`](Eksempler.lean): et utvalg av eksemplene i spørsmålene. **Fila er kortere enn før:** Eksemplene om deling av dager er borte, og flere eldre eksempler om reglene som ikke er endret, er ikke ført over.
- [`oversikt.md`](resultater/oversikt.md): alle korte forløp i sju sett, og 2 000 lange, tilfeldige. Kontrollene leser utfallet av brevene på nytt.
- [`Proever.lean`](Proever.lean): de 55 reglene, én av om gangen. For hver faller minst én egenskap.

## Valgene

1. **En innsigelse som ikke gjelder noen av kravpostene eller fristene, tas ikke imot.** BH fjerner den i stedet. Ellers kunne svaret både ha en innsigelse og gi enighet uten at TE godtar det (OV-U115 punkt 25). Arbeidsvalg, bekreftet av orkestratoren 26.12.
2. **Mener BH at en fast sum er regningsarbeid, kan de ikke skrive et beløp for innsigelsen etter 34.1.2, bare ord.** Skriver de ikke noe, er kravposten tapt når innsigelsen fører fram. Vil de godkjenne et lavere fast beløp, svarer de med fast sum. Arbeidsvalg fra orkestratoren 26.12, etter OV-U115 punkt 24.
3. «Har alt krevd dager» gjelder kravet som står når BH spør, ikke et trukket.
4. BH kan mene både at et varsel kom for sent, og at et annet mangler. Det er én innsigelse med ett tall ([arbeidsvalg 1](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088403261)). Modellen skiller ikke de to.
5. Har BH innsigelsen etter 34.3.3, må de si om enhetsprisene justeres, også når de avslår oppgjørsformen uten å si hvilken som gjelder. OV-U115 punkt 23 nevner bare regningsarbeid. Arbeidsvalg, bekreftet av orkestratoren 26.12.

6. **Godtar TE innsigelsen etter 32.2, og har BH subsidiært frafalt pålegget, er saken åpen.** HF-U35 punkt 10 sier at saken ikke lukkes, og HF-U37 gjør unntak bare for et subsidiært avslag. Siste setning i HF-U37 nevner bare «subsidiært har godkjent», og ikke frafallet. BH kan svare på nytt eller gi en endringsordre. Bekreftet av orkestratoren 26.12.
7. Krever TE enhetspriser uten å si at de er justert, og mener ikke BH at de er det, er standpunktet det samme enten innsigelsen etter 34.3.3 fører fram eller ikke. Begrensningen gjelder bare justeringen.
8. **Hver part oppgir sin egen dato for et dokument.** Viser BH til en e-post med en forespørsel, står datoen i svaret (`datoFraBh`). Den endrer ikke datoen TE har oppgitt, og TE må fortsatt oppgi en når de viser til e-posten. Ellers kunne datoen fra BH hindre et senere brev fra TE (P11 og P17). At BH kan vise til et dokument, er lagt til grunn av orkestratoren 26.12 etter 83 A. At begge datoene står, er et arbeidsvalg, bekreftet av orkestratoren 26.12.

## Ikke dekket

- Når den ene innsigelsen fører fram, og en av de neste ikke gjør det. Svaret har ikke noe tall for det (76 D punkt 6).
- Tallene for innsigelsene etter 33.6.1 og 34.1.3 må skrives. Vedtaket sier 0 bare for 33.4, 33.6.2 og 34.1.2.
- At skjemaet ikke spør om en innsigelse der den ikke er ventet, men lar BH legge den til (83 A). Modellen skiller ikke de to.
- Når en forespørsel ble levert til prosjekthotellet (75 A), begrunnelsene og tekstene, og når et standpunkt først ble gitt (funn 11).
- Et krav som bestrider en endringsordre.
- At datoene på varslene kravet viser til automatisk, ikke er senere enn kravet. Modellen krever ikke at brevene kommer i datorekkefølge.

## Forløpene

[`forloepene.jsonl.gz`](resultater/forloepene.jsonl.gz) er forløpene til CI, 32 281 hendelser, og [`funnene.jsonl`](resultater/funnene.jsonl) er funnene for seg. `./forloep.sh <mappe>` skriver flere. [`Json.lean`](Json.lean) definerer formen, som er endret siden `031f4a31a`: `deler` er borte, og `hvisForSent`, `hvisSvaretForSent`, `hvis34_1_3` og `godkjenner` er nye eller har fått nye verdier. Innsigelsen etter 32.2 har ikke lenger `mot`.

**Endret siden `7f97c10c0` (83 A):** `mot34_1_3`, `mot34_3_3` og `merknad344` er `null` når BH ikke har innsigelsen eller merknaden, og en liste når de har den. En tom liste er at varselet mangler. I leddene står `mot` alltid etter 34.1.3 og 34.3.3, også når den er tom. `svaretForSent` og `forespoersler` i innsigelsen etter 33.6.2 er `[sted]`, og ikke brevnumre. Et brev fra BH har `datoer` for dokumentene i `svaretForSent`, og `forespurt` har `datoFraBh`. **`mot-modellen.ts` er ikke tilpasset eller kjørt mot disse filene.**

**Hver linje er én hendelse:**

| Felt | Innhold |
| --- | --- |
| `sett`, `nr` | Settet, og nummeret på linja i settet. Et tilfeldig forløp er et eget sett, `tilfeldig-<frø>` |
| `etter` | Linja hendelsen kommer etter, eller `null` når en sak begynner. De korte settene er trær, og de andre er rekker |
| `arv` | Bare der `etter` er `null`: det den nye saken vet om de andre. Mangler den, vet saken ingenting |
| `hendelse` | `{brev}`, `{dokument}` eller `{ordre: {paaPapir, fristen: [{navn, dager}]}}`. Et dokument har samme form som et brev |
| `avvist` | Om hendelsen avvises. Da er saken uendret, og `utfall` mangler |
| `utfall` | Saken etter hendelsen |

**Felles:** `varsel` er `{punkt, sted, gjelder}`, og `gjelder` er 0 etter 33.4 og 34.1.2. `sted` er `{brev: nr}` eller `{dokument: nr}`. `form` er `enhetspriser`, `justerteEnhetspriser` eller `regning`. `datoer` er `[{nr, dato}]` for dokumenter, oppgitt av parten som sender brevet.

**Brevet** har `nr`, `dato`, `datoer` og `fra`.

| Fra | Felt | Innhold |
| --- | --- | --- |
| TE | `forholdet` | `null`, `trekker`, `godtarAvslaget`, `{paaberoper: {grunn, dato, varsler}}`, `{viserTil: [{foer, naa}]}` eller `{korrigererDatoen}` |
| TE | `vederlaget`, `fristen` | `null`, `trekker`, `godtar`, kravet eller det korte brevet |
| TE | – kravet | `{krever: [{navn, oppgjoer, saerskilt, varsler}], trekkerKravposter: [navn], viserTil: [varsel], selvVarsel}`. `oppgjoer` er et tall eller en form. `varsler` er etter 33.6.1, 34.1.3, 34.3.3 og 34.4. `viserTil` og `selvVarsel` gjelder varselet etter 33.4 eller 34.1.2 |
| TE | – det korte brevet | `{bytter: [{navn, foer, naa}], viserTil: [varsel]}` |
| TE | `varsler`, `svarerPaa` | `[{punkt, gjelder}]` og `[sted]` |
| BH | `forholdet` | `null` eller `{hvis: [{innsigelse, svar}], ellers}` med `godkjent`, `avslaatt` eller `frafalt` |
| BH | `vederlaget`, `fristen` | `null` eller det BH fyller ut: `{forSent, svaretForSent: [sted], ikkeHindret, poster, ledd}` |
| BH | `omVarsler`, `spoer` | `[{varsel, innsigelse}]`, og sant når BH ber om dagene |

**Det BH fyller ut:** `forSent` er innsigelsen etter 33.4 eller 34.1.2. Hver post har `berOmTilbud`, `merknad344`, og `hvisForSent` og `hvisSvaretForSent` med én av disse verdiene:

- `null`: BH sa ikke noe. Tallet er 0, eller kravposten er tapt når `godkjenner` er en form
- `"gjelderIkke"`: Innsigelsen gjelder ikke posten, og leddet finnes ikke der
- et tall, når `godkjenner` er et tall
- `{medOrd: nr}`: nummeret på teksten om det som står igjen, når `godkjenner` er en form

`merknad344` er `null` uten merknaden, og ellers varslene den gjelder.

Posten har også ett av disse:

- dager: `hvis33_6_1` (tall eller `null`) og `godkjenner` (tall)
- beløp: `mot34_1_3` (`[varsel]` eller `null`), `hvis34_1_3` (tall, eller `null` uten innsigelsen) og `godkjenner` (tall)
- form, også på en kravpost med fast sum: `mot34_1_3` og `mot34_3_3` (`[varsel]` eller `null`), `godkjenner` (form eller `formenAvslaatt`) og `hvisKravetsForm` (form eller `null`)

**Leddene** er tallene i rekkefølge: `[{hvis: [{innsigelse, svar}], ellers, berOmTilbud, merknad344}]`, ett for hver post. `ledd` er `null` når det ikke står noe krav. `utfall` har dem i `svar`.

- `innsigelse`: `{forSent: punkt, mot?: [varsel]}` (en tom `mot` er at varselet mangler), `{forSent: "p33_6_2", forespoersler: [sted]}`, `ikkeHindret`, `annenForm` eller `ingenJustering`. `mot` står etter 34.1.3 og 34.3.3, og ikke etter 32.2.
- `svar` og `ellers`: et tall, en form, `{begrenset: form, etter: [punkt]}`, `tapt`, `formenAvslaatt`, `{staarIgjen: nr, av: svar}` eller `ikkeSagt`.

**Utfallet:** `forholdetStaar`, `forholdetAvklart`, `summen`, `forlengelsen: [{navn, dager}]`, `avsluttet`, `stengt`, og:

- `vederlaget` og `fristen`: `{krav: [{navn, oppgjoer}], svar, godtatt, sammenfall, avklart}`. De to siste er `null` eller `[{navn, oppgjoer}]`.
- `forespurt`: `[{sted, spurt, datoFraBh, krevdFoer, annenSak, etter: [{nr, dato, dager: [{navn, dager}], svarer}]}]`. `svarer` er usann når TE krevde dager uten å si at det var et svar.
- `kravetViserTil`: `{vederlaget, fristen}`, hver `[{varsel, dato}]`.

**Arven:** `{avsluttet: {nr, dato, godtok} eller null, forespoersler (som forespurt), bygdPaa: [{sted, dato}], brevene: [{nr, dato}], datoer}`. I `datoer` gjelder den første for hvert dokument.

**Eksempel:** svaret i eksempelet i 78 C, uten `utfall`. Innsigelsen etter 34.1.2 gjelder ikke betongen.

```json
{"sett": "funn-2-ikke-betongen", "nr": 51, "etter": 50, "hendelse": {"brev": {"nr": 2, "dato": 7, "datoer": [], "fra": "BH", "forholdet": {"hvis": [], "ellers": "godkjent"},
  "vederlaget": {"forSent": true, "svaretForSent": [], "ikkeHindret": false,
    "poster": [
      {"hvisForSent": "gjelderIkke", "hvisSvaretForSent": null, "mot34_1_3": [{"punkt": "p34_1_3", "sted": {"dokument": 1}, "gjelder": 1}], "hvis34_1_3": 40000, "godkjenner": 120000, "berOmTilbud": false, "merknad344": null},
      {"hvisForSent": null, "hvisSvaretForSent": null, "mot34_1_3": null, "hvis34_1_3": null, "godkjenner": 80000, "berOmTilbud": false, "merknad344": null}],
    "ledd": [
      {"hvis": [{"innsigelse": {"forSent": "p34_1_3", "mot": [{"punkt": "p34_1_3", "sted": {"dokument": 1}, "gjelder": 1}]}, "svar": 40000}], "ellers": 120000, "berOmTilbud": false, "merknad344": null},
      {"hvis": [{"innsigelse": {"forSent": "p34_1_2"}, "svar": 0}], "ellers": 80000, "berOmTilbud": false, "merknad344": null}]},
  "fristen": null, "omVarsler": [], "spoer": false}}, "avvist": false}
```
