import Modell
/- Forløp der utkast 13 og Modell.lean kan gi ulikt utfall. Dagene er dager i oktober. Beløp i hele tusen. -/
open Streng
namespace Avvik
def P : Post := ⟨.vederlag, 1⟩
def Q : Post := ⟨.vederlag, 2⟩
def F : Post := ⟨.frist, 1⟩
def vA : Varsel := ⟨1, .p34_1_2, true⟩   -- tapt
def vB : Varsel := ⟨2, .p34_1_2, true⟩
def vG : Varsel := ⟨3, .p34_3_3, true⟩   -- begrenset
def vU : Varsel := ⟨4, .p34_1_2, false⟩  -- sier ikke hva det gjelder
abbrev U := Utsagn Nat
abbrev H := Hendelse Nat
def te (n t : Nat) (u : List U) : H := .brev ⟨n, .te, t, u⟩
def bh (n t : Nat) (u : List U) : H := .brev ⟨n, .bh, t, u⟩
def teD (n t : Nat) (u : List U) : H := .dokument ⟨n, .te, t, u⟩
def bhD (n t : Nat) (u : List U) : H := .dokument ⟨n, .bh, t, u⟩
def kr (p : Post) (b : Nat) (vs : List Varsel) : U := .krever p ⟨.sum b, vs⟩
def ja (b : Nat) : Svar Nat := ⟨[([], .sum b)]⟩
def sv (p : Post) (b : Nat) : U := .svarer p none (ja b)
def to (v : Varsel) (staar iTide : Nat) : Svar Nat := ⟨[([v], .sum staar), ([], .sum iTide)]⟩
def godkj : U := .svarerForholdet none .godkjent
def ut (h : List H) (p : Post) := utfall fasit (kjoer fasit h).kjerne p
def sum (h : List H) : Nat := summen fasit (kjoer fasit h).kjerne [P, Q]
/-- (dokumentet, utsagnet nr. i dokumentet, merket) for emnet e -/
def merke (h : List H) (e : Emne) : List (Nat × Nat × Bool) :=
  let s := kjoer fasit h
  s.dokumentene.flatMap fun d => (d.brev.utsagn.zip (List.range d.brev.utsagn.length)).filterMap fun (u, i) =>
    if u.omhandler e then some (d.brev.nr, i, harMerket fasit s d u e) else none

def start (b : Nat) (vs : List Varsel) : List H := [te 1 1 [.paaberoper [], kr P b vs]]

/-! U1 (punkt 11): byggherren svarer på det nye kravet etter at et eldre svar er godtatt -/
def u1 := start 1200 [vA] ++ [bh 2 5 [godkj, sv P 400], te 3 8 [kr P 1900 [vA]], te 4 10 [.godtar P [[]]], bh 5 12 [sv P 1900]]
#eval ("U1", (ut u1 P).stilling, sum u1)

/-! U2 (punkt 4): byggherren svarer i brev på en eldre versjon -/
def u2 := start 500 [vA] ++ [te 2 10 [kr P 600 [vA]], bh 3 12 [godkj, .svarer P (some 1) (ja 500)], te 4 14 [.godtar P [[]]]]
#eval ("U2", (ut u2 P).stilling, sum u2)

/-! U3 (punkt 6): referatet med begges utsagn, registrert av totalentreprenøren -/
def u3 := [teD 1 6 [kr P 100 [vA], sv P 80]]
#eval ("U3 merke krav, svar", merke u3 (.post P))

/-! U4 (punkt 9): innsigelse på e-post, frafalt i et senere brev, så registrert -/
def u4 := start 100 [vA] ++ [bh 2 12 [godkj, sv P 100, .iTide vA .alle], bhD 3 5 [.forSent vA .alle]]
#eval ("U4", merke u4 (.varsel vA P), sum u4)

/-! U5 (punkt 9/vi): registrert gjentakelse av en innsigelse som er med -/
def u5 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 100, .forSent vA .alle], bhD 3 12 [.forSent vA .alle]]
#eval ("U5 merke", merke u5 (.varsel vA P))
def u5b := u5 ++ [bh 4 14 [.frafaller 3 .alle]]
#eval ("U5b etter frafall av dokumentet", merke u5b (.varsel vA P), (ut u5b P).aapne, sum u5b)
def u5c := u5 ++ [bh 4 14 [.iTide vA .alle]]
#eval ("U5c kom i tide", (ut u5c P).aapne, sum u5c)

