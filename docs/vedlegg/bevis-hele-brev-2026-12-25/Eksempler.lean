import Modell

/-! # Eksemplene i spørsmålene og svarene, kjørt i modellen

Datoene er dagen i oktober 2026. Et høyere tall er dager etter 1. oktober, så 32 er 1. november. -/

namespace HeleBrev.Eksempler

abbrev H := Hendelse

/-- Brevet med det TE sier om forholdet, vederlaget og fristen. -/
def te (nr dato : Nat) (f : Option OmForholdet := none) (v fr : Option Handling := none) (vs : List Punkt := [])
    (begr := false) : H := .brev ⟨nr, dato, .te f ⟨v, fr⟩ vs begr, []⟩
def bh (nr dato : Nat) (f : Option (Tilfeller Standpunkt) := none) (v fr : Option Svar := none) (vs : List Varsel := [])
    (spoer := false) : H := .brev ⟨nr, dato, .bh f ⟨v, fr⟩ vs spoer, []⟩
def somDokument : H → H
  | .brev b => .dokument b
  | h => h

def paab (dato : Nat := 1) (g : Grunn := .sviktEllerAnnet) (vs : List Varsel := []) : Option OmForholdet :=
  some (.paaberoper ⟨g, dato, vs⟩)
def godkj : Option (Tilfeller Standpunkt) := some (.alltid .godkjent)
def avslag : Option (Tilfeller Standpunkt) := some (.alltid .avslaatt)
def frafall : Option (Tilfeller Standpunkt) := some (.alltid .frafalt)
/-- Kravpostene med navn og beløp. -/
def poster (ps : List (Navn × Nat)) (vs : List Varsel := []) : Krav := ps.map fun (n, k) => ⟨n, .sum k, vs⟩
def krev (ps : List (Navn × Nat)) (vs : List Varsel := []) (trekker : List Navn := []) : Option Handling :=
  some (.krever (poster ps vs) trekker)
/-- Ett tall for hver kravpost, uten innsigelser. -/
def tall (ns : List Nat) : Option Svar := some (ns.map fun n => .alltid (.sum n))
def godta : Option Handling := some .godtar

def navngitt (ps : List (Navn × Nat)) : Option (List (Navn × Oppgjoer)) := some (ps.map fun (n, k) => (n, .sum k))

def ved (h : List H) : SporUtfall := (kjoer fasit h).kjerne.utfall fasit .vederlag
def fri (h : List H) : SporUtfall := (kjoer fasit h).kjerne.utfall fasit .frist
def sm (h : List H) : Nat := summen fasit (kjoer fasit h).kjerne
def slutt (h : List H) : Bool := avsluttet (kjoer fasit h).kjerne
/-- Hendelsene som avvises, nummerert fra 0. -/
def avvist (h : List H) : List Nat :=
  (List.range h.length).filter fun i => decide (kjoer fasit (h.take i) = kjoer fasit (h.take (i + 1)))

/-! ## S45 A: ett tall for hvert tilfelle -/

def tre : Option Svar :=
  some [.hvis (.forSent .p33_4) (.alltid (.sum 0)) (.hvis (.forSent .p33_6_1) (.alltid (.sum 6)) (.alltid (.sum 14)))]
