import Modell
/-! Forløp for punkt 15–25 og tabellen V1–V8. `tid` er dagen. `ut` viser antall gyldige brev, stillingen,
enigheten, forutsetningene, sammenfallet og de uavklarte varslene. Et avvist brev gir færre gyldige brev. -/
open Standpunkt
namespace AvvikB

def F1 : Post := ⟨.frist, 1⟩
def F2 : Post := ⟨.frist, 2⟩
def P1 : Post := ⟨.vederlag, 1⟩
def P2 : Post := ⟨.vederlag, 2⟩
def P3 : Post := ⟨.vederlag, 3⟩
def v (n : Nat) (p : Punkt) : Varsel := ⟨n, p, true⟩
def te (n t : Nat) (u : List (Utsagn Nat)) : Hendelse Nat := .brev ⟨n, .te, t, u⟩
def bh (n t : Nat) (u : List (Utsagn Nat)) : Hendelse Nat := .brev ⟨n, .bh, t, u⟩
def teDok (n t : Nat) (u : List (Utsagn Nat)) : Hendelse Nat := .dokument ⟨n, .te, t, u⟩
def krav (p : Post) (x : Nat) (vs : List Varsel) : Utsagn Nat := .krever p ⟨.sum x, vs⟩
def svar (p : Post) (n : Nr) (l : List (Tilfelle × Nat)) : Utsagn Nat := .svarer p n ⟨l.map fun x => (x.1, .sum x.2)⟩
def ut (h : List (Hendelse Nat)) (p : Post) :=
  let s := kjoer (fasit) h
  let u := utfall fasit s.kjerne p
  (s!"gyldige brev {s.brevene.length} av {(h.filter fun | .brev _ => true | _ => false).length}",
    u.stilling, u.enighet, u.forutsetninger, u.sammenfall, u.uavklarte)
def ok : Utsagn Nat := .svarerForholdet none .godkjent
def pb : Utsagn Nat := .paaberoper []
def v4 := v 1 .p33_4
def d2 := v 2 .p33_6_1   -- brev 2 er selv varselet om dagene
def iH := Innsigelse.ikkeHindret
def fs := Innsigelse.forSent
def start : List (Hendelse Nat) := [te 1 1 [pb, .varsler v4], te 2 2 [krav F1 14 [v4]]]

-- (a) 0 / 6 / 14. TE godtar 14 for tilfellet uten innsigelser. Kortbrevet om hindringen finnes ikke som utsagn.
def a0 := start ++ [bh 3 3 [ok, .forSent d2 .alle, svar F1 2 [([iH],0), ([fs d2],6), ([],14)]], te 4 4 [.godtar F1 3 [[]] false]]
#eval ut a0 F1
#eval ut (a0 ++ [bh 5 5 [.iTide d2 .alle]]) F1                          -- bare dagene frafalt: hindringen står
#eval ut (a0 ++ [bh 5 5 [svar F1 2 [([fs d2],6), ([],14)]]]) F1         -- eneste vei: nytt svar
-- samme uten 33.6.1: teksten gir 14 godtatt etter kortbrevet
def a1 := start ++ [bh 3 3 [ok, svar F1 2 [([iH],0), ([],10)]], te 4 4 [.godtar F1 3 [[]] false]]
#eval ut a1 F1
#eval ut (a1 ++ [bh 5 5 [.frafaller 3 (.post F1)]]) F1                  -- avvist: gjelder bare dokumenter
#eval ut (a1 ++ [bh 5 5 [svar F1 2 [([],10)]]]) F1                      -- godtakelsen er borte

