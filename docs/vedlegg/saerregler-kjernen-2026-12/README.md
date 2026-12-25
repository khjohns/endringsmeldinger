# Særreglene i dagens kjerne

Kartleggingen for [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498), 25.12.2026, etter [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8075815224). Lista skal vise at ingen regel går tapt hvis den nye kjernen bygges ved siden av dagens og byttes samlet. Den er en kartlegging, ikke et vedtak, og byggemåten er ikke godkjent.

Koden er lest på `0974fc9`, vedtakene på `ab836d5` (`claude/vedtak-varslene-3462`, med 67 B og 68 A), modellen på `be6559c` (ikke rettingene i `a6670c0`) og prøven på `claude/proeve-kjernen-3498`. Ingen produksjonskode er endret.

## Resultatet

| | Rader | Med videre | Av dem endret | Faller | Spørsmål |
| --- | --- | --- | --- | --- | --- |
| Kjernen | 1 495 | 1 205 | 475 | 281 | 9 |
| Serveren og basen | 477 | 462 | 99 | 12 | 3 |
| **Til sammen** | **1 972** | **1 667** | **574** | **293** | **12** |

**Rader er ikke unike regler.** Den samme regelen står ofte både der den avvises, der den leses og der brevet sier den. Tallet er derfor for høyt som antall regler.

**Dette mangler den nye kjernen.** Av de 1 214 radene i kjernen som ikke faller, har modellen eller prøven 420. 207 er delvis dekket, og **587 mangler**. En regel som bare står i modellen (187), er beskrevet, men ikke bygget.

| Tema | Mangler eller delvis |
| --- | --- |
| Brevet | 117 |
| Rapporten, sakslisten og visningen | 109 |
| Bestridelse og fradrag | 95 |
| Svaret, varslene og innsigelsene | 89 |
| Endringsordren og flere saker | 76 |
| Dokumenter, innlegg og vedlegg | 74 |
| Journalen og formatet | 55 |
| Skjemaene og hva som tilbys | 54 |
| Datoene og rettingen av dem | 37 |
| Fristdatoen og fullmakten | 26 |
| Akseptfristen | 16 |
| Oppgjørsformene og kravpostene | 16 |
| Forholdslista | 13 |
| Trekk | 13 |
| Forsering | 4 |

Reglene står i [mangler.md](mangler.md).

## Filene

| Fila | Innholdet |
| --- | --- |
| [fh](fh.md), [vk](vk.md), [vt](vt.md), [ft](ft.md) | Forholdet, vederlaget (kravet og svaret), vederlaget (brevet og det som fryses) og fristen |
| [ko](ko.md), [sk](sk.md), [lf](lf.md), [ut](ut.md) | Hva partene kan sende, skrivingen, formatet, og varslene og stillingen i saken |
| [eb](eb.md), [tk](tk.md) | Endringsordren og bestridelsen, og brevteksten |
| [sr](sr.md), [sl](sl.md), [d1](d1.md), [d2](d2.md) | Serveren og basen |
| [mangler.md](mangler.md) | Det verken modellen eller prøven har, etter tema |
| [temaene.md](temaene.md) | Bestridelsen, flere saker, papirordren, forseringen, fullmakten, godkjenningen, fristberegningen, negative beløp og samme dag |
| [spoersmaalene.md](spoersmaalene.md) | Spørsmålene til oppdragsgiver. De er ikke stilt |
| `regler/*.toml` | Kildene. Rett der, og kjør skriptet |
| [codex.tsv](codex.tsv), [skjemaene.md](skjemaene.md) | Sammenligningen med Codex, og reglene som bare finnes i skjemaene |
| [telling.py](telling.py) | Teller, og lager tabellene |

```bash
python3 docs/vedlegg/saerregler-kjernen-2026-12/telling.py            # tell
python3 docs/vedlegg/saerregler-kjernen-2026-12/telling.py --skriv    # tell, og lag tabellene på nytt
```

## Tellingen

Skriptet leser koden på nytt hver gang og avslutter med feil når noe ikke står i lista. Kjøres det på en nyere `main`, viser det altså hva som er kommet til.

| Element | Alle | I en regel | Ikke en regel | Mangler |
| --- | --- | --- | --- | --- |
| Steder med feilkode i kjernen (105 ulike koder) | 206 | 201 | 5 | 0 |
| Steder som kaster en feil i kjernen | 255 | 190 | 65 | 0 |
| Feilinnføringer i kjernen | 1 254 | 1 253 | 1 | 0 |
| Eksporterte funksjoner og konstanter i kjernen | 850 | 749 | 101 | 0 |
| Hendelsestyper og deler av formatet | 40 | 40 | 0 | 0 |
| Steder med feilkode i serveren | 84 | 79 | 5 | 0 |
| Feilinnføringer i serveren og basen | 438 | 423 | 15 | 0 |
| Sperrer, nøkler, triggere, prosedyrer og feilkoder i basen | 902 | 842 | 60 | 0 |
| Radene i kartleggingen, unntatt «Mangler» | 375 | 375 | 0 | 0 |

