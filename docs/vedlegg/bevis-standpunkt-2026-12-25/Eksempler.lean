import Modell

/-! # Forløpene fra kildene

Dagene er dager i oktober når ikke noe annet står. Beløpene er hele tusen kroner, og for frister dager. Forventningen
står etter kilden, ikke etter kjøringen. `#guard` regner ut forløpet og stopper når forventningen ikke holder. -/

namespace Standpunkt.Eksempler

abbrev U := Utsagn Nat
abbrev H := Hendelse Nat

def P : Post := ⟨.vederlag, 1⟩
def Q : Post := ⟨.vederlag, 2⟩
def P3 : Post := ⟨.vederlag, 3⟩
def F : Post := ⟨.frist, 1⟩
def F2 : Post := ⟨.frist, 2⟩

/-- 34.1.2, tapt -/
def vA : Varsel := ⟨1, .p34_1_2, true⟩
def vB : Varsel := ⟨2, .p34_1_2, true⟩
/-- 34.3.3 og 34.1.3, begrenset -/
def vG : Varsel := ⟨3, .p34_3_3, true⟩
def vH : Varsel := ⟨4, .p34_1_3, true⟩
/-- sier ikke hva det gjelder -/
def vU : Varsel := ⟨5, .p34_1_2, false⟩
def v32 : Varsel := ⟨6, .p32_2, true⟩
def v334 : Varsel := ⟨7, .p33_4, true⟩
def v344 : Varsel := ⟨8, .p34_4, true⟩
/-- Etter 33.6.1 er versjonen `nr` selv varselet (U23). -/
def v361 (nr : Nr) : Varsel := ⟨nr, .p33_6_1, true⟩

def te (n t : Nat) (u : List U) : H := .brev ⟨n, .te, t, u⟩
def bh (n t : Nat) (u : List U) : H := .brev ⟨n, .bh, t, u⟩
def teD (n t : Nat) (u : List U) : H := .dokument ⟨n, .te, t, u⟩
def bhD (n t : Nat) (u : List U) : H := .dokument ⟨n, .bh, t, u⟩

def kr (p : Post) (b : Nat) (vs : List Varsel := []) : U := .krever p ⟨.sum b, vs⟩
def ja (b : Nat) : Svar Nat := ⟨[([], .sum b)]⟩
/-- beløpet når varselet kom for sent, og når det kom i tide -/
def to (v : Varsel) (sent iTide : Nat) : Svar Nat := ⟨[([.forSent v], .sum sent), ([], .sum iTide)]⟩
/-- svarer på versjonen `n` -/
def sv (p : Post) (n b : Nat) : U := .svarer p n (ja b)
def godta (p : Post) (n : Nr) (ts : List Tilfelle := [[]]) : U := .godtar p n ts false
def godkj : U := .svarerForholdet none .godkjent
def avslag : U := .svarerForholdet none .avslaatt
def paab : U := .paaberoper []
def godtaInns (v : Varsel) (g : Gjelder := .alle) (paa : Option Nr := none) : U := .godtarOmVarselet v g paa

def S (h : List H) : Sak Nat := kjoer fasit h
def ut (h : List H) (p : Post := P) : Utfall Nat := utfall fasit (S h).kjerne p
def sum (h : List H) : Nat := summen fasit (S h).kjerne [P, Q, P3]
def sf (h : List H) (p : Post := P) : Option (Resultat Nat) := (ut h p).sammenfall
def en (h : List H) (p : Post := P) : Option (Resultat Nat) × List Forutsetning := ((ut h p).enighet, (ut h p).forutsetninger)
abbrev gir (b : Nat) : Option (Resultat Nat) := some (.gir (.sum b))

/-- Numrene på brevene som er avvist. -/
def avvistI (R : Regler) (erOrdre : Bool) (h : List H) : List Nr :=
  let s := kjoer R h erOrdre
  h.filterMap fun
    | .brev b => if s.brevene.any (fun c => c.nr = b.nr) then none else some b.nr
    | _ => none
def avvist (h : List H) : List Nr := avvistI fasit false h

def emner : List Emne := .forholdet :: [P, Q, P3, F, F2].flatMap fun p =>
  [.post p, .varslene p] ++ [vA, vB, vG, vH, vU, v32, v334, v344].map (.varsel · p)
/-- Merkene: nummeret på dokumentet, og det merket gjelder. -/
def merkerI (R : Regler) (h : List H) : List (Nr × Emne) :=
  let s := kjoer R h
  s.dokumentene.flatMap fun d => (emner.filter (harMerket R s d)).map (d.brev.nr, ·)
def merker (h : List H) : List (Nr × Emne) := merkerI fasit h

def start (b : Nat) (vs : List Varsel := []) : List H := [te 1 3 [paab, kr P b vs]]
def startTo (vs ws : List Varsel) : List H := [te 1 3 [paab, kr P 300 vs, kr Q 200 ws]]

