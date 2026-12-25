import Modell

/-! # Konkrete forløp

`d 1012` er 12. oktober. Beløpene er kroner, og for frister dager.
Forventningen står etter kilden, ikke etter kjøringen. -/

namespace Streng.Eksempler

def d (n : Nat) : Tid := n

abbrev H := Hendelse Nat

/-- et brev fra løsningen -/
def teBrev (nr : Nat) (t : Tid) (us : List (Utsagn Nat)) : H := .brev ⟨nr, .te, t, us⟩
def bhBrev (nr : Nat) (t : Tid) (us : List (Utsagn Nat)) : H := .brev ⟨nr, .bh, t, us⟩
/-- et dokument parten registrerer -/
def teDok (nr : Nat) (t : Tid) (us : List (Utsagn Nat)) : H := .dokument ⟨nr, .te, t, us⟩
def bhDok (nr : Nat) (t : Tid) (us : List (Utsagn Nat)) : H := .dokument ⟨nr, .bh, t, us⟩

def P1 : Post := ⟨.vederlag, 1⟩
def P2 : Post := ⟨.vederlag, 2⟩
def P3 : Post := ⟨.vederlag, 3⟩
def D1 : Post := ⟨.frist, 1⟩
def D2 : Post := ⟨.frist, 2⟩

/-- 34.1.2, tapt -/
def v1 : Varsel := ⟨1, .p34_1_2, true⟩
/-- 34.1.3, begrenset: rigg og drift, og nedsatt produktivitet -/
def rigg : Varsel := ⟨2, .p34_1_3, true⟩
def produktivitet : Varsel := ⟨3, .p34_1_3, true⟩
/-- 34.3.3: stein og vinterarbeid -/
def stein : Varsel := ⟨4, .p34_3_3, true⟩
def vinter : Varsel := ⟨5, .p34_3_3, true⟩
/-- 32.2 -/
def endring : Varsel := ⟨6, .p32_2, true⟩
def regning : Varsel := ⟨7, .p34_4, true⟩
def eldreVarsel : Varsel := ⟨8, .p34_1_2, true⟩

abbrev U := Utsagn Nat
def krev (p : Post) (v : Nat) (vs : List Varsel := []) : U := .krever p ⟨.sum v, vs⟩
def svar (p : Post) (v : Nat) : U := .svarer p none ⟨[([], .sum v)]⟩
/-- svarer på det registrerte kravet `paa` -/
def svarPaa (p : Post) (paa v : Nat) : U := .svarer p (some paa) ⟨[([], .sum v)]⟩
/-- to beløp: ett når varslene i `g` kom for sent, og ett når de kom i tide -/
def svarTo (p : Post) (g : List Varsel) (sent iTide : Nat) : U :=
  .svarer p none ⟨[(g, .sum sent), ([], .sum iTide)]⟩
def godta (p : Post) : U := .godtar p [[]]
/-- godtar svaret i dokumentet `dok` på kravet `v` -/
def godtaDok (p : Post) (dok v : Nat) (vs : List Varsel := []) : U := .godtarRegistrert p dok ⟨.sum v, vs⟩ [[]]
def forSent (v : Varsel) : U := .forSent v .alle
def forSentFor (v : Varsel) (p : Post) : U := .forSent v (.bare [p])
def iTide (v : Varsel) : U := .iTide v .alle
def godtaInnsigelsen (v : Varsel) : U := .godtarOmVarselet v .alle none
def ja : U := .svarerForholdet none .godkjent
def nei : U := .svarerForholdet none .avslaatt
def paaberop : U := .paaberoper []

def K (h : List H) : Kjerne Nat := (kjoer fasit h).kjerne
def Uf (h : List H) (p : Post) : Utfall Nat := utfall fasit (K h) p
/-- sammenfallet, og beløpet som er uten forutsetninger -/
def kort (h : List H) (p : Post) : Option (Resultat Nat) × Option Nat := ((Uf h p).sammenfall, (Uf h p).avklart fasit)
def sum (h : List H) (ps : List Post := [P1, P2, P3]) : Nat := summen fasit (K h) ps

