import Korte
import HovedlinjenModell

/-! # Den strenge modellen mot den forrige

De samme forløpene med én kravpost og ett varsel kjøres i begge modellene. `HovedlinjenModell` er `Modell.lean` i
`bevis-hovedlinjen-2026-12-25/`, lest med et annet modulnavn av `kontroller.sh`. -/

namespace Streng.Sammenlign
open Eksempler Kjoer

abbrev G := Hovedlinjen.Brev Nat
def gPart : Part → Hovedlinjen.Part | .te => .te | .bh => .bh
def gPost (p : Post) : Hovedlinjen.Post := ⟨match p.slag with | .vederlag => .vederlag | .frist => .frist, p.nr⟩
def gPunkt : Punkt → Hovedlinjen.Punkt
  | .p32_2 => .p32_2 | .p33_4 => .p33_4 | .p33_6_1 => .p33_6_1 | .p33_6_2 => .p33_6_2 | .p34_1_2 => .p34_1_2
  | .p34_1_3 => .p34_1_3 | .p34_3_3 => .p34_3_3 | .p34_4 => .p34_4
def gVarsel (v : Varsel) : Hovedlinjen.Varsel := ⟨v.nr, gPunkt v.punkt⟩
def gOppgjoer : Oppgjoer Nat → Hovedlinjen.Oppgjoer Nat | .sum v => .sum v | .form n => .form n
def gGjelder : Gjelder → Hovedlinjen.Gjelder | .alle => .alle | .bare ps => .bare (ps.map gPost)

/-- `staar` er nummeret på kravet svaret gjelder når det ikke viser til et dokument. -/
def gUtsagn (staar : Nat) : U → Option (Hovedlinjen.Utsagn Nat)
  | .krever p k => some (.krever (gPost p) ⟨gOppgjoer k.oppgjoer, k.varsler.map gVarsel⟩)
  | .trekker p => some (.trekker (gPost p))
  | .godtar p t | .godtarRegistrert p _ _ t => some (.godtar (gPost p) (t.map (·.map gVarsel)))
  | .godtarOmVarselet v _ _ => some (.godtarInnsigelsen (gVarsel v))
  | .paaberoper vs => some (.paaberoper (vs.map gVarsel))
  | .trekkerPaaberopelsen => some .trekkerPaaberopelsen
  | .godtarOmForholdet _ => some .godtarAvslaget
  | .svarer p paa sv => some (.svarer (gPost p) ⟨paa.getD staar, sv.beloep.map fun b => (b.1.map gVarsel, gOppgjoer b.2)⟩)
  | .forSent v g => some (.innsigelse (gVarsel v) (gGjelder g))
  | .iTide v _ => some (.iTide (gVarsel v))
  | .svarerForholdet _ .godkjent => some .godkjennerForholdet
  | .svarerForholdet _ .avslaatt => some .avslaarForholdet
  | .svarerForholdet _ .paaleggetFrafalt => some .frafallerPaalegget
  | _ => none

def gBrev (staar : Nat) (kanal : Hovedlinjen.Kanal) (b : Brev Nat) : G :=
  ⟨b.nr, gPart b.avsender, kanal, ⟨b.tid / 10000, some (b.tid % 10000)⟩, b.utsagn.filterMap fun u => (gUtsagn staar u).map .sier⟩

/-- Et svar i et brev gjelder kravet som står i den forrige modellen. Et svar i et dokument gjelder det første kravet. -/
def gammel (p : Post) (h : List H) : Hovedlinjen.Sak Nat :=
  h.foldl (fun s e => match e with
    | .brev b =>
      let siste := ((s.linje (.post (gPost p))).filter Hovedlinjen.erKrav).getLast?.map (·.brev)
      let staar := match (Hovedlinjen.stilling Hovedlinjen.fasit s (gPost p)).kravet with
        | some (n, _) => n | none => siste.getD 1
      Hovedlinjen.steg Hovedlinjen.fasit s (gBrev staar .sendt b)
    | .dokument b => Hovedlinjen.steg Hovedlinjen.fasit s (gBrev 1 .registrert b)
    | .ordre .. => s) Hovedlinjen.tom