/-! ## Forløpene i Avvik.lean (U1–U25), med forventningen i bestillingen -/

-- U1: Byggherren svarer på det nye kravet etter at et eldre svar er godtatt.
def u1a := start 1200 [vA] ++ [bh 2 5 [godkj, sv P 1 400], te 3 8 [kr P 1900 [vA]], te 4 10 [godta P 2]]
def u1 := u1a ++ [bh 5 12 [sv P 3 1900]]
#guard sum u1a = 400 ∧ sum u1 = 1900 ∧ avvist u1 = []

-- U2: Byggherren svarer på den eldre versjonen. Kravet på 600 er ubesvart. Totalentreprenøren kan godta det siste svaret.
def u2 := start 500 [vA] ++ [te 2 10 [kr P 600 [vA]], bh 3 12 [godkj, sv P 1 500]]
#guard (ut u2).stilling = .ubesvart ∧ (ut u2).krav.map (·.1) = some 2 ∧ sum u2 = 0
#guard sum (u2 ++ [te 4 14 [godta P 3]]) = 500 ∧ sum (u2 ++ [bh 4 14 [sv P 2 600]]) = 600

-- U3: Referatet med begges utsagn registreres ikke. Hver part registrerer det de selv har sagt.
#guard (S [teD 1 6 [kr P 100 [vA], sv P 1 80]]).dokumentene.length = 0
#guard merker [teD 1 6 [kr P 100 [vA]], bhD 2 6 [sv P 1 80]] = [(1, .post P), (2, .post P)]

-- U4: Innsigelsen er frafalt i et senere brev før e-posten registreres. Merket er borte.
#guard merker (start 100 [vA] ++ [bh 2 12 [godkj, sv P 1 100, .iTide vA .alle], bhD 3 5 [.forSent vA .alle]]) = []

-- U5: En registrert gjentakelse av en innsigelse som er med, har ikke merke, og det er ikke noe å frafalle.
def u5 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 1 100, .forSent vA .alle], bhD 3 12 [.forSent vA .alle]]
#guard merker u5 = [] ∧ avvist (u5 ++ [bh 4 14 [.frafaller 3 (.varsel vA .alle)]]) = [4]
#guard sum u5 = 0 ∧ sum (u5 ++ [bh 4 14 [.iTide vA .alle]]) = 100

-- U6: Byggherren frafaller bare innsigelsen i e-posten. Svaret i den kan fortsatt godtas.
def u6 := start 100 [vA] ++ [bh 2 3 [godkj], bhD 3 5 [sv P 1 80, .forSent vA .alle], bh 4 7 [.frafaller 3 (.varsel vA (.bare [P]))]]
#guard merker u6 = [(3, .post P)] ++ [Q, P3, F, F2].map fun p => (3, .varsel vA p)
#guard sum (u6 ++ [te 5 8 [godta P 3]]) = 80
-- U6b: Totalentreprenøren frafaller bare kravet. Påberopelsen har fortsatt merket.
#guard merker [teD 1 5 [paab, kr P 100 [vA]], te 2 7 [.frafaller 1 (.post P)]] = [(1, .forholdet)]

-- U7: Totalentreprenøren godtar beløpet i en e-post som også har innsigelsen. Innsigelsen følger med.
def u7 := start 100 [vG] ++ [bh 2 3 [godkj], bhD 3 5 [.svarer P 1 (to vG 30 80), .forSent vG .alle], te 4 8 [godta P 3]]
#guard en u7 = (gir 80, [.iTide vG]) ∧ sum u7 = 0

-- U8: Totalentreprenøren godtok det laveste beløpet. Så frafaller byggherren, og svaret er hele kravet.
def u8 := start 100 [vG] ++ [bh 2 5 [godkj, .svarer P 1 (to vG 60 100), .forSent vG .alle], te 3 7 [godtaInns vG, godta P 2 [[.forSent vG]]]]
#guard sum u8 = 60 ∧ sum (u8 ++ [bh 4 9 [.iTide vG .alle]]) = 100
-- U8c: Frafallet er registrert, og totalentreprenøren godtar det.
#guard sum (u8 ++ [bhD 4 9 [.iTide vG .alle], te 5 10 [godtaInns vG .alle (some 4)]]) = 100
-- U8d: Frafallet står i et brev med et nytt svar.
#guard sum (u8 ++ [bh 4 9 [.iTide vG .alle, sv P 1 100]]) = 100

-- U9: Kort brev bytter varsel. Svaret nevner ikke det nye varselet, og innsigelsen mot det gamle står.
def u9 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 1 100, .forSent vA .alle], te 3 7 [.viserTil P [vB]], bh 4 9 [sv P 1 100]]
#guard (ut u9).aapne = [vA] ∧ sum u9 = 0 ∧ sum (u9 ++ [bh 5 10 [.iTide vB .alle, sv P 1 100]]) = 100

