import Eksempler
/-! Modellen uten vernet (B): TE sier ikke noe om fordelingen, og `st` og `foer` leses ikke. -/
open HeleBrev HeleBrev.Eksempler
def K (nr d n : Nat) (vs : List Varsel) (_st : List (Varsel × Nat) := []) (_foer : List (Varsel × Varsel) := []) (p : Option OmForholdet := none) : H :=
  te nr d p none (some (.krever [⟨1, .sum n, vs, false⟩] []))
