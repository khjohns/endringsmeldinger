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
  bh 4 28 godkj none (some { forSent := true, svaretForSent := [2], poster := [{ resten := .dager none 5 }, { forSent := b, svaretForSent := b, resten := .dager none 6 }] })] 5 29
#guard decide (faar (fristB .gjelderIkke) = navngitt [(1, 0), (2, 6)]) && decide (faar (fristB .ingenting) = navngitt [(1, 0), (2, 0)])
-- OV-U115 punkt 25: Godkjenner BH betongen helt, er det likevel ikke enighet om den før TE godtar svaret, for innsigelsen mot armeringen står i det samme svaret.
def bareArmeringen : List H := [toArbeider, bh 2 7 godkj (some { forSent := true, poster := [{ kr 120000 with forSent := .gjelderIkke }, kr 80000] })]
#guard decide ((ved bareArmeringen).sammenfall = none) && decide ((ved (bareArmeringen ++ [te 3 9 none godta])).sammenfall = navngitt [(1, 120000), (2, 0)])
#guard decide ((ved [toArbeider, bh 2 7 godkj (kroner [120000, 80000])]).sammenfall = navngitt [(1, 120000), (2, 80000)])

-- 76 D punkt 4 (C3 og G1): BH spør i den ene saken, og TE krever dager i den andre uten å si at det er et svar. Kravet vises ved forespørselen.
def koe1 : List H := [te 1 1 paab none none [.p33_4], spoer 2 10]
def koe2 : List H := [te 11 19 paab, te 12 20 none none (krev [(1, 14)]), bh 13 31 godkj none (frist none [2] none none 14)]
#guard avvist koe2 (arven koe1) = [] && (kjoer fasit koe2 (arven koe1)).kjerne.forespoersler.map (·.etter) = [[⟨12, 20, [(1, 14)], false⟩]]

/-! ## 81 A: innsigelser BH ikke kan gjøre -/

-- GR-U41 punkt 2: Frafaller BH pålegget, kan de ikke ha innsigelsen etter 32.2 i det samme svaret. HF-U27: De kan gjøre den i et nytt svar.
def frafallOgForSent : List H := [te 1 1 paal (krev [(1, 300)]), bh 2 5 (forSent322 .frafalt), bh 3 5 frafall, bh 4 6 (forSent322 .godkjent)]
#guard avvist frafallOgForSent = [1]
-- OV-U115 punkt 23: TE har ikke sagt at kravposten er for utgifter som skal varsles særskilt. Da kan BH ikke ha innsigelsen etter 34.1.3.
def ikkeSaerskilt : List H := [te 1 1 paab (krev [(1, 300)]), bh 2 5 godkj (some { poster := [{ resten := .beloep (some ([kravetSelv .p34_1_3 1], 100)) 300 }] })]
#guard avvist ikkeSaerskilt = [1]
-- 77 D: TE påberoper en endring. BH mener at det ikke er en, men kan ikke ha innsigelsen etter 34.1.2.
def ikkeEndring : List H := [te 1 1 paal (krev [(1, 300)]), bh 2 5 avslag (forSentEller 300)]
#guard avvist ikkeEndring = [1]

/-- Forløpene som skrives ut. Hvert har én eller flere saker, og det en sak vet om de forrige, følger med til den neste. -/
def forloepene : List (String × List (List H)) := [
  ("en-aarsak-to-hindre", [enAarsak]), ("en-aarsak-for-sent", [enAarsakForSent]), ("nytt-varsel-etter-svaret", [godtatt nyttVarsel 5 30]), ("nytt-dokument-etter-svaret", [godtatt nyttDokument 5 30]),
  ("noen-av-dagene-11-av-15", [noenAvDagene (some 11)]), ("noen-av-dagene-uten-tall", [noenAvDagene none]), ("to-innsigelser", [toInnsigelser none 6 11]), ("to-innsigelser-motsier", [toInnsigelser (some 7) 6 11]),
  ("funn-1", [toInnsigelser (some 0) 6 11]), ("funn-2-dager", [funn2]), ("funn-2-kroner", [funn2kr]), ("funn-2-ikke-betongen", [betong .gjelderIkke]), ("funn-2-ingenting-om-betongen", [betong .ingenting]),
  ("funn-3-tapt", [funn3 none]), ("funn-3-ord", [funn3 (some 1)]), ("funn-4", [funn4, funn4ny]), ("funn-5-trukket", [funn5 .trekker, funn5ny]), ("funn-5-godtatt", [funn5 .godtarAvslaget, funn5ny]),
  ("funn-6", [funn6]), ("funn-6-dokument", [funn6dok]), ("funn-7", [funn7]), ("funn-8", [funn8]), ("funn-9-a", [funn9 1]), ("funn-9-b", [funn9 2]), ("funn-10-a", [funn10a]), ("funn-10-b", [funn10b]), ("80-a-innsigelse", [funn10c]), ("81-a-frafall", [frafallOgForSent]), ("81-a-ikke-saerskilt", [ikkeSaerskilt]), ("81-a-ikke-endring", [ikkeEndring]),
  ("funn-12", [funn12]), ("78-c-avslag-og-to-kravposter", [samlet ++ [bh 5 11 none (kroner [120000, 80000])]]), ("78-c-frister", [fristB .gjelderIkke]), ("79-a", [glemt ++ [kortBrev 3 35 3]]),
  ("krav-i-en-annen-sak", [koe1, koe2]), ("rs-31", [rs31 (some .justerteEnhetspriser)]), ("rs-31-uten-svar", [rs31 none]), ("rs-31-tilbud", [rs31 (some .justerteEnhetspriser) true ++ [te 3 5 none godta]]),
  ("fast-sum-regning-ord", [fastSum (.medOrd 1)]), ("fast-sum-regning-uten-ord", [fastSum .ingenting]),
  ("v30-v38", [justert true ++ [bh 2 3 godkj (formsvar (some .enhetspriser) none j3), te 3 5 none godta]]), ("v31-v33", [justert true ++ [bh 2 3 godkj (formsvar (some .regning) (some .enhetspriser) j3), te 3 5 none godta]]),
  ("tilbud-og-avslag", [justert ++ [bh 2 3 godkj (formsvar (some .enhetspriser) none [] j33 false none true), te 3 5 none godta]])]
#guard forloepene.all fun x => decide (x.2 ≠ [])

end HeleBrev.Funnene