-- U10: Henvisningen står når totalentreprenøren godtar beløpet i det samme brevet, uansett rekkefølgen.
def u10 (us : List U) := start 100 [vA] ++ [bh 2 5 [godkj, sv P 1 80, .forSent vA .alle], te 3 7 us,
  bh 4 9 [.iTide vB .alle, sv P 1 80], te 5 10 [godta P 4]]
#guard sum (u10 [.viserTil P [vB], godta P 2]) = 80 ∧ sum (u10 [godta P 2, .viserTil P [vB]]) = 80

-- U11: En ny versjon kan ikke bytte til et varsel som ikke sier hva det gjelder.
def u11 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 1 100, .forSent vA .alle], te 3 7 [kr P 100 [vU]]]
#guard avvist u11 = [3] ∧ (ut u11).aapne = [vA]
#guard avvist (u11 ++ [te 4 8 [.viserTil P [vU]]]) = [3, 4]

-- U12: Innsigelsen er godtatt. En ny kravpost på varselet er ubesvart, ikke 0 kr.
def u12 := start 100 [vA] ++ [bh 2 5 [godkj, .forSent vA .alle], te 3 7 [godtaInns vA], te 4 9 [kr Q 50 [vA]]]
#guard sf u12 P = some .tapt ∧ (ut u12 Q).stilling = .ubesvart ∧ (ut u12 Q).godtatte = [vA] ∧ sf u12 Q = none
#guard sf (u12 ++ [bh 5 10 [sv Q 4 50]]) Q = some .tapt

-- U13: Innsigelsen gjelder bare P. Q er uendret, enten innsigelsen er godtatt fra en e-post eller et brev.
def ab := startTo [vA] [vA] ++ [bh 2 5 [godkj, sv P 1 300, sv Q 1 200]]
def u13 := ab ++ [bhD 3 7 [.forSent vA (.bare [P])], te 4 9 [godtaInns vA (.bare [P]) (some 3)]]
def u13b := ab ++ [bh 3 7 [.forSent vA (.bare [P]), sv P 1 300], te 4 9 [godtaInns vA (.bare [P])]]
#guard sum u13 = 200 ∧ sum u13b = 200 ∧ sf u13 P = some .tapt ∧ sf u13b P = some .tapt

-- U14: Byggherren godtar det registrerte trekket av påberopelsen. Kravet fra 7.10 er også trukket.
def u14 := start 100 [vA] ++ [teD 2 5 [.trekkerPaaberopelsen], te 3 7 [kr P 120 [vA]], bh 4 9 [.godtarTrekket 2 none]]
#guard (ut u14).stilling = .trukket ∧ (ut u14).forhold = .trukket

-- U15: Er påberopelsen trukket, er det ikke noe å godta.
def trukketPaab := start 100 [vA] ++ [bh 2 4 [godkj, sv P 1 80], te 3 5 [.trekkerPaaberopelsen]]
#guard avvist (trukketPaab ++ [bhD 4 7 [godkj], te 5 9 [.godtarOmForholdet (some 4)]]) = [5]
-- U16: Kravet kan ikke sendes eller godtas uten en ny påberopelse, og det må sendes på nytt.
#guard avvist (trukketPaab ++ [te 4 7 [godta P 2], te 5 8 [kr P 100]]) = [4, 5]
def paaNytt := trukketPaab ++ [te 4 8 [paab], bh 5 9 [godkj]]
#guard avvist (paaNytt ++ [te 6 10 [godta P 2]]) = [6] ∧ sum paaNytt = 0 ∧ avsluttet (S trukketPaab)
#guard sum (paaNytt ++ [te 6 10 [kr P 90], bh 7 11 [sv P 6 90]]) = 90

-- U17: Hele kravposten er godkjent med en åpen innsigelse. Det er ikke sammenfall.
def u17 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 1 100, .forSent vA .alle]]
#guard en u17 = (gir 100, [.iTide vA]) ∧ sf u17 = none ∧ sum u17 = 0

-- U18: Bare innsigelsen er godtatt. Beløpet må også godtas.
def u18 := start 100 [vG] ++ [bh 2 5 [godkj, .svarer P 1 (to vG 100 100), .forSent vG .alle], te 3 7 [godtaInns vG]]
#guard sf u18 = none ∧ sum (u18 ++ [te 4 8 [godta P 2 [[.forSent vG]]]]) = 100

-- U19 (ikke avgjort av kildene, V9): Det korte brevet gjelder varslene, ikke kravet. Kravet i e-posten har merket.
def u19 := start 100 [vA] ++ [teD 2 5 [kr P 120 [vA]], te 3 7 [.viserTil P [vB]]]
#guard merker u19 = [(2, .post P)] ∧ (ut (u19 ++ [bh 4 9 [sv P 2 120]])).krav.map (·.1) = some 2

