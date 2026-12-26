import Eksempler

/-! # Forløpene fra bestillingen, og de tolv funnene fra Codex på `be917fe`

Dagen er dagen i mars. Hvert forløp er en prøve mot vedtaket som står over det, og skrives også til `resultater/funnene.jsonl`, så det kan kjøres mot kjernen. -/

namespace HeleBrev.Funnene
open Eksempler

/-- Utfallet når TE godtar svaret. -/
def godtatt (h : List H) (nr d : Nat) : List H := h ++ [te nr d none none godta]
def faar (h : List H) (a : Arv := {}) : Option (List (Navn × Oppgjoer)) := (fri h a).avklart

/-! ## Forløpene fra bestillingen -/

-- 1. 76 D punkt 1 og 2: Én årsak hindrer to ting, 5 og 6 dager, og TE varslet én gang. Kravet på 11 dager viser til varselet, og BH godkjenner det.
def enAarsak : List H := [te 1 1 paab none none [.p33_4], te 2 15 none none (krev [(1, 11)]), bh 3 28 godkj none (dager [11])]
#guard avvist enAarsak = [] && viser enAarsak = [kravetSelv .p33_4 1] && decide (faar enAarsak = navngitt [(1, 11)])
-- Sier BH at varselet kom for sent for de 6, og skriver 5, får TE 5.
def enAarsakForSent : List H := godtatt (enAarsak.take 2 ++ [bh 3 28 godkj none (frist (some (some 5)) [] none none 11)]) 4 29
#guard avvist enAarsakForSent = [] && decide (faar enAarsakForSent = navngitt [(1, 5)])

-- 2. 76 D punkt 2: TE varsler om det samme på nytt etter at kravet er besvart. Kravet, svaret og retten til å godta er de samme, og kravet viser bare til det første varselet.
def besvart : List H := [te 1 1 paab none none [.p33_4], te 2 15 none none (krev [(1, 11)]), bh 3 28 godkj none (frist (some (some 4)) [] none none 11)]
def nyttVarsel : List H := besvart ++ [te 4 29 none none none [.p33_4]]
#guard avvist (godtatt nyttVarsel 5 30) = [] && decide (fri nyttVarsel = fri besvart) && viser nyttVarsel = [kravetSelv .p33_4 1]
#guard decide (faar (godtatt nyttVarsel 5 30) = navngitt [(1, 4)]) && decide (faar (godtatt besvart 5 30) = navngitt [(1, 4)])
-- Det samme når TE i stedet viser til et varsel i et dokument fra 1.3 i et kort brev.
def nyttDokument : List H := besvart ++ [kortBrev 4 29 1]
#guard avvist (godtatt nyttDokument 5 30) = [] && decide (faar (godtatt nyttDokument 5 30) = navngitt [(1, 4)])

-- 3. 76 D punkt 3: Innsigelsen gjelder bare noen av de 15 dagene. BH godkjenner 11 hvis den fører fram, og ellers 15.
def noenAvDagene (n : Option Nat) : List H := godtatt [te 1 1 paab none none [.p33_4], te 2 15 none none (krev [(1, 15)]), bh 3 28 godkj none (frist (some n) [] none none 15)] 4 29
#guard decide (faar (noenAvDagene (some 11)) = navngitt [(1, 11)]) && tallene (fri (noenAvDagene (some 11))) = [11, 15]
-- Skriver de ikke noe, er det 0.
#guard decide (faar (noenAvDagene none) = navngitt [(1, 0)])

-- 4. 76 D punkt 5 og 6: Innsigelsen etter 33.4 gjelder vinterarbeidet (6 dager), og den etter 33.6.2 gjelder stein (5 dager). BH ba om dagene 10.3.
def stein : List H := [te 1 1 paab none none [.p33_4], spoer 2 10, te 3 15 none none (krev [(1, 11)])]
def toInnsigelser (a : Option Nat) (b c : Nat) : List H := godtatt (stein ++ [bh 4 28 godkj none (frist (some a) [2] (some b) none c)]) 5 29
#guard avvist (toInnsigelser none 6 11) = [] && tallene (fri (toInnsigelser none 6 11)) = [0, 6, 11] && decide (faar (toInnsigelser none 6 11) = navngitt [(1, 0)])
-- Et svar der det første tallet er høyere enn det neste, avvises.
#guard avvist (toInnsigelser (some 7) 6 11) = [3, 4]