/-- Emnene et forløp i denne fila kan handle om. -/
def emner : List Emne := .forholdet :: [P1, P2, P3, D1, D2].flatMap fun p =>
  .post p :: [v1, rigg, produktivitet, stein, vinter, endring, regning, eldreVarsel].map (.varsel · p)
/-- Numrene på dokumentene med merket, og det merket gjelder. -/
def merkerI (R : Regler) (h : List H) : List (Nat × Emne) :=
  let s := kjoer R h
  s.dokumentene.flatMap fun d => (emner.filter fun e => (d.brev.egne R).any fun u => harMerket R s d u e).map (d.brev.nr, ·)
def merker (h : List H) : List (Nat × Emne) := merkerI fasit h
/-- Postene et merke gjelder for et varsel, når bare noen av dem bygger på det. -/
def merkede (h : List H) : List Nat := ((merker h).map (·.1)).eraseDups

abbrev kr (v : Nat) : Option (Resultat Nat) := some (.gir (.sum v))
def st (h : List H) (p : Post) : Stilling Nat := (Uf h p).stilling
def sv (v : Nat) : Svar Nat := ⟨[([], .sum v)]⟩

/-! ## Det registrerte dokumentet og merket -/

-- S20 A og S23 A: E-posten fra 12.10 er nyere enn kravet, men endrer ikke utfallet.
def ePostSvar := [teBrev 1 (d 1003) [paaberop, krev P1 500000], bhDok 2 (d 1012) [ja, svar P1 400000]]
example : st ePostSvar P1 = .krevd 1 ⟨.sum 500000, []⟩ none ∧ (merker ePostSvar) = [(2, .forholdet), (2, .post P1)] := by
  decide
-- Byggherren sender brevet, og merket er borte.
example : st (ePostSvar ++ [bhBrev 3 (d 1020) [ja, svar P1 400000]]) P1 = .krevd 1 ⟨.sum 500000, []⟩ (some (sv 400000)) ∧
    merker (ePostSvar ++ [bhBrev 3 (d 1020) [ja, svar P1 400000]]) = [] := by decide

-- R3: Et krav på 600 000 kr fra 4.10 legges til. Utfallet er 400 000 av 500 000 kr, med merket.
def eldreKrav := [teBrev 1 (d 1003) [paaberop, krev P1 500000], bhBrev 2 (d 1012) [ja, svar P1 400000],
  teDok 3 (d 1004) [krev P1 600000]]
example : st eldreKrav P1 = .krevd 1 ⟨.sum 500000, []⟩ (some (sv 400000)) ∧ merker eldreKrav = [(3, .post P1)] := by decide
-- R7: Byggherren svarer på det. Da går kravet og svaret inn.
def svarPaaEldre := eldreKrav ++ [bhBrev 4 (d 1020) [svarPaa P1 3 450000]]
example : st svarPaaEldre P1 = .krevd 3 ⟨.sum 600000, []⟩ (some (sv 450000)) ∧ merker svarPaaEldre = [] := by decide

-- S20 A: Et eldre avslag på forholdet endrer ikke summen.
def eldreAvslag := [teBrev 1 (d 1003) [paaberop, krev P1 100000], bhBrev 2 (d 1004) [ja], bhBrev 3 (d 1012) [svar P1 100000],
  bhDok 4 (d 1008) [nei]]
example : sum eldreAvslag = 100000 ∧ merker eldreAvslag = [(4, .forholdet)] := by decide

-- R4: 500 000 kr er godkjent. En innsigelse fra 6.10 får merket.
def eldreInnsigelse := [teBrev 1 (d 1003) [paaberop, krev P1 500000 [v1]], bhBrev 2 (d 1012) [ja, svar P1 500000],
  bhDok 3 (d 1006) [forSentFor v1 P1]]
