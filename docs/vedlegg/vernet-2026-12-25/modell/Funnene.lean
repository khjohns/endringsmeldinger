import Eksempler

/-! # De ti funnene fra kontrollen av `5df8593` (8075282772)

Datoene er dagen i mars. Brev 1 påberoper forholdet, brev 2 varsler om stein, vinterarbeid og flom 1.3, og BH spør om dagene for stein i brev 3, 10.3.
Forløpene er de samme som i funnene, uten det TE ikke lenger sier (68 A). -/

namespace HeleBrev.Funnene
open Eksempler

def stein : Varsel := ⟨.p33_4, .brev 2, 1, 1⟩
def vinter : Varsel := ⟨.p33_4, .brev 2, 1, 2⟩
def flom : Varsel := ⟨.p33_4, .brev 2, 1, 3⟩
def epost (d : Nat) : Varsel := ⟨.p33_6_1, .dokument 1, d, 0⟩
/-- Dagene krevd i brev `nr`, etter 33.6.1. -/
def brevet (nr d : Nat) : Varsel := ⟨.p33_6_1, .brev nr, d, 0⟩
def start : List H := [te 1 1 paab, .brev ⟨2, 1, .te none ⟨none, none⟩ [(.p33_4, 1), (.p33_4, 2), (.p33_4, 3)] [], []⟩, spoer 3 10 stein]
def K (nr d n : Nat) (vs : List Varsel) (p : Option OmForholdet := none) : H := te nr d p none (some (.krever [⟨1, .sum n, vs, false⟩] []))
def bytter (nr d : Nat) (l : List (Varsel × Varsel)) : H := te nr d none none (some (.viserTil (l.map fun x => (1, x.1, x.2))))
def trekker (nr d : Nat) : H := te nr d (some .trekker)
def delt (s v : Nat) : Oppgjoer := .deler [(stein, s), (vinter, v)]
/-- Dagene kom for sent etter 33.6.1: `a` dager, ellers `b`. -/
def dagene361 (a b : Nat) : Option Svar := some [.hvis (.forSent .p33_6_1) (.sum a) (.alltid (.sum b))]
def svaret362 (a b : Oppgjoer) : Option Svar := some [.hvis (.forSent .p33_6_2 [stein]) a (.alltid b)]
/-- Sakene etter hverandre, der varslene følger med til den neste (59 B). -/
def saker (hs : List (List H)) : Sak := hs.foldl (fun s h => kjoer fasit h s.kjerne.arv) {}
/-- Hver hendelse før svaret tas imot, BH kan sende svaret, og TE får `n` dager når de godtar det. -/
def faar (hs : List (List H)) (s : Option Svar) (n : Nat) : Bool :=
  let foer := hs.dropLast
  let siste := hs.getLastD []
  let alt := siste ++ [bh 90 60 godkj none s, te 91 61 none none godta]
  (List.range hs.length).all (fun i => (List.range (hs.getD i []).length).all fun j =>
    decide (saker (hs.take i ++ [(hs.getD i []).take j]) ≠ saker (hs.take i ++ [(hs.getD i []).take (j + 1)]))) &&
  decide (saker (foer ++ [siste]) ≠ saker (foer ++ [siste ++ [bh 90 60 godkj none s]])) &&
  ((saker (foer ++ [alt])).kjerne.utfall fasit .frist).avklart == navngitt [(1, n)]
/-- Alt før den siste hendelsen tas imot, og den siste avvises. -/
def sisteAvvises (hs : List (List H)) : Bool :=
  let foer := hs.dropLast
  let siste := hs.getLastD []
  decide (saker (foer ++ [siste.dropLast]) = saker (foer ++ [siste])) &&
  (List.range (siste.length - 1)).all fun j => decide (saker (foer ++ [siste.take j]) ≠ saker (foer ++ [siste.take (j + 1)]))

/-! ## Nr. 1–7: BH kan alltid gjøre innsigelsen etter 33.6.1, og de fordeler dagene selv

I hvert av de seks første var feilen at et svar ble avvist eller godtatt etter hvor mange dager løsningen mente var vernet. Nå tas svaret imot i begge
forløpene. `dagene_kan_alltid_ha_kommet_for_sent` i `Bevis3.lean` sier det for alle forløp. -/