/-! U6 (punkt 8): byggherren frafaller bare innsigelsen i en e-post som også har et svar -/
def u6 := start 100 [vA] ++ [bh 2 3 [godkj], bhD 3 5 [sv P 80, .forSent vA .alle], bh 4 7 [.frafaller 3 (.bare [P])]]
#eval ("U6 merke svar, innsigelse", merke u6 (.post P), merke u6 (.varsel vA P))
#eval ("U6 godtar 80", sum (u6 ++ [te 5 8 [.godtarRegistrert P 3 ⟨.sum 100, [vA]⟩ [[]]]]))
def u6b := [teD 1 5 [.paaberoper [], kr P 100 [vA]], te 2 7 [.frafaller 1 (.bare [P])]]
#eval ("U6b merke påberopelsen", merke u6b .forholdet)

/-! U7 (punkt 8, 22): godtar beløpet i en e-post som også har en innsigelse -/
def u7 := start 100 [vG] ++ [bh 2 3 [godkj], bhD 3 5 [.svarer P none (to vG 30 80), .forSent vG .alle], te 4 8 [.godtarRegistrert P 3 ⟨.sum 100, [vG]⟩ [[]]]]
#eval ("U7", (ut u7 P).aapne, sum u7, merke u7 (.varsel vG P))

/-! U8 (punkt 11, 21): godtok det laveste beløpet, så frafaller byggherren, og svaret er hele kravet -/
def u8 := start 100 [vG] ++ [bh 2 5 [godkj, .svarer P none (to vG 60 100), .forSent vG .alle], te 3 7 [.godtarOmVarselet vG .alle none, .godtar P [[vG]]]]
#eval ("U8 før", sum u8)
def u8b := u8 ++ [bh 4 9 [.iTide vG .alle]]
#eval ("U8 etter", (ut u8b P).sammenfall, sum u8b)

/-! U9 (punkt 18, 19): kort brev bytter varsel, og byggherren svarer uten å nevne det nye varselet -/
def u9 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 100, .forSent vA .alle], te 3 7 [.viserTil P [vB]], bh 4 9 [sv P 100]]
#eval ("U9", (ut u9 P).aapne, sum u9)

/-! U10 (punkt 18): henvisningen er borte når totalentreprenøren godtar beløpet etterpå -/
def u10 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 80, .forSent vA .alle], te 3 7 [.viserTil P [vB], .godtar P [[]]], bh 4 9 [.iTide vB .alle, sv P 80], te 5 10 [.godtar P [[]]]]
def u10b := start 100 [vA] ++ [bh 2 5 [godkj, sv P 80, .forSent vA .alle], te 3 7 [.godtar P [[]], .viserTil P [vB]], bh 4 9 [.iTide vB .alle, sv P 80], te 5 10 [.godtar P [[]]]]
#eval ("U10 henviser, godtar / godtar, henviser", sum u10, sum u10b)

/-! U11 (punkt 18): ny versjon bytter til et varsel som ikke sier hva det gjelder -/
def u11 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 100, .forSent vA .alle], te 3 7 [kr P 100 [vU]], bh 4 9 [sv P 100]]
#eval ("U11", (ut u11 P).aapne, sum u11)

/-! U12 (punkt 22, viii): ny kravpost på et varsel med godtatt innsigelse, følgen tapt -/
def u12 := start 100 [vA] ++ [bh 2 5 [godkj, .forSent vA .alle], te 3 7 [.godtarOmVarselet vA .alle none], te 4 9 [kr Q 50 [vA]]]
#eval ("U12", (ut u12 Q).stilling, (ut u12 Q).godtatte, (ut u12 Q).sammenfall)

/-! U13 (punkt 19): totalentreprenøren godtar en registrert innsigelse som bare nevner P -/
def ab := [te 1 1 [.paaberoper [], kr P 100 [vA], kr Q 50 [vA]], bh 2 5 [godkj, sv P 100, sv Q 50]]
def u13 := ab ++ [bhD 3 7 [.forSent vA (.bare [P])], te 4 9 [.godtarOmVarselet vA (.bare [P]) (some 3)]]
def u13b := ab ++ [bh 3 7 [.forSent vA (.bare [P])], te 4 9 [.godtarOmVarselet vA (.bare [P]) none]]
#eval ("U13 dokument / brev", (ut u13 Q).uavklarte, sum u13, (ut u13b Q).uavklarte, sum u13b)