example : kort eldreInnsigelse P1 = (kr 500000, some 500000) ∧ merker eldreInnsigelse = [(3, .varsel v1 P1)] := by decide
-- R5: Byggherren holder fast ved den.
def holderFast := eldreInnsigelse ++ [bhBrev 4 (d 1020) [forSent v1]]
example : kort holderFast P1 = (kr 500000, none) ∧ merker holderFast = [] ∧ (Uf holderFast P1).aapne = [v1] := by decide
-- R5: Byggherren frafaller den.
def frafaller := eldreInnsigelse ++ [bhBrev 4 (d 1020) [.frafaller 3 .alle]]
example : kort frafaller P1 = (kr 500000, some 500000) ∧ merker frafaller = [] := by decide
-- T8: «Kom i tide» tar også bort merket.
example : merker (eldreInnsigelse ++ [bhBrev 4 (d 1020) [iTide v1]]) = [] := by decide

-- 8049937908 punkt 3: Byggherren har sagt «i tide» 12.10. Den eldre innsigelsen får likevel merket, og det
-- står når de svarer uten å nevne den.
def eksempel2 := [teBrev 1 (d 1003) [paaberop, krev P1 500000 [v1]], bhBrev 2 (d 1012) [ja, iTide v1, svar P1 500000],
  bhDok 3 (d 1006) [forSentFor v1 P1], bhBrev 4 (d 1025) [svar P1 500000]]
example : merker eksempel2 = [(3, .varsel v1 P1)] ∧ sum eksempel2 = 500000 := by decide

-- S1 A: 300 000 kr på e-post 5.10 og 400 000 kr fra løsningen 12.10. E-posten får ikke merket.
def egetNyere := [teBrev 1 (d 1003) [krev P1 500000], bhBrev 2 (d 1012) [svar P1 400000], bhDok 3 (d 1005) [svar P1 300000]]
example : merker egetNyere = [] := by decide

-- S26 B: Et dokument fra samme dag som brevet får merket. Et eldre får det ikke.
def dokumentFra (dag : Nat) := [teBrev 1 (d 1003) [krev P1 500000], bhBrev 2 (d 1012) [svar P1 400000],
  bhDok 3 (d dag) [svar P1 350000]]
example : merker (dokumentFra 1012) = [(3, .post P1)] ∧ merker (dokumentFra 1011) = [] := by decide

-- N1: Et svar på e-post til en eldre versjon. Kravet på 600 000 kr er ubesvart.
def nyVersjon := [teBrev 1 (d 1003) [krev P1 500000], teBrev 2 (d 1010) [krev P1 600000], bhDok 3 (d 1012) [svar P1 500000]]
example : st nyVersjon P1 = .krevd 2 ⟨.sum 600000, []⟩ none := by decide

-- S1 A, B: Et registrert krav totalentreprenøren har sagt noe nyere om, kan ikke besvares.
def erstattet := [teBrev 1 (d 1010) [krev P1 700000], teDok 2 (d 1004) [krev P1 600000], bhBrev 3 (d 1020) [svarPaa P1 2 450000]]
example : st erstattet P1 = .krevd 1 ⟨.sum 700000, []⟩ none := by decide

/-! ## Godtakelsen -/

-- R10, 8049635843: 1 200 000 kr 3.3, 400 000 kr 20.3, 1 900 000 kr 25.3, godtatt 2.4.
def fire := [teBrev 1 (d 303) [paaberop, krev P1 1200000], bhBrev 2 (d 320) [ja, svar P1 400000],
  teBrev 3 (d 325) [krev P1 1900000], teBrev 4 (d 402) [godta P1]]
example : kort fire P1 = (kr 400000, some 400000) := by decide
-- S21 B: Det samme svaret sendes på nytt, og må godtas på nytt.
example : sum (fire ++ [bhBrev 5 (d 410) [svar P1 400000]]) = 0 ∧
    sum (fire ++ [bhBrev 5 (d 410) [svar P1 400000], teBrev 6 (d 411) [godta P1]]) = 400000 := by decide

/-! ## Varslene -/