-- 1. Et bytte fram og tilbake endrer ikke hva BH kan svare.
def nr1 : List H := start ++ [K 4 15 14 [stein, vinter, epost 1], K 5 16 14 [stein, vinter, epost 1, ⟨.p33_6_2, .brev 4, 15, 3⟩]]
def nr1Byttet : List H := nr1 ++ [bytter 6 17 [(stein, flom), (epost 1, brevet 4 15)], bytter 7 18 [(flom, stein), (brevet 4 15, epost 1)]]
#guard faar [nr1] (dagene361 0 14) 0 && faar [nr1Byttet] (dagene361 0 14) 0
#guard (saker [nr1]).kjerne.spor = (saker [nr1Byttet]).kjerne.spor
-- 2. Et bytte i den gamle saken endrer ikke hva BH kan svare i den nye.
def nr2 (byttene : List H) : List (List H) :=
  [[te 1 1 paab, .brev ⟨2, 1, .te none ⟨none, none⟩ [(.p33_4, 1), (.p33_4, 2), (.p33_4, 3)] [], []⟩, K 3 4 5 [vinter, epost 1], spoer 4 10 stein,
    K 5 15 6 [stein]] ++ byttene ++ [trekker 8 18],
   [te 11 19 paab, bh 12 20 none none none [] (some flom.fraNySak), K 13 21 12 [stein.fraNySak, vinter.fraNySak, flom.fraNySak, epost 1, (brevet 5 15).fraNySak]]]
#guard faar (nr2 [bytter 6 16 [(stein, vinter)], bytter 7 17 [(vinter, stein)]]) (dagene361 1 12) 1 && faar (nr2 []) (dagene361 1 12) 1
-- 3. Dagene for vinterarbeid ble krevd før forespørselen. BH kan si at de kom for sent, også etter et bytte.
def nr3 (byttene : List H) : List H := start ++ [spoer 4 11 vinter, K 5 15 11 [stein, vinter, epost 1], K 6 16 6 [stein, brevet 5 15]] ++ byttene ++
  [K 9 19 5 [vinter, brevet 5 15]]
#guard faar [nr3 [bytter 7 17 [(stein, vinter)], bytter 8 18 [(vinter, stein)]]] (dagene361 0 5) 0 && faar [nr3 []] (dagene361 0 5) 0
-- 4. Et bytte etter 33.4 endrer ikke hva BH kan svare.
def nr4 : List H := start ++ [spoer 4 11 vinter, K 5 15 11 [stein, vinter], bytter 6 16 [(vinter, flom)], bytter 7 17 [(flom, vinter)], K 8 18 11 [stein, brevet 5 15, brevet 8 18]]
#guard faar [nr4] (dagene361 6 11) 6 && faar [nr4 ++ [bytter 9 19 [(stein, flom)]]] (dagene361 6 11) 6
-- 5. BH sier selv hva de godkjenner for hvert varsel. Begge fordelingene tas imot, og de er ikke lenger en feil: TE ser dem før de godtar.
def nr5 : List H := start ++ [K 4 15 11 [stein, vinter, epost 1]]
def mot1mars (a : Oppgjoer) : Option Svar := some [.hvis (.forSent .p33_6_1 [epost 1]) a (.alltid (delt 6 5))]
#guard faar [nr5] (mot1mars (delt 1 5)) 6 && faar [nr5] (mot1mars (delt 6 0)) 6
-- 6. Overlappende dager gir ikke vern for fire nye dager.
def nr6 : List H := start ++ [spoer 4 11 vinter, K 5 15 10 [stein, vinter], K 6 20 14 [stein, vinter, brevet 5 15, brevet 6 20]]
#guard faar [nr6] (dagene361 10 14) 10
-- 7. Innsigelsen om stein tar ikke dagene for vinterarbeid. BH fordeler begge tallene, så 0 og 4, ellers 10, avvises. Sier de 2 og 8, står 8.
def nr7 : List H := start ++ [spoer 4 11 vinter, K 5 15 10 [stein, vinter]]
#guard !faar [nr7] (svaret362 (delt 0 4) (.sum 10)) 4 && !faar [nr7] (svaret362 (delt 0 4) (delt 2 8)) 4 && faar [nr7] (svaret362 (delt 0 8) (delt 2 8)) 8

