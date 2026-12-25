import Eksempler

/-! # Den strenge regelen prøvd hardt

Forløpene viser hva hver part ser, og hva de taper på regelen. TE er totalentreprenøren, BH er byggherren. -/

namespace Streng.Forloep
open Eksempler

/-! ## H1: Alt er sagt på e-post før saken kommer inn i løsningen (S24 A) -/

-- Eksempelet i spørsmål 24: krav 500 000 kr 3.10, 400 000 kr godkjent 12.10 og godtatt 14.10.
def tre := [teDok 1 (d 1003) [paaberop, krev P1 500000], bhDok 2 (d 1012) [ja, svar P1 400000], teDok 3 (d 1014) [godta P1]]
example : st tre P1 = .ikkeKrevd ∧ sum tre = 0 ∧ merkede tre = [1, 2, 3] := by decide
-- Ett brev fra TE er nok til 400 000 kr, godtatt, uten merker. Det godtar det BH har registrert om forholdet og kravet.
def treOgEtt := tre ++ [teBrev 4 (d 1101) [.godtarOmForholdet (some 2), godtaDok P1 2 500000]]
example : st treOgEtt P1 = .godtatt 4 ⟨.sum 500000, []⟩ (sv 400000) [[]] ∧ sum treOgEtt = 400000 ∧ merker treOgEtt = [] := by decide
-- Ett brev fra BH er nok til at saken viser kravet og svaret. Er svaret likt kravet, er beløpet med i summen.
example : st (tre ++ [bhBrev 4 (d 1101) [.svarerForholdet (some 1) .godkjent, svarPaa P1 1 400000]]) P1 =
    .krevd 1 ⟨.sum 500000, []⟩ (some (sv 400000)) := by decide

-- En lengre brevveksling: to krav, en innsigelse BH siden gikk fra, og en godtakelse.
def ePoster := [teDok 1 (d 1003) [paaberop, krev P1 500000 [v1]], bhDok 2 (d 1005) [forSentFor v1 P1],
  teDok 3 (d 1008) [krev P1 450000 [v1]], bhDok 4 (d 1012) [ja, .iTide v1 (.bare [P1]), svar P1 400000], teDok 5 (d 1014) [godta P1]]
example : st ePoster P1 = .ikkeKrevd ∧ sum ePoster = 0 ∧ merkede ePoster = [1, 2, 3, 4, 5] := by decide
-- Ett brev fra TE viser det samme som e-postene. BHs innsigelse fra 5.10 beholder merket til BH selv tar det bort.
def ettBrevTe := ePoster ++ [teBrev 6 (d 1101) [.godtarOmForholdet (some 4), .godtarOmVarselet v1 .alle (some 4),
  godtaDok P1 4 450000 [v1]]]
example : kort ettBrevTe P1 = (kr 400000, some 400000) ∧ merker ettBrevTe = [(2, .varsel v1 P1)] := by decide
-- Godtar TE bare beløpet, og ikke det BH sa om varselet, er summen den samme, og merkene viser det BH har sagt.
example : let h := ePoster ++ [teBrev 6 (d 1101) [.godtarOmForholdet (some 4), godtaDok P1 4 450000 [v1]]]
    sum h = 400000 ∧ merkede h = [2, 4] := by decide
-- TE kan også velge innsigelsen fra 5.10 i stedet for det BH sa 12.10. Datoene mellom dokumentene leses ikke (V2).
example : (Uf (ePoster ++ [teBrev 6 (d 1101) [.godtarOmVarselet v1 .alle (some 2), godtaDok P1 4 450000 [v1]]]) P1).sammenfall =
    some .tapt := by decide

/-! ## H2: En part som aldri sender brevet -/

-- BH registrerer at de godkjenner 400 000 kr, og sender ikke noe brev. TE venter ikke på BH.
def ePostGodtatt := ePostSvar ++ [teBrev 3 (d 1020) [.godtarOmForholdet (some 2), godtaDok P1 2 500000]]
example : sum ePostGodtatt = 400000 ∧ merker ePostGodtatt = [] := by decide
-- Uten B, som før 8061262138, er kravet ubesvart så lenge BH ikke sender brevet.
def utenB : Regler := { svaretTarInnDokumentet := false }
example : (utfall utenB (kjoer utenB ePostGodtatt).kjerne P1).stilling = .krevd 1 ⟨.sum 500000, []⟩ none := by decide

-- TE trekker kravet på e-post og sender ikke noe brev. De 500 000 kr står i summen med merket til BH godtar trekket.
example : let h := trekkPaaEPost (.trekker P1)
    sum h = 500000 ∧ sum (h ++ [bhBrev 4 (d 1103) [.godtarTrekket 3 (some P1)]]) = 0 := by decide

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
-- S27 A: Merket er borte etter ordren. BH ser det når ordren lages, og innsigelsen står fortsatt på lista.
def merketEtterOrdren := eldreInnsigelse ++ [.ordre false []]
example : merker eldreInnsigelse = [(3, .varsel v1 P1)] ∧ merker merketEtterOrdren = [] ∧
    (kjoer fasit merketEtterOrdren).dokumentene.length = 1 := by decide

