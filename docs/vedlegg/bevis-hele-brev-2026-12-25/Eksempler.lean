import Modell

/-! # Eksemplene i spørsmålene og svarene, kjørt i modellen

Datoene er dagen i oktober 2026. Et høyere tall er dager etter 1. oktober, så 32 er 1. november. -/

namespace HeleBrev.Eksempler

abbrev H := Hendelse
/-- Et svar på kravposten uten tilbud og merknad. -/
instance : Coe (Tilfeller Oppgjoer) Ledd := ⟨fun t => { svar := t }⟩

/-- Som skjemaet: Mangler kravposten et varsel etter en bestemmelse TE må velge for, viser den til brevet selv. -/
def fyllUt (nr dato : Nat) (s : Slag) : Option Handling → Option Handling
  | some (.krever k tr) => some (.krever (k.map fun p => { p with
      varsler := p.varsler ++ ((maaVelge fasit {} s p).filter fun q => p.varsler.all fun v => decide (v.punkt ≠ q)).map (⟨·, .brev nr, dato, 0⟩) }) tr)
  | h => h
def fyllUtForholdet (nr dato : Nat) : Option OmForholdet → Option OmForholdet
  | some (.paaberoper p) => some (.paaberoper (if p.grunn.erEndring && p.varsler.isEmpty then { p with varsler := [⟨.p32_2, .brev nr, dato, 0⟩] } else p))
  | o => o

/-- Brevet med det TE sier om forholdet, vederlaget og fristen. -/
def te (nr dato : Nat) (f : Option OmForholdet := none) (v fr : Option Handling := none) (vs : List Punkt := [])
    (begr : List Varsel := []) : H :=
  .brev ⟨nr, dato, .te (fyllUtForholdet nr dato f) ⟨fyllUt nr dato .vederlag v, fyllUt nr dato .frist fr⟩ (vs.map (·, 0)) begr, []⟩
/-- Endringsordren med dagene for fristene. -/
def eo (paaPapir : Bool) (dager : List (Navn × Nat)) : H := .ordre ⟨paaPapir, dager⟩
/-- `vs` er svar bare på varsler, og om BH har en innsigelse mot dem. -/
def bh (nr dato : Nat) (f : Option (Tilfeller Standpunkt) := none) (v fr : Option Svar := none) (vs : List (Varsel × Bool) := [])
    (spoer : Option Varsel := none) : H := .brev ⟨nr, dato, .bh f ⟨v, fr⟩ vs spoer, []⟩
def somDokument : H → H
  | .brev b => .dokument b
  | h => h

def paab (dato : Nat := 1) (g : Grunn := .sviktEllerAnnet) (vs : List Varsel := []) : Option OmForholdet :=
  some (.paaberoper ⟨g, dato, vs⟩)
def godkj : Option (Tilfeller Standpunkt) := some (.alltid .godkjent)
def avslag : Option (Tilfeller Standpunkt) := some (.alltid .avslaatt)
def frafall : Option (Tilfeller Standpunkt) := some (.alltid .frafalt)
/-- Kravpostene med navn og beløp. -/
def poster (ps : List (Navn × Nat)) (vs : List Varsel := []) : Krav := ps.map fun (n, k) => ⟨n, .sum k, vs, false, [], []⟩
def krev (ps : List (Navn × Nat)) (vs : List Varsel := []) (trekker : List Navn := []) : Option Handling :=
  some (.krever (poster ps vs) trekker)
/-- Ett tall for hver kravpost, uten innsigelser. -/
def tall (ns : List Nat) : Option Svar := some (ns.map fun n => .alltid (.sum n))
/-- Varselet etter 33.4 i det første brevet, og et krav som bygger på det. -/
def v334 : Varsel := ⟨.p33_4, .brev 1, 1, 0⟩
def krev4 (ps : List (Navn × Nat)) (vs : List Varsel := []) (trekker : List Navn := []) : Option Handling := krev ps (vs ++ [v334]) trekker
/-- Varselet er brevet kravet står i. -/
def kravetSelv (q : Punkt) (nr dato : Nat) : Varsel := ⟨q, .brev nr, dato, 0⟩
def godta : Option Handling := some .godtar

def navngitt (ps : List (Navn × Nat)) : Option (List (Navn × Oppgjoer)) := some (ps.map fun (n, k) => (n, .sum k))

def ved (h : List H) : SporUtfall := (kjoer fasit h).kjerne.utfall fasit .vederlag
def fri (h : List H) : SporUtfall := (kjoer fasit h).kjerne.utfall fasit .frist
def sm (h : List H) : Nat := summen fasit (kjoer fasit h).kjerne
def slutt (h : List H) : Bool := avsluttet fasit (kjoer fasit h).kjerne
/-- Hendelsene som avvises, nummerert fra 0. -/
def avvist (h : List H) : List Nat :=
  (List.range h.length).filter fun i => decide (kjoer fasit (h.take i) = kjoer fasit (h.take (i + 1)))

/-! ## S45 A: ett tall for hvert tilfelle -/

def tre : Option Svar :=
  some [.hvis (.forSent .p33_4) (.sum 0) (.hvis (.forSent .p33_6_1) (.sum 6) (.alltid (.sum 14)))]
def e45 : List H := [te 1 3 (paab) none (krev [(1, 14)]), bh 2 10 godkj none tre]
#guard avvist e45 = []
#guard (fri e45).avklart = none
#guard (fri (e45 ++ [te 3 12 none none godta])).avklart = navngitt [(1, 0)]
-- BH frafaller den første innsigelsen i et nytt svar, og TE godtar 6 dager.
def baredagene : Option Svar := some [.hvis (.forSent .p33_6_1) (.sum 6) (.alltid (.sum 14))]
#guard (fri (e45 ++ [bh 3 12 none none baredagene, te 4 14 none none godta])).avklart = navngitt [(1, 6)]
-- Endringsordren er det eneste som endrer fristen (L11).
#guard fristen fasit (kjoer fasit (e45 ++ [bh 3 12 none none baredagene, te 4 14 none none godta])).kjerne = []
#guard fristen fasit (kjoer fasit (e45 ++ [eo false [(1, 8)]])).kjerne = [(1, 8)]
-- Tall som motsier hverandre: 6 hvis også 33.4 fører fram, eller 15 av 14 dager.
#guard avvist [te 1 3 paab none (krev [(1, 14)]), bh 2 10 godkj none (some [.hvis (.forSent .p33_4) (.sum 6) (.alltid (.sum 14))])] = [1]
#guard avvist [te 1 3 paab none (krev [(1, 14)]), bh 2 10 godkj none (tall [15])] = [1]
#guard avvist [te 1 3 paab none (krev [(1, 14)]), bh 2 10 godkj none (some [.hvis (.forSent .p33_6_1) (.sum 14) (.alltid (.sum 6))])] = [1]

/-! ## S46 A og S35 A: datoene -/

def v (p : Punkt) (dato : Nat) : Varsel := ⟨p, .dokument 1, dato, 0⟩
-- Varselet 2.10 er sendt før pålegget ble mottatt 5.10.
#guard avvist [te 1 6 (paab 5 .paaleggFraByggherren [v .p32_2 2])] = []
-- En forskrift endres. TE blir klar over det 20.10 og varsler 22.10.
#guard avvist [te 1 22 (paab 20 .lovEllerGebyr)] = []
-- R10: TE varslet i en annen sak 3.10 og ble klar over dette forholdet 20.10. Varselet avvises ikke.
#guard avvist [te 1 22 (paab 20) none (krev [(1, 20)] [⟨.p33_4, .annenSak 7, 3, 0⟩])] = []
-- Et varsel som er datert etter brevet, avvises.
#guard avvist [te 1 22 (paab 20) none (krev [(1, 20)] [⟨.p33_4, .annenSak 7, 23, 0⟩])] = [0]

/-! ## S47 B: varselet og kravet besvares sammen -/

def varslet : List H := [te 1 1 paab, te 2 1 none none none [.p34_1_2]]
def vs2 : Varsel := ⟨.p34_1_2, .brev 2, 1, 0⟩
#guard avvist (varslet ++ [bh 3 5 none none none [(vs2, true)]]) = []
def e47 : List H := varslet ++ [te 3 20 none (krev [(1, 500)] [vs2])]
#guard avvist (e47 ++ [bh 4 21 none none none [(vs2, true)]]) = [3]
def forSentEller (n : Nat) : Option Svar := some [.hvis (.forSent .p34_1_2) (.sum 0) (.alltid (.sum n))]
#guard avvist (e47 ++ [bh 4 34 godkj (forSentEller 400)]) = []
-- L5: TE må si hvilket varsel kravposten bygger på.
def utenValg : H := .brev ⟨3, 20, .te none ⟨krev [(1, 500)], none⟩ [] [], []⟩
#guard avvist (varslet ++ [utenValg]) = [2]
#guard avvist (varslet ++ [te 3 20 none (krev [(1, 500)] [⟨.p34_1_2, .brev 3, 20, 0⟩])]) = []

/-! ## S38 A: noe sagt utenfor løsningen -/

def e38 : List H := [te 1 1 paab (krev [(1, 500)]), bh 2 3 godkj]
#guard ved (e38 ++ [somDokument (bh 3 12 none (tall [400]))]) = ved e38
#guard sm (e38 ++ [somDokument (bh 3 12 none (tall [400])), bh 4 14 none (tall [400]), te 5 16 none godta]) = 400
-- 38 b: et krav som bare er et dokument, kan ikke besvares i skjemaet.
#guard avvist [te 1 1 paab, somDokument (te 2 2 none (krev [(1, 500)])), bh 3 5 none (tall [500])] = [2]

/-! ## S39 A og S30 B: innsigelsen er en del av svaret -/

def e39 : List H := [te 1 1 paab (krev [(1, 500)]), bh 2 10 godkj (forSentEller 400)]
#guard sm (e39 ++ [te 3 12 none godta]) = 0
#guard (ved (e39 ++ [te 3 12 none godta])).avklart = navngitt [(1, 0)]
#guard (ved (e39 ++ [bh 3 12 none (tall [400])])).avklart = none
#guard sm (e39 ++ [bh 3 12 none (tall [400]), te 4 14 none godta]) = 400
-- BH frafaller innsigelsen og godkjenner alt. Da er det sammenfall uten godtakelse.
#guard sm (e39 ++ [bh 3 12 none (tall [500])]) = 500
#guard avvist (e39 ++ [bh 3 12 none (tall [500]), te 4 14 none godta]) = [3]
-- L4: TE sender kravet uendret på nytt. Det er ubesvart.
#guard (ved (e39 ++ [te 3 14 none (krev [(1, 500)])])).svar = none

/-! ## S36 B og 30: hele kravet og hele svaret -/

def e36 : List H := [te 1 1 paab (krev [(1, 300), (2, 200)]), bh 2 5 godkj (tall [300, 100])]
#guard (ved e36).sammenfall = none
#guard sm e36 = 0
#guard sm (e36 ++ [te 3 7 none godta]) = 400
#guard avvist (e36 ++ [te 3 7 none (krev [(2, 250)])]) = [2]
#guard sm (e36 ++ [te 3 7 none (krev [(2, 250)] [] [1]), bh 4 9 none (tall [250])]) = 250
#guard (ved (e36 ++ [te 3 7 none (krev [(1, 300), (2, 250)])])).svar = none

/-! ## S40 A og KA-U92: ikke et eldre svar, men et krav på det BH godkjente -/