/-! ## De tolv funnene -/

-- Funn 1 (76 D punkt 6): De 5 dagene som bare den ene innsigelsen lar stå, kan ikke komme fra en fordeling, for dagene deles ikke. TE får det BH skrev.
#guard decide (faar (toInnsigelser (some 0) 6 11) = navngitt [(1, 0)]) && decide (faar (toInnsigelser (some 5) 6 11) = navngitt [(1, 5)])

-- Funn 2, dager (76 D punkt 3): Bare innsigelsen etter 33.4 mot stein. Vinterdagene står når BH skriver det.
def funn2 : List H := godtatt (stein ++ [bh 4 28 godkj none (frist (some (some 6)) [] none none 11)]) 5 29
#guard decide (faar funn2 = navngitt [(1, 6)])
-- Funn 2, kroner (77 D og 78 C): BH skriver selv tallet for innsigelsen etter 34.1.2, og beløpet deles ikke.
def funn2kr : List H := [te 1 1 paab none none [.p34_1_2], te 2 15 none (krev [(1, 150)]), bh 3 28 godkj (forSentEller 150 (some 100)), te 4 29 none godta]
#guard decide ((ved funn2kr).avklart = navngitt [(1, 100)])

-- Funn 3 (VS-U158 og 77 D): Avslaget på justeringen står når TE godtar, også med innsigelsen etter 34.1.2. BH beskriver med ord hva som står igjen.
def funn3 (ord : Option Nat) : List H := [te 1 1 paab none none [.p34_1_2], te 2 15 none (krevForm .justerteEnhetspriser true),
  bh 3 28 godkj (formsvar (some .enhetspriser) none [kravetSelv .p34_1_3 2] [kravetSelv .p34_3_3 2] true ord), te 4 29 none godta]
#guard decide ((ved (funn3 none)).avklart = some [(1, .tapt)]) && decide ((ved (funn3 (some 1))).avklart = some [(1, .staarIgjen 1 (.begrenset .enhetspriser [.p34_1_3]))])

-- Funn 4 (P17 og 76 D punkt 4): BH spurte i dokument 7 den 10.3, og TE svarte 15.3. Datoen kan ikke rettes til 20.3, heller ikke i en ny sak, men til 12.3.
def funn4 : List H := [te 1 1 paab none none [.p33_4], te 2 15 none none (krev [(1, 6)]) [] [.dokument 7] [(7, 10)], retterDok 3 21 7 20, retterDok 4 21 7 12, te 5 22 (some .trekker)]
def funn4ny : List H := [te 11 23 paab, retterDok 12 24 7 20]
#guard avvist funn4 = [2] && avvist funn4ny (arven funn4) = [1]

-- Funn 5 (P20): Den nye saken viser om TE trakk påberopelsen eller godtok avslaget, med datoen og brevet.
def funn5 (o : OmForholdet) : List H := [te 1 1 paab none none [.p33_4], spoer 2 10, bh 3 15 avslag, te 4 18 (some o)]
def funn5ny : List H := [te 11 21 paab, te 12 21 none none (krev [(1, 8)]) [] [.brev 2]]
#guard decide ((arven (funn5 .trekker)).avsluttet = some ⟨4, 18, false⟩) && decide ((arven (funn5 .godtarAvslaget)).avsluttet = some ⟨4, 18, true⟩)
-- 76 D punkt 4: Der svarer TE på forespørselen fra den gamle saken.
#guard (kjoer fasit funn5ny (arven (funn5 .trekker))).kjerne.forespoersler.map (·.etter) = [[⟨12, 21, [(1, 8)], true⟩]]

