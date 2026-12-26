import Modell

/-! # Byggere og eksempler

Datoene er dagen i oktober 2026 når ikke annet står. Et høyere tall er dager etter 1. oktober. -/

namespace HeleBrev.Eksempler

abbrev H := Hendelse

/-- Som skjemaet: Mangler kravposten et varsel etter en bestemmelse TE må velge for, viser den til brevet selv. -/
def fyllUt (nr : Nat) (s : Slag) : Option Handling → Option Handling
  | some (.krever k tr v) => some (.krever (k.map fun p => { p with
      varsler := p.varsler ++ ((maaVelge fasit s p).filter fun q => p.varsler.all fun v => decide (v.punkt ≠ q)).map (⟨·, .brev nr, 0⟩) }) tr v)
  | h => h
def fyllUtForholdet (nr : Nat) : Option OmForholdet → Option OmForholdet
  | some (.paaberoper p) => some (.paaberoper (if p.grunn.erEndring && p.varsler.isEmpty then { p with varsler := [⟨.p32_2, .brev nr, 0⟩] } else p))
  | o => o

/-- Brevet med det TE sier om forholdet, vederlaget og fristen, varslene og forespørslene det svarer på. -/
def te (nr dato : Nat) (f : Option OmForholdet := none) (v fr : Option Handling := none) (vs : List Punkt := []) (svarer : List Sted := [])
    (datoer : List (Nat × Dato) := []) : H :=
  .brev ⟨nr, dato, .te (fyllUtForholdet nr f) ⟨fyllUt nr .vederlag v, fyllUt nr .frist fr⟩ (vs.map (·, 0)) svarer, datoer⟩
/-- Legger datoer TE oppgir for dokumenter, til brevet. -/
def H.med (h : H) (datoer : List (Nat × Dato)) : H := match h with
  | .brev b => .brev { b with datoer }
  | h => h
/-- Et kort brev som bare retter datoen for et dokument. -/
def retterDok (nr d n ny : Nat) : H := te nr d none none none [] [] [(n, ny)]
def eo (paaPapir : Bool) (dager : List (Navn × Nat)) : H := .ordre ⟨paaPapir, dager⟩
/-- `vs` er svar bare på varsler, og `spoer` er forespørselen etter 33.6.2. -/
def bh (nr dato : Nat) (f : Option (Tilfeller Standpunkt) := none) (v fr : Option Utfylling := none) (vs : List (Varsel × Bool) := [])
    (spoer : Bool := false) : H := .brev ⟨nr, dato, .bh f ⟨v, fr⟩ vs spoer, []⟩
def spoer (nr d : Nat) : H := bh nr d none none none [] true
def somDokument : H → H
  | .brev b => .dokument b
  | h => h

def paab (dato : Nat := 1) (g : Grunn := .sviktEllerAnnet) (vs : List Varsel := []) : Option OmForholdet := some (.paaberoper ⟨g, dato, vs⟩)
def paal (d : Nat := 1) : Option OmForholdet := paab d .paaleggFraByggherren
def godkj : Option (Tilfeller Standpunkt) := some (.alltid .godkjent)
def avslag : Option (Tilfeller Standpunkt) := some (.alltid .avslaatt)
def frafall : Option (Tilfeller Standpunkt) := some (.alltid .frafalt)
/-- Innsigelsen etter 32.2 mot varslene, og standpunktet ellers. -/
def forSent322 (ellers : Standpunkt) (mot : List Varsel := [⟨.p32_2, .brev 1, 0⟩]) (ja : Standpunkt := .avslaatt) : Option (Tilfeller Standpunkt) :=
  some (.hvis (.forSent .p32_2 mot) ja (.alltid ellers))
/-- Kravet med navn og tall. `viserTil` er varsler etter 33.4 eller 34.1.2 i et dokument eller i en annen sak. -/
def krev (ps : List (Navn × Nat)) (vs : List Varsel := []) (trekker : List Navn := []) (viserTil : List Varsel := []) : Option Handling :=
  some (.krever (ps.map fun (n, k) => ⟨n, .sum k, vs, false⟩) trekker { viserTil })
def krevForm (f : Form) (saerskilt : Bool := false) (vs : List Varsel := []) : Option Handling := some (.krever [⟨1, .form f, vs, saerskilt⟩] [])
def godta : Option Handling := some .godtar

