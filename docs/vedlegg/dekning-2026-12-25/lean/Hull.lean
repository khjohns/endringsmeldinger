import Eksempler
/-! Forløp for hullene i dekningstabellen (#3498, del B), kjørt i modellen `1b40c27`. -/
namespace Streng.Hull
open Streng.Eksempler

def vis (h : List H) (p : Post) : String :=
  let u := Uf h p
  s!"forhold {repr u.forhold}, sammenfall {repr u.sammenfall}, uten forutsetninger {repr (u.avklart fasit)}, sum {summen fasit (K h) [P1, P2]}, fristen {repr (fristen (kjoer fasit h) p)}"

def frist334 : Varsel := ⟨11, .p33_4, true⟩
def start : List H := [teBrev 1 1003 [paaberop, .krever D1 ⟨.sum 10, [frist334]⟩], bhBrev 2 1005 [ja]]

-- D1 hindringen: «0 dager, ikke hindret, men 10 dager hvis den ble det»
#eval IO.println ("D1a ett tall, 10: " ++ vis (start ++ [bhBrev 3 1012 [svar D1 10]]) D1)
#eval IO.println ("D1b ett tall, 0: " ++ vis (start ++ [bhBrev 3 1012 [svar D1 0]]) D1)
#eval IO.println ("D1c to tall uten forutsetning: " ++ vis (start ++ [bhBrev 3 1012 [.svarer D1 none ⟨[([], .sum 0), ([], .sum 10)]⟩]]) D1)
#eval IO.println ("D1d TE godtar D1c: " ++ vis (start ++ [bhBrev 3 1012 [.svarer D1 none ⟨[([], .sum 0), ([], .sum 10)]⟩], teBrev 4 1014 [godta D1]]) D1)

-- D2 force majeure: 14 dager, men 0 kr
def fm : List H := [teBrev 1 1003 [paaberop, krev P1 300000, krev D1 14]]
#eval IO.println ("D2a forholdet godkjent, P1: " ++ vis (fm ++ [bhBrev 2 1012 [ja, svar P1 300000, svar D1 14]]) P1)
#eval IO.println ("D2b forholdet avslått, D1: " ++ vis (fm ++ [bhBrev 2 1012 [nei, svar P1 300000, svar D1 14]]) D1)

-- D3 frafall for utført arbeid
def fraf : List H := [teBrev 1 1003 [paaberop, krev P1 600000], bhBrev 2 1005 [nei, svar P1 600000]]
#eval IO.println ("D3a før frafallet: " ++ vis fraf P1)
#eval IO.println ("D3b etter frafallet: " ++ vis (fraf ++ [bhBrev 3 1012 [.svarerForholdet none .paaleggetFrafalt]]) P1)

-- D4 endringsordren og beløpet
def eo : List H := [teBrev 1 1003 [paaberop, krev P1 500000, krev D1 10], bhBrev 2 1005 [svar P1 400000, svar D1 10]]
#eval IO.println ("D4a før ordren: " ++ vis eo P1)
#eval IO.println ("D4b ordren er sendt: " ++ vis (eo ++ [.ordre false [(D1, 10)]]) P1)
#eval IO.println ("D4c dagene: " ++ vis (eo ++ [.ordre false [(D1, 10)]]) D1)

-- D6 to brev som krysser hverandre
def kryss : List H := [teBrev 1 1003 [paaberop, krev P1 500000], bhBrev 2 1005 [ja, svar P1 400000]]
#eval IO.println ("D6a godtakelsen skrevet før det nye svaret: " ++ vis (kryss ++ [bhBrev 3 1007 [svar P1 350000], teBrev 4 1007 [godta P1]]) P1)
#eval IO.println ("D6b svaret skrevet mot forrige krav: " ++ vis ([teBrev 1 1003 [paaberop, krev P1 500000], teBrev 2 1007 [krev P1 400000], bhBrev 3 1007 [ja, svar P1 400000]]) P1)

-- Svaret på forespørselen (33.6.2): innsigelsen etter 33.6.1 tas imot likevel
def v3362 : Varsel := ⟨12, .p33_6_2, true⟩
def v3361 : Varsel := ⟨13, .p33_6_1, true⟩
#eval IO.println ("V4: " ++ vis [teBrev 1 1003 [paaberop, .krever D1 ⟨.sum 10, [frist334, v3362, v3361]⟩], bhBrev 2 1005 [ja, forSent v3361, svarTo D1 [v3361] 6 10]] D1)
end Streng.Hull
