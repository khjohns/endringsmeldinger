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
  start := [te 1 1 paab (krev [(1, 500)])]
  meny n t := [
    bh n t godkj, bh n t avslag, bh n t none (tall [500]), bh n t none (tall [400]), bh n t none (forSentEller 400), bh n t godkj (tall [450]), bh n t none (tall [600]),
    te n t none godta, te n t none (krev [(1, 500)]), te n t none (krev [(1, 400)]), te n t none (some .trekker),
    te n t none (some (.viserTil [(1, kravetSelv .p34_1_2 1 1, ⟨.p34_1_2, .dokument 5, 1, 0⟩)])), te n t none (some (.viserTil [(1, kravetSelv .p34_1_2 1 1, ⟨.p34_1_2, .dokument 5, 2, 0⟩)])), te n t paab, te n t (some .trekker), te n t (some .godtarAvslaget),
    te n t none none none [.p34_1_2], somDokument (bh n t none (tall [500])), eo true [(1, 8)], eo false []]

/-- To kravposter, der den ene ikke har et beløp, og et pålegg som kan frafalles. -/
def toPoster : Sett where
  navn := "to-poster"
  start := [te 1 1 paal (some (.krever [⟨1, .sum 300, [], false⟩, ⟨2, .form .regning, [], false⟩] []))]
  meny n t :=
    let regning : Tilfeller Oppgjoer := .alltid (.form .regning)
    [bh n t godkj, bh n t frafall, bh n t (some (.hvis (.forSent .p32_2) .avslaatt (.alltid .godkjent))),
    bh n t none (some [.alltid (.sum 300), regning]), bh n t none (some [.alltid (.sum 200), regning]),
    bh n t none (some [.alltid (.sum 300), .alltid (.form .enhetspriser)]),
    bh n t none (some [.hvis (.forSent .p34_1_2) (.sum 0) (.alltid (.sum 300)), regning]), bh n t none (tall [300]),
    te n t none godta, te n t none (some (.krever [⟨2, .form .regning, [], false⟩] [1])), te n t none (some (.krever [⟨2, .form .regning, [], false⟩] [])),
    te n t none (some (.krever [⟨1, .sum 300, [], false⟩, ⟨2, .sum 80, [], false⟩] [])), te n t paal, te n t (some .trekker), te n t (some .godtarAvslaget),
    te n t (some (.viserTil [(kravetSelv .p32_2 1 1, ⟨.p32_2, .dokument 4, 1, 0⟩)])),
    -- OV-U115 punkt 5a og T8: BH ber om tilbud for regningsarbeidet, eller har merknaden om varselet etter 34.4.
    bh n t none (some [.alltid (.sum 300), { svar := .alltid (.sum 0), berOmTilbud := true }]),
    bh n t none (some [.alltid (.sum 300), { svar := regning, merknad := some [] }]),
    te n t (some (.korrigererDatoen 2)),
    -- Avvises: tilbud og godtakelse av formen i det samme svaret, og korrigeringen sammen med et nytt krav.
    bh n t none (some [.alltid (.sum 300), { svar := regning, berOmTilbud := true }]),
    te n t (some (.korrigererDatoen 2)) (some (.krever [⟨2, .form .regning, [], false⟩] [1]))]

