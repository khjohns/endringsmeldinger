import Modell

/-! # Konkrete forløp

Datoene er skrevet måned og dag: `d 1012` er 12. oktober. `kl 1012 1400` er klokka 14. Beløpene er
kroner, og for frister dager. Forventningen står etter kilden, ikke etter kjøringen. -/

namespace Hovedlinjen.Eksempler

abbrev Kr := Nat

def d (n : Nat) : Tid := ⟨n, none⟩
def kl (n k : Nat) : Tid := ⟨n, some k⟩

/-- et brev fra løsningen -/
def fraTe (nr : Nat) (t : Tid) (deler : List (Del Kr)) : Brev Kr := ⟨nr, .te, .sendt, t, deler⟩
def fraBh (nr : Nat) (t : Tid) (deler : List (Del Kr)) : Brev Kr := ⟨nr, .bh, .sendt, t, deler⟩
/-- en e-post eller et møtereferat som er registrert -/
def ePostTe (nr : Nat) (t : Tid) (deler : List (Del Kr)) : Brev Kr := ⟨nr, .te, .registrert, t, deler⟩
def ePostBh (nr : Nat) (t : Tid) (deler : List (Del Kr)) : Brev Kr := ⟨nr, .bh, .registrert, t, deler⟩

def P1 : Post := ⟨.vederlag, 1⟩
def P2 : Post := ⟨.vederlag, 2⟩
def F1 : Post := ⟨.frist, 1⟩

/-- 34.1.2, tapt -/
def v1 : Varsel := ⟨1, .p34_1_2⟩
/-- 34.1.3, begrenset: rigg og drift -/
def rigg : Varsel := ⟨2, .p34_1_3⟩
/-- 34.1.3, begrenset: nedsatt produktivitet -/
def produktivitet : Varsel := ⟨3, .p34_1_3⟩
/-- 34.3.3: stein og vinterarbeid -/
def stein : Varsel := ⟨4, .p34_3_3⟩
def vinter : Varsel := ⟨5, .p34_3_3⟩
/-- 32.2 -/
def endring : Varsel := ⟨6, .p32_2⟩
def regning : Varsel := ⟨7, .p34_4⟩

def krev (p : Post) (v : Kr) (vs : List Varsel := []) : Del Kr := .sier (.krever p ⟨.sum v, vs⟩)
def svar (p : Post) (paa : Nat) (v : Kr) : Del Kr := .sier (.svarer p ⟨paa, [([], .sum v)]⟩)
/-- to beløp: ett når varslene i `g` kom for sent, og ett når de kom i tide -/
def svarTo (p : Post) (paa : Nat) (g : List Varsel) (sent iTide : Kr) : Del Kr :=
  .sier (.svarer p ⟨paa, [(g, .sum sent), ([], .sum iTide)]⟩)
def godta (p : Post) : Del Kr := .sier (.godtar p [[]])
def forSent (v : Varsel) : Del Kr := .sier (.innsigelse v .alle)
def ja : Del Kr := .sier .godkjennerForholdet
def nei : Del Kr := .sier .avslaarForholdet
def paaberop : Del Kr := .sier (.paaberoper [])

def U (R : Regler) (h : List (Brev Kr)) (p : Post) := utfall R (kjoer R h) p
/-- sammenfallet, om det er uten forutsetninger, og beløpet i summen -/
def kort (h : List (Brev Kr)) (p : Post) : Option (Resultat Kr) × Bool × Option Kr :=
  ((U fasit h p).sammenfall, (U fasit h p).utenForutsetninger, iSummen fasit (kjoer fasit h) p)
/-- numrene på brevene som har merket -/
def merkene (R : Regler) (h : List (Brev Kr)) : List Nat := (kjoer R h).merker.map (·.brev)

abbrev kroner (v : Kr) : Option (Resultat Kr) := some (.gir (.sum v))

/-! ## Rekkefølgen og merket -/

-- R3, eksempelet i 8049952802 og utkast 11: 400 000 av 500 000 kr 12.10. Et krav på 600 000 kr fra 4.10
-- legges til. Utfallet er 400 000 av 500 000 kr, med merket.
def eldreKrav := [fraTe 1 (d 1003) [paaberop, krev P1 500000], fraBh 2 (d 1012) [ja, svar P1 1 400000],
  ePostTe 3 (d 1004) [krev P1 600000]]