-- (b)
def b0 := start ++ [bh 3 3 [ok, svar F1 2 [([iH],0), ([],14)]]]
#eval ut (b0 ++ [te 4 4 [.godtar F1 3 [[iH]] true]]) F1                 -- godtar innsigelsen
#eval ut (b0 ++ [te 4 4 [.godtar F1 3 [[iH]] false]]) F1                -- godtar bare «0 dager»
-- (b2) som (a), innsigelsen om dagene er fortsatt åpen
def b2 := start ++ [bh 3 3 [ok, .forSent d2 .alle, svar F1 2 [([iH],0), ([fs d2],6), ([],14)]]]
#eval ut (b2 ++ [te 4 4 [.godtar F1 3 [[iH]] true]]) F1
-- (b3) forholdet er ubesvart
#eval ut (start ++ [bh 3 3 [svar F1 2 [([iH],0), ([],14)]], te 4 4 [.godtar F1 3 [[iH]] true]]) F1
-- (b4) 33.4 og 33.6.1: godtar bare innsigelsen etter 33.4, og så også «0 dager»
def b4 := start ++ [bh 3 3 [ok, .forSent v4 .alle, .forSent d2 .alle, svar F1 2 [([fs v4],0), ([fs d2],6), ([],14)]]]
#eval ut (b4 ++ [te 4 4 [.godtarOmVarselet v4 .alle none]]) F1
#eval ut (b4 ++ [te 4 4 [.godtarOmVarselet v4 .alle none, .godtar F1 3 [[fs v4]] false]]) F1

-- (c) bytte til et eldre varsel når kravposten er besvart
def w1 := v 11 .p34_1_2
def w2 := v 12 .p34_1_2
def c0 := [te 1 1 [pb], te 2 2 [krav P1 100 [w1]], bh 3 3 [ok, .forSent w1 .alle, svar P1 2 [([],100)]], te 4 4 [.viserTil P1 [w2]]]
#eval ut c0 P1
#eval ut (c0 ++ [bh 5 5 [.iTide w2 .alle]]) P1                          -- avvist
#eval ut (c0 ++ [bh 5 5 [.iTide w2 .alle, svar P1 2 [([],100)]]]) P1
-- (c2) byggherren har alt sagt «i tide» om det nye varselet for alle, før byttet
#eval ut [te 1 1 [pb], bh 2 2 [ok, .iTide w2 .alle], te 3 3 [krav P1 100 [w1]], bh 4 4 [.forSent w1 .alle, svar P1 3 [([],100)]],
  te 5 5 [.viserTil P1 [w2]]] P1

-- (d) 34.1.2 og 34.3.3
def e3 := v 12 .p34_3_3
def dd (vs : List Varsel) (x : List (Tilfelle × Nat)) := [te 1 1 [pb], te 2 2 [krav P1 100 vs], bh 3 3 [ok, .forSent w1 .alle, svar P1 2 x]]
#eval ut (dd [w1] [([],100)] ++ [te 4 4 [.godtarOmVarselet w1 .alle none]]) P1
#eval ut (dd [w1, e3] [([],100)] ++ [te 4 4 [.godtarOmVarselet w1 .alle none]]) P1
#eval ut (dd [w1, e3] [([fs w1],0),([],100)] ++ [te 4 4 [.godtarOmVarselet w1 .alle none]]) P1
#eval ut (dd [w1, e3] [([fs w1],0),([],100)] ++ [te 4 4 [.godtarOmVarselet w1 .alle none, .godtar P1 3 [[fs w1]] false]]) P1
-- (d2) det samme brevet (11) brukt etter begge bestemmelsene
#eval ut (dd [w1, v 11 .p34_3_3] [([],100)] ++ [te 4 4 [.godtarOmVarselet w1 .alle none]]) P1

-- (e) ny versjon på et varsel der innsigelsen er godtatt
def ee := dd [w1] [([],100)] ++ [te 4 4 [.godtarOmVarselet w1 .alle none], te 5 5 [krav P1 120 [w1]]]
#eval ut ee P1
#eval ut (ee ++ [bh 6 6 [svar P1 5 [([],120)]]]) P1