def e45 : List H := [te 1 3 (paab) none (krev [(1, 14)]), bh 2 10 godkj none tre]
#guard avvist e45 = []
#guard (fri e45).avklart = none
#guard (fri (e45 ++ [te 3 12 none none godta])).avklart = navngitt [(1, 0)]
-- BH frafaller den første innsigelsen i et nytt svar, og TE godtar 6 dager.
def baredagene : Option Svar := some [.hvis (.forSent .p33_6_1) (.alltid (.sum 6)) (.alltid (.sum 14))]
#guard (fri (e45 ++ [bh 3 12 none none baredagene, te 4 14 none none godta])).avklart = navngitt [(1, 6)]
-- Endringsordren er det eneste som endrer fristen (L11).
#guard fristen fasit (kjoer fasit (e45 ++ [bh 3 12 none none baredagene, te 4 14 none none godta])).kjerne = []
#guard fristen fasit (kjoer fasit (e45 ++ [.ordre ⟨false, [], [(1, 8)]⟩])).kjerne = [(1, 8)]
-- Tall som motsier hverandre: 6 hvis også 33.4 fører fram, eller 15 av 14 dager.
#guard avvist [te 1 3 paab none (krev [(1, 14)]), bh 2 10 godkj none (some [.hvis (.forSent .p33_4) (.alltid (.sum 6)) (.alltid (.sum 14))])] = [1]
#guard avvist [te 1 3 paab none (krev [(1, 14)]), bh 2 10 godkj none (tall [15])] = [1]
#guard avvist [te 1 3 paab none (krev [(1, 14)]), bh 2 10 godkj none (some [.hvis (.forSent .p33_6_1) (.alltid (.sum 14)) (.alltid (.sum 6))])] = [1]

/-! ## S46 A og S35 A: datoene -/

def v (p : Punkt) (dato : Nat) : Varsel := ⟨p, .dokument 1, dato⟩
-- Varselet 2.10 er sendt før pålegget ble mottatt 5.10.
#guard avvist [te 1 6 (paab 5 .paaleggFraByggherren [v .p32_2 2])] = []
-- En forskrift endres. TE blir klar over det 20.10 og varsler 22.10.
#guard avvist [te 1 22 (paab 20 .lovEllerGebyr)] = []
-- R10: TE varslet i en annen sak 3.10 og ble klar over dette forholdet 20.10. Varselet avvises ikke.
#guard avvist [te 1 22 (paab 20) none (krev [(1, 20)] [⟨.p33_4, .annenSak 7, 3⟩])] = []
-- Et varsel som er datert etter brevet, avvises.
#guard avvist [te 1 22 (paab 20) none (krev [(1, 20)] [⟨.p33_4, .annenSak 7, 23⟩])] = [0]

/-! ## S47 B: varselet og kravet besvares sammen -/

def varslet : List H := [te 1 1 paab, te 2 1 none none none [.p34_1_2]]
def vs2 : Varsel := ⟨.p34_1_2, .brev 2, 1⟩
#guard avvist (varslet ++ [bh 3 5 none none none [vs2]]) = []
def e47 : List H := varslet ++ [te 3 20 none (krev [(1, 500)] [vs2])]
#guard avvist (e47 ++ [bh 4 21 none none none [vs2]]) = [3]
def forSentEller (n : Nat) : Option Svar := some [.hvis (.forSent .p34_1_2) (.alltid (.sum 0)) (.alltid (.sum n))]
#guard avvist (e47 ++ [bh 4 34 godkj (forSentEller 400)]) = []
-- L5: Har saken et varsel, må TE velge.
#guard avvist (varslet ++ [te 3 20 none (krev [(1, 500)])]) = [2]
#guard avvist (varslet ++ [te 3 20 none (krev [(1, 500)] [⟨.p34_1_2, .brevetSelv, 20⟩])]) = []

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

def ordre310 : Varsel := ⟨.p33_4, .annenSak 7, 3⟩
#guard avvist [te 1 12 (paab 9 .paaleggFraByggherren) none (krev [(1, 20)] [ordre310])] = []
def trukket : List H := varslet ++ [te 3 5 (some .trekker)]
#guard slutt trukket
#guard avvist (trukket ++ [te 4 8 paab (krev [(1, 90)] [vs2])]) = []

/-! ## S32 B: beløpene står når pålegget frafalles -/