/-! ## Nr. 8: innsigelsen etter 33.6.2 gjelder ikke en frist TE aldri har sagt bygger på varselet BH spurte om (8075894632) -/

def nr8 (begrunner : List H) : List H := start ++ begrunner ++ [K 5 15 8 [vinter]]
def begrunnelsen : H := te 4 12 none none none [] [stein]
#guard !faar [nr8 [begrunnelsen]] (svaret362 (.sum 0) (.sum 8)) 0 && !faar [nr8 []] (svaret362 (.sum 0) (.sum 8)) 0
-- To frister som begge bygger på vinterarbeid: Ingen av dem kan settes ned av innsigelsen om stein.
def toFrister : List H := start ++ [te 5 15 none none (some (.krever [⟨1, .sum 8, [vinter], false⟩, ⟨2, .sum 3, [vinter], false⟩] []))]
#guard sisteAvvises [toFrister ++ [bh 6 28 none none (some [.hvis (.forSent .p33_6_2 [stein]) (.sum 0) (.alltid (.sum 8)), .alltid (.sum 3)])]]
-- Mener BH at dagene egentlig er for stein, sier de at varselet om vinterarbeid mangler. Bytter TE varselet, kan BH fortsatt gjøre innsigelsen.
#guard faar [nr8 []] (some [.hvis (.forSent .p33_4) (.sum 0) (.alltid (.sum 8))]) 0
#guard faar [start ++ [K 5 15 8 [stein], bytter 6 16 [(stein, vinter)]]] (svaret362 (.sum 0) (.sum 8)) 0
#guard faar [start ++ [K 5 15 8 [stein], K 6 16 8 [vinter, brevet 5 15]]] (svaret362 (.sum 0) (.sum 8)) 0

/-! ## 67 B: det løsningen viser -/

def vises (hs : List (List H)) : List (Nat × Option (Nat × List (Navn × Nat))) :=
  let K := (saker hs).kjerne
  (K.spor.frist.krav.getD []).flatMap fun p => (K.opplysningen p).map fun f => (f.spurt, f.svar.map fun s => (s.dato, s.dager))
-- BH ba om dagene 10.3, og TE svarte 15.3 med 10 dager. Det står også ved et senere krav og i den nye saken.
def ti : List H := start ++ [K 4 15 10 [stein]]
#guard vises [ti] = [(10, some (15, [(1, 10)]))] && vises [ti ++ [K 5 20 14 [stein, brevet 5 20]]] = [(10, some (15, [(1, 10)]))]
#guard vises [ti ++ [trekker 5 18], [K 11 40 10 [stein.fraNySak] paab]] = [(10, some (15, [(1, 10)]))]
-- Bygger ikke kravet på varselet BH spurte om, er det ikke noe å vise. En begrunnelse har ingen dager.
#guard vises [nr8 []] = [] && vises [start ++ [begrunnelsen, K 5 15 8 [stein]]] = [(10, some (12, []))]

/-! ## Nr. 9: datoen for et brev fra en annen sak -/