-- U-8036089075: 30 000 kr hvis innsigelsen står, 100 000 kr hvis varselet kom i tide.
def toBeloep (us : List U) := [teBrev 1 (d 1101) [paaberop, krev P1 100000 [rigg]],
  bhBrev 2 (d 1110) [ja, forSent rigg, svarTo P1 [rigg] 30000 100000], teBrev 3 (d 1115) us]
example : kort (toBeloep [godtaInnsigelsen rigg, .godtar P1 [[rigg]]]) P1 = (kr 30000, some 30000) := by decide
example : kort (toBeloep [godta P1]) P1 = (kr 100000, none) := by decide

-- A2: En godtatt innsigelse der hele kravet er tapt, gir 0 kr.
def tapt := [teBrev 1 (d 1101) [paaberop, krev P1 100000 [v1]], bhBrev 2 (d 1110) [ja, forSent v1, svar P1 100000],
  teBrev 3 (d 1115) [godtaInnsigelsen v1]]
example : kort tapt P1 = (some .tapt, none) := by decide
-- S21 B: En gjentatt innsigelse må godtas på nytt.
example : (Uf (tapt ++ [bhBrev 4 (d 1120) [forSent v1]]) P1).aapne = [v1] := by decide

-- A3: Innsigelsen etter 32.2 rammer alt.
def alt := [teBrev 1 (d 1101) [.paaberoper [endring], krev P1 100000, krev D1 14],
  bhBrev 2 (d 1110) [ja, forSent endring, svar P1 100000, svar D1 14]]
example : kort alt P1 = (kr 100000, none) ∧ kort alt D1 = (kr 14, none) := by decide

-- A5, S8 A, S11 A: To grunner er to varsler.
def toGrunner := [teBrev 1 (d 1120) [paaberop, .varsler stein, .varsler vinter, krev P1 60000 [stein], krev P2 40000 [vinter]],
  bhBrev 2 (d 1125) [ja, forSent stein, svar P1 60000, svar P2 40000]]
example : (Uf toGrunner P1).aapne = [stein] ∧ (Uf toGrunner P2).aapne = [] ∧ sum toGrunner = 40000 := by decide

-- C: En post med to varsler. Bare den ene delen er rammet.
def toDeler := [teBrev 1 (d 1101) [paaberop, krev P1 100000 [rigg, produktivitet]],
  bhBrev 2 (d 1110) [ja, forSent rigg, svarTo P1 [rigg] 60000 100000],
  teBrev 3 (d 1115) [godtaInnsigelsen rigg, .godtar P1 [[rigg]]]]
example : kort toDeler P1 = (kr 60000, some 60000) := by decide

-- N2, T1: «For sent for P1». P2 med det samme varselet er uavklart.
def bareP1 := [teBrev 1 (d 1003) [paaberop, krev P1 60000 [stein], krev P2 40000 [stein]],
  bhBrev 2 (d 1012) [ja, forSentFor stein P1, svar P1 60000, svar P2 40000]]
example : (Uf bareP1 P2).uavklarte = [stein] ∧ sum bareP1 = 0 := by decide
-- F2: «For sent for P2» 20.10. Begge er rammet.
def F2 := bareP1 ++ [bhBrev 3 (d 1020) [forSentFor stein P2]]
example : (Uf F2 P1).aapne = [stein] ∧ (Uf F2 P2).aapne = [stein] := by decide

-- N3: 100 000 kr er godkjent 12.10, og innsigelsen kommer 20.10. N4: Så sier byggherren «i tide».
def senere := [teBrev 1 (d 1003) [paaberop, krev P1 100000 [v1]], bhBrev 2 (d 1012) [ja, svar P1 100000],
  bhBrev 3 (d 1020) [forSent v1]]
example : kort senere P1 = (kr 100000, none) ∧
    kort (senere ++ [bhBrev 4 (d 1025) [iTide v1]]) P1 = (kr 100000, some 100000) := by decide

-- N6: Varselet er ikke nevnt. Det er ikke en innsigelse.
example : kort (senere.take 2) P1 = (kr 100000, some 100000) := by decide

