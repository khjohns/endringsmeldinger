# Hva som må endres i kjernen etter vedtakene om varslene

25.12.2026, del 1 av [bestillingen i #3498](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8072579501). Kjernen er lest på `d981b8d`, vedtakene på `633c43e` (VS-U146, OV-U150, EO-U77, KA-U94–KA-U96, VS-U147 og VS-U148) og modellen på `40e0833`. Ingen kode er endret.

## Kort

- **Grunnmuren står.** Krav, svar og godtakelse gjelder alt hele kravet, det nyeste erstatter det forrige, og tallene regnes i rekkefølgen i punkt 15. For brev sendt fra løsningen er utfallet feil i fire tilfeller (tema 2 under).
- **Det store arbeidet er varslene og dokumentene.** Løsningen velger selv varselet etter datoene, og et dokument med en dato virker som et brev. Begge deler faller.
- **En innsigelse følger i dag varselet fra svar til svar.** Nå er den en del av hvert svar.
- **Formatet har ikke plass til det vedtakene krever:** varslene hver kravpost og frist bygger på, innsigelsen for hver av dem, og hvor et standpunkt først ble gitt. Det må være på plass før den første ekte saken.

| | Faller | Endres | Mangler | Står | Til sammen |
| --- | --- | --- | --- | --- | --- |
| [1. Forholdet, endringsordren og forseringen](kartlegging-1-forholdet.md) (FO) | 9 | 12 | 8 | 20 | 49 |
| [2. Vederlaget](kartlegging-2-vederlaget.md) (VE) | 6 | 18 | 7 | 23 | 54 |
| [3. Fristen og datoene](kartlegging-3-fristen.md) (FR) | 7 | 21 | 9 | 17 | 54 |
| [4. Dokumentene, varslene og innsigelsene](kartlegging-4-dokumentene.md) (DO) | 20 | 19 | 12 | 20 | 71 |
| [5. Brevene](kartlegging-5-brevene.md) (BR) | 9 | 18 | 11 | 19 | 57 |
| [6. Serveren og visningen](kartlegging-6-serveren-og-visningen.md) (SV) | 11 | 25 | 18 | 18 | 72 |
| [Formatet](formatet.md) (FM) | 11 | 20 | 19 | 23 | 73 |
| **Rader** | **73** | **133** | **84** | **140** | **430** |

**Rader er ikke regler.** Den samme regelen står ofte i flere filer, fordi den virker flere steder. Temaene under samler dem.

**Omfanget:** Om lag 3 000 av 37 000 linjer i kjernen (uten testene) og om lag 2 000 linjer i `src/` mister oppgaven sin. Det er anslag av lesing, og ingenting er slettet i en kopi. Målt i en kopi av kjernen: **653 av 4 610 kjernetester blir røde** når dokumentene slutter å virke, og **11** når tre av de fire utfallene i tema 2 rettes, med en grov retting. Byttet av varsel og det nye formatet er ikke målt.

## Temaene

### Det som avgjør utfallet

| Nr. | Regelen | Utfallet | I dag og nå, med et forløp | Radene |
| --- | --- | --- | --- | --- |
| 1 | **Bare et brev endrer utfallet** (OV-U150 punkt 1) | Faller | Et krav, svar, varsel eller en godtakelse i et dokument virker i dag fra datoen parten oppgir. *E-post der totalentreprenøren godtar avslaget 6.10, legges til. I dag er saken avsluttet. Nå er alt uendret* | DO-01 til DO-05, DO-14, DO-15, DO-17, DO-20, FO-03, FO-07, FO-08, FO-14, FR-01, FR-08, FR-09, FR-17, VE-02, SV-01 til SV-04, FM-01, FM-02 |
| 2a | **Har totalentreprenøren godtatt før, må de godta på nytt** (punkt 12, SU-10) | Endres | *Krav 100. Byggherren godkjenner 60, som godtas, og så 100. I dag sammenfall med en gang. Nå først når totalentreprenøren godtar* | VE-13, DO-37, FR-18, FR-19, BR-20, SV-20, FM-61 |
| 2b | **V8 hindrer ikke sammenfall** (SU-04) | Endres | *Regningsarbeid godkjennes med merknaden om at varselet etter 34.4 kom for sent. I dag ikke sammenfall. Nå sammenfall* | VE-12, BR-19, FM-59 |
| 2c | **Godtas innsigelsen etter 32.2, faller kravene bort** (SU-34) | Endres | *Byggherren sier at varselet kom for sent, og godkjenner ellers. Totalentreprenøren godtar. I dag står kravene, og sammenfallet virker igjen når byggherren svarer på nytt. Nå er kravene falt bort, og saken er åpen* | FO-10, SV-52, K-19 og K-20 i [kontrollen](kontroll-av-kartleggingen.md) |
| 2d | **Et svar med krav om tilbud gir ikke sammenfall for kravposten** (OV-U115 punkt 5a) | Endres | *Byggherren ber om tilbud, og totalentreprenøren godtar svaret. I dag er kravet avgjort. Nå venter posten.* En feil fra før vedtakene om varslene | VE-14 |
| 3 | **Påberopelsen kan trekkes også etter en godkjenning** (punkt 19) | Faller | *Byggherren godkjenner 5.10, og totalentreprenøren vil trekke 6.10. I dag avvises det* | FO-01, DO-19 |
| 4 | **Fristen endres bare av en endringsordre som er sendt** (EO-U77) | Endres | *Fristen er 30.6.2027. Sammenfall om 20 dager: i dag 20.7, nå 30.6 til endringsordren er sendt. En endringsordre på 20 dager uten sammenfall: i dag 30.6, nå 20.7.* Fullmakten skal fortsatt telle de godkjente dagene | FO-17, FO-18, FO-29, FR-07, FR-21, FR-22, SV-08, SV-12, SV-19 |

### Det som avgjør hva partene kan sende

| Nr. | Regelen | Utfallet | I dag og nå, med et forløp | Radene |
| --- | --- | --- | --- | --- |
| 5 | **Totalentreprenøren sier hvilke varsler hver kravpost, frist og påberopelse bygger på** (punkt 8–10) | Faller og mangler | Løsningen velger i dag det tidligste. Bare justerte enhetspriser og regningsarbeid har et valg. *Varsel 28.9, krav 3.10. Totalentreprenøren viser bare til kravet. I dag gjelder innsigelsen varselet 28.9. Nå kravet 3.10* | DO-07, DO-08, DO-13, DO-23 til DO-26, DO-54, DO-58, FO-15, FO-22, FR-14, FR-15, FR-25, FR-29, VE-01, VE-10, VE-18 til VE-20, VE-22, VE-30, VE-32, SV-24 til SV-27, SV-43, FM-16 til FM-25 |
| 6 | **Varslene fra før et trekk kan brukes igjen** (punkt 10) | Endres | *Varsel 3.10, trekk 6.10, ny påberopelse 8.10. I dag må det nye kravet ha et nytt varsel. Nå kan det vise til 3.10* | FO-11, DO-21, FR-26, VE-21, BR-44 |
| 7 | **Kort brev som bytter varsel eller retter datoen** (punkt 11) | Mangler | *Svaret 10.10 gjaldt varselet 3.10. Totalentreprenøren bytter til 28.9 i et kort brev. Svaret står og kan godtas.* En rettet dato etter kravet må avvises. Det gjør den ikke i dag | DO-55, DO-56, FO-23, FR-24, FR-32, FR-35, VE-31, VE-57, BR-43, SV-39, FM-28 |
| 8 | **Innsigelsen er en del av svaret** (punkt 12–14) | Faller og endres | *5.10: varselet kom for sent. 7.10: nytt svar uten innsigelsen. I dag avvises svaret. Nå er innsigelsen frafalt.* Byggherren må svare for hvert varsel, og kan si at det mangler | DO-09, DO-10, DO-27 til DO-29, DO-57, FO-24, VE-03 til VE-05, VE-15, VE-36, FR-05, BR-01, BR-11, BR-12, SV-21, SV-22, SV-40, SV-44, FM-44, FM-45, FM-48, FM-63 |
| 9 | **Innsigelsen gjelder kravpostene som bygger på varselet, eller noen av dem** (punkt 15) | Endres | *14 dager for overtakelsen og 5 for en delfrist, innsigelse bare for overtakelsen. I dag 0 / 6 / 14 og 0 / 5 / 5. Nå 0 / 6 / 14 og 5.* Regnestykket tåler alt tre, fire og fem tall. Det mangler ulikt antall for hver post | VE-11, VE-30, FR-13, FR-33, BR-16, BR-17, SV-41, FM-46, FM-47, FM-49 til FM-51, FM-64 |
| 10 | **Svar bare på varselet, så lenge ikke noe krav bygger på det** (punkt 16) | Faller og endres | *Varsel 3.10, krav 4.10. Svar bare på varselet 5.10 tas imot i dag. Nå avvises det* | DO-11, DO-30, DO-31, VE-06, VE-16, VE-17, FR-06, FR-16, FR-34, BR-05, SV-05, FM-43, K-21 |
| 11 | **Vernet for dagene i svaret på forespørselen gjelder for hver frist** («V4 og V3», VS-U147) | Endres | *10 dager i svaret og 14 i neste krav. I dag kan byggherren ikke si at de fire nye kom for sent. Nå svarer de 10 / 14* | FR-10 til FR-12, FR-30, FR-31, FR-36, SV-23, SV-42, FM-26 |
| 12 | **Datoene kontrolleres, men avvises ikke** (punkt 17) | Faller | *Varselet er fra 20.9, og pålegget ble mottatt 25.9. I dag avvises det. Nå ber skjemaet om en kontroll* | DO-12, DO-60, FO-04, FO-05, FO-16, FO-20, FR-03, FR-04, FR-20, SV-47 |
| 13 | **Nye utgifter etter 34.1.3 kan varsles for seg, med hver sin dato** (V6, M1) | Endres | *Nedsatt produktivitet varsles 2.10 og nye utgifter 20.10. I dag avvises det andre varselet* | VE-22, VE-23, VE-35, DO-35, FR-28, FM-18, FM-31, FM-32 |

### Dokumentene, brevene og endringsordren

| Nr. | Regelen | Utfallet | Radene |
| --- | --- | --- | --- |
| 14 | **Lista over det som ikke er sendt som brev,** hva dokumentet gjelder, og å be om at det sendes (OV-U150 punkt 2–6) | Mangler | DO-38, DO-51 til DO-53, SV-35 til SV-38, FM-03, FM-15 |
| 15 | **Brevet sier hvor og når et standpunkt først ble gitt,** og hva dokumentet svarte på (punkt 3 og 13) | Mangler | DO-50, BR-41, BR-45, FO-21, SV-40, FM-10, FM-11 |
| 16 | **Endringsordren på papir** bare i skjemaet for ny endringsordre (punkt 7) | Faller som svar, og mangler i skjemaet | FO-02, DO-14, FO-25, SV-45, FM-06, FM-68. EO-U51 |
| 17 | **Flere utsagn i ett brev** fra totalentreprenøren (M5) | Mangler | DO-36, DO-59 |
| 18 | **Forseringssaken** viser trekket eller godtakelsen (KA-U95 og KA-U96) | Mangler. Sakstypen finnes ikke | FO-27, FO-28, FR-37, SV-46 |
| 19 | **Teksten sier ikke at partene er enige,** og ikke «ikke varslet» når et dokument sier noe annet | Endres | DO-38, SV-20, BR-19, FM-69 |

**Uten egen rad:** Tre følger ble funnet av [kontrollen](kontroll-av-kartleggingen.md) og må tas med: sakslisten når kravene er falt bort og saken er åpen (K-19), svaret bare på varselet i et trukket fristkrav (K-21), og innsigelsen byggherren frafaller ved å godkjenne kravet i en endringsordre (K-22).

## Formatet og de lagrede sakene

**Må være inne før den første ekte saken,** fordi et sendt brev ikke kan få det etterpå ([formatet](formatet.md)):

1. Dokumentet som en egen art, så det ikke kan nå reglene (FM-01).
2. Varslene hver kravpost, frist og påberopelse bygger på, med bestemmelsen, stedet og den frosne datoen (FM-18 til FM-26).
3. Innsigelsen og tallene for hver kravpost og frist (FM-44 til FM-51, FM-57, FM-58 og FM-64).
4. Hvor og når et standpunkt først ble gitt, og hva dokumentet svarte på (FM-10 og FM-11).
5. Det brevet ikke skal fryse: sammenfallet, linjen og innsigelsene svaret ble lest med (FM-52, FM-61 til FM-63).

**Kan komme senere uten migrering:** det korte brevet, varselet fra en annen sak, papirordren, forespørselen om et brev, og byggherrens egne varsler og krav (#2714).

**Ingen lagret sak må migreres.** Startjournalene, rapportprosjektet og de faste journalene lages på nytt av to skript. Handlingene i bevis-sakene, brukerforløpene og testradene må endres for hånd. Testmiljøet i Azure kan kastes etter ja fra oppdragsgiver. Basen kontrollerer ikke feltene, og bare `koe_api.skriv_hendelse` må endres, for den nye arten.

## Der kjernen har rett, og modellen ikke

Alle er kjørt i kjernen og lest i modellen på `40e0833`.

| Forløpet | Kjernen | Modellen | Kilden |
| --- | --- | --- | --- |
| Byggherren godkjenner med innsigelsen etter 32.2. Totalentreprenøren sender en ny versjon, og vil så godta det gamle svaret | Avviser | Tar imot | Punkt 12 har bare unntak for det siste **avslaget** |
| Totalentreprenøren har godtatt avslaget, og vil trekke påberopelsen | Tar imot | Avviser | Punkt 19: Bare en endringsordre sperrer |
| En ny versjon av påberopelsen har en annen dato for pålegget | Avviser | Tar imot | Punkt 17 og MM-U59 |
| Totalentreprenøren retter en dato i en stengt sak | Tar imot | Avviser | OV-U150 punkt 7 |

**Modellen mangler,** og kjernen har: kravet om tilbud, V8, forholdet «endringsordre», «0» som nytt oppgjør (EO-U73) og datoen for utgiftene. Kravet om tilbud og V8 bør inn i modellen, for der er utfallet i dag feil (2b og 2d).

## Spørsmål om reglene

Til orkestratoren. Anbefalingen er vår lesning. Alternativene står i filene.

| Nr. | Spørsmålet | Anbefaling | Hvor |
| --- | --- | --- | --- |
| S1 | Byggherren frafaller pålegget, godkjenner så forholdet, og totalentreprenøren sender en ny versjon. Er forholdet fortsatt avklart? Kjernen sier nei, modellen ja | Nei. Det nye svaret erstattet frafallet (punkt 12) | FO 1 |
| S2 | Kan totalentreprenøren sende bare et varsel etter at avslaget er godtatt, uten å påberope forholdet på nytt? Kjernen sier nei, modellen ja | Nei. Da har ikke varselet noe forhold å vise til. Leddet om varselet i OV-U147 må i så fall ut | FO 2 |
| S3 | Kan totalentreprenøren sende et nytt krav rett etter at de har godtatt innsigelsen etter 32.2 (V20)? Kjernen sier ja, modellen nei | Nei, først når byggherren svarer på nytt eller forholdet påberopes på nytt | FO 4 |
| S4 | Er sammenfallet fortsatt betinget når endringsordren fra løsningen sier at byggherren er enig i forholdet? Kjernen sier ja, modellen nei | Nei. Endringsordren er svaret på forholdet (EO-U49 punkt 15 og 19). SU-21 må da presiseres | FO 5 |
| S5 | Står forespørselen etter 33.6.2 når påberopelsen trekkes? Kjernen lar byggherren verken spørre på nytt eller gjøre innsigelsen, og det er feil uansett | Byggherren kan spørre på nytt, «som i en ny sak» (punkt 19) | FR 1 |
| S6 | Kan byggherren si at varselet etter 34.3.3 kom for sent, og ellers avslå justeringen? | Nei. Det første leddet er da bedre enn det siste. Modellen gjør det slik | VE 1 |
| S7 | Kan byggherren avslå regningsarbeid uten å mene en annen oppgjørsform? | Ja. Punkt 15 sier «godkjenner eller avslår» | VE 2 |
| S8 | Er beskrivelsen av den begrensede justeringen et eget, påkrevd felt? | Ja. VS-U148 sier at de beskriver den, og feltet kan ikke fylles ut senere | FM 1 |
| S9 | Hva regnes «ny frist» fra i en sak endringsordren omfatter? | Vis bare fristen etter endringsordrene | SV 1 |

Tre mindre spørsmål hører til skjemaene og brevet og kan vente: når et dokument er ute av lista (DO 1), om en rettet dato gjelder dokumentet eller varselet (DO 2), og ordene «avkall» og «enigheten» i brevet (BR 1 og 2). Om begrunnelsen kan avvises som svar også i senere svar (FR 2), har ingen følge.

**Til vedtaksregisteret:** SK-12 (datoen for et varsel settes én gang) og VS-U93 punkt 5 (et varsel utenfor løsningen legges til med virkning) står som gjeldende, men strider mot VS-U146 punkt 11 og OV-U150 punkt 1.

## Hvordan det er gjort

- Sju lesere tok hvert sitt område og kjørte forløp i kjernen der de var usikre. En åttende leser [kontrollerte skjøtene](kontroll-av-kartleggingen.md): 36 av radene med «Står» ble prøvd, og 33 holdt. Alle de ti påstandene om kjørte forløp holdt. Rettingene er ført inn i filene.
- **Ikke kontrollert:** Ingenting er prøvd i nettleseren, basen eller testmiljøet i Azure. De store komponentene i Varden er lest i utdrag. Linjetallene for det som faller, er anslag, og kolonnen «Tester» sier hvilke filer som treffes, ikke hvilke tester som blir røde.
