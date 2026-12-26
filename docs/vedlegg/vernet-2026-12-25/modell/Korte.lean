import Eksempler

/-! # Alle korte forløp

Hvert sett har en start og en meny. Forløpene er alle rekkefølger av hendelser fra menyen. Et brev som avvises, telles, men forløpet
går ikke videre fra det. Kontrollene er skrevet uten å bruke setningene i bevisene, og de leser utfallet av brevene på nytt. -/

namespace HeleBrev.Korte
open Eksempler

structure Sett where
  navn : String
  start : List H
  /-- menyen for hendelse nummer `n` på dag `t` -/
  meny : Nat → Nat → List H
  /-- det som følger varslene fra en avsluttet sak -/
  arv : Arv := {}

/-- Én kravpost, der varselet etter 34.1.2 kan være for sent, og forholdet. -/
def enPost : Sett where
  navn := "en-post"
  arv := { datoer := [(5, 1)] }
  start := [te 1 1 paab (krev [(1, 500)])]
  meny n t := [
    bh n t godkj, bh n t avslag, bh n t none (kroner [500]), bh n t none (kroner [400]), bh n t none (forSentEller 400), bh n t none (forSentEller 400 (some 100)),
    -- Avvises: mer enn kravet, et tall uten innsigelsen, og et høyere tall hvis innsigelsen fører fram.
    bh n t none (kroner [600]), bh n t none ((forSentEller 400 (some 100)).map ({ · with forSent := false })), bh n t none (forSentEller 400 (some 450)),
    te n t none godta, te n t none (krev [(1, 500)]), te n t none (krev [(1, 400)] [] [] [dok .p34_1_2 5]), te n t none (some .trekker),
    te n t none (some (.viserTil [] [dok .p34_1_2 5])), (te n t none (some (.viserTil [] [dok .p34_1_2 7]))).med [(7, 2)], retterDok n t 5 2, te n t paab, te n t (some .trekker),
    te n t (some .godtarAvslaget), te n t none none none [.p34_1_2], bh n t none none none [(kravetSelv .p34_1_2 1, true)], somDokument (bh n t none (kroner [500])), eo true [(1, 8)], eo false []]

/-- To kravposter, der den ene ikke har et beløp, og et pålegg som kan frafalles. -/
def toPoster : Sett where
  navn := "to-poster"
  start := [te 1 1 paal (some (.krever [⟨1, .sum 300, [], false⟩, ⟨2, .form .regning, [], false⟩] []))]
  meny n t := [bh n t godkj, bh n t frafall, bh n t (forSent322 .godkjent), bh n t (forSent322 .avslaatt), bh n t (forSent322 .frafalt), svar n t 300 (some .regning), svar n t 200 (some .regning), svar n t 300 (some .enhetspriser), svar n t 300 none,
    -- 83 A: Saken gjelder en endring, men BH kan mene at varselet etter 34.1.2 mangler.
    bh n t none (some { forSent := true, poster := [kr 300, form (some .regning)] }),
    -- Avvises: Svaret mangler en kravpost.
    bh n t none (kroner [300]),
    te n t none godta, te n t none (some (.krever [regningen] [1])), te n t none (some (.krever [regningen] [])), te n t none (some (.krever [⟨1, .sum 300, [], false⟩, ⟨2, .sum 80, [], false⟩] [])),
    te n t paal, te n t (some .trekker), te n t (some .godtarAvslaget), (te n t (some (.viserTil [(kravetSelv .p32_2 1, dok .p32_2 4)]))).med [(4, 1)], retterDok n t 4 0,
    -- OV-U115 punkt 5a og T8: BH ber om tilbud for regningsarbeidet, eller har merknaden om varselet etter 34.4.
    bh n t none (some { poster := [kr 300, { form none with berOmTilbud := true }] }), bh n t none (some { poster := [kr 300, { form (some .regning) with merknad := some [kravetSelv .p34_4 1] }] }),
    te n t (some (.korrigererDatoen 2)),
    -- Avvises: tilbud og godtakelse av formen i det samme svaret, og korrigeringen sammen med et nytt krav.
    bh n t none (some { poster := [kr 300, { form (some .regning) with berOmTilbud := true }] }), te n t (some (.korrigererDatoen 2)) (some (.krever [regningen] [1]))]
where
  form (f : Option Form) : Utfylt := { resten := .form none none f none }
  regningen : Kravpost := ⟨2, .form .regning, [], false⟩
  svar (n t k : Nat) (f : Option Form) : H := bh n t none (some { poster := [kr k, form f] })