-- U20: Forholdet er en endringsordre. Ingen svarer på det, og beløpet er i summen.
def u20 : List H := [te 1 3 [kr P 100 [vG]], bh 2 5 [sv P 1 100]]
#guard summen fasit (kjoer fasit u20 true).kjerne [P] = 100 ∧ sum u20 = 0
#guard avvistI fasit true (u20 ++ [bh 3 6 [avslag], te 4 7 [paab]]) = [3, 4]

-- U21: Godtakelsen på e-post har merket til totalentreprenøren sender den. Byggherren kan ikke svare på den.
def u21 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 1 80], teD 3 7 [godta P 2]]
#guard merker u21 = [(3, .post P)] ∧ sum u21 = 0 ∧ avvist (u21 ++ [bh 4 9 [sv P 3 80]]) = [4] ∧
  sum (u21 ++ [te 4 9 [godta P 2]]) = 80 ∧ merker (u21 ++ [te 4 9 [godta P 2]]) = []

-- U22 og spørsmål 30: Byggherren frafaller innsigelsen i et kort brev etter godtakelsen.
def u22 := start 100 [vA] ++ [bh 2 5 [godkj, sv P 1 80, .forSent vA .alle], te 3 7 [godta P 2]]
#guard sum u22 = 0 ∧ sum (u22 ++ [bh 4 9 [.iTide vA .alle]]) = 80
#guard sum (u22 ++ [bh 4 9 [.iTide vA .alle, sv P 1 80]]) = 0

-- U23: En ny versjon av fristkravet er et nytt varsel etter 33.6.1. Innsigelsen må gjøres på nytt.
def u23 := [te 1 3 [paab, kr F 10], bh 2 5 [godkj, .forSent (v361 1) .alle], te 3 7 [kr F 14]]
#guard (ut (u23.take 2) F).aapne = [v361 1] ∧ (ut u23 F).aapne = []

-- U24: Kravet svarte på forespørselen. Innsigelsen etter 33.6.1 kan ikke gjøres. Uten forespørsel kan den det.
def u24 (spurt : Bool) := [te 1 3 [paab]] ++ (if spurt then [bh 2 4 [.sporOmDager]] else []) ++
  [te 3 5 [kr F 10], bh 4 6 [godkj, sv F 3 10, .forSent (v361 3) .alle]]
#guard avvist (u24 true) = [4] ∧ avvist (u24 false) = [] ∧ (ut (u24 false) F).aapne = [v361 3]
-- Funn 13: Totalentreprenøren øker dagene. Da er innsigelsen mot de nye dagene mulig, og byggherren sier hva den betyr.
#guard avvist (u24 true ++ [te 5 7 [kr F 14], bh 6 8 [.forSent (v361 5) .alle, godkj, .svarer F 5 (to (v361 5) 10 14)]]) = [4]
-- Bare det første svaret på forespørselen teller: Etter en begrunnelse uten dager kan innsigelsen gjøres.
#guard avvist [te 1 3 [paab], bh 2 4 [.sporOmDager], te 3 5 [.begrunner], te 4 6 [kr F 10], bh 5 7 [.forSent (v361 4) .alle]] = []

-- U25 (teksten uklar, A4): Kravet bygger også på et varsel etter 34.3.3. Da er det ikke tapt av seg selv.
def u25 := start 100 [vA, vG] ++ [bh 2 5 [godkj, .forSent vA .alle], te 3 7 [godtaInns vA]]
#guard sf u25 = none ∧ (ut u25).godtatte = [vA]

/-! ## De ti forløpene i modellene.md, med kolonnen for «hvert standpunkt for seg» -/

-- 1: Godtatt 400 hvis varselet kom i tide. Byggherren frafaller innsigelsen. Summen er 400.
def m1 := start 500 [vG] ++ [bh 2 5 [godkj, .forSent vG .alle, .svarer P 1 (to vG 200 400)], te 3 7 [godta P 2]]
#guard en m1 = (gir 400, [.iTide vG]) ∧ sum m1 = 0 ∧ sum (m1 ++ [bh 4 9 [.iTide vG .alle]]) = 400
-- Med B på spørsmål 30 avvises det korte brevet, og med beløpene på nytt må de 400 godtas igjen.
def B := fasit false
#guard avvistI B false (m1 ++ [bh 4 9 [.iTide vG .alle]]) = [4]
#guard summen B (kjoer B (m1 ++ [bh 4 9 [.iTide vG .alle, sv P 1 400]])).kjerne [P] = 0 ∧
  summen B (kjoer B (m1 ++ [bh 4 9 [.iTide vG .alle, sv P 1 400], te 5 10 [godta P 4]])).kjerne [P] = 400