example : (U fasit eldreKrav P1).stilling =
    .besvart 1 ⟨.sum 500000, []⟩ ⟨1, [([], .sum 400000)]⟩ ∧ merkene fasit eldreKrav = [3] := by decide

-- R7: Byggherren kan svare på det eldre kravet. Da går kravet og svaret inn i utfallet.
def svarPaaEldre := eldreKrav ++ [fraBh 4 (d 1020) [svar P1 3 450000]]
example : (U fasit svarPaaEldre P1).stilling =
    .besvart 3 ⟨.sum 600000, []⟩ ⟨3, [([], .sum 450000)]⟩ ∧ merkene fasit svarPaaEldre = [] := by decide

-- R4: 500 000 kr er godkjent 12.10. En e-post fra 6.10 om at varselet kom for sent, legges til. Summen er
-- 500 000 kr med merket.
def eldreInnsigelse := [fraTe 1 (d 1003) [paaberop, krev P1 500000 [v1]],
  fraBh 2 (d 1012) [ja, svar P1 1 500000], ePostBh 3 (d 1006) [forSent v1]]
example : kort eldreInnsigelse P1 = (kroner 500000, true, some 500000) ∧
    merkene fasit eldreInnsigelse = [3] := by decide

-- R5, R6: Byggherren holder fast ved den i et nytt brev. Da er merket borte og beløpet utenfor summen.
def holderFast := eldreInnsigelse ++ [fraBh 4 (d 1020) [forSent v1, .avklarer 3]]
example : kort holderFast P1 = (kroner 500000, false, none) ∧ merkene fasit holderFast = [] ∧
    (U fasit holderFast P1).aapne = [v1] := by decide

-- R5: Byggherren frafaller den. Utfallet er uendret, og merket er borte.
def frafaller := eldreInnsigelse ++ [fraBh 4 (d 1020) [.avklarer 3]]
example : kort frafaller P1 = (kroner 500000, true, some 500000) ∧ merkene fasit frafaller = [] := by
  decide

-- 8049937908 punkt 3: Byggherren sa 12.10 at varselet kom i tide. En eldre innsigelse får likevel merket,
-- og det står når byggherren senere svarer uten å nevne den.
def eksempel2 := [fraTe 1 (d 1003) [paaberop, krev P1 500000 [v1]],
  fraBh 2 (d 1012) [ja, .sier (.iTide v1), svar P1 1 500000], ePostBh 3 (d 1006) [forSent v1],
  fraBh 4 (d 1025) [svar P1 1 500000]]
example : merkene fasit eksempel2 = [3] ∧ iSummen fasit (kjoer fasit eksempel2) P1 = some 500000 := by
  decide

-- S1 A: Byggherren svarte 300 000 kr på e-post 5.10 og 400 000 kr fra løsningen 12.10. E-posten får ikke
-- merket.
def egetNyere := [fraTe 1 (d 1003) [krev P1 500000], fraBh 2 (d 1012) [svar P1 1 400000],
  ePostBh 3 (d 1005) [svar P1 1 300000]]
example : merkene fasit egetNyere = [] ∧ (U fasit egetNyere P1).stilling =
    .besvart 1 ⟨.sum 500000, []⟩ ⟨1, [([], .sum 400000)]⟩ := by decide

-- S9 A og S13: samme dag. Klokkeslettet avgjør. Mangler det, får dokumentet merket.
def sammeDag (t : Tid) := [fraTe 1 (d 1003) [krev P1 500000], fraBh 2 (kl 1012 1400) [svar P1 1 400000],
  ePostBh 3 t [svar P1 1 350000]]
example : merkene fasit (sammeDag (d 1012)) = [3] ∧ (U fasit (sammeDag (d 1012)) P1).stilling =
    .besvart 1 ⟨.sum 500000, []⟩ ⟨1, [([], .sum 400000)]⟩ := by decide
example : merkene fasit (sammeDag (kl 1012 1500)) = [] ∧ (U fasit (sammeDag (kl 1012 1500)) P1).stilling =
    .besvart 1 ⟨.sum 500000, []⟩ ⟨1, [([], .sum 350000)]⟩ := by decide
example : merkene fasit (sammeDag (kl 1012 900)) = [] ∧ (U fasit (sammeDag (kl 1012 900)) P1).stilling =
    .besvart 1 ⟨.sum 500000, []⟩ ⟨1, [([], .sum 400000)]⟩ := by decide

