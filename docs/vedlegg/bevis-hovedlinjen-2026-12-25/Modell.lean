/-
Modellen av hovedlinjen (#3462). Definisjonene, uten bevis.

Kildene er forkortet slik:
  R1–R11        reglene for hovedlinjen, kommentar 8049952802
  S1, S2, …     svarene 25.12 på 1–8 (8059121703) og 9–12 (8059754080)
  U-<nummer>    et svar fra 24.12, med nummeret på kommentaren
  A1–A9, C      funnene i 8059235193
  N1–N6         funnene i 8059365325
  S13, S15, S16 svarene 25.12 på 13, 15 og 16 (8060428089 og 8060470111)
  V             et valg denne modellen gjør fordi kildene ikke sier det (README.md)
-/

namespace Hovedlinjen

/-! ## Reglene som kan slås av

Hvert felt er én regel. `fasit` har alle på. Prøvene i `Proever.lean` slår av én om gangen og viser
hvilken egenskap som faller. -/
structure Regler where
  /-- R3: et eldre dokument står ved siden av -/
  eldreVedSidenAv : Bool := true
  /-- R4: det som står ved siden av, får merket -/
  merket : Bool := true
  /-- R4, S1: en innsigelse får alltid merket -/
  innsigelseAlltidMerket : Bool := true
  /-- R3, C: et utsagn om et varsel vurderes for hver kravpost og frist -/
  varseletPerPost : Bool := true
  /-- C, U-8025553244 punkt 1: innsigelsen rammer det som bygger på varselet -/
  bareDetSomBygger : Bool := true
  /-- S9: et dokument uten klokkeslett fra samme dag står ved siden av -/
  ukjentVedSidenAv : Bool := true
  /-- U-8036089075 valg 2, U-8037954883: summen er uten forutsetninger -/
  summenUtenForutsetninger : Bool := true
  /-- R10: å godta er å godta et svar -/
  godtaKreverSvar : Bool := true
  /-- N1: et svar gjelder den versjonen av kravet det viser til -/
  svaretGjelderVersjonen : Bool := true
  /-- U-8048192342, S10: bare parten selv meddeler standpunktet sitt -/
  bareEgneUtsagn : Bool := true
  /-- U-8048192342: bare den som skrev brevet, tar bort merket -/
  bareEgneMerker : Bool := true
  /-- R5, R11: endringsordren stenger saken -/
  endringsordrenStenger : Bool := true
  /-- R2: brevene sorteres til det første brevet er sendt fra løsningen -/
  sorteresFoerStart : Bool := true
  /-- R10: et eldre krav vises med datoen når totalentreprenøren har godtatt etterpå -/
  visesMedDatoen : Bool := true
  /-- S15: en henvisning til et annet varsel gjelder først når byggherren har svart på den -/
  henvisningenVenter : Bool := true
  /-- R5: et nytt brev om det eldre tar bort merket -/
  avklaringVirker : Bool := true

def fasit : Regler := {}

/-! ## Partene, tiden og det brevene handler om -/

inductive Part | te | bh
deriving DecidableEq, Repr

/-- Dagen og klokkeslettet. Parten oppgir klokkeslettet når noe om det samme er fra samme dag (S13).
`none` er at det ikke er oppgitt. -/
structure Tid where
  dag : Nat
  klokke : Option Nat
deriving DecidableEq, Repr

/-- `a` er sikkert før `b`. Samme dag avgjør klokkeslettet. Er et av dem ikke oppgitt, er det ikke sikkert
(S9). -/
def Tid.eldre (a b : Tid) : Bool :=
  decide (a.dag < b.dag) ||
    (decide (a.dag = b.dag) && match a.klokke, b.klokke with
      | some x, some y => decide (x < y)
      | _, _ => false)

/-- Når noe er sagt. Er klokkeslettene like, som når krav, svar og godtakelse står i det samme
møtereferatet, avgjør `rang`: Svaret er etter kravet (S13), og godtakelsen er etter svaret (V3). -/
structure Tidspunkt where
  tid : Tid
  rang : Nat
deriving DecidableEq, Repr

def Tidspunkt.eldre (a b : Tidspunkt) : Bool :=
  a.tid.eldre b.tid || (decide (a.tid = b.tid) && a.tid.klokke.isSome && decide (a.rang < b.rang))

/-- En kravpost i vederlagskravet, eller en frist. Ingen regel før summene leser slaget (C). -/
inductive Slag | vederlag | frist
deriving DecidableEq, Repr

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
  | .p32_2 => .tapt
  | .p33_4 => .tapt
  | .p33_6_1 => .begrenset
  | .p33_6_2 => .tapt
  | .p34_1_2 => .tapt
  | .p34_1_3 => .begrenset
  | .p34_3_3 => .begrenset
  | .p34_4 => .merknad

/-- Et varsel gjelder én ting etter én bestemmelse (U-8025553244 punkt 6, S8 A, S11 A). To grunner,
to typer utgifter eller to bestemmelser i ett brev er to varsler med hvert sitt nummer. -/
structure Varsel where
  nr : Nat
  punkt : Punkt
deriving DecidableEq, Repr

/-- Hvordan en post gjøres opp. En godkjent oppgjørsform er ikke et beløp (A8). `V` er kroner eller
dager, og ingen regel før summene vet hva det er. -/
inductive Oppgjoer (V : Type) | sum (v : V) | form (nr : Nat)
deriving DecidableEq, Repr

abbrev BrevNr := Nat

/-- Én post i én versjon av kravet, med varslene den bygger på (A1, B7). Er kravet selv varselet, har
brevet et nytt varselsnummer. -/
structure Krav (V : Type) where
  oppgjoer : Oppgjoer V
  varsler : List Varsel
deriving DecidableEq, Repr

/-- Byggherrens svar på en post. `paa` er versjonen av kravet (N1). Hvert beløp har varslene det
forutsetter at kom for sent. Et svar uten beløp har en tom liste (A8). -/
structure Svar (V : Type) where
  paa : BrevNr
  beloep : List (List Varsel × Oppgjoer V)
deriving DecidableEq, Repr

/-- Hvilke poster en innsigelse gjelder (U-8025553244 punkt 1 og 2). -/
inductive Gjelder | alle | bare (ps : List Post) | alleUnntatt (ps : List Post)
deriving DecidableEq, Repr

inductive Utsagn (V : Type)
  -- totalentreprenøren
  | krever (p : Post) (k : Krav V)
  | trekker (p : Post)
  /-- godtar det siste svaret, med beløpene for de tilfellene som er nevnt (R10, U-8036089075 valg 1) -/
  | godtar (p : Post) (tilfeller : List (List Varsel))
  | godtarInnsigelsen (v : Varsel)
  | paaberoper (varsler : List Varsel)
  /-- viser i et kort brev til andre varsler for posten i kravet `paa`, uten en ny versjon (S15). `varsler`
  er alle varslene posten nå skal bygge på. -/
  | viserTil (p : Post) (paa : BrevNr) (varsler : List Varsel)
  | trekkerPaaberopelsen
  | godtarAvslaget
  -- byggherren
  | svarer (p : Post) (sv : Svar V)
  /-- har svart på varselet henvisningen gjelder. Er kravet besvart, har det samme brevet et nytt svar på
  posten (S15). -/
  | svarerPaaHenvisningen (p : Post)
  | innsigelse (v : Varsel) (g : Gjelder)
  | iTide (v : Varsel)
  | frafallerInnsigelsen (v : Varsel)
  | godkjennerForholdet
  | avslaarForholdet
  | frafallerPaalegget
deriving DecidableEq, Repr

def Utsagn.part {V} : Utsagn V → Part
  | .krever .. | .trekker .. | .godtar .. | .godtarInnsigelsen .. | .paaberoper ..
  | .viserTil .. | .trekkerPaaberopelsen | .godtarAvslaget => .te
  | _ => .bh

/-- Det utsagnet handler om. Hvert emne har sin egen rekke. -/
inductive Emne | forholdet | post (p : Post) | varsel (v : Varsel)
  /-- hvilke varsler posten bygger på (S15) -/
  | grunnlag (p : Post)
deriving DecidableEq, Repr

def Utsagn.emne {V} : Utsagn V → Emne
  | .krever p _ | .trekker p | .godtar p _ | .svarer p _ => .post p
  | .godtarInnsigelsen v | .innsigelse v _ | .iTide v | .frafallerInnsigelsen v => .varsel v
  | .viserTil p .. | .svarerPaaHenvisningen p => .grunnlag p
  | _ => .forholdet

/-- Rekkefølgen når klokkeslettene er like (S13). -/
def Utsagn.rang {V} : Utsagn V → Nat
  | .krever .. | .trekker .. | .paaberoper .. | .viserTil .. | .trekkerPaaberopelsen => 0
  | .godtar .. | .godtarInnsigelsen .. | .godtarAvslaget => 2
  | _ => 1

def Utsagn.erInnsigelse {V} : Utsagn V → Bool
  | .innsigelse .. => true
  | _ => false

inductive Del (V : Type)
  | sier (u : Utsagn V)
  /-- totalentreprenørens varsel, en opplysning med datoen de oppgir (R9) -/
  | varsler (v : Varsel)
  /-- det nye brevet viser til det eldre brevet: holder fast ved det eller frafaller det (R5, R6) -/
  | avklarer (nr : BrevNr)
  | endringsordre (dager : Nat)
deriving DecidableEq, Repr

/-- `sendt` er et brev fra løsningen. `registrert` er et dokument parten har registrert: en e-post, et
brev eller et møtereferat (S10). -/
inductive Kanal | sendt | registrert
deriving DecidableEq, Repr

structure Brev (V : Type) where
  nr : BrevNr
  avsender : Part
  kanal : Kanal
  tid : Tid
  deler : List (Del V)
deriving DecidableEq, Repr

/-- Når utsagnet `u` i brevet ble sagt. -/
def Brev.paa {V} (b : Brev V) (u : Utsagn V) : Tidspunkt := ⟨b.tid, u.rang⟩

/-! ## Saken -/

/-- Et utsagn i rekken. `unntatt` er postene det står ved siden av for, og er bare i bruk for utsagn
om et varsel. -/
structure Innslag (V : Type) where
  brev : BrevNr
  tid : Tidspunkt
  utsagn : Utsagn V
  unntatt : Post → Bool

/-- `poster` er tom når merket gjelder hele utsagnet, og ellers postene det gjelder for. -/
structure Merke (V : Type) where
  brev : BrevNr
  tid : Tid
  utsagn : Utsagn V
  poster : List Post
deriving DecidableEq, Repr

structure Sak (V : Type) where
  linje : Emne → List (Innslag V)
  /-- hver versjon av kravet, også en som står ved siden av -/
  krav : BrevNr → Post → Option (Krav V × Tid)
  /-- et brev er sendt fra løsningen (R2) -/
  startet : Bool
  /-- dagene i den utsendte endringsordren (R11) -/
  stengt : Option Nat
  merker : List (Merke V)
  /-- det som står ved siden av uten merke, fordi avsenderen har sagt noe nyere av en annen art om det
  samme (S1). Det er ikke erstattet, og vises med datoen (R10). -/
  medDatoen : List (Merke V)
  varsler : List (Varsel × Tid × BrevNr)
  poster : List Post
  /-- brev etter endringsordren, vist uten virkning (R5) -/
  etterEndringsordren : List (Brev V)

def tom {V} : Sak V where
  linje := fun _ => []
  krav := fun _ _ => none
  startet := false
  stengt := none
  merker := []
  medDatoen := []
  varsler := []
  poster := []
  etterEndringsordren := []

variable {V : Type}

/-! ## Rekken for ett emne -/

/-- Det siste i rekken som oppfyller `f`. -/
def siste (f : Innslag V → Bool) (l : List (Innslag V)) : Option (Innslag V) :=
  (l.filter f).getLast?

/-- `t` er sikkert nyere enn det siste i rekken. En tom rekke har ikke noe siste. -/
def nyereEnnSiste (R : Regler) (l : List (Innslag V)) (t : Tidspunkt) : Bool :=
  match l.getLast? with
  | none => true
  | some x => x.tid.eldre t || (!R.ukjentVedSidenAv && decide (x.tid.tid.dag = t.tid.dag))

def sammenlignbar (a b : Tidspunkt) : Bool := a.eldre b || b.eldre a

/-- Før det første brevet fra løsningen settes et dokument inn der datoen sier (R2). -/
def settInnSortert (x : Innslag V) : List (Innslag V) → List (Innslag V)
  | [] => [x]
  | y :: l => if x.tid.eldre y.tid then x :: y :: l else y :: settInnSortert x l

def settInn (R : Regler) (sortert : Bool) (l : List (Innslag V)) (x : Innslag V) : List (Innslag V) :=
  if sortert && R.sorteresFoerStart then settInnSortert x l else l ++ [x]

/-! ## Hva saken viser -/

def erKrav (x : Innslag V) : Bool := match x.utsagn with | .krever .. => true | _ => false
def erSvar (x : Innslag V) : Bool := match x.utsagn with | .svarer .. => true | _ => false
def erPaaberopelse (x : Innslag V) : Bool := match x.utsagn with | .paaberoper .. => true | _ => false
def fra (a : Part) (x : Innslag V) : Bool := decide (x.utsagn.part = a)

/-- Slagene av utsagn som erstatter hverandre: Et nytt utsagn tar plassen til det forrige av samme art, og
bare det. Hver art hører til én part. -/
inductive Art | krav | svar | godtakelse | omVarselet | godtattInnsigelse
  | paaberopelse | godtattAvslag | omForholdet | henvisning | svarPaaHenvisning
deriving DecidableEq, Repr

def Utsagn.art : Utsagn V → Art
  | .krever .. | .trekker .. => .krav
  | .godtar .. => .godtakelse
  | .godtarInnsigelsen .. => .godtattInnsigelse
  | .paaberoper .. | .trekkerPaaberopelsen => .paaberopelse
  | .godtarAvslaget => .godtattAvslag
  | .svarer .. => .svar
  | .viserTil .. => .henvisning
  | .svarerPaaHenvisningen .. => .svarPaaHenvisning
  | .innsigelse .. | .iTide .. | .frafallerInnsigelsen .. => .omVarselet
  | .godkjennerForholdet | .avslaarForholdet | .frafallerPaalegget => .omForholdet

/-- Det saken viser med datoen om et emne: det siste av hver art (R4, R7, R10). -/
def vises (l : List (Innslag V)) (a : Art) : Option (Innslag V) :=
  siste (fun x => decide (x.utsagn.art = a)) l

/-- Hva partene har sagt om en post. -/
inductive Stilling (V : Type)
  | ikkeKrevd
  | trukket
  | ubesvart (nr : BrevNr) (k : Krav V)
  /-- byggherren har svart på et krav som ikke er registrert -/
  | svarUtenKrav (sv : Svar V)
  | besvart (nr : BrevNr) (k : Krav V) (sv : Svar V)
  | godtatt (nr : BrevNr) (k : Krav V) (sv : Svar V) (tilfeller : List (List Varsel))
deriving DecidableEq, Repr

/-- Det siste kravet i rekken er ubesvart, hvis det ikke er trukket. -/
def ubesvartKrav (l : List (Innslag V)) : Stilling V :=
  match vises l .krav with
  | some ⟨nr, _, .krever _ k, _⟩ => .ubesvart nr k
  | some ⟨_, _, .trekker _, _⟩ => .trukket
  | _ => .ikkeKrevd

/-- Stillingen når det siste er svaret `sv`. Er kravet svaret viser til, sikkert eldre enn det siste
kravet, er det siste kravet ubesvart (N1). Ellers har byggherren svart på kravet, også når det sto ved
siden av (R7). -/
def stillingEtterSvar (R : Regler) (s : Sak V) (p : Post) (sv : Svar V) : Stilling V :=
  let l := s.linje (.post p)
  match siste erKrav l, s.krav sv.paa p with
  | none, none => .svarUtenKrav sv
  | none, some (k, _) => .besvart sv.paa k sv
  | some _, none => ubesvartKrav l
  | some x, some (k, t) =>
    if t.eldre x.tid.tid then
      if R.svaretGjelderVersjonen then ubesvartKrav l
      else match x.utsagn with
        | .krever _ k' => .besvart x.brev k' sv
        | _ => ubesvartKrav l
    else .besvart sv.paa k sv

/-- Hva saken viser om en post. Det siste i rekken avgjør. Et trukket eller frafalt krav er trukket til
totalentreprenøren krever på nytt eller godtar (U-8037954883). -/
def stilling (R : Regler) (s : Sak V) (p : Post) : Stilling V :=
  let l := s.linje (.post p)
  match l.getLast? with
  | none => .ikkeKrevd
  | some x => match x.utsagn with
    | .trekker _ => .trukket
    | .godtar _ t => match siste erSvar l with
      | some ⟨_, _, .svarer _ sv, _⟩ => match s.krav sv.paa p with
        | some (k, _) => .godtatt sv.paa k sv t
        | none => .svarUtenKrav sv
      | _ => if R.godtaKreverSvar then ubesvartKrav l else
          match ubesvartKrav l with
          | .ubesvart nr k => .godtatt nr k ⟨nr, [([], k.oppgjoer)]⟩ [[]]
          | st => st
    | .svarer _ sv => match siste (fra .te) l with
      | some ⟨_, _, .trekker _, _⟩ => .trukket
      | _ => stillingEtterSvar R s p sv
    | _ => ubesvartKrav l

/-- Kravet som står, med nummeret på brevet. -/
def Stilling.kravet : Stilling V → Option (BrevNr × Krav V)
  | .ubesvart n k | .besvart n k _ | .godtatt n k _ _ => some (n, k)
  | _ => none

inductive Forhold | ikkePaaberopt | ubesvart | godkjent | avslaatt | enigeOmAvslaget | trukket
deriving DecidableEq, Repr

/-- Hva partene har sagt om forholdet. Et frafalt pålegg gjelder også en ny påberopelse
(GR-U34 punkt 12). -/
def forholdet (l : List (Innslag V)) : Forhold :=
  match siste (fra .te) l with
  | some ⟨_, _, .trekkerPaaberopelsen, _⟩ => .trukket
  | _ => match siste (fra .bh) l with
    | some ⟨_, _, .frafallerPaalegget, _⟩ => .godkjent
    | bh => match l.getLast? with
      | none => .ikkePaaberopt
      | some x => match x.utsagn with
        | .godkjennerForholdet => .godkjent
        | .avslaarForholdet => .avslaatt
        | .godtarAvslaget => match bh with
          | some ⟨_, _, .avslaarForholdet, _⟩ => .enigeOmAvslaget
          | some ⟨_, _, .godkjennerForholdet, _⟩ => .godkjent
          | _ => .ubesvart
        | _ => .ubesvart

/-- Varslene påberopelsen bygger på (32.2). Alt i saken bygger på dem (A3). -/
def forholdsvarsler (l : List (Innslag V)) : List Varsel :=
  match siste erPaaberopelse l with
  | some ⟨_, _, .paaberoper vs, _⟩ => vs
  | _ => []

/-- Den siste henvisningen (først), og den siste byggherren har svart på (S15). -/
abbrev Henvisninger := Option (BrevNr × List Varsel) × Option (BrevNr × List Varsel)

def henvisningssteg (R : Regler) (h : Henvisninger) (x : Innslag V) : Henvisninger :=
  match x.utsagn with
  | .viserTil _ nr vs => (some (nr, vs), if R.henvisningenVenter then h.2 else some (nr, vs))
  | .svarerPaaHenvisningen _ => (h.1, h.1)
  | _ => h

def henvisningene (R : Regler) (l : List (Innslag V)) : Henvisninger :=
  l.foldl (henvisningssteg R) (none, none)

/-- Varslene posten `p` i kravet `k` bygger på: dem kravet sier, eller dem en besvart henvisning sier. En ny
versjon av kravet sier det på nytt (A1). -/
def kravetsVarsler (R : Regler) (s : Sak V) (p : Post) (nr : BrevNr) (k : Krav V) : List Varsel :=
  match (henvisningene R (s.linje (.grunnlag p))).2 with
  | some (nr', vs) => if nr' = nr then vs else k.varsler
  | none => k.varsler

/-- Varslene en post bygger på nå. -/
def bygger (R : Regler) (s : Sak V) (p : Post) : List Varsel :=
  match (stilling R s p).kravet with
  | some (nr, k) => kravetsVarsler R s p nr k ++ forholdsvarsler (s.linje .forholdet) ++
      if R.bareDetSomBygger then [] else s.varsler.map (·.1)
  | none => []

inductive Varselstilling | ingen | aapen | godtatt | uavklart
deriving DecidableEq, Repr

/-- `none`: byggherren må si det (U-8025553244 punkt 2, N2). -/
def Gjelder.rammer (g : Gjelder) (p : Post) : Option Bool :=
  match g with
  | .alle => some true
  | .bare ps => if p ∈ ps then some true else none
  | .alleUnntatt ps => some (decide (p ∉ ps))

/-- Hva partene har sagt om varselet `v`, for posten `p`. Innsigelsen står til byggherren frafaller den
eller sier at varselet kom i tide (N4), eller totalentreprenøren godtar den. -/
def varselstilling (l : List (Innslag V)) (v : Varsel) (p : Post) : Varselstilling :=
  let l' := l.filter (fun x => !x.unntatt p)
  if v.punkt.foelge = .merknad then .ingen else
  match siste (fra .bh) l' with
  | some ⟨_, _, .innsigelse _ g, _⟩ => match g.rammer p with
    | some false => .ingen
    | none => .uavklart
    | some true => match l'.getLast? with
      | some ⟨_, _, .godtarInnsigelsen _, _⟩ => .godtatt
      | _ => .aapen
  | _ => .ingen

/-- `tapt` er 0 kr eller 0 dager fordi en innsigelse er godtatt (A2), og er noe annet enn ubesvart. -/
inductive Resultat (V : Type) | gir (o : Oppgjoer V) | tapt
deriving DecidableEq, Repr

def sammeVarsler (a b : List Varsel) : Bool :=
  a.all (fun x => decide (x ∈ b)) && b.all (fun x => decide (x ∈ a))

/-- Beløpet byggherren har oppgitt når nøyaktig varslene `g` kom for sent. -/
def Svar.finn (sv : Svar V) (g : List Varsel) : Option (Oppgjoer V) :=
  (sv.beloep.find? (fun b => sammeVarsler b.1 g)).map (·.2)

/-- Kravet er tapt når innsigelsen er godtatt mot alle varslene posten bygger på etter en bestemmelse
som gir tap. Er bare noen av dem rammet, sier byggherren hvor stor delen er (C). -/
def erTapt (bygger godtatte : List Varsel) : Bool :=
  godtatte.any fun v => decide (v.punkt.foelge = .tapt) &&
    bygger.all fun w => !decide (w.punkt = v.punkt) || decide (w ∈ godtatte)

structure Utfall (V : Type) where
  stilling : Stilling V
  forhold : Forhold
  aapne : List Varsel
  uavklarte : List Varsel
  godtatte : List Varsel
  /-- Det partene har sagt det samme om, hvis forholdet gir rett og de åpne innsigelsene ikke fører
  fram. -/
  sammenfall : Option (Resultat V)
deriving DecidableEq, Repr

def medStilling (R : Regler) (s : Sak V) (p : Post) (st : Varselstilling) : List Varsel :=
  (bygger R s p).filter fun v => decide (varselstilling (s.linje (.varsel v)) v p = st)

def sammenfallet [DecidableEq V] (st : Stilling V) (bygger godtatte : List Varsel) : Option (Resultat V) :=
  if erTapt bygger godtatte then some .tapt else
  match st with
  | .besvart _ k sv => if sv.finn godtatte = some k.oppgjoer then some (.gir k.oppgjoer) else none
  | .godtatt _ _ sv t =>
    if t.any (sammeVarsler · godtatte) then (sv.finn godtatte).map .gir else none
  | _ => none

def utfall [DecidableEq V] (R : Regler) (s : Sak V) (p : Post) : Utfall V where
  stilling := stilling R s p
  forhold := forholdet (s.linje .forholdet)
  aapne := medStilling R s p .aapen
  uavklarte := medStilling R s p .uavklart
  godtatte := medStilling R s p .godtatt
  sammenfall := sammenfallet (stilling R s p) (bygger R s p) (medStilling R s p .godtatt)

def Utfall.utenForutsetninger (u : Utfall V) : Bool :=
  decide (u.forhold = .godkjent) && u.aapne.isEmpty && u.uavklarte.isEmpty

/-- Beløpet eller dagene som er med i summen. -/
def iSummen [DecidableEq V] (R : Regler) (s : Sak V) (p : Post) : Option V :=
  let u := utfall R s p
  if u.utenForutsetninger || !R.summenUtenForutsetninger then
    match u.sammenfall with
    | some (.gir (.sum v)) => some v
    | _ => none
  else none

/-- Summen i saken for ett slag. For frister er det dagene som ikke er i en endringsordre ennå. -/
def summen (R : Regler) (s : Sak Nat) (slag : Slag) : Nat :=
  ((s.poster.filter (fun p => decide (p.slag = slag))).filterMap (iSummen R s)).sum

/-- Bare en utsendt endringsordre endrer fristen (R11). -/
def fristen (s : Sak V) : Nat := s.stengt.getD 0

/-! ## Ett brev til -/

def Brev.sendt (b : Brev V) : Bool := decide (b.kanal = .sendt)

/-- Totalentreprenøren har avsluttet saken, og kravet er ikke sikkert nyere (S5). -/
def foerAvslutningen (s : Sak V) (t : Tidspunkt) (u : Utsagn V) : Bool :=
  match u with
  | .krever .. => match (s.linje .forholdet).getLast? with
    | some ⟨_, t', .godtarAvslaget, _⟩ | some ⟨_, t', .trekkerPaaberopelsen, _⟩ => !t'.eldre t
    | _ => false
  | _ => false

/-- Et dokument om hva posten bygger på, må også være nyere enn det siste om posten (R3). -/
def nyereOmPosten (R : Regler) (s : Sak V) (b : Brev V) (u : Utsagn V) : Bool :=
  match u.emne with
  | .grunnlag p => nyereEnnSiste R (s.linje (.post p)) (b.paa u)
  | _ => true

/-- Går utsagnet inn i rekken (R2, R3)? Et brev fra løsningen gjør alltid det. Et registrert dokument
gjør det når det er sikkert nyere enn det siste om det samme, og før det første brevet fra løsningen når
rekkefølgen er sikker. -/
def gaarInn (R : Regler) (s : Sak V) (b : Brev V) (u : Utsagn V) : Bool :=
  b.sendt || !R.eldreVedSidenAv ||
    if s.startet then nyereEnnSiste R (s.linje u.emne) (b.paa u) && !foerAvslutningen s (b.paa u) u &&
        nyereOmPosten R s b u
    else (s.linje u.emne).all (fun x => sammenlignbar x.tid (b.paa u))

/-- Postene et utsagn om varselet `v` står ved siden av for: de som bygger på det, og der noen har sagt
noe som ikke er sikkert eldre (R3, C). -/
def unntattFor (R : Regler) (s : Sak V) (b : Brev V) (u : Utsagn V) (p : Post) : Bool :=
  match u.emne with
  | .varsel v => R.varseletPerPost && !b.sendt && s.startet && decide (v ∈ bygger R s p) &&
      !nyereEnnSiste R (s.linje (.post p)) (b.paa u)
  | _ => false

def egetUtsagn (R : Regler) (b : Brev V) (u : Utsagn V) : Bool :=
  decide (u.part = b.avsender) || !R.bareEgneUtsagn

def innslagFor (R : Regler) (s : Sak V) (b : Brev V) (e : Emne) : Del V → Option (Innslag V)
  | .sier u =>
    if decide (u.emne = e) && egetUtsagn R b u && gaarInn R s b u then
      some ⟨b.nr, b.paa u, u, unntattFor R s b u⟩ else none
  | _ => none

def nyLinje (R : Regler) (s : Sak V) (b : Brev V) (e : Emne) : List (Innslag V) :=
  (b.deler.filterMap (innslagFor R s b e)).foldl (settInn R (!s.startet && !b.sendt)) (s.linje e)

/-- Den som skrev brevet, har alt sagt noe sikkert nyere om det samme (S1). -/
def harSagtNyere (s : Sak V) (b : Brev V) (u : Utsagn V) : Bool :=
  (s.linje u.emne).any fun x => decide (x.utsagn.part = u.part) && (b.paa u).eldre x.tid

def merkeFor (R : Regler) (s : Sak V) (b : Brev V) : Del V → Option (Merke V)
  | .sier u =>
    if !egetUtsagn R b u || !R.merket then none
    else if gaarInn R s b u then
      match s.poster.filter (unntattFor R s b u) with
      | [] => none
      | ps => some ⟨b.nr, b.tid, u, ps⟩
    else if harSagtNyere s b u && !(u.erInnsigelse && R.innsigelseAlltidMerket) then none
    else some ⟨b.nr, b.tid, u, []⟩
  | _ => none

/-- Det nyere er av samme art, og erstatter derfor det eldre. -/
def harSagtDetSammeNyere (s : Sak V) (b : Brev V) (u : Utsagn V) : Bool :=
  (s.linje u.emne).any fun x => decide (x.utsagn.art = u.art) && (b.paa u).eldre x.tid

/-- Et utsagn uten merke som ikke er erstattet, vises med datoen (R10). -/
def datoFor (R : Regler) (s : Sak V) (b : Brev V) : Del V → Option (Merke V)
  | .sier u =>
    if R.visesMedDatoen && egetUtsagn R b u && !gaarInn R s b u && harSagtNyere s b u &&
      !(u.erInnsigelse && R.innsigelseAlltidMerket) && !harSagtDetSammeNyere s b u then
      some ⟨b.nr, b.tid, u, []⟩ else none
  | _ => none

/-- Brevet `b` viser til det eldre brevet (R5, R6). -/
def avklarer (R : Regler) (b : Brev V) (m : Merke V) : Bool :=
  R.avklaringVirker && (decide (m.utsagn.part = b.avsender) || !R.bareEgneMerker) &&
    (b.sendt || m.tid.eldre b.tid) && b.deler.any fun
      | .avklarer nr => decide (nr = m.brev)
      | _ => false

/-- Brevet `b` sier noe nyere om det samme, fra den samme parten (S1, S4). En innsigelse må avklares
uttrykkelig. -/
def erstatter (R : Regler) (s : Sak V) (b : Brev V) (m : Merke V) : Bool :=
  !(m.utsagn.erInnsigelse && R.innsigelseAlltidMerket) && (b.sendt || m.tid.eldre b.tid) &&
    b.deler.any fun
      | .sier u => decide (u.emne = m.utsagn.emne) && egetUtsagn R b u && gaarInn R s b u &&
          (decide (u.part = m.utsagn.part) || !R.bareEgneMerker)
      | _ => false

/-- Det nye er av samme art. -/
def erstatterMedDetSamme (R : Regler) (s : Sak V) (b : Brev V) (m : Merke V) : Bool :=
  b.deler.any fun
    | .sier u => decide (u.emne = m.utsagn.emne) && egetUtsagn R b u && gaarInn R s b u &&
        decide (u.art = m.utsagn.art)
    | _ => false

/-- Byggherren svarer på et eldre krav (R7). -/
def besvarer (R : Regler) (s : Sak V) (b : Brev V) (m : Merke V) : Bool :=
  match m.utsagn with
  | .krever p _ => b.deler.any fun
      | .sier (.svarer q sv) => decide (q = p) && decide (sv.paa = m.brev) &&
          egetUtsagn R b (.svarer q sv) && gaarInn R s b (.svarer q sv)
      | _ => false
  | _ => false

def nyeMerker (R : Regler) (s : Sak V) (b : Brev V) : List (Merke V) :=
  s.merker.filter (fun m => !avklarer R b m && !erstatter R s b m && !besvarer R s b m) ++
    b.deler.filterMap (merkeFor R s b)

/-- Mister et utsagn merket fordi avsenderen sier noe av en annen art, vises det med datoen (R10). -/
def nyeMedDatoen (R : Regler) (s : Sak V) (b : Brev V) : List (Merke V) :=
  s.medDatoen ++
    s.merker.filter (fun m => R.visesMedDatoen && erstatter R s b m && !erstatterMedDetSamme R s b m &&
      !avklarer R b m && !besvarer R s b m) ++
    b.deler.filterMap (datoFor R s b)

def kravI (R : Regler) (b : Brev V) (p : Post) : Option (Krav V × Tid) :=
  b.deler.findSome? fun
    | .sier (.krever q k) => if q = p ∧ egetUtsagn R b (.krever q k) then some (k, b.tid) else none
    | _ => none

def postene (b : Brev V) : List Post :=
  b.deler.filterMap fun
    | .sier u => match u.emne with | .post p | .grunnlag p => some p | _ => none
    | _ => none

def leggTil (ps qs : List Post) : List Post :=
  qs.foldl (fun l p => if p ∈ l then l else l ++ [p]) ps

def ordreI (b : Brev V) : Option Nat :=
  if b.avsender = .bh ∧ b.sendt then
    b.deler.findSome? fun | .endringsordre d => some d | _ => none
  else none

def varslene (b : Brev V) : List (Varsel × Tid × BrevNr) :=
  if b.avsender = .te then
    b.deler.filterMap fun | .varsler v => some (v, b.tid, b.nr) | _ => none
  else []

def steg (R : Regler) (s : Sak V) (b : Brev V) : Sak V :=
  if s.stengt.isSome && R.endringsordrenStenger then
    { s with etterEndringsordren := s.etterEndringsordren ++ [b] }
  else
    { linje := nyLinje R s b
      krav := fun nr p => if nr = b.nr then (kravI R b p).orElse (fun _ => s.krav nr p) else s.krav nr p
      startet := s.startet || b.sendt
      stengt := (ordreI b).orElse (fun _ => s.stengt)
      merker := nyeMerker R s b
      medDatoen := nyeMedDatoen R s b
      varsler := s.varsler ++ varslene b
      poster := leggTil s.poster (postene b)
      etterEndringsordren := s.etterEndringsordren }

/-- Et forløp er brevene i den rekkefølgen de sendes og registreres. -/
def kjoerFra (R : Regler) (s : Sak V) (h : List (Brev V)) : Sak V := h.foldl (steg R) s

def kjoer (R : Regler) (h : List (Brev V)) : Sak V := kjoerFra R tom h

end Hovedlinjen
