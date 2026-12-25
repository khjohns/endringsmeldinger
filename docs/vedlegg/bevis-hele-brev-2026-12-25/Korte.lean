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

/-- To deler av fristen: 33.4, 33.6.1, 33.6.2 og hindringen. Den ene bygger på varselet i det første brevet, og den andre på en e-post. -/
def frister : Sett where
  navn := "frister"
  start := [te 1 1 paab none none [.p33_4], bh 2 2 godkj]
  meny n t := [
    spoer n t, spoer n t ePost, te n t none none none [] [v334], te n t none none (some (.krever [⟨1, .sum 14, [v334], false⟩, ⟨2, .sum 5, [ePost], false⟩] [])),
    te n t none none (krev [(1, 20)] [v334] [2]), te n t none none (krev [(1, 20)] [v334, ePost]),
    bh n t none none (tall [14, 5]), bh n t none none (tall [10, 5]), bh n t none none (tall [20]),
    bh n t none none (some [.hvis (.forSent .p33_4) (.sum 0) (.hvis (.forSent .p33_6_1) (.sum 6) (.alltid (.sum 14))),
      .hvis (.forSent .p33_4) (.sum 0) (.alltid (.sum 5))]),
    bh n t none none (some [.hvis .ikkeHindret (.sum 0) (.alltid (.sum 14)), .hvis .ikkeHindret (.sum 0) (.alltid (.sum 5))]),
    bh n t none none (some [.hvis (.forSent .p33_6_2) (.sum 0) (.alltid (.sum 20))]),
    -- 58: svaret på forespørselen om det første varselet kom for sent. Dagene som bygger på e-posten, står.
    bh n t none none (some [.hvis (.forSent .p33_6_2) (.sum 0) (.alltid (.sum 14)), .alltid (.sum 5)]),
    te n t none none godta, te n t none none (some .trekker), te n t none none none [.p33_4],
    te n t none none (krev [(1, 14)] [⟨.p33_4, .brev n, t, 0⟩, ⟨.p33_6_1, .brev n, t, 0⟩] [2]), eo true [(1, 6)], eo false [(1, 6)],
    -- S57 A: TE krevde dagene for den første delen på e-post den første dagen, og retter datoen.
    te n t none none (some (.krever [⟨1, .sum 14, [v334, epost 1], false⟩, ⟨2, .sum 5, [ePost], false⟩] [])),
    te n t none none (some (.viserTil [(1, epost 1, epost 31)])),
    te n t none none (some (.viserTil [(1, v334, ePost)])),
    -- Påberopelsen trekkes, og forholdet påberopes på nytt.
    te n t (some .trekker), te n t paab]
where
  epost (d : Dato) : Varsel := ⟨.p33_6_1, .dokument 6, d, 0⟩
  ePost : Varsel := ⟨.p33_4, .dokument 8, 1, 2⟩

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

def settene : List Sett := [enPost, toPoster, frister, begge, trePoster]

structure Forloep where
  hendelser : List H
  sak : Sak

/-- Hendelsen ble tatt imot, og saken etterpå. -/
def proev (R : Regler) (s : Sak) (h : H) : Bool × Sak :=
  let s' := steg R s h
  ((match h with | .dokument _ => true | _ => !decide (s'.kjerne = s.kjerne && s'.brevene.length = s.brevene.length)), s')

def Forloep.neste (S : Sett) (i : Nat) (f : Forloep) (R : Regler := fasit) : List (H × Bool × Sak) :=
  (S.meny (3 + i) (30 + 2 * i)).map fun h => (h, proev R f.sak h)

/-- Alle forløp med `k` gyldige hendelser etter starten. -/
def alle (S : Sett) (k : Nat) (R : Regler := fasit) : List Forloep := match k with
  | 0 => [⟨S.start, kjoer R S.start⟩]
  | k + 1 => (alle S k R).flatMap fun f => (f.neste S k R).filterMap fun (h, ok, s) => if ok then some ⟨f.hendelser ++ [h], s⟩ else none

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

/-- Ingenting står, lest av brevene: det siste TE sa om forholdet, det siste svaret før det, og svarene og varslene etterpå (OV-U147, HF-U35
punkt 10). -/
def ingentingStaar (bs : List Brev) : Bool :=
  let (etter, foer) := bs.reverse.span fun b => match b.innhold with
    | .te (some (.viserTil _)) .. | .te (some (.korrigererDatoen _)) .. | .te none .. | .bh .. => true
    | _ => false
  let varslet := etter.any fun b => match b.innhold with | .te _ _ vs _ => !vs.isEmpty | _ => false
  let godkjent (b : Brev) : Option Bool := match b.innhold with | .bh (some t) .. => some (decide (t.foerst ≠ .avslaatt ∨ t.ellers ≠ .avslaatt)) | _ => none
  match foer with
  | [] => false
  | b :: foer => match b.innhold with
    | .te o _ vs _ => vs.isEmpty && !varslet && (o = some .trekker ||
        (o = some .godtarAvslaget && (foer.findSome? godkjent) != some true && !(etter.filterMap godkjent).contains true))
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

/-- Det siste brevet gjør innsigelsen etter 33.6.2 bare mot kravposter som bygger på ett varsel etter 33.4, og det er et BH har spurt om. -/
def lesInnsigelsen (krav : Krav) (bs : List Brev) : Bool := match bs.getLast? with
  | some ⟨_, _, .bh _ ⟨_, some sv⟩ _ _, _⟩ => (List.zip krav sv).all fun (p, l) => l.svar.innsigelser.all fun i => !i.er .p33_6_2 ||
      (p.varsler.filter (·.punkt = .p33_4)).all fun v => bs.any fun b => match b.innhold with | .bh _ _ _ (some w) => v.samme w | _ => false
  | _ => true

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
  sjekk "H1: dokumentene endrer utfallet" (decide ((kjoer R (f.hendelser.filter fun | .dokument _ => false | _ => true)).kjerne = K)) ++
  sjekk "OV-U147: saken er avsluttet når ingenting står" (K.ordre.isSome || avsluttet R K == ingentingStaar f.sak.brevene) ++
  sjekk "P12: forholdet er avklart av det siste svaret" (K.ordre.isSome || K.forhold.avklart R == lesAvklart f.sak.brevene.reverse false) ++
  sjekk "MM-U59 punkt 10: korrigeringen sier også noe annet" (f.sak.brevene.all fun b => match b.innhold with
    | .te (some (.korrigererDatoen _)) ⟨v, fr⟩ vs g => v.isNone && fr.isNone && vs.isEmpty && g.isEmpty
    | _ => true) ++
  sjekk "58: BH har spurt to ganger om det samme varselet, eller etter kravet" (lesForespoerslene f.sak.brevene) ++
  sjekk "58: innsigelsen rammer dager som bygger på et annet varsel" (lesInnsigelsen (K.spor.frist.krav.getD []) f.sak.brevene) ++
  sjekk "H7: blindvei" (K.ordre.isSome ||
    let s1 := steg R f.sak (te 998 990 (some (.paaberoper ⟨K.grunn.getD .sviktEllerAnnet, if K.forhold.staar then (K.forhold.paaberopt.map (·.dato)).getD 1 else 1, []⟩)) (some (.krever [⟨7, .sum 70, [⟨.p34_1_2, .brev 998, 990, 0⟩], false⟩]
      (((K.spor.vederlag.krav.getD []).map (·.navn)).filter (· ≠ 7)))))
    summen R (steg R s1 (bh 999 991 godkj (tall [70]))).kjerne == 70)

end HeleBrev.Korte
