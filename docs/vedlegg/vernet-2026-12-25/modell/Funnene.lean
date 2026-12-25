import Eksempler

/-! # Funnene fra Codex

Først de femten fra kontrollen av `a6670c0` (8076591018), så dem fra kontrollen av `5df8593` (8075282772) som fortsatt sier noe. Datoene er dagen i mars.
Der ikke annet er sagt, påberoper brev 1 forholdet, brev 2 varsler om stein, vinterarbeid og flom 1.3, og BH spør om dagene for stein i brev 3, 10.3. -/

namespace HeleBrev.Funnene
open Eksempler

def stein : Varsel := ⟨.p33_4, .brev 2, 1⟩
def vinter : Varsel := ⟨.p33_4, .brev 2, 2⟩
def flom : Varsel := ⟨.p33_4, .brev 2, 3⟩
def epost : Varsel := ⟨.p33_6_1, .dokument 1, 0⟩
/-- Dagene krevd i brev `nr`, etter 33.6.1. -/
def brevet (nr : Nat) : Varsel := ⟨.p33_6_1, .brev nr, 0⟩
def varsler : List H := [te 1 1 paab, .brev ⟨2, 1, .te none ⟨none, none⟩ [(.p33_4, 1), (.p33_4, 2), (.p33_4, 3)] [], {}⟩]
def start : List H := varsler ++ [spoer 3 10 stein]
def K (nr d n : Nat) (vs : List Varsel) (p : Option OmForholdet := none) : H := te nr d p none (some (.krever [⟨1, .sum n, vs, false⟩] []))
def bytter (nr d : Nat) (l : List (Varsel × Varsel)) : H := te nr d none none (some (.viserTil (l.map fun x => (1, x.1, x.2))))
def trekker (nr d : Nat) : H := te nr d (some .trekker)
def fordeler (d : List (Varsel × Nat)) : Oppgjoer := .deler d
def delt (s v : Nat) : Oppgjoer := .deler [(stein, s), (vinter, v)]
/-- Dagene kom for sent etter 33.6.1: `a` dager, ellers `b`. -/
def dagene361 (a b : Nat) : Option Svar := some [.hvis (.forSent .p33_6_1) (.sum a) (.alltid (.sum b))]
/-- Svaret om stein kom for sent etter 33.6.2: `a`, ellers `b`. -/
def svaret362 (a b : Oppgjoer) : Option Svar := some [.hvis (.forSent .p33_6_2 [stein]) a (.alltid b)]
/-- Sakene etter hverandre, der varslene følger med til den neste (59 B). -/
def saker (hs : List (List H)) : Sak := hs.foldl (fun s h => kjoer fasit h s.kjerne.arv) {}
/-- Hver hendelse tas imot. -/
def alleTas (hs : List (List H)) : Bool := (List.range hs.length).all fun i => (List.range (hs.getD i []).length).all fun j =>
  decide (saker (hs.take i ++ [(hs.getD i []).take j]) ≠ saker (hs.take i ++ [(hs.getD i []).take (j + 1)]))
/-- Alt før den siste hendelsen tas imot, og den siste avvises. -/
def sisteAvvises (hs : List (List H)) : Bool :=
  let foer := hs.dropLast
  let siste := hs.getLastD []
  decide (saker (foer ++ [siste.dropLast]) = saker (foer ++ [siste])) && alleTas (foer ++ [siste.dropLast])
/-- BH svarer med `s`, og TE godtar. -/
def medSvar (hs : List (List H)) (s : Option Svar) : List (List H) := hs.dropLast ++ [hs.getLastD [] ++ [bh 90 60 godkj none s, te 91 61 none none godta]]
/-- BH kan sende svaret, og TE får `ds` dager når de godtar det. -/
def faarDager (hs : List (List H)) (s : Option Svar) (ds : List (Navn × Nat)) : Bool :=
  alleTas (medSvar hs s) && ((saker (medSvar hs s)).kjerne.utfall fasit .frist).avklart == navngitt ds
