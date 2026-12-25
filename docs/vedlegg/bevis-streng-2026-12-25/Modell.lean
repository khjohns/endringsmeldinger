/-
Den strenge modellen (#3462, spørsmål 23 A). Definisjonene, uten bevis.

Bare brev fra løsningen endrer utfallet. Et registrert dokument står ved siden av, med merket.

Kildene er forkortet slik:
  O            bestillingen av denne modellen
  R1–R11       reglene for hovedlinjen, kommentar 8049952802
  S1, S5, …    svarene 25.12: 1–8 (8059121703), 9–12 (8059754080), 13–16 (8060428089, 8060470111),
               17–19 (8060698258) og 20–22 (8060887845)
  U-<nummer>   et svar fra 24.12, med nummeret på kommentaren
  A1–A9, C     funnene i 8059235193
  N1–N6        funnene i 8059365325
  F1–F17, T1–T11  avvikene i 8060780872
  V1, V2, …    et valg kildene ikke avgjør (README.md)
-/

namespace Streng

/-- Hvert felt er én regel. `Proever.lean` slår av én om gangen. -/
structure Regler where
  /-- O: et registrert dokument endrer ikke utfallet -/
  bareBrevVirker : Bool := true
  /-- S17 A: en endringsordre på papir virker som en utsendt -/
  papirordrenVirker : Bool := true
  /-- R5, R11: endringsordren stenger saken -/
  ordrenStenger : Bool := true
  /-- R7, O: byggherrens svar på et registrert krav tar kravet inn -/
  svaretTarInnKravet : Bool := true
  /-- N1, V1: bare et registrert krav totalentreprenøren ikke har sagt noe nyere om, kan besvares -/
  bareGjeldendeKravBesvares : Bool := true
  /-- U-8037954883: et trukket krav er trukket, også når byggherren svarer -/
  trukketStaar : Bool := true
  /-- A7, F1: å trekke påberopelsen er også å trekke kravene -/
  paaberopelsenTrekkerKravene : Bool := true
  /-- S15 A: en henvisning til et annet varsel virker først når byggherren svarer -/
  henvisningenVenter : Bool := true
  /-- F2: å nevne én kravpost endrer ikke det byggherren har sagt om en annen -/
  varseletPerPost : Bool := true
  /-- N2, T1: nevner byggherren bare noen kravposter, må de svare for de andre -/
  resterendeUavklart : Bool := true
  /-- C, U-8025553244 punkt 1: innsigelsen rammer det som bygger på varselet -/
  bareDetSomBygger : Bool := true
  /-- R10: å godta er å godta et svar -/
  godtaKreverSvar : Bool := true
  /-- S21 B: et nytt svar må godtas på nytt -/
  nyttSvarMaaGodtas : Bool := true
  /-- U-8036089075 valg 2, U-8037954883: summen er uten forutsetninger -/
  summenUtenForutsetninger : Bool := true
  /-- F17: en oppgjørsform gjelder uansett hvilke varsler som kom for sent -/
  formenGjelderUansett : Bool := true
  /-- U-8048192342: bare parten selv meddeler standpunktet sitt -/
  bareEgneUtsagn : Bool := true
  /-- R4: et dokument som ikke er fulgt opp, får merket -/
  merket : Bool := true
  /-- R4, S1: en innsigelse får merket også når byggherren har sagt noe nyere -/
  innsigelseAlltidMerket : Bool := true
  /-- S5, F8: et krav får merket også når totalentreprenøren har trukket etterpå -/
  trekkSkjulerIkkeKravet : Bool := true
  /-- R5: å frafalle det som står i dokumentet, tar bort merket -/
  frafalletVirker : Bool := true
  /-- Spørsmål i README.md: totalentreprenøren kan godta et svar byggherren bare har registrert. Av i `fasit`. -/
  registrertSvarKanGodtas : Bool := false

def fasit : Regler := {}

/-! ## Partene og det de skriver om -/

inductive Part | te | bh
deriving DecidableEq, Repr

/-- Dagen og klokkeslettet som ett tall. Klokkeslettet er alltid oppgitt (S22 A). -/
abbrev Tid := Nat

inductive Slag | vederlag | frist
deriving DecidableEq, Repr

/-- En kravpost i vederlagskravet, eller en frist (C). -/
structure Post where
  slag : Slag
  nr : Nat
deriving DecidableEq, Repr

/-- Bestemmelsene i NS 8407 som krever varsel fra totalentreprenøren. -/
inductive Punkt | p32_2 | p33_4 | p33_6_1 | p33_6_2 | p34_1_2 | p34_1_3 | p34_3_3 | p34_4
deriving DecidableEq, Repr

/-- Følgen når varselet kom for sent, hvis innsigelsen fører fram. 34.4 er bare en merknad
(U-8024895591). -/
inductive Foelge | tapt | begrenset | merknad
deriving DecidableEq, Repr

def Punkt.foelge : Punkt → Foelge
  | .p32_2 | .p33_4 | .p33_6_2 | .p34_1_2 => .tapt
  | .p33_6_1 | .p34_1_3 | .p34_3_3 => .begrenset
  | .p34_4 => .merknad

/-- Et varsel gjelder én ting etter én bestemmelse. To grunner er to varsler (U-8025553244 punkt 6). -/
structure Varsel where
  nr : Nat
  punkt : Punkt
deriving DecidableEq, Repr

/-- `V` er kroner eller dager. En oppgjørsform er ikke et beløp (A8). -/
inductive Oppgjoer (V : Type) | sum (v : V) | form (nr : Nat)
deriving DecidableEq, Repr

abbrev BrevNr := Nat

/-- Én post i én versjon av kravet, med varslene den bygger på (A1). -/
structure Krav (V : Type) where
  oppgjoer : Oppgjoer V
  varsler : List Varsel
deriving DecidableEq, Repr

/-- Byggherrens svar på en post. Hvert beløp har varslene det forutsetter at kom for sent. Et svar uten beløp
har en tom liste (A8). -/
structure Svar (V : Type) where
  beloep : List (List Varsel × Oppgjoer V)
deriving DecidableEq, Repr

/-- Postene et utsagn om et varsel gjelder. `alle` gjelder også poster som kommer senere
(U-8025553244 punkt 1). -/
inductive Gjelder | alle | bare (ps : List Post)
deriving DecidableEq, Repr

def Gjelder.omfatter : Gjelder → Post → Bool
  | .alle, _ => true
  | .bare ps, p => decide (p ∈ ps)

inductive OmForholdet | godkjent | avslaatt | paaleggetFrafalt
deriving DecidableEq, Repr

inductive Utsagn (V : Type)
  -- totalentreprenøren
  | krever (p : Post) (k : Krav V)
  | trekker (p : Post)
  /-- godtar det siste svaret, med beløpene for de tilfellene som er nevnt (R10). `paa` er et registrert svar,
  og virker bare med `registrertSvarKanGodtas`. -/
  | godtar (p : Post) (paa : Option BrevNr) (tilfeller : List (List Varsel))
  | godtarInnsigelsen (v : Varsel) (g : Gjelder)
  /-- et kort brev om at posten bygger på disse varslene (S15 A) -/
  | viserTil (p : Post) (varsler : List Varsel)
  /-- et varsel, som er en opplysning (R9) -/
  | varsler (v : Varsel)
  | paaberoper (varsler : List Varsel)
  | trekkerPaaberopelsen
  | godtarAvslaget
  -- byggherren
  /-- svarer på kravet som står, eller på det registrerte kravet `paa` (R7) -/
  | svarer (p : Post) (paa : Option BrevNr) (sv : Svar V)
  | forSent (v : Varsel) (g : Gjelder)
  /-- varselet kom i tide, eller innsigelsen er frafalt (N4) -/
  | iTide (v : Varsel) (g : Gjelder)
  /-- svarer på påberopelsen som står, eller på den registrerte påberopelsen `paa` -/
  | svarerForholdet (paa : Option BrevNr) (sv : OmForholdet)
  -- begge
  /-- det som står i det registrerte dokumentet, er frafalt (R5) -/
  | frafaller (dok : BrevNr) (g : Gjelder)
deriving DecidableEq, Repr

/-- Den som kan si det. -/
def Utsagn.part {V} : Utsagn V → Option Part
  | .frafaller .. => none
  | .svarer .. | .forSent .. | .iTide .. | .svarerForholdet .. => some .bh
  | _ => some .te

/-- Et brev eller et registrert dokument: en e-post, et papirbrev eller et møtereferat (S10). `tid` er da det
ble sendt, ikke da det ble registrert. -/
structure Brev (V : Type) where
  nr : BrevNr
  avsender : Part
  tid : Tid
  utsagn : List (Utsagn V)
deriving DecidableEq, Repr

inductive Hendelse (V : Type)
  | brev (b : Brev V)
  | dokument (d : Brev V)
  /-- byggherrens endringsordre, med dagene for hver frist (F10). Er den sendt på papir, registreres den i
  skjemaet for ny endringsordre (S17 A). -/
  | ordre (paaPapir : Bool) (dager : List (Post × V))
deriving DecidableEq, Repr

/-! ## Tilstanden -/

/-- Hva partene har sagt om en post. `krevd` uten svar er ubesvart. -/
inductive Stilling (V : Type)
  | ikkeKrevd
  | krevd (nr : BrevNr) (k : Krav V) (sv : Option (Svar V))
  | godtatt (nr : BrevNr) (k : Krav V) (sv : Svar V) (tilfeller : List (List Varsel))
  | trukket (nr : BrevNr) (k : Krav V)
deriving DecidableEq, Repr

structure PostTilstand (V : Type) where
  stilling : Stilling V := .ikkeKrevd
  /-- det siste svaret, med kravet det gjaldt. Det er dette totalentreprenøren kan godta (R10). -/
  sisteSvar : Option (BrevNr × Krav V × Svar V) := none
  /-- varslene i et kort brev byggherren ikke har svart på (S15 A) -/
  henvist : Option (List Varsel) := none
deriving DecidableEq, Repr

inductive Forhold | ikkePaaberopt | ubesvart | godkjent | avslaatt | enigeOmAvslaget | trukket
deriving DecidableEq, Repr

structure ForholdTilstand where
  stilling : Forhold := .ikkePaaberopt
  /-- varslene påberopelsen bygger på (32.2). Alt i saken bygger på dem (A3). -/
  varsler : List Varsel := []
  /-- pålegget er frafalt, og da er også en ny påberopelse godkjent (T2) -/
  frafalt : Bool := false
deriving DecidableEq, Repr

/-- Hva partene har sagt om et varsel, for én post. `ikkeNevnt` er ikke en innsigelse (N6). `uavklart` er at
byggherren har svart for andre poster, men ikke for denne (N2, T1). -/
inductive Varselstilling | ikkeNevnt | uavklart | aapen | godtatt | iTide
deriving DecidableEq, Repr

/-- Alt utfallet regnes ut av. -/
structure Kjerne (V : Type) where
  post : Post → PostTilstand V
  forhold : ForholdTilstand
  varsel : Varsel → Post → Varselstilling

/-- Et registrert dokument, og hvor mange brev som var sendt da det ble registrert. -/
structure Dokument (V : Type) where
  brev : Brev V
  foer : Nat
deriving DecidableEq, Repr

structure Sak (V : Type) where
  kjerne : Kjerne V
  brevene : List (Brev V)
  dokumentene : List (Dokument V)
  /-- dagene i den utsendte endringsordren -/
  stengt : Option (List (Post × V))
  /-- det som kom etter endringsordren, vist uten virkning og uten merke (R5) -/
  etterOrdren : List (Hendelse V)

variable {V : Type}

def tomKjerne : Kjerne V := ⟨fun _ => {}, {}, fun _ _ => .ikkeNevnt⟩
def tom : Sak V := ⟨tomKjerne, [], [], none, []⟩

/-! ## Det motparten kan svare på i et registrert dokument -/

def Brev.egne (R : Regler) (b : Brev V) : List (Utsagn V) :=
  b.utsagn.filter fun u => !R.bareEgneUtsagn || u.part = none || u.part = some b.avsender

/-- Avsenderen har sagt noe nyere som `f` gjelder, i et brev. I samme minutt går brevet foran. -/
def sagtNyere (brevene : List (Brev V)) (d : Brev V) (f : Utsagn V → Bool) : Bool :=
  brevene.any fun b => decide (b.avsender = d.avsender) && decide (d.tid ≤ b.tid) && b.utsagn.any f

def frafaltI (brevene : List (Brev V)) (d : Brev V) (g : Gjelder → Bool) : Bool :=
  brevene.any fun b => decide (b.avsender = d.avsender) && b.utsagn.any fun
    | .frafaller nr g' => decide (nr = d.nr) && g g'
    | _ => false

/-- Totalentreprenøren sier hva de krever for posten nå. -/
def avgjoerKravet (p : Post) : Utsagn V → Bool
  | .krever q _ | .trekker q | .godtar q _ _ => decide (q = p)
  | .trekkerPaaberopelsen => true
  | _ => false

def avgjoerPaaberopelsen : Utsagn V → Bool
  | .paaberoper _ | .trekkerPaaberopelsen | .godtarAvslaget => true
  | _ => false

def finnDok (dok : List (Brev V)) (nr : BrevNr) (a : Part) : Option (Brev V) :=
  match dok.find? (fun d => decide (d.nr = nr)) with
  | some d => if d.avsender = a then some d else none
  | none => none

/-- Det registrerte kravet `nr` for posten, når byggherren kan svare på det (R7, V1). -/
def registrertKrav (R : Regler) (dok brevene : List (Brev V)) (nr : BrevNr) (p : Post) : Option (Krav V) :=
  match finnDok dok nr .te with
  | some d =>
    if R.bareGjeldendeKravBesvares &&
        (sagtNyere brevene d (avgjoerKravet p) || frafaltI brevene d (·.omfatter p)) then none
    else d.utsagn.findSome? fun
      | .krever q k => if q = p then some k else none
      | _ => none
  | none => none

def registrertPaaberopelse (R : Regler) (dok brevene : List (Brev V)) (nr : BrevNr) :
    Option (List Varsel) :=
  match finnDok dok nr .te with
  | some d =>
    if R.bareGjeldendeKravBesvares &&
        (sagtNyere brevene d avgjoerPaaberopelsen || frafaltI brevene d (fun _ => true)) then none
    else d.utsagn.findSome? fun
      | .paaberoper vs => some vs
      | _ => none
  | none => none

def avgjoerSvaret (p : Post) : Utsagn V → Bool
  | .svarer q _ _ => decide (q = p)
  | _ => false

def registrertSvar (dok brevene : List (Brev V)) (nr : BrevNr) (p : Post) : Option (Svar V) :=
  match finnDok dok nr .bh with
  | some d =>
    if sagtNyere brevene d (avgjoerSvaret p) || frafaltI brevene d (·.omfatter p) then none
    else d.utsagn.findSome? fun
      | .svarer q _ sv => if q = p then some sv else none
      | _ => none
  | none => none

/-- Det et brev kan vise til i de registrerte dokumentene. -/
structure Oppslag (V : Type) where
  krav : BrevNr → Post → Option (Krav V)
  paaberopelse : BrevNr → Option (List Varsel)
  svar : BrevNr → Post → Option (Svar V)

def oppslag (R : Regler) (dok brevene : List (Brev V)) : Oppslag V where
  krav nr p := if R.svaretTarInnKravet then registrertKrav R dok brevene nr p else none
  paaberopelse nr := if R.svaretTarInnKravet then registrertPaaberopelse R dok brevene nr else none
  svar nr p := if R.registrertSvarKanGodtas then registrertSvar dok brevene nr p else none

/-! ## Ett utsagn i et brev -/

def Stilling.trekk : Stilling V → Stilling V
  | .krevd nr k _ | .godtatt nr k _ _ | .trukket nr k => .trukket nr k
  | .ikkeKrevd => .ikkeKrevd

/-- Kravet med varslene fra det korte brevet (S15 A). -/
def medHenvisningen (x : PostTilstand V) (k : Krav V) : Krav V :=
  match x.henvist with
  | some vs => { k with varsler := vs }
  | none => k

/-- Kravet `k` i brevet eller dokumentet `nr`, med svaret `sv`. -/
def besvart (nr : BrevNr) (k : Krav V) (sv : Svar V) : PostTilstand V :=
  ⟨.krevd nr k (some sv), some (nr, k, sv), none⟩

/-- Byggherren svarer på kravet som står. Et trukket krav er trukket, og svaret er bare noe totalentreprenøren
kan godta (U-8037954883). -/
def besvarDetSomStaar (R : Regler) (x : PostTilstand V) (sv : Svar V) : PostTilstand V :=
  match x.stilling with
  | .ikkeKrevd => x
  | .krevd n k _ => besvart n (medHenvisningen x k) sv
  | .godtatt n k _ _ => if R.nyttSvarMaaGodtas then besvart n (medHenvisningen x k) sv
      else { x with sisteSvar := some (n, k, sv) }
  | .trukket n k => if R.trukketStaar then { x with sisteSvar := some (n, k, sv) } else besvart n k sv

/-- Byggherren svarer bare på varselet i det korte brevet, når kravet er ubesvart (S15 A). -/
def svarPaaHenvisningen (v : Varsel) (g : Gjelder) (p : Post) (x : PostTilstand V) : PostTilstand V :=
  match x.stilling, x.henvist with
  | .krevd nr k none, some vs =>
    if decide (v ∈ vs) && g.omfatter p then { x with stilling := .krevd nr { k with varsler := vs } none, henvist := none }
    else x
  | _, _ => x

def siPost (R : Regler) (A : Oppslag V) (nr : BrevNr) (p : Post) (x : PostTilstand V) (u : Utsagn V) :
    PostTilstand V :=
  match u with
  | .krever q k => if q = p then { x with stilling := .krevd nr k none, henvist := none } else x
  | .trekker q => if q = p then { x with stilling := x.stilling.trekk, henvist := none } else x
  | .trekkerPaaberopelsen =>
    if R.paaberopelsenTrekkerKravene then { x with stilling := x.stilling.trekk, henvist := none } else x
  | .godtar q paa t => if q = p then
      match paa with
      | none => match x.sisteSvar, x.stilling with
        | some (n, k, sv), _ => { x with stilling := .godtatt n k sv t, henvist := none }
        | none, .krevd n k none =>
          if R.godtaKreverSvar then x else { x with stilling := .godtatt n k ⟨[([], k.oppgjoer)]⟩ [[]] }
        | none, _ => x
      | some d => match A.svar d p, x.stilling with
        | some sv, .krevd n k _ => ⟨.godtatt n k sv t, some (n, k, sv), none⟩
        | _, _ => x
    else x
  | .viserTil q vs => if q = p then
      match x.stilling with
      | .krevd n k sv => if R.henvisningenVenter then { x with henvist := some vs }
          else { x with stilling := .krevd n { k with varsler := vs } sv }
      | .godtatt n k sv t => if R.henvisningenVenter then { x with henvist := some vs }
          else { x with stilling := .godtatt n { k with varsler := vs } sv t }
      | _ => x
    else x
  | .svarer q paa sv => if q = p then
      match paa with
      | some d => match A.krav d p with
        | some k => besvart d k sv
        | none => x
      | none => besvarDetSomStaar R x sv
    else x
  | .forSent v g | .iTide v g => svarPaaHenvisningen v g p x
  | _ => x

def siForhold (A : Oppslag V) (f : ForholdTilstand) (u : Utsagn V) : ForholdTilstand :=
  match u with
  | .paaberoper vs => { f with stilling := if f.frafalt then .godkjent else .ubesvart, varsler := vs }
  | .trekkerPaaberopelsen =>
    if f.stilling = .ikkePaaberopt then f else { f with stilling := .trukket }
  | .godtarAvslaget => if f.stilling = .avslaatt then { f with stilling := .enigeOmAvslaget } else f
  | .svarerForholdet paa sv =>
    let st := if sv = .avslaatt then .avslaatt else .godkjent
    let frafalt := decide (sv = .paaleggetFrafalt) || (f.frafalt && !decide (sv = .avslaatt))
    match paa with
    | none => ⟨if f.stilling = .trukket then .trukket else st, f.varsler, frafalt⟩
    | some d => match A.paaberopelse d with
      | none => f
      | some vs => ⟨st, vs, frafalt⟩
  | _ => f

def siVarsel (R : Regler) (v : Varsel) (p : Post) (st : Varselstilling) (u : Utsagn V) : Varselstilling :=
  match u with
  | .forSent w g => if w = v then
      if g.omfatter p then .aapen
      else if (st = .ikkeNevnt && R.resterendeUavklart) || !R.varseletPerPost then .uavklart else st
    else st
  | .iTide w g => if w = v ∧ g.omfatter p then .iTide else st
  | .godtarInnsigelsen w g => if w = v ∧ g.omfatter p ∧ st = .aapen then .godtatt else st
  | _ => st

def siAlt (R : Regler) (A : Oppslag V) (nr : BrevNr) (K : Kjerne V) (us : List (Utsagn V)) : Kjerne V where
  post p := us.foldl (siPost R A nr p) (K.post p)
  forhold := us.foldl (siForhold A) K.forhold
  varsel v p := us.foldl (siVarsel R v p) (K.varsel v p)

/-! ## Én hendelse til -/

def Sak.dok (s : Sak V) : List (Brev V) := s.dokumentene.map (·.brev)

def stegBrev (R : Regler) (s : Sak V) (b : Brev V) : Sak V :=
  { s with kjerne := siAlt R (oppslag R s.dok s.brevene) b.nr s.kjerne (b.egne R), brevene := s.brevene ++ [b] }

def steg (R : Regler) (s : Sak V) (h : Hendelse V) : Sak V :=
  if s.stengt.isSome && R.ordrenStenger then { s with etterOrdren := s.etterOrdren ++ [h] }
  else match h with
    | .brev b => stegBrev R s b
    | .dokument d => if R.bareBrevVirker then { s with dokumentene := s.dokumentene ++ [⟨d, s.brevene.length⟩] }
        else stegBrev R s d
    | .ordre paaPapir dager => if paaPapir && !R.papirordrenVirker then s else { s with stengt := some dager }

/-- Et forløp er hendelsene i den rekkefølgen brevene sendes og dokumentene registreres. -/
def kjoerFra (R : Regler) (s : Sak V) (h : List (Hendelse V)) : Sak V := h.foldl (steg R) s
def kjoer (R : Regler) (h : List (Hendelse V)) : Sak V := kjoerFra R tom h

/-! ## Merket -/

/-- Det et utsagn handler om. -/
inductive Emne | forholdet | post (p : Post) | varsel (v : Varsel) (p : Post)
deriving DecidableEq, Repr

def Utsagn.omhandler : Utsagn V → Emne → Bool
  | .krever q _, .post p | .trekker q, .post p | .godtar q _ _, .post p | .svarer q _ _, .post p => decide (q = p)
  | .trekkerPaaberopelsen, .post _ => true
  | .godtarInnsigelsen w g, .varsel v p | .forSent w g, .varsel v p | .iTide w g, .varsel v p =>
    decide (w = v) && g.omfatter p
  | .paaberoper _, .forholdet | .trekkerPaaberopelsen, .forholdet | .godtarAvslaget, .forholdet
  | .svarerForholdet _ _, .forholdet => true
  | _, _ => false

def Emne.i (g : Gjelder) : Emne → Bool
  | .forholdet => true
  | .post p | .varsel _ p => g.omfatter p

def Utsagn.erInnsigelse : Utsagn V → Bool | .forSent .. => true | _ => false
def Utsagn.erKrav : Utsagn V → Bool | .krever .. => true | _ => false
def Utsagn.erTrekk : Utsagn V → Bool | .trekker .. | .trekkerPaaberopelsen => true | _ => false

/-- Et brev med en eldre dato enn registreringen tar bort merket når det er nyere enn dokumentet (S1 A). En
innsigelse får merket likevel, og et trekk skjuler ikke et krav (S5, F8). -/
def nyereTeller (R : Regler) (u u' : Utsagn V) : Bool :=
  !(u.erInnsigelse && R.innsigelseAlltidMerket) && !(u.erKrav && u'.erTrekk && R.trekkSkjulerIkkeKravet)

/-- Avsenderen har fulgt opp det `u` i dokumentet sier om `e`: med et brev om det samme eller ved å frafalle
det etter registreringen, eller med et nyere brev før den. -/
def fulgtOpp (R : Regler) (brevene : List (Brev V)) (d : Dokument V) (u : Utsagn V) (e : Emne) : Bool :=
  ((brevene.drop d.foer).any fun b => decide (b.avsender = d.brev.avsender) && b.utsagn.any (·.omhandler e)) ||
  (R.frafalletVirker && frafaltI brevene d.brev (e.i ·)) ||
  sagtNyere brevene d.brev fun u' => u'.omhandler e && nyereTeller R u u'

/-- Motparten har svart på dokumentet i et brev, og svaret virket. -/
def besvartAvMotparten (R : Regler) (brevene : List (Brev V)) (d : Dokument V) (e : Emne) : Bool :=
  let A := oppslag R [d.brev] brevene
  brevene.any fun b => decide (b.avsender ≠ d.brev.avsender) && b.utsagn.any fun
    | .svarer p (some nr) _ => decide (nr = d.brev.nr) && decide (e = .post p) && (A.krav nr p).isSome
    | .svarerForholdet (some nr) _ => decide (nr = d.brev.nr) && decide (e = .forholdet) && (A.paaberopelse nr).isSome
    | .godtar p (some nr) _ => decide (nr = d.brev.nr) && decide (e = .post p) && (A.svar nr p).isSome
    | _ => false

/-- Innsigelsen er alt med i utfallet (T7). -/
def alleredeMed (K : Kjerne V) (u : Utsagn V) : Emne → Bool
  | .varsel v p => u.erInnsigelse && (K.varsel v p = .aapen || K.varsel v p = .godtatt)
  | _ => false

/-- Det `u` i dokumentet sier om `e`, har merket (R4). -/
def harMerket (R : Regler) (s : Sak V) (d : Dokument V) (u : Utsagn V) (e : Emne) : Bool :=
  R.merket && u.omhandler e && !fulgtOpp R s.brevene d u e && !besvartAvMotparten R s.brevene d e &&
    !alleredeMed s.kjerne u e

/-! ## Utfallet -/

def Stilling.kravet : Stilling V → Option (BrevNr × Krav V)
  | .krevd n k _ | .godtatt n k _ _ => some (n, k)
  | _ => none

/-- Varslene en post bygger på nå. -/
def bygger (K : Kjerne V) (p : Post) : List Varsel :=
  match (K.post p).stilling.kravet with
  | some (_, k) => k.varsler ++ K.forhold.varsler
  | none => []

/-- `tapt` er 0 kr eller 0 dager fordi en innsigelse er godtatt (A2), og er noe annet enn ubesvart. -/
inductive Resultat (V : Type) | gir (o : Oppgjoer V) | tapt
deriving DecidableEq, Repr

def sammeVarsler (a b : List Varsel) : Bool :=
  a.all (fun x => decide (x ∈ b)) && b.all (fun x => decide (x ∈ a))

def Oppgjoer.erForm : Oppgjoer V → Bool | .form _ => true | _ => false

/-- Det byggherren har oppgitt når nøyaktig varslene `g` kom for sent. En oppgjørsform gjelder uansett
(F17). -/
def Svar.finn (R : Regler) (sv : Svar V) (g : List Varsel) : Option (Oppgjoer V) :=
  (sv.beloep.find? fun b => sammeVarsler b.1 g || (R.formenGjelderUansett && b.2.erForm)).map (·.2)

/-- Kravet er tapt når innsigelsen er godtatt mot alle varslene posten bygger på etter en bestemmelse som gir
tap. Er bare noen av dem rammet, sier byggherren hvor stor delen er (C). -/
def erTapt (bygger godtatte : List Varsel) : Bool :=
  godtatte.any fun v => decide (v.punkt.foelge = .tapt) &&
    bygger.all fun w => !decide (w.punkt = v.punkt) || decide (w ∈ godtatte)

/-- Varslene for posten med stillingen `st`. En merknad etter 34.4 teller ikke. -/
def medStilling (R : Regler) (K : Kjerne V) (p : Post) (alle : List Varsel) (st : Varselstilling) : List Varsel :=
  (if R.bareDetSomBygger then bygger K p else alle).filter fun v =>
    decide (v.punkt.foelge ≠ .merknad) && decide (K.varsel v p = st)

def sammenfallet [DecidableEq V] (R : Regler) (st : Stilling V) (bygger godtatte : List Varsel) :
    Option (Resultat V) :=
  if erTapt bygger godtatte then some .tapt else
  match st with
  | .krevd _ k (some sv) => if sv.finn R godtatte = some k.oppgjoer then some (.gir k.oppgjoer) else none
  | .godtatt _ _ sv t => if t.any (sammeVarsler · godtatte) then (sv.finn R godtatte).map .gir else
      match sv.finn R godtatte with
      | some (.form n) => if R.formenGjelderUansett then some (.gir (.form n)) else none
      | _ => none
  | _ => none

structure Utfall (V : Type) where
  stilling : Stilling V
  forhold : Forhold
  aapne : List Varsel
  uavklarte : List Varsel
  godtatte : List Varsel
  /-- det partene har sagt det samme om, hvis forholdet gir rett og de åpne innsigelsene ikke fører fram -/
  sammenfall : Option (Resultat V)
deriving DecidableEq, Repr

/-- `alle` er alle varslene i saken, og brukes bare når regelen `bareDetSomBygger` er slått av. -/
def utfall [DecidableEq V] (R : Regler) (K : Kjerne V) (p : Post) (alle : List Varsel := []) : Utfall V where
  stilling := (K.post p).stilling
  forhold := K.forhold.stilling
  aapne := medStilling R K p alle .aapen
  uavklarte := medStilling R K p alle .uavklart
  godtatte := medStilling R K p alle .godtatt
  sammenfall := sammenfallet R (K.post p).stilling (bygger K p) (medStilling R K p alle .godtatt)

def Utfall.utenForutsetninger (u : Utfall V) : Bool :=
  decide (u.forhold = .godkjent) && u.aapne.isEmpty && u.uavklarte.isEmpty

/-- Beløpet eller dagene som er i sammenfall uten forutsetninger. -/
def Utfall.avklart (R : Regler) (u : Utfall V) : Option V :=
  if u.utenForutsetninger || !R.summenUtenForutsetninger then
    match u.sammenfall with
    | some (.gir (.sum v)) => some v
    | _ => none
  else none

/-- Summen gjelder bare vederlag. Dagene vises for hver frist og legges ikke sammen (F10). -/
def summen (R : Regler) (K : Kjerne Nat) (ps : List Post) : Nat :=
  ((ps.filter fun p => decide (p.slag = .vederlag)).filterMap fun p => (utfall R K p).avklart R).sum

/-- Dagene i en utsendt endringsordre. Bare den endrer fristen (R11). -/
def fristen (s : Sak V) (p : Post) : Option V :=
  (s.stengt.getD []).findSome? fun x => if x.1 = p then some x.2 else none

end Streng