/-- Beløpet som er med i summen, og beløpet det er sammenfall om. -/
def gUt (p : Post) (h : List H) : Option Nat × Option Nat :=
  let s := gammel p h
  (Hovedlinjen.iSummen Hovedlinjen.fasit s (gPost p), match (Hovedlinjen.utfall Hovedlinjen.fasit s (gPost p)).sammenfall with
    | some (.gir (.sum v)) => some v | some .tapt => some 0 | _ => none)
def nUt (p : Post) (h : List H) : Option Nat × Option Nat :=
  let u := Uf h p
  (u.avklart fasit, match u.sammenfall with | some (.gir (.sum v)) => some v | some .tapt => some 0 | _ => none)

structure Tall where
  alle : Nat := 0
  medDok : Nat := 0
  likSum : Nat := 0
  bareGammel : Nat := 0
  bareNy : Nat := 0
  ulikeBeloep : Nat := 0
  merketGammel : Nat := 0
  merketNy : Nat := 0
  utenDokUlik : Nat := 0
  /-- summen er høyere enn 0 i den strenge modellen, og den som har registrert et trekk eller en innsigelse, har merket -/
  sumMedMerke : Nat := 0
  sumMedMerkeGammel : Nat := 0

def tell (s : Sett) (p : Post) (n : Nat) : Tall × Nat × Nat := Id.run do
  let mut t : Tall := {}
  let mut sett' : List ((List Valg × List Nat) × (Option Nat × Option Nat) × (Option Nat × Option Nat) × Bool × Bool) := []
  for vs in (Kjoer.alle s n).filter lovlig do
    let h := forloep s.start vs
    let g := gUt p h
    let ny := nUt p h
    let mg := !(gammel p h).merker.isEmpty
    let mn := !(merker h).isEmpty
    t := { t with alle := t.alle + 1 }
    if vs.any (·.erDok) then
      t := { t with medDok := t.medDok + 1 }
      if mg then t := { t with merketGammel := t.merketGammel + 1 }
      if mn then t := { t with merketNy := t.merketNy + 1 }
      if mn && ny.1.isSome then t := { t with sumMedMerke := t.sumMedMerke + 1 }
      if mg && g.1.isSome then t := { t with sumMedMerkeGammel := t.sumMedMerkeGammel + 1 }
      match g.1, ny.1 with
      | some a, some b => if a == b then t := { t with likSum := t.likSum + 1 } else t := { t with ulikeBeloep := t.ulikeBeloep + 1 }
      | some _, none => t := { t with bareGammel := t.bareGammel + 1 }
      | none, some _ => t := { t with bareNy := t.bareNy + 1 }
      | none, none => t := { t with likSum := t.likSum + 1 }
    else if g != ny then t := { t with utenDokUlik := t.utenDokUlik + 1 }
    let nk := nokkel vs
    match sett'.find? (·.1 == nk) with
    | none => sett' := (nk, g, ny, false, false) :: sett'
    | some (_, g0, n0, a, b) => if (g0 != g && !a) || (n0 != ny && !b) then
        sett' := sett'.map fun x => if x.1 == nk then (nk, g0, n0, a || g0 != g, b || n0 != ny) else x
  return (t, (sett'.filter (·.2.2.2.1)).length, (sett'.filter (·.2.2.2.2)).length)

end Streng.Sammenlign

open Streng Streng.Sammenlign Streng.Kjoer Streng.Eksempler in
def main : IO Unit := do
  let some s := sett.head? | return
  let (t, og, on) := tell s P1 3
  IO.println s!"Settet `{s.navn}`, tre hendelser etter kravet: {t.alle} forløp, {t.medDok} med minst ett registrert dokument."
  IO.println ""
  IO.println "| | Den forrige modellen | Den strenge |"
  IO.println "| --- | --- | --- |"
  IO.println s!"| Forløp med dokument der saken har et merke | {t.merketGammel} | {t.merketNy} |"
  IO.println s!"| Forløp med både et beløp i summen og et merke | {t.sumMedMerkeGammel} | {t.sumMedMerke} |"
  IO.println s!"| Sett av de samme brevene og dokumentene med ulikt beløp etter når dokumentene registreres | {og} | {on} |"
  IO.println ""
  IO.println s!"Beløpet i summen, forløp med dokument: likt i {t.likSum}, bare i den forrige i {t.bareGammel}, bare i den strenge i {t.bareNy}, ulike beløp i {t.ulikeBeloep}."
  IO.println s!"Forløp uten dokument der modellene er uenige: {t.utenDokUlik}."