/-- To frister, med varselet etter 33.4 i det første brevet og et i en e-post, og forespørselen i et brev og i et dokument (76 D). -/
def frister : Sett where
  navn := "frister"
  arv := { datoer := [(6, 1), (8, 1)] }
  start := [te 1 1 paab none none [.p33_4], bh 2 2 godkj none none [] true]
  meny n t := [
    spoer n t, te n t none none (krev [(1, 14), (2, 5)]), te n t none none (krev [(1, 14), (2, 5)]) [] [sted 2], te n t none none (krev [(1, 20)] [] [2] [dok .p33_4 8]),
    te n t none none (some (.krever [⟨1, .sum 14, [], false⟩] [2] { selv := true })), te n t none none none [] [sted 2], te n t none none none [] [.dokument 6], te n t none none none [] [sted 1],
    te n t none none none [.p33_4], te n t none none (some (.viserTil [] [dok .p33_4 8])), retterDok n t 8 31,
    bh n t none none (dager [14, 5]), bh n t none none (dager [10, 5]), bh n t none none (dager [20]), bh n t none none (dager [14]),
    alle n t true [] true [(none, none, none, 14), (none, none, none, 5)], alle n t true [2] true [(some 4, some 6, some 9, 14), (some 5, some 5, none, 5)],
    -- 78 C: Innsigelsene gjelder bare frist 1.
    bh n t none none (some { forSent := true, svaretForSent := [.brev 2], poster := [⟨.godkjenner 4, .ingenting, .dager none 14, false, none⟩, ⟨.gjelderIkke, .gjelderIkke, .dager (some 3) 5, false, none⟩] }),
    bh n t none none (some { forSent := true, svaretForSent := [.brev 2], poster := [⟨.gjelderIkke, .godkjenner 4, .dager none 14, false, none⟩, ⟨.ingenting, .gjelderIkke, .dager none 5, false, none⟩] }),
    alle n t false [2] true [(none, some 6, some 9, 14), (none, none, none, 5)], alle n t false [2] false [(none, none, some 6, 14), (none, none, none, 5)],
    alle n t true [2] true [(some 4, some 6, some 9, 14)], alle n t false [] true [(none, none, some 6, 14)],
    -- 83 A: BH spurte i e-post 6. Uten datoen avvises svaret.
    (iEpost n t).med [(6, 3)], iEpost n t,
    -- Avvises: Tallene motsier hverandre, BH har ikke spurt i brevet, og tallet er skrevet uten innsigelsen.
    alle n t true [2] true [(some 7, some 6, some 9, 14), (none, none, none, 5)], alle n t true [2] false [(some 1, none, none, 14)], alle n t false [1] true [(none, none, none, 14)],
    alle n t false [] true [(some 3, none, none, 14)],
    te n t none none godta, te n t none none (some .trekker), eo true [(1, 6)], eo false [(1, 6)], te n t (some .trekker), te n t paab,
    bh n t none none none [(kravetSelv .p33_4 1, true)]]
where
  iEpost (n t : Nat) : H := bh n t none none (some { svaretForSent := [.dokument 6], poster := [{ resten := .dager none 14 }, { resten := .dager none 5 }] })
  alle (n t : Nat) (i : Bool) (fs : List Nat) (hindret : Bool) (ps : List (Option Nat × Option Nat × Option Nat × Nat)) : H :=
    bh n t none none (some { forSent := i, svaretForSent := fs.map .brev, ikkeHindret := !hindret, poster := ps.map fun (a, b, c, d) => ⟨sagt a, sagt b, .dager c d, false, none⟩ })

/-- 59 B: den nye saken etter at TE har trukket påberopelsen. BH spurte to ganger i den gamle, og TE svarte på den ene. -/
def nySakSett : Sett where
  navn := "ny-sak"
  arv := (kjoer fasit [te 21 1 paab none none [.p33_4], bh 22 3 godkj none none [] true, spoer 23 4,
    (te 24 6 none none (krev [(1, 5)] [] [] [dok .p33_4 8]) [] [sted 23]).med [(8, 1)], te 25 9 (some .trekker)]).kjerne.arv
  start := [te 1 20 paab, bh 2 21 godkj]
  meny n t := [
    te n t none none (krev [(1, 14)] [] [] [gammelt]), te n t none none (krev [(1, 14)] [kravetSelv .p33_6_1 24] [] [dok .p33_4 8]) [] [sted 22], te n t none none (krev [(1, 7)]), te n t none none none [] [sted 22, sted 23],
    te n t none none (some (.viserTil [] [gammelt])), te n t none none (some (.viserTil [] [⟨.p33_4, .brev 99, 0⟩])),
    -- Avvises: e-posten er datert etter kravet i den gamle saken, og datoen er rettet i et nytt krav.
    retterDok n t 8 7, (te n t none none (krev [(1, 5)] [] [] [dok .p33_4 8])).med [(8, 3)], retterDok n t 8 3,
    spoer n t, te n t none none none [.p33_4], bh n t none none (frist none [22] none none 14), bh n t none none (frist none [22, 23] (some 3) (some 4) 7), bh n t none none (frist none [n - 1] none none 7),
    bh n t none none (frist (some none) [] none none 7), bh n t none none (frist none [] none (some 2) 14), te n t none none godta, te n t none none (some .trekker), te n t (some .trekker)]
where
  gammelt : Varsel := kravetSelv .p33_4 21