**Hva tellingen ikke viser:** at hver rad beskriver elementet riktig. 24 tilfeldige elementer er holdt opp mot raden sin, uten avvik. En regel uten feilkode, feilinnføring og eksport finnes bare hvis den som leste fila, så den. `server/brevpdf.ts`, `blankettpdf.ts`, `catenda.ts`, `datalag.ts`, `migrering.ts`, `oppstart.ts`, `start.ts`, `xlsx.ts` og `hendelser.ts` er bare lest delvis.

**381 rader har verken en feilinnføring eller en oppgitt test,** 294 av dem i kjernen. Mange av dem kan være prøvd av en test som ikke er ført opp. De er lettest å miste ved byttet, for ingen test blir rød.

**130 rader har ikke noe vedtak eller punkt i NS 8407 som belegg.** De aller fleste er tekniske regler eller arbeidsvalg i et issue, og `grunn` sier hvilket. UT-111 har ikke noe belegg i det hele tatt: Kjedene for fristen i rapporten viser verken uenighet eller tillegg.

**Regler som faller, er prøvd av en motpart.** To uavhengige lesere holdt alle de 286 radene som da sto som «faller», opp mot vedtakene. Tre ble ført tilbake til «med videre» og én ble et spørsmål. To regler som ellers ville gått tapt, fikk egne rader (KO-183 og SK-187), og to rader som sto som «med videre», falt.

## Mot lista fra Codex

Codex laget sin egen liste i fire samtaler, uten å se denne. Denne ble pushet (`a215e31`) før den ble lest. Subagenter har holdt hver regel hos Codex opp mot lista, og avvikene mot koden og vedtakene ([codex.tsv](codex.tsv)).

| | Antall |
| --- | --- |
| Regler hos Codex | 1 324 |
| Sto alt i lista | 1 077 |
| Lista manglet et særtilfelle eller en grense | 184 |
| Lista manglet regelen | 31 |
| Finnes bare i skjemaene ([skjemaene.md](skjemaene.md)) | 32 |
| Rader i lista uten en regel hos Codex | 736, der 506 er i kjernen |

Av de 31 er 22 vedtatt, men ikke bygget: 12 om forseringen og 10 om fullmakten og godkjenningen. **I dagens kode manglet lista altså 9 regler, og 184 særtilfeller.** Alt er ført inn, og radene har feltet `codex`. Tallet 736 er et anslag oppover, for de to listene deler reglene ulikt.

Det viktigste Codex fant:

- **Verdien av en endringsordre for fullmakten** og hva som må godkjennes (SR-185 til SR-197). Vedtatt, men ikke bygget.
- **Et frafall av pålegget hindrer ikke forsering** (UT-91).
- **En post kan stå, og en frist kravet ikke nevner, blir da 0 dager** (EB-92 og EB-105).
- **Et nytt fradrag kan være større enn det som er bestridt** (EB-50).
- **Begrunnelsen er frivillig** for vederlagskravet og byggherrens svar på vederlaget og fristen (KO-184, KO-185 og FT-124).
- **Basen mangler arten for bestridelsen** (D1-108). Henvisningen kan ikke skrives før en migrasjon legger den til.

Fem rader var feil og er rettet: VT-50, EB-96, SL-38, SR-115 og FT-82. Codex vil bevare mange regler som faller, fordi de leste `main` uten OV-U150, OV-U151 og VS-U146. Der gjelder vedtakene.

## Farligst å glemme

1. **Den som svarer på et gammelt svar, må stoppes** (KO-48). Ellers kan to samtidige svar overskrive hverandre.
2. **Hvert krav må inngå i en post eller avslås i endringsordren** (EB-19). Ellers stenges saken med krav som er ubesvart.
3. **Når en bestridelse opphører, avgjøres for hver post** (EB-98).
4. **Leseren må kontrollere «godkjenner alt» mot standpunktene** (SK-137 og FT-61). Sammenfallet leses av feltet.
5. **Et svar uten standpunkt til forholdet må ha forbeholdet** om at forholdet er ubesvart (TK-48 og SK-49).
6. **Dagene i en sak som er med i en endringsordre, telles bare én gang** (FT-89).
7. **Et dokument må kunne legges til i en sak løsningen ikke forstår** (KO-02 og SK-15). Prøven stopper det.
8. **Det prøven bruker fra dagens kjerne, må flyttes med,** særlig `frysBrevdelene`.

## Der prøven eller modellen gjør noe annet