-- U-8024895591: Etter 34.4 er det bare en merknad.
def merknad := [teBrev 1 (d 1003) [paaberop, .krever P1 ⟨.form 3, [regning]⟩],
  bhBrev 2 (d 1012) [ja, forSent regning, .svarer P1 none ⟨[([], .form 3)]⟩]]
example : (Uf merknad P1).aapne = [] ∧ (Uf merknad P1).sammenfall = some (.gir (.form 3)) := by decide

-- F7: Innsigelsen fra 6.10 står ved siden av. En ny P2 med det samme varselet er ikke rammet.
def F7 := eldreInnsigelse ++ [teBrev 4 (d 1020) [krev P2 20000 [v1]], bhBrev 5 (d 1022) [svar P2 20000]]
example : sum F7 = 520000 := by decide

-- S15 A: Kravet av 26.10 er selv varselet, og byggherren sier at det kom for sent. Totalentreprenøren viser
-- 10.12 til en e-post fra 9.10. Utfallet er uendret til byggherren svarer.
def kravetVarselet := [teBrev 1 (d 1026) [paaberop, .varsler v1, krev P1 60000 [v1]],
  bhBrev 2 (d 1102) [ja, forSent v1, svar P1 60000]]
def henvist := kravetVarselet ++ [teDok 3 (d 1009) [.varsler eldreVarsel], teBrev 4 (d 1210) [.viserTil P1 [eldreVarsel]]]
example : Uf henvist P1 = Uf kravetVarselet P1 ∧ (Uf henvist P1).aapne = [v1] ∧ merker henvist = [] := by decide
example : kort (henvist ++ [bhBrev 5 (d 1215) [iTide eldreVarsel, svar P1 60000]]) P1 = (kr 60000, some 60000) := by decide
example : (Uf (henvist ++ [bhBrev 5 (d 1215) [forSent eldreVarsel, svar P1 60000]]) P1).aapne = [eldreVarsel] := by decide
-- Kravet er ubesvart, og byggherren svarer bare på varselet.
example : (Uf [teBrev 1 (d 1026) [paaberop, krev P1 60000 [v1]], bhBrev 2 (d 1102) [ja, forSent v1],
    teBrev 3 (d 1210) [.viserTil P1 [eldreVarsel]], bhBrev 4 (d 1215) [iTide eldreVarsel]] P1).aapne = [] := by decide

-- N5, VS-U139: E-posten sier ikke hva grunnen er. Henvisningen flytter ikke datoen, heller ikke når byggherren svarer.
def utenGrunn : Varsel := ⟨9, .p34_3_3, false⟩
def henvistUtenGrunn := kravetVarselet ++ [teDok 3 (d 1009) [.varsler utenGrunn], teBrev 4 (d 1210) [.viserTil P1 [utenGrunn]],
  bhBrev 5 (d 1215) [svar P1 60000]]
example : (Uf henvistUtenGrunn P1).aapne = [v1] := by decide
-- U-8025553244 punkt 2: Da må byggherren si hvilke poster innsigelsen gjelder.
def toUtenGrunn (us : List U) := [teBrev 1 (d 1003) [paaberop, krev P1 60000 [utenGrunn], krev P2 40000 [utenGrunn]], bhBrev 2 (d 1012) us]
example : (Uf (toUtenGrunn [ja, forSent utenGrunn]) P1).uavklarte = [utenGrunn] ∧
    (Uf (toUtenGrunn [ja, .forSent utenGrunn (.bare [P1, P2])]) P2).aapne = [utenGrunn] := by decide

/-! ## Begge parter kan svare på det den andre har registrert (B) -/

-- Eksempelet i 8061262138: Byggherren registrerer en e-post som godkjenner 400 000 kr, og totalentreprenøren godtar den.
example : merker ePostSvar = [(2, .forholdet), (2, .post P1)] ∧
    kort (ePostSvar ++ [teBrev 3 (d 1020) [godtaDok P1 2 500000]]) P1 = (kr 400000, none) ∧
    kort (ePostSvar ++ [teBrev 3 (d 1020) [godtaDok P1 2 500000, .godtarOmForholdet (some 2)]]) P1 = (kr 400000, some 400000) ∧
    merker (ePostSvar ++ [teBrev 3 (d 1020) [godtaDok P1 2 500000, .godtarOmForholdet (some 2)]]) = [] := by decide