/-- To frister: 33.4, 33.6.1, 33.6.2 og hindringen. Den ene bygger på varselet i det første brevet, og den andre på en e-post. Den første kan
også bygge på begge. -/
def frister : Sett where
  navn := "frister"
  start := [te 1 1 paab none none [.p33_4], bh 2 2 godkj]
  meny n t := [
    spoer n t, spoer n t ePost, te n t none none none [] [v334], te n t none none (some (.krever [⟨1, .sum 14, [v334], false⟩, ⟨2, .sum 5, [ePost], false⟩] [])),
    te n t none none (krev [(1, 20)] [v334] [2]), te n t none none som20,
    bh n t none none (tall [14, 5]), bh n t none none (tall [10, 5]), bh n t none none (tall [20]),
    bh n t none none (some [.hvis (.forSent .p33_4) (.sum 0) (.hvis (.forSent .p33_6_1) (.sum 6) (.alltid (.sum 14))),
      .hvis (.forSent .p33_4) (.sum 0) (.alltid (.sum 5))]),
    bh n t none none (some [.hvis .ikkeHindret (.sum 0) (.alltid (.sum 14)), .hvis .ikkeHindret (.sum 0) (.alltid (.sum 5))]),
    bh n t none none (some [.hvis (.forSent .p33_6_2 [v334]) (.sum 0) (.alltid (.sum 20))]),
    -- V23: Bygger dagene på begge, står dagene for e-posten. Hindringene kan overlappe.
    bh n t none none (some [.hvis (.forSent .p33_6_2 [v334]) (.deler [(v334, 0), (ePost, 8)]) (.alltid (.sum 20))]),
    bh n t none none (some [.hvis (.forSent .p33_6_2 [v334]) (.deler [(v334, 0), (ePost, 8)]) (.alltid (.deler [(v334, 14), (ePost, 6)]))]),
    -- Avvises: Innsigelsen om det ene varselet tar dagene for e-posten.
    bh n t none none (some [.hvis (.forSent .p33_6_2 [v334]) (.deler [(v334, 0), (ePost, 2)]) (.alltid (.deler [(v334, 14), (ePost, 6)]))]),
    -- Avvises: BH fordeler ikke det siste tallet (68 A).
    bh n t none none (some [.hvis (.forSent .p33_6_2 [v334]) (.deler [(v334, 0), (ePost, 6)]) (.hvis (.forSent .p33_6_1) (.deler [(v334, 9), (ePost, 6)])
      (.alltid (.sum 20)))]),
    -- 58: svaret på forespørselen om det første varselet kom for sent. Dagene som bygger på e-posten, står.
    bh n t none none (some [.hvis (.forSent .p33_6_2 [v334]) (.sum 0) (.alltid (.sum 14)), .alltid (.sum 5)]),
    te n t none none godta, te n t none none (some .trekker), te n t none none none [.p33_4],
    te n t none none (krev [(1, 14)] [⟨.p33_4, .brev n, t, 0⟩, ⟨.p33_6_1, .brev n, t, 0⟩] [2]), eo true [(1, 6)], eo false [(1, 6)],
    -- S57 A: TE krevde dagene for den første delen på e-post den første dagen, og retter datoen.
    te n t none none (some (.krever [⟨1, .sum 14, [v334, epost 1], false⟩, ⟨2, .sum 5, [ePost], false⟩] [])),
    te n t none none (some (.viserTil [(1, epost 1, epost 31)])),
    te n t none none (some (.viserTil [(1, v334, ePost)])),
    te n t (some .trekker), te n t paab]
where
  epost (d : Dato) : Varsel := ⟨.p33_6_1, .dokument 6, d, 0⟩
  ePost : Varsel := ⟨.p33_4, .dokument 8, 1, 2⟩
  som20 : Option Handling := some (.krever [⟨1, .sum 20, [v334, ePost], false⟩] [2])

/-- TE krevde 5 dager på en e-post før BH spurte om `v334`. Så svarer de på forespørselen. -/
def krevdFoerSett : Sett where
  navn := "krevd-foer"
  start := [te 1 1 paab none (kravet 5 [ePost]) [.p33_4], bh 2 2 godkj none none [] v334]
  meny n t := [
    te n t none none (kravet 14 [v334]), te n t none none (kravet 20 [v334, ePost]), te n t none none (kravet 20 [v334, ePost, foerste]),
    -- Senere krav, som viser til svaret. Den første viser til dagene krevd i det første brevet, og de to andre til en e-post TE ikke har nevnt før (V29).
    te n t none none (kravet 20 [v334, ePost, foerste, svaret]), te n t none none (kravet 20 [v334, ePost, epost 1, svaret]),
    te n t none none (kravet 14 [nytt, epost 1, svaret]),
    -- Korte brev: til et nytt varsel, til det andre og tilbake igjen (V24), og en rettet dato.
    te n t none none (some (.viserTil [(1, v334, nytt)])), te n t none none (some (.viserTil [(1, v334, ePost)])), te n t none none (some (.viserTil [(1, ePost, v334)])),
    te n t none none (some (.viserTil [(1, epost 1, epost 29)])), te n t none none (some (.viserTil [(1, svaret, epost 1)])),
    svar n t 6 20, svar n t 14 20, svar n t 6 14, svar n t 0 5,
    bh n t none none (some [.hvis (.forSent .p33_6_2 [v334]) (.deler [(v334, 0), (ePost, 6)]) (.alltid (.deler [(v334, 14), (ePost, 6)]))]),
    te n t none none (some .trekker)]