def faar (hs : List (List H)) (s : Option Svar) (n : Nat) : Bool := faarDager hs s [(1, n)]
/-- Alt før svaret tas imot, og BH kan ikke sende det. -/
def kanIkkeSvare (hs : List (List H)) (s : Option Svar) : Bool := sisteAvvises (hs.dropLast ++ [hs.getLastD [] ++ [bh 90 60 godkj none s]])

/-! ## Funn 1–3: hva TE har byttet før, endrer ikke hva BH kan svare (71 B)

`historien_er_uten_betydning_for_svaret` i `Bevis3.lean` sier det for alle forløp. -/

-- 1. TE bytter stein til vinterarbeid og tilbake, trekker påberopelsen og krever åtte dager for vinterarbeid i en ny sak. De samme svarene tas imot med og uten
-- byttene. BH kan ikke ta alle dagene uten å si at de er for stein.
def f1 (byttene : List H) : List (List H) := [start ++ [K 4 15 6 [stein]] ++ byttene ++ [trekker 7 18], [K 11 21 8 [vinter] paab]]
def f1Byttene : List H := [bytter 5 16 [(stein, vinter)], bytter 6 17 [(vinter, stein)]]
#guard [f1 [], f1 f1Byttene].all fun h => kanIkkeSvare h (svaret362 (.sum 0) (.sum 8)) && faar h (svaret362 (delt 0 0) (delt 8 0)) 0 && faar h (svaret362 (delt 0 5) (delt 3 5)) 5
-- 2. Kravet bygger til slutt på flom og vinterarbeid, med og uten byttet fram og tilbake.
def f2 (byttene : List H) : List (List H) := [start ++ [K 4 15 11 [stein, flom]] ++ byttene ++ [bytter 7 18 [(flom, vinter)], bytter 8 19 [(stein, flom)]]]
def f2Svar (s f v s' f' v' : Nat) : Option Svar := svaret362 (fordeler [(stein, s), (flom, f), (vinter, v)]) (fordeler [(stein, s'), (flom, f'), (vinter, v')])
#guard (saker (f2 [])).kjerne.spor = (saker (f2 f1Byttene)).kjerne.spor
#guard [f2 [], f2 f1Byttene].all fun h => kanIkkeSvare h (svaret362 (.sum 0) (.sum 11)) && kanIkkeSvare h (f2Svar 0 0 5 0 6 5) && faar h (f2Svar 0 0 5 6 0 5) 5
-- 3. I et nytt krav er stein erstattet av flom. Vinterdagene står i alle svarene som tas imot, og det gjør de også når utskiftingen er et kort brev.
def f3Krav : List (List H) := [start ++ [K 4 15 11 [stein, vinter], K 5 20 11 [flom, vinter, brevet 4]]]
def f3Kort : List (List H) := [start ++ [K 4 15 11 [stein, vinter], bytter 5 20 [(stein, flom)]]]
#guard [f3Krav, f3Kort].all fun h => kanIkkeSvare h (svaret362 (.sum 0) (.sum 11)) && kanIkkeSvare h (f2Svar 0 6 0 0 6 5) && kanIkkeSvare h (f2Svar 0 0 5 0 6 5) &&
  faar h (f2Svar 0 0 5 6 0 5) 5

/-! ## Funn 4 og 5: fordelingen av dagene -/