-- 2: Innsigelsen gjelder bare A. B er uendret, og summen er 200.
def m2 := startTo [vG] [vG] ++ [bh 2 5 [godkj, sv Q 1 200], bh 3 8 [.forSent vG (.bare [P])]]
#guard avvist m2 = [] ∧ sum m2 = 200 ∧ (ut m2 P).stilling = .ubesvart ∧ (ut m2 P).aapne = [vG] ∧ (ut m2 Q).forutsetninger = []
-- 3: Det samme svaret en gang til må godtas på nytt (S21 B).
def m3 := start 500 ++ [bh 2 5 [godkj, sv P 1 400], te 3 7 [godta P 2]]
#guard sum m3 = 400 ∧ sum (m3 ++ [bh 4 9 [sv P 1 400]]) = 0 ∧ sum (m3 ++ [bh 4 9 [sv P 1 400], te 5 10 [godta P 4]]) = 400
-- 4: E-posten nevner ikke varselet. Innsigelsen i brevet står, og de 400 er ikke i summen.
def m4 := start 500 [vG] ++ [bh 2 5 [godkj, .forSent vG .alle], bhD 3 16 [sv P 1 400], te 4 18 [godta P 3]]
#guard en m4 = (gir 400, [.iTide vG]) ∧ sum m4 = 0
-- 5: E-posten sier 80 hvis i tide, 30 hvis ikke, og at varselet kom for sent. De 80 har forutsetningen.
def m5 := start 100 [vG] ++ [bh 2 3 [godkj], bhD 3 5 [.svarer P 1 (to vG 30 80), .forSent vG .alle], te 4 8 [godta P 3]]
#guard en m5 = (gir 80, [.iTide vG]) ∧ sum m5 = 0 ∧
  sum (m5 ++ [te 5 9 [godtaInns vG, godta P 3 [[.forSent vG]]]]) = 30
-- 6: Ny versjon på det samme varselet. Byggherren glemmer varselet. Innsigelsen står.
def m6 := start 500 [vG] ++ [bh 2 5 [godkj, .forSent vG .alle], te 3 8 [kr P 600 [vG]], bh 4 10 [sv P 3 600]]
#guard en m6 = (gir 600, [.iTide vG]) ∧ sum m6 = 0
-- 7: «0 dager, for fremdriften ble ikke hindret, men 10 dager hvis den ble det.» Ingen enighet om dager.
def hindring (sent iTide : Nat) : Svar Nat := ⟨[([.ikkeHindret], .sum sent), ([], .sum iTide)]⟩
def m7 := [te 1 3 [paab, kr F 10], bh 2 5 [godkj, .svarer F 1 (hindring 0 10)]]
#guard avvist m7 = [] ∧ (ut m7 F).stilling = .besvart ∧ en m7 F = (gir 10, [.hindret]) ∧ sf m7 F = none
#guard en (m7 ++ [te 3 7 [godta F 2]]) F = (gir 10, [.hindret]) ∧ sf (m7 ++ [te 3 7 [.godtar F 2 [[.ikkeHindret]] true]]) F = gir 0
-- 8: Som U1. Først 400, så 1 900. Kravet på 1 900 er ikke ubesvart i mellomtiden.
#guard (ut u1a).stilling = .godtatt ∧ sum u1a = 400 ∧ sum u1 = 1900
-- 9: Byggherren angrer samme dag. Innsigelsen står til brevet er sendt, også når det er samme dag.
def m9 := start 500 [vG] ++ [bh 2 5 [godkj, .forSent vG .alle]]
#guard (ut m9).aapne = [vG] ∧ (ut (m9 ++ [bh 3 5 [.iTide vG .alle]])).aapne = []
-- Et registrert frafall fra samme dag kan totalentreprenøren ikke godta.
#guard avvist (m9 ++ [bhD 3 5 [.iTide vG .alle], te 4 6 [godtaInns vG (.bare [P]) (some 3)]]) = [4]
-- 10: Som U12.
#guard sf u12 P = some .tapt ∧ (ut u12 Q).stilling = .ubesvart

/-! ## Q1–Q7 -/

-- Q2: Et nytt svar erstatter hele det forrige, men ikke innsigelsen. De 200 hvis varselet kom for sent, er borte.
def nyttSvar := m1.take 2 ++ [bh 3 7 [sv P 1 450]]
#guard (ut nyttSvar).svar = some (ja 450) ∧ (ut nyttSvar).aapne = [vG] ∧ avvist (nyttSvar ++ [te 4 8 [godta P 3 [[.forSent vG]]]]) = [4]
-- Q4: Innsigelsen gjelder også en ny kravpost på det samme varselet.
#guard (ut (m9 ++ [te 3 7 [kr Q 50 [vG]]]) Q).aapne = [vG]
-- Gjaldt den bare P, må byggherren svare for den nye posten, og kan ikke svare på kravet uten å si det.
def bareP := m2 ++ [te 4 9 [kr P3 50 [vG]]]
#guard (ut bareP P3).uavklarte = [vG] ∧ avvist (bareP ++ [bh 5 10 [sv P3 4 50]]) = [5] ∧
  sum (bareP ++ [bh 5 10 [sv P3 4 50, .iTide vG (.bare [P3])]]) = 250
