# Skal løsningen regne ut vernet etter punkt 33.6.2 fjerde ledd?

25.12.2026, etter [bestillingen i #3498](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8075297933). Vurdering, ikke vedtak. TE er totalentreprenøren, BH er byggherren. Innsigelsen er at dagene kom for sent etter punkt 33.6.1. Vernet er at BH ikke kan gjøre den mot dager TE har gitt som svar på forespørselen.

**Etterpå:** Oppdragsgiver svarte B på spørsmål 1 og A på spørsmål 2 (VS-U154 og VS-U155). Modellen i [`modell/`](modell/README.md) er siden rettet. Tallene og forløpene her gjelder `be6559c`.

## Anbefalingen

**B: Løsningen viser hva partene har sagt, og sperrer ikke innsigelsen.** Den viser BH og TE når BH ba om dagene, når TE svarte og med hvor mange dager, og hva punkt 33.6.2 sier. Partene avgjør om innsigelsen fører fram. TE trenger da heller ikke fordele dagene på varslene.

1. **Løsningen kan ikke vite om vilkåret er oppfylt.** Vernet krever at TE «angir og begrunner antallet dager», og at de ikke alt hadde krevd dem. Løsningen vurderer aldri om en begrunnelse holder, og den vet bare om et tidligere krav hvis TE nevner det.
2. **Sperren gjør feil begge veier.** Har BH e-posten med det tidligere kravet, og TE ikke nevner den, kan BH ikke gjøre en innsigelse som kan føre fram (forløp 4b). I en ny sak forsvinner sperren uten varsel når TE glemmer å vise til svaret (8b).
3. **Den er den eneste av sitt slag.** Etter punkt 5 regnes et varsel som gitt i tide når den andre parten ikke sier fra i tide. Den regelen er like klar, men der lar løsningen BH gjøre innsigelsen for første gang i et senere svar (VS-U146 punkt 12). Har BH bare bedt om dagene i et dokument, sperrer løsningen heller ikke i dag.

**Det sterkeste argumentet mot:** Kontrakten sier rett ut at BH «kan da ikke», og i det vanlige tilfellet står alt i løsningen. Uten sperren kan BH sende en innsigelse kontrakten ikke gir dem, og TE kan godta den og tape dager. Løsningen er dessuten BHs egen.

**Oppdragsgiver sa nei til B tidligere i dag,** som C i [spørsmål 57](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8071635065). Det nye er det som kom etterpå: 58, 60, 60 a, 63, 65, V24, V25, V28, V29 og kontrollen fra Codex. De fleste av dem spør om hvilke dager som er vernet.

## Alternativene

| | Hva løsningen gjør | Vurderingen |
| --- | --- | --- |
| **A, i dag** | Regner ut hvilke dager som er vernet, og avviser innsigelsen mot dem | Trenger fire opplysninger fra TE: fordelingen av dagene, det tidligere kravet, hva det bygde på, og at et senere krav viser til svaret |
| **B, anbefalt** | Viser opplysningene og bestemmelsen. Sperrer ikke | Som for de andre innsigelsene |
| **C** | Som B, men BH krysser av for hvorfor innsigelsen likevel gjelder | Lista blir ikke uttømmende. Den mangler for eksempel at dagene ikke er begrunnet. BH kan skrive grunnen i begrunnelsen, som er valgfri (KA-U46). TE får da vite mindre enn i C |
| **D** | Sperrer bare i svaret på det kravet som svarer på forespørselen, når fristen bygger på ett varsel. Ellers som B | Det beste alternativet hvis sperren skal beholdes. Den faller bort når TE sender en ny versjon, så TE kan ikke stole på den. 4b og manglende begrunnelse er fortsatt feil |

Jeg fant ikke et bedre alternativ. Et krav om at BH må begrunne nettopp denne innsigelsen, ville gi det meste av C uten en liste, men endrer KA-U46.

## Forløpene

BH ber om dagene for stein 10. mars. TE svarer 15. mars med 10 dager når ikke annet står. «4 / 10» er at BH godkjenner 4 dager hvis innsigelsen fører fram, og ellers 10. Godtar TE svaret, får de det første tallet. Forløpene er kjørt i dagens modell og i kopien uten vernet: [felles.lean](forloepene/felles.lean), [A](forloepene/resultat-A.txt) og [B](forloepene/resultat-B.txt). C og D er ikke bygget. C gir de samme tallene som B.

| Nr. | Forløpet | A | B | Hva partene tjener og taper med B |
| --- | --- | --- | --- | --- |
| 1 | Vanlig svar i tide. BH godkjenner 8 av 10 uten innsigelse | Sendes | Sendes | Ingen forskjell. BH må si at de ikke har en innsigelse mot dagene. I A slipper de spørsmålet |
| 2 | BH gjør innsigelsen ved en feil: 4 / 10 | Avvises | Sendes | BH ser opplysningen før de sender. TE ser den før de godtar. Godtar de, får de 4. Ellers må BH svare på nytt før det er sammenfall om 10 |
| 3 | BH gjør innsigelsen mot bedre vitende: 4 / 10 | Avvises | Sendes | Som 2. BH risikerer at avslaget er uberettiget, og at TE velger forsering (punkt 33.8) |
| 4a | TE krevde de samme dagene på e-post 1. mars, og viser til den: 4 / 10 | Sendes | Sendes | Ingen forskjell |
| 4b | Som 4a, men TE nevner ikke e-posten: 4 / 10 | **Avvises** | Sendes | BH får gjort innsigelsen. I A kan de bare skrive det i et innlegg |
| 4c | Bare 2 av dagene sto i e-posten: 0 / 10 | Sendes | Sendes | Ingen forskjell. I A mister alle dagene vernet på grunn av de 2 (65 A) |
| 5 | TE krever 14 dager 20. mars, 4 av dem nye: 10 / 14, og så 4 / 14 | Sendes, avvises | Begge sendes | BH kan gå under de 10. TE ser at de 10 sto i svaret |
| 6 | TE krever 11 dager for to varsler, 6 for stein og 5 for vinterarbeid: 6 / 11, og så 5 / 11 | Sendes, avvises | Begge sendes | TE slipper å fordele dagene. BH kan gå under de 6 |
| 7 | TE bytter varsler i to korte brev, fram og tilbake: 0 / 14 | Avvises før, **sendes etter** | Sendes | I A endrer vernet seg selv om kravet er det samme (funn 1 fra Codex) |
| 8a | TE trekker påberopelsen og krever de 10 dagene i en ny sak. Kravet viser til svaret: 4 / 10 | Avvises | Sendes | Forespørselen og svaret vises også i den nye saken |
| 8b | Som 8a, men kravet viser ikke til svaret: 4 / 10 | **Sendes** | Sendes | I A er vernet borte uten at TE får vite det. I B ser begge svaret |
| 9 | Svaret på forespørselen kom for sent. To varsler, 11 dager: 0 for stein og 5 for vinterarbeid, ellers 11 | Sendes | BH må også dele de 11 | Innsigelsen etter punkt 33.6.2 tredje ledd er den samme. BH fordeler dagene, ikke TE |
| 10 | TE svarer «10 dager» uten begrunnelse: 4 / 10 | **Avvises** | Sendes | Fjerde ledd gjelder ikke uten begrunnelse. Løsningen vurderer ikke det, så modellen er den samme som i 2 |

## Det TE taper uten sperren

- **Ja, de kan komme til å godta.** I forløp 2 får de 4 dager i stedet for 10. Det er det eneste endelige tapet. Godtar de ikke, er retten den samme, men de må bestride innsigelsen, og det blir ikke sammenfall før BH svarer på nytt.
- **Dette ser TE i dag når de skal godta** ([`handlingene.ts`](../../../src/lib/components/varden/tekster/handlingene.ts)): «Aksepten omfatter også at byggherren gjør gjeldende at kravet om antall dager etter punkt 33.6.1 kom for sent, ikke bare de subsidiære dagene.» Brevet fra BH har innsigelsen og begge tallene. Ingen av dem nevner forespørselen, så med B må visningen gjøre det.
- **For de andre innsigelsene er det likt.** BH kan si at et varsel sendt samme dag kom for sent, og TE kan godta det og tape hele kravet. Løsningen sperrer bare når bestemmelsen ikke gjelder kravet, som punkt 34.1.2 ved en endring. Forskjellen er at kontrakten her selv sier at BH ikke kan, og at løsningen ofte har opplysningene.

## Hva som faller

Talt i [kopien](modell/) av modellen på `5df8593`. `kontroller.sh` er grønn: alle bevisene som er igjen, går gjennom, og ingen av de korte eller de 200 lange forløpene gir brudd. Kopien ble endret i to steg, og også det første, med bare vernet borte, var grønt.

| | A | Uten vernet | Også uten at TE fordeler dagene |
| --- | --- | --- | --- |
| Regler som kan slås av i modellen | 59 | 53 | 52 |
| Definisjoner | 132 | 116 | 110 |
| Setninger som er bevist | 170 | 151 | 149 |
| Linjer i `Modell.lean` | 1129 | 1020 | 989 |

- **Formatet:** Tre felt faller: `bygger_paa`, `svarte_dager` og `dager` i `forespurt.svar`, med `krevd_foer`. `tar_opp` på fristen trengs da bare for å vise historikken. Lest, ikke prøvd.
- **Skjemaene:** TE slipper to felt: hvor mange av dagene som bygger på varselet, og hvilket varsel de tidligere dagene bygde på. De slipper også å sende en hel ny versjon når de i et kort brev bytter til varselet BH spurte om, og fristen bygger på flere. BH får én opplysning og må svare på spørsmålet om dagene kom i tide også i forløp 1. Gjelder innsigelsen etter punkt 33.6.2 bare noen av varslene, deler BH alltid begge tallene. I dag gjelder det bare i senere krav.
- **Valg:** V5, V14, V25, V28, V29 og arbeidsvalg 1 til 58 faller. Av V24 faller vernet, og av V23 at TE sier dagene for hvert varsel. Resten står, for det gjelder punkt 33.6.2 tredje ledd.
- **Funnene fra Codex:** 7 av 10 faller, nr. 1–7. Nr. 1 og 3–8 er kjørt i begge modellene, og nr. 2 er lest. Nr. 5 er da ikke lenger en feil, for BH sier selv hva de godkjenner for hvert varsel. **Nr. 8–10 står.** Nr. 8 gjelder innsigelsen etter punkt 33.6.2 mot et krav som ikke bygger på varselet, og følger V24. Nr. 9 og 10 er feil i kontrollen av datoer. Nr. 9 får ikke lenger noen virkning for vernet.
- **Kjernen i dag:** Regelen i [`frist.ts`](../../../kjerne/regler/frist.ts), «kravet svarer på forespørselen, så byggherren tar ikke stilling til spesifiseringen», faller.

## Setningene i vedtakene

Fra `4651d75` på `claude/vedtak-varslene-3462`.

| Vedtaket | I dag | Med B |
| --- | --- | --- |
| VS-U146, «V4 og V3» | Hele avsnittet om hvilke dager som er vernet | Teksten i spørsmål 1 B. De to siste setningene, om en begrunnelse uten dager og om et senere krav, står |
| VS-U146, «Forespørselen i V4» | «…, og dagene i svaret er vernet der også» og de tre siste setningene, om fordelingen | Faller. Erstattes av teksten i spørsmål 2 A |
| VS-U146, avsnittet om bytte av varsel | «Et bytte i et kort brev endrer ikke vernet. Dager som et nytt krav bygger på et annet varsel, er ikke vernet.» | Faller |
| VS-U146, avsnittet om en forespørsel i et dokument | «Har de bare bedt om dagene der, hindrer ikke løsningen dem i å gjøre innsigelse etter punkt 33.6.1.» | Faller, for det gjelder alltid |
| VS-U146, tabellen, V3 | «Alle krav om fristforlengelse, unntatt når V4 og V3 under tabellen sier noe annet» | «Alle krav om fristforlengelse» |
| VS-U88 punkt 6, og KA-U78 siste setning, som er samlet der | BH «kan ikke påberope …», «løsningen vurderer det selv», og «laget finnes ikke» | Løsningen viser det, og partene avgjør |
| VS-U97 punkt 6 (VS-U3) | «… og punkt 33.6.2 fjerde ledd (KA-U4)» blant det løsningen vurderer selv | Leddet faller |
| VS-U149 | «Lest ut av svaret» om vernet, og arbeidsvalget om fordelingen | Faller. Resten av svaret på 58 står |
| VS-U151 (63 A) | «… og har totalentreprenøren svart i tide, er dagene vernet der også» | Faller. At forespørselen følger varselet, står |

**Svarene fra 25.12 som faller:** 57 A (VS-U147), 60 A (VS-U150), 65 A (VS-U152) og siste ledd i 63 A. 58, 59 B og resten av 63 A står. Forløpene N46, N49 og N50 og radene RS-09, RS-16, RS-16a, RS-16b, RS-29 og RS-35 må leses på nytt.

## Spørsmålene til oppdragsgiver

Ikke stilt. C i spørsmål 1 er D i tabellen over alternativene.

### 1. Skal løsningen hindre byggherren i å si at dagene kom for sent, når totalentreprenøren har svart på forespørselen?

**Bakgrunn:** Svarer totalentreprenøren på byggherrens forespørsel med begrunnede dager, sier punkt 33.6.2 fjerde ledd: «Byggherren kan da ikke påberope at fristen i 33.6.1 er oversittet.» I dag regner løsningen ut hvilke dager det gjelder, og stopper innsigelsen. Da må den vite om dagene er nye, om de var krevd før, og hvilket varsel de bygger på. Det har gitt spørsmål 60, 60 a, 63 og 65 og flere arbeidsvalg, etter at du svarte 57 A og sa nei til B her.

*Eksempel:* Byggherren ber om dagene for stein 10. mars. Totalentreprenøren svarer 15. mars med 10 dager. Byggherren svarer at dagene kom for sent, og godkjenner 4 hvis det fører fram, og ellers 10. Godtar totalentreprenøren svaret, får de 4.

- **A, som i dag:** Løsningen hindrer innsigelsen mot dagene i svaret på forespørselen, etter reglene fra 57 A, 60 A, 63 A og 65 A. *I eksempelet kan byggherren ikke sende svaret. Det gjelder også når de har en e-post fra 1. mars med de samme dagene, og totalentreprenøren ikke har nevnt den.*
- **B (anbefalt):** Løsningen hindrer aldri byggherren i å gjøre innsigelse etter punkt 33.6.1. Bygger kravet på et varsel byggherren har bedt om dagene for, viser løsningen når de ba om dem, når totalentreprenøren svarte og med hvor mange dager, og hva punkt 33.6.2 fjerde ledd sier. Byggherren ser det når de svarer, og totalentreprenøren når de leser og godtar svaret. Løsningen avgjør ikke om bestemmelsen gjelder. Partene avgjør om innsigelsen fører fram. *I eksempelet kan byggherren sende svaret, og begge ser at totalentreprenøren svarte 15. mars med 10 dager. Opphever 57 A, 60 A og 65 A, og endrer 63 A, VS-U88 punkt 6 og VS-U97 punkt 6.*
- **C:** Løsningen hindrer innsigelsen bare i svaret på det kravet som svarer på forespørselen, når fristen bygger på ett varsel, og totalentreprenøren ikke har sagt at dagene var krevd før. Ellers gjelder B. *I eksempelet kan byggherren ikke sende svaret. Sender totalentreprenøren en ny versjon av kravet, kan de det. Opphever 60 A og 65 A, og endrer 57 A, 63 A, VS-U88 punkt 6 og VS-U97 punkt 6.*

**Hvorfor B:** Løsningen kan ikke vite om dagene var begrunnet, eller om de var krevd før. For de andre innsigelsene viser den hva partene har sagt, og lar dem avgjøre resten.

**Mot B:** Byggherren kan sende en innsigelse kontrakten sier at de ikke kan gjøre. Godtar totalentreprenøren den uten å se opplysningen, taper de 6 dager.

### 2. Skal totalentreprenøren si hvor mange av dagene som bygger på varselet byggherren spurte om?

Gjelder bare hvis svaret på 1 er B.

*Eksempel:* Kravet er på 11 dager, for stein og vinterarbeid. Byggherren spurte bare om stein, og mener at svaret kom for sent etter punkt 33.6.2 tredje ledd.

- **A (anbefalt):** Nei. Totalentreprenøren trenger ikke fordele dagene på varslene. Gjelder innsigelsen etter punkt 33.6.2 bare noen av varslene fristen bygger på, sier byggherren hvor mange dager de godkjenner for hvert varsel, både hvis innsigelsen fører fram, og hvis den ikke gjør det. *I eksempelet skriver byggherren 0 for stein og 5 for vinterarbeid, og ellers 6 og 5.*
- **B, som i dag:** Ja, når kravet svarer på en forespørsel. *I eksempelet skriver totalentreprenøren at 6 av dagene er for stein.*

**Hvorfor A:** Byggherren sier alt hva de godkjenner for hvert varsel når det er varselet etter punkt 33.4 som kom for sent. **Mot A:** Byggherren må anslå fordelingen selv når begrunnelsen ikke viser den. Er totalentreprenøren uenig, må de sende et nytt krav.

## Verifikasjon og grenser

- Kjørt: modellen uten vernet og forløpene i begge modellene, på `5df8593`. Lest: vedtakene på `4651d75`, formatet på `82bb932` og kjernen på grenen. Sitatene er sammenlignet med teksten maskinelt.
- Modellen viser hvilke brev som tas imot, og hva TE får. Den viser ikke hva kontrakten betyr.

- Jeg har ikke lest [vurderingen fra Codex](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8075342371), så de to kan sammenlignes.
- Ingen andre har kontrollert spørsmålene mot vedtakene eller lest endringene i modellen.
- At TE ser og forstår opplysningen før de godtar, er en antakelse. Den bør prøves på lesere når visningen er skissert.
- Formatet og prøven av kjernen er ikke endret. Dagens kjerne er bare lest.

Kjør på nytt: `modell/kontroller.sh`, og så `forloepene/kjoer.sh`.