def e40 : List H := [te 1 1 paab (krev [(1, 1200)]), bh 2 5 godkj (tall [400]), te 3 7 none (krev [(1, 1900)])]
#guard avvist (e40 ++ [te 4 9 none godta]) = [3]
#guard sm (e40 ++ [te 4 9 none (krev [(1, 400)])]) = 0
#guard sm (e40 ++ [te 4 9 none (krev [(1, 400)]), bh 5 11 none (tall [400])]) = 400
-- Forholdet: det siste avslaget kan godtas etter en ny påberopelse, og saken er avsluttet.
def avslaatt : List H := [te 1 1 paab (krev [(1, 300)]), bh 2 5 avslag (tall [300]), te 3 7 (paab 1)]
#guard sm avslaatt = 0
#guard (ved avslaatt).sammenfall = navngitt [(1, 300)]
def godtattAvslag : List H := avslaatt ++ [te 4 9 (some .godtarAvslaget)]
#guard avvist godtattAvslag = []
#guard slutt godtattAvslag
#guard (ved godtattAvslag).krav = none

/-! ## S33 A og L10: varselet fra en annen sak, og fra før et trekk -/

def ordre310 : Varsel := ⟨.p33_4, .annenSak 7, 3, 0⟩
#guard avvist [te 1 12 (paab 9 .paaleggFraByggherren) none (krev [(1, 20)] [ordre310])] = []
def trukket : List H := varslet ++ [te 3 5 (some .trekker)]
#guard slutt trukket
-- B: Den nye påberopelsen går i en ny sak, som viser til varselet fra den gamle med den samme datoen.
#guard avvist (trukket ++ [te 4 8 paab (krev [(1, 90)] [vs2])]) = [3]
#guard avvist [te 1 8 paab (krev [(1, 90)] [{ vs2 with sted := .annenSak 2 }])] = []

/-! ## S32 B: beløpene står når pålegget frafalles -/

def paal (d : Nat := 1) : Option OmForholdet := paab d .paaleggFraByggherren
def e32 : List H := [te 1 1 paal (krev [(1, 300)]), bh 2 5 avslag (tall [100]), te 3 7 none godta]
#guard sm e32 = 0
#guard sm (e32 ++ [bh 4 9 frafall]) = 100
-- Frafallet står etter en ny påberopelse, til BH avslår i et nytt svar (GR-U41).
#guard sm (e32 ++ [bh 4 9 frafall, te 5 11 paal]) = 100
#guard sm (e32 ++ [bh 4 9 frafall, te 5 11 paal, bh 6 12 avslag]) = 0

/-! ## L9: et eldre varsel når kravet er besvart -/

def e9 : List H := e39 ++ [te 3 12 none (some (.viserTil [(1, kravetSelv .p34_1_2 1 1, ⟨.p34_1_2, .dokument 5, 1, 0⟩)]))]
#guard avvist e9 = []
#guard ved e9 = ved e39
#guard sm (e9 ++ [bh 4 14 none (tall [500])]) = 500

/-! ## VS-U88: forespørselen etter 33.6.2 -/

def spurt : List H := [te 1 1 paab none none [.p33_4], bh 2 3 godkj none none [] v334]
/-- Innsigelsen etter `p`. Etter 33.6.2 gjelder den forespørselen om varselet i det første brevet. -/
def ettFor (p : Punkt) : Innsigelse := .forSent p (if p = .p33_6_2 then [v334] else [])
def sent (p : Punkt) (a b : Nat) : Option Svar := some [.hvis (ettFor p) (.sum a) (.alltid (.sum b))]
#guard avvist (spurt ++ [te 3 9 none none (krev4 [(1, 14)]), bh 4 11 none none (sent .p33_6_1 6 14)]) = [3]
#guard avvist (spurt ++ [te 3 9 none none (krev4 [(1, 14)]), bh 4 11 none none (sent .p33_6_2 0 14)]) = []
#guard avvist (spurt ++ [te 3 9 none none none [] [v334], te 4 20 none none (krev4 [(1, 14)]), bh 5 22 none none (sent .p33_6_1 6 14)]) = []
#guard avvist [te 1 1 paab none (krev4 [(1, 14)]), bh 2 3 none none none [] v334] = [1]

/-! ## B: en avsluttet sak er stengt -/

#guard avvist (godtattAvslag ++ [bh 5 11 godkj, bh 6 11 avslag, bh 7 11 frafall]) = [4, 5, 6]
#guard avvist (godtattAvslag ++ [te 5 11 none (krev [(1, 300)]), te 6 11 paab, te 7 11 none none none [.p33_4], te 8 11 (some .trekker), eo false []]) = [4, 5, 6, 7, 8]
#guard slutt (godtattAvslag ++ [bh 5 11 godkj])

/-! ## R12: vernet følger dagene i svaret på forespørselen -/

/-- BH spør 3.10, og TE krever 14 dager i brev 3 den 9.10. -/
def svarte : List H := spurt ++ [te 3 9 none none (krev4 [(1, 14)])]
def viser3 : List Varsel := [⟨.p33_6_1, .brev 3, 9, 0⟩]
-- TE sender de samme dagene på nytt og viser til svaret. BH kan ikke si at de kom for sent.
#guard avvist (svarte ++ [te 4 20 none none (krev4 [(1, 14)] viser3), bh 5 22 none none (sent .p33_6_1 6 14)]) = [4]
-- Uten henvisningen kan BH det.
#guard avvist (svarte ++ [te 4 20 none none (krev4 [(1, 14)]), bh 5 22 none none (sent .p33_6_1 6 14)]) = []
-- TE krever 20 dager. Innsigelsen gjelder bare de seks nye, og tallet kan ikke gå under 14.
#guard avvist (svarte ++ [te 4 20 none none (krev4 [(1, 20)] viser3), bh 5 22 none none (sent .p33_6_1 14 20)]) = []
#guard avvist (svarte ++ [te 4 20 none none (krev4 [(1, 20)] viser3), bh 5 22 none none (sent .p33_6_1 6 20)]) = [4]
-- Mener BH at bare 10 dager er riktig uansett, er 10 tallet i begge tilfellene.
#guard avvist (svarte ++ [te 4 20 none none (krev4 [(1, 20)] viser3), bh 5 22 none none (sent .p33_6_1 10 10)]) = []
-- Henvisningen kan også komme i et kort brev (L9).
#guard avvist (svarte ++ [te 4 20 none none (krev4 [(1, 14)]), te 5 21 none none (some (.viserTil [(1, kravetSelv .p33_6_1 4 20, ⟨.p33_6_1, .brev 3, 9, 0⟩)])),
  bh 6 22 none none (sent .p33_6_1 6 14)]) = [5]

/-! ## R2: regningsarbeid har ikke noe beløp å svare på -/

def regning : List H := [te 1 1 paab (some (.krever [⟨1, .form .regning, [], false, [], []⟩] [])), bh 2 3 godkj]
#guard avvist (regning ++ [bh 3 5 none (tall [50])]) = [2]
#guard (ved (regning ++ [bh 3 5 none (some [.alltid (.form .regning)])])).avklart = some [(1, .form .regning)]
#guard avvist (regning ++ [bh 3 5 none (some [.alltid (.form .enhetspriser)])]) = []
-- BH avslår kravposten.
#guard avvist (regning ++ [bh 3 5 none (tall [0])]) = []
-- At varselet etter 34.4 kom for sent, er en merknad uten et eget tall.
#guard avvist (regning ++ [bh 3 5 none (some [.hvis (.forSent .p34_4) (.sum 0) (.alltid (.form .regning))])]) = [2]

/-! ## De andre svarene -/

-- 49 B: Pålegget er godkjent, og TE kan likevel trekke påberopelsen. En endringsordre sperrer.
def godkjentPaal : List H := [te 1 1 paal (krev [(1, 300)]), bh 2 5 godkj]
#guard slutt (godkjentPaal ++ [te 3 7 (some .trekker)])
#guard avvist (godkjentPaal ++ [eo false [], te 3 7 (some .trekker)]) = [3]
-- 48 A: TE krever 600 000 kr, BH avslår forholdet og sier 600 000 kr hvis det gir rett. Så frafaller BH pålegget.
#guard sm [te 1 1 paal (krev [(1, 600)]), bh 2 5 avslag (tall [600]), bh 3 9 frafall] = 600
#guard sm [te 1 1 paal (krev [(1, 600)]), bh 2 5 avslag (tall [600]), bh 3 9 frafall, bh 4 12 none (tall [120])] = 0
-- 8 A: To kravposter bygger på det samme varselet, og BH gjør innsigelse mot det bare for den ene.
#guard avvist (varslet ++ [te 3 20 none (krev [(1, 300), (2, 200)] [vs2]),
  bh 4 22 godkj (some [.hvis (.forSent .p34_1_2) (.sum 0) (.alltid (.sum 300)), .alltid (.sum 200)])]) = []
-- 24-10c: TE godtar 400 000 kr 14.10, og BH svarer 300 000 kr 20.10. Det er ikke lenger sammenfall.
def godtatt400 : List H := e38 ++ [bh 3 12 none (tall [400]), te 4 14 none godta]
#guard sm godtatt400 = 400
#guard sm (godtatt400 ++ [bh 5 20 none (tall [300])]) = 0
-- R4: BH frafaller innsigelsen ved å gi 400 000 kr i en endringsordre.
#guard avvist (e39 ++ [eo false []]) = []
-- R6: Varslene om vederlaget og fristen står i det samme brevet som påberopelsen.
#guard (kjoer fasit [te 1 1 paab none none [.p33_4, .p34_1_2]]).kjerne.varslet = [⟨.p33_4, .brev 1, 1, 0⟩, ⟨.p34_1_2, .brev 1, 1, 0⟩]

/-! ## Funnene fra kontrollen av `2f8078f` -/

