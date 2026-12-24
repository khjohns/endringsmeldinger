# Før en regel i kjernen endres

Del av [miljø-skillen](SKILL.md): hvordan de samme journalene leses med gammel og ny utgave av
kjernen (MM-U60 punkt 2 og 12, #3434).

Regelsettet i `kjerne/regler/regelsett.ts` har bare tre regler. De andre importeres direkte, så den
gamle utgaven av dem finnes bare i Git. Settet i `docs/domenetabell/journalsett/` leses derfor med
begge utgavene:

```bash
# 1. Den gamle utgaven, i en egen kopi
git fetch origin main && git worktree add /tmp/gammel-kjerne origin/main
ln -s "$PWD/node_modules" /tmp/gammel-kjerne/node_modules

# 2. Begge utgavene leser de samme journalene
cp docs/domenetabell/journalsett/*.jsonl /tmp/gammel-kjerne/docs/domenetabell/journalsett/
(cd /tmp/gammel-kjerne && node kjerne/tester/journalsett.ts --les-paa-nytt)
node kjerne/tester/journalsett.ts --les-paa-nytt

# 3. Sakene som leses annerledes
for f in docs/domenetabell/journalsett/*.lesning.json; do diff -U3 "/tmp/gammel-kjerne/$f" "$f"; done

# 4. Rydd
git worktree remove --force /tmp/gammel-kjerne
```

- **`ikke_forstaatt` i diffen:** Rett leseren, ikke journalen. En kontroll i `kjerne/utledning/`
  leser det som er frosset i svaret, ikke dagens regel.
- **Andre virkninger for et svar:** Virkningen av et sendt brev skal ikke endre seg. Rett leseren.
- **Et annet utfall i sporet:** Regelen for hvordan standpunktene settes sammen, følger dagens
  regler (MM-U60 punkt 10). Skriv i PR-en hvilke saker det gjelder, og hvorfor.

`kjerne/tester/journalsett.test.ts` leser også settet med hver av de tre reglene i regelsettet
endret, og krever at alle sakene blir forstått.

Settet er sakene i bevis-sakene og brukerforløpene. Sakene i basen leses ikke her. Det står i #360.
