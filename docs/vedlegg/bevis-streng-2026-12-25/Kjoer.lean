import Korte

/-! # Alle korte forløp

`lean --run Kjoer.lean <sett> <antall>` skriver ett forløp per linje som JSON: alle rekkefølger av `antall` hendelser fra
settet, etter det første kravet. `lean --run Kjoer.lean oversikt` skriver tellingene. Formatet står i README.md. -/

open Streng.Kjoer in
def main (args : List String) : IO UInt32 := do
  match args with
  | ["oversikt"] =>
    IO.println "| Sett, tre hendelser etter kravet | Forløp | Med merke | Ulike sett av brev og dokumenter | Sett med ulikt utfall etter registreringen |"
    IO.println "| --- | --- | --- | --- | --- |"
    for s in sett do IO.println (telling s 3)
    return 0
  | [navn, n] =>
    match sett.find? (·.navn == navn), n.toNat? with
    | some s, some n => for vs in (alle s n).filter lovlig do IO.println (linje s vs)
                        return 0
    | _, _ => IO.eprintln "Ukjent sett eller antall."; return 1
  | _ => IO.eprintln "Bruk: Kjoer.lean oversikt | <sett> <antall>"; return 1