-- Funn 6 (76 D punkt 4): TE sier selv hvilket brev som svarer. Har de krevd dager etter forespørselen uten å si det, vises kravet, og svaret mangler ikke.
def funn6 : List H := [te 1 1 paab none none [.p33_4], spoer 2 10, te 3 15 none none (krev [(1, 6)]), te 4 20 none none (krev [(1, 8)]) [] [.brev 2]]
#guard (kjoer fasit funn6).kjerne.forespoersler.map (·.etter) = [[⟨3, 15, [(1, 6)], false⟩, ⟨4, 20, [(1, 8)], true⟩]]
-- I et dokument vises bare brevene TE sier svarer på det. Et senere krav uten henvisningen vises som et krav.
def funn6dok : List H := [te 1 1 paab none none [.p33_4], te 2 15 none none (krev [(1, 6)]), te 3 20 none none (krev [(1, 8)]) [] [.dokument 7] [(7, 10)], te 4 22 none none (krev [(1, 9)])]
#guard (kjoer fasit funn6dok).kjerne.forespoersler.map (·.etter) = [[⟨3, 20, [(1, 8)], true⟩, ⟨4, 22, [(1, 9)], false⟩]]

-- Funn 7 (76 D punkt 6): Bare den siste av to spesifiseringer etter 33.6.1 kom for sent. BH skriver ett tall, 7 av 11.
def funn7 : List H := godtatt [te 1 1 paab none none [.p33_4], te 2 5 none none none [.p33_6_1], te 3 15 none none (krev [(1, 11)] [kravetSelv .p33_6_1 2, kravetSelv .p33_6_1 3]),
  bh 4 28 godkj none (frist none [] none (some 7) 11)] 5 29
#guard decide (faar funn7 = navngitt [(1, 7)])

-- Funn 8 (76 D punkt 5): To forespørsler og ett krav. Innsigelsen gjelder begge, uten en fordeling.
def funn8 : List H := godtatt [te 1 1 paab none none [.p33_4], spoer 2 10, spoer 3 11, te 4 15 none none (krev [(1, 11)]), bh 5 28 godkj none (frist none [2, 3] none none 11)] 6 29
#guard avvist funn8 = [] && decide (faar funn8 = navngitt [(1, 0)])

-- Funn 9 (P11 og P12): Innsigelsen etter 34.1.3 sier hvilket varsel den gjelder. TE bytter varselet etterpå, og svaret viser fortsatt det gamle.
def funn9 (g : Nat) : List H := [(te 1 1 paab (some (.krever [⟨1, .sum 100, [drift g], true⟩] []))).med [(g, 1)],
  bh 2 16 godkj (some { poster := [{ resten := .beloep (some ([drift g], 0)) 100 }] }), (te 3 17 none (some (.viserTil [(1, drift g, drift 3)]))).med [(3, 1)], te 4 18 none godta]
#guard avvist (funn9 1) = [] && decide ((ved (funn9 1)).svar ≠ (ved (funn9 2)).svar) && decide ((ved (funn9 1)).avklart = navngitt [(1, 0)])

-- Funn 10 (80 A): Påberopelsen bygger på to varsler etter 32.2, og BH mener at bare det siste kom for sent. Da har de ingen innsigelse, og godkjenningen gjelder. Innsigelsen kan ikke gjøres mot det ene varselet.
-- Har de en innsigelse, er svaret avslag når den fører fram.
def paaberoptMedTo : H := (te 1 5 (paab 1 .paaleggFraByggherren [dok .p32_2 2, dok .p32_2 4])).med [(2, 2), (4, 4)]
def funn10a : List H := [paaberoptMedTo, bh 2 10 (some (.hvis (.forSent .p32_2 [dok .p32_2 4]) .godkjent (.alltid .godkjent))), bh 3 11 (forSent322 .godkjent .godkjent), bh 4 12 godkj]
def funn10c : List H := [paaberoptMedTo, bh 2 10 (forSent322 .godkjent), te 3 12 (some .godtarAvslaget)]
#guard avvist funn10a = [1, 2] && (kjoer fasit funn10a).kjerne.forhold.avklart fasit
#guard avvist funn10c = [] && !(kjoer fasit funn10c).kjerne.forhold.avklart fasit && !(kjoer fasit funn10c).kjerne.forhold.staar
-- 76 D punkt 4: BH kan be om dagene så lenge saken er åpen, også når TE har godtatt innsigelsen etter 32.2, og etter at TE har krevd dager.
def funn10b : List H := [te 1 1 paal none none [.p33_4], bh 2 2 (forSent322 .godkjent), te 3 3 (some .godtarAvslaget), spoer 4 10]
#guard avvist funn10b = [] && avvist (stein ++ [spoer 4 16, spoer 5 17]) = [] && (kjoer fasit (stein ++ [spoer 4 16])).kjerne.forespoersler.map (·.krevdFoer) = [false, true]