-- F1: TE godtar 0 av 300 000 kr. BH godkjenner så alt. Det er først sammenfall når TE godtar det.
def oppgitt : List H := [te 1 1 paab (krev [(1, 300)]), bh 2 3 godkj (tall [0]), te 3 4 none godta, bh 4 6 none (tall [300])]
#guard sm oppgitt = 0
#guard sm (oppgitt ++ [te 5 8 none godta]) = 300
-- F3 og F4: Endringsordren gir ett tall for hver frist og avklarer forholdet.
def beggeKrav : List H := [te 1 1 paal (krev [(1, 520)]) (krev [(1, 14)])]
#guard avvist (beggeKrav ++ [eo false [(1, 4), (1, 11)]]) = [1]
#guard sm (beggeKrav ++ [bh 2 2 none (tall [520]) (tall [14]), eo false [(1, 14)]]) = 520
-- F5: Fristen er dager.
#guard avvist [te 1 1 paab none (some (.krever [⟨1, .form .regning, [], false, [], []⟩] []))] = [0]
#guard avvist [te 1 1 paab none (krev [(1, 12)]), bh 2 3 godkj none (some [.alltid (.form .enhetspriser)])] = [1]
-- F6: Innsigelsen etter 34.3.3 gjelder justerte enhetspriser.
def justert : List H := [te 1 1 paab (some (.krever [⟨1, .form .justerteEnhetspriser, [], false, [], []⟩] []))]
/-- Enhetsprisene justeres bare slik BH måtte forstå (S56 a B). -/
def bareForstaatt : Oppgjoer := .begrenset .justerteEnhetspriser [.p34_3_3]
def for3433 : Option Svar := some [.hvis (.forSent .p34_3_3) bareForstaatt (.alltid (.form .justerteEnhetspriser))]
#guard avvist (justert ++ [bh 2 3 godkj for3433]) = []
#guard avvist (e38 ++ [bh 3 5 none (sent .p34_3_3 50 500)]) = [2]
#guard avvist (justert ++ [bh 2 3 godkj (tall [9000])]) = [1]
-- F7: Varselet står i det samme brevet som kravet. BH kan ikke svare bare på varselet.
#guard avvist [te 1 1 paab none (krev [(1, 8)]) [.p33_4], bh 2 3 none none none [(⟨.p33_4, .brev 1, 1, 0⟩, true)]] = [1]
#guard avvist [te 1 1 paab, te 2 2 none none none [.p33_4], te 3 4 none none (krev [(1, 8)] [⟨.p33_4, .brev 2, 1, 0⟩])] = [2]
-- F8: To grunner etter 34.3.3 i ett brev. BH kan svare på den ingen kravpost bygger på, og ulikt for hver grunn.
def toGrunner : List H := [te 1 1 paab, .brev ⟨2, 2, .te none ⟨none, none⟩ [(.p34_3_3, 1), (.p34_3_3, 2)] [], []⟩]
def grunnen (g : Nat) : Varsel := ⟨.p34_3_3, .brev 2, 2, g⟩
def bygger (gs : List Nat) : H := te 3 3 none (some (.krever [{ navn := 1, oppgjoer := .form .justerteEnhetspriser, varsler := gs.map grunnen }] []))
#guard avvist (toGrunner ++ [bygger [1], bh 4 4 none none none [(grunnen 2, true)]]) = []
#guard avvist (toGrunner ++ [bygger [1], bh 4 4 none none none [(grunnen 1, true)]]) = [3]
#guard avvist (toGrunner ++ [bygger [1, 2], bh 4 4 godkj (some [.hvis (.forSent .p34_3_3 [grunnen 1]) bareForstaatt (.alltid (.form .justerteEnhetspriser))])]) = []
#guard avvist (toGrunner ++ [bygger [1], te 4 5 none (some (.viserTil [(1, grunnen 2, grunnen 1)]))]) = [3]
#guard avvist (toGrunner ++ [bygger [1, 2], te 4 5 none (some (.viserTil [(1, grunnen 2, grunnen 1)]))]) = [3]
-- F9: Varselet om regningsarbeid for én kravpost krever ikke et valg for en annen.
#guard avvist [te 1 1 paab, te 2 2 none none none [.p34_4],
  te 3 4 none (some (.krever [⟨1, .form .regning, [⟨.p34_4, .brev 2, 2, 0⟩], false, [], []⟩, ⟨2, .sum 45, [], false, [], []⟩] []))] = []
-- F10: Henvisningen til svaret på forespørselen virker også under 33.6.2.
#guard avvist (svarte ++ [te 4 20 none none (krev4 [(1, 14)] [⟨.p33_6_2, .brev 3, 9, 2⟩]), bh 5 22 none none (sent .p33_6_1 6 14)]) = [4]
-- F12: Ett standpunkt om hindringen for hele kravet.
#guard avvist [te 1 1 paab none (krev [(1, 12), (2, 7)]),
  bh 2 2 godkj none (some [.hvis .ikkeHindret (.sum 0) (.alltid (.sum 12)), .alltid (.sum 7)])] = [1]
-- F14: Et annet forhold går i en ny sak.
#guard avvist [te 1 1 paab, te 2 3 paal] = [1]
-- F18: Påberopelsen bygger bare på varselet etter 32.2.
#guard avvist [te 1 1 (paab 1 .sviktEllerAnnet [v .p33_4 1])] = [0]
-- F19: Innsigelsen etter 34.1.3 for en kravpost uten beløp.
def saerskilt (o : Oppgjoer) (vs : List Varsel := []) : Option Handling := some (.krever [⟨1, o, vs, true, [], []⟩] [])
def for3413 (a b : Oppgjoer) : Option Svar := some [.hvis (.forSent .p34_1_3) a (.alltid b)]
def saerskiltRegning : List H := [te 1 1 paab (saerskilt (.form .regning)), bh 2 3 godkj]
#guard avvist (saerskiltRegning ++ [bh 3 5 none (for3413 (.begrenset .regning [.p34_1_3]) (.form .regning))]) = []
-- Begrensningen må sies (OV-U115 punkt 23).
#guard avvist (saerskiltRegning ++ [bh 3 5 none (for3413 (.form .regning) (.form .regning))]) = [2]
-- Den gjelder bare den særskilte kravposten.
#guard avvist (regning ++ [bh 3 5 none (for3413 (.begrenset .regning [.p34_1_3]) (.form .regning))]) = [2]

/-! ## Reglene modellen manglet mot den godkjente teksten (8069307736 og 8069043766) -/

-- VS-U88 punkt 6: TE krevde 10 dager på e-post 1.3, BH ba om dagene i et brev 3.3, og TE svarte 5.3 at de ble krevd 1.3.
def eposten (d : Nat) : Varsel := ⟨.p33_6_1, .dokument 1, d, 0⟩
def epost (d : Nat) : List Varsel := [eposten d]
def krevdFoer : List H := [te 1 1 paab none none [.p33_4], bh 2 3 godkj none none [] v334, te 3 5 none none (krev4 [(1, 10)] (epost 1))]
#guard avvist (krevdFoer ++ [bh 4 7 none none (sent .p33_6_1 6 10)]) = []
#guard avvist (krevdFoer.take 2 ++ [te 3 5 none none (krev4 [(1, 10)]), bh 4 7 none none (sent .p33_6_1 6 10)]) = [3]
-- Et senere krav som bare viser til svaret, er ikke en retting (S57 A).
#guard avvist (krevdFoer ++ [te 4 6 none none (krev4 [(1, 10)] [⟨.p33_6_1, .brev 3, 5, 0⟩]), bh 5 7 none none (sent .p33_6_1 6 10)]) = []
-- P9 og T6: TE må si hvilket varsel kravposten for nedsatt produktivitet bygger på.
def raattKrav (vs : List Varsel) : H := .brev ⟨2, 9, .te none ⟨some (.krever [⟨1, .sum 80, vs, true, [], []⟩] []), none⟩ [] [], []⟩
#guard avvist [te 1 1 paab, raattKrav [⟨.p34_1_2, .brev 1, 1, 0⟩]] = [1]
#guard avvist [te 1 1 paab, raattKrav [⟨.p34_1_2, .brev 1, 1, 0⟩, ⟨.p34_1_3, .dokument 3, 4, 1⟩]] = []
-- P16: BH har aldri hatt en innsigelse og vil svare bare på varselet etter 34.1.2.
#guard avvist (varslet ++ [bh 3 5 none none none [(vs2, false)]]) = [2]
#guard avvist (varslet ++ [bh 3 5 none none none [(vs2, true)], bh 4 6 none none none [(vs2, false)]]) = []
#guard avvist (toGrunner ++ [bh 3 5 none none none [(grunnen 1, false)]]) = []
-- P16: Kravet er trukket, og BH kan igjen svare bare på varselet. De har hatt innsigelsen i svaret på kravet.
#guard avvist (e47 ++ [bh 4 21 godkj (forSentEller 400), te 5 22 none (some .trekker), bh 6 23 none none none [(vs2, false)]]) = []
-- P17: TE krever 5.3 og bytter 9.3 til et varsel fra 7.3.
def bytter (d : Nat) : H := te 3 9 none (some (.viserTil [(1, kravetSelv .p34_1_2 2 5, ⟨.p34_1_2, .dokument 1, d, 0⟩)]))
#guard avvist [te 1 1 paab, te 2 5 none (krev [(1, 80)]), bytter 7] = [2]
#guard avvist [te 1 1 paab, te 2 5 none (krev [(1, 80)]), bytter 4] = []
-- P7: Endringsordren på papir er ikke et svar. BH har avslått forholdet og godkjent 520 000 kr hvis det gir rett.
def avslaattMedTall : List H := beggeKrav ++ [bh 2 2 avslag (tall [520]) (tall [14])]
#guard sm (avslaattMedTall ++ [eo true [(1, 4)]]) = 0
#guard fristen fasit (kjoer fasit (avslaattMedTall ++ [eo true [(1, 4)]])).kjerne = [(1, 4)]
#guard sm (avslaattMedTall ++ [eo false [(1, 4)]]) = 520
-- OV-U115 punkt 23: BH mener at arbeidet skal gjøres opp etter regning. For det tilfellet at TEs oppgjørsform gjelder, kom varselet for sent.
def omtvistet : Option Svar := some [.hvis .annenForm (.form .regning) (.hvis (.forSent .p34_3_3) bareForstaatt (.alltid (.form .justerteEnhetspriser)))]
#guard avvist (justert ++ [bh 2 3 godkj omtvistet]) = []
#guard (ved (justert ++ [bh 2 3 godkj omtvistet, te 3 5 none godta])).avklart = some [(1, .form .regning)]
#guard sm (justert ++ [bh 2 3 godkj omtvistet, te 3 5 none godta]) = 0
-- BH kan også nøye seg med å si hvilken form som gjelder (OV-U115 punkt 24), men da sier de ikke noe om varselet etter 34.3.3.
#guard avvist (justert ++ [bh 2 3 godkj (some [.alltid (.form .regning)])]) = []
#guard avvist (justert ++ [bh 2 3 godkj (some [.hvis (.forSent .p34_3_3) (.begrenset .regning [.p34_3_3]) (.alltid (.form .regning))])]) = [1]

/-! ## P15, S51 A og S56 a B: rekkefølgen, tilfellene og delene -/

def saerskiltJustert : List H := [te 1 1 paab (saerskilt (.form .justerteEnhetspriser))]
-- S56 a B: Oppgjørsformen gjelder i alle tilfellene, og innsigelsene begrenser den. TE godtar begge.
def beggeBegrenser (a b : Oppgjoer) : Option Svar := some [.hvis (.forSent .p34_1_3) a (.hvis (.forSent .p34_3_3) b (.alltid (.form .justerteEnhetspriser)))]
def ikkePaaloeptOgForstaatt : Oppgjoer := .begrenset .justerteEnhetspriser [.p34_1_3, .p34_3_3]
#guard (ved (saerskiltJustert ++ [bh 2 3 godkj (beggeBegrenser ikkePaaloeptOgForstaatt bareForstaatt), te 3 5 none godta])).avklart = some [(1, ikkePaaloeptOgForstaatt)]
-- BH oppgir aldri et beløp for justerte enhetspriser, heller ikke når varselet kom for sent eller for bare noen av grunnene (56 og 56 a).
#guard avvist (saerskiltJustert ++ [bh 2 3 godkj (beggeBegrenser (.sum 40) (.sum 80))]) = [1]
#guard avvist (saerskiltJustert ++ [bh 2 3 godkj (beggeBegrenser (.sum 40) bareForstaatt)]) = [1]
#guard avvist (justert ++ [bh 2 3 godkj (some [.hvis (.forSent .p34_3_3) (.sum 20) (.alltid (.form .justerteEnhetspriser))])]) = [1]
#guard avvist (toGrunner ++ [bygger [1, 2], bh 4 4 godkj (some [.hvis (.forSent .p34_3_3 [grunnen 1]) (.sum 20) (.alltid (.form .justerteEnhetspriser))])]) = [3]
-- De kan ikke avslå oppgjørsformen av den grunn, og de må si begrensningen. Den følger bare av en innsigelse.
#guard avvist (justert ++ [bh 2 3 godkj (some [.hvis (.forSent .p34_3_3) (.sum 0) (.alltid (.form .justerteEnhetspriser))])]) = [1]
#guard avvist (justert ++ [bh 2 3 godkj (some [.hvis (.forSent .p34_3_3) (.form .justerteEnhetspriser) (.alltid (.form .justerteEnhetspriser))])]) = [1]
#guard avvist (justert ++ [bh 2 3 godkj (some [.alltid bareForstaatt])]) = [1]
-- BH godkjenner eller avslår oppgjørsformen.
#guard avvist (justert ++ [bh 2 3 godkj (some [.alltid (.form .justerteEnhetspriser)])]) = []
#guard avvist (justert ++ [bh 2 3 godkj (tall [0])]) = []
-- S51 A, med et beløp: 0 kr hvis varselet etter 34.1.2 kom for sent, 80 000 kr hvis bare det etter 34.1.3 gjorde det, og ellers 100 000 kr.
def treTall (a b c : Nat) : Option Svar := some [.hvis (.forSent .p34_1_2) (.sum a) (.hvis (.forSent .p34_1_3) (.sum b) (.alltid (.sum c)))]
def saerskilt100 : List H := [te 1 1 paab (saerskilt (.sum 100))]
#guard sm (saerskilt100 ++ [bh 2 3 godkj (treTall 0 80 100), te 3 5 none godta]) = 0
#guard sm (saerskilt100 ++ [bh 2 3 godkj (for3413 (.sum 80) (.sum 100)), te 3 5 none godta]) = 80
#guard avvist (saerskilt100 ++ [bh 2 3 godkj (treTall 0 100 80)]) = [1]
-- 34.3.3 før 34.1.3 er feil rekkefølge.
def feilRekkefoelge : Option Svar := some [.hvis (.forSent .p34_3_3) (.begrenset .justerteEnhetspriser [.p34_3_3, .p34_1_3])
  (.hvis (.forSent .p34_1_3) (.begrenset .justerteEnhetspriser [.p34_1_3]) (.alltid (.form .justerteEnhetspriser)))]
