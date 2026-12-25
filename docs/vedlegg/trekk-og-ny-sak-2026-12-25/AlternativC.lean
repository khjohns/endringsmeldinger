import Korte
open HeleBrev HeleBrev.Eksempler
/-! Alternativ C: bare trekket stenger. Hver regel som faller i B, virker fortsatt etter et godtatt avslag. -/
def C : Regler := { trekketStenger := true }
def sak (R : Regler) (h : List H) : Kjerne := (kjoer R h).kjerne
def avvises (R : Regler) (h : List H) (x : H) : Bool := decide (sak R h = sak R (h ++ [x]))
def frist : List H := [te 1 1 paab, bh 2 3 avslag none none [] true, te 3 5 (some .godtarAvslaget), te 4 7 paab]
#guard avvises C trukket (te 4 8 paab)
#guard avsluttet C (sak C (godtattAvslag ++ [bh 5 11 avslag])) && !avsluttet { C with nyttAvslagAapnerIkke := false } (sak { C with nyttAvslagAapnerIkke := false } (godtattAvslag ++ [bh 5 11 avslag]))
#guard !avvises C godtattAvslag (te 5 10 (some .trekker)) && avvises { C with avsluttetKanTrekkes := false } godtattAvslag (te 5 10 (some .trekker))
#guard !avvises C frist (bh 5 8 none none none [] true) && avvises { C with kanSpoerrePaaNytt := false } frist (bh 5 8 none none none [] true)
-- Varselet etter et godtatt avslag åpner fortsatt saken.
#guard !avsluttet C (sak C (godtattAvslag ++ [te 5 11 none none none [.p33_4]]))
#eval IO.println "C: alle fire virker"