def nr9Foer : List (List H) := [start ++ [K 4 15 6 [stein], trekker 5 16], [K 11 21 6 [stein.fraNySak, (brevet 4 15).fraNySak] paab, trekker 12 22]]
/-- TE retter datoen for svarbrevet 15.3 til 1.3 i den stengte saken. -/
def nr9 : List (List H) := [nr9Foer.headD [], nr9Foer.getLastD [] ++ [bytter 13 23 [((brevet 4 15).fraNySak, (brevet 4 1).fraNySak)]]]
#guard sisteAvvises nr9
-- Et brev har datoen det ble sendt, også når TE viser til det i et nytt krav og i den tredje saken.
#guard sisteAvvises [nr9Foer.headD [], [K 11 21 6 [stein.fraNySak, (brevet 4 1).fraNySak] paab]]
#guard sisteAvvises (nr9Foer ++ [[K 21 25 6 [stein.fraNySak, (brevet 4 1).fraNySak] paab]])
#guard faar (nr9Foer ++ [[K 21 25 6 [stein.fraNySak, (brevet 4 15).fraNySak] paab]]) (dagene361 0 6) 0
-- Det gjelder også et brev fra en sak modellen ikke har. Datoen for et dokument kan rettes i den stengte saken.
def medEpost (v : Varsel) : List H := [K 11 21 6 [stein.fraNySak, v] paab, trekker 12 22]
#guard sisteAvvises [nr9Foer.headD [], medEpost ⟨.p33_6_1, .annenSak 77, 5, 0⟩ ++ [bytter 13 23 [(⟨.p33_6_1, .annenSak 77, 5, 0⟩, ⟨.p33_6_1, .annenSak 77, 4, 0⟩)]]]
#guard sisteAvvises [nr9Foer.headD [], [te 11 21 paab none (some (.krever [⟨1, .sum 6, [⟨.p33_4, .annenSak 77, 5, 1⟩], false⟩] [])), bytter 12 22 [(⟨.p33_4, .annenSak 77, 5, 1⟩, ⟨.p33_4, .annenSak 77, 4, 2⟩)]]]
#guard !sisteAvvises [nr9Foer.headD [], medEpost (epost 5) ++ [bytter 13 23 [(epost 5, epost 4)]]]

/-! ## Nr. 10: et dokument er ikke datert etter et krav som har bygd på det -/

def nr10Foer (senere : List H) : List H := start ++ [K 4 15 6 [stein, epost 1]] ++ senere ++ [trekker 6 21]
/-- Kravet 20.3 viser til svaret 15.3 i stedet for e-posten. -/
def kravet20 : List H := [K 5 20 6 [stein, brevet 4 15]]
#guard sisteAvvises [nr10Foer kravet20 ++ [bytter 7 22 [(epost 1, epost 19)]]] && sisteAvvises [nr10Foer [] ++ [bytter 7 22 [(epost 1, epost 19)]]]
-- Er den nye datoen ikke etter kravet 15.3, kan den rettes, med og uten kravet 20.3.
#guard !sisteAvvises [nr10Foer kravet20 ++ [bytter 7 22 [(epost 1, epost 15)]]] && !sisteAvvises [nr10Foer [] ++ [bytter 7 22 [(epost 1, epost 15)]]]
-- Det samme når datoen kommer i et nytt krav, for en annen frist eller i den nye saken.
#guard sisteAvvises [start ++ [K 4 15 6 [stein, epost 1], K 5 20 6 [stein, epost 19]]]
#guard sisteAvvises [start ++ [K 4 15 6 [stein, epost 1], te 5 20 none none (some (.krever [⟨1, .sum 6, [stein, brevet 4 15], false⟩, ⟨2, .sum 3, [vinter, epost 19], false⟩] []))]]
#guard sisteAvvises [nr10Foer [], [K 11 25 6 [stein.fraNySak, epost 19] paab]]
-- Og for varselet påberopelsen bygger på.
def e32_2 (d : Nat) : Varsel := ⟨.p32_2, .dokument 2, d, 0⟩
def paalegg (vs : List Varsel) : Option OmForholdet := paab 1 .paaleggFraByggherren vs
#guard sisteAvvises [[te 1 5 (paalegg [e32_2 2]), te 2 9 (paalegg [⟨.p32_2, .brev 2, 9, 0⟩]), te 3 10 (some (.viserTil [(e32_2 2, e32_2 7)]))]]
#guard !sisteAvvises [[te 1 5 (paalegg [e32_2 2]), te 2 9 (paalegg [⟨.p32_2, .brev 2, 9, 0⟩]), te 3 10 (some (.viserTil [(e32_2 2, e32_2 4)]))]]

/-! ## V24, byttet av varsel: regelen som ligner på vernet

Kravet som står, er det samme i `a` og `b`, 8 dager for vinterarbeid, og BH spurte om stein. Hva BH kan svare, avhenger av hva TE har sagt før. -/

