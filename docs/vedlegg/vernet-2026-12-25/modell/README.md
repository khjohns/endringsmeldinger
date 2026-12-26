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
| Innsigelsene etter 33.4, 33.6.2 og 34.1.2 er ett standpunkt for hele kravet, med ett tall for hver frist eller kravpost. Skriver BH ikke noe, er det 0. **Valg, se under.** | `Utfylt.ledd`, `skrevet` | 76 D punkt 3 og 5, 77 D |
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

1. **Innsigelsen er samlet for hele kravet.** Gjelder den bare frist A, skriver BH tallet for frist B også. Ellers er det 0. VS-U146 punkt 15 kan leses annerledes. Spurt orkestratoren.
2. **Tallet for innsigelsen etter 34.1.2 skriver BH selv,** også når beløpet er delt etter 34.1.3. 74 A kan leses slik at løsningen regner det ut. Spurt orkestratoren.
3. «Har alt krevd dager» gjelder kravet som står når BH spør, ikke et trukket.
4. Innsigelsen etter 32.2 kan gjelde bare noen av varslene. Er et annet varsel igjen, kan BH godkjenne forholdet.

## Ikke dekket

- Når den ene innsigelsen fører fram, og en av de neste ikke gjør det. Svaret har ikke noe tall for det (76 D punkt 6).
- Tallet for innsigelsen etter 33.6.1 må skrives. Vedtaket sier 0 bare for de andre.
- Når en forespørsel ble levert til prosjekthotellet (75 A), begrunnelsene og tekstene, og når et standpunkt først ble gitt (funn 11).
- Et krav som bestrider en endringsordre, og en annen oppgjørsform for en kravpost med et beløp.
- At datoene på varslene kravet viser til automatisk, ikke er senere enn kravet. Modellen krever ikke at brevene kommer i datorekkefølge.

## Forløpene

[`forloepene.jsonl.gz`](resultater/forloepene.jsonl.gz) er forløpene til CI, og [`funnene.jsonl`](resultater/funnene.jsonl) er funnene for seg. `./forloep.sh <mappe>` skriver flere. Hver linje er én hendelse: `sett`, `nr`, `etter` (linja før i settet, eller `null` i starten av en sak), `arv`, `hendelse`, `avvist` og `utfall`. Formen er endret siden `be917fe`, og [`Json.lean`](Json.lean) definerer den: Svaret fra BH er det de fyller ut, med `ledd` regnet ut i den gamle formen. Prøven i målbildet er ikke kjørt mot disse filene her.