/-! U14 (punkt 13): byggherren godtar det registrerte trekket av påberopelsen, kravet er sendt på nytt i brev senere -/
def u14 := start 100 [vA] ++ [teD 2 5 [.trekkerPaaberopelsen], te 3 7 [kr P 120 [vA]], bh 4 9 [.godtarTrekket 2 none]]
#eval ("U14", (ut u14 P).stilling, (ut u14 P).forhold)

/-! U15 (punkt 14): påberopelsen trukket, så godtas en registrert godkjenning av forholdet -/
def u15 := start 100 [vA] ++ [te 2 5 [.trekkerPaaberopelsen], bhD 3 7 [godkj], te 4 9 [.godtarOmForholdet (some 3)]]
#eval ("U15", (ut u15 P).forhold)
/-! U16 (punkt 14): kravet sendt eller godtatt uten ny påberopelse -/
def u16 := start 100 [vA] ++ [bh 2 3 [godkj, sv P 80], te 3 5 [.trekkerPaaberopelsen], te 4 7 [.godtar P [[]]]]
#eval ("U16", (ut u16 P).stilling, (ut u16 P).forhold, sum u16)
#eval ("U16 påberopt på nytt etterpå", sum (u16 ++ [te 5 8 [.paaberoper []], bh 6 9 [godkj]]))

/-! U17 (punkt 11): hele kravposten godkjent, med åpen innsigelse -/
def u17 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 100, .forSent vA .alle]]
#eval ("U17", (ut u17 P).aapne, (ut u17 P).sammenfall, sum u17)
/-! U18 (punkt 22): bare innsigelsen godtatt, beløpet hvis den står er hele kravet -/
def u18 := start 100 [vG] ++ [bh 2 5 [godkj, .svarer P none (to vG 100 100), .forSent vG .alle], te 3 7 [.godtarOmVarselet vG .alle none]]
#eval ("U18", (ut u18 P).sammenfall, sum u18)
/-! U19 (punkt 9): kort brev om varselet etter et registrert krav -/
def u19 := start 100 [vA] ++ [teD 2 5 [kr P 120 [vA]], te 3 7 [.viserTil P [vB]]]
#eval ("U19", merke u19 (.post P), (ut (u19 ++ [bh 4 9 [.svarer P (some 2) (ja 120)]]) P).stilling)
/-! U20 (punkt 12): forholdet er en endringsordre, ingen svarer på forholdet -/
def u20 : List H := [te 1 1 [kr P 100 [vG]], bh 2 5 [sv P 100]]
#eval ("U20", (ut u20 P).forhold, sum u20)
/-! U21 (punkt 8): totalentreprenørens godtakelse på e-post, byggherren viser til den og svarer på nytt -/
def u21 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 80], teD 3 7 [.godtar P [[]]]]
#eval ("U21", merke u21 (.post P), sum u21)
/-! U22 (punkt 23): frafall alene i brev når kravposten er besvart -/
def u22 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 80, .forSent vA .alle], te 3 7 [.godtar P [[]]]]
#eval ("ii før, frafall alene, frafall med nytt svar", sum u22, sum (u22 ++ [bh 4 9 [.iTide vA .alle]]), sum (u22 ++ [bh 4 9 [.iTide vA .alle, sv P 80]]))
def u22o := start 100 [vA] ++ [bh 2 5 [godkj, sv P 80, .forSent vA .alle], bh 3 7 [.iTide vA .alle, sv P 80]]
#eval ("ii omvendt før/etter", sum u22o, sum (u22o ++ [te 4 9 [.godtar P [[]]]]))