/-- Vederlaget og fristen i de samme brevene. -/
def begge : Sett where
  navn := "begge"
  start := [te 1 1 paab (krev [(1, 500)]) (krev [(1, 14)])]
  meny n t := [
    bh n t godkj (kroner [500]) (dager [14]), bh n t none (kroner [400]) (dager [10]), bh n t avslag (kroner [400]) (dager [14]),
    bh n t none (forSentEller 400) (frist (some none) [] none none 14), bh n t none none (frist none [] none (some 6) 14), bh n t godkj, te n t none godta godta, te n t none godta, te n t none none godta,
    te n t none (krev [(1, 400)]) godta, te n t none (some .trekker), te n t paab none (krev [(1, 10)]), te n t (some .godtarAvslaget), te n t none none none [.p33_4, .p34_1_2],
    -- 83 A: BH mener at det er en endring, og at varselet etter 32.2 mangler, eller at varselet etter 34.1.3 mangler for kravposten.
    bh n t (forSent322 .godkjent), bh n t none (some { poster := [{ resten := .beloep (some ([], 100)) 500 }] }),
    bh n t none (some { forSent := true, poster := [{ resten := .form (some []) none (some .justerteEnhetspriser) none }] }),
    -- Avvises: BH kan ikke frafalle et forhold som ikke er deres eget pålegg, og beløpet er høyere enn det neste. VS-U167: Innsigelsen etter 34.3.3 og merknaden etter 34.4 gjelder ikke en fast sum.
    bh n t (forSent322 .frafalt), bh n t none (some { poster := [{ resten := .beloep (some ([], 300)) 200 }] }),
    bh n t none (some { poster := [{ resten := .form none (some []) (some .justerteEnhetspriser) none }] }), bh n t none (some { poster := [{ kr 500 with merknad := some [] }] })]

/-- Tre kravposter. Kravpost 2 er særskilt og bygger på to varsler etter 34.1.3, og kravpost 3 er regningsarbeid. -/
def trePoster : Sett where
  navn := "tre-poster"
  arv := { datoer := [(1, 1), (2, 1), (3, 1)] }
  start := [te 1 1 paab none none [.p34_1_2], te 2 4 none (some (.krever [⟨1, .sum 300, [], false⟩, ⟨2, .sum 200, [drift 1, drift 2], true⟩, regningen] []))]
  meny n t := [bh n t godkj, svar n t false (some ([drift 2], 120)) 200, svar n t true (some ([drift 1, drift 2], 100)) 180, svar n t false none 200,
    -- 78 C: Innsigelsen etter 34.1.2 gjelder ikke kravpost 1, eller bare kravpost 1. Kravpost 2 er regningsarbeid (arbeidsvalg 2).
    svar n t true (some ([drift 2], 120)) 200 .gjelderIkke (.godkjenner 40) (.medOrd 1), svar n t true none 200 (.godkjenner 10) .gjelderIkke .gjelderIkke,
    bh n t none (some { forSent := true, poster := [kr 300, { forSent := .medOrd 2, resten := .form (some [drift 1]) none (some .regning) none }, regningsarbeid .gjelderIkke] }),
    -- Avvises: BH skriver et beløp for en kravpost de mener er regningsarbeid.
    bh n t none (some { forSent := true, poster := [kr 300, { forSent := .godkjenner 40, resten := .form none none (some .regning) none }, regningsarbeid .ingenting] }),
    -- Avvises: Tallet er høyere enn det neste, innsigelsen gjelder ingen kravposter, det er skrevet ord om et beløp, og BH sier at en innsigelse de ikke har, ikke gjelder.
    svar n t false (some ([drift 2], 201)) 200, svar n t true none 200 .gjelderIkke .gjelderIkke .gjelderIkke, svar n t true none 200 (.medOrd 1), svar n t false none 200 .gjelderIkke,
    te n t none godta, te n t none (some (.krever [⟨1, .sum 300, [], false⟩, regningen] [2])), te n t none (some (.krever [⟨1, .sum 300, [], false⟩, regningen] [])), te n t none (some (.krever [⟨1, .sum 300, [], false⟩, regningen] [2, 9])),
    te n t none (some .trekker), (te n t none (some (.viserTil [(2, drift 2, drift 3), (3, ⟨.p34_4, .brev 2, 0⟩, dok .p34_4 9)]))).med [(9, 2)], te n t (some .trekker), eo true [(1, 9)], retterDok n t 2 2]
where
  regningen : Kravpost := ⟨3, .form .regning, [⟨.p34_4, .brev 2, 0⟩], false⟩
  regningsarbeid (a : Sagt) : Utfylt := { forSent := a, resten := .form none none (some .regning) none }
  svar (n t : Nat) (i : Bool) (mot : Option (List Varsel × Nat)) (g : Nat) (a b c : Sagt := .ingenting) : H :=
    bh n t none (some { forSent := i, poster := [{ kr 300 with forSent := a }, { forSent := b, resten := .beloep mot g }, regningsarbeid c] })