Dette må rettes før koden brukes videre. «Kjørt» er prøvd i prøven, resten er lest.

| Hva | Eksempel | Radene |
| --- | --- | --- |
| **Prøven kontrollerer ikke vederlaget når brevet også svarer på fristen** (kjørt) | 99 999 999 kr ble tatt imot. `svaret` i `kontroll.ts` returnerer etter fristen | UT-42, KO-58 |
| **Prøven godtar et fullt svar på fristen med innsigelsen etter punkt 33.4** (kjørt) | 10 av 10 dager, selv om innsigelsen gir 0 | FT-53 |
| **Prøven kontrollerer ikke antallet dager** (kjørt) | −3 og 2,5 dager tas imot | FT-33 |
| **Prøven lar en kravpost eller frist forsvinne uten at den trekkes** (kjørt) | En ny versjon utelater P2 | VK-18, FT-08, EB-110 |
| **Prøven lar et svar som alt gir sammenfall, godtas** (kjørt) | 100 av 100 godkjent, og så en godtakelse | KO-82, FH-56 |
| **Prøven summerer dagene for ulike frister** (kjørt) | 5 dager for to frister blir 10 | FT-03, LF-90 |
| **Prøven tar imot datoer som ikke finnes** (kjørt) | 30. februar | KO-112, VK-108 |
| **Prøven avviser et varsel gitt etter en annen bestemmelse** | VS-U146 punkt 9 tillater det | UT-123, VK-22 |
| **Prøven har fortsatt sperren for dagene i svaret på forespørselen** | 67 B fjerner den | TK-29 |
| **Modellen lar endringsordren godkjenne forholdet uansett** | Pålegget er frafalt, og endringsordren setter forholdet til godkjent. EO-U49 punkt 19 gjelder bare et ubesvart eller avslått forhold | FH-103, EB-15 |
| **Modellen gir et sammenfall om regningsarbeid summen 0** | Skal være ukjent. Gjelder også prøven | FH-108, EB-140 |
| **Modellen tillater et fristkrav på 0 dager** | Avvises i dag | FT-02, LF-79 |

## Feil i dagens kode

De kjente feilene står i radene med «Feil i dag» og i [kartleggingen](https://github.com/khjohns/endringsmeldinger/blob/claude/maalbilde-kjernen-3498/docs/vedlegg/maalbilde-kjernen-2026-12/kartleggingen.md). Disse er nye:

| Raden | Feilen | Kontrollert | Issuet |
| --- | --- | --- | --- |
| VK-34 | Bestrider saken både et fradrag med beløp og et avslag eller et fradrag uten beløp, avvises fast sum også for kravposten mot fradraget med beløp | Lest | #3325 |
| FT-97 | Skal 10 dager i en endringsordre bli 14, viser fristskjemaet datoen med 24 | Lest | #3513 |
| VT-38 | Har byggherren svart at posten skal bli 0 kr, sier linjen «avslått» | Kjørt mot funksjonen | #3513 |
| KO-44 | En begrunnelse etter punkt 33.6.2 med bare mellomrom tas imot | Kjørt | #3513 |
| SK-61 | Et tegn PDF-en ikke kan vise, i prosjektnavnet, et personnavn eller en organisasjon, stopper leveringen etter at brevet er sendt | Lest | #3511 |
| D1-108 | Basen kjenner ikke arten for en bestridelse, så retting av serveren (#3506) er ikke nok | Lest | #3506 |
| EB-96 | Trekker totalentreprenøren fristkravet mot en post og krever på nytt, tas kravet imot, men posten regnes ikke som bestridt | Lest | #3325 |
| SL-36 | En endringsordresak får topictypen «Krav om endringsordre». KT-U12 sier at sakstypen står i typen | Lest | #3512 |

## Til vedtaksregisteret

- **GFK-U9** står som gjeldende, men GFK-U34 E3 sier at tilgangen uten medlemskap faller bort. DL-U17 punkt 1 og CLAUDE.md viser til GFK-U9 (SR-74 og D1-76).
- **VS-U146 om OV-U89 punkt 3 og VS-U93 punkt 4** sier at et nytt varsel tas imot etter kravet når det gjelder en ny grunn. Kartleggingen (DO-13 og VE-22) sier at sperren står. Lista følger vedtaket (KO-28 og KO-29).
- **V14 i modellen** (kan et nytt krav gi dokumentet en annen dato?) er alt besvart av VS-U146, raden for SK-12: «Et nytt krav endrer ikke datoen på et varsel» (KO-183).
- **Kartleggingen** har fortsatt vernet etter punkt 33.6.2 fjerde ledd i FR-10 til FR-12, FR-30, FR-31, FR-40, SV-23, FM-26, FM-75 og FM-76. Det faller med 67 B.