def kravet8 (nr d : Nat) : H := K nr d 8 [vinter]
-- a: TE har aldri sagt noe annet. BH kan ikke gjøre innsigelsen.
#guard !faar [start ++ [kravet8 5 20]] (svaret362 (.sum 0) (.sum 8)) 0
-- b: TE krevde først 14 dager for stein og vinterarbeid, og nå bare de 8 for vinterarbeid. BH kan ta alle de 8 med innsigelsen om stein.
def b8 : List H := start ++ [K 4 15 14 [stein, vinter], kravet8 5 20]
#guard faar [b8] (svaret362 (.sum 0) (.sum 8)) 0
-- c: Som b, men TE krever 14 dager for begge igjen. Nå står de 8 for vinterarbeid.
#guard !faar [b8 ++ [K 6 22 14 [stein, vinter]]] (svaret362 (delt 0 0) (delt 6 8)) 0 && faar [b8 ++ [K 6 22 14 [stein, vinter]]] (svaret362 (delt 0 8) (delt 6 8)) 8
-- d: TE bytter i korte brev, stein med flom og så vinterarbeid med stein. Dagene BH spurte om, heter nå flom, men innsigelsen tar dem som het vinterarbeid.
def d8 : List H := start ++ [K 4 15 14 [stein, vinter], bytter 5 16 [(stein, flom)], bytter 6 17 [(vinter, stein)]]
def flomOgStein (f s : Nat) : Oppgjoer := .deler [(flom, f), (stein, s)]
#guard faar [d8] (svaret362 (flomOgStein 6 0) (flomOgStein 6 8)) 6 && !faar [d8] (svaret362 (flomOgStein 0 8) (flomOgStein 6 8)) 8
-- e: Uten det siste byttet er det omvendt: Innsigelsen tar dagene for flom.
#guard faar [d8.dropLast] (svaret362 (.deler [(flom, 0), (vinter, 8)]) (.deler [(flom, 6), (vinter, 8)])) 8

/-! ## 63 A (VS-U151): forespørselen følger varselet, også når en endringsordre har stengt den gamle saken

BH ber om dagene for stein, TE svarer ikke, og BH sender en endringsordre uten dager. TE er uenig, starter en ny sak og krever 14 dager. -/

def medOrdren : List H := start ++ [eo false []]
#guard faar [medOrdren, [K 11 20 14 [stein.fraNySak] paab]] (some [.hvis (.forSent .p33_6_2 [stein.fraNySak]) (.sum 0) (.alltid (.sum 14))]) 0
#guard sisteAvvises [medOrdren, [te 11 20 paab, bh 12 21 none none none [] (some stein.fraNySak)]]
-- Krevde TE dager for stein i den gamle saken, kan BH ikke be om dem i den nye.
#guard sisteAvvises [[start.headD (eo true []), start.getD 1 (eo true []), K 3 5 6 [stein], trekker 4 6], [te 11 20 paab, bh 12 21 none none none [] (some stein.fraNySak)]]

/-! ## Forløpene over, til sammenligningen med kjernen

Hvert forløp er sakene etter hverandre. Hendelser som avvises, er med. -/