/-! ## H6: Den andre parten velger hvilket dokument de svarer på -/

-- TE krevde 500 000 kr i løsningen 3.10 og registrerer en e-post fra 4.10 med 300 000 kr. BH svarer på e-posten.
def velger := [teBrev 1 (d 1003) [paaberop, krev P1 500000], teDok 2 (d 1004) [krev P1 300000],
  bhBrev 3 (d 1012) [ja, svarPaa P1 2 300000]]
example : kort velger P1 = (kr 300000, some 300000) := by decide
-- BH godkjente 400 000 kr på e-post 12.10 og bare 350 000 kr på e-post 16.10. Begge har merket, og TE godtar den første.
-- Datoene mellom to dokumenter leses ikke (V2). Utfallet er 400 000 kr, og e-posten fra 16.10 har fortsatt merket.
def toEPoster := ePostSvar ++ [bhDok 3 (d 1016) [svar P1 350000], teBrev 4 (d 1020) [.godtarOmForholdet (some 2), godtaDok P1 2 500000]]
example : sum toEPoster = 400000 ∧ merker toEPoster = [(3, .post P1)] := by decide

/-! ## H7: Et dokument fra samme dag som brevet

TE trekker kravet i et brev 15.10. En e-post fra samme dag krever 300 000 kr. Den er registrert før eller etter brevet. -/
def sammeDag (dokFoerst : Bool) := let a := teDok 3 (d 1015) [krev P1 300000]; let b := teBrev 2 (d 1015) [.trekker P1]
  [teBrev 1 (d 1003) [krev P1 500000]] ++ (if dokFoerst then [a, b] else [b, a])
def medSvar (dokFoerst : Bool) := sammeDag dokFoerst ++ [bhBrev 4 (d 1020) [svarPaa P1 3 300000]]
-- E-posten har merket bare når den registreres etter brevet (S26 B). BH kan ikke svare på den, så kravet er trukket.
example : merker (sammeDag false) = [(3, .post P1)] ∧ merker (sammeDag true) = [] ∧
    st (medSvar false) P1 = .trukket 1 ⟨.sum 500000, []⟩ ∧ st (medSvar true) P1 = .trukket 1 ⟨.sum 500000, []⟩ := by decide
/-- Kunne BH svare på et dokument fra samme dag, kom det trukne kravet tilbake, også når TE trakk det etter registreringen. -/
def sammeDagKanBesvares : Regler := { gaattFra := .senereDag }
example : (utfall sammeDagKanBesvares (kjoer sammeDagKanBesvares (medSvar true)).kjerne P1).stilling =
    .krevd 3 ⟨.sum 300000, []⟩ (some (sv 300000)) := by decide

/-- Uten datoen i regelen: En part kan bare svare på det den andre har registrert, når den andre ikke har sendt noe brev om
det samme. -/
def utenDato : Regler := { gaattFra := .alltid }
def stD (h : List H) (p : Post) : Stilling Nat := (utfall utenDato (kjoer utenDato h).kjerne p).stilling
-- Da kan BH ikke svare på et krav fra etter trekket heller, og ikke velge i H6. En sak ført på e-post er som før.
example : stD (kreverIgjen ++ [bhBrev 4 (d 1025) [svarPaa P1 3 300000]]) P1 = .trukket 1 ⟨.sum 500000, []⟩ ∧ stD velger P1 = .krevd 1 ⟨.sum 500000, []⟩ none ∧
    stD treOgEtt P1 = st treOgEtt P1 ∧ stD ePostGodtatt P1 = st ePostGodtatt P1 := by decide
-- Prisen: BH kan ikke svare på det eldre kravet på 600 000 kr (R7) før TE sender et brev.
example : stD svarPaaEldre P1 = st eldreKrav P1 := by decide

/-! ## H8: Et dokument med flere poster

BH svarer på P1 i en e-post som også krever P2. Kravet på P2 har fortsatt merket. -/
def flerePoster := [teDok 1 (d 1004) [krev P1 600000, krev P2 80000], bhBrev 2 (d 1020) [svarPaa P1 1 450000]]
example : merker flerePoster = [(1, .post P2)] := by decide

/-! ## H9: En innsigelse BH har gått fra

BH sa «i tide» i et brev 12.10 og registrerer så en e-post fra 6.10 om at varselet kom for sent. Den har merket (R4), men TE
kan ikke godta den, for BH har sagt noe nyere. -/
def gaattFra (dokFoerst : Bool) := let a := bhDok 3 (d 1006) [forSentFor v1 P1]; let b := bhBrev 2 (d 1012) [ja, iTide v1, svar P1 500000]
  [teBrev 1 (d 1003) [paaberop, krev P1 500000 [v1]]] ++ (if dokFoerst then [a, b] else [b, a]) ++
    [teBrev 4 (d 1020) [.godtarOmVarselet v1 .alle (some 3)]]
example : merker (gaattFra false) = [(3, .varsel v1 P1)] ∧ sum (gaattFra false) = 500000 ∧ merker (gaattFra true) = [] ∧
    sum (gaattFra true) = 500000 := by decide

end Streng.Forloep