-- 4. BH fordeler alle tallene, også det etter 33.4, som står før det etter 33.6.2.
def f4 : List (List H) := [start ++ [K 4 15 11 [stein, vinter]]]
def f4Svar (a : Oppgjoer) : Option Svar := some [.hvis (.forSent .p33_4 [stein]) a (.hvis (.forSent .p33_6_2 [stein]) (delt 0 5) (.alltid (delt 6 5)))]
#guard kanIkkeSvare f4 (f4Svar (.sum 5)) && faar f4 (f4Svar (delt 0 5)) 5
#guard kanIkkeSvare f4 (svaret362 (delt 0 5) (.sum 11))
-- 0 er 0 for hvert varsel, enten det er fordelt eller ikke. En fordeling som bare nevner det ene, avvises.
#guard faar f4 (svaret362 (.sum 0) (.sum 0)) 0 && faar f4 (svaret362 (delt 0 0) (.sum 0)) 0
#guard kanIkkeSvare f4 (svaret362 (fordeler [(stein, 0)]) (fordeler [(vinter, 0)]))
-- 5. Arbeidsvalget V27 står: Dagene for vinterarbeid kan gå ned i tallet etter 33.6.2 når en senere innsigelse også tar dem.
def f5 (mellom : Bool) : Option Svar := let siste : Tilfeller Oppgjoer := .alltid (delt 6 5)
  some [.hvis (.forSent .p33_6_2 [stein]) (delt 0 1) (if mellom then .hvis (.forSent .p33_6_1) (delt 4 1) siste else siste)]
#guard faar f4 (f5 true) 1 && kanIkkeSvare f4 (f5 false)
-- Med «ikke hindret» må det første tallet være 0, for intet tall kan være bedre for TE enn det neste (VS-U146 punkt 15).
#guard kanIkkeSvare f4 (some [.hvis (.forSent .p33_6_2 [stein]) (delt 0 5) (.hvis .ikkeHindret (.sum 0) (.alltid (delt 6 5)))])

/-! ## Funn 6 og 7: svaret på forespørselen -/

/-- Forespørslene slik løsningen viser dem: datoen BH spurte, og datoen og dagene i svaret. -/
def vises (hs : List (List H)) : List (Option Nat × Option (Nat × List (Navn × Nat))) :=
  (saker hs).kjerne.opplysningene.map fun f => (f.spurt, f.svar.map fun s => (s.dato, s.dager))
-- 6. TE krever dagene for vinterarbeid 5.3, og sier i et kort brev 15.3 at de er for stein. Svaret er brevet 15.3, ikke kravet fra før BH spurte.
def f6 (senere : List H) : List (List H) := [varsler ++ [K 3 5 8 [vinter], spoer 4 10 stein, bytter 5 15 [(vinter, stein)]] ++ senere]
#guard alleTas (f6 [K 6 20 10 [stein]]) && vises (f6 []) = [(some 10, some (15, [(1, 8)]))] && vises (f6 [K 6 20 10 [stein]]) = vises (f6 [])
#guard vises [varsler ++ [K 3 5 8 [vinter], spoer 4 10 stein, K 5 15 8 [stein]]] = vises (f6 [])
-- TE kan ikke i det samme brevet si at dagene ikke kan beregnes.
def f6Begrunnet : List (List H) := [varsler ++ [K 3 5 8 [vinter], spoer 4 10 stein, te 5 15 none none (some (.viserTil [(1, vinter, stein)])) [] [stein]]]
#guard sisteAvvises f6Begrunnet
-- 7. Et krav på 0 dager avvises, og hindrer derfor ikke BH i å spørre (HF-U35 punkt 5).
def f7Foer : List (List H) := [varsler ++ [K 3 5 0 [stein], spoer 4 10 stein]]
#guard !alleTas f7Foer && vises f7Foer = [(some 10, none)]
def f7 : List (List H) := [start ++ [K 4 15 0 [stein], K 5 16 6 [stein]]]
#guard vises f7 = [(some 10, some (16, [(1, 6)]))]

/-! ## Funn 8–11: datoene. Et dokument har én dato i saken, og et brev har dagen det ble sendt -/

