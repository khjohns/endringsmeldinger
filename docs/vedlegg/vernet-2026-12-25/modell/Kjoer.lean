import Tilfeldig
import Funnene
open HeleBrev Korte

/-- Skriver settet som et tre, én linje for hver hendelse. Et brev som avvises, har ingen etter seg. -/
partial def skriv (S : Sett) (dybde i : Nat) (etter : Nat) (f : Forloep) (nr : IO.Ref Nat) : IO Unit := do
  if i < dybde then
    for (h, tatt, s) in f.neste S i do
      let n ← nr.modifyGet fun n => (n, n + 1)
      IO.println (jLinje S.navn n (some etter) f.sak h tatt s)
      if tatt then skriv S dybde (i + 1) n ⟨f.hendelser ++ [h], s, S.arv⟩ nr

/-- Bruken står i README.md. -/
def main (args : List String) : IO UInt32 := do
  match args with
  | ["oversikt", navn, k] =>
    let some S := settene.find? (·.navn = navn) | return 1
    let mut gyldige := 0
    let mut avvist := 0
    let mut galt : List String := []
    let mut naa := alle S 0
    for i in List.range (k.toNat! + 1) do
      gyldige := gyldige + naa.length
      let mut nye := #[]
      for f in naa do
        galt := feil f ++ galt
        if i < k.toNat! then
          for (h, tatt, s) in f.neste S i do
            if tatt then nye := nye.push ⟨f.hendelser ++ [h], s, S.arv⟩ else avvist := avvist + 1
      naa := nye.toList
    IO.println s!"| {navn} | {k} | {gyldige} | {avvist} | {galt.length} |"
    for g in galt.eraseDups do IO.eprintln s!"{navn}: {g}"
    return if galt.isEmpty then 0 else 1
  | ["korte", navn, k] =>
    let some S := settene.find? (·.navn = navn) | return 1
    let nr ← IO.mkRef 1
    let mut s : Sak := nySak S.arv
    let mut sist : Option Nat := none
    for h in S.start do
      let (tatt, s') := proev fasit s h
      let n ← nr.modifyGet fun n => (n, n + 1)
      IO.println (jLinje S.navn n sist s h tatt s' (if sist.isNone then S.arv else {}))
      s := s'; sist := some n
    skriv S k.toNat! 0 (sist.getD 0) ⟨S.start, s, S.arv⟩ nr
    return 0
  | ["funnene"] =>
    let mut nr := 1
    for (navn, saker) in Funnene.forloepene do
      let mut s : Sak := {}
      let mut foerste := true
      for hendelser in saker do
        let arv := if foerste then {} else s.kjerne.arv
        s := nySak arv; foerste := false
        let mut sist : Option Nat := none
        for h in hendelser do
          let (tatt, s') := proev fasit s h
          IO.println (jLinje navn nr sist s h tatt s' (if sist.isNone then arv else {}))
          if tatt then sist := some nr; s := s'
          nr := nr + 1
    return 0
  | ["tilfeldige", antall, lengde, froe, hva] =>
    let mut tatt := 0
    let mut avvist := 0
    let mut galt : List String := []
    let mut nr := 1
    for j in List.range antall.toNat! do
      let navn := s!"tilfeldig-{froe.toNat! + j}"
      let mut sist : Option Nat := none
      let mut hs : List Eksempler.H := []
      let hendelser : List (Option Arv × Eksempler.H × Bool × Sak) := (Tilfeldig.forloep lengde.toNat!).run' (mkStdGen (froe.toNat! + j))
      let mut arv : Arv := {}
      let mut foer : Sak := {}
      for (ny, h, ok, s) in hendelser do
        if let some a := ny then arv := a; sist := none; hs := []; foer := nySak a
        if hva = "json" then IO.println (jLinje navn nr sist foer h ok s (if sist.isNone then arv else {}))
        if ok then
          tatt := tatt + 1; sist := some nr; hs := hs ++ [h]
          if hva ≠ "json" then
            let nye := feil ⟨hs, s, arv⟩
            for g in nye do IO.eprintln s!"{navn}, linje {nr}: {g}"
            galt := nye ++ galt
        else avvist := avvist + 1
        nr := nr + 1; foer := s
    if hva ≠ "json" then IO.println s!"| {antall} forløp med {lengde} hendelser, fra frø {froe} | {tatt} | {avvist} | {galt.length} |"
    return if galt.isEmpty then 0 else 1
  | _ => IO.eprintln "Bruk: oversikt <sett> <antall>, korte <sett> <antall>, funnene, eller tilfeldige <antall> <lengde> <frø> <json|oversikt>"; return 1
