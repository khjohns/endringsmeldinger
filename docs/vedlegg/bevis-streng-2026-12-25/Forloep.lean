import Eksempler

/-! # Den strenge regelen prøvd hardt

Forløpene viser hva hver part ser, og hva de taper på regelen. TE er totalentreprenøren, BH er byggherren. -/

namespace Streng.Forloep
open Eksempler

/-! ## H1: Alt er sagt på e-post før saken kommer inn i løsningen (spørsmål 24) -/

def ePoster := [teDok 1 (d 1003) [paaberop, krev P1 500000 [v1]], bhDok 2 (d 1005) [forSentFor v1 P1],
  teDok 3 (d 1008) [krev P1 450000 [v1]], bhDok 4 (d 1012) [ja, iTide v1, svar P1 400000], teDok 5 (d 1014) [godta P1]]
-- Løsningen viser ikke noe krav, og alle dokumentene har merket.
example : st ePoster P1 = .ikkeKrevd ∧ sum ePoster = 0 ∧ merkede ePoster = [1, 2, 3, 4, 5] := by decide
-- Tre brev viser det samme som e-postene. Det BH har sagt om varselet, har fortsatt merket når brevet ikke nevner det.
def ePosterOgBrev := ePoster ++ [teBrev 6 (d 1101) [paaberop, krev P1 450000 [v1]], bhBrev 7 (d 1103) [ja, svar P1 400000],
  teBrev 8 (d 1104) [godta P1]]
example : kort ePosterOgBrev P1 = (kr 400000, some 400000) ∧ merkede ePosterOgBrev = [2, 4] := by decide
-- To brev er nok når TE krever beløpet de har godtatt (24 A).
def toBrev := ePoster ++ [teBrev 6 (d 1101) [paaberop, krev P1 400000 [v1]], bhBrev 7 (d 1103) [ja, iTide v1, svar P1 400000]]
example : kort toBrev P1 = (kr 400000, some 400000) ∧ merker toBrev = [] := by decide
-- BH kan også svare rett på det registrerte kravet. Da er det nok med ett brev, og TE har ikke sendt noe.
def ettBrev := ePoster ++ [bhBrev 6 (d 1103) [.svarerForholdet (some 1) .godkjent, iTide v1, svarPaa P1 3 450000]]
example : kort ettBrev P1 = (kr 450000, some 450000) := by decide

/-! ## H2: En part som aldri sender brevet -/

-- BH registrerer at de godkjenner 400 000 kr, og sender ikke noe brev. TE kan ikke godta, og summen er 0 kr.
def taus := ePostSvar ++ [teBrev 3 (d 1020) [godta P1]]
example : st taus P1 = .krevd 1 ⟨.sum 500000, []⟩ none ∧ sum taus = 0 ∧ merkede taus = [2] := by decide
-- Kunne TE godta det registrerte svaret, ble det sammenfall. Summen er fortsatt 0 kr til BH svarer på forholdet.
def R' : Regler := { registrertSvarKanGodtas := true }
def tausOgGodtatt := ePostSvar ++ [teBrev 3 (d 1020) [.godtar P1 (some 2) [[]]]]
example : (utfall R' (kjoer R' tausOgGodtatt).kjerne P1).sammenfall = kr 400000 ∧
    (utfall R' (kjoer R' tausOgGodtatt).kjerne P1).avklart R' = none ∧ merkerI R' tausOgGodtatt = [(2, .forholdet)] ∧
    (Uf tausOgGodtatt P1).sammenfall = none := by decide

-- TE trekker kravet på e-post og sender ikke noe brev. De 500 000 kr står i summen med merket.
def trekkPaaEPost := [teBrev 1 (d 1003) [paaberop, krev P1 500000], bhBrev 2 (d 1012) [ja, svar P1 500000],
  teDok 3 (d 1101) [.trekker P1]]
example : sum trekkPaaEPost = 500000 ∧ merker trekkPaaEPost = [(3, .post P1)] := by decide

-- BH sier på e-post at varselet kom for sent, og sender ikke noe brev. De 100 000 kr står i summen med merket. Et nytt
-- svar fra BH som ikke nevner varselet, tar ikke bort merket.
def innsigelsePaaEPost := senere.take 2 ++ [bhDok 3 (d 1014) [forSentFor v1 P1], bhBrev 4 (d 1020) [svar P1 100000]]
example : sum innsigelsePaaEPost = 100000 ∧ merker innsigelsePaaEPost = [(3, .varsel v1 P1)] := by decide

/-! ## H3: TE godtar på e-post, og BH svarer på nytt før TE sender brevet -/

def ny350 := [teBrev 1 (d 1003) [paaberop, krev P1 500000], bhBrev 2 (d 1012) [ja, svar P1 400000],
  teDok 3 (d 1014) [godta P1], bhBrev 4 (d 1016) [svar P1 350000]]
example : st ny350 P1 = .krevd 1 ⟨.sum 500000, []⟩ (some (sv 350000)) ∧ merker ny350 = [(3, .post P1)] := by decide
-- Brevet som følger opp e-posten, godtar det siste svaret. Det er 350 000 kr, ikke de 400 000 kr i e-posten.
example : kort (ny350 ++ [teBrev 5 (d 1020) [godta P1]]) P1 = (kr 350000, some 350000) := by decide

/-! ## H4: Et varsel med kort frist -/

-- TE varslet på e-post 9.10 og viser til den i kravet 26.10. Regelen koster ingenting: Kravet er brevet.
def varsletPaaEPost := [teDok 1 (d 1009) [.varsler eldreVarsel], teBrev 2 (d 1026) [paaberop, krev P1 60000 [eldreVarsel]],
  bhBrev 3 (d 1102) [ja, svar P1 60000]]
