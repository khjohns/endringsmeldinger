import Korte
open HeleBrev Korte Eksempler

/-! Alle korte forløp for den delen forsøket med Dafny dekker, regnet ut i Lean-modellen. Skriver ett forløp per linje som JSON.
Bruk: `lean --run Forloep.lean <uten-endring | endring> <antall hendelser>` for alle korte forløp, og
`lean --run Forloep.lean lange <antall forløp>` for tilfeldige forløp med tolv hendelser og inntil tre kravposter. -/

def H.foerst (d : Dato) : H → H
  | .brev b => .brev { b with foerstGitt := [(.dokument 1, d)] }
  | h => h

def regning : Tilfeller Oppgjoer := .alltid (.form .regning)
def to (a : Nat) : Option Handling := some (.krever [⟨1, .sum a, []⟩, ⟨2, .form .regning, []⟩] [])
def hvis (p : Punkt) (ja nei : Nat) : Tilfeller Oppgjoer := .hvis (.forSent p) (.alltid (.sum ja)) (.alltid (.sum nei))

def sett (navn : String) (g : Grunn) : Sett where
  navn := navn
  start := [te 1 1 (paab 1 g)]
  meny n t := [
    te n t none (krev [(1, 500)]), te n t none (krev [(1, 400)] [] [2]), te n t none (to 300), te n t none (krev [(1, 500), (1, 400)]),
    te n t none (krev []), te n t none (krev [(1, 500)] [] [1]), H.foerst (t + 1) (te n t none (krev [(1, 500)])),
    te n t none (some .trekker), te n t none godta,
    bh n t none (tall [500]), bh n t none (tall [400]), H.foerst t (bh n t none (tall [300])), bh n t none (forSentEller 400),
    bh n t none (some [hvis .p34_1_2 10 400]),
    bh n t none (some [hvis .p34_4 100 300]), bh n t none (some [hvis .p34_4 300 100]),
    bh n t none (some [.hvis (.forSent .p34_1_2) (.alltid (.sum 0)) (hvis .p34_1_3 100 300)]),
    bh n t none (some [.alltid (.sum 300), regning]), bh n t none (some [hvis .p34_3_3 200 300, .hvis (.forSent .p34_4) (.alltid (.sum 50)) regning]),
    somDokument (te n t none (krev [(1, 400)])), somDokument (bh n t none (tall [500]))]

def jBrev' (b : Brev) : String := jObj (jBrev b ++ [("foerstGitt", jListe (b.foerstGitt.map (toString ·.2)))])
def jH : H → String
  | .brev b => jObj [("brev", jBrev' b)]
  | .dokument b => jObj [("dokument", jBrev' b)]
  | .ordre _ => "null"

def linje (hs : List H) (ok : Bool) (s : Sak) : String :=
  jObj [("forloep", jListe (hs.map jH)), ("tatt", toString ok), ("utfall", jUtfall (s.kjerne.utfall fasit .vederlag))]

/-- Lengde i er alle gyldige forløp med i hendelser, og hver mulig hendelse etter dem. -/
def korte (S : Sett) (k : Nat) : IO Unit := do
  let ut ← IO.getStdout
  let mut rad : List Forloep := (alle S 0).map fun f => ⟨[], f.sak⟩
  for i in List.range k do
    let mut nye : List Forloep := []
    for f in rad do
      for (h, ok, s) in f.neste S i do
        ut.putStrLn (linje (f.hendelser ++ [h]) ok s)
        if ok then nye := ⟨f.hendelser ++ [h], s⟩ :: nye
    rad := nye

/-- Tilfeldige forløp med tolv hendelser. Frøet er fast, så kjøringen kan gjentas. -/
def lange (antall : Nat) : IO Unit := do
  let ut ← IO.getStdout
  let G := sett "lange" .sviktEllerAnnet
  let S : Sett := { G with meny := fun n t => G.meny n t ++ [
    te n t none (krev [(1, 500), (2, 60), (3, 7)]), bh n t none (tall [500, 60, 7]), bh n t none (tall [400, 60, 0])] }
  let mut froe := mkStdGen 3498
  for _ in List.range antall do
    let mut f : Forloep := ⟨[], kjoer fasit S.start⟩
    for i in List.range 12 do
      let neste := f.neste S i
      let gyldige := neste.filter (·.2.1)
      let (nr, g) := randNat froe 0 (gyldige.length - 1)
      froe := g
      if let some (h, _, s) := gyldige[nr]? then f := ⟨f.hendelser ++ [h], s⟩
      ut.putStrLn (linje f.hendelser true f.sak)

def main : List String → IO UInt32
  | ["lange", n] => do lange n.toNat!; return 0
  | [navn, k] => do korte (sett navn (if navn = "endring" then .paaleggFraByggherren else .sviktEllerAnnet)) k.toNat!; return 0
  | _ => throw (IO.userError "Bruk: <uten-endring | endring> <antall hendelser>, eller lange <antall forløp>")