#guard avvist (saerskiltJustert ++ [bh 2 3 godkj feilRekkefoelge]) = [1]
-- En kravpost på 500 000 kr bygger på to varsler etter 34.1.3, med 300 000 og 200 000 kr. BH mener at det andre kom for sent, og
-- godkjenner 50 000 kr av den delen. Delene legges sammen til 350 000 kr.
def drift (g : Nat) : Varsel := ⟨.p34_1_3, .dokument g, 1, g⟩
def toDeler : List H := [te 1 5 paab (saerskilt (.sum 500) [drift 1, drift 2])]
#guard sm (toDeler ++ [bh 2 7 godkj (some [.hvis (.forSent .p34_1_3 [drift 2]) (.sum 350) (.alltid (.sum 500))]), te 3 9 none godta]) = 350
#guard avvist (toDeler ++ [bh 2 7 godkj (some [.hvis (.forSent .p34_1_3 [drift 3]) (.sum 350) (.alltid (.sum 500))])]) = [1]
-- P9: TE bygger på et eldre varsel for 10 dager og kravet selv for 4 nye. BH mener at bare det nye kom for sent. Da er ikke alt tapt.
def toVarsler : List H := [te 1 5 paab none (krev [(1, 14)] [⟨.p33_4, .dokument 1, 2, 0⟩, ⟨.p33_4, .brev 1, 5, 0⟩])]
def bareDetNye : Option Svar := some [.hvis (.forSent .p33_4 [⟨.p33_4, .brev 1, 5, 0⟩]) (.sum 10) (.alltid (.sum 14))]
#guard avvist (toVarsler ++ [bh 2 7 godkj none bareDetNye]) = []
#guard avvist (toVarsler ++ [bh 2 7 godkj none (sent .p33_4 10 14)]) = [1]

/-! ## Svarene 52 og 53 -/

-- S52 A: 33.6.2 for sent gir 0 dager, og det gjør også «ikke hindret». Kom bare dagene for sent, er det 6, og ellers 14.
def hindringen : Option Svar := some [.hvis (ettFor .p33_6_2) (.sum 0) (.hvis .ikkeHindret (.sum 0) (.hvis (.forSent .p33_6_1) (.sum 6) (.alltid (.sum 14))))]
#guard avvist (spurt ++ [te 3 9 none none none [] [v334], te 4 20 none none (krev4 [(1, 14)]), bh 5 22 none none hindringen]) = []
#guard avvist [te 1 1 paab none (krev [(1, 14)]), bh 2 3 godkj none (some [.hvis (.forSent .p33_6_1) (.sum 6) (.hvis .ikkeHindret (.sum 0) (.alltid (.sum 14)))])] = [1]
-- S53 a: Et krevd beløp er over 0 kr.
#guard avvist [te 1 1 paab (krev [(1, 0)])] = [0]

/-! ## P11: et kort brev om varselet påberopelsen bygger på -/

def e11 : List H := [te 1 5 paal (krev [(1, 300)]), bh 2 7 godkj (tall [300])]
#guard sm (e11 ++ [te 3 9 (some (.viserTil [(kravetSelv .p32_2 1 5, ⟨.p32_2, .dokument 1, 3, 0⟩)]))]) = 300
#guard avvist (e11 ++ [te 3 9 (some (.viserTil [(kravetSelv .p32_2 1 5, ⟨.p32_2, .dokument 1, 6, 0⟩)]))]) = [2]
#guard sm (e11 ++ [te 3 9 paal]) = 0

/-! ## P8: begrunnelsen etter 33.6.2 er et varsel, og BH kan si at den kom for sent før kravet er sendt -/

#guard avvist (spurt ++ [te 3 9 none none none [] [v334], bh 4 11 none none none [(⟨.p33_6_2, .brev 3, 9, 2⟩, true)]]) = []
-- Når kravet er sendt, svarer de i svaret på kravet. Er kravet trukket, kan de frafalle innsigelsen for seg.
def foer3362 (i : Bool) (nr d : Nat) : H := bh nr d none none none [(⟨.p33_6_2, .brev 3, 9, 2⟩, i)]
#guard avvist (spurt ++ [te 3 9 none none none [] [v334], te 4 11 none none (krev4 [(1, 14)]), foer3362 true 5 12]) = [4]
#guard avvist (svarte ++ [bh 4 11 none none (sent .p33_6_2 0 14), foer3362 false 5 12, te 5 12 none none (some .trekker), foer3362 false 6 13]) = [4]

/-! ## Funnene fra kontrollen av `f6edfbd` (8071049931) -/

-- 1: TE oppga 2.10 for e-posten og retter det til 4.10. BH spurte 3.10. Da er dagene vernet, som om datoen var riktig fra starten.
def rettet : List H := [te 1 1 paab none none [.p33_4], bh 2 3 godkj none none [] v334, te 3 5 none none (krev4 [(1, 10)] (epost 2)),
  te 4 6 none none (some (.viserTil [(1, eposten 2, eposten 4)]))]
#guard avvist (rettet ++ [bh 5 7 none none (sent .p33_6_1 6 10)]) = [4]
#guard avvist (rettet.take 3 ++ [bh 5 7 none none (sent .p33_6_1 6 10)]) = []
-- 2: 10 av 14 dager er vernet. BH kan bare gjøre innsigelse mot varselet om de fire nye.
def svaret10 : Varsel := ⟨.p33_6_1, .brev 3, 5, 0⟩
def tiOgFire : List H := [te 1 1 paab none none [.p33_4], bh 2 3 godkj none none [] v334, te 3 5 none none (krev4 [(1, 10)]),
  te 4 6 none none (krev4 [(1, 14)] [svaret10, kravetSelv .p33_6_1 4 6])]
def sentBare (v : Varsel) : H := bh 5 7 none none (some [.hvis (.forSent .p33_6_1 [v]) (.sum 10) (.alltid (.sum 14))])
#guard avvist (tiOgFire ++ [sentBare svaret10]) = [4]
#guard avvist (tiOgFire ++ [sentBare (kravetSelv .p33_6_1 4 6)]) = []
-- 4: TE retter datoen for det ene varselet. Det andre står.
def dok13 (d : Nat) : Varsel := ⟨.p34_1_2, .dokument 13, d, 0⟩
def toVarsler500 : List H := [te 1 5 paab (krev [(1, 500)] [dok13 2, kravetSelv .p34_1_2 1 5]), te 2 6 none (some (.viserTil [(1, dok13 2, dok13 3)]))]
#guard sm (toVarsler500 ++ [bh 3 7 godkj (some [.hvis (.forSent .p34_1_2 [dok13 3]) (.sum 200) (.alltid (.sum 500))]), te 4 8 none godta]) = 200
-- 5: BH gjorde innsigelse mot dokumentet før TE rettet datoen. De kan frafalle den når kravet er trukket.
#guard avvist [te 1 1 paab, te 2 5 none (krev [(1, 500)] [dok13 2]), bh 3 6 none (forSentEller 500), te 4 7 none (some (.viserTil [(1, dok13 2, dok13 3)])),
  te 5 8 none (some .trekker), bh 6 9 none none none [(dok13 3, false)]] = []
-- OV-U115 punkt 23: Regningsarbeidet er ikke avslått fordi varselet etter 34.1.3 kom for sent.
#guard avvist (saerskiltRegning ++ [bh 3 5 none (for3413 (.sum 0) (.form .regning))]) = [2]
#guard avvist (saerskiltRegning ++ [bh 3 5 none (for3413 (.sum 0) (.sum 0))]) = []

/-! ## S57 A: dagene for en frist ble krevd før forespørselen -/

-- E-post 1.3 om ti dager, forespørselen 3.3, svaret 5.3 med opplysningen, og fire dager i svaret fra BH 7.3. Kravet 20.3 på tolv dager
-- viser bare til brevet 5.3.
def viser5 : List Varsel := [⟨.p33_6_1, .brev 3, 5, 0⟩]
def tolv : List H := krevdFoer ++ [bh 4 7 none none (sent .p33_6_1 4 10), te 5 20 none none (krev4 [(1, 12)] viser5)]
#guard avvist (tolv ++ [bh 6 22 none none (sent .p33_6_1 4 12)]) = []
-- TE retter datoen for e-posten i et kort brev, også når kravet som står, ikke nevner den. Da er de ti dagene vernet.
def retterEposten (nr d ny : Nat) : H := te nr d none none (some (.viserTil [(1, eposten 1, eposten ny)]))
#guard avvist (tolv ++ [retterEposten 6 21 4, bh 7 22 none none (sent .p33_6_1 4 12)]) = [6]
#guard avvist (tolv ++ [retterEposten 6 21 4, bh 7 22 none none (sent .p33_6_1 10 12)]) = []
-- Er den nye datoen også før forespørselen, er dagene fortsatt ikke vernet.
#guard avvist (tolv ++ [retterEposten 6 21 2, bh 7 22 none none (sent .p33_6_1 4 12)]) = []
-- Å bytte e-posten med svaret selv er ikke en retting, og heller ikke å trekke kravet.
#guard avvist (krevdFoer ++ [te 4 6 none none (some (.viserTil [(1, eposten 1, ⟨.p33_6_1, .brev 3, 5, 0⟩)])), bh 5 7 none none (sent .p33_6_1 4 10)]) = []
#guard avvist (krevdFoer ++ [te 4 6 none none (some .trekker), te 5 8 none none (krev4 [(1, 10)] viser5), bh 6 9 none none (sent .p33_6_1 4 10)]) = []
-- TE sier det først i et senere krav.
#guard avvist (svarte ++ [te 4 20 none none (krev4 [(1, 14)] (viser3 ++ epost 1)), te 5 21 none none (krev4 [(1, 14)] viser3),
  bh 6 22 none none (sent .p33_6_1 6 14)]) = []
-- Det gjelder bare den fristen. Dagene for den andre er vernet, også i et senere krav.
def toFrister (nr d : Nat) (a b : List Varsel) : H := te nr d none none (some (.krever [⟨1, .sum 10, a ++ [v334], false, [], []⟩, ⟨2, .sum 7, b ++ [v334], false, [], []⟩] []))
def forSentFor (a b : Bool) : Option Svar :=
  let ledd (sent : Bool) (n : Nat) : Ledd := if sent then .hvis (.forSent .p33_6_1) (.sum 4) (.alltid (.sum n)) else .alltid (.sum n)
  some [ledd a 10, ledd b 7]