-- (f) svar på forespørselen
def f0 := [te 1 1 [pb], bh 2 2 [ok, .sporOmDager], te 3 3 [krav F1 10 [v4]]]
def f1 := v 3 .p33_6_1
#eval ut (f0 ++ [bh 4 4 [.forSent f1 .alle, svar F1 3 [([fs f1],0),([],10)]]]) F1         -- avvist, som teksten
def f5 := v 5 .p33_6_1
def ff (x : Nat) := f0 ++ [bh 4 4 [svar F1 3 [([],5)]], te 5 5 [krav F1 x [v4]]]
#eval ut (ff 14 ++ [bh 6 6 [.forSent f5 .alle, svar F1 5 [([fs f5],0),([],14)]]]) F1      -- 0 også for de 10
#eval ut (ff 14 ++ [bh 6 6 [.forSent f5 .alle, svar F1 5 [([fs f5],0),([],14)]], te 7 7 [.godtarOmVarselet f5 .alle none, .godtar F1 6 [[fs f5]] false]]) F1
#eval ut (ff 10 ++ [bh 6 6 [.forSent f5 .alle, svar F1 5 [([fs f5],0),([],10)]]]) F1      -- samme 10 dager
-- (f2) svaret på forespørselen er registrert, og byggherren svarer på det
#eval ut [te 1 1 [pb], bh 2 2 [ok, .sporOmDager], teDok 3 3 [krav F1 10 [v4]], bh 4 4 [.forSent f1 .alle, svar F1 3 [([fs f1],0),([],10)]]] F1
-- (f3) dagene var krevd i et registrert dokument før forespørselen (VS-U88 punkt 3 og 6)
#eval ut [te 1 1 [pb], teDok 9 1 [krav F1 10 [v4]], bh 2 2 [ok, .sporOmDager], te 3 3 [krav F1 10 [v4]],
  bh 4 4 [.forSent f1 .alle, svar F1 3 [([fs f1],0),([],10)]]] F1

-- 17: kravet viser ikke til et varsel etter 33.4 / 34.1.2, og er selv varselet
#eval ut [te 1 1 [pb], te 2 2 [krav F1 14 []], bh 3 3 [ok, .forSent (v 2 .p33_4) .alle, svar F1 2 [([fs (v 2 .p33_4)],0),([],14)]]] F1
#eval ut [te 1 1 [pb], te 2 2 [krav F1 14 []], bh 3 3 [ok, .forSent (v 2 .p33_4) .alle, svar F1 2 [([],14)]]] F1
#eval ut [te 1 1 [pb], te 2 2 [krav P1 100 []], bh 3 3 [ok, .forSent (v 1 .p32_2) .alle, svar P1 2 [([],100)]]] P1

-- 19: frafall bare for noen, og en ny kravpost på varselet
def n0 := [te 1 1 [pb], te 2 2 [krav P1 100 [w1], krav P2 50 [w1]],
  bh 3 3 [ok, .forSent w1 .alle, svar P1 2 [([],100)], svar P2 2 [([],50)]], bh 4 4 [.iTide w1 (.bare [P1])], te 5 5 [krav P3 30 [w1]]]
#eval (ut n0 P1, ut n0 P2)
#eval ut n0 P3
#eval ut (n0 ++ [bh 6 6 [svar P3 5 [([],30)]]]) P3
-- innsigelse bare for P1 etter «i tide» for alle
def n1 := [te 1 1 [pb], te 2 2 [krav P1 100 [w1]], bh 3 3 [ok, .iTide w1 .alle], bh 4 4 [.forSent w1 (.bare [P1])],
  te 5 5 [krav P3 30 [w1]], bh 6 6 [svar P3 5 [([],30)]]]
#eval ut n1 P3
-- kontroll: innsigelse bare for P1 uten noe før gir uavklart, og svaret avvises
def n2 := [te 1 1 [pb], te 2 2 [krav P1 100 [w1]], bh 3 3 [ok, .forSent w1 (.bare [P1])], te 5 5 [krav P3 30 [w1]], bh 6 6 [svar P3 5 [([],30)]]]
#eval ut n2 P3

-- 20: beløp når kravet er helt tapt, eller fremdriften ikke ble hindret, er ikke 0
#eval ut (start ++ [bh 3 3 [ok, svar F1 2 [([iH],5),([],14)]], te 4 4 [.godtar F1 3 [[iH]] true]]) F1
#eval ut (start ++ [bh 3 3 [ok, .forSent v4 .alle, svar F1 2 [([fs v4],5),([],14)]], te 4 4 [.godtarOmVarselet v4 .alle none, .godtar F1 3 [[fs v4]] false]]) F1
-- 20: hindringen gjelder alle fristene i kravet, men modellen tar den per frist
def h2 := [te 1 1 [pb], te 2 2 [krav F1 14 [v4], krav F2 10 [v4]], bh 3 3 [ok, svar F1 2 [([iH],0),([],14)], svar F2 2 [([],10)]]]
#eval (ut h2 F1, ut h2 F2)