def dok (n g : Nat) : Varsel := ⟨.p33_4, .dokument n, g⟩
-- 8. To rettinger av det samme dokumentet i ett brev avvises.
def f8Foer : List H := [te 1 1 paab, spoer 3 10 (dok 2 1), (K 4 15 6 [dok 2 1]).med [(2, 2)]]
#guard sisteAvvises [f8Foer ++ [te 5 16 none none none [] [] [(2, 3), (2, 4)]]]
#guard alleTas [f8Foer ++ [retterDok 5 16 2 3]]
-- 9. Rettingen gjelder dokumentet, for begge fristene og ved forespørselen.
def f9 : List H := [te 1 1 paab, spoer 3 10 (dok 2 1), (te 4 15 none none (some (.krever [⟨1, .sum 6, [dok 2 1], false⟩, ⟨2, .sum 3, [dok 2 1], false⟩] []))).med [(2, 2)], retterDok 5 16 2 3]
#guard alleTas [f9] && (saker [f9]).kjerne.varsleneVises.all fun x => x.2.any fun y => decide (y = (dok 2 1, some 3))
#guard faarDager [f9] (some [.alltid (.sum 6), .hvis (.forSent .p33_4 [dok 2 1]) (.sum 0) (.alltid (.sum 3))]) [(1, 6), (2, 0)]
-- 10. En retting til den samme datoen avvises, også i en avsluttet sak, og det gjør et bytte til det samme varselet.
def f10 (nr d ny : Nat) : List (List H) := [f8Foer ++ (if nr = 5 then [] else [trekker 5 16]) ++ [retterDok nr d 2 ny]]
#guard sisteAvvises (f10 5 16 2) && sisteAvvises (f10 6 17 2) && alleTas (f10 6 17 3)
#guard sisteAvvises [start ++ [K 4 15 6 [stein], bytter 5 16 [(stein, stein)]]] && sisteAvvises [start ++ [K 4 15 6 [stein], trekker 5 16, bytter 6 17 [(stein, stein)]]]
-- Punkt 17: Datoen kan ikke endres i et nytt krav, heller ikke når den er tidligere, og heller ikke i en ny sak.
def f17 : List (List H) := [f8Foer ++ [(K 5 20 8 [dok 2 1]).med [(2, 1)]]]
#guard sisteAvvises f17 && sisteAvvises [f8Foer ++ [trekker 5 16], [(K 11 20 8 [dok 2 1] paab).med [(2, 1)]]]
#guard alleTas [f8Foer ++ [trekker 5 16], [K 11 20 8 [dok 2 1] paab, retterDok 12 21 2 1]]
-- 11. En innsigelse og en begrunnelse viser til varselet, og brevet har den datoen det ble sendt. Partene kan ikke oppgi en annen.
def f11 : List (List H) := [start ++ [K 4 15 6 [stein], trekker 5 18], [K 11 21 6 [stein] paab]]
#guard faar f11 (svaret362 (.sum 0) (.sum 6)) 0 && (saker f11).kjerne.varsleneVises = [(1, [(stein, some 1), (brevet 11, some 21)])]

/-! ## Funn 12 og 13: forespørselen -/

-- 12. BH kan ikke spørre om et varsel som aldri ble sendt, heller ikke når brevet er fra en avsluttet sak.
def f12 (varslet : Bool) : List (List H) :=
  [[te 1 1 paab none none (if varslet then [.p33_4] else []), trekker 2 5], [te 11 8 paab, spoer 12 10 ⟨.p33_4, .brev 1, 0⟩]]
#guard sisteAvvises (f12 false) && alleTas (f12 true)
#guard sisteAvvises [[te 1 1 paab, spoer 2 10 ⟨.p33_4, .brev 1, 0⟩]]
-- 13. BH ba om dagene i en e-post 10.3, og TE viser til den i kravet. Løsningen viser den, men den er ikke et brev, så BH kan ikke gjøre innsigelsen etter 33.6.2.
def f13Krav (nr d n : Nat) (datoer : List (Nat × Nat)) : H :=
  te nr d none none (some (.krever [⟨1, .sum n, [stein], false⟩] [])) [] [] datoer [(7, stein)]
