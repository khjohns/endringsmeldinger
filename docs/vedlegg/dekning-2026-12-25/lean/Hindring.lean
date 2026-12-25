import Eksempler
namespace Streng.Hindring
open Streng.Eksempler
def vis (h : List H) (p : Post) : String :=
  let u := Uf h p
  s!"åpne {u.aapne.map (·.nr)}, sammenfall {repr u.sammenfall}, uten forutsetninger {repr (u.avklart fasit)}"
/-- hindringen i kravet i brev 1 (som V3: hver versjon har sin egen) -/
def h1 : Varsel := ⟨101, .p33_1, true⟩
def h2 : Varsel := ⟨102, .p33_1, true⟩
def v334 : Varsel := ⟨11, .p33_4, true⟩
def v3361 : Varsel := ⟨13, .p33_6_1, true⟩
def krav1 : List H := [teBrev 1 1003 [paaberop, .krever D1 ⟨.sum 10, [v334, v3361, h1]⟩]]
def s1 : List H := krav1 ++ [bhBrev 2 1012 [ja, forSent h1, svarTo D1 [h1] 0 10]]
#eval IO.println ("svaret: " ++ vis s1 D1)
#eval IO.println ("TE godtar at det ikke var en hindring: " ++ vis (s1 ++ [teBrev 3 1014 [godtaInnsigelsen h1]]) D1)
#eval IO.println ("TE godtar 10 hvis hindret: " ++ vis (s1 ++ [teBrev 3 1014 [godta D1]]) D1)
#eval IO.println ("... og BH frafaller: " ++ vis (s1 ++ [teBrev 3 1014 [godta D1], bhBrev 4 1016 [iTide h1]]) D1)
#eval IO.println ("ny versjon, 12 dager: " ++ vis (s1 ++ [teBrev 3 1014 [.krever D1 ⟨.sum 12, [v334, v3361, h2]⟩]]) D1)
/-- KA-U78: 0 (33.4), 0 (33.1), 6 (33.6.1), 10 -/
def s4 : List H := krav1 ++ [bhBrev 2 1012 [ja, forSent v334, forSent h1, forSent v3361,
  .svarer D1 none ⟨[([v334, h1, v3361], .sum 0), ([h1, v3361], .sum 0), ([v3361], .sum 6), ([], .sum 10)]⟩]]
#eval IO.println ("fire lag: " ++ vis s4 D1)
#eval IO.println ("fire lag, varselet og hindringen frafalt, TE godtar 6: " ++ vis (s4 ++ [bhBrev 3 1014 [iTide v334, iTide h1], teBrev 4 1016 [godtaInnsigelsen v3361, .godtar D1 [[v3361]]]]) D1)
end Streng.Hindring
