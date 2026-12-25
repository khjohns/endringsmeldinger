import Korte
open Standpunkt Korte

/-- `lean --run Kjoer.lean oversikt <sett>`, eller `lean --run Kjoer.lean forloep <sett> <antall>` for ett forløp per linje. -/
def main (args : List String) : IO UInt32 := do
  match args with
  | ["oversikt", navn] =>
    let some S := settene.find? (·.navn = navn) | return 1
    let fs := (List.range 4).flatMap (alle fasit S)
    let (n, m) := avviste fasit S 3
    let galt := fs.flatMap (feil S)
    IO.println s!"## {S.navn}\n\n{fs.length} gyldige forløp med inntil tre hendelser etter starten. Av {n} forsøk på den tredje er {m} brev avvist.\n"
    IO.println s!"Brudd på kontrollene i `Korte.lean`: {galt.length}\n"
    return if galt.isEmpty then 0 else 1
  | ["forloep", navn, k] =>
    let some S := settene.find? (·.navn = navn) | return 1
    for f in alle fasit S k.toNat! do IO.println (json S f)
    return 0
  | _ => IO.eprintln "Bruk: oversikt <sett>, eller forloep <sett> <antall>"; return 1