where
  ePost : Varsel := ⟨.p33_4, .dokument 8, 1, 2⟩
  nytt : Varsel := ⟨.p33_4, .dokument 9, 1, 3⟩
  epost (d : Dato) : Varsel := ⟨.p33_6_1, .dokument 6, d, 0⟩
  foerste : Varsel := ⟨.p33_6_1, .brev 1, 1, 0⟩
  /-- svaret på forespørselen, når det er den første hendelsen etter starten -/
  svaret : Varsel := ⟨.p33_6_1, .brev 3, 30, 0⟩
  kravet (d : Nat) (vs : List Varsel): Option Handling :=
    some (.krever [⟨1, .sum d, vs, false⟩] [])
  svar (n t a b : Nat) : H := bh n t none none (some [.hvis (.forSent .p33_6_1) (.sum a) (.alltid (.sum b))])

/-- 59 B: den nye saken etter at TE har trukket påberopelsen. BH spurte om `v334` i den gamle, og TE svarte ikke. De spurte også om en e-post, og TE
svarte med 5 dager for frist 1. -/
def nySakSett : Sett where
  navn := "ny-sak"
  arv := (kjoer fasit [te 21 1 paab none none [.p33_4], bh 22 3 godkj none none [] (some gammelt), bh 23 4 none none none [] ePost,
    te 24 6 none none (some (.krever [⟨1, .sum 5, [ePost], false⟩] [])), te 25 9 (some .trekker)]).kjerne.arv
  start := [te 1 20 paab, bh 2 21 godkj]
  meny n t := [
    te n t none none (krev [(1, 14)] [fra gammelt]), te n t none none (krev [(1, 5)] [ePost, svaret]), te n t none none (krev [(1, 9)] [ePost, svaret]),
    te n t none none (krev [(1, 5)] [ePost]), te n t none none (krev [(1, 7)]), te n t none none none [] [fra gammelt],
    te n t none none (some (.krever [⟨1, .sum 20, [fra gammelt, ePost, svaret], false⟩] [])),
    te n t none none (some (.krever [⟨1, .sum 20, [fra gammelt, ePost, svaret], false⟩] [])),
    te n t none none (some (.viserTil [(1, fra gammelt, ⟨.p33_4, .dokument 9, 1, 3⟩)])), te n t none none (some (.viserTil [(1, ePost, fra gammelt)])),
    -- Avvises: e-posten er datert etter kravet i den gamle saken, og svarbrevet har en annen dato enn da det ble sendt.
    te n t none none (krev [(1, 5)] [{ ePost with dato := 7 }]), te n t none none (krev [(1, 5)] [ePost, { svaret with dato := 5 }]),
    te n t none none (some (.viserTil [(1, svaret, { svaret with dato := 5 })])), te n t none none (some (.viserTil [(1, ePost, { ePost with dato := 7 })])),
    te n t none none (some (.viserTil [(1, ePost, { ePost with dato := 3 })])),
    spoer n t (fra gammelt), spoer n t ePost, te n t none none none [.p33_4], spoer n t ⟨.p33_4, .brev (n - 1), t - 2, 0⟩,
    svar n t (.forSent .p33_6_2 [fra gammelt]) 0 14, svar n t (.forSent .p33_6_2 [fra gammelt]) 0 7, svar n t (.forSent .p33_6_2 [ePost]) 0 5,
    svar n t (.forSent .p33_6_1) 2 5, svar n t (.forSent .p33_6_1) 5 9, svar n t (.forSent .p33_6_1) 2 14,
    bh n t none none (some [.hvis (.forSent .p33_6_2 [fra gammelt]) (.deler [(fra gammelt, 0), (ePost, 6)]) (.alltid (.deler [(fra gammelt, 14), (ePost, 6)]))]),
    te n t none none godta, te n t none none (some .trekker), te n t (some .trekker)]
where
  gammelt : Varsel := ⟨.p33_4, .brev 21, 1, 0⟩
  fra (v : Varsel) : Varsel := v.fraNySak
  ePost : Varsel := ⟨.p33_4, .dokument 8, 1, 2⟩
  svaret : Varsel := ⟨.p33_6_1, .annenSak 24, 6, 0⟩
  svar (n t : Nat) (i : Innsigelse) (a b : Nat) : H := bh n t none none (some [.hvis i (.sum a) (.alltid (.sum b))])