-- K-8025553244 punkt 2: Varselet sier ikke hva det gjelder. Byggherren må svare for hver ny kravpost.
def utenGrunn := start 300 [vU] ++ [bh 2 5 [godkj, .forSent vU .alle], te 3 7 [kr Q 50 [vU]]]
#guard (ut utenGrunn P).aapne = [vU] ∧ (ut utenGrunn Q).uavklarte = [vU]
-- Q6: «Vi frafaller innsigelsen, og beløpet er 350.» De 400 vises aldri som godtatt.
#guard sum (m1 ++ [bh 4 9 [.iTide vG .alle, sv P 1 350]]) = 0 ∧ sum (m1 ++ [bh 4 9 [sv P 1 350, .iTide vG .alle]]) = 0 ∧
  (ut (m1 ++ [bh 4 9 [.iTide vG .alle, sv P 1 350]])).enighet = none
-- To standpunkter om det samme: Brevet avvises.
#guard avvist (start 500 ++ [bh 2 5 [sv P 1 400, sv P 1 350]]) = [2] ∧ avvist (start 500 ++ [te 2 5 [kr P 600, .trekker P]]) = [2]
-- S29 A: To e-poster med ulike svar. Totalentreprenøren kan godta begge, og den andre har fortsatt merket.
def a29 (n : Nr) := start 500 ++ [bh 2 4 [godkj], bhD 3 12 [sv P 1 400], bhD 4 16 [sv P 1 350], te 5 18 [godta P n]]
#guard sum (a29 3) = 400 ∧ sum (a29 4) = 350 ∧ merker (a29 3) = [(4, .post P)]

/-! ## Svarene fra oppdragsgiver -/

-- S23 A og S24 A: En sak ført på e-post er 0 kr med merker. Ett brev fra totalentreprenøren er nok.
def ePost := [teD 1 3 [paab, kr P 500], bhD 2 12 [.svarerForholdet (some 1) .godkjent, sv P 1 400], teD 3 14 [godta P 2]]
def ePostGodtatt := ePost ++ [te 4 20 [.godtarOmForholdet (some 2), godta P 2]]
#guard sum ePost = 0 ∧ (merker ePost).length = 5 ∧ avvist ePostGodtatt = [] ∧ sum ePostGodtatt = 400 ∧ merker ePostGodtatt = []
-- B: Byggherren svarer på det registrerte kravet.
#guard sum (ePost.take 1 ++ [bh 2 12 [.svarerForholdet (some 1) .godkjent, sv P 1 500]]) = 500
-- S13: Et registrert svar gjelder ikke en versjon fra en senere dag.
#guard avvist [te 1 5 [paab, kr P 500], bhD 2 3 [sv P 1 400], te 3 6 [godta P 2]] = [3]
-- S26 B: Et dokument fra samme dag som brevet får merket, og et eldre får det ikke. Ingen av dem kan besvares (S29).
def trukket (dag : Nat) := start 500 ++ [te 2 10 [.trekker P], teD 3 dag [kr P 350]]
#guard merker (trukket 9) = [] ∧ merker (trukket 10) = [(3, .post P)] ∧ merker (trukket 11) = [(3, .post P)]
#guard avvist (trukket 9 ++ [bh 4 12 [sv P 3 350]]) = [4] ∧ avvist (trukket 10 ++ [bh 4 12 [sv P 3 350]]) = [4]
#guard (ut (trukket 11 ++ [bh 4 12 [sv P 3 350]])).stilling = .besvart
-- S28 A og K-8037954883: Et svar henter ikke fram kravet. Totalentreprenøren kan godta beløpet.
def svarEtterTrekk := start 300 ++ [bh 2 5 [avslag], te 3 7 [.godtarOmForholdet none, .trekker P], bh 4 9 [sv P 1 250]]
#guard (ut svarEtterTrekk).stilling = .trukket ∧ avsluttet (S svarEtterTrekk) ∧
  en (svarEtterTrekk ++ [te 5 10 [godta P 4]]) = (gir 250, [.forholdetGirRett])
#guard sum (svarEtterTrekk ++ [bh 5 10 [godkj], te 6 11 [godta P 4]]) = 250
-- Trekket er godtatt fra en e-post av 8.10. Byggherren kan ikke hente fram kravet fra 5.10.
#guard avvist [te 1 2 [paab], teD 2 5 [kr P 300], bh 3 6 [sv P 2 300], teD 4 8 [.trekker P], bh 5 9 [.godtarTrekket 4 (some P)],
  teD 6 7 [kr P 200], bh 7 10 [sv P 6 200]] = [7]
