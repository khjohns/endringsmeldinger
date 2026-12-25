import Eksempler
open HeleBrev HeleBrev.Eksempler
/-! B med tillegget: Forespørselen og svaret på den følger varselet til den nye saken. Den nye saken får det TE viser til fra den gamle, og ellers ingenting. -/
def arv (g : Kjerne) : Sak := { kjerne := { forespoersel := { g.forespoersel with kanSendes := false }, sagt := g.sagt, sendt := g.sendt, varslet := g.varslet } }
def nySak (gammel ny : List H) : Kjerne := (kjoerFra fasit (arv (kjoer fasit gammel).kjerne) ny).kjerne
def tatt (gammel ny : List H) : List Bool := (List.range ny.length).map fun i => !decide (nySak gammel (ny.take i) = nySak gammel (ny.take (i + 1)))
def frist : List H := [te 1 34 paab, bh 2 60 godkj none none [] true]
-- 6: TE svarte ikke på forespørselen, og trakk påberopelsen 10.3. BH kan gjøre innsigelsen etter 33.6.2 i den nye saken.
#guard tatt (frist ++ [te 3 69 (some .trekker)]) [te 4 152 paab none (krev [(1, 14)]), bh 5 154 godkj none (sent .p33_6_2 0 14)] = [true, true]
-- 7: TE svarte med 14 dager 5.3 og trakk 10.3. Dagene er fortsatt vernet i den nye saken.
#guard tatt (frist ++ [te 3 64 none none (krev [(1, 14)]), te 4 69 (some .trekker)])
  [te 5 71 paab none (krev [(1, 14)] [⟨.p33_6_1, .brev 3, 64, 0⟩]), bh 6 73 godkj none (sent .p33_6_1 6 14)] = [true, false]
-- Kravene og svarene følger ikke med.
#guard (nySak godtattAvslag []).spor.vederlag.krav = none