/-- Vederlaget og fristen i de samme brevene. -/
def begge : Sett where
  navn := "begge"
  start := [te 1 1 paab (krev [(1, 500)]) (krev [(1, 14)])]
  meny n t := [
    bh n t godkj (tall [500]) (tall [14]), bh n t none (tall [400]) (tall [10]), bh n t avslag (tall [400]) (tall [14]),
    bh n t none (forSentEller 400), bh n t none none baredagene, bh n t godkj, te n t none godta godta, te n t none godta, te n t none none godta,
    te n t none (krev [(1, 400)]) godta, te n t none (some .trekker), te n t paab none (krev [(1, 10)]), te n t (some .godtarAvslaget)]

/-- Tre kravposter og én frist med flere varsler. Kravpost 2 er særskilt og bygger på to varsler etter 34.1.3, og kravpost 3 er regningsarbeid. -/
def trePoster : Sett where
  navn := "tre-poster"
  start := [te 1 1 paab none none [.p34_1_2, .p33_4], te 2 4 none (some (.krever [⟨1, .sum 300, [eldre], false⟩,
    ⟨2, .sum 200, [eldre, drift 1, drift 2], true⟩, regningen] [])) (some (.krever [fristen 14] []))]
  meny n t :=
    let regning : Tilfeller Oppgjoer := .alltid (.form .regning)
    let to (a : Nat) : Tilfeller Oppgjoer := .hvis (.forSent .p34_1_3 [drift 2]) (.sum a) (.alltid (.sum 200))
    [bh n t godkj, bh n t avslag (some [.alltid (.sum 300), to 120, regning]), bh n t none (some [.alltid (.sum 300), .alltid (.sum 200), regning]) (tall [14]),
    bh n t none (some [.hvis (.forSent .p34_1_2) (.sum 0) (.alltid (.sum 250)), to 120, regning]),
    bh n t none (some [.alltid (.sum 300), .alltid (.sum 200)]),
    bh n t godkj none (some [.hvis (.forSent .p33_4) (.sum 0) (.hvis (.forSent .p33_6_1) (.sum 6) (.alltid (.sum 14)))]),
    bh n t none none none [(eldre, true)],
    te n t none godta, te n t none none godta, te n t none (some (.krever [⟨1, .sum 300, [eldre], false⟩, regningen] [2])),
    te n t none (some (.krever [⟨1, .sum 300, [eldre], false⟩, regningen] [])),
    te n t none (some (.krever [⟨1, .sum 300, [eldre], false⟩, ⟨2, .sum 80, [eldre], true⟩, regningen] [])),
    te n t none (some .trekker) (some (.krever [fristen 10] [])),
    te n t none (some (.viserTil [(2, drift 2, drift 3), (3, ⟨.p34_4, .brev 2, 4, 0⟩, ⟨.p34_4, .dokument 9, 2, 0⟩)])), te n t (some .trekker), te n t paab, eo false [(1, 9)], eo true [(1, 9)],
    te n t none (some (.viserTil [(2, drift 2, { drift 2 with dato := 2 })]))]
where
  eldre : Varsel := ⟨.p34_1_2, .brev 1, 1, 0⟩
  regningen : Kravpost := ⟨3, .form .regning, [eldre, ⟨.p34_4, .brev 2, 4, 0⟩], false⟩
  fristen (d : Nat) : Kravpost := ⟨1, .sum d, [⟨.p33_4, .brev 1, 1, 0⟩], false⟩

def settene : List Sett := [enPost, toPoster, frister, krevdFoerSett, nySakSett, begge, trePoster]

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
def lesBakfra (s : Slag) : List Brev → Option Svar → Bool → Option (List (Navn × Oppgjoer)) × Option Svar × Bool
  | [], _, _ => (none, none, false)
  | b :: bs, sv, g => match b.innhold with
    | .te o om _ _ =>
      match om.hent s with
      | some (.krever k _) => (some (k.map fun p => (p.navn, p.oppgjoer)), sv, g)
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

/-- Varslene BH har spurt om og kan ha spurt om, lest av brevene: aldri det samme to ganger, og aldri et TE har krevd dager på. -/
def lesForespoerslene : List Brev → (brukt : List Varsel := []) → Bool
  | [], _ => true
  | b :: bs, brukt => match b.innhold with
    | .bh _ _ _ (some v) => !brukt.any v.samme && lesForespoerslene bs (v :: brukt)
    | .te _ om _ _ => lesForespoerslene bs (brukt ++ match om.frist with
      | some (.krever k _) => k.flatMap (·.varsler)
      | some (.viserTil vs) => vs.map (·.2.2)
      | _ => [])
    | _ => lesForespoerslene bs brukt

