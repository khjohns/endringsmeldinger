# Sammenligningsgrunnlaget

Brevene, beløpene, dagene og tallene i rapporten for de 194 faste forløpene og rapportprosjektet, slik kjernen på `ed6dbfe55015339a118cc9e55f0bbdf920ecf14c` lager dem ([#3498](https://github.com/khjohns/endringsmeldinger/issues/3498), steg 0). Når kjernen bygges om, har hver forskjell et vedtak. Grunnlaget viser hva løsningen gjorde da, ikke hva som er riktig.

| Fila | Innholdet |
| --- | --- |
| `grunnlag.json` | Hvert brev med tittelen, ordene rundt og hele teksten, og raden for hver sak i rapporten. Endres ikke |
| `forskjeller.json` | Forskjellene som er ført, med vedtaket. Skrives av skriptet |
| `utenfor-formatet.json` | Forløpene som ikke kan uttrykkes i det nye formatet, med hva de prøvde og kildene |

```bash
node kjerne/tester/sammenligning.ts                          # vis forskjellene
node kjerne/tester/sammenligning.ts F-MM-A BF-01             # bare disse forløpene
node kjerne/tester/sammenligning.ts --foer VS-U146 F-MM-A    # før forskjellene i F-MM-A med vedtaket
node kjerne/tester/sammenligning.ts --venter "steg 3" BF-01  # kjernen avviser noe BF-01 trenger, til steg 3
```

- **`kjerne/tester/sammenligning.test.ts` er rød når en forskjell ikke er ført.** Den gjelder derfor bare PR-er som endrer det kjernen skriver eller regner ut, eller forløpene.
- **En føring gjelder det nye innholdet.** Endres det samme stedet igjen, må det føres på nytt, og begge vedtakene står.
- **`--foer` uten forløp fører alle forskjellene som ikke er ført.** Les dem først. Den fjerner også føringer som er blitt like grunnlaget.
- **Stegene utføres uten forventningene i forløpet.** Et steg kjernen avviser, hoppes over, så brevet mangler og resten av forløpet likevel sammenlignes.
- **Stegene i et forløp i grunnlaget endres ikke.** Grunnlaget hører til dem, og ellers ville forskjellen komme av oppsettet og ikke av kjernen. Forventningene kan endres, for sammenligningen leser dem ikke. Trenger regelen et annet oppsett, får det en ny ID, og det gamle forløpet står med forventningen etter vedtaket. `F-3222-4` og `F-3222-5` er slike.
- **Et forløp kan bare vente når et brev mangler.** Alt i forløpet er da unntatt, så ingen venter når ombyggingen er ferdig. Blir alle brevene skrevet igjen, føres forskjellene med `--foer`.
- **Minst ett av vedtakene må gjelde** etter vedtaksregisteret.
- **En annen feil enn en avvisning kan ikke føres,** for eksempel at kjernen stopper med en `TypeError`.
- **Rapporten er regnet etter det siste brevet i forløpet,** med 31.12.2027 som dato. Tallene underveis står bare i brevene.
- **`utenfor-formatet.json` er grov.** Et forløp står der når et dokument lagt til i saken har et krav, et svar eller et varsel. `kilder` er alle kildene i forløpet, ikke bare den regelen som faller. Andre grunner er ikke vurdert.

Grunnlaget kan lages på nytt av den samme versjonen med `--lag-grunnlaget`. Skriptet stopper når kjernen eller forløpene er endret.
