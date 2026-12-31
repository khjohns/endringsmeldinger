# Kjernen etter vedtakene om varslene

> **31.12.2026 · [Tidligere svar om et varsel](formatet.md#tidligere-svar-om-et-varsel).** [VS-U178](../../plans/vedtak.md#vs-u178) opphever VS-U171 og VS-U176. [VS-U179](../../plans/vedtak.md#vs-u179) avklarer punkt 34.4. Les den daterte kartleggingen og prøveresultatene med [avgrensningen for prototypen](proeven/README.md) og [merknaden til Lean-bevisene](../vernet-2026-12-25/modell/README.md).

Kartleggingen og utkastet til målbilde for [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498) del C og D, 25.12.2026. En vurdering, ikke et vedtak. Vedtakene (VS-U146, OV-U150 og de som følger med) går foran. Kartleggingen og prøvingene er skrevet før [svarene 76 D og 77 D](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088068658) og [78 C](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089001897), og sier derfor fortsatt at en forespørsel og en del av dagene hører til ett varsel, og at et beløp kan deles. Målbildet, formatet, byggestegene og skissene er rettet. Appen er ikke i produksjon og har ingen reelle data.

**Oppdragsgiver svarte 26.12** ([8090686451](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8090686451)): Bygg rett på `main`, med én liten, hel sak først. Force majeure (punkt 33.3) venter.

| Fila | Innholdet |
| --- | --- |
| [kartleggingen.md](kartleggingen.md) | Hva som faller, endres, mangler og står, samlet etter tema, feilene i dagens kjerne som ikke kommer av vedtakene, og spørsmålene om reglene |
| **[kortversjon.md](kortversjon.md)** | **Målbildet for oppdragsgiver, på to sider** |
| **[ordene.md](ordene.md)** | **Ordene partene ser, til spørsmål 3 i kortversjonen, og navnene som bare lagres** |
| [maalbildet.md](maalbildet.md) | Grunnlaget: roten, prøvene, ti forløp og hvordan delene henger sammen |
| [byggemaaten.md](byggemaaten.md) | Hvordan dagens kode endres på `main`, hvor stort arbeidet er, hva som er fasit, og hver modul |
| [byggestegene.md](byggestegene.md) og [stegene-radene.md](stegene-radene.md) | Stegene som utkast til issues, issuene som finnes, og radene hvert steg dekker |
| [skjemaene-som-maa-skisseres.md](skjemaene-som-maa-skisseres.md) | Det skissene må svare på |
| [spoersmaal-til-oppdragsgiver.md](spoersmaal-til-oppdragsgiver.md) | Spørsmålet om force majeure, som er besvart, og det som ikke stilles |
| [formatet.md](formatet.md) | Hvert felt og hver hendelse før den første ekte saken, og de lagrede sakene |
| [1](kartlegging-1-forholdet.md), [2](kartlegging-2-vederlaget.md), [3](kartlegging-3-fristen.md), [4](kartlegging-4-dokumentene.md), [5](kartlegging-5-brevene.md) og [6](kartlegging-6-serveren-og-visningen.md) | Radene for forholdet, vederlaget, fristen, dokumentene, brevene, og serveren og visningen |
| [kontroll-av-kartleggingen.md](kontroll-av-kartleggingen.md) | Kontrollen av skjøtene og av radene med «Står». Rettingene er ført inn i radene |
| [proeving-av-gemini-formatet.md](proeving-av-gemini-formatet.md) | Funnene fra Gemini om formatet, prøvd ett for ett |
| [proeving-av-codex-g3.md](proeving-av-codex-g3.md) | De 32 funnene fra Codex om radene med «Står», prøvd mot koden |
| **[proeving-av-codex-formatet.md](proeving-av-codex-formatet.md)** | Funnene fra Codex om formatet og byggemåten, og de ti funnene om versjon 2, med utfallene |
| [proeven/](proeven/) | Prøvekoden for utfallsdelen, formatet som typer med forløpene som data, og leddene i svaret (`ledd.ts`). `typer.ts`, `kansendes.ts` og `utfall.ts` har formen fra modellen, og `utfyllingen.ts` skriver svarene derfra om til formatet |

## Kjøre prøvene

```bash
cd docs/vedlegg/maalbilde-kjernen-2026-12/proeven
node forloepene.ts      # forløpene i målbildet, og dem som er lagt til etter 71 B, 72 B, 76 D, 78 C, 80 A, 82 B og 83 A
node mot-kjernen.ts     # de lagrede KOE-sakene, dagens kjerne mot utfallsdelen
node mot-modellen.ts <fil.jsonl eller fil.jsonl.gz>
node formatkontroll.ts  # forløpene, tabellene og tallene i svaret, mot vedtakene i #3519, og én feil for hver regel
npx tsc -p .            # typene, formene som skal være umulige, og det som kan legges til senere
```

Forløpene fra modellen står i [`modell/resultater/`](../vernet-2026-12-25/modell/resultater/): `forloepene.jsonl.gz` og `funnene.jsonl`.