-- Bare å vise til e-posten endrer ikke utfallet: «Vi godtar» gjelder det siste svaret i brevene.
example : st (ePostSvar ++ [teBrev 3 (d 1020) [godta P1]]) P1 = .krevd 1 ⟨.sum 500000, []⟩ none := by decide
-- Totalentreprenøren godtar et registrert avslag, og en registrert innsigelse.
def avslagPaaEPost := [teBrev 1 (d 1003) [paaberop, krev P1 500000 [v1]], bhDok 2 (d 1012) [nei, forSentFor v1 P1]]
example : (Uf (avslagPaaEPost ++ [teBrev 3 (d 1020) [.godtarOmForholdet (some 2)]]) P1).forhold = .enigeOmAvslaget ∧
    (Uf (avslagPaaEPost ++ [teBrev 3 (d 1020) [.godtarOmVarselet v1 .alle (some 2)]]) P1).sammenfall = some .tapt := by decide
-- Byggherren godtar et registrert trekk, av posten eller av påberopelsen.
def trekkPaaEPost (u : U) := [teBrev 1 (d 1003) [paaberop, krev P1 500000], bhBrev 2 (d 1012) [ja, svar P1 500000],
  teDok 3 (d 1101) [u]]
example : sum (trekkPaaEPost (.trekker P1)) = 500000 ∧ merker (trekkPaaEPost (.trekker P1)) = [(3, .post P1)] ∧
    (let h := trekkPaaEPost (.trekker P1) ++ [bhBrev 4 (d 1103) [.godtarTrekket 3 (some P1)]]
     st h P1 = .trukket 1 ⟨.sum 500000, []⟩ ∧ merker h = []) := by decide
example : let h := trekkPaaEPost .trekkerPaaberopelsen ++ [bhBrev 4 (d 1103) [.godtarTrekket 3 none]]
    st h P1 = .trukket 1 ⟨.sum 500000, []⟩ ∧ (Uf h P1).forhold = .trukket ∧ merker h = [] := by decide
-- Byggherren har sendt 350 000 kr etter e-posten. Da kan e-posten ikke godtas.
example : st (ePostSvar ++ [bhBrev 3 (d 1016) [svar P1 350000], teBrev 4 (d 1020) [godtaDok P1 2 500000]]) P1 =
    .krevd 1 ⟨.sum 500000, []⟩ (some (sv 350000)) := by decide

/-! ## Beløp, forhold, trekk og endringsordre -/

-- A8: Et svar uten et beløp er et svar, og ikke 0 kr.
def utenBeloep := [teBrev 1 (d 1003) [paaberop, krev P1 500000], bhBrev 2 (d 1012) [ja, .svarer P1 none ⟨[]⟩]]
example : st utenBeloep P1 = .krevd 1 ⟨.sum 500000, []⟩ (some ⟨[]⟩) ∧ kort utenBeloep P1 = (none, none) := by decide

-- F17: Innsigelsen er godtatt. Det er fortsatt sammenfall om oppgjørsformen.
def F17 := [teBrev 1 (d 1101) [paaberop, .krever P1 ⟨.form 1, [stein]⟩],
  bhBrev 2 (d 1110) [ja, forSent stein, .svarer P1 none ⟨[([], .form 1)]⟩], teBrev 3 (d 1115) [godtaInnsigelsen stein]]
example : (Uf F17 P1).sammenfall = some (.gir (.form 1)) := by decide

-- U-8037954883: Avslaget er godtatt og kravet frafalt. 250 000 kr godtas etterpå, og gjelder bare hvis
-- forholdet gir rett.
def frafalt := [teBrev 1 (d 201) [paaberop, krev P1 300000], bhBrev 2 (d 210) [nei],
  teBrev 3 (d 220) [.godtarOmForholdet none, .trekker P1], bhBrev 4 (d 301) [svar P1 250000]]