/-- Justerte enhetspriser for utgifter som skal varsles særskilt: alle svarene med avslaget, innsigelsene etter 34.1.2, 34.1.3 og 34.3.3, og en annen oppgjørsform (72 B, V30, V31, V33, V38 og 77 D). -/
def justerte : Sett where
  navn := "justerte"
  start := [te 1 1 paab (krevForm .justerteEnhetspriser true), bh 2 2 godkj]
  meny n t := ([(some .justerteEnhetspriser, none), (some .enhetspriser, none), (some .regning, none), (none, none), (some .regning, some .enhetspriser), (some .regning, some .justerteEnhetspriser),
      -- Avvises: formen TE krever, som en annen form.
      (some .justerteEnhetspriser, some .enhetspriser)].flatMap fun (g, h) => [([], []), (j3, []), ([], j33), (j3, j33)].flatMap fun (m, m') => [bh n t none (formsvar g h m m')]) ++ [
    bh n t none (formsvar (some .enhetspriser) none j3 j33 true), bh n t none (formsvar (some .enhetspriser) none j3 j33 true (some 7)), bh n t none (formsvar (some .regning) (some .enhetspriser) [] j33 false none true), bh n t none (formsvar (some .enhetspriser) none [] j33 false none true),
    bh n t none (formsvar (some .regning) (some .justerteEnhetspriser) [] j33 false none true),
    te n t none godta, te n t none (krevForm .regning), te n t none (krevForm .justerteEnhetspriser true), te n t none (krevForm .enhetspriser), te n t none (some .trekker)]

def settene : List Sett := [enPost, toPoster, frister, nySakSett, begge, trePoster, justerte]

structure Forloep where
  hendelser : List H
  sak : Sak
  arv : Arv := {}

