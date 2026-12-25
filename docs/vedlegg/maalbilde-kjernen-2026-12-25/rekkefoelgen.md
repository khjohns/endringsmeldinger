# Byggerekkefølgen

Hver PR kan merges for seg. PR 1 og 2 trenger ikke noe vedtak, for de endrer ingen regel. Fra PR 3 må vedtakene være ført og målbildet godkjent (#3498, port 1 og 2).

| PR | Innhold | Grønt etterpå | Risiko |
| --- | --- | --- | --- |
| **1. Fasiten og den nye delen** | `kjerne/utfall/` med utfallet, merkene og kontrollen før sending, og fasiten som tester. Ikke koblet til noe | Alle dagens tester, og fasiten | Lav |
| **2. Modellen i CI** | Alle korte forløp kjøres i modellen og den nye delen. Dagens saker leses gjennom en oversettelse, og forskjellene står i en lukket liste med punktet | Det samme, og sammenligningen. Lista er 579 tester i prøven | Lav, men verdien avhenger av at modellen er ferdig |
| **3. Formatet, gruppe 1–4** | De to typene, tingen, varslene, kravet og det byggherren sier om varselet. Leseren, kommandoene og de faste journalene på nytt | Alt, med dagens utfall lest av det nye formatet | Middels |
| **4. Formatet, gruppe 5–7** | Svaret med beløpene, godtakelsen og det brevet tar opp | Som PR 3 | Høy. Størst endring i kommandoene |
| **5. Byttet** | Kommandoene, visningen og serveren leser det nye utfallet. Det gamle beholdes i sammenligningen. Kan deles etter punktene i [resultatene](resultatene.md): punkt 3, så 12, så V8 og V1, så 13 og 14 | Alt. Testene på lista er rettet, hver med punktet | **Høyest** |
| **6. Slettingen** | De gamle funksjonene, inntil 1 245 linjer, og oversettelsen | Alt | Lav |
| **7. Brevteksten** | Datoen og dokumentet brevet viser til, to beløp for hver post, og at ingenting «ikke er varslet» når et dokument sier noe annet (#3486) | Brevtestene | Middels |
| **8. Serveren** | Kontrollen av kopien mot dokumentet, summen, sakslisten og rapporten med merket, og fullmakten ved frafall (37 A) | Servertestene mot SQL Server | Middels |
| **9. Skjemaene** | Merket ved utfallet, spørsmålet til parten, svar for hver kravpost, og et kort brev for frafall og bytte av varsel | Prøvd i nettleseren og vist oppdragsgiver | Middels. Omfanget er ikke målt |

**PR 5 må ikke nå brukere før 7–9.** Uten dem vises utfallet riktig, men brevet og skjemaet følger de gamle ordene. Før B-17 er det greit på `main`.

**15 av funksjonene som slettes, brukes direkte av `src/` eller `server/`** i dag, blant annet `varseletFoerBrevet` og `kravversjonenPaaDagen`. De må få nye kallere i PR 5.

**Hva må gjelde hele veien**

- Serveren kjører den samme kjernen, så utfallet er likt i skjemaet og ved sending.
- Kopien i brevet lages av serveren fra dokumentet. Klienten oppgir bare hvilket dokument og hvilken ting. Ellers kunne en part skrevet den andres standpunkt.
- `REGELVERSJON` og `PROJEKSJONSVERSJON` økes i PR 5 og ved hver endring etterpå.

## Dafny: vent

Vilkåret i #3498 er at den delen som avgjør utfallet, skrives på nytt. Det anbefales, så forsøket kan gjøres. **Jeg anbefaler likevel å vente,** av tre grunner:

1. **Feilene i prøven lå et annet sted.** De lå i kontrollen før sending, i oversettelsen fra det lagrede formatet og i hvordan teksten var lest. Et bevis av utfallsfunksjonen hadde ikke funnet dem i formatet eller i lesningen.
2. **Den regelen forsøket skulle prøve, følger alt av typen** i alternativ 4: Bare brev kan endre utfallet.
3. **Det andre vilkåret er ikke prøvd:** om sammenligningen med modellen finner feil som bare viser seg i lange forløp. Det vet vi etter PR 2. Uenighetene jeg har lest mellom de to prøvene, viste seg med fire til åtte brev og dokumenter, så de korte forløpene i CI må være minst så lange, eller suppleres med tilfeldige.

Spørsmålet tas opp igjen når PR 2 er kjørt.