-- S20 A: Et eldre avslag på e-post endrer ikke summen, og har merket.
def eldreAvslag := start 100 ++ [bh 2 4 [godkj], bh 3 12 [sv P 1 100], bhD 4 8 [avslag]]
#guard sum eldreAvslag = 100 ∧ merker eldreAvslag = [(4, .forholdet)]
-- S17 A og S27 A: En endringsordre på papir stenger saken, merkene er borte, og fristen er dagene i ordren.
def ordre := [te 1 3 [paab, kr F 14, kr P 100], bh 2 5 [godkj, sv F 1 6], teD 3 6 [kr P 120], .ordre true [(F, 6)]]
#guard fristen (S ordre) F = some 6 ∧ merker (ordre.take 3) = [(3, .post P)] ∧ merker ordre = [] ∧ avvist (ordre ++ [te 4 8 [godta F 2]]) = [4]
-- F1: Påberopelsen er trukket og sendt på nytt. Det gamle kravet kommer ikke tilbake.
#guard sum (start 100 [vA] ++ [bh 2 4 [godkj, sv P 1 100], te 3 5 [.trekkerPaaberopelsen], te 4 6 [paab], bh 5 7 [godkj]]) = 0
-- F2: «For sent for P», så «for sent for Q».
def f2 := startTo [vG] [vG] ++ [bh 2 5 [.forSent vG (.bare [P])], bh 3 8 [.forSent vG (.bare [Q])]]
#guard (ut f2 P).aapne = [vG] ∧ (ut f2 Q).aapne = [vG]
-- F9: Avslaget er godtatt, men kravet er ikke trukket. Saken er ikke avsluttet, og kravet har forutsetningen.
def f9 := start 300 ++ [bh 2 5 [avslag, sv P 1 300], te 3 7 [.godtarOmForholdet none]]
#guard avsluttet (S f9) = false ∧ en f9 = (gir 300, [.forholdetGirRett]) ∧ sum f9 = 0
-- F10: Dagene vises for hver frist.
def f10 := [te 1 3 [paab, kr F 14, kr F2 5], bh 2 5 [godkj, sv F 1 14, sv F2 1 5]]
#guard sf f10 F = gir 14 ∧ sf f10 F2 = gir 5
-- F17: Oppgjørsformen gjelder uansett hvilke varsler som kom for sent.
def f17 := [te 1 3 [paab, .krever P ⟨.form 1, [vG]⟩], bh 2 5 [godkj, .svarer P 1 ⟨[([], .form 1)]⟩, .forSent vG .alle], te 3 7 [godtaInns vG]]
#guard sf f17 = some (.gir (.form 1)) ∧ sum f17 = 0
-- T2: Pålegget er frafalt. En ny påberopelse er også godkjent.
#guard (ut (start 100 ++ [bh 2 5 [.svarerForholdet none .paaleggetFrafalt], te 3 7 [paab]])).forhold = .godkjent
-- N5 og S15 A: Kravet er ubesvart, og byggherren svarer bare på det nye varselet.
#guard (ut (start 100 [vA] ++ [te 2 4 [.viserTil P [vB]], bh 3 5 [.forSent vB .alle]])).aapne = [vB]
-- To nye varsler i det korte brevet besvares samlet.
def toNye := start 100 [vA] ++ [te 2 4 [.viserTil P [vA, vB, vG]]]
#guard avvist (toNye ++ [bh 3 5 [.iTide vB .alle]]) = [3] ∧ (ut (toNye ++ [bh 3 5 [.iTide vB .alle, .forSent vG .alle]])).aapne = [vG]
-- S15 A: Kravposten er besvart. En ny innsigelse står i et nytt svar.
def besv := start 100 [vG] ++ [bh 2 5 [godkj, sv P 1 100]]
#guard avvist (besv ++ [bh 3 8 [.forSent vG .alle]]) = [3] ∧ sum (besv ++ [bh 3 8 [.forSent vG .alle]]) = 100 ∧
  en (besv ++ [bh 3 8 [.forSent vG .alle, .svarer P 1 (to vG 40 100)]]) = (gir 100, [.iTide vG])
-- A3: Innsigelsen etter 32.2 gjelder alt i saken.
def a3 := [te 1 3 [.paaberoper [v32], kr P 100, kr F 14], bh 2 5 [godkj, .forSent v32 .alle, sv P 1 100, sv F 1 14]]
#guard en a3 P = (gir 100, [.iTide v32]) ∧ en a3 F = (gir 14, [.iTide v32])
-- K-8024895591: Etter 34.4 er det bare en merknad.
#guard sum (start 100 [v344] ++ [bh 2 5 [godkj, sv P 1 100, .forSent v344 .alle]]) = 100
-- Punkt 20: 0 dager hvis varselet kom for sent, 6 hvis bare spesifiseringen kom for sent, og 14 ellers.
def p20 := [te 1 3 [paab, kr F 14 [v334]], bh 2 5 [godkj, .forSent v334 .alle, .forSent (v361 1) .alle,
  .svarer F 1 ⟨[([.forSent v334], .sum 0), ([.forSent (v361 1)], .sum 6), ([], .sum 14)]⟩]]