def paal (d : Nat := 1) : Option OmForholdet := paab d .paaleggFraByggherren
def e32 : List H := [te 1 1 paal (krev [(1, 300)]), bh 2 5 avslag (tall [100]), te 3 7 none godta]
#guard sm e32 = 0
#guard sm (e32 ++ [bh 4 9 frafall]) = 100
-- Frafallet står etter en ny påberopelse, til BH avslår i et nytt svar (GR-U41).
#guard sm (e32 ++ [bh 4 9 frafall, te 5 11 paal]) = 100
#guard sm (e32 ++ [bh 4 9 frafall, te 5 11 paal, bh 6 12 avslag]) = 0

/-! ## L9: et eldre varsel når kravet er besvart -/

def e9 : List H := e39 ++ [te 3 12 none (some (.viserTil [(1, ⟨.p34_1_2, .dokument 5, 2⟩)]))]
#guard avvist e9 = []
#guard ved e9 = ved e39
#guard sm (e9 ++ [bh 4 14 none (tall [500])]) = 500

/-! ## VS-U88: forespørselen etter 33.6.2 -/

def spurt : List H := [te 1 1 paab, bh 2 3 godkj none none [] true]
def sent (p : Punkt) (a b : Nat) : Option Svar := some [.hvis (.forSent p) (.alltid (.sum a)) (.alltid (.sum b))]
#guard avvist (spurt ++ [te 3 9 none none (krev [(1, 14)]), bh 4 11 none none (sent .p33_6_1 6 14)]) = [3]
#guard avvist (spurt ++ [te 3 9 none none (krev [(1, 14)]), bh 4 11 none none (sent .p33_6_2 0 14)]) = []
#guard avvist (spurt ++ [te 3 9 none none none [] true, te 4 20 none none (krev [(1, 14)]), bh 5 22 none none (sent .p33_6_1 6 14)]) = []
#guard avvist [te 1 1 paab none (krev [(1, 14)]), bh 2 3 none none none [] true] = [1]

/-! ## Saken åpnes igjen (OV-U144, OV-U146, OV-U147) -/

def igjen : List H := godtattAvslag ++ [bh 5 11 godkj]
#guard !slutt igjen
#guard sm igjen = 0
#guard sm (igjen ++ [te 6 13 none (krev [(1, 300)]), bh 7 15 none (tall [300])]) = 300
#guard avvist (godtattAvslag ++ [te 5 11 none (krev [(1, 300)])]) = [4]
#guard avvist (godtattAvslag ++ [.ordre ⟨false, [], []⟩]) = [4]
#guard avvist (godtattAvslag ++ [te 5 11 none none none [.p33_4], .ordre ⟨false, [], []⟩]) = []

/-! ## R12: vernet følger dagene i svaret på forespørselen -/

/-- BH spør 3.10, og TE krever 14 dager i brev 3 den 9.10. -/
def svarte : List H := spurt ++ [te 3 9 none none (krev [(1, 14)])]
def viser3 : List Varsel := [⟨.p33_6_1, .brev 3, 9⟩]
-- TE sender de samme dagene på nytt og viser til svaret. BH kan ikke si at de kom for sent.
#guard avvist (svarte ++ [te 4 20 none none (krev [(1, 14)] viser3), bh 5 22 none none (sent .p33_6_1 6 14)]) = [4]
-- Uten henvisningen kan BH det.
#guard avvist (svarte ++ [te 4 20 none none (krev [(1, 14)]), bh 5 22 none none (sent .p33_6_1 6 14)]) = []
-- TE krever 20 dager. Innsigelsen gjelder bare de seks nye, og tallet kan ikke gå under 14.
#guard avvist (svarte ++ [te 4 20 none none (krev [(1, 20)] viser3), bh 5 22 none none (sent .p33_6_1 14 20)]) = []
#guard avvist (svarte ++ [te 4 20 none none (krev [(1, 20)] viser3), bh 5 22 none none (sent .p33_6_1 6 20)]) = [4]
-- Mener BH at bare 10 dager er riktig uansett, er 10 tallet i begge tilfellene.
#guard avvist (svarte ++ [te 4 20 none none (krev [(1, 20)] viser3), bh 5 22 none none (sent .p33_6_1 10 10)]) = []
-- Henvisningen kan også komme i et kort brev (L9).
#guard avvist (svarte ++ [te 4 20 none none (krev [(1, 14)]), te 5 21 none none (some (.viserTil [(1, ⟨.p33_6_1, .brev 3, 9⟩)])),
  bh 6 22 none none (sent .p33_6_1 6 14)]) = [5]

