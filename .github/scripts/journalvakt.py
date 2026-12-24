"""Vakten for de faste journalene (#1058): settet kan bare utvides.

Filene i docs/domenetabell/journalsett/ er saker slik kjernen har skrevet dem, og
testen i kjerne/tester/journalsett.test.ts leser dem med kjernen i PR-en. Endres en
rad i dem sammen med leseren, prøver testen ingenting. Vakten sammenlikner derfor
HEAD med BASE i git:

- hver <issuenummer>.jsonl i BASE finnes i HEAD med samme innhold, byte for byte;
- unntaket er en PR som legger en ny linje til i omstarter.json, med datoen, issuet
  og grunnen. Da er settet laget på nytt, og sakene i det gamle blir ikke lenger lest;
- etter første ekte sak (FOERSTE_EKTE_SAK) er det ikke noe unntak.

Lesningen (<issuenummer>.lesning.json) kan endres. Diffen viser sakene som leses
annerledes.

Lokalt: python3 .github/scripts/journalvakt.py <BASE>, der BASE er tuppen av basegrenen.
"""

import json
import subprocess
import sys

import migrasjonsvakt

MAPPE = "docs/domenetabell/journalsett"
OMSTARTER = f"{MAPPE}/omstarter.json"
FELT = {"dato", "issue", "grunn"}
# Den siste versjonen i database/migrasjoner/ før første ekte sak. None til den er satt (#1091).
FOERSTE_EKTE_SAK: str | None = None


def omstartene(ref: str) -> list[dict]:
    """Omstartene i `ref`, eller ingen når fila ikke finnes der."""
    svar = subprocess.run(["git", "show", f"{ref}:{OMSTARTER}"], capture_output=True, text=True, check=False)
    return json.loads(svar.stdout) if svar.returncode == 0 else []


def kontroller(base: str) -> list[str]:
    foer = {navn: blob for navn, blob in migrasjonsvakt.filer(base, MAPPE).items() if navn.endswith(".jsonl")}
    naa = migrasjonsvakt.filer("HEAD", MAPPE)
    gamle, nye = omstartene(base), omstartene("HEAD")
    feil = []
    if nye[: len(gamle)] != gamle:
        feil.append(f"{OMSTARTER}: en linje i BASE er endret eller fjernet. Legg den nye til sist.")
    for linje in nye[len(gamle):]:
        if set(linje) != FELT or not all(str(v).strip() for v in linje.values()):
            feil.append(f"{OMSTARTER}: hver linje skal ha dato, issue og grunn, og ikke noe annet.")
    endret = [navn for navn, blob in foer.items() if naa.get(navn) != blob]
    if not endret:
        return feil
    if FOERSTE_EKTE_SAK:
        feil += [f"{MAPPE}/{navn} er endret eller fjernet etter første ekte sak." for navn in endret]
    elif len(nye) <= len(gamle):
        feil += [
            f"{MAPPE}/{navn} er endret eller fjernet. Leser ikke kjernen sakene, rettes kjernen. "
            f"Skal settet lages på nytt, føres det i {OMSTARTER} med grunnen."
            for navn in endret
        ]
    return feil


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Bruk: python3 .github/scripts/journalvakt.py <BASE>", file=sys.stderr)
        sys.exit(2)
    funn = kontroller(sys.argv[1])
    for tekst in funn:
        print(f"::error::{tekst}")
    if not funn:
        print("De faste journalene fra BASE står uendret, eller omstarten er ført.")
    sys.exit(1 if funn else 0)