def bareDenEne : List H := spurt ++ [toFrister 3 5 (epost 1) []]
#guard avvist (bareDenEne ++ [bh 4 7 none none (forSentFor true false)]) = []
#guard avvist (bareDenEne ++ [bh 4 7 none none (forSentFor false true)]) = [3]
#guard avvist (bareDenEne ++ [toFrister 4 6 viser5 viser5, bh 5 7 none none (forSentFor true false)]) = []
#guard avvist (bareDenEne ++ [toFrister 4 6 viser5 viser5, bh 5 7 none none (forSentFor false true)]) = [4]

/-! ## OV-U147 og HF-U35 punkt 10: når saken er avsluttet -/

-- BH mener at varselet etter 32.2 kom for sent, og godkjenner forholdet hvis det ikke gjorde det. TE godtar innsigelsen.
def forSent322 (ellers : Standpunkt) : Option (Tilfeller Standpunkt) := some (.hvis (.forSent .p32_2) .avslaatt (.alltid ellers))
def godtattInnsigelse (ellers : Standpunkt := .godkjent) : List H :=
  [te 1 1 paal (krev [(1, 300)]), bh 2 5 (forSent322 ellers) (tall [300]), te 3 7 (some .godtarAvslaget)]
#guard avvist godtattInnsigelse = []
#guard (ved godtattInnsigelse).krav = none
#guard !slutt godtattInnsigelse
#guard sm godtattInnsigelse = 0
-- En endringsordre eller et trekk lukker den.
#guard avvist (godtattInnsigelse ++ [eo false [(1, 5)]]) = []
#guard slutt (godtattInnsigelse ++ [te 4 9 (some .trekker)])
-- Avslår BH forholdet også ellers, er saken avsluttet.
#guard slutt (godtattInnsigelse .avslaatt)
-- Så lenge saken er åpen, kan BH svare på nytt, og TE kan påberope forholdet på nytt.
#guard avvist (godtattInnsigelse ++ [bh 4 9 godkj, te 5 10 none (krev [(1, 300)])]) = []
#guard avvist (godtattInnsigelse ++ [te 4 9 paal (krev [(1, 300)])]) = []

/-! ## Funnene fra kontrollen av `0ab0101` (8071565606) -/

-- P0: En innsigelse uten avgrensning gjelder ikke svaret på forespørselen. BH kan derfor ikke frafalle en innsigelse mot det etterpå.
def utenAvgrensning : List H := tiOgFire ++ [bh 5 7 none none (sent .p33_6_1 10 14), te 6 8 none none godta, te 7 9 none none (some .trekker)]
#guard avvist (utenAvgrensning ++ [bh 8 10 none none none [(svaret10, false)]]) = [7]
#guard avvist (utenAvgrensning ++ [bh 8 10 none none none [(kravetSelv .p33_6_1 4 6, false)]]) = []
-- De kan heller ikke gjøre innsigelsen mot svaret for seg når kravet er trukket.
#guard avvist (utenAvgrensning ++ [bh 8 10 none none none [(svaret10, true)]]) = [7]
-- P1: TE bytter kravet selv med to eldre varsler, og BH mener at bare det ene kom for sent. Rekkefølgen i brevet betyr ikke noe.
def toEldre (a b : Nat) : List H := [te 1 1 paab, te 2 5 none (saerskilt (.sum 500)), te 3 6 none (some (.viserTil
  [(1, kravetSelv .p34_1_3 2 5, drift a), (1, kravetSelv .p34_1_3 2 5, drift b)])),
  bh 4 7 godkj (some [.hvis (.forSent .p34_1_3 [drift 2]) (.sum 350) (.alltid (.sum 500))]), te 5 8 none godta]
#guard sm (toEldre 1 2) = 350
#guard sm (toEldre 2 1) = 350
-- TE kan også legge til et varsel og beholde det som står.
#guard avvist [te 1 1 paab, te 2 5 none (saerskilt (.sum 500) [drift 1]), te 3 6 none (some (.viserTil [(1, drift 1, drift 1), (1, drift 1, drift 2)])),
  bh 4 7 godkj (some [.hvis (.forSent .p34_1_3 [drift 1]) (.sum 350) (.alltid (.sum 500))])] = []

/-! ## Funnet fra kontrollen av `40e0833` (8072758284): datoen kan rettes når kravet er trukket (P11) -/

-- Forløpet fra Codex: TE trekker hele fristkravet 6.10, retter e-posten fra 2.10 til 4.10, og krever de samme dagene igjen. BH godkjenner 4
-- av de ti dagene som er vernet.
def medFrister : List H := [te 1 1 paab (krev [(1, 95)]) none [.p33_4], bh 2 3 godkj (tall [95]) none [] v334, toFrister 3 5 (epost 2) []]
def rettes (nr d foer ny : Nat) : H := te nr d none none (some (.viserTil [(1, eposten foer, eposten ny)]))
def igjenKrevd (trekk : List H) (ny : Nat) : List H :=
  medFrister ++ trekk ++ [rettes 5 7 2 ny, toFrister 6 8 viser5 viser5, bh 7 9 none none (forSentFor true false)]
def trekkerFristen : List H := [te 4 6 none none (some .trekker)]
#guard avvist (igjenKrevd trekkerFristen 4) = [6]
-- Er også den nye datoen før forespørselen, er dagene ikke vernet.
#guard avvist (igjenKrevd trekkerFristen 1) = []
def trekkerAlt : List H := [te 4 6 (some .trekker)]
-- Rettingen åpner ikke saken.
#guard slutt (medFrister ++ trekkerAlt ++ [rettes 5 7 2 4])
-- Vederlaget: også etter at kravet er trukket. Datoen kan ikke være senere enn kravet som viste til varselet (P17).
def vederlaget13 : List H := [te 1 1 paab, te 2 5 none (krev [(1, 500)] [dok13 2])]
def retter13 (nr d ny : Nat) : H := te nr d none (some (.viserTil [(1, dok13 2, dok13 ny)]))
#guard avvist (vederlaget13 ++ [te 3 6 none (some .trekker), retter13 4 7 3]) = []
#guard avvist (vederlaget13 ++ [te 3 6 (some .trekker), retter13 4 7 3]) = []
#guard avvist (vederlaget13 ++ [te 3 6 none (some .trekker), retter13 4 7 6]) = [3]
-- TE kan rette en dato de har oppgitt, men ikke bytte varselet for et krav som er trukket, eller rette et varsel de ikke har vist til.
#guard avvist (vederlaget13 ++ [te 3 6 none (some .trekker), te 4 7 none (some (.viserTil [(1, dok13 2, vs2)]))]) = [3]
#guard avvist (vederlaget13 ++ [te 3 6 none (some .trekker), te 4 7 none (some (.viserTil [(1, dok13 4, dok13 3)]))]) = [3]
-- Påberopelsen: datoen for varselet etter 32.2 kan rettes etter trekket. Et varsel sendes i en ny sak.
def dok322 (d : Nat) : Varsel := ⟨.p32_2, .dokument 1, d, 0⟩
def trukket322 : List H := [te 1 5 (paab 1 .paaleggFraByggherren [dok322 2]), te 2 6 (some .trekker)]
def retter322 (nr d : Nat) : H := te nr d (some (.viserTil [(dok322 2, dok322 3)]))
#guard avvist (trukket322 ++ [retter322 3 7]) = []
#guard slutt (trukket322 ++ [retter322 3 7])
#guard avvist (trukket322 ++ [te 3 7 none none none [.p33_4], retter322 4 8]) = [2]

/-! ## Der kjernen hadde rett (8073002137) -/

-- S1: BH frafaller pålegget og godkjenner så forholdet. Svaret erstatter frafallet, så en ny versjon er ikke avklart. Uten godkjenningen
-- står frafallet.
def frafalt : List H := e32 ++ [bh 4 9 frafall]
#guard sm (frafalt ++ [bh 5 10 godkj]) = 100
#guard sm (frafalt ++ [bh 5 10 godkj, te 6 11 paal]) = 0
#guard sm (frafalt ++ [te 5 11 paal]) = 100
-- BH mener at varselet etter 32.2 kom for sent, og godkjenner ellers. Etter en ny versjon er det ikke et avslag TE kan godta.
def foerNyVersjon (svar : Option (Tilfeller Standpunkt)) : List H := [te 1 1 paal, bh 2 5 svar, te 3 7 paal, te 4 8 (some .godtarAvslaget)]
#guard avvist (foerNyVersjon (forSent322 .godkjent)) = [3]
#guard avvist (foerNyVersjon (forSent322 .avslaatt)) = []
#guard avvist (foerNyVersjon avslag) = []
-- P17: Pålegget ble mottatt 1.10. En ny versjon kan ikke si 3.10. TE korrigerer datoen i et eget brev, og svaret står.
def korrigerer (nr d ny : Nat) : H := te nr d (some (.korrigererDatoen ny))
#guard avvist (e11.take 1 ++ [te 2 8 (paal 3)]) = [1]
#guard avvist (e11 ++ [korrigerer 3 8 3, te 4 9 (paal 3)]) = []
#guard avvist (e11 ++ [korrigerer 3 8 3, te 4 9 (paal 1)]) = [3]
#guard sm (e11 ++ [korrigerer 3 8 3]) = 300
#guard avvist (e11 ++ [korrigerer 3 8 9]) = [2]
-- OV-U150 punkt 7: En stengt sak tar imot rettinger av datoer, og de endrer ikke utfallet. Den tar ikke imot noe annet.
def stengt : List H := vederlaget13 ++ [bh 3 6 godkj (tall [500]), eo false [(1, 5)]]
#guard avvist (stengt ++ [retter13 5 8 3, korrigerer 6 9 2]) = []
#guard ved (stengt ++ [retter13 5 8 3, korrigerer 6 9 2]) = ved stengt
#guard avvist (stengt ++ [te 5 8 none (some (.viserTil [(1, dok13 2, ⟨.p34_1_2, .dokument 14, 2, 0⟩)]))]) = [4]
#guard avvist (stengt ++ [te 5 8 none none none [.p33_4], te 6 8 none (krev [(1, 400)]), bh 7 8 godkj, te 8 8 (some .trekker)]) = [4, 5, 6, 7]

/-! ## 58 og V23: forespørselen gjelder ett varsel etter 33.4, og svaret har deler -/

-- TE varsler om stein 1.3 og om vinterarbeid 1.5, og BH spør om stein 10.3. Dag 1 er 1.3, 62 er 1.5 og 81 er 20.5. Alt gjelder frist 1.
def varsler334 (nr d g : Nat) : H := .brev ⟨nr, d, .te none ⟨none, none⟩ [(.p33_4, g)] [], []⟩
def spoer (nr d : Nat) (v : Varsel := v334) : H := bh nr d none none none [] v
def stein : Varsel := ⟨.p33_4, .brev 2, 1, 1⟩
def vinter : Varsel := ⟨.p33_4, .brev 4, 62, 2⟩
def sak58 : List H := [te 1 1 paab, varsler334 2 1 1, spoer 3 10 stein, varsler334 4 62 2]
/-- `n` dager for fristen, og `st` av dem for stein. -/
def begge334 (nr d n : Nat) (st : Option Nat := none) (vs : List Varsel := []) : H :=
  te nr d none none (some (.krever [{ navn := 1, oppgjoer := .sum n, varsler := [stein, vinter] ++ vs, svarte := (st.map fun x => (stein, x)).toList }] []))