-- S13: Krav, svar og godtakelse står i det samme møtereferatet, 12.10 klokka 10, og hver part registrerer
-- sitt. Svaret er etter kravet, og godtakelsen etter svaret, i alle rekkefølger de registreres i.
def referat := [ePostTe 1 (kl 1012 1000) [paaberop, krev P1 500000],
  ePostBh 2 (kl 1012 1000) [ja, svar P1 1 400000], ePostTe 3 (kl 1012 1000) [godta P1]]
example : kort referat P1 = (kroner 400000, true, some 400000) ∧
    kort referat.reverse P1 = kort referat P1 ∧ merkene fasit referat.reverse = [] := by decide

-- N1: E-posten 12.10 godkjenner versjonen fra 3.10. Kravet på 600 000 kr er ubesvart.
def nyVersjon := [fraTe 1 (d 1003) [krev P1 500000], fraTe 2 (d 1010) [krev P1 600000],
  ePostBh 3 (d 1012) [svar P1 1 500000]]
example : (U fasit nyVersjon P1).stilling = .ubesvart 2 ⟨.sum 600000, []⟩ ∧
    (U fasit nyVersjon P1).sammenfall = none := by decide

/-! ## Godtakelsen -/

-- R10, 8049635843: 1 200 000 kr 3.3, 400 000 kr 20.3, 1 900 000 kr 25.3, godtatt 2.4. Saken viser
-- 400 000 kr, godtatt, i alle rekkefølger på e-post.
def fire : List (Brev Kr) := [ePostTe 1 (d 303) [paaberop, krev P1 1200000],
  ePostBh 2 (d 320) [ja, svar P1 1 400000], ePostTe 3 (d 325) [krev P1 1900000], ePostTe 4 (d 402) [godta P1]]
example : kort fire P1 = (kroner 400000, true, some 400000) := by decide
example : kort fire.reverse P1 = kort fire P1 ∧ merkene fasit fire.reverse = [] := by decide

-- R10 og S1: Kravet på 1 900 000 kr legges til etter at 400 000 kr er godtatt fra løsningen. Det får ikke
-- merket, for totalentreprenøren har sagt noe nyere, men det vises med datoen.
def kravFoerGodtakelsen := [fraTe 1 (d 303) [paaberop, krev P1 1200000], fraBh 2 (d 320) [ja, svar P1 1 400000],
  fraTe 3 (d 402) [godta P1], ePostTe 4 (d 325) [krev P1 1900000]]
example : kort kravFoerGodtakelsen P1 = (kroner 400000, true, some 400000) ∧
    merkene fasit kravFoerGodtakelsen = [] ∧
    (kjoer fasit kravFoerGodtakelsen).medDatoen.map (·.brev) = [4] := by decide

/-! ## Varslene -/

-- U-8036089075 og utkast 11: 30 000 kr hvis innsigelsen står, 100 000 kr hvis varselet kom i tide.
def toBeloep (deler : List (Del Kr)) := [fraTe 1 (d 1101) [paaberop, krev P1 100000 [rigg]],
  fraBh 2 (d 1110) [ja, forSent rigg, svarTo P1 1 [rigg] 30000 100000], fraTe 3 (d 1115) deler]
-- godtar innsigelsen og 30 000 kr: med i summen
example : kort (toBeloep [.sier (.godtarInnsigelsen rigg), .sier (.godtar P1 [[rigg]])]) P1 =
    (kroner 30000, true, some 30000) := by decide
-- godtar bare 100 000 kr: sammenfall hvis varselet kom i tide, ikke med i summen
example : kort (toBeloep [godta P1]) P1 = (kroner 100000, false, none) := by decide

-- A2: En godtatt innsigelse der hele kravet er tapt, gir 0 kr, ikke 100 000 kr.
def tapt := [fraTe 1 (d 1101) [paaberop, krev P1 100000 [v1]],
  fraBh 2 (d 1110) [ja, forSent v1, svar P1 1 100000], fraTe 3 (d 1115) [.sier (.godtarInnsigelsen v1)]]
example : (U fasit tapt P1).sammenfall = some .tapt ∧ iSummen fasit (kjoer fasit tapt) P1 = none := by
  decide

-- A3: Innsigelsen etter 32.2 rammer alt som bygger på endringen.
def alt := [fraTe 1 (d 1101) [.sier (.paaberoper [endring]), krev P1 100000, krev F1 14],
  fraBh 2 (d 1110) [ja, forSent endring, svar P1 1 100000, svar F1 1 14]]
example : kort alt P1 = (kroner 100000, false, none) ∧ kort alt F1 = (kroner 14, false, none) := by decide