-- Funn 11 (OV-U150 punkt 3): Når et standpunkt først ble gitt, er tatt ut av modellen. Ingen regel leser det, og datoen for brevet er lagret.

-- Funn 12 (77 D, 76 D punkt 4, OV-U115 punkt 21 og P16): en forespørsel som ikke finnes, et eget varsel etter 33.6.2, en frist som ikke er krevd, to tomme brev og to svar på det samme varselet.
def funn12 : List H := [te 1 1 paab none none [.p33_4], te 2 5 none none none [] [.brev 99], te 3 5 none none none [.p33_6_2], te 4 5 none none (krev [(1, 6)] [] [99, 99]), te 5 5, bh 6 6,
  bh 7 6 none none none [(kravetSelv .p33_4 1, true), (kravetSelv .p33_4 1, false)]]
#guard avvist funn12 = [1, 2, 3, 4, 5, 6]

/-! ## 78 C -/

-- Innsigelsene etter 33.4 og 33.6.2 gjelder bare frist A (5 dager), og ikke frist B (6 dager). TE får 0 og 6.
def fristB (b : Sagt) : List H := godtatt [te 1 1 paab none none [.p33_4], spoer 2 10, te 3 15 none none (krev [(1, 5), (2, 6)]),
  bh 4 28 godkj none (some { forSent := true, svaretForSent := [.brev 2], poster := [{ resten := .dager none 5 }, { forSent := b, svaretForSent := b, resten := .dager none 6 }] })] 5 29
#guard decide (faar (fristB .gjelderIkke) = navngitt [(1, 0), (2, 6)]) && decide (faar (fristB .ingenting) = navngitt [(1, 0), (2, 0)])
-- OV-U115 punkt 25: Godkjenner BH betongen helt, er det likevel ikke enighet om den før TE godtar svaret, for innsigelsen mot armeringen står i det samme svaret.
def bareArmeringen : List H := [toArbeider, bh 2 7 godkj (some { forSent := true, poster := [{ kr 120000 with forSent := .gjelderIkke }, kr 80000] })]
#guard decide ((ved bareArmeringen).sammenfall = none) && decide ((ved (bareArmeringen ++ [te 3 9 none godta])).sammenfall = navngitt [(1, 120000), (2, 0)])
#guard decide ((ved [toArbeider, bh 2 7 godkj (kroner [120000, 80000])]).sammenfall = navngitt [(1, 120000), (2, 80000)])

-- 76 D punkt 4 (C3 og G1): BH spør i den ene saken, og TE krever dager i den andre uten å si at det er et svar. Kravet vises ved forespørselen.
def koe1 : List H := [te 1 1 paab none none [.p33_4], spoer 2 10]
def koe2 : List H := [te 11 19 paab, te 12 20 none none (krev [(1, 14)]), bh 13 31 godkj none (frist none [2] none none 14)]
#guard avvist koe2 (arven koe1) = [] && (kjoer fasit koe2 (arven koe1)).kjerne.forespoersler.map (·.etter) = [[⟨12, 20, [(1, 14)], false⟩]]

/-! ## 82 B: innsigelsen etter 32.2, og subsidiært frafall -/

