import Eksempler
open HeleBrev HeleBrev.Eksempler
/-! Forløpene, kjørt i A og B. Dagene er løpenumre: 1.2. = 32, 1.3. = 60, 1.6. = 152. Beløpene er i tusen kroner. -/
def vis (navn : String) (h : List H) : IO Unit := do
  let K := (kjoer fasit h).kjerne
  IO.println s!"{navn}: avvist {avvist h}, avsluttet {avsluttet fasit K}, sum {summen fasit K}, krav {(K.spor.vederlag.krav.getD []).length}/{(K.spor.frist.krav.getD []).length}"
def start : List H := [te 1 34 (paal 33) (krev [(1, 300)])]
def fAvslag : List H := start ++ [bh 2 41 avslag, te 3 51 (some .godtarAvslaget)]
/-- Fristsaken: BH godkjenner forholdet og spør 1.3 (dag 60). -/
def frist : List H := [te 1 34 paab, bh 2 60 godkj none none [] true]
def dager14 (nr d : Nat) (v : List Varsel) : H := te nr d none none (krev [(1, 14)] v)
def main : IO Unit := do
  vis "1 trekk 10.3 og ny påberopelse med krav 10.3 i samme sak" (start ++ [te 2 69 (some .trekker), te 3 69 (paal 33) (krev [(1, 300)])])
  vis "2 avslaget godtatt 20.2, ny påberopelse 21.2 i samme sak" (fAvslag ++ [te 4 52 (paal 33) (krev [(1, 300)])])
  vis "1b og 2b i en ny sak, med varselet fra den gamle" [te 1 69 (paab 33 .paaleggFraByggherren [⟨.p32_2, .annenSak 1, 34, 0⟩]) (krev [(1, 300)])]
  vis "3 BH godkjenner 1.3 etter godtatt avslag" (fAvslag ++ [bh 4 60 godkj])
  vis "3b TE krever på nytt, BH godkjenner" (fAvslag ++ [bh 4 60 godkj, te 5 62 none (krev [(1, 300)]), bh 6 64 none (tall [300])])
  vis "4 BH frafaller 1.3 etter godtatt avslag, TE krever 120" (fAvslag ++ [bh 4 60 frafall, te 5 62 none (krev [(1, 120)]), bh 6 64 none (tall [120])])
  vis "5 krav på 500 1.6 med ny påberopelse" (fAvslag ++ [te 4 152 (paal 33) (krev [(1, 500)])])
  vis "6 forespørsel 1.3, trekk 10.3, ny påberopelse og krav 1.6, BH: ikke svart i tide (33.6.2)"
    (frist ++ [te 3 69 (some .trekker), te 4 152 paab, dager14 5 152 [], bh 6 154 none none (sent .p33_6_2 0 14)])
  vis "6b i en ny sak: BH sier 33.6.2" [te 1 152 paab none (krev [(1, 14)] [⟨.p33_4, .annenSak 1, 34, 0⟩]), bh 2 154 godkj none (sent .p33_6_2 0 14)]
  vis "7 svarte 5.3 med 14 dager, trekk 10.3, krever de samme 12.3, BH: dagene for sent (33.6.1)"
    (frist ++ [dager14 3 64 [], te 4 69 (some .trekker), te 5 71 paab, dager14 6 71 [⟨.p33_6_1, .brev 3, 64, 0⟩], bh 7 73 none none (sent .p33_6_1 6 14)])
  vis "7b i en ny sak: BH sier 33.6.1 mot svaret" [te 1 71 paab none (krev [(1, 14)] [⟨.p33_4, .annenSak 1, 34, 0⟩, ⟨.p33_6_1, .annenSak 3, 64, 0⟩]), bh 2 73 godkj none (sent .p33_6_1 6 14)]
  vis "11 innsigelsen etter 32.2 godtatt, BH godkjenner etterpå" ([te 1 34 (paal 33) (krev [(1, 300)]), bh 2 41 (some (.hvis (.forSent .p32_2) .avslaatt (.alltid .godkjent))), te 3 51 (some .godtarAvslaget), bh 4 60 godkj])
  vis "12 bare kravet trekkes, og nytt krav to dager etter" (start ++ [bh 2 41 godkj, te 3 69 none (some .trekker), te 4 71 none (krev [(1, 250)])])
