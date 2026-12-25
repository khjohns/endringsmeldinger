/-
Forløpene F1–F17 fra kontrollen (#3462, kommentar 8060780872), kjørt i modellen FØR rettingen. Utfallet er
feil i alle. Fila er ikke med i rekkefolge.txt. Når modellen er rettet, blir forløpene eksempler i
Eksempler.lean med riktig forventning, og denne fila slettes.
-/
import Eksempler
open Hovedlinjen Hovedlinjen.Eksempler
def vis (n : String) (h : List (Brev Kr)) (ps : List Post) : IO Unit := do
  IO.println s!"{n}: merker {merkene fasit h} sum {summen fasit (kjoer fasit h) .vederlag} dager {summen fasit (kjoer fasit h) .frist}"
  for p in ps do
    let u := U fasit h p
    IO.println s!"   {repr p.slag} {p.nr}: {(repr u.stilling).pretty 200} åpne {repr (u.aapne.map (·.nr))} uavkl {repr (u.uavklarte.map (·.nr))} godtatte {repr (u.godtatte.map (·.nr))} sammenfall {(repr u.sammenfall).pretty 200}"
def bareFor (v : Varsel) (p : Post) : Del Kr := .sier (.innsigelse v (.bare [p]))
#eval vis "F1" [fraTe 1 (d 101) [paaberop, krev P1 100000], fraBh 2 (d 110) [ja, svar P1 1 100000], fraTe 3 (d 201) [.sier .trekkerPaaberopelsen], fraTe 4 (d 210) [paaberop], fraBh 5 (d 220) [ja]] [P1]
#eval vis "F2" [fraTe 1 (d 1001) [paaberop, krev P1 60000 [stein], krev P2 40000 [stein]], fraBh 2 (d 1010) [bareFor stein P1], fraBh 3 (d 1020) [bareFor stein P2]] [P1,P2]
#eval vis "F4" (tapt ++ [fraBh 4 (d 1120) [forSent v1]]) [P1]
#eval vis "F7" [fraTe 1 (d 1003) [paaberop, krev P1 100000 [v1]], fraBh 2 (d 1012) [ja, svar P1 1 100000], ePostBh 3 (d 1006) [forSent v1], fraTe 4 (d 1020) [krev P2 20000 [v1]]] [P1,P2]
#eval vis "F8" (frafalt.take 3 ++ [ePostTe 5 (d 205) [krev P1 350000]]) [P1]
#eval vis "F9" [fraTe 1 (d 201) [paaberop, krev P1 300000, krev F1 14], fraBh 2 (d 210) [nei], fraTe 3 (d 220) [.sier .godtarAvslaget, .sier (.trekker P1)], ePostTe 4 (d 205) [krev P2 80000]] [P2]
def F2p : Post := ⟨.frist, 2⟩
#eval vis "F10" [fraTe 1 (d 1003) [paaberop, krev F1 14, krev F2p 5], fraBh 2 (d 1012) [ja, svar F1 1 14, svar F2p 1 5]] [F1,F2p]
#eval vis "F14" [fraTe 1 (d 1001) [paaberop, krev P2 1], ePostBh 3 (d 1012) [ja, svar P1 9 400000], ePostTe 9 (d 1003) [krev P1 500000]] [P1]
#eval vis "F17" [fraTe 1 (d 1101) [paaberop, .sier (.krever P1 ⟨.form 1, [stein]⟩)], fraBh 2 (d 1110) [ja, forSent stein, .sier (.svarer P1 ⟨1, [([], .form 1)]⟩)], fraTe 3 (d 1115) [.sier (.godtarInnsigelsen stein)]] [P1]