def krav58 : List H := sak58 ++ [begge334 5 81 14 (some 6)]
#guard avvist krav58 = []
-- Kravet svarer på forespørselen om stein. Da må TE si hvor mange av de 14 dagene det gjelder, og bare da.
#guard avvist (sak58 ++ [begge334 5 81 14]) = [4]
#guard avvist (sak58 ++ [begge334 5 81 14 (some 15)]) = [4]
def ikkeSpurt : List H := [te 1 1 paab, varsler334 2 1 1, bh 3 10 godkj, varsler334 4 62 2]
#guard avvist (ikkeSpurt ++ [begge334 5 81 14 (some 6)]) = [4]
#guard avvist (ikkeSpurt ++ [begge334 5 81 14]) = []
/-- Dagene BH godkjenner for stein og for vinterarbeidet. -/
def deler (a b : Nat) : Oppgjoer := .deler [(stein, a), (vinter, b)]
def steinForSent (a : Oppgjoer) (nei : Tilfeller Oppgjoer) : Option Svar := some [.hvis (.forSent .p33_6_2 [stein]) a nei]
/-- BH svarer, og TE godtar. -/
def dagene (h : List H) (s : Option Svar) : Option (List (Navn × Oppgjoer)) := (fri (h ++ [bh 90 90 godkj none s, te 91 95 none none godta])).avklart
def nei (h : List H) (s : Option Svar) : Bool := !(avvist (h ++ [bh 90 90 godkj none s])).isEmpty
-- NY-1 i formatet: 0 + 8 hvis svaret om stein kom for sent, 6 + 3 hvis bare dagene kom for sent, og ellers 6 + 8.
#guard dagene krav58 (steinForSent (deler 0 8) (.hvis (.forSent .p33_6_1) (deler 6 3) (.alltid (deler 6 8)))) = navngitt [(1, 8)]
-- Innsigelsen tar ikke dagene for vinterarbeidet, og dagene for stein er tapt.
#guard nei krav58 (steinForSent (deler 0 0) (.alltid (deler 6 8)))
#guard nei krav58 (steinForSent (.sum 0) (.alltid (.sum 14)))
#guard nei krav58 (steinForSent (deler 1 8) (.alltid (deler 6 8)))
-- BH sier alltid hva som står for vinterarbeidet.
#guard nei krav58 (steinForSent (.sum 8) (.alltid (.sum 14)))
-- **V23: Hindringene overlapper.** 6 dager for stein og 8 for vinterarbeid, 10 til sammen. Tapes dagene for stein, står 8.
def overlapp : List H := sak58 ++ [begge334 5 81 10 (some 6)]
#guard dagene overlapp (steinForSent (deler 0 8) (.alltid (.sum 10))) = navngitt [(1, 8)]
-- Uten overlapp står minst 4, og summen er aldri mer enn kravet.
#guard !nei overlapp (steinForSent (deler 0 4) (.alltid (.sum 10)))
#guard nei overlapp (steinForSent (deler 0 3) (.alltid (.sum 10)))
#guard nei overlapp (steinForSent (deler 0 11) (.alltid (.sum 10)))
#guard nei overlapp (some [.alltid (deler 6 8)])
-- Er delene til sammen det TE krever, er det sammenfall uten godtakelse.
#guard (fri (overlapp ++ [bh 6 85 godkj none (some [.alltid (deler 2 8)])])).avklart = navngitt [(1, 10)]
-- I et senere krav har ikke TE sagt hvor mange dager som er for stein. Da må BH dele også det neste tallet.
def senere : List H := krav58 ++ [begge334 6 82 20]
#guard nei senere (steinForSent (deler 0 12) (.alltid (.sum 20)))
#guard !nei senere (steinForSent (deler 0 12) (.alltid (deler 8 12)))
-- De 6 dagene for stein er vernet. BH kan si at de 8 andre kom for sent.
#guard nei krav58 (some [.hvis (.forSent .p33_6_1) (.sum 5) (.alltid (.sum 14))])
#guard !nei krav58 (some [.hvis (.forSent .p33_6_1) (.sum 6) (.alltid (.sum 14))])
-- NY-4: BH har spurt om begge. 10 dager for stein og 8 for vinterarbeidet, men 14 til sammen. Alle 14 er vernet.
def spurtOmBegge : List H := sak58 ++ [spoer 5 65 vinter]
def svarerBegge : H := te 6 81 none none (some (.krever [{ navn := 1, oppgjoer := .sum 14, varsler := [stein, vinter], svarte := [(stein, 10), (vinter, 8)] }] []))
#guard avvist (spurtOmBegge ++ [svarerBegge]) = []
#guard vern fasit (kjoer fasit (spurtOmBegge ++ [svarerBegge])).kjerne ⟨1, .sum 14, [stein, vinter], false, [], []⟩ = 14
#guard nei (spurtOmBegge ++ [svarerBegge]) (some [.hvis (.forSent .p33_6_1) (.sum 13) (.alltid (.sum 14))])
-- Kom begge svarene for sent, er alt tapt. Kom bare det ene, står det andre.
#guard dagene (spurtOmBegge ++ [svarerBegge]) (some [.hvis (.forSent .p33_6_2 [stein, vinter]) (.sum 0) (.alltid (.sum 14))]) = navngitt [(1, 0)]
#guard dagene (spurtOmBegge ++ [svarerBegge]) (some [.hvis (.forSent .p33_6_2 [vinter]) (deler 10 0) (.alltid (.sum 14))]) = navngitt [(1, 10)]
-- Er det ikke spurt, deler BH også, når bare varselet om vinterarbeidet kom for sent etter 33.4.
def ikkeSpurtKrav : List H := ikkeSpurt ++ [begge334 5 81 10]
#guard dagene ikkeSpurtKrav (some [.hvis (.forSent .p33_4 [vinter]) (deler 6 0) (.alltid (.sum 10))]) = navngitt [(1, 6)]
#guard dagene ikkeSpurtKrav (some [.hvis (.forSent .p33_4 [vinter]) (.sum 6) (.alltid (.sum 10))]) = navngitt [(1, 6)]
#guard nei ikkeSpurtKrav (some [.hvis (.forSent .p33_4 [vinter]) (deler 6 1) (.alltid (.sum 10))])
-- En annen frist, som aldri har bygd på varselet om stein, rammes ikke når TE har svart om stein.
def toFrister58 : List H := sak58 ++ [te 5 81 none none (some (.krever [⟨1, .sum 6, [stein], false, [], []⟩, ⟨2, .sum 8, [vinter], false, [], []⟩] []))]
def forFrist2 : Option Svar := some [.alltid (.sum 6), .hvis (.forSent .p33_6_2 [stein]) (.sum 0) (.alltid (.sum 8))]
#guard nei toFrister58 forFrist2
#guard !nei toFrister58 (some [.hvis (.forSent .p33_6_2 [stein]) (.sum 0) (.alltid (.sum 6)), .alltid (.sum 8)])
-- V27: Svaret om stein kom for sent, og BH mener også at fremdriften ikke ble hindret. Intet tall kan være
-- bedre for TE enn det neste, så BH kan ikke si at 8 dager for vinterarbeidet står når bare svaret om stein kom for sent.
#guard nei krav58 (steinForSent (deler 0 8) (.hvis .ikkeHindret (.sum 0) (.alltid (deler 6 8))))
#guard !nei krav58 (steinForSent (deler 0 0) (.hvis .ikkeHindret (.sum 0) (.alltid (deler 6 8))))
-- Det samme med dagene: BH kan velge 3, som om også dagene for vinterarbeidet kom for sent, eller 8.
#guard !nei krav58 (steinForSent (deler 0 3) (.hvis (.forSent .p33_6_1) (deler 6 3) (.alltid (deler 6 8))))

/-! ## 58: når BH kan spørre, og når TE har svart -/

-- BH kan spørre én gang om hvert varsel, og ikke når TE har krevd dager som bygger på det.
#guard avvist (sak58 ++ [spoer 5 65 stein]) = [4]
#guard avvist (sak58 ++ [spoer 5 65 vinter]) = []
#guard avvist (krav58 ++ [spoer 6 85 vinter]) = [5]
-- TE har krevd dagene for stein. BH kan fortsatt spørre om vinterarbeidet.
def bareStein (nr d : Nat) : H := te nr d none none (krev [(1, 6)] [stein])
#guard avvist (sak58.take 2 ++ [bareStein 3 20, varsler334 4 62 2, spoer 5 65 vinter]) = []
#guard avvist (sak58.take 2 ++ [bareStein 3 20, varsler334 4 62 2, spoer 5 65 stein]) = [4]
-- Begrunnelsen gjelder forespørselen om stein. Dagene som kommer senere, er ikke vernet, og BH kan si at begrunnelsen kom for sent.
def begrunnet : List H := sak58 ++ [te 5 70 none none none [] [stein], begge334 6 81 14]
#guard avvist begrunnet = []
#guard !nei begrunnet (some [.hvis (.forSent .p33_6_1) (.sum 2) (.alltid (.sum 14))])
#guard !nei begrunnet (steinForSent (deler 0 8) (.alltid (deler 6 8)))
#guard avvist (sak58 ++ [te 5 70 none none none [] [vinter]]) = [4]
#guard avvist (sak58 ++ [te 5 70 none none none [] [stein], te 6 71 none none none [] [stein]]) = [5]
-- BH kan spørre om et varsel som bare står i et dokument, men ikke om et brev som ikke er et varsel etter 33.4.
def ePost334 : Varsel := ⟨.p33_4, .dokument 3, 2, 1⟩
#guard avvist ([te 1 3 paab, spoer 2 10 ePost334, te 3 12 none none (krev [(1, 6)] [ePost334]), bh 4 14 none none (sent .p33_6_1 2 6)]) = [3]
#guard avvist [te 1 3 paab, spoer 2 10 ⟨.p33_4, .brev 1, 3, 0⟩] = [1]
#guard avvist (varslet ++ [spoer 3 10 vs2]) = [2]

/-! ## V24: TE bytter varselet etter at BH har spurt -/

-- NY-6 i formatet: TE svarte aldri om stein, og sier at de 6 dagene er for vinterarbeid. BH sier at forespørselen ikke er besvart.
def aldriSvart : List H := sak58 ++ [te 5 81 none none (krev [(1, 6)] [vinter])]
#guard dagene aldriSvart (steinForSent (.sum 0) (.alltid (.sum 6))) = navngitt [(1, 0)]
-- TE svarer for sent om stein, og bytter så varselet i et nytt krav. BH kan fortsatt gjøre innsigelsen. Dagene er ikke vernet (NY-3).
def byttetIKravet : List H := sak58 ++ [bareStein 5 81, te 6 82 none none (krev [(1, 6)] [vinter, ⟨.p33_6_1, .brev 5, 81, 0⟩])]
#guard avvist byttetIKravet = []
#guard !nei byttetIKravet (steinForSent (.sum 0) (.alltid (.sum 6)))
#guard !nei byttetIKravet (some [.hvis (.forSent .p33_6_1) (.sum 2) (.alltid (.sum 6))])
-- NY-5: TE bytter det i et kort brev. BH kan gjøre innsigelsen, og dagene er vernet, også i et senere krav som viser til svaret.
def bytterStein (nr d : Nat) (til : Varsel) : H := te nr d none none (some (.viserTil [(1, stein, til)]))
def byttetKort : List H := sak58 ++ [bareStein 5 81, bytterStein 6 82 ePost334]
#guard avvist byttetKort = []
#guard !nei byttetKort (steinForSent (.sum 0) (.alltid (.sum 6)))
#guard nei byttetKort (some [.hvis (.forSent .p33_6_1) (.sum 2) (.alltid (.sum 6))])
def ni : List H := byttetKort ++ [te 7 83 none none (krev [(1, 9)] [ePost334, ⟨.p33_6_1, .brev 5, 81, 0⟩])]
#guard nei ni (some [.hvis (.forSent .p33_6_1) (.sum 5) (.alltid (.sum 9))])
#guard !nei ni (some [.hvis (.forSent .p33_6_1) (.sum 6) (.alltid (.sum 9))])
-- Bytter TE stein med vinterarbeid, og krever så for begge, er vinterarbeidet et eget varsel igjen. Innsigelsen om stein tar ikke de dagene.
def byttetOgBegge : List H := sak58 ++ [bareStein 5 81, bytterStein 6 82 vinter, begge334 7 83 14]
#guard avvist byttetOgBegge = []
#guard nei byttetOgBegge (steinForSent (.sum 0) (.alltid (deler 6 8)))
#guard !nei byttetOgBegge (steinForSent (deler 0 8) (.alltid (deler 6 8)))
-- Bytter TE i et kort brev til varselet BH spurte om, er kravet svaret. Bygger fristen også på et annet varsel, må de sende en ny versjon.
def bytterTilStein (nr d : Nat) (vs : List (Navn × Varsel × Varsel) := [(1, kravetSelv .p33_4 5 81, stein)]) : H := te nr d none none (some (.viserTil vs))
#guard avvist (sak58 ++ [te 5 81 none none (krev [(1, 6)]), bytterTilStein 6 82, bh 7 85 none none (some [.hvis (.forSent .p33_6_1) (.sum 2) (.alltid (.sum 6))])]) = [6]
#guard avvist (aldriSvart ++ [bytterTilStein 6 82 [(1, vinter, vinter), (1, vinter, stein)]]) = [5]