#guard en (p20 ++ [te 3 7 [godtaInns (v361 1), godta F 2 [[.forSent (v361 1)]]]]) F = (gir 6, [.iTide v334]) ∧
  sf (p20 ++ [te 3 7 [godtaInns v334]]) F = some .tapt
-- VS-U140: Innsigelsen etter 33.6.2 står også mot det nye kravet. Den etter 33.6.1 gjør det ikke.
def v362 : Varsel := ⟨9, .p33_6_2, true⟩
#guard (ut [te 1 3 [paab, kr F 10 [v362]], bh 2 5 [.forSent v362 .alle, .forSent (v361 1) .alle], te 3 7 [kr F 14 [v362]]] F).aapne = [v362]
-- En innsigelse etter 33.6.1 mot den første versjonen følger beløpet i svaret på den, også når det finnes en nyere versjon.
def eldreVersjon := [te 1 3 [paab, kr F 14], bh 2 5 [godkj, .forSent (v361 1) .alle, .svarer F 1 (to (v361 1) 6 14)], te 3 7 [kr F 20],
  te 4 8 [godta F 2]]
#guard en eldreVersjon F = (gir 14, [.iTide (v361 1)])
-- V2: Byggherren svarer på et eldre registrert krav etter et nyere. Det nyeste kravet står.
def toKrav := [te 1 1 [paab], teD 2 3 [kr P 300], teD 3 6 [kr P 500], bh 4 8 [godkj, sv P 3 400], bh 5 9 [sv P 2 300]]
#guard (ut toKrav).krav.map (·.1) = some 3 ∧ sum toKrav = 0 ∧ avvist toKrav = []
-- Et brev som ikke er gyldig, endrer ingenting.
#guard (ut (m1 ++ [bh 4 9 [.iTide vG .alle, sv P 1 350, sv P 1 360]])) = ut m1

/-! ## Det egenskapene ikke dekker, og valgene (README.md) -/

-- M1: Merket for et dokument fra samme dag som brevet avhenger av hva som kom først i løsningen. Utfallet gjør det ikke.
def sammeDag (foerst : Bool) := let a := teD 3 10 [kr P 350]; let b := te 2 10 [.trekker P]
  start 500 ++ if foerst then [a, b] else [b, a]
#guard merker (sammeDag true) = [] ∧ merker (sammeDag false) = [(3, .post P)] ∧ ut (sammeDag true) = ut (sammeDag false)
-- M2: To registrerte pakkesvar på 500 hver. Totalentreprenøren godtar det høyeste fra hvert, og summen er 800.
def pakker := [te 1 3 [paab, kr P 400, kr Q 400], bh 2 4 [godkj], bhD 3 12 [sv P 1 400, sv Q 1 100], bhD 4 16 [sv P 1 100, sv Q 1 400],
  te 5 18 [godta P 3, godta Q 4]]
#guard sum pakker = 800
-- V1: E-posten sier 400 og at varselet kom i tide. Godtar totalentreprenøren bare de 400, står innsigelsen fra 5.10.
def iTidePaaEpost (us : List U) := start 500 [vG] ++ [bh 2 5 [godkj, .forSent vG .alle], bhD 3 16 [sv P 1 400, .iTide vG .alle], te 4 18 us]
#guard en (iTidePaaEpost [godta P 3]) = (gir 400, [.iTide vG]) ∧ sum (iTidePaaEpost [godta P 3, godtaInns vG .alle (some 3)]) = 400
-- V3: Innsigelsen er fra før den nye versjonen. Er den godtatt, er den nye versjonen ubesvart til byggherren svarer.
def nyVersjonTapt := start 100 [vA] ++ [bh 2 5 [godkj, .forSent vA .alle], te 3 7 [kr P 120 [vA]], te 4 8 [godtaInns vA]]
#guard sf nyVersjonTapt = none ∧ sf (nyVersjonTapt ++ [bh 5 9 [sv P 3 120]]) = some .tapt
-- V4: Byggherren tilbyr 30 også om varselet kom for sent. Er det godtatt, gjelder de 30 og ikke 0.
def tretti := start 100 [vA] ++ [bh 2 5 [godkj, .forSent vA .alle, .svarer P 1 (to vA 30 100)]]
#guard sum (tretti ++ [te 3 7 [godtaInns vA, godta P 2 [[.forSent vA]]]]) = 30 ∧ sf (tretti ++ [te 3 7 [godtaInns vA]]) = some .tapt

end Standpunkt.Eksempler
