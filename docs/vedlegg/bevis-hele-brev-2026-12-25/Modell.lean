/-
Modellen med hele brev (#3498 del A). Definisjonene, uten bevis. Tabellen i README.md sier det samme i klarspråk.

Et krav, et svar og en godtakelse gjelder hele kravet om én ting: forholdet, vederlaget eller fristen. Det nyeste erstatter
hele det forrige. Bare brev endrer utfallet.

Kildene: S med nummer er postene i svarregisteret, og de går foran resten. R1–R12 er rettelsene (8068265280),
L1–L11 er lista (8067156071), og resten er vedtak. V1, V2, … er
valg kildene ikke avgjør, og de står i README.md. TE er totalentreprenøren, BH er byggherren.
-/

namespace HeleBrev

abbrev Dato := Nat
/-- Navnet på kravposten eller fristen. Det er det samme i alle versjonene (OV-U115 punkt 19). -/
abbrev Navn := Nat

/-- Hvert felt er én regel. `Proever.lean` slår av én om gangen. -/
structure Regler where
  /-- L1: et dokument er bare dokumentasjon -/
  bareBrevVirker : Bool := true
  /-- L8: en endringsordre på papir virker når den er registrert i skjemaet for ny endringsordre -/
  papirordrenVirker : Bool := true
  /-- OV-U144 punkt 1: endringsordren stenger saken -/
  ordrenStenger : Bool := true
  /-- et brev som ikke er gyldig, avvises helt -/
  ugyldigAvvises : Bool := true
  /-- S44 A: saken begynner med påberopelsen -/
  begynnerMedPaaberopelsen : Bool := true
  /-- OV-U144 punkt 3: et krav kan bare sendes når forholdet står -/
  kravKreverForholdet : Bool := true
  /-- L4: et nytt krav er ubesvart -/
  nyttKravErUbesvart : Bool := true
  /-- S36 B: en ny versjon har med eller trekker hver kravpost -/
  alleKravposterMed : Bool := true
  /-- KA-U88 punkt 13: et nytt svar må godtas på nytt -/
  nyttSvarMaaGodtas : Bool := true
  /-- S30 B: TE godtar innsigelsen sammen med svaret -/
  innsigelsenGodtasMed : Bool := true
  /-- KA-U88 punkt 11: godkjenner BH hele kravet, er det sammenfall uten godtakelse -/
  fullGodkjenningErSammenfall : Bool := true
  /-- KA-U88 punkt 12: sammenfallen er betinget til forholdet er avklart -/
  forholdetMaaAvklares : Bool := true
  /-- OV-U144 punkt 2: kravene faller bort når TE godtar avslaget eller trekker påberopelsen -/
  kraveneFallerBort : Bool := true
  /-- KA-U92: TE kan godta det siste avslaget på forholdet også etter en ny påberopelse -/
  sisteAvslagKanGodtas : Bool := true
  /-- GR-U41 punkt 3: frafallet står når TE påberoper forholdet på nytt -/
  frafalletStaar : Bool := true
  /-- S45 A og H8: fører flere innsigelser fram, får TE ikke mer -/
  talleneFaller : Bool := true
  /-- KA-U88 punkt 3: BH godkjenner aldri mer enn kravet -/
  ikkeMerEnnKravet : Bool := true
  /-- 32.2, 33.4, 33.6.2 og 34.1.2: kravet er tapt når innsigelsen fører fram -/
  tapGirNull : Bool := true
  /-- R12: BH kan ikke si at dagene i svaret på forespørselen kom for sent -/
  vernetFoelgerDagene : Bool := true
  /-- R2: for regningsarbeid svarer BH med en oppgjørsform eller avslår, og ikke med et beløp -/
  regningUtenBeloep : Bool := true
  /-- L9: et kort brev om et annet varsel endrer ikke utfallet -/
  henvisningenVenter : Bool := true
  /-- L5: har saken et varsel, må TE si hvilket varsel kravet bygger på -/
  varseletMaaVelges : Bool := true
  /-- S47 B: er kravet sendt, svarer BH på varselet i svaret på kravet -/
  varseletBesvaresMedKravet : Bool := true
  /-- VS-U86 punkt 12a: ingen dato er senere enn brevet -/
  ingenDatoErSenere : Bool := true
  /-- L11: bare en endringsordre endrer fristen -/
  bareOrdrenEndrerFristen : Bool := true

def fasit : Regler := {}

/-! ## Et svar for hvert tilfelle (S45 A) -/

/-- Bestemmelsene med en frist for å varsle eller spesifisere. -/
inductive Punkt | p32_2 | p33_4 | p33_6_1 | p33_6_2 | p34_1_2 | p34_1_3 | p34_3_3 | p34_4
deriving DecidableEq, Repr

inductive Innsigelse
  /-- varselet kom for sent, er ikke gitt eller gjelder noe annet (S43, VS-U134) -/
  | forSent (p : Punkt)
  /-- fremdriften ble ikke hindret (VS-U88 punkt 16 og 17) -/
  | ikkeHindret
deriving DecidableEq, Repr

def alleInnsigelser : List Innsigelse :=
  [.forSent .p32_2, .forSent .p33_4, .forSent .p33_6_1, .forSent .p33_6_2, .forSent .p34_1_2, .forSent .p34_1_3,
   .forSent .p34_3_3, .forSent .p34_4, .ikkeHindret]

/-- «0 dager hvis varselet etter 33.4 kom for sent, 6 hvis bare dagene kom for sent, og ellers 14» er
`.hvis 33.4 (.alltid 0) (.hvis 33.6.1 (.alltid 6) (.alltid 14))`. -/
inductive Tilfeller (α : Type)
  | alltid (a : α)
  | hvis (i : Innsigelse) (ja nei : Tilfeller α)
deriving DecidableEq, Repr

variable {α : Type}

/-- Svaret når innsigelsene i `T` fører fram, og de andre ikke. -/
def Tilfeller.naar (T : List Innsigelse) : Tilfeller α → α
  | .alltid a => a
  | .hvis i ja nei => if i ∈ T then ja.naar T else nei.naar T

/-- Svaret når alle innsigelsene fører fram. Det er det BH mener. De andre er subsidiære. -/
def Tilfeller.foerst : Tilfeller α → α
  | .alltid a => a
  | .hvis _ ja _ => ja.foerst

def Tilfeller.har (i : Innsigelse) : Tilfeller α → Bool
  | .alltid _ => false
  | .hvis j ja nei => decide (i = j) || ja.har i || nei.har i

def Tilfeller.innsigelser (t : Tilfeller α) : List Innsigelse := alleInnsigelser.filter t.har

/-! ## Varslene, kravene og svarene -/

inductive Sted | brevetSelv | brev (nr : Nat) | dokument (nr : Nat) | annenSak (nr : Nat)
deriving DecidableEq, Repr

/-- Varselet TE viser til, med datoen TE oppgir (L5). `brevetSelv` er at kravet er varselet. -/
structure Varsel where
  punkt : Punkt
  sted : Sted
  dato : Dato
deriving DecidableEq, Repr

inductive Form | enhetspriser | regning
deriving DecidableEq, Repr

/-- Kronene eller dagene, eller bare oppgjørsformen når kravposten ikke har et beløp (OV-U115 punkt 19 og 20). -/
inductive Oppgjoer | sum (n : Nat) | form (f : Form)
deriving DecidableEq, Repr

structure Kravpost where
  navn : Navn
  oppgjoer : Oppgjoer
  varsler : List Varsel := []
deriving DecidableEq, Repr

/-- Hele kravet om vederlaget eller fristen. For fristen er hver kravpost en frist, og tallet er dager (VS-U88 punkt 12). -/
abbrev Krav := List Kravpost
/-- Hele svaret, med ett ledd for hver kravpost i samme rekkefølge (OV-U115 punkt 23). -/
abbrev Svar := List (Tilfeller Oppgjoer)

inductive Slag | vederlag | frist
deriving DecidableEq, Repr

/-- Det samme for vederlaget og fristen. -/
structure Begge (α : Type) where
  vederlag : α
  frist : α
deriving DecidableEq, Repr

def Begge.hent (x : Begge α) : Slag → α
  | .vederlag => x.vederlag
  | .frist => x.frist

def Begge.lag (f : Slag → α) : Begge α := ⟨f .vederlag, f .frist⟩

/-! ## Forholdet -/

inductive Grunn | paaleggFraByggherren | paaleggFraMyndighet | samordning | lovEllerGebyr | sviktEllerAnnet
deriving DecidableEq, Repr

/-- Endringen skal varsles etter 32.2 (GR-U11). Varselet etter 34.1.2 kreves da ikke (OV-U89 punkt 13). -/
def Grunn.erEndring (g : Grunn) : Bool := decide (g ≠ .sviktEllerAnnet)
/-- GR-U41 punkt 1 -/
def Grunn.kanFrafalles (g : Grunn) : Bool := decide (g = .paaleggFraByggherren ∨ g = .samordning)

structure Paaberopelse where
  grunn : Grunn
  /-- dagen pålegget ble mottatt, eller dagen TE ble klar over forholdet (L7) -/
  dato : Dato
  varsler : List Varsel := []
deriving DecidableEq, Repr

inductive Standpunkt | godkjent | avslaatt | frafalt
deriving DecidableEq, Repr

/-! ## Brevene -/

/-- Det TE sier om vederlaget eller fristen. -/
inductive Handling
  /-- hele kravet, og kravpostene som trekkes -/
  | krever (k : Krav) (trekker : List Navn)
  | trekker
  /-- hele svaret -/
  | godtar
  /-- et kort brev om hvilket varsel kravpostene bygger på (L9) -/
  | viserTil (vs : List (Navn × Varsel))
deriving DecidableEq, Repr

inductive OmForholdet | paaberoper (p : Paaberopelse) | trekker | godtarAvslaget
deriving DecidableEq, Repr

inductive Innhold
  | te (forhold : Option OmForholdet) (om : Begge (Option Handling)) (varsler : List Punkt) (begrunner : Bool)
  /-- `omVarsler` er svar på et varsel som ikke har et krav ennå (S47 B). `spoer` er forespørselen etter 33.6.2. -/
  | bh (forhold : Option (Tilfeller Standpunkt)) (om : Begge (Option Svar)) (omVarsler : List Varsel) (spoer : Bool)
deriving DecidableEq, Repr

structure Brev where
  nr : Nat
  dato : Dato
  innhold : Innhold
  /-- hvor og når standpunkter i brevet først ble gitt (S38 A, presisert) -/
  foerstGitt : List (Sted × Dato) := []
deriving DecidableEq, Repr

/-- Det BH gir i endringsordren, uansett hva de har svart (R4). -/
structure Ordre where
  paaPapir : Bool
  kroner : List (Navn × Nat)
  dager : List (Navn × Nat)
deriving DecidableEq, Repr

inductive Hendelse | brev (b : Brev) | dokument (d : Brev) | ordre (o : Ordre)
deriving DecidableEq, Repr

/-! ## Det saken husker -/

/-- Det siste kravet, det siste svaret på det, og om svaret er godtatt. -/
structure Spor where
  krav : Option Krav := none
  svar : Option Svar := none
  godtatt : Bool := false
deriving DecidableEq, Repr

structure Forhold where
  paaberopt : Option Paaberopelse := none
  /-- det siste svaret, også når TE har påberopt forholdet på nytt etterpå -/
  svar : Option (Tilfeller Standpunkt) := none
  /-- svaret gjelder den siste påberopelsen -/
  besvart : Bool := false
  avslagetGodtatt : Bool := false
  frafalt : Bool := false
deriving DecidableEq, Repr

inductive Forespoersel
  | ingen | sendt
  /-- TE svarte med kravet i brevet `nr`. `staar` er at det kravet er det siste. -/
  | kravetSvarte (nr : Nat) (dager : List (Navn × Nat)) (staar : Bool)
  | begrunnet
  /-- TE krevde dager før BH spurte (VS-U88 punkt 3) -/
  | forSent
deriving DecidableEq, Repr

structure Kjerne where
  begynt : Bool := false
  forhold : Forhold := {}
  spor : Begge Spor := ⟨{}, {}⟩
  forespoersel : Forespoersel := .ingen
  /-- varslene TE har sendt i egne brev i saken -/
  varslet : List Varsel := []
  /-- TE har varslet etter at påberopelsen falt bort (OV-U147) -/
  varsletSiden : Bool := false
  ordre : Option Ordre := none
deriving DecidableEq, Repr

structure Sak where
  kjerne : Kjerne := {}
  brevene : List Brev := []
  dokumentene : List Brev := []
deriving DecidableEq, Repr

/-- Forholdet er påberopt, ikke trukket, og TE har ikke godtatt avslaget. -/
def Forhold.staar (f : Forhold) : Bool := f.paaberopt.isSome && !f.avslagetGodtatt

/-- Godkjent uten innsigelse, eller frafalt (KA-U88 punkt 12, GR-U41 punkt 3). -/
def Forhold.avklart (R : Regler) (f : Forhold) : Bool :=
  (R.frafalletStaar && f.frafalt) || (f.besvart && f.svar.any fun t => decide (t.foerst ≠ .avslaatt))

/-! ## Virkningen av et brev

Den leser bare det saken husker, og brevet. -/

/-- Kravposten bygger på varselet `v`, og ikke lenger på et annet etter den samme bestemmelsen. -/
def byttVarsel (vs : List (Navn × Varsel)) (p : Kravpost) : Kravpost :=
  vs.foldl (fun q (n, v) =>
    if n = q.navn then { q with varsler := q.varsler.filter (fun w => decide (w.punkt ≠ v.punkt)) ++ [v] } else q) p

def Spor.etterTe (R : Regler) (x : Spor) : Option Handling → Spor
  | none => x
  | some (.krever k _) => if R.nyttKravErUbesvart then { krav := some k } else { x with krav := some k }
  | some .trekker => {}
  | some .godtar => { x with godtatt := true }
  | some (.viserTil vs) =>
    let y := { x with krav := x.krav.map (·.map (byttVarsel vs)) }
    if R.henvisningenVenter then y else { y with svar := none, godtatt := false }

def Spor.etterBh (R : Regler) (x : Spor) : Option Svar → Spor
  | none => x
  | some s => { x with svar := some s, godtatt := !R.nyttSvarMaaGodtas && x.godtatt }

def Forhold.etterTe (f : Forhold) : Option OmForholdet → Forhold
  | none => f
  | some (.paaberoper p) => { f with paaberopt := some p, besvart := false, avslagetGodtatt := false }
  | some .trekker => {}
  | some .godtarAvslaget => { f with avslagetGodtatt := true }

def Forhold.etterBh (f : Forhold) : Option (Tilfeller Standpunkt) → Forhold
  | none => f
  | some t => { f with
      svar := some t, besvart := true, avslagetGodtatt := false
      frafalt := match t.foerst with | .frafalt => true | .avslaatt => false | .godkjent => f.frafalt }

/-- TE godtar avslaget eller trekker påberopelsen i brevet. -/
def fallerBort : Option OmForholdet → Bool
  | some .trekker | some .godtarAvslaget => true
  | _ => false

/-- Det TE sier om forholdet, virker først. Så virker det TE sier om vederlaget og fristen, hver for seg. -/
def sporEtterForholdet (R : Regler) (K : Kjerne) (o : Option OmForholdet) (s : Slag) : Spor :=
  if R.kraveneFallerBort && fallerBort o then {} else K.spor.hent s

def kravetI : Option Handling → Option Krav
  | some (.krever k _) => some k
  | _ => none

def Oppgjoer.tall : Oppgjoer → Nat
  | .sum n => n
  | .form _ => 0

/-- `krevd` er fristkravet i brevet `nr`. -/
def Forespoersel.etterTe (f : Forespoersel) (nr : Nat) (krevd : Option Krav) (begrunner : Bool) : Forespoersel :=
  match krevd with
  | some k => match f with
    | .ingen => .forSent
    | .sendt => .kravetSvarte nr (k.map fun p => (p.navn, p.oppgjoer.tall)) true
    | .kravetSvarte n d _ => .kravetSvarte n d false
    | g => g
  | none => if begrunner then .begrunnet else f

def virkning (R : Regler) (K : Kjerne) (b : Brev) : Kjerne :=
  match b.innhold with
  | .te o om vs begr => { K with
      begynt := true
      forhold := K.forhold.etterTe o
      spor := .lag fun s => (sporEtterForholdet R K o s).etterTe R (om.hent s)
      forespoersel := K.forespoersel.etterTe b.nr (kravetI om.frist) begr
      varslet := K.varslet ++ vs.map (⟨·, .brev b.nr, b.dato⟩)
      varsletSiden := (o.isNone && K.varsletSiden) || !vs.isEmpty }
  | .bh t om _ spoer => { K with
      forhold := K.forhold.etterBh t
      spor := .lag fun s => (K.spor.hent s).etterBh R (om.hent s)
      forespoersel := if spoer then .sendt else K.forespoersel }

/-! ## Sammenfallen og utfallet -/

/-- BH godkjenner hver kravpost som krevd og uten innsigelse (OV-U115 punkt 25, GR-U38). -/
def stemmer (k : Krav) (s : Svar) : Bool := decide (s = k.map fun p => .alltid p.oppgjoer)

/-- Det partene har sagt det samme om, for hver kravpost. Det kan være betinget av forholdet. -/
def Spor.sammenfall (R : Regler) (x : Spor) : Option (List (Navn × Oppgjoer)) :=
  match x.krav, x.svar with
  | some k, some s =>
    if x.godtatt || (R.fullGodkjenningErSammenfall && stemmer k s) then
      some (List.zipWith (fun p t => (p.navn, if R.innsigelsenGodtasMed then t.foerst else t.naar [])) k s)
    else none
  | _, _ => none

/-- Sammenfallen når forholdet er avklart. -/
def Kjerne.avklart (R : Regler) (K : Kjerne) (s : Slag) : Option (List (Navn × Oppgjoer)) :=
  if K.forhold.avklart R || !R.forholdetMaaAvklares then (K.spor.hent s).sammenfall R else none

/-- Summen av kronene det er sammenfall om. Kravposter uten beløp er ikke med. -/
def summen (R : Regler) (K : Kjerne) : Nat := (((K.avklart R .vederlag).getD []).map (·.2.tall)).sum

/-- Dagene hver frist er forlenget med (L11). -/
def fristen (R : Regler) (K : Kjerne) : List (Navn × Nat) :=
  match K.ordre with
  | some o => o.dager
  | none => if R.bareOrdrenEndrerFristen then [] else ((K.avklart R .frist).getD []).map fun x => (x.1, x.2.tall)

/-- Ingenting står (OV-U147). -/
def avsluttet (K : Kjerne) : Bool := K.begynt && !K.forhold.staar && !K.varsletSiden

/-- Utfallet for vederlaget eller fristen. Varslene er ikke med. De vises ved kravet. -/
structure SporUtfall where
  krav : Option (List (Navn × Oppgjoer))
  svar : Option Svar
  godtatt : Bool
  sammenfall : Option (List (Navn × Oppgjoer))
  avklart : Option (List (Navn × Oppgjoer))
deriving DecidableEq, Repr

def Kjerne.utfall (R : Regler) (K : Kjerne) (s : Slag) : SporUtfall :=
  let x := K.spor.hent s
  ⟨x.krav.map (·.map fun p => (p.navn, p.oppgjoer)), x.svar, x.godtatt, x.sammenfall R, K.avklart R s⟩

/-! ## Når et brev er gyldig -/

def Slag.punkter : Slag → List Punkt
  | .vederlag => [.p34_1_2, .p34_1_3, .p34_3_3, .p34_4]
  | .frist => [.p33_4, .p33_6_1, .p33_6_2]

/-- Dagene BH ikke kan si at kom for sent: dagene i svaret på forespørselen, i det kravet og i et senere krav som viser til
det (R12, 33.6.2 fjerde ledd). -/
def vern (K : Kjerne) (p : Kravpost) : Option Nat :=
  match K.forespoersel with
  | .kravetSvarte nr dager staar =>
    if staar || p.varsler.any (fun v => decide (v.punkt = .p33_6_1 ∧ v.sted = .brev nr))
    then (dager.find? fun d => decide (d.1 = p.navn)).map (·.2) else none
  | _ => none

/-- Forespørselen er besvart. -/
def Forespoersel.erBesvart : Forespoersel → Bool
  | .kravetSvarte .. | .begrunnet => true
  | _ => false

/-- Innsigelsene med et eget tall BH kan gjøre mot kravposten. At varselet etter 34.4 kom for sent, er bare en merknad i brevet
(svar 24-3 og 24-10f). -/
def kanGjoeres (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) : Innsigelse → Bool
  | .ikkeHindret => decide (s = .frist)
  | .forSent .p34_4 => false
  | .forSent .p34_1_2 => decide (s = .vederlag) && !K.forhold.paaberopt.any (·.grunn.erEndring)
  | .forSent .p33_6_1 => decide (s = .frist) && (!R.vernetFoelgerDagene || (vern K p).all fun n => decide (n < p.oppgjoer.tall))
  | .forSent .p33_6_2 => decide (s = .frist) && K.forespoersel.erBesvart
  | .forSent q => decide (q ∈ s.punkter)

/-- Fører innsigelsen fram, er kravet tapt, eller fremdriften ikke hindret. -/
def Innsigelse.tap : Innsigelse → Bool
  | .forSent .p32_2 | .forSent .p33_4 | .forSent .p33_6_2 | .forSent .p34_1_2 | .ikkeHindret => true
  | _ => false

/-- `a` er ikke bedre for TE enn `b`. En oppgjørsform uten beløp kan ikke sammenlignes. -/
def ikkeMer : Oppgjoer → Oppgjoer → Bool
  | .sum a, .sum b => decide (a ≤ b)
  | _, _ => true

def Oppgjoer.erForm : Oppgjoer → Bool
  | .form _ => true
  | .sum _ => false

def delmengder {β : Type} : List β → List (List β)
  | [] => [[]]
  | x :: xs => delmengder xs ++ (delmengder xs).map (x :: ·)

/-- Tallene for én kravpost henger sammen (S45 A). -/
def leddetKanSendes (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) (t : Tilfeller Oppgjoer) : Bool :=
  let D := delmengder t.innsigelser
  t.innsigelser.all (kanGjoeres R K s p) &&
  D.all fun T =>
    (!R.regningUtenBeloep || !decide (p.oppgjoer = .form .regning) || (t.naar T).erForm || decide (t.naar T = .sum 0)) &&
    (!R.vernetFoelgerDagene || !decide (.forSent .p33_6_1 ∈ T) || (vern K p).all fun n =>
      decide (min n (t.naar (T.filter fun i => decide (i ≠ .forSent .p33_6_1))).tall ≤ (t.naar T).tall)) &&
    (!R.ikkeMerEnnKravet || ikkeMer (t.naar T) p.oppgjoer) &&
    (!R.tapGirNull || !T.any (·.tap) || decide (t.naar T = .sum 0)) &&
    (!R.talleneFaller || D.all fun S => !S.all (· ∈ T) || ikkeMer (t.naar T) (t.naar S))

def alleLedd (f : Kravpost → Tilfeller Oppgjoer → Bool) : Krav → Svar → Bool
  | [], [] => true
  | p :: k, t :: s => f p t && alleLedd f k s
  | _, _ => false

def svaretKanSendes (R : Regler) (K : Kjerne) (s : Slag) (sv : Svar) : Bool :=
  (K.spor.hent s).krav.any fun k => alleLedd (leddetKanSendes R K s) k sv

/-- BH kan svare på forholdet når det er påberopt, også etter at TE har godtatt avslaget (OV-U146 punkt 2). Et for sent varsel
etter 32.2 gir avslag. Frafallet står alene (GR-U41 punkt 2). -/
def svaretOmForholdetKanSendes (R : Regler) (K : Kjerne) (t : Tilfeller Standpunkt) : Bool :=
  K.forhold.paaberopt.any fun p =>
    t.innsigelser.all (fun i => decide (i = .forSent .p32_2) && p.grunn.erEndring) &&
    (!R.tapGirNull || t.innsigelser.isEmpty || decide (t.foerst = .avslaatt)) &&
    (decide (t.foerst ≠ .frafalt ∧ t.naar [] ≠ .frafalt) || (decide (t = .alltid .frafalt) && p.grunn.kanFrafalles))

/-- Har saken et varsel etter en bestemmelse, sier TE hva kravposten bygger på etter den (L5). -/
def harValgt (R : Regler) (K : Kjerne) (ps : List Punkt) (vs : List Varsel) : Bool :=
  !R.varseletMaaVelges || K.varslet.all fun v => !decide (v.punkt ∈ ps) || vs.any fun w => decide (w.punkt = v.punkt)

def ulikeNavn : Krav → Bool
  | [] => true
  | p :: k => k.all (fun q => decide (q.navn ≠ p.navn)) && ulikeNavn k

/-- `K` er etter det TE sier om forholdet i det samme brevet. -/
def kravetKanSendes (R : Regler) (K : Kjerne) (s : Slag) (k : Krav) (trekker : List Navn) : Bool :=
  (!R.kravKreverForholdet || K.forhold.staar) && !k.isEmpty && ulikeNavn k &&
  (!R.alleKravposterMed || ((K.spor.hent s).krav.getD []).all fun p =>
    decide (p.navn ∈ trekker) || k.any fun q => decide (q.navn = p.navn)) &&
  trekker.all (fun n => k.all fun p => decide (p.navn ≠ n)) &&
  k.all fun p => harValgt R K s.punkter p.varsler && p.varsler.all fun v => decide (v.punkt ∈ s.punkter)

def handlingenKanSendes (R : Regler) (K : Kjerne) (s : Slag) : Handling → Bool
  | .krever k tr => kravetKanSendes R K s k tr
  | .trekker => (K.spor.hent s).krav.isSome
  | .godtar =>
    let x := K.spor.hent s
    !x.godtatt && match x.krav, x.svar with
      | some k, some sv => !stemmer k sv
      | _, _ => false
  | .viserTil vs => (K.spor.hent s).krav.any fun k => !vs.isEmpty && vs.all fun (n, v) =>
      decide (v.punkt ∈ s.punkter) && k.any fun p => decide (p.navn = n)

def forholdetKanSendes (R : Regler) (K : Kjerne) : OmForholdet → Bool
  | .paaberoper p => harValgt R K [.p32_2] p.varsler
  | .trekker => K.forhold.staar
  | .godtarAvslaget => K.forhold.staar && (K.forhold.besvart || R.sisteAvslagKanGodtas) &&
      K.forhold.svar.any fun t => decide (t.foerst = .avslaatt)

/-- Påberopelsen eller et krav som står, bygger på varselet. -/
def byggerPaa (K : Kjerne) (v : Varsel) : Bool :=
  K.forhold.paaberopt.any (fun p => decide (v ∈ p.varsler)) ||
  [Slag.vederlag, .frist].any fun s => (K.spor.hent s).krav.any fun k => k.any fun p => decide (v ∈ p.varsler)

/-- Varslene brevet viser til. -/
def Handling.varsler : Handling → List Varsel
  | .krever k _ => k.flatMap (·.varsler)
  | .viserTil vs => vs.map (·.2)
  | _ => []

def Innhold.varsler : Innhold → List Varsel
  | .te o om _ _ =>
    (match o with | some (.paaberoper p) => p.varsler | _ => []) ++
    [Slag.vederlag, .frist].flatMap fun s => ((om.hent s).map (·.varsler)).getD []
  | .bh .. => []

/-- Ingen dato i brevet er senere enn brevet. `p` er påberopelsen som står etter brevet. -/
def datoeneKanStemme (R : Regler) (p : Option Paaberopelse) (b : Brev) : Bool :=
  !R.ingenDatoErSenere || (p.all (fun p => decide (p.dato ≤ b.dato)) &&
    b.innhold.varsler.all (fun v => decide (v.sted = .brevetSelv) || decide (v.dato ≤ b.dato)) &&
    b.foerstGitt.all fun x => decide (x.2 ≤ b.dato))

def gyldig (R : Regler) (K : Kjerne) (b : Brev) : Bool :=
  !(R.ordrenStenger && K.ordre.isSome) && (!R.ugyldigAvvises ||
  match b.innhold with
  | .te o om _ begr =>
    let K' := { K with forhold := K.forhold.etterTe o, spor := .lag (sporEtterForholdet R K o) }
    (K.begynt || !R.begynnerMedPaaberopelsen || (match o with | some (.paaberoper _) => true | _ => false)) &&
    o.all (forholdetKanSendes R K) &&
    [Slag.vederlag, .frist].all (fun s => (om.hent s).all (handlingenKanSendes R K' s)) &&
    (!begr || (decide (K.forespoersel = .sendt) && (kravetI om.frist).isNone)) &&
    datoeneKanStemme R K'.forhold.paaberopt b
  | .bh t om vs spoer =>
    K.begynt && t.all (svaretOmForholdetKanSendes R K) &&
    [Slag.vederlag, .frist].all (fun s => (om.hent s).all (svaretKanSendes R K s)) &&
    vs.all (fun v => decide (v ∈ K.varslet) && !(R.varseletBesvaresMedKravet && byggerPaa K v)) &&
    (!spoer || (K.forhold.staar && decide (K.forespoersel = .ingen))) &&
    datoeneKanStemme R none b)

/-! ## Én hendelse til -/

def stegBrev (R : Regler) (s : Sak) (b : Brev) : Sak :=
  if gyldig R s.kjerne b then { s with kjerne := virkning R s.kjerne b, brevene := s.brevene ++ [b] } else s

def ordrenKanGis (R : Regler) (K : Kjerne) (o : Ordre) : Bool :=
  K.begynt && !avsluttet K && !(R.ordrenStenger && K.ordre.isSome) && (!o.paaPapir || R.papirordrenVirker)

def steg (R : Regler) (s : Sak) : Hendelse → Sak
  | .brev b => stegBrev R s b
  | .dokument d => if R.bareBrevVirker then { s with dokumentene := s.dokumentene ++ [d] } else stegBrev R s d
  | .ordre o => if ordrenKanGis R s.kjerne o then { s with kjerne := { s.kjerne with ordre := some o } } else s

def kjoerFra (R : Regler) (s : Sak) (h : List Hendelse) : Sak := h.foldl (steg R) s
def kjoer (R : Regler) (h : List Hendelse) : Sak := kjoerFra R {} h

end HeleBrev
