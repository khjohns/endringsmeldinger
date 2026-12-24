# Overlevering etter del 1

**Hovedlinjen er prøvd etterpå.** Se [resultatet](hovedlinjen-resultat.md). Del 2 og 3 venter på at oppdragsgiver velger modell. Resten er skrevet før den prøven.

Økta stoppet 24.12 fordi konteksten var på over 500 000 tokens, ikke fordi modellen ikke holdt. Neste økt arbeider på samme gren.

## Bestillingen er endret

**Hovedkandidaten er nå [én hovedlinje av aktive valg](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8048103720),** foreslått av oppdragsgiver. Neste økt tar del 1 i den bestillingen, og punkt 1–3 i [tillegget](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8047551806) gjelder hovedlinjen. Ikke reparer modell 2 videre. Ingenting om hovedlinjen er prøvd her.

Svar fra oppdragsgiver 24.12, videresendt av orkestratoren:

- **Modell 2:** «det ser lovende ut avventer til moteksempel er kjørt». Ikke valgt.
- **To brev samme dag:** «ja til alt». Klokkeslettet avgjør når begge er sendt fra løsningen. Er minst ett lagt til, vises «ikke avklart». Hovedlinjen kan endre dette.
- **Hvem spørres:** «ja, enig, den som skrev brevet avgjør om standpunktet står». Motparten får vite om brevet og kan svare, men ikke sette standpunktet til side med et «nei». Prøv også at motparten sender først.

Fra modell 2 kan hovedlinjen trolig bruke `maal.ts` (forløpene og rekkefølgene), funnet om at et svar fra løsningen ikke kan være taust om et varsel der innsigelsen står, og forløpene i `forventninger.md` med **ny** fasit. Resten under gjelder modell 2.

## Start slik

1. Les [`README.md`](README.md) og [`modellen.md`](modellen.md). Utskriftene leses bare ved behov.
2. Prøven: Lag et arbeidstre på `a7ec08a`, legg på `proeven/modell-2-forenklet.diff`, og legg testene i `kjerne/tester/` uten `.txt`. Kjør med `KJERNEMODUS=d`. Uten den er det dagens kjerne. `UTM` er fila resultatet skrives til.

## Det del 1 har funnet, som del 2 og 3 trenger

**Lagres, eller regnes ut (B-17).** Lest i koden og sett i prøven: Disse feltene i et brev lagt til er utledet av rekkefølgen da det ble lagt til, og blir feil når et eldre brev kommer etterpå. De må regnes ut, ikke leses som fasit:

- `erstatter` på krav og svar
- `paaberopelse` på svaret, og hvilket varsel rettidigheten gjelder (`standpunkt.gjelder`)
- vurderingen og utregningen i svaret (`beslutningsgrunnlag`, `utregning`)

`gjelder`, dagen avsenderen oppga, og når det ble lagt til, må være lagret. Klienten skal ikke oppgi hva et brev lagt til erstatter. Ikke undersøkt: om feltene skal bort fra formatet, eller bare ikke leses.

**Brev fra løsningen.** Et svar fra løsningen kan ikke være taust om et varsel der innsigelsen står (VS-U80). Det trenger derfor ikke regnes på nytt når et eldre brev legges til. Kjørt for 33.4, ikke for de andre varslene.

**Lesereglene** (MM-U2) må deles i to: At det brevet viser til, finnes og har riktig art, kontrolleres på det lagrede. Hva det erstatter, og hvilket varsel det gjelder, kontrolleres ikke. Ellers stopper en gyldig sak.

**Rettinger og korrigeringer** gjelder uansett hvor i rekkefølgen de står. Prøven leser dem ikke slik når et brev prøves.

**Samme dag.** Å lese saken i begge rekkefølgene trenger ingen egne regler for hvert tilfelle. Klokkeslettet for brev fra løsningen er lagret. Et nytt svar fra løsningen avklarer det.

**Vedtak som ser ut til å måtte endres,** funnet gjennom røde tester, ikke gjennomgått i registeret: OV-U123 punkt 14–17 (OV-U98, OV-U102, OV-U103 og OV-U104), OV-U118, OV-U143, OV-U144 punkt 4, OV-U146 punkt 1, KA-U56 og KA-U76 for et krav lagt til, GR-U8 for en godtakelse lagt til, VS-U137 punkt 5 og 6 (mot vilkår 3), MM-U63, EO-U66 og VS-U85.

## Spørsmål til oppdragsgiver, ikke stilt

1. **C3b:** Byggherren avslår forholdet, subsidiært 300 000 kr. Totalentreprenøren godtar avslaget 7.10, og så 300 000 kr 8.10. Byggherren sier ja til forholdet 9.10. Kan beløpet godtas når byggherren oppga det *før* avslaget ble godtatt? Prøven sier ja. Svaret 24.12 gjaldt et beløp oppgitt etterpå. **Anbefaling:** ja, det er samme handling, og ellers må byggherren gjenta tallet.
2. **C4:** Byggherren svarte bare på post B i en e-post. Skjemaet krever svar på alle postene i kravet, så e-posten kan ikke legges til som svar. Skal et svar lagt til kunne gjelde bare noen av postene? Det er uavhengig av modellen. **Anbefaling:** ja, med «ikke besvart» for resten, men i et eget issue.

## Ikke begynt for modell 2

- Tegningen og tabellen i del 2, og hvem som leser reglene om fristen i dag.
- Vilkår 4, beskjeden til motparten med før og etter.
- Hele del 3, og anbefalingen for #3482, #3456 og de andre issuene.

**Kontrollene som ikke stopper** (punkt 2 i tillegget), for modell 2: Lesereglene i den sorterte lesingen telles bare. Det lagrede kontrolleres i rekkefølgen brevene ble lagt til, unntatt hva et brev erstatter, og hvilket varsel det gjelder. I det tredje brevsettet holdt 12 slike kontroller ikke, alle om hvilket varsel svaret gjelder. De telles per lesing, ikke per forløp.