/-! ## 60 A: vernet når bare dagene for et annet varsel ble krevd før forespørselen -/

-- Eksempelet i 60 a. Dag 1 er 1.3. TE krever 5 dager for vinterarbeid på e-post 1.3. BH spør om dagene for stein 10.3. TE krever 11 dager 15.3, 6 for
-- stein og 5 for vinterarbeid, og sier at dagene krevd 1.3 bygde på varselet om vinterarbeid.
def frost : Varsel := ⟨.p33_4, .brev 2, 1, 2⟩
def ePost1mars : Varsel := ⟨.p33_6_1, .dokument 1, 1, 0⟩
def svaret15 : Varsel := ⟨.p33_6_1, .brev 4, 15, 0⟩
def sak60 : List H := [te 1 1 paab, .brev ⟨2, 1, .te none ⟨none, none⟩ [(.p33_4, 1), (.p33_4, 2)] [], []⟩, spoer 3 10 stein]
/-- Kravet om `n` dager for frist 1. -/
def frist1 (n : Nat) (vs : List Varsel) (svarte : List (Varsel × Nat) := []) (bygde : List (Varsel × Varsel) := []) : Option Handling :=
  some (.krever [⟨1, .sum n, vs, false, svarte, bygde⟩] [])
/-- `n` dager for stein og vinterarbeid, 6 av dem for stein. `gjaldt` er det dagene krevd 1.3 bygde på. -/
def krav60 (nr d n : Nat) (st : Option Nat) (gjaldt : List Varsel) (vs : List Varsel := [ePost1mars, svaret15]) : H :=
  te nr d none none (frist1 n ([stein, frost] ++ vs) (st.map fun x => (stein, x)).toList (gjaldt.map (ePost1mars, ·)))
def seksOgFem : List H := sak60 ++ [krav60 4 15 11 (some 6) [frost]]
#guard avvist seksOgFem = []
def bare (n av : Nat) : Option Svar := some [.hvis (.forSent .p33_6_1) (.sum n) (.alltid (.sum av))]
-- **De 6 dagene for stein er vernet.** BH kan si at de 5 for vinterarbeid kom for sent, men ikke at noen av de 6 gjorde det.
#guard !nei seksOgFem (bare 6 11)
#guard nei seksOgFem (bare 5 11)
#guard dagene seksOgFem (bare 6 11) = navngitt [(1, 6)]
#guard !nei seksOgFem (some [.hvis (.forSent .p33_6_1 [ePost1mars]) (.deler [(stein, 6), (frost, 0)]) (.alltid (.sum 11))])
-- Uansett kan de si at svaret 15.3 kom for sent etter forespørselen 10.3. Da står de 5 for vinterarbeid.
#guard !nei seksOgFem (some [.hvis (.forSent .p33_6_2 [stein]) (.deler [(stein, 0), (frost, 5)]) (.alltid (.sum 11))])
-- Var det dagene for stein som ble krevd 1.3, er de ikke vernet. Det samme når det var begge.
#guard !nei (sak60 ++ [krav60 4 15 11 (some 6) [stein]]) (bare 0 11)
#guard !nei (sak60 ++ [krav60 4 15 11 (some 6) [stein, frost]]) (bare 0 11)
-- Bygger alle dagene på stein, er det dem, og TE trenger ikke si det.
#guard !nei (sak60 ++ [te 4 15 none none (krev [(1, 6)] [stein, ePost1mars])]) (bare 0 6)
-- Svarer kravet på forespørselen, må TE si det. De kan ikke si det om et varsel fristen ikke bygger på, eller når BH ikke har spurt.
#guard avvist (sak60 ++ [krav60 4 15 11 (some 6) []]) = [3]
#guard avvist (sak60 ++ [krav60 4 15 11 (some 6) [vinter]]) = [3]
#guard avvist (sak60.take 2 ++ [krav60 4 15 11 none [frost]]) = [2]
#guard avvist (sak60.take 2 ++ [krav60 4 15 11 none []]) = []
#guard avvist (seksOgFem ++ [krav60 5 20 12 none [frost]]) = [4]
-- Et senere krav viser til de samme varslene, og trenger ikke si det igjen. De 6 er fortsatt vernet.
def tolvDager : List H := seksOgFem ++ [krav60 5 20 12 none []]
#guard nei tolvDager (bare 5 12)
#guard !nei tolvDager (bare 6 12)
-- Krevde TE dagene for vinterarbeid i et brev i saken, vet løsningen det. Da er de 6 vernet også når et krav bare viser til brevet.
def iBrev : List H := sak60.take 2 ++ [te 3 2 none none (krev [(1, 5)] [frost]), spoer 4 10 stein,
  te 5 15 none none (frist1 11 [stein, frost, ⟨.p33_6_1, .brev 3, 2, 0⟩] [(stein, 6)] [(⟨.p33_6_1, .brev 3, 2, 0⟩, frost)])]
#guard avvist iBrev = []
#guard nei iBrev (bare 5 11)
#guard !nei iBrev (bare 6 11)
-- Kravet 2.3 for vinterarbeid står, og TE sier i et kort brev etter forespørselen at de dagene bygger på stein. Da var det dem som ble krevd før.
#guard !nei (iBrev.take 4 ++ [te 5 12 none none (some (.viserTil [(1, frost, stein)]))]) (bare 0 5)
-- **V24 gjelder fortsatt:** Å bytte varselet om stein, også med det om vinterarbeid, og tilbake igjen, endrer ikke vernet.
def bareSteinEtterpaa : List H := iBrev.take 4 ++ [te 5 15 none none (krev [(1, 6)] [stein]), te 6 16 none none (some (.viserTil [(1, stein, frost)]))]
#guard avvist bareSteinEtterpaa = []
#guard nei bareSteinEtterpaa (bare 5 6)
#guard nei (bareSteinEtterpaa ++ [te 7 17 none none (some (.viserTil [(1, frost, stein)]))]) (bare 5 6)
-- Sier TE etter byttet at alle dagene ble krevd 1.3, er de ikke vernet.
#guard !nei (bareSteinEtterpaa ++ [te 7 18 none none (krev [(1, 6)] [frost, ePost1mars, ⟨.p33_6_1, .brev 5, 15, 0⟩])]) (bare 0 6)
-- 59 B: Det følger med til den nye saken. De 6 er vernet der når TE viser til svaret, også når de viser til e-posten 1.3.
def krav60Ny (vs : List Varsel) : List H := [te 11 25 paab none (frist1 11 ([stein, frost, svaret15].map (·.fraNySak) ++ vs)), bh 12 27 godkj none (bare 5 11)]
def seksOgFemTrukket : List H := seksOgFem ++ [te 5 20 (some .trekker)]
def iNy (gammel h : List H) : List Nat := (List.range h.length).filter fun i =>
  decide (kjoer fasit (h.take i) (kjoer fasit gammel).kjerne.arv = kjoer fasit (h.take (i + 1)) (kjoer fasit gammel).kjerne.arv)
#guard iNy seksOgFemTrukket (krav60Ny []) = [1]
#guard iNy seksOgFemTrukket (krav60Ny [ePost1mars]) = [1]
-- **Et valg som ikke er avgjort (V29):** TE svarte 15.3 uten å nevne e-posten, og viser først til den i kravet 20.3. Løsningen vet ikke hva dagene i
-- den bygde på. Modellen lar BH gjøre innsigelsen mot alle dagene, også de 6 for stein.
def foerstSenere : List H := sak60 ++ [krav60 4 15 11 (some 6) [] [svaret15], krav60 5 20 11 none []]
#guard nei (foerstSenere.take 4) (bare 5 11)
#guard !nei foerstSenere (bare 0 11)

/-! ## 61 A: flere kravposter for nedsatt produktivitet -/

-- 120 000 kr for betongarbeid og 80 000 kr for armeringsarbeid, hver med sitt varsel etter 34.1.3. BH godkjenner armeringen og avslår betongen.
def produktivitet (a b : List Varsel) : List H := [te 1 5 paab (some (.krever [⟨1, .sum 120, a, true, [], []⟩, ⟨2, .sum 80, b, true, [], []⟩] []))]
#guard sm (produktivitet [drift 1] [drift 2] ++ [bh 2 7 godkj (some [.alltid (.sum 0), .alltid (.sum 80)]), te 3 9 none godta]) = 80
-- Varselet om betongarbeidet kom for sent. Innsigelsen begrenser bare den posten.
def betongForSent : Option Svar := some [.hvis (.forSent .p34_1_3) (.sum 50) (.alltid (.sum 120)), .alltid (.sum 80)]
#guard sm (produktivitet [drift 1] [drift 2] ++ [bh 2 7 godkj betongForSent, te 3 9 none godta]) = 130
-- Postene kan også bygge på det samme varselet. BH kan gjøre innsigelsen for den ene.
#guard sm (produktivitet [drift 1] [drift 1] ++ [bh 2 7 godkj betongForSent, te 3 9 none godta]) = 130
-- De kan ha hver sin oppgjørsform.
#guard avvist [te 1 5 paab (some (.krever [⟨1, .sum 120, [drift 1], true, [], []⟩, ⟨2, .form .regning, [drift 2], true, [], []⟩] [])),
  bh 2 7 godkj (some [.alltid (.sum 120), .hvis (.forSent .p34_1_3) (.begrenset .regning [.p34_1_3]) (.alltid (.form .regning))])] = []

/-! ## 59 B: den nye saken -/