example : st frafalt P1 = .trukket 1 ⟨.sum 300000, []⟩ := by decide
example : kort (frafalt ++ [teBrev 5 (d 302) [godta P1]]) P1 = (kr 250000, none) := by decide
example : kort (frafalt ++ [teBrev 5 (d 302) [godta P1], bhBrev 6 (d 303) [ja]]) P1 = (kr 250000, some 250000) := by decide

-- S5, F9: Et eldre krav på P2 i en avsluttet sak får merket. S1 A: Et krav på P1 fra før trekket får det ikke.
def avsluttet := frafalt ++ [teDok 5 (d 205) [krev P2 80000], teDok 6 (d 206) [krev P1 350000]]
example : st avsluttet P2 = .ikkeKrevd ∧ merker avsluttet = [(5, .post P2)] := by decide
-- Byggherren kan ikke hente fram kravet på P1.
example : st (avsluttet ++ [bhBrev 7 (d 305) [svarPaa P1 6 350000]]) P1 = .trukket 1 ⟨.sum 300000, []⟩ := by decide

-- S28 A: Kravet er trukket 15.10. En e-post fra 20.10 krever på nytt, og byggherren svarer på den.
def kreverIgjen := [teBrev 1 (d 1003) [krev P1 500000], teBrev 2 (d 1015) [.trekker P1], teDok 3 (d 1020) [krev P1 300000]]
example : st kreverIgjen P1 = .trukket 1 ⟨.sum 500000, []⟩ ∧ merker kreverIgjen = [(3, .post P1)] ∧
    st (kreverIgjen ++ [bhBrev 4 (d 1025) [svarPaa P1 3 300000]]) P1 = .krevd 3 ⟨.sum 300000, []⟩ (some (sv 300000)) := by
  decide

-- A7, F1: Påberopelsen er trukket og sendt på nytt. Kravet er trukket.
def F1 := [teBrev 1 (d 101) [paaberop, krev P1 100000], bhBrev 2 (d 110) [ja, svar P1 100000],
  teBrev 3 (d 201) [.trekkerPaaberopelsen], teBrev 4 (d 210) [paaberop], bhBrev 5 (d 220) [ja]]
example : st F1 P1 = .trukket 1 ⟨.sum 100000, []⟩ ∧ sum F1 = 0 := by decide

-- T2, GR-U34 punkt 12: Et frafalt pålegg gjelder også en ny påberopelse.
example : (Uf [teBrev 1 (d 101) [paaberop], bhBrev 2 (d 110) [.svarerForholdet none .paaleggetFrafalt],
    teBrev 3 (d 120) [paaberop, krev P1 1]] P1).forhold = .godkjent := by decide

-- R11, F10: Dagene er godkjent for hver frist, men fristene endres først av endringsordren.
def dager := [teBrev 1 (d 1003) [paaberop, krev D1 14, krev D2 5], bhBrev 2 (d 1012) [ja, svar D1 14, svar D2 5]]
example : kort dager D1 = (kr 14, some 14) ∧ kort dager D2 = (kr 5, some 5) ∧ sum dager [D1, D2] = 0 ∧
    fristen (kjoer fasit dager) D1 = none := by decide
-- S17 A: Sendt på papir og registrert i skjemaet for ny endringsordre. R5: Dokumentet etterpå har ingen virkning.
def papirordre (paaPapir : Bool) := dager ++ [.ordre paaPapir [(D1, 14), (D2, 5)], bhDok 4 (d 1015) [svar D1 7]]
example : fristen (kjoer fasit (papirordre true)) D1 = some 14 ∧ fristen (kjoer fasit (papirordre false)) D1 = some 14 ∧
    kort (papirordre true) D1 = kort dager D1 ∧ merker (papirordre true) = [] := by decide

-- S27 A: Merkene er borte når endringsordren er sendt.
example : merker (eldreInnsigelse ++ [.ordre false []]) = [] := by decide

end Streng.Eksempler