/-- BH svarer med `s`, og TE godtar. -/
def medSvar (h : List H) (s : Option Svar) : List H := h ++ [bh 90 60 godkj none s, te 91 61 none none godta]
def steinForSent (a b : Oppgjoer) : Option Svar := some [.hvis (.forSent .p33_6_2 [stein.fraNySak]) a (.alltid b)]
def nr2Svart (byttene : List H) : List (List H) := (nr2 byttene).dropLast ++ [medSvar ((nr2 byttene).getLastD []) (dagene361 1 12)]
def forloepene : List (String × List (List H)) := [
  ("nr1", [medSvar nr1 (dagene361 0 14)]), ("nr1-byttet", [medSvar nr1Byttet (dagene361 0 14)]),
  ("nr2", nr2Svart []), ("nr2-byttet", nr2Svart [bytter 6 16 [(stein, vinter)], bytter 7 17 [(vinter, stein)]]),
  ("nr3", [medSvar (nr3 []) (dagene361 0 5)]), ("nr3-byttet", [medSvar (nr3 [bytter 7 17 [(stein, vinter)], bytter 8 18 [(vinter, stein)]]) (dagene361 0 5)]),
  ("nr4", [medSvar nr4 (dagene361 6 11)]), ("nr4-byttet", [medSvar (nr4 ++ [bytter 9 19 [(stein, flom)]]) (dagene361 6 11)]),
  ("nr5-1-og-5", [medSvar nr5 (mot1mars (delt 1 5))]), ("nr5-6-og-0", [medSvar nr5 (mot1mars (delt 6 0))]),
  ("nr6", [medSvar nr6 (dagene361 10 14)]),
  ("nr7-udelt", [medSvar nr7 (svaret362 (delt 0 4) (.sum 10))]), ("nr7-delt", [medSvar nr7 (svaret362 (delt 0 4) (delt 2 8))]), ("nr7-riktig", [medSvar nr7 (svaret362 (delt 0 8) (delt 2 8))]),
  ("nr8-begrunnet", [medSvar (nr8 [begrunnelsen]) (svaret362 (.sum 0) (.sum 8))]), ("nr8-ubesvart", [medSvar (nr8 []) (svaret362 (.sum 0) (.sum 8))]),
  ("nr8-mangler", [medSvar (nr8 []) (some [.hvis (.forSent .p33_4) (.sum 0) (.alltid (.sum 8))])]),
  ("nr8-byttet", [medSvar (start ++ [K 5 15 8 [stein], bytter 6 16 [(stein, vinter)]]) (svaret362 (.sum 0) (.sum 8))]),
  ("nr8-nytt-krav", [medSvar (start ++ [K 5 15 8 [stein], K 6 16 8 [vinter, brevet 5 15]]) (svaret362 (.sum 0) (.sum 8))]),
  ("nr9", nr9 ++ [[K 21 25 6 [stein.fraNySak, (brevet 4 1).fraNySak] paab, K 22 25 6 [stein.fraNySak, (brevet 4 15).fraNySak] paab]]),
  ("nr9-dokument", [nr9Foer.headD [], medEpost (epost 5) ++ [bytter 13 23 [(epost 5, epost 4)]]]),
  ("nr10", [nr10Foer kravet20 ++ [bytter 7 22 [(epost 1, epost 19)], bytter 8 23 [(epost 1, epost 15)]], [K 11 25 6 [stein.fraNySak, epost 19] paab, K 12 25 6 [stein.fraNySak, epost 15] paab]]),
  ("nr10-ny-frist", [start ++ [K 4 15 6 [stein, epost 1], te 5 20 none none (some (.krever [⟨1, .sum 6, [stein, brevet 4 15], false⟩, ⟨2, .sum 3, [vinter, epost 19], false⟩] []))]]),
  ("nr10-paaberopelsen", [[te 1 5 (paalegg [e32_2 2]), te 2 9 (paalegg [⟨.p32_2, .brev 2, 9, 0⟩]), te 3 10 (some (.viserTil [(e32_2 2, e32_2 7)])), te 4 10 (some (.viserTil [(e32_2 2, e32_2 4)]))]]),
  ("vist-ved-senere-krav", [ti ++ [K 5 20 14 [stein, brevet 5 20]]]), ("vist-i-ny-sak", [ti ++ [trekker 5 18], medSvar [K 11 40 10 [stein.fraNySak] paab] (dagene361 4 10)]),
  ("63A-endringsordren", [medOrdren, [te 11 20 paab, bh 12 21 none none none [] (some stein.fraNySak), K 13 22 14 [stein.fraNySak], bh 14 23 none none (steinForSent (.sum 0) (.sum 14))]]),
  ("63A-krevd-foer", [[start.headD (eo true []), start.getD 1 (eo true []), K 3 5 6 [stein], trekker 4 6], [te 11 20 paab, bh 12 21 none none none [] (some stein.fraNySak)]]),
  ("V24-a", [medSvar (start ++ [kravet8 5 20]) (svaret362 (.sum 0) (.sum 8))]), ("V24-b", [medSvar b8 (svaret362 (.sum 0) (.sum 8))]),
  ("V24-c", [medSvar (b8 ++ [K 6 22 14 [stein, vinter]]) (svaret362 (delt 0 8) (delt 6 8))]), ("V24-d", [medSvar d8 (svaret362 (flomOgStein 6 0) (flomOgStein 6 8))])]

end HeleBrev.Funnene