/-! ## R2: regningsarbeid har ikke noe beløp å svare på -/

def regning : List H := [te 1 1 paab (some (.krever [⟨1, .form .regning, []⟩] [])), bh 2 3 godkj]
#guard avvist (regning ++ [bh 3 5 none (tall [50])]) = [2]
#guard (ved (regning ++ [bh 3 5 none (some [.alltid (.form .regning)])])).avklart = some [(1, .form .regning)]
#guard avvist (regning ++ [bh 3 5 none (some [.alltid (.form .enhetspriser)])]) = []
-- BH avslår kravposten.
#guard avvist (regning ++ [bh 3 5 none (tall [0])]) = []
-- At varselet etter 34.4 kom for sent, er en merknad uten et eget tall.
#guard avvist (regning ++ [bh 3 5 none (some [.hvis (.forSent .p34_4) (.alltid (.sum 0)) (.alltid (.form .regning))])]) = [2]

/-! ## De andre svarene -/

-- 49 B: Pålegget er godkjent, og TE kan likevel trekke påberopelsen. En endringsordre sperrer.
def godkjentPaal : List H := [te 1 1 paal (krev [(1, 300)]), bh 2 5 godkj]
#guard slutt (godkjentPaal ++ [te 3 7 (some .trekker)])
#guard avvist (godkjentPaal ++ [.ordre ⟨false, [(1, 300)], []⟩, te 3 7 (some .trekker)]) = [3]
-- 48 A: TE krever 600 000 kr, BH avslår forholdet og sier 600 000 kr hvis det gir rett. Så frafaller BH pålegget.
#guard sm [te 1 1 paal (krev [(1, 600)]), bh 2 5 avslag (tall [600]), bh 3 9 frafall] = 600
#guard sm [te 1 1 paal (krev [(1, 600)]), bh 2 5 avslag (tall [600]), bh 3 9 frafall, bh 4 12 none (tall [120])] = 0
-- 8 A: To kravposter bygger på det samme varselet, og BH gjør innsigelse mot det bare for den ene.
#guard avvist (varslet ++ [te 3 20 none (krev [(1, 300), (2, 200)] [vs2]),
  bh 4 22 godkj (some [.hvis (.forSent .p34_1_2) (.alltid (.sum 0)) (.alltid (.sum 300)), .alltid (.sum 200)])]) = []
-- 24-10c: TE godtar 400 000 kr 14.10, og BH svarer 300 000 kr 20.10. Det er ikke lenger sammenfall.
def godtatt400 : List H := e38 ++ [bh 3 12 none (tall [400]), te 4 14 none godta]
#guard sm godtatt400 = 400
#guard sm (godtatt400 ++ [bh 5 20 none (tall [300])]) = 0
-- R4: BH frafaller innsigelsen ved å gi 400 000 kr i en endringsordre.
#guard (kjoer fasit (e39 ++ [.ordre ⟨false, [(1, 400)], []⟩])).kjerne.ordre = some ⟨false, [(1, 400)], []⟩
-- R6: Varslene om vederlaget og fristen står i det samme brevet som påberopelsen.
#guard (kjoer fasit [te 1 1 paab none none [.p33_4, .p34_1_2]]).kjerne.varslet = [⟨.p33_4, .brev 1, 1⟩, ⟨.p34_1_2, .brev 1, 1⟩]

end HeleBrev.Eksempler