-- A5, S11 A: To typer utgifter er to varsler. Innsigelsen mot rigg gjelder ikke nedsatt produktivitet.
def toUtgifter := [fraTe 1 (d 1101) [paaberop, krev P1 50000 [rigg], krev P2 70000 [produktivitet]],
  fraBh 2 (d 1110) [ja, forSent rigg, svar P1 1 50000, svar P2 1 70000]]
example : kort toUtgifter P1 = (kroner 50000, false, none) ∧
    kort toUtgifter P2 = (kroner 70000, true, some 70000) := by decide

-- S8 A: To grunner i ett krav er to varsler. Stein kom for sent, vinterarbeid ikke.
def toGrunner := [fraTe 1 (d 1120) [paaberop, .varsler stein, .varsler vinter, krev P1 60000 [stein],
  krev P2 40000 [vinter]], fraBh 2 (d 1125) [ja, forSent stein, svar P1 1 60000, svar P2 1 40000]]
example : (U fasit toGrunner P1).aapne = [stein] ∧ (U fasit toGrunner P2).aapne = [] ∧
    summen fasit (kjoer fasit toGrunner) .vederlag = 40000 := by decide

-- C: En post med to varsler. Bare den ene delen er rammet, og byggherren sier hvor stor den er.
def toDeler := [fraTe 1 (d 1101) [paaberop, krev P1 100000 [rigg, produktivitet]],
  fraBh 2 (d 1110) [ja, forSent rigg, svarTo P1 1 [rigg] 60000 100000],
  fraTe 3 (d 1115) [.sier (.godtarInnsigelsen rigg), .sier (.godtar P1 [[rigg]])]]
example : kort toDeler P1 = (kroner 60000, true, some 60000) := by decide

-- N2: «For sent for P1». P2 med det samme varselet er uavklart, og ikke med i summen.
def bareP1 := [fraTe 1 (d 1003) [paaberop, krev P1 60000 [stein], krev P2 40000 [stein]],
  ePostBh 2 (d 1012) [ja, .sier (.innsigelse stein (.bare [P1])), svar P1 1 60000, svar P2 1 40000]]
example : (U fasit bareP1 P2).uavklarte = [stein] ∧ iSummen fasit (kjoer fasit bareP1) P2 = none := by
  decide

-- N3: 100 000 kr er godkjent 12.10, og en innsigelse kommer 20.10. Beløpet er betinget.
def senereInnsigelse := [fraTe 1 (d 1003) [paaberop, krev P1 100000 [v1]],
  fraBh 2 (d 1012) [ja, svar P1 1 100000], ePostBh 3 (d 1020) [forSent v1]]
example : kort senereInnsigelse P1 = (kroner 100000, false, none) := by decide

-- N4: «For sent» 2.11, «i tide, 100 000 kr» 16.11.
def iTide := [fraTe 1 (d 1020) [paaberop, krev P1 100000 [v1]], fraBh 2 (d 1102) [ja, forSent v1],
  fraBh 3 (d 1116) [.sier (.iTide v1), svar P1 1 100000]]
example : kort iTide P1 = (kroner 100000, true, some 100000) := by decide

-- N6: E-posten godkjenner 100 000 kr uten å nevne varselet. Det er ikke en innsigelse.
def ikkeNevnt := [fraTe 1 (d 1003) [paaberop, .varsler v1, krev P1 100000 [v1]],
  ePostBh 2 (d 1012) [ja, svar P1 1 100000]]
example : kort ikkeNevnt P1 = (kroner 100000, true, some 100000) := by decide

-- U-8024895591: Etter 34.4 er det bare en merknad.
def merknad := [fraTe 1 (d 1003) [paaberop, .sier (.krever P1 ⟨.form 3, [regning]⟩)],
  fraBh 2 (d 1012) [ja, forSent regning, .sier (.svarer P1 ⟨1, [([], .form 3)]⟩)]]
example : (U fasit merknad P1).aapne = [] ∧ (U fasit merknad P1).sammenfall = some (.gir (.form 3)) := by
  decide

-- S15 A: Kravet av 26.10 er selv varselet, og byggherren sier at det kom for sent. Totalentreprenøren viser
-- 10.12 til en e-post fra 9.10. Utfallet er uendret til byggherren svarer på varselet, i et nytt svar.
def eldreVarsel : Varsel := ⟨8, .p34_1_2⟩
def kravetVarselet := [fraTe 1 (d 1026) [paaberop, .varsler v1, krev P1 60000 [v1]],
  fraBh 2 (d 1102) [ja, forSent v1, svar P1 1 60000]]