/-- Den nye saken etter at `gammel` er stengt. Hendelsene som avvises, er nummerert fra 0. -/
def ny (gammel h : List H) : Sak := kjoer fasit h (kjoer fasit gammel).kjerne.arv
def avvistINy (gammel h : List H) : List Nat := (List.range h.length).filter fun i => decide (ny gammel (h.take i) = ny gammel (h.take (i + 1)))
/-- Varselet i den gamle saken, sett fra den nye. -/
def gml (v : Varsel) : Varsel := v.fraNySak
-- BH godkjenner forholdet og spør 1.3 (dag 60) om dagene. TE trekker påberopelsen, og starter en ny sak.
def spurt1mars : List H := [te 1 34 paab none none [.p33_4], bh 2 60 godkj none none [] (some ⟨.p33_4, .brev 1, 34, 0⟩)]
def trekk (nr d : Nat) : H := te nr d (some .trekker)
def v1 : Varsel := ⟨.p33_4, .brev 1, 34, 0⟩
def nySent (p : Punkt) (a b : Nat) : Option Svar := some [.hvis (.forSent p (if p = .p33_6_2 then [gml v1] else [])) (.sum a) (.alltid (.sum b))]
-- 1. **TE slipper ikke følgen av ikke å ha svart.** De svarte ikke, trakk 10.3 og krever 14 dager i den nye saken 1.6.
def ubesvart : List H := spurt1mars ++ [trekk 3 69]
#guard avvist ubesvart = [] && slutt ubesvart
#guard avvistINy ubesvart [te 11 152 paab none (krev [(1, 14)] [gml v1]), bh 12 154 godkj none (nySent .p33_6_2 0 14)] = []
#guard ((ny ubesvart [te 11 152 paab none (krev [(1, 14)] [gml v1]), bh 12 154 godkj none (nySent .p33_6_2 0 14), te 13 156 none none godta]).kjerne.utfall fasit .frist).avklart = navngitt [(1, 0)]
-- Uten at forespørselen fulgte med, kunne BH ikke gjøre innsigelsen.
#guard avvist [te 11 152 paab none (krev [(1, 14)] [gml v1]), bh 12 154 godkj none (nySent .p33_6_2 0 14)] = [1]
-- Forespørselen har den samme datoen, og BH kan ikke spørre på nytt om det samme varselet. De kan spørre om et nytt.
#guard (ny ubesvart []).kjerne.forespoersler.map (·.spurt) = [60]
#guard avvistINy ubesvart [te 11 152 paab, bh 12 154 godkj none none [] (gml v1)] = [1]
#guard avvistINy ubesvart [te 11 152 paab none none [.p33_4], bh 12 154 godkj none none [] (some ⟨.p33_4, .brev 11, 152, 0⟩)] = []
-- 2. **TE kan svare i den nye saken mens fristen løper.** BH spurte 1.3, TE trakk 3.3, og svarer 5.3 i den nye saken. Dagene er vernet.
def trakkTidlig : List H := spurt1mars ++ [trekk 3 62]
#guard avvistINy trakkTidlig [te 11 64 paab none (krev [(1, 14)] [gml v1]), bh 12 66 godkj none (nySent .p33_6_1 6 14)] = [1]
#guard ((ny trakkTidlig [te 11 64 paab none (krev [(1, 14)] [gml v1])]).kjerne.forespoersler.map fun f => (f.spurt, f.svar.map (·.dato))) = [(60, some 64)]
-- De kan også svare uten dager.
#guard avvistINy trakkTidlig [te 11 64 paab none none [] [gml v1]] = []
-- 3. **TE mister ikke vernet.** De svarte 5.3 med 14 dager, trakk 10.3 og krever de samme dagene 12.3.
def besvartOgTrukket : List H := spurt1mars ++ [te 3 64 none none (krev [(1, 14)] [v1]), trekk 4 69]
def svaret3 : Varsel := ⟨.p33_6_1, .brev 3, 64, 0⟩
#guard avvistINy besvartOgTrukket [te 11 71 paab none (krev [(1, 14)] [gml v1, gml svaret3]), bh 12 73 godkj none (nySent .p33_6_1 6 14)] = [1]
#guard avvistINy besvartOgTrukket [te 11 71 paab none (krev [(1, 14)] [gml v1, gml svaret3]), bh 12 73 godkj none (nySent .p33_6_2 0 14)] = []
-- Viser de ikke til svaret, er dagene nye.
#guard avvistINy besvartOgTrukket [te 11 71 paab none (krev [(1, 14)] [gml v1]), bh 12 73 godkj none (nySent .p33_6_1 6 14)] = []
-- 4. TE sa i den gamle saken at dagene ble krevd før forespørselen. Det står i den nye også, til de retter datoen (VS-U147, V28).
def krevdFoerOgTrukket : List H := spurt1mars ++ [te 3 64 none none (krev [(1, 14)] [v1, eposten 50]), trekk 4 69]
#guard avvistINy krevdFoerOgTrukket [te 11 71 paab none (krev [(1, 14)] [gml v1, gml svaret3]), bh 12 73 godkj none (nySent .p33_6_1 6 14)] = []
-- 5. Uten forespørsel følger ingenting med. BH kan spørre om det gamle varselet i den nye saken, også når TE krevde dager i den gamle.
#guard (kjoer fasit godtattAvslag).kjerne.arv = {}
#guard avvistINy ([te 1 34 paab none (krev [(1, 14)]), trekk 2 60]) [te 11 71 paab none none, bh 12 73 godkj none none [] (some ⟨.p33_4, .annenSak 1, 34, 0⟩)] = []
-- 6. TE viser ikke til det gamle varselet. Da følger ikke forespørselen med, men varselet er nytt.
#guard avvistINy ubesvart [te 11 152 paab none (krev [(1, 14)]), bh 12 154 godkj none (nySent .p33_6_2 0 14)] = [1]
-- 7. Det samme gjelder etter et godtatt avslag.
def spurtOgAvslaatt : List H := [te 1 34 paab none none [.p33_4], bh 2 60 avslag none none [] v1, te 3 69 (some .godtarAvslaget)]
#guard slutt spurtOgAvslaatt
#guard avvistINy spurtOgAvslaatt [te 11 152 paab none (krev [(1, 14)] [gml v1]), bh 12 154 godkj none (nySent .p33_6_2 0 14)] = []
-- 8. Det følger også med til en tredje sak.
#guard ((ny ubesvart [te 11 152 paab none (krev [(1, 14)] [gml v1]), trekk 12 153]).kjerne.arv.forespoersler.map fun f => (f.spurt, f.svar.map (·.sted))) = [(60, some (.annenSak 11))]

/-! ## Funnet fra kontrollen av `91ae7fe` (8073314653): korrigeringen av dagen -/

-- P0: Brevet som korrigerer dagen, sier ikke noe annet. Forløpet fra Codex: TE øker samtidig kravet fra 300 000 til 350 000 kr.
def godkjent300 : List H := [te 1 1 paal none none [.p33_4], te 2 4 none (krev [(1, 300)]), bh 3 5 godkj (tall [300])]
#guard avvist (godkjent300 ++ [te 4 7 (some (.korrigererDatoen 2)) (krev [(1, 350)])]) = [3]
#guard sm (godkjent300 ++ [te 4 7 (some (.korrigererDatoen 2)) (krev [(1, 350)])]) = 300
#guard sm (godkjent300 ++ [korrigerer 4 7 2]) = 300
#guard avvist (godkjent300 ++ [te 4 7 (some (.korrigererDatoen 2)) none none [.p33_4]]) = [3]
#guard avvist (godkjent300 ++ [spoer 4 7, te 5 8 (some (.korrigererDatoen 2)) none none [] [v334]]) = [4]
-- Det gjelder også i en stengt sak, og når det andre bare er en rettet dato for et varsel.
#guard avvist (stengt ++ [te 5 8 (some (.korrigererDatoen 2)) (some (.viserTil [(1, dok13 2, dok13 3)]))]) = [4]

/-! ## OV-U115 punkt 5a: BH ber om tilbud -/

/-- Regningsarbeidet og en kravpost på 300 000 kr. -/
def medRegning : List H := [te 1 1 paab (some (.krever [⟨1, .form .regning, [], false, [], []⟩, ⟨2, .sum 300, [], false, [], []⟩] []))]
def tilbud (o : Oppgjoer) (b : Nat) : Option Svar := some [{ svar := .alltid o, berOmTilbud := true }, .alltid (.sum b)]
-- BH ber om tilbud, og TE godtar svaret. Det er sammenfall bare om den andre kravposten.
#guard (ved (medRegning ++ [bh 2 3 godkj (tilbud (.sum 0) 300), te 3 4 none godta])).avklart = some [(2, .sum 300)]
#guard (ved (medRegning ++ [bh 2 3 godkj (tilbud (.form .enhetspriser) 300)])).avklart = none
-- TE gir tilbudet i en ny versjon, og den er ubesvart.
#guard sm (medRegning ++ [bh 2 3 godkj (tilbud (.sum 0) 300), te 3 4 none godta, te 4 5 none (krev [(1, 80), (2, 300)])]) = 0
#guard sm (medRegning ++ [bh 2 3 godkj (tilbud (.sum 0) 300), te 3 4 none (krev [(1, 80), (2, 300)]), bh 4 6 none (tall [80, 300])]) = 380
-- BH kan ikke samtidig godta oppgjørsformen, og ikke be om tilbud for en kravpost som har et beløp.
#guard avvist (medRegning ++ [bh 2 3 godkj (tilbud (.form .regning) 300)]) = [1]
#guard avvist (e38 ++ [bh 3 5 none (some [{ svar := .alltid (.sum 0), berOmTilbud := true }])]) = [2]
-- For justerte enhetspriser kan BH mene at regningsarbeid gjelder og be om tilbud. Da kan de ikke godta TEs form for det tilfellet at den
-- gjelder, heller ikke begrenset (KA-U71). De kan fortsatt si at varselet etter 34.3.3 kom for sent (OV-U115 punkt 23), og avslår formen.
def regningOgTilbud (nei : Tilfeller Oppgjoer) : Option Svar := some [{ svar := .hvis .annenForm (.form .regning) nei, berOmTilbud := true }]
#guard avvist (justert ++ [bh 2 3 godkj (regningOgTilbud (.alltid (.form .justerteEnhetspriser)))]) = [1]
#guard avvist (justert ++ [bh 2 3 godkj (omtvistet.map (·.map ({ · with berOmTilbud := true })))]) = [1]
#guard avvist (justert ++ [bh 2 3 godkj (regningOgTilbud (.alltid (.sum 0)))]) = []
#guard avvist (justert ++ [bh 2 3 godkj (regningOgTilbud (.hvis (.forSent .p34_3_3) (.sum 0) (.alltid (.sum 0))))]) = []
#guard avvist (justert ++ [bh 2 3 godkj (for3433.map (·.map ({ · with berOmTilbud := true })))]) = [1]

/-! ## P12, P15 og T8: merknaden om at varselet etter 34.4 kom for sent -/

def medMerknad (o : Oppgjoer) (vs : List Varsel := []) : Option Svar := some [{ svar := .alltid o, merknad := some vs }]
-- BH godkjenner regningsarbeidet med merknaden. Da er det sammenfall uten godtakelse.
#guard (ved (regning ++ [bh 3 5 none (medMerknad (.form .regning))])).avklart = some [(1, .form .regning)]
-- Den gjelder bare regningsarbeid, og bare varslene kravposten bygger på.
#guard avvist (e38 ++ [bh 3 5 none (medMerknad (.sum 500))]) = [2]
#guard avvist (regning ++ [bh 3 5 none (medMerknad (.form .regning) [⟨.p34_4, .dokument 9, 1, 0⟩])]) = [2]
-- P16: Er kravet trukket, kan BH svare bare på varselet de har hatt merknaden mot.
def varselet344 : Varsel := ⟨.p34_4, .brev 1, 1, 0⟩
#guard avvist (regning ++ [bh 3 5 none (medMerknad (.form .regning)), te 4 6 none (some .trekker), bh 5 7 none none none [(varselet344, false)]]) = []
#guard avvist (regning ++ [bh 3 5 none (some [.alltid (.form .regning)]), te 4 6 none (some .trekker), bh 5 7 none none none [(varselet344, false)]]) = [4]

end HeleBrev.Eksempler
