import Korte
open HeleBrev Korte

/-- `lean --run Kjoer.lean oversikt <sett> <antall>`, eller `forloep <sett> <antall>` for ett forløp per linje, også dem som avvises. -/
def main (args : List String) : IO UInt32 := do
  match args with
  | ["oversikt", navn, k] =>
    let some S := settene.find? (·.navn = navn) | return 1
    let mut gyldige := 0
    let mut avvist := 0
    let mut galt : List String := []
    for i in List.range (k.toNat! + 1) do
      for f in alle S i do
        gyldige := gyldige + 1
        galt := feil f ++ galt
        if i < k.toNat! then avvist := avvist + ((f.neste S i).filter fun x => !x.2.1).length
    IO.println s!"| {navn} | {k} | {gyldige} | {avvist} | {galt.length} |"
    for g in galt.eraseDups do IO.eprintln s!"{navn}: {g}"
    return if galt.isEmpty then 0 else 1
  | ["forloep", navn, k] =>
    let some S := settene.find? (·.navn = navn) | return 1
    for i in List.range (k.toNat! + 1) do
      for f in alle S i do
        IO.println (json f)
        if i < k.toNat! then for l in jAvvist S i f do IO.println l
    return 0
  | _ => IO.eprintln "Bruk: oversikt <sett> <antall>, eller forloep <sett> <antall>"; return 1