/-! (i) -/
def i1 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 80], te 3 7 [.godtar P [[]]]]
#eval ("i", sum i1, sum (i1 ++ [bh 4 9 [sv P 80]]), sum (i1 ++ [bh 4 9 [sv P 80], te 5 10 [.godtar P [[]]]]))
/-! (iii) -/
def iii := [te 1 1 [.paaberoper [], kr P 100 [vA], kr Q 50 [vA]], bh 2 5 [godkj, sv Q 50], bh 3 7 [.forSent vA (.bare [P])]]
#eval ("iii", (ut iii Q).uavklarte, sum iii, sum (iii ++ [bh 4 9 [.iTide vA (.bare [Q])]]))
/-! (iv) -/
def iv := start 100 [vA] ++ [bhD 2 5 [sv P 80], bh 3 5 [godkj, sv P 60]]
def iv' := start 100 [vA] ++ [bh 3 5 [godkj, sv P 60], bhD 2 5 [sv P 80]]
def ivG : H := te 4 8 [.godtarRegistrert P 2 ⟨.sum 100, [vA]⟩ [[]]]
#eval ("iv registrert før/etter brevet: merke, sum", merke iv (.post P), sum (iv ++ [ivG]), merke iv' (.post P), sum (iv' ++ [ivG]))
#eval ("iv etter godtakelsen: merke, stilling", merke (iv' ++ [ivG]) (.post P), (ut (iv' ++ [ivG]) P).stilling)
/-! (v) -/
def v0 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 100, .forSent vA .alle]]
#eval ("v kort brev: før svar", (ut (v0 ++ [te 3 7 [.viserTil P [vB]]]) P).aapne, "i tide+svar", sum (v0 ++ [te 3 7 [.viserTil P [vB]], bh 4 9 [.iTide vB .alle, sv P 100]]))
#eval ("v ny versjon", (ut (v0 ++ [te 3 7 [kr P 100 [vB]]]) P).aapne, (ut (v0 ++ [te 3 7 [kr P 100 [vB]]]) P).stilling, sum (v0 ++ [te 3 7 [kr P 100 [vB]], bh 4 9 [sv P 100]]))
def v1 := start 100 [vA] ++ [te 3 7 [.viserTil P [vA, vB]], bh 4 9 [.iTide vA .alle]]
#eval ("v kort brev med to varsler, bare svar på det gamle", bygger (kjoer fasit v1).kjerne P)
/-! (vii) -/
def vii := start 100 [vA] ++ [bh 2 3 [godkj, sv P 80], bh 3 4 [sv P 60], te 4 5 [.trekker P], te 5 6 [.godtar P [[]]]]
#eval ("vii brev: siste svar", (ut vii P).stilling, sum vii)
def viid := start 100 [vA] ++ [bh 2 3 [godkj], bhD 3 4 [sv P 80], bhD 4 6 [sv P 60], te 5 7 [.trekker P], te 6 8 [.godtarRegistrert P 3 ⟨.sum 100, [vA]⟩ [[]]]]
#eval ("vii registrert, det eldste", sum viid, merke viid (.post P))
/-! 29 A -/
def a29 := start 500 [vA] ++ [bh 2 3 [godkj], bhD 3 12 [sv P 400], bhD 4 16 [sv P 350]]
#eval ("29A", sum (a29 ++ [te 5 18 [.godtarRegistrert P 3 ⟨.sum 500, [vA]⟩ [[]]]]), sum (a29 ++ [te 5 18 [.godtarRegistrert P 4 ⟨.sum 500, [vA]⟩ [[]]]]))
/-! punkt 20, eksemplet -/
def v4 : Varsel := ⟨10, .p33_4, true⟩
def v6 : Varsel := ⟨11, .p33_6_1, true⟩
def p20 := [te 1 1 [.paaberoper [], kr F 14 [v4, v6]], bh 2 5 [godkj, .svarer F none ⟨[([v4], .sum 0), ([v6], .sum 6), ([], .sum 14)]⟩, .forSent v4 .alle, .forSent v6 .alle]]
#eval ("p20 godtar 33.6.1 og 6 / 33.4 / ordre", (ut (p20 ++ [te 3 7 [.godtarOmVarselet v6 .alle none, .godtar F [[v6]]]]) F).sammenfall, (ut (p20 ++ [te 3 7 [.godtarOmVarselet v4 .alle none]]) F).sammenfall, fristen (kjoer fasit (p20 ++ [.ordre true [(F, 6)]])) F)
/-! punkt 12, 13, 15 -/
def p12 := start 300 [vA] ++ [bh 2 5 [.svarerForholdet none .avslaatt, sv P 250], te 3 7 [.godtar P [[]]]]
#eval ("p12", sum p12, sum (p12 ++ [bh 4 9 [godkj]]))
def p13 := start 100 [vA] ++ [te 2 10 [.trekker P]]
#eval ("p13 merke dag 9, 10, 11", merke (p13 ++ [teD 3 9 [kr P 90 [vA]]]) (.post P), merke (p13 ++ [teD 3 10 [kr P 90 [vA]]]) (.post P), merke (p13 ++ [teD 3 11 [kr P 90 [vA]]]) (.post P))
#eval ("p15 merke etter ordre", merke (start 100 [vA] ++ [teD 3 9 [kr P 90 [vA]], .ordre false []]) (.post P))
/-! U8c: frafallet er registrert, og totalentreprenøren godtar det (gyldig etter punkt 8 og 23) -/
def u8c := u8 ++ [bhD 4 9 [.iTide vG .alle], te 5 10 [.godtarOmVarselet vG .alle (some 4)]]
#eval ("U8c", (ut u8c P).aapne, (ut u8c P).godtatte, (ut u8c P).sammenfall, sum u8c)
/-! U8d: som punkt 23, med nytt svar i samme brev -/
#eval ("U8d", sum (u8 ++ [bh 4 9 [.iTide vG .alle, sv P 100]]))
/-! U23 (V3): ny versjon med det samme varselnummeret etter 33.6.1 -/
def u23 := [te 1 1 [.paaberoper [], kr F 10 [v6]], bh 2 5 [godkj, .forSent v6 .alle], te 3 7 [kr F 14 [v6]]]
#eval ("U23", (ut u23 F).aapne)
/-! U24 (V4): innsigelse etter 33.6.1 når svaret på forespørselen har begrunnede dager -/
def v2 : Varsel := ⟨12, .p33_6_2, true⟩
def u24 := [te 1 1 [.paaberoper [], kr F 10 [v2, v6]], bh 2 5 [godkj, .svarer F none (ja 10), .forSent v6 .alle]]
#eval ("U24", (ut u24 F).aapne, (ut u24 F).avklart fasit)
/-! U25 (V5): 34.1.2 godtatt tapt, kravet bygger også på et varsel etter 34.3.3 -/
def u25 := start 100 [vA, vG] ++ [bh 2 5 [godkj, .forSent vA .alle], te 3 7 [.godtarOmVarselet vA .alle none]]
#eval ("U25", (ut u25 P).sammenfall)
/-! Tidligere avvik -/
#eval ("F1", sum (start 100 [vA] ++ [bh 2 2 [godkj, sv P 100], te 3 3 [.trekkerPaaberopelsen], te 4 4 [.paaberoper []], bh 5 5 [godkj]]))
#eval ("F2", (ut (ab ++ [bh 3 10 [.forSent vA (.bare [P])], bh 4 20 [.forSent vA (.bare [Q])]]) P).aapne.length)
#eval ("F3 ubesvart krav", (ut (start 100 [vA] ++ [te 2 3 [.viserTil P [vB]], bh 3 4 [.forSent vB .alle]]) P).aapne)
#eval ("F7", (ut (ab ++ [bhD 3 3 [.forSent vA (.bare [P])], te 4 8 [kr Q 60 [vA]]]) Q).aapne)
#eval ("F17", (ut (start 100 [vG] ++ [bh 2 2 [godkj, .svarer P none ⟨[([], .form 1)]⟩, .forSent vG .alle], te 3 3 [.godtar P [[]], .godtarOmVarselet vG .alle none]]) P).sammenfall)
#eval ("T2", (ut (start 100 [vA] ++ [bh 2 2 [.svarerForholdet none .paaleggetFrafalt], te 3 3 [.paaberoper []]]) P).forhold)
#eval ("T7 svar på erstattet versjon", merke (start 100 [vA] ++ [te 2 7 [kr P 120 [vA]], bhD 3 5 [sv P 100]]) (.post P))
#eval ("svar 20 A", merke (start 100 [vA] ++ [bh 2 4 [godkj], bh 3 12 [sv P 100], bhD 4 8 [.svarerForholdet none .avslaatt]]) .forholdet)
#eval ("N5 grunnen mangler, alle", (ut (start 100 [vU] ++ [bh 2 4 [godkj, sv P 100, .forSent vU .alle]]) P).uavklarte.length)
#eval ("V8", sum (start 100 [⟨20, .p34_4, true⟩] ++ [bh 2 4 [godkj, sv P 100, .forSent ⟨20, .p34_4, true⟩ .alle]]))
end Avvik