def forholdet (h : List H) : Forhold := (kjoer fasit h).kjerne.forhold
def erAvklart (h : List H) : Bool := (forholdet h).avklart fasit
/-- TE påberoper et pålegg og krever 300 kr. BH mener at varselet kom for sent, frafaller pålegget for det tilfellet at det ikke fører fram, og godkjenner beløpet. -/
def subsidiaertFrafalt : List H := [te 1 1 paal (krev [(1, 300)]), bh 2 5 (forSent322 .frafalt) (kroner [300])]
-- Det subsidiære frafallet gjør ikke forholdet avklart. Et frafall uten innsigelse gjør det (GR-U41 punkt 3).
#guard avvist subsidiaertFrafalt = [] && !erAvklart subsidiaertFrafalt && sm subsidiaertFrafalt = 0
#guard sm [te 1 1 paal (krev [(1, 300)]), bh 2 5 frafall (kroner [300])] = 300
-- Godtar TE svaret, er retten tapt, og kravet faller bort. Saken er åpen (HF-U35 punkt 10). BH kan frafalle pålegget uten innsigelse etterpå, eller gi en endringsordre.
def frafallGodtatt : List H := subsidiaertFrafalt ++ [te 3 7 (some .godtarAvslaget)]
def frafallEtterpaa : List H := frafallGodtatt ++ [bh 4 9 frafall, te 5 10 none (krev [(1, 200)]), bh 6 11 none (kroner [200])]
def ordreEtterpaa : List H := frafallGodtatt ++ [eo false []]
#guard avvist frafallGodtatt = [] && !(forholdet frafallGodtatt).staar && !erAvklart frafallGodtatt && !avsluttet fasit (kjoer fasit frafallGodtatt).kjerne && (kjoer fasit frafallGodtatt).kjerne.spor.vederlag.krav = none
#guard avvist frafallEtterpaa = [] && erAvklart frafallEtterpaa && sm frafallEtterpaa = 200 && avvist ordreEtterpaa = []
-- HF-U37: Avslår BH subsidiært, er saken avsluttet.
#guard avsluttet fasit (kjoer fasit [te 1 1 paal, bh 2 5 (forSent322 .avslaatt), te 3 7 (some .godtarAvslaget)]).kjerne
-- HF-U27: BH frafaller pålegget, og gjør innsigelsen i et nytt svar. Det nye svaret erstatter det forrige, og forholdet er ikke lenger avklart (GR-U41 punkt 3).
def innsigelsenEtterFrafallet : List H := [te 1 1 paal (krev [(1, 300)]), bh 2 5 frafall (kroner [300]), bh 3 6 (forSent322 .frafalt)]
#guard avvist innsigelsenEtterFrafallet = [] && sm (innsigelsenEtterFrafallet.take 2) = 300 && sm innsigelsenEtterFrafallet = 0
-- P12: Har TE påberopt forholdet på nytt, kan de ikke godta innsigelsen i det forrige svaret, for det var ikke bare et avslag.
def frafallNyVersjon : List H := subsidiaertFrafalt ++ [te 3 7 paal, te 4 8 (some .godtarAvslaget)]
#guard avvist frafallNyVersjon = [3]
-- GR-U41 punkt 1: BH kan bare frafalle sitt eget pålegg, også subsidiært.
def frafallMyndighet : List H := [te 1 1 (paab 1 .paaleggFraMyndighet), bh 2 5 (forSent322 .frafalt)]
#guard avvist frafallMyndighet = [1]

/-! ## 83 A: innsigelsen når BH mener at TE krever noe som skulle vært varslet, uten å si det (VS-U167) -/

