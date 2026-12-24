# Prøvene av utkastet

Forsøkskode (#3462). Ikke en del av løsningen. `fasit.ts`, `rader.jsonl` og radene i `radene.ts` er hentet fra grenen `claude/varselmodell-proeve-3462`.

| Fil | Hva |
| --- | --- |
| `utkastet.ts` | Reglene skrevet fra teksten i [vedtaket](../vedtaket.md), utkast 7 |
| `radene.ts` | 121 forløp uten 34.4, sammenlignet med dagens fasit |
| `aapne-punkter.ts` | De fem punktene som ikke var prøvd, enigheten, og ukeoppgavene over regningsarbeid |

```bash
node radene.ts
node aapne-punkter.ts
node rekkefoelgen.ts 5
node rekkefoelgen.ts 4 utvidet
node rekkefoelgen.ts 4 frist
node svaret-i-skjemaet.ts
```

«Tatt ut» og «gitt opp» i `radene.ts` er to lesninger av de lagrede radene, som ikke skiller mellom de to.