/-- Kronene for hver kravpost, uten innsigelser og deler. `krevd` er kravet. -/
def kr (krevd godkjent : Nat) : Utfylt := { resten := .beloep [] [⟨[], krevd, godkjent, none⟩] }
def kroner (ns : List (Nat × Nat)) : Option Utfylling := some { poster := ns.map fun (k, g) => kr k g }
/-- Dagene for hver frist, uten innsigelser. -/
def dager (ns : List Nat) : Option Utfylling := some { poster := ns.map fun n => { resten := .dager none n } }
/-- Svaret på én frist: tallene hvis innsigelsene etter 33.4, 33.6.2 (om forespørslene `fs`) og 33.6.1 fører fram, og ellers `d`. `some none` er innsigelsen uten et tall. -/
def frist (i4 : Option (Option Nat)) (fs : List Nat) (i62 : Option Nat) (i61 : Option Nat) (d : Nat) (hindret : Bool := true) : Option Utfylling :=
  some { forSent := i4.isSome, svaretForSent := fs, ikkeHindret := !hindret, poster := [{ hvisForSent := i4.getD none, hvisSvaretForSent := i62, resten := .dager i61 d }] }
/-- Innsigelsen etter 34.1.2 mot én kravpost, uten et tall eller med ett, og ellers `g`. -/
def forSentEller (k g : Nat) (n : Option Nat := none) : Option Utfylling := some { forSent := true, poster := [{ kr k g with hvisForSent := n }] }
/-- Svaret på én kravpost uten beløp. -/
def formsvar (g : Option Form) (h : Option Form := none) (m m' : List Varsel := []) (i : Bool := false) (ord : Option Nat := none) (tilbud : Bool := false) (merknad : List Varsel := []) :
    Option Utfylling := some { forSent := i, poster := [{ hvisForSent := ord, resten := .form m m' g h, berOmTilbud := tilbud, merknad }] }

def sted (n : Nat) : Sted := .brev n
def kravetSelv (q : Punkt) (nr : Nat) : Varsel := ⟨q, .brev nr, 0⟩
def dok (q : Punkt) (n : Nat) : Varsel := ⟨q, .dokument n, 0⟩
def drift (g : Nat) : Varsel := ⟨.p34_1_3, .dokument g, g⟩

def navngitt (ps : List (Navn × Nat)) : Option (List (Navn × Oppgjoer)) := some (ps.map fun (n, k) => (n, .sum k))
def ved (h : List H) (a : Arv := {}) : SporUtfall := (kjoer fasit h a).kjerne.utfall fasit .vederlag
def fri (h : List H) (a : Arv := {}) : SporUtfall := (kjoer fasit h a).kjerne.utfall fasit .frist
def sm (h : List H) : Nat := summen fasit (kjoer fasit h).kjerne
def slutt (h : List H) : Bool := avsluttet fasit (kjoer fasit h).kjerne
/-- Hendelsene som avvises, nummerert fra 0. -/
def avvist (h : List H) (a : Arv := {}) : List Nat := (List.range h.length).filter fun i => decide (kjoer fasit (h.take i) a = kjoer fasit (h.take (i + 1)) a)
/-- Tallene i svaret på den første fristen eller kravposten, i rekkefølge. -/
def tallene (u : SporUtfall) : List Nat := match u.svar with
  | some (l :: _) => let rec gaa : Tilfeller Oppgjoer → List Nat | .alltid a => [a.tall] | .hvis _ a nei => a.tall :: gaa nei
    gaa l.svar
  | _ => []
/-- Det forrige saken gir den nye. -/
def arven (h : List H) (a : Arv := {}) : Arv := (kjoer fasit h a).kjerne.arv

/-! ## Forholdet, kravet og svaret -/

def e38 : List H := [te 1 1 paab (krev [(1, 500)]), bh 2 3 godkj]
-- S38 A: Et dokument endrer ikke utfallet, og kan ikke besvares i skjemaet.
#guard ved (e38 ++ [somDokument (bh 3 12 none (kroner [(500, 400)]))]) = ved e38
#guard avvist [te 1 1 paab, somDokument (te 2 2 none (krev [(1, 500)])), bh 3 5 none (kroner [(500, 500)])] = [2]
-- S39 A og 77 D: Innsigelsen er en del av svaret. Uten et tall er det 0, og ellers det BH skrev.
def e39 : List H := [te 1 1 paab (krev [(1, 500)]), bh 2 10 godkj (forSentEller 500 400)]
#guard (ved (e39 ++ [te 3 12 none godta])).avklart = navngitt [(1, 0)]
#guard (ved (e38 ++ [bh 3 10 none (forSentEller 500 400 (some 150)), te 4 12 none godta])).avklart = navngitt [(1, 150)]
#guard avvist (e38 ++ [bh 3 10 none (forSentEller 500 400 (some 450))]) = [2]
-- BH frafaller innsigelsen. Godkjenner de alt, er det sammenfall uten godtakelse.
#guard sm (e39 ++ [bh 3 12 none (kroner [(500, 400)]), te 4 14 none godta]) = 400
#guard sm (e39 ++ [bh 3 12 none (kroner [(500, 500)])]) = 500
-- S36 B: hele kravet og hele svaret.
def e36 : List H := [te 1 1 paab (krev [(1, 300), (2, 200)]), bh 2 5 godkj (kroner [(300, 300), (200, 100)])]
#guard sm (e36 ++ [te 3 7 none godta]) = 400
#guard avvist (e36 ++ [te 3 7 none (krev [(2, 250)])]) = [2]
-- KA-U92, S33 A og 59 B: avslaget godtas etter en ny påberopelse, og saken er stengt.
def avslaatt : List H := [te 1 1 paab (krev [(1, 300)]), bh 2 5 avslag (kroner [(300, 300)]), te 3 7 (paab 1)]
def godtattAvslag : List H := avslaatt ++ [te 4 9 (some .godtarAvslaget)]
#guard slutt godtattAvslag && decide ((ved godtattAvslag).krav = none)
#guard avvist (godtattAvslag ++ [bh 5 11 godkj, te 6 11 none (krev [(1, 300)]), te 7 11 paab, spoer 8 11, eo false []]) = [4, 5, 6, 7, 8]
-- S32 B og GR-U41: beløpene står når pålegget frafalles.
def e32 : List H := [te 1 1 paal (krev [(1, 300)]), bh 2 5 avslag (kroner [(300, 100)]), te 3 7 none godta]
#guard sm e32 = 0 && sm (e32 ++ [bh 4 9 frafall, te 5 11 paal]) = 100 && sm (e32 ++ [bh 4 9 frafall, bh 5 10 godkj, te 6 11 paal]) = 0
-- 24-11: Et krav TE har gitt opp, kommer ikke tilbake fordi BH svarer på nytt.
def oppgitt : List H := [te 1 1 paab (krev [(1, 300)]), bh 2 3 godkj (kroner [(300, 0)]), te 3 4 none godta, bh 4 6 none (kroner [(300, 300)])]
#guard sm oppgitt = 0 && sm (oppgitt ++ [te 5 8 none godta]) = 300
-- HF-U35 punkt 10: Godtar TE bare innsigelsen etter 32.2, er saken åpen.
def godtattInnsigelse (ellers : Standpunkt := .godkjent) : List H :=
  [te 1 1 paal (krev [(1, 300)]), bh 2 5 (forSent322 ellers) (kroner [(300, 300)]), te 3 7 (some .godtarAvslaget)]
#guard !slutt godtattInnsigelse && slutt (godtattInnsigelse .avslaatt) && decide ((ved godtattInnsigelse).krav = none)
-- P7: Endringsordren på papir er ikke et svar. Fra løsningen avklarer den forholdet.
def beggeKrav : List H := [te 1 1 paal (krev [(1, 520)]) (krev [(1, 14)])]
def avslaattMedTall : List H := beggeKrav ++ [bh 2 2 avslag (kroner [(520, 520)]) (dager [14])]
#guard sm (avslaattMedTall ++ [eo true [(1, 4)]]) = 0 && sm (avslaattMedTall ++ [eo false [(1, 4)]]) = 520
#guard fristen fasit (kjoer fasit (avslaattMedTall ++ [eo true [(1, 4)]])).kjerne = [(1, 4)]
-- P17 og MM-U59 punkt 10: Dagen korrigeres i et eget brev, og en stengt sak tar imot rettinger av datoer.
def e11 : List H := [te 1 5 paal (krev [(1, 300)]), bh 2 7 godkj (kroner [(300, 300)])]
#guard avvist (e11.take 1 ++ [te 2 8 (paal 3)]) = [1] && sm (e11 ++ [te 3 8 (some (.korrigererDatoen 3))]) = 300
#guard avvist (e11 ++ [te 3 8 (some (.korrigererDatoen 3)) (krev [(1, 350)])]) = [2]
def dok13 : Varsel := dok .p34_1_2 13
def vederlaget13 : List H := [te 1 1 paab, (te 2 5 none (krev [(1, 500)] [] [] [dok13])).med [(13, 2)]]
def stengt : List H := vederlaget13 ++ [bh 3 6 godkj (kroner [(500, 500)]), eo false [(1, 5)]]
#guard avvist (stengt ++ [retterDok 5 8 13 3, te 6 8 none none none [.p33_4]]) = [5]
#guard avvist (vederlaget13 ++ [te 3 6 none (some .trekker), retterDok 4 7 13 6]) = [3]

/-! ## 74 A: delene av et beløp, og 34.1.3 -/

-- En kravpost på 500 kr bygger på to varsler etter 34.1.3, med 300 og 200 kr. Det andre kom for sent, og BH godkjenner 50 kr av den delen.
def toDeler : List H := [(te 1 5 paab (some (.krever [⟨1, .sum 500, [drift 1, drift 2], true⟩] []))).med [(1, 1), (2, 1)]]
def delt (mot : List Varsel) (a b : Del) (i : Bool := false) (n : Option Nat := none) : Option Utfylling := some { forSent := i, poster := [{ hvisForSent := n, resten := .beloep mot [a, b] }] }
def del1 : Del := ⟨[drift 1], 300, 300, none⟩
def del2 : Del := ⟨[drift 2], 200, 200, some 50⟩
#guard sm (toDeler ++ [bh 2 7 godkj (delt [drift 2] del1 del2), te 3 9 none godta]) = 350
#guard tallene (ved (toDeler ++ [bh 2 7 godkj (delt [drift 2] del1 del2 true)])) = [0, 350, 500]
-- Avvises: Delene er ikke hele kravet, det begrensede tallet er høyere, delen uten innsigelsen har et begrenset tall, og ingen del har varselet.
#guard avvist (toDeler ++ [bh 2 7 godkj (delt [drift 2] { del1 with krevd := 290, godkjent := 290 } del2), bh 3 7 godkj (delt [drift 2] del1 { del2 with begrenset := some 201 }),
  bh 4 7 godkj (delt [drift 2] { del1 with begrenset := some 0 } del2), bh 5 7 godkj (delt [drift 1, drift 2] { del1 with varsler := [] } del2)]) = [1, 2, 3, 4]

/-! ## 72 B, V30, V31, V33 og V38: kravposten uten beløp -/

def justert (s : Bool := false) : List H := [te 1 1 paab (krevForm .justerteEnhetspriser s)]
def j3 : List Varsel := [kravetSelv .p34_1_3 1]
def j33 : List Varsel := [kravetSelv .p34_3_3 1]
/-- Det det er sammenfall om når TE godtar svaret på den særskilte kravposten. -/
def godtar (u : Option Utfylling) : Option (List (Navn × Oppgjoer)) := (ved (justert true ++ [bh 2 3 godkj u, te 3 5 none godta])).avklart
#guard godtar (formsvar (some .justerteEnhetspriser) none j3 j33) = some [(1, .begrenset .justerteEnhetspriser [.p34_1_3, .p34_3_3])]
-- 72 B: Avslaget står foran innsigelsen etter 34.3.3, og resten er ikke sagt.
#guard godtar (formsvar (some .enhetspriser) none [] j33) = some [(1, .form .enhetspriser)]
#guard ((ved (justert ++ [bh 2 3 godkj (formsvar (some .enhetspriser) none [] j33)])).svar.map (·.map (·.svar))) =
  some [.hvis .ingenJustering (.form .enhetspriser) (.hvis (.forSent .p34_3_3 j33) (.begrenset .justerteEnhetspriser [.p34_3_3]) (.alltid .ikkeSagt))]
-- V30 og V38: enhetsprisene uten justering, og uten utgiftene som alt var påløpt.
#guard godtar (formsvar (some .enhetspriser) none j3) = some [(1, .begrenset .enhetspriser [.p34_1_3])]
-- V31 og V33: regningsarbeid først, uten utgiftene som alt var påløpt.
#guard godtar (formsvar (some .regning) (some .enhetspriser) j3) = some [(1, .begrenset .regning [.p34_1_3])]
-- 77 D: Kravposten er tapt, eller det BH beskriver med ord, står igjen av det de ellers sier.
#guard godtar (formsvar (some .enhetspriser) none j3 [] true) = some [(1, .tapt)]
#guard godtar (formsvar (some .enhetspriser) none j3 [] true (some 7)) = some [(1, .staarIgjen 7 (.begrenset .enhetspriser [.p34_1_3]))]
-- OV-U115 punkt 5a: Ber BH om tilbud, er det ikke sammenfall om kravposten, og de godtar ikke formen.
#guard godtar (formsvar (some .regning) none [] [] false none true) = some []
#guard avvist (justert ++ [bh 2 3 godkj (formsvar (some .justerteEnhetspriser) none [] [] false none true), bh 3 3 godkj (formsvar (some .regning) (some .enhetspriser) [] [] false none true)]) = [1, 2]
-- R2 og T8: Regningsarbeid besvares ikke med et beløp, og merknaden hindrer ikke sammenfall.
def regning : List H := [te 1 1 paab (krevForm .regning), bh 2 3 godkj]
#guard avvist (regning ++ [bh 3 5 none (kroner [(50, 50)])]) = [2]
#guard (ved (regning ++ [bh 3 5 none (formsvar (some .regning) none [] [] false none false [kravetSelv .p34_4 1])])).avklart = some [(1, .form .regning)]

/-! ## Varslene for seg (P16 og 76 D punkt 2) -/

def varslet : List H := [te 1 1 paab, te 2 1 none none none [.p34_1_2, .p33_4]]
def vs2 : Varsel := ⟨.p34_1_2, .brev 2, 0⟩
def v42 : Varsel := ⟨.p33_4, .brev 2, 0⟩
-- BH svarer for seg til et krav viser til varselet, og bare når de har eller har hatt en innsigelse mot det.
#guard avvist (varslet ++ [bh 3 5 none none none [(vs2, true)], bh 4 6 none none none [(vs2, false)], bh 5 6 none none none [(v42, false)]]) = [4]
#guard avvist (varslet ++ [te 3 20 none (krev [(1, 500)]), bh 4 21 none none none [(vs2, true)], bh 5 21 none none none [(v42, true)]]) = [3]
#guard avvist (varslet ++ [te 3 20 none (krev [(1, 500)]), bh 4 21 none (forSentEller 500 400), te 5 22 none (some .trekker), bh 6 23 none none none [(vs2, false)]]) = []
-- Kravet viser til alle varslene til og med kravet. Er det ingen, eller sier TE det, er kravet selv varselet.
def viser (h : List H) (a : Arv := {}) : List Varsel := (kjoer fasit h a).kjerne.kravetsVarsler.frist
#guard viser (varslet ++ [te 3 5 none none none [.p33_4], te 4 9 none none (krev [(1, 6)]), te 5 12 none none none [.p33_4]]) = [⟨.p33_4, .brev 2, 0⟩, ⟨.p33_4, .brev 3, 0⟩]
#guard viser [te 1 1 paab, te 2 9 none none (krev [(1, 6)])] = [⟨.p33_4, .brev 2, 0⟩]
#guard viser (varslet ++ [te 3 9 none none (some (.krever [⟨1, .sum 6, [], false⟩] [] { selv := true }))]) = [v42, ⟨.p33_4, .brev 3, 0⟩]
-- VS-U126 og VS-U127: Da varsler de ikke også for seg i det samme brevet.
#guard avvist (varslet ++ [te 3 9 none none (some (.krever [⟨1, .sum 6, [], false⟩] [] { selv := true })) [.p33_4]]) = [2]
-- Et varsel i et dokument, i kravet og i et kort brev etterpå. P17: Det kan ikke være senere enn kravet.
#guard viser [te 1 1 paab, (te 2 9 none none (krev [(1, 6)] [] [] [dok .p33_4 1])).med [(1, 4)]] = [dok .p33_4 1]
def kortBrev (nr d dag : Nat) : H := (te nr d none none (some (.viserTil [] [dok .p33_4 1]))).med [(1, dag)]
#guard avvist [te 1 1 paab, te 2 9 none none (krev [(1, 6)]), kortBrev 3 12 10] = [2]
#guard avvist [te 1 1 paab, te 2 9 none none (krev [(1, 6)]), kortBrev 3 12 4] = []

end HeleBrev.Eksempler