def f13 : List H := varsler ++ [f13Krav 3 15 6 [(7, 10)]]
#guard vises [f13] = [(some 10, some (15, [(1, 6)]))] && (saker [f13]).kjerne.opplysningene.map (·.sted) = [.dokument 7]
#guard vises [f13 ++ [f13Krav 4 20 8 [], retterDok 5 21 7 9]] = [(some 9, some (15, [(1, 6)]))]
#guard kanIkkeSvare [f13] (svaret362 (.sum 0) (.sum 6)) && faar [f13] (dagene361 2 6) 2
-- BH kan fortsatt be om dagene i et brev, men ikke etter at TE har krevd dem.
#guard sisteAvvises [f13 ++ [spoer 4 16 stein]]
-- Dokumentet må ha en dato, og kravet må bygge på varselet.
#guard sisteAvvises [varsler ++ [f13Krav 3 15 6 []]]
#guard sisteAvvises [varsler ++ [te 3 15 none none (some (.krever [⟨1, .sum 6, [vinter], false⟩] [])) [] [] [(7, 10)] [(7, stein)]]]

/-! ## Funn 14 og 15: kravet -/

def justertKrav (o : Oppgjoer) (vs : List Varsel) : H := te 2 15 none (some (.krever [⟨1, o, vs, false⟩] []))
def f14 : List (List H) := [[te 1 1 paal, justertKrav bareForstaatt []]]
#guard sisteAvvises f14 && alleTas [[te 1 1 paal, justertKrav (.form .justerteEnhetspriser) []]]
def f15 : List (List H) := [[te 1 1 paab, te 2 15 none none (krev [(1, 6)]) [.p33_4]]]
#guard sisteAvvises f15 && sisteAvvises [[te 1 1 paab none (krev [(1, 6)]) [.p33_4]]]
-- Et eget varsel om noe annet kan stå i det samme brevet.
#guard alleTas [[te 1 1 paab, te 2 15 none none (krev [(1, 6)]) [.p34_1_2]]]

/-! ## Fra kontrollen av `5df8593`: BH kan alltid gjøre innsigelsen etter 33.6.1, og de fordeler dagene selv (67 B og 68 A) -/

def nr1 : List H := start ++ [(K 4 15 14 [stein, vinter, epost]).med [(1, 1)], K 5 16 14 [stein, vinter, epost, brevet 4]]
def nr1Byttet : List H := nr1 ++ [bytter 6 17 [(stein, flom), (epost, brevet 5)], bytter 7 18 [(flom, stein), (brevet 5, epost)]]
#guard faar [nr1] (dagene361 0 14) 0 && faar [nr1Byttet] (dagene361 0 14) 0
def nr2 (byttene : List H) : List (List H) :=
  [varsler ++ [(K 3 4 5 [vinter, epost]).med [(1, 1)], spoer 4 10 stein, K 5 15 6 [stein]] ++ byttene ++ [trekker 8 18],
   [te 11 19 paab, bh 12 20 none none none [] (some flom), K 13 21 12 [stein, vinter, flom, epost, brevet 5]]]