-- 21: frafall av innsigelsen mot et varsel, godtakelsen står
def k0 := dd [w1] [([fs w1],0),([],40)] ++ [te 4 4 [.godtar P1 3 [[]] false]]
#eval (ut k0 P1, ut (k0 ++ [bh 5 5 [.iTide w1 .alle]]) P1)
-- 22/23: ubesvart krav, bare innsigelsen er sendt, og den godtas
#eval ut [te 1 1 [pb], te 2 2 [krav P1 100 [w1]], bh 3 3 [ok, .forSent w1 .alle]] P1
#eval ut [te 1 1 [pb], te 2 2 [krav P1 100 [w1]], bh 3 3 [ok, .forSent w1 .alle], te 4 4 [.godtarOmVarselet w1 .alle none]] P1
-- 22: ny kravpost etter godtatt innsigelse
#eval ut (dd [w1] [([],100)] ++ [te 4 4 [.godtarOmVarselet w1 .alle none], te 5 5 [krav P2 50 [w1]]]) P2
-- 23: ny innsigelse alene når kravposten er besvart: avvist
#eval ut [te 1 1 [pb], te 2 2 [krav P1 100 [w1]], bh 3 3 [ok, svar P1 2 [([],100)]], bh 4 4 [.forSent w1 .alle]] P1

-- 25: brevet av dag 5 svarer på et krav registrert med dag 9
#eval ut [te 1 1 [pb], teDok 2 9 [krav P1 100 [w1]], bh 3 5 [ok, svar P1 2 [([],100)]]] P1

-- V1: godtatt innsigelse etter 32.2 tar alle kravene
def u1 := v 21 .p32_2
def v1 := [te 1 1 [.paaberoper [u1]], te 2 2 [krav P1 100 [], krav F1 14 [v4]], bh 3 3 [ok, .forSent u1 .alle], te 4 4 [.godtarOmVarselet u1 .alle none]]
#eval (ut v1 P1, ut v1 F1)
-- V3, V6, V7: begrenset: godtatt innsigelse alene gir ikke sammenfall. V8: bare en merknad
def vx (p : Punkt) := let w := v 31 p; [te 1 1 [pb], te 2 2 [krav P1 100 [w]], bh 3 3 [ok, .forSent w .alle, svar P1 2 [([],100)]]]
#eval [Punkt.p34_1_3, .p34_3_3, .p34_4].map fun p => (ut (vx p) P1, ut (vx p ++ [te 4 4 [.godtarOmVarselet (v 31 p) .alle none]]) P1)
-- V4: følgen etter 33.6.2, og begrunnelse uten dager
def g2 := v 3 .p33_6_2
#eval ut [te 1 1 [pb], bh 2 2 [ok, .sporOmDager], te 3 3 [krav F1 10 [v4, g2]], bh 4 4 [.forSent g2 .alle, svar F1 3 [([],10)]], te 5 5 [.godtarOmVarselet g2 .alle none]] F1
#eval ut [te 1 1 [pb], bh 2 2 [ok, .sporOmDager], te 3 3 [.begrunner], te 5 5 [krav F1 10 [v4]], bh 6 6 [.forSent f5 .alle, svar F1 5 [([fs f5],4),([],10)]]] F1
-- 15: endringsordren på papir stenger, og bare den endrer fristen
def o0 := start ++ [bh 3 3 [ok, svar F1 2 [([],14)]]]
#eval (ut o0 F1, fristen (kjoer fasit o0) F1, fristen (kjoer fasit (o0 ++ [.ordre true [(F1, 14)]])) F1, ut (o0 ++ [.ordre true [(F1, 14)], te 5 5 [.trekker F1]]) F1)
end AvvikB