def henvist := kravetVarselet ++ [ePostTe 3 (d 1009) [.varsler eldreVarsel],
  fraTe 4 (d 1210) [.sier (.viserTil P1 1 [eldreVarsel])]]
example : U fasit henvist P1 = U fasit kravetVarselet P1 ∧ (U fasit henvist P1).aapne = [v1] := by decide
-- «i tide», med et nytt svar på posten
example : kort (henvist ++ [fraBh 5 (d 1215) [.sier (.iTide eldreVarsel), .sier (.svarerPaaHenvisningen P1),
    svar P1 1 60000]]) P1 = (kroner 60000, true, some 60000) := by decide
-- også e-posten kom for sent
example : (U fasit (henvist ++ [fraBh 5 (d 1215) [forSent eldreVarsel, .sier (.svarerPaaHenvisningen P1),
    svar P1 1 60000]]) P1).aapne = [eldreVarsel] := by decide

/-! ## Beløp, forhold, trekk og endringsordre -/

-- A8, utkast 11: Byggherren svarer at en fast sum skal være enhetspriser, uten et beløp. Det er besvart,
-- uten et beløp, og ikke 0 kr.
def utenBeloep := [fraTe 1 (d 1003) [paaberop, krev P1 500000],
  fraBh 2 (d 1012) [ja, .sier (.svarer P1 ⟨1, []⟩)]]
example : (U fasit utenBeloep P1).stilling = .besvart 1 ⟨.sum 500000, []⟩ ⟨1, []⟩ ∧
    kort utenBeloep P1 = (none, true, none) := by decide

-- U-8037954883: Avslaget er godtatt, og kravet er frafalt. 250 000 kr godtas etterpå. Det gjelder bare hvis
-- forholdet gir rett.
def frafalt := [fraTe 1 (d 201) [paaberop, krev P1 300000], fraBh 2 (d 210) [nei],
  fraTe 3 (d 220) [.sier .godtarAvslaget, .sier (.trekker P1)], fraBh 4 (d 301) [svar P1 1 250000]]
example : (U fasit frafalt P1).stilling = .trukket := by decide
example : kort (frafalt ++ [fraTe 5 (d 302) [godta P1]]) P1 = (kroner 250000, false, none) := by decide
example : kort (frafalt ++ [fraTe 5 (d 302) [godta P1], fraBh 6 (d 303) [ja]]) P1 =
    (kroner 250000, true, some 250000) := by decide

-- Å godta når byggherren ikke har svart, tar ikke opp igjen et trukket krav.
example : (U fasit [fraTe 1 (d 1001) [krev P1 500000], fraTe 2 (d 1003) [.sier (.trekker P1)],
    fraTe 3 (d 1004) [godta P1]] P1).stilling = .trukket := by decide

-- S5: Et krav fra før det godtatte avslaget legges til. Saken er fortsatt avsluttet, med merket. Et nytt
-- brev åpner den.
def avsluttet := frafalt ++ [ePostTe 5 (d 205) [krev P2 80000]]
example : (U fasit avsluttet P2).stilling = .ikkeKrevd ∧ merkene fasit avsluttet = [5] := by decide
example : (U fasit (avsluttet ++ [fraTe 6 (d 305) [krev P2 80000, .avklarer 5]]) P2).stilling =
    .ubesvart 6 ⟨.sum 80000, []⟩ := by decide

-- R11: Dagene er godkjent, men fristen endres først av endringsordren.
def dager := [fraTe 1 (d 1003) [paaberop, krev F1 14], fraBh 2 (d 1012) [ja, svar F1 1 14]]
example : summen fasit (kjoer fasit dager) .frist = 14 ∧ fristen (kjoer fasit dager) = 0 := by decide
example : fristen (kjoer fasit (dager ++ [fraBh 3 (d 1020) [.endringsordre 14]])) = 14 := by decide

-- R5, U-8043565427: Et brev etter endringsordren vises uten merke og uten virkning.
def etterOrdren := dager ++ [fraBh 3 (d 1020) [.endringsordre 14], ePostBh 4 (d 1015) [svar F1 1 7]]
example : kort etterOrdren F1 = kort dager F1 ∧ merkene fasit etterOrdren = [] ∧
    fristen (kjoer fasit etterOrdren) = 14 := by decide

end Hovedlinjen.Eksempler
