import Json
open HeleBrev Korte Eksempler

/-! Tre sett til, med flere svar fra byggherren enn i `Korte.lean`. Her er menyen for hver hendelse forskjellig, så hvert svar prøves
etter hvert svar på forholdet, og med en godtakelse etterpå. `brevsett.sh` legger fila ved siden av modellen og skriver forløpene. -/

namespace Brevsett

/-- Alle kombinasjonene i en `do`-blokk. -/
local instance : Monad List where
  pure a := [a]
  bind l f := l.flatMap f

def medInnsigelse (nei : Bool) (p : Punkt) (n : Oppgjoer) (t : Tilfeller Oppgjoer) : Tilfeller Oppgjoer :=
  if nei then .hvis (.forSent p) n t else t

/-- Svarene på et krav med ett tilbud, et regningsarbeid, justerte enhetspriser og en særskilt post. -/
def omVederlaget : List Svar := do
  let sent ← [false, true]
  let foran := medInnsigelse sent .p34_1_2 (.sum 0)
  let tilbudet ← [Oppgjoer.sum 300, .sum 200, .sum 0, .form .enhetspriser]
  let regningen ← ([{ svar := foran (.alltid (.form .regning)) }, { svar := foran (.alltid (.form .regning)), merknad := some [] },
    { svar := foran (.alltid (.form .enhetspriser)) }, { svar := foran (.alltid (.sum 0)), berOmTilbud := true }] : List Ledd)
  let prisene ← [Tilfeller.alltid (Oppgjoer.form .justerteEnhetspriser),
    .hvis (.forSent .p34_3_3) (.begrenset .justerteEnhetspriser [.p34_3_3]) (.alltid (.form .justerteEnhetspriser)), .alltid (.form .enhetspriser)]
  let saerskilt ← [Tilfeller.alltid (Oppgjoer.sum 80), .alltid (.sum 50), .hvis (.forSent .p34_1_3) (.sum 20) (.alltid (.sum 80)),
    .hvis (.forSent .p34_1_3) (.sum 0) (.alltid (.sum 50))]
  return [{ svar := foran (.alltid tilbudet) }, regningen, { svar := foran prisene }, { svar := foran saerskilt }]

/-- Svarene på et krav med to frister. -/
def omFristen (spurt : Bool) : List Svar := do
  let v334 ← [false, true]
  let v3362 ← if spurt then [false, true] else [false]
  let hindret ← [true, false]
  let v3361 ← if spurt then [false] else [false, true]
  let (a, b) ← [(14, 5), (10, 5), (10, 0), (0, 0)]
  let ledd (n forstaa : Nat) : Tilfeller Oppgjoer :=
    let t := medInnsigelse v3361 .p33_6_1 (.sum (min n forstaa)) (.alltid (.sum n))
    let t := if hindret then t else .hvis .ikkeHindret (.sum 0) t
    medInnsigelse v334 .p33_4 (.sum 0) (medInnsigelse v3362 .p33_6_2 (.sum 0) t)
  return [ledd a 6, ledd b 2]

def forholdet (n t : Nat) : List H := [bh n t godkj, bh n t avslag]

def vederlag (besvart : Bool) : Sett where
  navn := if besvart then "svar-vederlag" else "svar-vederlag-foerst"
  start := [te 1 1 paab, te 2 2 none (some (.krever [⟨1, .sum 300, [], false⟩, ⟨2, .form .regning, [], false⟩,
    ⟨3, .form .justerteEnhetspriser, [], false⟩, ⟨4, .sum 80, [], true⟩] []))]
  meny n t :=
    let svarene := omVederlaget.map fun s => bh n t none (some s)
    if n = 3 then (if besvart then forholdet n t ++ (svarene.drop 250).take 1 else svarene)
    else if n = 4 && besvart then svarene else [te n t none godta]

/-- Samlet svar på forholdet og kravet, og et nytt svar på bare det ene. Ett tilbud. -/
def samlet : Sett where
  navn := "svar-samlet"
  start := [te 1 1 paal, te 2 2 none (krev [(1, 500)]) (krev [(1, 14)])]
  meny n t :=
    let s322 : Tilfeller Standpunkt := .hvis (.forSent .p32_2) .avslaatt (.alltid .godkjent)
    let s322a : Tilfeller Standpunkt := .hvis (.forSent .p32_2) .avslaatt (.alltid .avslaatt)
    let f334 (n : Nat) : Option Svar := some [.hvis (.forSent .p33_4) (.sum 0) (.alltid (.sum n))]
    [none, godkj, avslag, frafall, some s322, some s322a].flatMap (fun f =>
      [(none, none), (tall [500], tall [14]), (tall [400], none), (none, f334 10), (tall [0], tall [0]), (tall [400], f334 14)].filterMap fun (v, fr) =>
        if f.isNone && v.isNone && fr.isNone then none else some (bh n t f v fr)) ++
    [te n t none godta, te n t none none godta, te n t (some .godtarAvslaget), te n t (some .trekker), te n t none (some .trekker), te n t none (krev [(1, 450)]), te n t paal]

def frist (spurt : Bool) : Sett where
  navn := if spurt then "svar-frist-spurt" else "svar-frist"
  start := if spurt then [te 1 1 paab, te 2 2 none none none [.p33_4], bh 3 3 none none none [] true] else [te 1 1 paab]
  meny n t := match n with
    | 3 => [te n t none none (krev [(1, 14), (2, 5)] (if spurt then [⟨.p33_4, .brev 2, 2, 0⟩] else []))]
    | 4 => forholdet n t ++ (omFristen spurt).map fun s => bh n t none none (some s)
    | 5 => (te n t none none godta) :: (omFristen spurt).map fun s => bh n t none none (some s)
    | _ => [te n t none none godta]

end Brevsett

partial def skriv (S : Sett) (dybde i : Nat) (etter : Nat) (f : Forloep) (nr : IO.Ref Nat) : IO Unit := do
  if i < dybde then
    for (h, tatt, s) in f.neste S i do
      let n ← nr.modifyGet fun n => (n, n + 1)
      IO.println (jLinje S.navn n (some etter) h tatt s)
      if tatt then skriv S dybde (i + 1) n ⟨f.hendelser ++ [h], s⟩ nr

def main (args : List String) : IO UInt32 := do
  let [navn, k] := args | return 1
  let some S := [Brevsett.vederlag false, Brevsett.vederlag true, Brevsett.samlet, Brevsett.frist false, Brevsett.frist true].find? (·.navn = navn) | return 1
  let nr ← IO.mkRef 1
  let mut s : Sak := {}
  let mut sist : Option Nat := none
  for h in S.start do
    let (tatt, s') := proev fasit s h
    unless tatt do IO.eprintln s!"{navn}: starten avvises"
    let n ← nr.modifyGet fun n => (n, n + 1)
    IO.println (jLinje S.navn n sist h tatt s')
    s := s'; sist := some n
  skriv S k.toNat! 0 (sist.getD 0) ⟨S.start, s⟩ nr
  return 0