/-- Hendelsen ble tatt imot, og saken etterpå. -/
def proev (R : Regler) (s : Sak) (h : H) : Bool × Sak :=
  let s' := steg R s h
  ((match h with | .dokument _ => true | _ => !decide (s'.kjerne = s.kjerne && s'.brevene.length = s.brevene.length)), s')

def Forloep.neste (S : Sett) (i : Nat) (f : Forloep) (R : Regler := fasit) : List (H × Bool × Sak) :=
  (S.meny (3 + i) (30 + 2 * i)).map fun h => (h, proev R f.sak h)

/-- Alle forløp med `k` gyldige hendelser etter starten. -/
def alle (S : Sett) (k : Nat) (R : Regler := fasit) : List Forloep := match k with
  | 0 => [⟨S.start, kjoer R S.start S.arv, S.arv⟩]
  | k + 1 => (alle S k R).flatMap fun f => (f.neste S k R).filterMap fun (h, ok, s) => if ok then some ⟨f.hendelser ++ [h], s, S.arv⟩ else none

/-! ## Kontrollene -/

/-- Kravet, svaret og godtakelsen, lest bakfra i brevene. -/
def lesBakfra (s : Slag) : List Brev → Option Utfylling → Bool → Option Krav × Option Utfylling × Bool
  | [], _, _ => (none, none, false)
  | b :: bs, sv, g => match b.innhold with
    | .te o om _ _ =>
      match om.hent s with
      | some (.krever k _ _) => (some k, sv, g)
      | some .trekker => (none, none, false)
      | some .godtar => lesBakfra s bs sv (g || sv.isNone)
      | _ => if o = some .trekker || o = some .godtarAvslaget then (none, none, false) else lesBakfra s bs sv g
    | .bh _ om _ _ => lesBakfra s bs (if sv.isNone then om.hent s else sv) g

/-- Dagen det siste kravet ble sendt. -/
def kravdagen (s : Slag) (bs : List Brev) : Dato := bs.foldl (fun d b => match b.innhold with
  | .te _ om _ _ => if (kravetI (om.hent s)).isSome then b.dato else d
  | _ => d) 0

/-- TE har trukket påberopelsen eller godtatt et helt avslag, lest av brevene: det siste TE sa om forholdet, og det siste svaret før det
(HF-U35 punkt 10). -/
def ingentingStaar (bs : List Brev) : Bool :=
  let (_, foer) := bs.reverse.span fun b => match b.innhold with
    | .te (some (.viserTil _)) .. | .te (some (.korrigererDatoen _)) .. | .te none .. | .bh .. => true
    | _ => false
  let godkjent (b : Brev) : Option Bool := match b.innhold with | .bh (some t) .. => some (decide (t.foerst ≠ .avslaatt ∨ t.ellers ≠ .avslaatt)) | _ => none
  match foer with
  | [] => false
  | b :: foer => match b.innhold with
    | .te o .. => o = some .trekker || (o = some .godtarAvslaget && (foer.findSome? godkjent) != some true)
    | _ => false

/-- Forholdet er avklart, lest bakfra: det siste svaret er en godkjenning av den siste påberopelsen, eller et frafall. -/
def lesAvklart : List Brev → Bool → Bool
  | [], _ => false
  | b :: bs, nyVersjon => match b.innhold with
    | .te (some .trekker) .. => false
    | .te (some (.paaberoper _)) .. => lesAvklart bs true
    | .bh (some t) .. => if nyVersjon then decide (t.foerst = .frafalt) else decide (t.foerst ≠ .avslaatt)
    | _ => lesAvklart bs nyVersjon

/-- Datoen for brevet eller dokumentet, der det siste står først i listene. -/
def slaaOpp (brev dok : List (Nat × Dato)) : Sted → Option Dato
  | .brev n => brev.lookup n
  | .dokument n => dok.lookup n

/-- Brevene TE har sendt, med dagen, og datoene de har oppgitt for dokumentene, der det siste står først. -/
def lesStedene (arv : Arv) (bs : List Brev) : List (Nat × Dato) × List (Nat × Dato) := bs.foldl (fun (brev, dok) b => match b.innhold with
  | .te .. => ((b.nr, b.dato) :: brev, b.datoer ++ dok)
  | .bh .. => (brev, dok)) (arv.brevene, arv.datoer)

/-- Datoene, lest av brevene i rekkefølge: Alt TE viser til, har en dato som ikke er senere enn brevet. Datoen er heller aldri senere enn et krav, en påberopelse eller et svar på en
forespørsel som har bygd på det, og et nytt krav og en ny påberopelse retter den ikke. `bygd` er stedene og dagene så langt. -/
def lesDatoene (brev dok : List (Nat × Dato)) : List (Sted × Dato) → List Brev → Bool
  | _, [] => true
  | bygd, b :: bs => match b.innhold with
    | .te o om _ g =>
      let nyttKrav := (kravetI om.vederlag).isSome || (kravetI om.frist).isSome
      let paab := match o with | some (.paaberoper p) => some p.varsler | _ => none
      let iKrav := [om.vederlag, om.frist].flatMap fun | some (.krever k _ v) => k.flatMap (·.varsler) ++ v.viserTil | _ => []
      let spurt := g.filter fun | .dokument _ => true | _ => false
      let brev := (b.nr, b.dato) :: brev
      let nye := b.datoer ++ dok
      let bygd := bygd ++ ((iKrav ++ paab.getD []).map (·.sted) ++ spurt).map (·, b.dato)
      ((b.innhold.varsler.map (·.sted) ++ spurt).all fun v => (slaaOpp brev nye v).any fun d => decide (d ≤ b.dato)) &&
      (bygd.all fun x => (slaaOpp brev nye x.1).all fun d => decide (d ≤ x.2)) &&
      (b.datoer.all fun x => (dok.lookup x.1).all fun d => !nyttKrav && paab.isNone && decide (d ≠ x.2)) &&
      lesDatoene brev nye bygd bs
    -- BH oppgir datoen for hvert dokument de sier at de spurte i.
    | .bh _ om _ _ =>
      let dokumenter := ((om.frist.map (·.svaretForSent)).getD []).filterMap fun | .dokument n => some n | _ => none
      decide (b.datoer.length = dokumenter.length) && dokumenter.all (fun n => (b.datoer.lookup n).any fun d => decide (d ≤ b.dato)) && lesDatoene brev dok bygd bs

/-- Brevene der BH har bedt om dagene, også i de andre sakene. -/
def lesSpurt (arv : Arv) (bs : List Brev) : List Nat :=
  (arv.forespoersler.filterMap fun f => match f.sted with | .brev n => some n | _ => none) ++ bs.filterMap fun b => match b.innhold with | .bh _ _ _ true => some b.nr | _ => none

/-- BH kan gjøre hver innsigelse mot hver frist, med 0 når de ikke skriver noe, og for 33.6.2 når de har spurt i et brev eller et dokument (67 B, 76 D og 83 A). -/
def kanSies (R : Regler) (f : Forloep) : Bool :=
  let krav : Krav := f.sak.kjerne.spor.frist.krav.getD []
  erStengt R f.sak.kjerne || krav.isEmpty || ((lesSpurt f.arv f.sak.brevene).map (fun n => some (Sted.brev n)) ++ [none, some (Sted.dokument 9)]).all fun n => [true, false].all fun i =>
    let u : Utfylling := { forSent := i, svaretForSent := n.toList, poster := krav.map fun (p : Kravpost) => { resten := .dager (some 1) p.oppgjoer.tall } }
    let (ok, s) := proev R f.sak ((bh 997 980 none none (some u)).med (if n = some (Sted.dokument 9) then [(9, 1)] else []))
    ok && (!(i || n.isSome) || ((steg R s (te 998 981 none none godta)).kjerne.spor.frist.sammenfall R).any fun (e : List (Navn × Oppgjoer)) => e.all fun x => decide (x.2 = Oppgjoer.sum 0))

/-- **Et senere varsel og et kort brev endrer ikke utfallet eller retten til å godta svaret** (76 D punkt 2). -/
def varseletEndrerIkke (R : Regler) (f : Forloep) : Bool :=
  let s := f.sak
  let etter := (te 995 980 none none none [.p33_4, .p34_1_2]) :: (if s.kjerne.spor.frist.krav.isSome then [(te 996 981 none none (some (.viserTil [] [dok .p33_4 77]))).med [(77, 0)]] else [])
  erStengt R s.kjerne || !s.kjerne.begynt ||
    let s' := etter.foldl (steg R) s
    decide (s'.brevene.length = s.brevene.length + etter.length) && [Slag.vederlag, .frist].all fun sl => decide (s'.kjerne.utfall R sl = s.kjerne.utfall R sl) &&
      let g := te 997 982 none (if sl = .vederlag then godta else none) (if sl = .frist then godta else none)
      (proev R s g).1 == (proev R s' g).1 && decide ((steg R s g).kjerne.avklart R sl = (steg R s' g).kjerne.avklart R sl)

