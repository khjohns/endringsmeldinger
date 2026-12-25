/-! Datoene er dagen i mars. Brev 1 påberoper forholdet, og brev 2 varsler om stein, vinterarbeid og flom 1.3. BH ber om dagene for stein i brev 3, 10.3. -/
def S : Varsel := ⟨.p33_4, .brev 2, 1, 1⟩
def V : Varsel := ⟨.p33_4, .brev 2, 1, 2⟩
def F : Varsel := ⟨.p33_4, .brev 2, 1, 3⟩
def epost1 : Varsel := ⟨.p33_6_1, .dokument 1, 1, 0⟩
def brevet (nr d : Nat) : Varsel := ⟨.p33_6_1, .brev nr, d, 0⟩
def start : List H := [te 1 1 paab, .brev ⟨2, 1, .te none ⟨none, none⟩ [(.p33_4, 1), (.p33_4, 2), (.p33_4, 3)] [], []⟩, spoer 3 10 S]
/-- Dagene kom for sent (33.6.1), og svaret på forespørselen kom for sent (33.6.2). -/
def dagene361 (a b : Nat) : Option Svar := some [.hvis (.forSent .p33_6_1) (.sum a) (.alltid (.sum b))]
def svaret362 (a b : Oppgjoer) : Option Svar := some [.hvis (.forSent .p33_6_2 [S]) a (.alltid b)]
def delt (s v : Nat) : Oppgjoer := .deler [(S, s), (V, v)]
def bytter (nr d : Nat) (l : List (Varsel × Varsel)) : H := te nr d none none (some (.viserTil (l.map fun x => (1, x.1, x.2))))

/-- Kan BH sende svaret, og hvor mange dager får TE når de godtar det? `arv` er forløpet i den avsluttede saken. -/
def vis (navn : String) (h : List H) (s : Option Svar) (gammel : List H := []) : IO Unit := do
  let sak (x : List H) : Sak := kjoer fasit x (if gammel.isEmpty then {} else (kjoer fasit gammel).kjerne.arv)
  let galt := (List.range h.length).filter fun i => decide (sak (h.take i) = sak (h.take (i + 1)))
  let gammelt := avvist gammel
  let svar := h ++ [bh 90 60 godkj none s]
  let tatt := decide (sak svar ≠ sak h)
  let utfall := ((sak (svar ++ [te 91 61 none none godta])).kjerne.utfall fasit .frist).avklart
  let dager := match utfall with | some l => toString ((l.map fun (x : Navn × Oppgjoer) => x.2.tall).sum) | none => "ingen"
  IO.println s!"{navn} | {if galt.isEmpty && gammelt.isEmpty then "" else s!"BREV AVVIST {galt} {gammelt} "}{if tatt then s!"kan sendes, TE får {dager} ved å godta" else "avvises"}"