example : kort varsletPaaEPost P1 = (kr 60000, some 60000) ∧ merker varsletPaaEPost = [] := by decide
-- TE viser til e-posten først etter at BH har svart. Svarer BH aldri på det korte brevet, står innsigelsen.
example : (Uf henvist P1).aapne = [v1] ∧ sum henvist = 0 := by decide
-- BH sa fra på e-post 28.10 og sender brevet 1.12. Utfallet er det samme som om innsigelsen først kom 1.12.
def sentBrev (med : Bool) := [teBrev 1 (d 1026) [paaberop, krev P1 60000 [v1]]] ++
  (if med then [bhDok 2 (d 1028) [forSentFor v1 P1]] else []) ++ [bhBrev 3 (d 1201) [ja, forSent v1, svar P1 60000]]
example : Uf (sentBrev true) P1 = Uf (sentBrev false) P1 ∧ (Uf (sentBrev true) P1).aapne = [v1] ∧
    merker (sentBrev true) = [] := by decide

/-! ## H5: Endringsordren på papir -/

-- Datoen på papiret betyr ingenting for hva som er med. Registreres ordren før TEs krav på P2, er kravet uten virkning.
def ordreFoer := dager ++ [.ordre true [(D1, 14)], teBrev 3 (d 1015) [krev P2 80000]]
def ordreEtter := dager ++ [teBrev 3 (d 1015) [krev P2 80000], .ordre true [(D1, 14)]]
example : st ordreFoer P2 = .ikkeKrevd ∧ st ordreEtter P2 = .krevd 3 ⟨.sum 80000, []⟩ none := by decide
-- M5: Merket står for alltid etter endringsordren.
def merketEtterOrdren := eldreInnsigelse ++ [.ordre false [], bhBrev 4 (d 1101) [.frafaller 3 .alle]]
example : merker merketEtterOrdren = [(3, .varsel v1 P1)] := by decide

/-! ## H6: BH velger hvilket krav de svarer på -/

-- TE krevde 500 000 kr i løsningen 3.10 og registrerer en e-post fra 4.10 med 300 000 kr. BH svarer på e-posten.
def velger := [teBrev 1 (d 1003) [paaberop, krev P1 500000], teDok 2 (d 1004) [krev P1 300000],
  bhBrev 3 (d 1012) [ja, svarPaa P1 2 300000]]
example : kort velger P1 = (kr 300000, some 300000) := by decide

/-! ## H7: Klokkeslettet

Det eneste stedet klokkeslettet betyr noe for utfallet. TE trekker kravet i et brev 15.10 klokka 14 og registrerer en
e-post fra samme dag med et krav. BH svarer på e-posten. Er den fra klokka 10, er kravet trukket. Er den fra klokka 16,
er det et nytt krav. -/
def klokka (k : Nat) := [teBrev 1 (d 1003) [krev P1 500000], teBrev 2 (kl 1015 1400) [.trekker P1],
  teDok 3 (kl 1015 k) [krev P1 300000], bhBrev 4 (d 1020) [svarPaa P1 3 300000]]
example : st (klokka 1000) P1 = .trukket 1 ⟨.sum 500000, []⟩ ∧
    st (klokka 1600) P1 = .krevd 3 ⟨.sum 300000, []⟩ (some (sv 300000)) := by decide

/-! ## Spørsmål 24 B: Dokumentene før det første brevet leses etter datoen -/

def settInn (x : Brev Nat) : List (Brev Nat) → List (Brev Nat)
  | [] => [x]
  | y :: l => if x.tid < y.tid then x :: y :: l else y :: settInn x l

/-- Dokumentene som er registrert før det første brevet, og resten av forløpet. -/
def delt : List H → List (Brev Nat) × List H
  | .dokument x :: h => let r := delt h; (x :: r.1, r.2)
  | h => ([], h)

/-- Til det første brevet er sendt, leses dokumentene som brev, etter datoen. Etterpå gjelder den strenge regelen. -/
def kjoerB (h : List H) : Sak Nat :=
  let r := delt h
  kjoerFra fasit (kjoer fasit ((r.1.foldl (fun l x => settInn x l) []).map .brev)) r.2
def kortB (h : List H) (p : Post) : Option (Resultat Nat) × Option Nat :=
  let u := utfall fasit (kjoerB h).kjerne p; (u.sammenfall, u.avklart fasit)

example : kortB ePoster P1 = (kr 400000, some 400000) ∧ kortB ePoster.reverse P1 = (kr 400000, some 400000) := by decide
-- Prisen: Da betyr det igjen noe når dokumentet registreres. TE sender et brev om P2 før BH har registrert sitt svar.
def tre := [teDok 1 (d 1003) [paaberop, krev P1 500000], bhDok 2 (d 1012) [ja, svar P1 400000], teDok 3 (d 1014) [godta P1]]
def treOgP2 (bhFoerst : Bool) := if bhFoerst then tre ++ [teBrev 4 (d 1101) [krev P2 20000]]
  else [tre[0], tre[2], teBrev 4 (d 1101) [krev P2 20000], tre[1]]
example : kortB (treOgP2 true) P1 = (kr 400000, some 400000) ∧ kortB (treOgP2 false) P1 = (none, none) := by decide
-- Med 24 A er utfallet det samme.
example : Uf (treOgP2 true) P1 = Uf (treOgP2 false) P1 := by decide

end Streng.Forloep