#guard faar (nr2 f1Byttene) (dagene361 1 12) 1 && faar (nr2 []) (dagene361 1 12) 1
def nr5 : List H := start ++ [(K 4 15 11 [stein, vinter, epost]).med [(1, 1)]]
def mot1mars (a : Oppgjoer) : Option Svar := some [.hvis (.forSent .p33_6_1 [epost]) a (.alltid (delt 6 5))]
#guard faar [nr5] (mot1mars (delt 1 5)) 6 && faar [nr5] (mot1mars (delt 6 0)) 6
-- Innsigelsen om stein tar ikke dagene for vinterarbeid. BH fordeler begge tallene, så 0 og 4, ellers 10, avvises. Sier de 2 og 8, står 8.
def nr7 : List H := start ++ [spoer 4 11 vinter, K 5 15 10 [stein, vinter]]
#guard kanIkkeSvare [nr7] (svaret362 (delt 0 4) (.sum 10)) && kanIkkeSvare [nr7] (svaret362 (delt 0 4) (delt 2 8)) && faar [nr7] (svaret362 (delt 0 8) (delt 2 8)) 8
-- To frister som begge bygger på vinterarbeid. BH sier for hver av dem hvor mange dager de mener er for stein.
def toFrister : List H := start ++ [te 5 15 none none (some (.krever [⟨1, .sum 8, [vinter], false⟩, ⟨2, .sum 3, [vinter], false⟩] []))]
#guard faarDager [toFrister] (some [.hvis (.forSent .p33_6_2 [stein]) (delt 0 6) (.alltid (delt 2 6)), .alltid (.sum 3)]) [(1, 6), (2, 3)]
-- BH ba om dagene 10.3, og TE svarte 15.3 med 10 dager. Det står også ved et senere krav og i den nye saken. En begrunnelse har ingen dager.
def ti : List H := start ++ [K 4 15 10 [stein]]
#guard vises [ti] = [(some 10, some (15, [(1, 10)]))] && vises [ti ++ [K 5 20 14 [stein, brevet 5]]] = vises [ti]
#guard vises [ti ++ [trekker 5 18], [K 11 40 10 [stein] paab]] = vises [ti]
def begrunnelsen : H := te 4 12 none none none [] [stein]
#guard vises [start ++ [begrunnelsen, K 5 15 8 [stein]]] = [(some 10, some (12, []))]

/-! ### Et dokument er ikke datert etter noe krav eller noen påberopelse som har bygd på det (P17) -/

def nr10Foer (senere : List H) : List H := start ++ [(K 4 15 6 [stein, epost]).med [(1, 1)]] ++ senere ++ [trekker 6 21]
/-- Kravet 20.3 viser til svaret 15.3 i stedet for e-posten. -/
def kravet20 : List H := [K 5 20 6 [stein, brevet 4]]
#guard [kravet20, []].all fun k => sisteAvvises [nr10Foer k ++ [retterDok 7 22 1 19]] && alleTas [nr10Foer k ++ [retterDok 7 22 1 15]]
#guard sisteAvvises [nr10Foer [], [K 11 25 6 [stein, epost] paab, retterDok 12 26 1 19]]
def e32_2 : Varsel := ⟨.p32_2, .dokument 2, 0⟩
def paalegg (vs : List Varsel) : Option OmForholdet := paab 1 .paaleggFraByggherren vs
def medPaalegg (d : Nat) : List (List H) := [[(te 1 5 (paalegg [e32_2])).med [(2, 2)], te 2 9 (paalegg [⟨.p32_2, .brev 2, 0⟩]), retterDok 3 10 2 d]]
#guard sisteAvvises (medPaalegg 7) && alleTas (medPaalegg 4)

/-! ### 63 A (VS-U151): forespørselen følger varselet, også når en endringsordre har stengt den gamle saken

BH ber om dagene for stein, TE svarer ikke, og BH sender en endringsordre uten dager. TE er uenig, starter en ny sak og krever 14 dager. -/

def medOrdren : List H := start ++ [eo false []]
#guard faar [medOrdren, [K 11 20 14 [stein] paab]] (svaret362 (.sum 0) (.sum 14)) 0
#guard sisteAvvises [medOrdren, [te 11 20 paab, spoer 12 21 stein]]
-- Krevde TE dager for stein i den gamle saken, kan BH ikke be om dem i den nye.
def krevdFoer63 : List (List H) := [varsler ++ [K 3 5 6 [stein], trekker 4 6], [te 11 20 paab, spoer 12 21 stein]]
#guard sisteAvvises krevdFoer63

/-! ## Forløpene over, til sammenligningen med kjernen

Hvert forløp er sakene etter hverandre. Hendelser som avvises, er med. -/

/-- BH prøver hvert av svarene, og TE godtar det siste som tas imot. -/
def medSvarene (hs : List (List H)) (ss : List (Option Svar)) : List (List H) :=
  hs.dropLast ++ [hs.getLastD [] ++ ss.enum.map (fun (i, s) => bh (80 + i) 60 godkj none s) ++ [te 91 61 none none godta]]
