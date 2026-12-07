# Skjermbildene i PR-en

Del av [skillen `mockup-nettleser`](SKILL.md).

## Skjermbildene i PR-en

Skjermbildene ligger på grenen `skjermbilder`, som ikke har felles historikk med `main`
og aldri merges, med én mappe per PR (`pr-<nummer>/`) (#1222).
PR-en lenker dem derfra. En skyøkt kan ikke laste opp bilder til GitHub gjennom API-et.

```bash
.claude/skills/mockup-nettleser/skjermbilder.sh <pr> /tmp/saksrute-skjermbilder/*.png
```

- **Første gang** finnes ikke grenen, og skriptet lager den uten forelder (orphan).
- **Ellers** henter skriptet bare commiten og trærne på grenen i en midlertidig bar
  klon (`--depth=1 --filter=blob:none`), ikke bildene til andre PR-er, og legger en ny
  commit oppå med mappen byttet ut. Arbeidstreet og grenen du står på røres ikke. Et
  push som avvises fordi en annen økt kom først, prøves på nytt.
- **Lenken** skriver skriptet, i formen
  `![navn](https://raw.githubusercontent.com/khjohns/endringsmeldinger/<commit>/pr-<nummer>/<fil>)`.
  Den er festet til commiten, ikke til grenen, så den virker også etter ryddingen.
  Lim lenkene inn i PR-beskrivelsen. Opprett PR-en først, så nummeret finnes.
- **Ryddingen** gjør orkestratoren når PR-en er merget eller lukket:
  `skjermbilder.sh --slett <pr>`. Bildene blir liggende i historikken til grenen, så
  lenkene i PR-en virker fortsatt, men toppen av grenen holdes liten.