/-- Datoene, lest av brevene i rekkefølge: Et dokument er ikke datert etter et krav eller en påberopelse som har bygd på det før, og et brev fra den
avsluttede saken har dagen det ble sendt. `bygd` er stedene og dagene så langt. -/
def lesDatoene (andreBrev : List (Nat × Dato)) : List (Sted × Dato) → List Brev → Bool
  | _, [] => true
  | bygd, b :: bs => match b.innhold with
    | .te o om _ _ =>
      let krevd := (kravetI om.vederlag).getD [] ++ (kravetI om.frist).getD []
      let paab := match o with | some (.paaberoper p) => p.varsler | _ => []
      let rettet := [om.vederlag, om.frist].any fun a => match a with | some (.viserTil vs) => vs.any fun x => x.2.1.sted = x.2.2.sted && x.2.1.dato ≠ x.2.2.dato && !x.2.2.sted.erDokument | _ => false
      !rettet && (b.innhold.varsler.all fun v => match v.sted with
        | .dokument _ => bygd.all fun x => x.1 ≠ v.sted || decide (v.dato ≤ x.2)
        | .annenSak n => andreBrev.all fun x => x.1 ≠ n || x.2 = v.dato
        | .brev _ => true) &&
      lesDatoene andreBrev (bygd ++ (krevd.flatMap (·.varsler) ++ paab).map fun v => (v.sted, b.dato)) bs
    | .bh .. => lesDatoene andreBrev bygd bs

/-- Gjør det siste brevet innsigelsen etter 33.6.2 mot en frist som også bygger på et annet varsel enn dem BH spurte om, sier det hvor mange
dager som står for hvert varsel i alle tallene (68 A), ingen for dem de spurte om når innsigelsen fører fram, og like mange for de andre. -/
def lesInnsigelsen (krav : Krav) (bs : List Brev) : Bool := match bs.getLast? with
  | some ⟨_, _, .bh _ ⟨_, some sv⟩ _ _, _⟩ => (List.zip krav sv).all fun (p, l) => match l.svar with
    | .hvis (.forSent .p33_6_2 om) a nei =>
      let (spurt, andre) := (p.varsler.filter (·.punkt = .p33_4)).partition fun v => om.any v.samme
      !om.isEmpty && (spurt.isEmpty || match a with
        | .deler d => (d.all fun x => decide (x.2 = 0) || andre.contains x.1) && match nei.foerst with
          | .deler e => andre.all fun v => decide (delen e v ≤ delen d v)
          | _ => true
        | a => andre.isEmpty && a.samlet = .sum 0) && (spurt.isEmpty || andre.isEmpty || nei.alle fun
        | .deler d => d.all (fun x => decide (x.2 = 0)) || (spurt ++ andre).all fun v => d.any fun x => x.1 = v
        | a => a.samlet = .sum 0)
    | _ => true
  | _ => true

/-- BH kan gjøre innsigelsen etter 33.6.2 mot hver frist som bygger på et varsel de har spurt om, også i en annen sak. -/
def kanSies (R : Regler) (f : Forloep) : Bool :=
  let krav := f.sak.kjerne.spor.frist.krav.getD []
  let spurt := f.arv.forespoersler.map (·.varsel) ++ f.sak.brevene.filterMap fun b => match b.innhold with | .bh _ _ _ v => v | _ => none
  erStengt R f.sak.kjerne || spurt.all fun v => krav.all fun p => !p.varsler.any v.samme ||
    let andre := p.varsler.filter fun w => decide (w.punkt = .p33_4) && !v.samme w
    let sv : Svar := krav.map fun q => if q.navn = p.navn
      then .hvis (.forSent .p33_6_2 [v]) (if andre.isEmpty then .sum 0 else .deler (andre.map (·, 0))) (.alltid (.sum 0)) else .alltid q.oppgjoer
    (proev R f.sak (bh 997 980 none none (some sv))).1