-- Eksempel 1 i spørsmål 83: TE krever 300 000 kr og sier ikke at kravposten er for utgifter som skal varsles særskilt. BH mener det, og at varselet etter 34.1.3 mangler. TE godtar, og får det BH skrev.
def ikkeSaerskilt : List H := [te 1 1 paab (krev [(1, 300000)]), bh 2 5 godkj (some { poster := [{ resten := .beloep (some ([], 100000)) 300000 }] }), te 3 7 none godta]
#guard avvist ikkeSaerskilt = [] && decide ((ved ikkeSaerskilt).avklart = navngitt [(1, 100000)])
-- Eksempel 2: TE påberoper et pålegg. BH mener at det ikke er en endring, og at varselet etter 34.1.2 mangler. Godkjenner de forholdet etterpå, gjelder innsigelsen TE godtok.
def ikkeEndring : List H := [te 1 1 paal (krev [(1, 300000)]), bh 2 5 avslag (forSentEller 300000), te 3 7 none godta, bh 4 9 godkj]
#guard avvist ikkeEndring = [] && (ved (ikkeEndring.take 3)).avklart = none && decide ((ved ikkeEndring).avklart = navngitt [(1, 0)])
-- 34.1.2 når TE har varslet ved en endring, og ikke har krevd noe ennå: BH svarer på varselet for seg.
def varselVedEndring : List H := [te 1 1 paal none none [.p34_1_2], bh 2 5 none none none [(kravetSelv .p34_1_2 1, true)]]
#guard avvist varselVedEndring = []
-- 32.2: TE påberoper svikt, og ikke en endring. BH mener at det er en endring, og at varselet etter 32.2 mangler.
def sviktEllerEndring : List H := [te 1 1 paab, bh 2 5 (forSent322 .godkjent), te 3 7 (some .godtarAvslaget)]
#guard avvist sviktEllerEndring = [] && !erAvklart sviktEllerEndring && !avsluttet fasit (kjoer fasit sviktEllerEndring).kjerne
-- 34.3.3: TE krever enhetspriser, og sier ikke at de er justert. BH mener at de er det, og at varselet om justeringen mangler.
def justertUtenAaSiDet : List H := [te 1 1 paab (krevForm .enhetspriser), bh 2 5 godkj (some { poster := [{ resten := .form none (some []) (some .justerteEnhetspriser) none }] }), te 3 7 none godta]
#guard avvist justertUtenAaSiDet = [] && decide ((ved justertUtenAaSiDet).avklart = some [(1, .begrenset .justerteEnhetspriser [.p34_3_3])])
-- Krever TE regningsarbeid eller en fast sum, gjelder ikke kravet enhetspriser, og BH kan ikke gjøre innsigelsen etter 34.3.3.
def justeringIkkeKrevd (v : Option Handling) : List H := [te 1 1 paab v, bh 2 5 godkj (some { poster := [{ resten := .form none (some []) (some .justerteEnhetspriser) none }] })]
#guard avvist (justeringIkkeKrevd (krevForm .regning)) = [1] && avvist (justeringIkkeKrevd (krev [(1, 300)])) = [1]
-- 34.4: Merknaden gjelder bare en kravpost som er krevd som regningsarbeid.
def merknadPaaFastSum : List H := [te 1 1 paab (krev [(1, 300)]), bh 2 5 godkj (some { poster := [{ kr 300 with merknad := some [] }] })]
#guard avvist merknadPaaFastSum = [1]
-- Alle innsigelsene i det samme svaret på en fast sum, uten at TE har vist til noe varsel.
def alleInnsigelsene : List H := [te 1 1 paal (krev [(1, 300)]), bh 2 5 (forSent322 .frafalt) (some { forSent := true, poster := [{ forSent := .godkjenner 50, resten := .beloep (some ([], 100)) 300 }] })]
#guard avvist alleInnsigelsene = [] && (ved alleInnsigelsene).svar.map (·.map (·.svar)) = some [.hvis (.forSent .p34_1_2) (.sum 50) (.hvis (.forSent .p34_1_3) (.sum 100) (.alltid (.sum 300)))]
-- 33.6.2: BH ba om dagene i en e-post 10.3. TE krever dager 15.3 og viser ikke til den. BH viser til e-posten og mener at svaret kom for sent. Partene avgjør om e-posten er nok (VS-U156).
def spurtIEpost (datoer : List (Nat × Dato) := [(7, 10)]) : List H := [te 1 1 paab none none [.p33_4], te 2 15 none none (krev [(1, 6)]),
  (bh 3 20 godkj none (some { svaretForSent := [.dokument 7], poster := [{ resten := .dager none 6 }] })).med datoer, te 4 21 none none godta]
#guard avvist spurtIEpost = [] && decide (faar spurtIEpost = navngitt [(1, 0)]) && (kjoer fasit spurtIEpost).kjerne.forespoersler = [{ sted := .dokument 7, datoFraBh := some 10 }]
-- Datoen må være med, og den er ikke senere enn brevet.
#guard avvist (spurtIEpost []) = [2, 3] && avvist (spurtIEpost [(7, 21)]) = [2, 3] && avvist (spurtIEpost [(7, 10), (8, 10)]) = [2, 3]
-- Viser TE til e-posten i kravet, med en annen dato, står begge datoene. Datoen fra BH endrer ikke den TE oppga.
def toDatoer : List H := [te 1 1 paab none none [.p33_4], te 2 15 none none (krev [(1, 6)]) [] [.dokument 7] [(7, 12)], (bh 3 20 godkj none (some { svaretForSent := [.dokument 7], poster := [{ resten := .dager none 6 }] })).med [(7, 10)]]
#guard avvist toDatoer = [] && (kjoer fasit toDatoer).kjerne.datoen (.dokument 7) = some 12 && (kjoer fasit toDatoer).kjerne.forespoersler.map (·.datoFraBh) = [some 10]