def forloepene : List (String × List (List H)) :=
  let svar1 := [svaret362 (.sum 0) (.sum 8), svaret362 (delt 0 0) (delt 8 0), svaret362 (delt 0 5) (delt 3 5)]
  let svar2 := [svaret362 (.sum 0) (.sum 11), f2Svar 0 0 5 0 6 5, f2Svar 0 6 0 0 6 5, f2Svar 0 0 5 6 0 5]
  [("funn1", medSvarene (f1 []) svar1), ("funn1-byttet", medSvarene (f1 f1Byttene) svar1),
  ("funn2", medSvarene (f2 []) svar2), ("funn2-byttet", medSvarene (f2 f1Byttene) svar2),
  ("funn3-krav", medSvarene f3Krav svar2), ("funn3-kort", medSvarene f3Kort svar2),
  ("funn4", medSvarene f4 [f4Svar (.sum 5), svaret362 (fordeler [(stein, 0)]) (fordeler [(vinter, 0)]), svaret362 (.sum 0) (.sum 0), f4Svar (delt 0 5)]),
  ("funn5", medSvarene f4 [f5 false, f5 true]),
  ("funn6", f6 [K 6 20 10 [stein]]), ("funn6-begrunnet", f6Begrunnet), ("funn7-foer", f7Foer), ("funn7-etter", f7),
  ("funn8", [f8Foer ++ [te 5 16 none none none [] [] [(2, 3), (2, 4)], retterDok 6 16 2 3]]),
  ("funn9", medSvarene [f9] [some [.alltid (.sum 6), .hvis (.forSent .p33_4 [dok 2 1]) (.sum 0) (.alltid (.sum 3))]]),
  ("funn10", f10 5 16 2), ("funn10-avsluttet", f10 6 17 2), ("funn10-bytte", [start ++ [K 4 15 6 [stein], bytter 5 16 [(stein, stein)]]]), ("punkt17", f17),
  ("funn11", medSvarene f11 [svaret362 (.sum 0) (.sum 6)]), ("funn12", f12 false), ("funn12-varslet", f12 true),
  ("funn13", medSvarene [f13 ++ [f13Krav 4 20 6 [], retterDok 5 21 7 9]] [svaret362 (.sum 0) (.sum 6), dagene361 2 6]),
  ("funn14", f14), ("funn15", f15),
  ("nr1-byttet", medSvar [nr1Byttet] (dagene361 0 14)), ("nr2-byttet", medSvar (nr2 f1Byttene) (dagene361 1 12)),
  ("nr5", medSvarene [nr5] [mot1mars (delt 1 5), mot1mars (delt 6 0)]),
  ("nr7", medSvarene [nr7] [svaret362 (delt 0 4) (.sum 10), svaret362 (delt 0 4) (delt 2 8), svaret362 (delt 0 8) (delt 2 8)]),
  ("to-frister", medSvar [toFrister] (some [.hvis (.forSent .p33_6_2 [stein]) (delt 0 6) (.alltid (delt 2 6)), .alltid (.sum 3)])),
  ("nr10", [nr10Foer kravet20 ++ [retterDok 7 22 1 19, retterDok 8 23 1 15], [K 11 25 6 [stein, epost] paab, retterDok 12 26 1 19]]),
  ("nr10-paaberopelsen", medPaalegg 7),
  ("vist-ved-senere-krav", [ti ++ [K 5 20 14 [stein, brevet 5]]]), ("vist-i-ny-sak", medSvar [ti ++ [trekker 5 18], [K 11 40 10 [stein] paab]] (dagene361 4 10)),
  ("63A-endringsordren", medSvar [medOrdren, [te 11 20 paab, spoer 12 21 stein, K 13 22 14 [stein]]] (svaret362 (.sum 0) (.sum 14))),
  ("63A-krevd-foer", krevdFoer63),
  ("72B", [justert ++ [bh 2 3 godkj avslagOg3433, te 3 5 none godta]])]

end HeleBrev.Funnene