/-- Leddene som en liste, med det siste til slutt. -/
def lesLeddene : Tilfeller Oppgjoer → List (Option Innsigelse × Oppgjoer)
  | .alltid a => [(none, a)]
  | .hvis i a nei => (some i, a) :: lesLeddene nei

/-- Leddene lest av det BH fylte ut: ett for hver innsigelse som gjelder kravposten, i rekkefølge, med tallene de skrev og 0 når de ikke skrev noe. -/
def lesUtfylt (s : Slag) (u : Utfylling) (p : Kravpost) (x : Utfylt) (l : Ledd) : Bool :=
  let ledd := lesLeddene l.svar
  let tall := ledd.map fun a => a.2.tall
  let lesSagt : Sagt → List Nat | .gjelderIkke => [] | .godkjenner n => [n] | _ => [0]
  let foran := (if u.forSent then lesSagt x.forSent else []) ++ (if u.svaretForSent.isEmpty then [] else lesSagt x.svaretForSent) ++ if u.ikkeHindret then [0] else []
  let gjelder (i : Innsigelse → Bool) := ledd.any fun a => a.1.any i
  (gjelder fun | .forSent .p33_4 _ | .forSent .p34_1_2 _ => true | _ => false) == (u.forSent && x.forSent ≠ .gjelderIkke) &&
  (gjelder fun | .svaretForSent _ => true | _ => false) == (!u.svaretForSent.isEmpty && x.svaretForSent ≠ .gjelderIkke) &&
  -- Leddet for innsigelsen sier hvilke varsler den gjelder, og finnes bare når BH har den.
  let motVarslene (q : Punkt) (m : Option (List Varsel)) := (ledd.filterMap fun a => match a.1 with | some (.forSent q' vs) => if q' = q then some vs else none | _ => none) == m.toList
  match x.resten with
  | .dager b e => s = .frist && tall = foran ++ b.toList ++ [e]
  | .beloep b e => s = .vederlag && tall = foran ++ (b.map (·.2)).toList ++ [e] && motVarslene .p34_1_3 (b.map (·.1)) && motVarslene .p34_3_3 none
  | .form m m' g h =>
    let avslaar := g ≠ some .justerteEnhetspriser && (h.isNone || h ≠ some .justerteEnhetspriser)
    let er (f : Form) : Oppgjoer → Bool | .form f' | .begrenset f' _ | .staarIgjen _ (.form f') | .staarIgjen _ (.begrenset f' _) => f = f' | _ => false
    let utgiftene : Oppgjoer → Bool | .begrenset _ qs | .staarIgjen _ (.begrenset _ qs) => qs.contains .p34_1_3 | .tapt | .formenAvslaatt | .staarIgjen _ .formenAvslaatt => true | _ => false
    let foerst := l.svar.foerst
    let harSagt := u.forSent && x.forSent ≠ .gjelderIkke
    tall = foran ++ List.replicate (tall.length - foran.length) 0 && foerst ≠ .ikkeSagt && (!(harSagt && x.forSent = .ingenting) || foerst = .tapt) &&
    ledd.all (fun a => !a.2.erSum) &&
    (!(avslaar && p.oppgjoer = .form .justerteEnhetspriser) || !er .justerteEnhetspriser foerst) && (m.isNone || utgiftene foerst) && motVarslene .p34_1_3 m && motVarslene .p34_3_3 m' &&
    (!x.berOmTilbud || match p.oppgjoer with | .form f => !er f foerst | _ => false) &&
    -- OV-U115 punkt 23 og VS-U158: Leddet for innsigelsen etter 34.3.3 sier hvordan enhetsprisene justeres. Det gjelder også når de ber om tilbud (81 A).
    (m'.isNone || !(p.oppgjoer = .form .justerteEnhetspriser || g = some .justerteEnhetspriser) || ledd.any fun a => a.2 = .begrenset .justerteEnhetspriser [.p34_3_3] && a.1.any fun | .forSent .p34_3_3 _ => true | _ => false)

/-- **Innsigelsen BH sier ikke gjelder en kravpost eller en frist, endrer ikke den** (78 C): TE får det samme for den om BH ikke hadde hatt innsigelsen, når de godtar svaret. -/
def gjelderIkkeEndrerIkke (R : Regler) (s : Sak) : Bool := [Slag.vederlag, .frist].all fun sl =>
  match (s.kjerne.spor.hent sl).krav, s.brevene.getLast? with
  | some k, some b => match b.innhold with
    | .bh t om vs g => match om.hent sl with
      | some u =>
        let foer := { s with kjerne := { s.kjerne with ordre := none } }
        let faar (u : Utfylling) : List (Navn × Oppgjoer) :=
          let s' := steg R foer (.brev { b with nr := 990, dato := 980, datoer := if (sl = .frist && !u.svaretForSent.isEmpty) || sl = .vederlag then b.datoer else [], innhold := .bh t (.lag fun x => if x = sl then some u else none) vs g })
          (((s'.kjerne.spor.hent sl).krav.getD []).zip ((s'.kjerne.spor.hent sl).svar.getD [])).map fun (p, l) => (p.navn, l.svar.foerst)
        let uten := faar { u with forSent := false, poster := u.poster.map ({ · with forSent := .ingenting }) }
        let utenSvaret := faar { u with svaretForSent := [], poster := u.poster.map ({ · with svaretForSent := .ingenting }) }
        (k.zip u.poster).all fun (p, x) => (x.forSent ≠ .gjelderIkke || (faar u).lookup p.navn == uten.lookup p.navn) && (x.svaretForSent ≠ .gjelderIkke || (faar u).lookup p.navn == utenSvaret.lookup p.navn)
      | none => true
    | _ => true
  | _, _ => true

/-- **BH kan legge til hver innsigelse i svaret de sist sendte, uten å ta bort et annet valg** (81 A, 82 B og 83 A). De kan skrive et tall mer, og om enhetsprisene justeres.
Innsigelsen etter 34.3.3 gjelder bare krevde enhetspriser, og merknaden etter 34.4 bare krevd regningsarbeid (VS-U167). -/
def innsigelseneKanLeggesTil (R : Regler) (f : Forloep) : Bool :=
  let K := f.sak.kjerne
  erStengt R K || match f.sak.brevene.getLast? with
  | some ⟨_, _, .bh t om _ _, datoer⟩ =>
    -- Datoene er de BH oppga, og 1 for et nytt dokument.
    let dato (fr : Option Utfylling) := ((fr.map (·.svaretForSent)).getD []).filterMap fun | .dokument n => some (n, (datoer.lookup n).getD 1) | _ => none
    let ok (t : Option (Tilfeller Standpunkt)) (v fr : Option Utfylling) : Bool := (proev R f.sak ((bh 993 980 t v fr).med (dato fr))).1
    (match t with
      | some (.alltid a) => ok (some (.hvis (.forSent .p32_2) .avslaatt (.alltid a))) none none
      | _ => true) &&
    [Slag.vederlag, .frist].all fun s => match om.hent s, (K.spor.hent s).krav with
      | some u, some k =>
        let ok (u : Utfylling) : Bool := if s = .vederlag then ok none (some u) none else ok none none (some u)
        let tall (x : Utfylt) (p : Kravpost) : List Nat := unike (0 :: (lesLeddene (x.ledd R s p.oppgjoer u)).map (·.2.tall))
        -- Én kravpost får en av kandidatene, og de andre er uendret.
        let post (i : Nat) (l : List Utfylt) : Bool := l.any fun x => ok { u with poster := u.poster.take i ++ x :: u.poster.drop (i + 1) }
        ok { u with forSent := true } &&
        (s = .vederlag || ((lesSpurt f.arv f.sak.brevene).map Sted.brev ++ [Sted.dokument 9]).all fun n => u.svaretForSent.contains n || ok { u with svaretForSent := u.svaretForSent ++ [n] } ||
          let u' := { u with svaretForSent := u.svaretForSent ++ [n] }
          ok { u' with poster := (k.zip u.poster).map fun (p, x) => (((tall x p).map fun n => { x with svaretForSent := .godkjenner n }).find? (·.kanSendes R s u' p)).getD x }) &&
        ((List.range k.length).zip (k.zip u.poster)).all fun (i, p, x) =>
          -- Innsigelsen gjelder varslene kravposten viser til, eller at varselet mangler.
          let hver (q : Punkt) (f : List Varsel → List Utfylt) : Bool := [p.varsler.filter (·.punkt = q), []].all fun vs => post i (f vs)
          (match x.resten with
            | .dager none e => post i ((tall x p).map fun n => { x with resten := .dager (some n) e })
            | .beloep none e => hver .p34_1_3 fun vs => (tall x p).map fun n => { x with resten := .beloep (some (vs, n)) e }
            | .form m m' g h =>
              hver .p34_1_3 (fun vs => [{ x with resten := .form (some vs) m' g h }]) &&
              (!([Form.enhetspriser, .justerteEnhetspriser].any fun f => p.oppgjoer = .form f) || hver .p34_3_3 fun vs => [h, some .enhetspriser].map fun h => { x with resten := .form m (some vs) g h })
            | _ => true) &&
          (p.oppgjoer ≠ .form .regning || hver .p34_4 fun vs => [{ x with merknad := some vs }])
      | _, _ => true
  | _ => true

/-- Feilene i forløpet. -/
def feil (f : Forloep) (R : Regler := fasit) : List String :=
  let K := f.sak.kjerne
  let sjekk (navn : String) (ok : Bool) := if ok then [] else [navn]
  [Slag.vederlag, .frist].flatMap (fun s =>
    let u := K.utfall R s
    let (k, sv, g) := lesBakfra s f.sak.brevene.reverse none false
    let poster := (k.map (·.map fun p => (p.navn, p.oppgjoer)))
    sjekk "H2: utfallet er det siste kravet, svaret og godtakelsen" (decide (u.krav = poster ∧ u.svar.isSome = sv.isSome ∧ u.godtatt = g)) ++
    sjekk "76 D, 77 D og 78 C: leddene er ikke det BH fylte ut" (match sv, k with
      | some v, some k => (List.zip (List.zip k v.poster) (u.svar.getD [])).all (fun ((p, x), l) => lesUtfylt s v p x l) && decide (v.poster.length = k.length)
      | _, _ => true) ++
    sjekk "P15: et tall er bedre for TE enn det neste, eller enn kravet" ((List.zip (k.getD []) (u.svar.getD [])).all fun (p, l) =>
      let t := (lesLeddene l.svar).map fun a => a.2.tall
      !p.oppgjoer.erSum || (List.zip t (t.drop 1 ++ [p.oppgjoer.tall])).all fun (a, b) => decide (a ≤ b)) ++
    sjekk "H6: sammenfall uten svar, eller avklart uten sammenfall" ((u.sammenfall.isNone || sv.isSome) && (u.avklart.isNone || u.avklart == u.sammenfall)) ++
    sjekk "H8: sammenfall om mer enn kravet" ((u.sammenfall.getD []).all fun x => (poster.getD []).any fun y => decide (x.1 = y.1) && ikkeMer x.2 y.2) ++
    sjekk "OV-U115 punkt 5a: sammenfall om en kravpost BH ber om tilbud for" ((List.zip (k.getD []) (u.svar.getD [])).all fun (x, l) =>
      !l.berOmTilbud || (u.sammenfall.getD []).all fun y => decide (y.1 ≠ x.navn)) ++
    sjekk "P12: utfallet er godtatt uten et brev om det" (!u.godtatt || f.sak.brevene.any fun b => match b.innhold with | .te _ om _ _ => decide (om.hent s = godta) | _ => false) ++
    sjekk "krav uten et forhold som står" (K.forhold.staar || k.isNone)) ++
  sjekk "f: brevene som er tatt imot, gir ikke den samme saken" (K.ordre.isSome || decide ((kjoer R (f.sak.brevene.map .brev) f.arv).kjerne = K)) ++
  sjekk "B: saken er avsluttet når påberopelsen er trukket eller avslaget er godtatt" (K.ordre.isSome || avsluttet R K == ingentingStaar f.sak.brevene) ++
  sjekk "P12: forholdet er avklart av det siste svaret" (K.ordre.isSome || K.forhold.avklart R == lesAvklart f.sak.brevene.reverse false) ++
  sjekk "MM-U59 punkt 10: korrigeringen sier også noe annet" (f.sak.brevene.all fun b => match b.innhold with
    | .te (some (.korrigererDatoen _)) ⟨v, fr⟩ vs g => v.isNone && fr.isNone && vs.isEmpty && g.isEmpty
    | _ => true) ++
  sjekk "P10, P11 og P17: et varsel mangler datoen, er senere enn et krav som bygde på det, eller er rettet i et nytt krav"
    (lesDatoene f.arv.brevene f.arv.datoer f.arv.bygdPaa f.sak.brevene) ++
  sjekk "67 B, 76 D og 83 A: BH kan ikke gjøre innsigelsen, eller TE får mer enn 0 når de ikke skriver noe" (kanSies R f) ++
  sjekk "76 D punkt 2: et senere varsel endrer utfallet eller retten til å godta svaret" (varseletEndrerIkke R f) ++
  sjekk "78 C: en innsigelse som ikke gjelder kravposten, endrer det TE får for den" (gjelderIkkeEndrerIkke R f.sak) ++
  sjekk "81 A, 82 B og 83 A: BH må ta bort et valg for å gjøre en innsigelse" (innsigelseneKanLeggesTil R f) ++
  sjekk "76 D punkt 4: BH kan ikke be om dagene i en åpen sak, eller et krav etter forespørselen vises ikke" ((erStengt R K || !K.begynt || (proev R f.sak (spoer 997 980)).1) &&
    K.forespoersler.length ≥ (lesSpurt f.arv f.sak.brevene).length && f.arv.forespoersler.all fun a => K.forespoersler.any fun x => x.sted = a.sted && f.sak.brevene.all fun b => match b.innhold with
      | .te _ om _ _ => (kravetI om.frist).isNone || x.etter.any (·.nr = b.nr)
      | .bh .. => true) ++
  sjekk "B: et brev i en avsluttet sak" ((List.range f.sak.brevene.length).all fun i =>
    !ingentingStaar (f.sak.brevene.take i) || (f.sak.brevene.drop i).all (·.retterBareDatoer)) ++
  sjekk "H7: blindvei" (erStengt R K ||
    let s1 := steg R f.sak (te 998 990 (some (.paaberoper ⟨(K.forhold.paaberopt.map (·.grunn)).getD .sviktEllerAnnet, (K.forhold.paaberopt.map (·.dato)).getD 1, []⟩))
      (krev [(7, 70)] [] (((K.spor.vederlag.krav.getD []).map (·.navn)).filter (· ≠ 7))))
    summen R (steg R s1 (bh 999 991 godkj (kroner [70]))).kjerne == 70)

end HeleBrev.Korte
