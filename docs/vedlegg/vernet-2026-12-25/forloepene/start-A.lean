import Eksempler
/-! Modellen slik den er i dag (A): TE fordeler dagene, og sier hva dagene krevd før bygde på. -/
open HeleBrev HeleBrev.Eksempler
/-- `n` dager for fristen, `st` av dem for stein, og hva dagene i varslene `foer` bygde på. -/
def K (nr d n : Nat) (vs : List Varsel) (st : List (Varsel × Nat) := []) (foer : List (Varsel × Varsel) := []) (p : Option OmForholdet := none) : H :=
  te nr d p none (some (.krever [⟨1, .sum n, vs, false, st, foer⟩] []))