/-- Forløpene som skrives ut. Hvert har én eller flere saker, og det en sak vet om de forrige, følger med til den neste. -/
def forloepene : List (String × List (List H)) := [
  ("en-aarsak-to-hindre", [enAarsak]), ("en-aarsak-for-sent", [enAarsakForSent]), ("nytt-varsel-etter-svaret", [godtatt nyttVarsel 5 30]), ("nytt-dokument-etter-svaret", [godtatt nyttDokument 5 30]),
  ("noen-av-dagene-11-av-15", [noenAvDagene (some 11)]), ("noen-av-dagene-uten-tall", [noenAvDagene none]), ("to-innsigelser", [toInnsigelser none 6 11]), ("to-innsigelser-motsier", [toInnsigelser (some 7) 6 11]),
  ("funn-1", [toInnsigelser (some 0) 6 11]), ("funn-2-dager", [funn2]), ("funn-2-kroner", [funn2kr]), ("funn-2-ikke-betongen", [betong .gjelderIkke]), ("funn-2-ingenting-om-betongen", [betong .ingenting]),
  ("funn-3-tapt", [funn3 none]), ("funn-3-ord", [funn3 (some 1)]), ("funn-4", [funn4, funn4ny]), ("funn-5-trukket", [funn5 .trekker, funn5ny]), ("funn-5-godtatt", [funn5 .godtarAvslaget, funn5ny]),
  ("funn-6", [funn6]), ("funn-6-dokument", [funn6dok]), ("funn-7", [funn7]), ("funn-8", [funn8]), ("funn-9-a", [funn9 1]), ("funn-9-b", [funn9 2]), ("funn-10-a", [funn10a]), ("funn-10-b", [funn10b]), ("80-a-innsigelse", [funn10c]), 
  ("82-b-godtatt", [frafallGodtatt]), ("82-b-frafall-etterpaa", [frafallEtterpaa]), ("82-b-endringsordre-etterpaa", [ordreEtterpaa]), ("82-b-innsigelsen-etter-frafallet", [innsigelsenEtterFrafallet]), ("82-b-ny-versjon", [frafallNyVersjon]), ("82-b-myndighet", [frafallMyndighet]),
  ("83-a-34-1-3", [ikkeSaerskilt]), ("83-a-34-1-2", [ikkeEndring]), ("83-a-34-1-2-varselet", [varselVedEndring]), ("83-a-32-2", [sviktEllerEndring]), ("83-a-34-3-3", [justertUtenAaSiDet]), ("83-a-34-3-3-regning", [justeringIkkeKrevd (krevForm .regning)]), ("83-a-34-3-3-fast-sum", [justeringIkkeKrevd (krev [(1, 300)])]), ("83-a-34-4-fast-sum", [merknadPaaFastSum]), ("83-a-alle", [alleInnsigelsene]), ("83-a-33-6-2-e-post", [spurtIEpost]), ("83-a-33-6-2-uten-dato", [spurtIEpost []]), ("83-a-33-6-2-to-datoer", [toDatoer]),
  ("funn-12", [funn12]), ("78-c-avslag-og-to-kravposter", [samlet ++ [bh 5 11 none (kroner [120000, 80000])]]), ("78-c-frister", [fristB .gjelderIkke]), ("79-a", [glemt ++ [kortBrev 3 35 3]]),
  ("krav-i-en-annen-sak", [koe1, koe2]), ("rs-31", [rs31 (some .justerteEnhetspriser)]), ("rs-31-uten-svar", [rs31 none]), ("rs-31-tilbud", [rs31 (some .justerteEnhetspriser) true ++ [te 3 5 none godta]]),
  ("fast-sum-regning-ord", [fastSum (.medOrd 1)]), ("fast-sum-regning-uten-ord", [fastSum .ingenting]),
  ("v30-v38", [justert true ++ [bh 2 3 godkj (formsvar (some .enhetspriser) none j3), te 3 5 none godta]]), ("v31-v33", [justert true ++ [bh 2 3 godkj (formsvar (some .regning) (some .enhetspriser) j3), te 3 5 none godta]]),
  ("tilbud-og-avslag", [justert ++ [bh 2 3 godkj (formsvar (some .enhetspriser) none [] j33 false none true), te 3 5 none godta]])]
#guard forloepene.all fun x => decide (x.2 ≠ [])

end HeleBrev.Funnene