/-- Feilene i forløpet. -/
def feil (f : Forloep) (R : Regler := fasit) : List String :=
  let K := f.sak.kjerne
  let sjekk (navn : String) (ok : Bool) := if ok then [] else [navn]
  [Slag.vederlag, .frist].flatMap (fun s =>
    let u := K.utfall R s
    let (k, sv, g) := lesBakfra s f.sak.brevene.reverse none false
    sjekk "H2: utfallet er det siste kravet, svaret og godtakelsen" (decide (u.krav = k ∧ u.svar = sv ∧ u.godtatt = g)) ++
    sjekk "H6: sammenfall uten svar, eller avklart uten sammenfall" ((u.sammenfall.isNone || sv.isSome) && (u.avklart.isNone || u.avklart == u.sammenfall)) ++
    sjekk "H8: sammenfall om mer enn kravet" ((u.sammenfall.getD []).all fun x => (k.getD []).any fun y => decide (x.1 = y.1) && ikkeMer x.2 y.2) ++
    sjekk "OV-U115 punkt 5a: sammenfall om en kravpost BH ber om tilbud for" ((List.zip (k.getD []) (sv.getD [])).all fun (x, l) =>
      !l.berOmTilbud || (u.sammenfall.getD []).all fun y => decide (y.1 ≠ x.1)) ++
    sjekk "KA-U71: BH ber om tilbud og godtar formen" ((List.zip (k.getD []) (sv.getD [])).all fun (x, l) =>
      !l.berOmTilbud || l.svar.ellers ≠ x.2) ++
    sjekk "P17: varselet er senere enn kravet" (((K.spor.hent s).krav.getD []).all fun p => p.varsler.all fun v => decide (v.dato ≤ kravdagen s f.sak.brevene)) ++
    sjekk "P12: utfallet er godtatt uten et brev om det" (!u.godtatt || f.sak.brevene.any fun b => match b.innhold with | .te _ om _ _ => decide (om.hent s = godta) | _ => false) ++
    sjekk "krav uten et forhold som står" (K.forhold.staar || k.isNone)) ++
  sjekk "H1: dokumentene endrer utfallet" (decide ((kjoer R (f.hendelser.filter fun | .dokument _ => false | _ => true) f.arv).kjerne = K)) ++
  sjekk "B: saken er avsluttet når påberopelsen er trukket eller avslaget er godtatt" (K.ordre.isSome || avsluttet R K == ingentingStaar f.sak.brevene) ++
  sjekk "P12: forholdet er avklart av det siste svaret" (K.ordre.isSome || K.forhold.avklart R == lesAvklart f.sak.brevene.reverse false) ++
  sjekk "MM-U59 punkt 10: korrigeringen sier også noe annet" (f.sak.brevene.all fun b => match b.innhold with
    | .te (some (.korrigererDatoen _)) ⟨v, fr⟩ vs g => v.isNone && fr.isNone && vs.isEmpty && g.isEmpty
    | _ => true) ++
  sjekk "58: BH har spurt to ganger om det samme varselet, eller etter kravet" (lesForespoerslene f.sak.brevene (f.arv.forespoersler.map (·.varsel) ++ f.arv.bygdPaa.map (·.1))) ++
  sjekk "P10, P11 og P17: datoen for et brev er en annen, eller et dokument er datert etter et krav som bygde på det"
    (lesDatoene f.arv.brevene (f.arv.bygdPaa.map fun x => (x.1.sted, x.2)) f.sak.brevene) ++
  sjekk "58: innsigelsen rammer dager som bygger på et annet varsel" (lesInnsigelsen (K.spor.frist.krav.getD []) f.sak.brevene) ++
  sjekk "58 og 59 B: TE slipper følgen av svaret på forespørselen" (kanSies R f) ++
  sjekk "B: et brev i en avsluttet sak" ((List.range f.sak.brevene.length).all fun i =>
    !ingentingStaar (f.sak.brevene.take i) || (f.sak.brevene.drop i).all (·.innhold.retterBareDatoer)) ++
  sjekk "H7: blindvei" (erStengt R K ||
    let s1 := steg R f.sak (te 998 990 (some (.paaberoper ⟨(K.forhold.paaberopt.map (·.grunn)).getD .sviktEllerAnnet, (K.forhold.paaberopt.map (·.dato)).getD 1, []⟩)) (some (.krever [⟨7, .sum 70, [⟨.p34_1_2, .brev 998, 990, 0⟩], false⟩]
      (((K.spor.vederlag.krav.getD []).map (·.navn)).filter (· ≠ 7)))))
    summen R (steg R s1 (bh 999 991 godkj (tall [70]))).kjerne == 70)

end HeleBrev.Korte