def main : IO Unit := do
  let ti := start ++ [K 4 15 10 [S]]
  vis "1. Vanlig svar i tide, BH godkjenner 8 av 10 uten innsigelse" ti (some [.alltid (.sum 8)])
  vis "2 og 3. BH sier at de 10 dagene kom for sent: 4, ellers 10" ti (dagene361 4 10)
  vis "4a. TE viser til e-posten 1.3 med de samme dagene: 4, ellers 10" (start ++ [K 4 15 10 [S, epost1]]) (dagene361 4 10)
  vis "4b. TE nevner ikke e-posten, BH har den: 4, ellers 10" ti (dagene361 4 10)
  vis "4c. Bare 2 av dagene sto i e-posten: 0, ellers 10" (start ++ [K 4 15 10 [S, epost1]]) (dagene361 0 10)
  let fire := ti ++ [K 5 20 14 [S, brevet 4 15, brevet 5 20]]
  vis "5a. Fire nye dager 20.3: 10, ellers 14" fire (dagene361 10 14)
  vis "5b. Fire nye dager 20.3: 4, ellers 14" fire (dagene361 4 14)
  let to := start ++ [K 4 15 11 [S, V] [(S, 6)]]
  vis "6a. 6 for stein og 5 for vinterarbeid: 6, ellers 11" to (dagene361 6 11)
  vis "6b. 6 for stein og 5 for vinterarbeid: 5, ellers 11" to (dagene361 5 11)
  let eposten := start ++ [K 4 15 14 [S, V, epost1, brevet 4 15] [(S, 6)] [(epost1, V)], K 5 16 14 [S, V, epost1, ⟨.p33_6_2, .brev 4, 15, 3⟩]]
  vis "7a. 8 dager for vinterarbeid krevd før og 6 for stein, før byttet: 0, ellers 14" eposten (dagene361 0 14)
  vis "7b. Etter bytte fram og tilbake: 0, ellers 14" (eposten ++ [bytter 6 17 [(S, F), (epost1, brevet 4 15)], bytter 7 18 [(F, S), (brevet 4 15, epost1)]]) (dagene361 0 14)
  let trukket := ti ++ [te 5 18 (some .trekker)]
  vis "8a. Ny sak, kravet viser til svaret 15.3: 4, ellers 10" [K 11 40 10 [gml S, gml (brevet 4 15)] [] [] paab] (dagene361 4 10) trukket
  vis "8b. Ny sak, kravet viser ikke til svaret: 4, ellers 10" [K 11 40 10 [gml S] [] [] paab] (dagene361 4 10) trukket
  vis "9a. Svaret kom for sent, 0 for stein og 5 for vinterarbeid, BH deler begge tallene" to (svaret362 (delt 0 5) (delt 6 5))
  vis "9b. Som 9a, og BH deler bare det første tallet" to (svaret362 (delt 0 5) (.sum 11))
  vis "Codex 3a. Vinterdager krevd før, uten bytte: 0, ellers 5" (start ++ [spoer 4 11 V, K 5 15 11 [S, V, epost1] [(S, 6), (V, 5)] [(epost1, V)], K 6 16 6 [S, brevet 5 15], K 7 19 5 [V, brevet 5 15]]) (dagene361 0 5)
  vis "Codex 3b. Med bytte fram og tilbake imellom" (start ++ [spoer 4 11 V, K 5 15 11 [S, V, epost1] [(S, 6), (V, 5)] [(epost1, V)], K 6 16 6 [S, brevet 5 15], bytter 7 17 [(S, V)], bytter 8 18 [(V, S)], K 9 19 5 [V, brevet 5 15]]) (dagene361 0 5)
  let c4 := start ++ [spoer 4 11 V, K 5 15 11 [S, V] [(S, 6), (V, 5)], bytter 6 16 [(V, F)], bytter 7 17 [(F, V)], K 8 18 11 [S, brevet 5 15, brevet 8 18]]
  vis "Codex 4a. Før byttet: 6, ellers 11" c4 (dagene361 6 11)
  vis "Codex 4b. Etter byttet: 6, ellers 11" (c4 ++ [bytter 9 19 [(S, F)]]) (dagene361 6 11)
  vis "Codex 5. Innsigelsen tar steindagene: 1 for stein og 5 for vinterarbeid, ellers 6 og 5" (start ++ [K 4 15 11 [S, V, epost1] [(S, 6)] [(epost1, V)]]) (some [.hvis (.forSent .p33_6_1 [epost1]) (delt 1 5) (.alltid (delt 6 5))])
  let c6 := start ++ [spoer 4 11 V, K 5 15 10 [S, V] [(S, 6), (V, 8)]]
  vis "Codex 6. Overlapp, fire nye dager: 10, ellers 14" (c6 ++ [K 6 20 14 [S, V, brevet 5 15, brevet 6 20]]) (dagene361 10 14)
  vis "Codex 7. Innsigelsen om stein, 0 og 4, ellers 10" c6 (svaret362 (delt 0 4) (.sum 10))
  vis "Codex 8. Forespørselen om stein, kravet bygger bare på vinterarbeid: 0, ellers 8" (start ++ [K 4 15 8 [V]]) (svaret362 (.sum 0) (.sum 8))
