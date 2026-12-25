/-
Modellen med standpunkter (#3462, #3498 del A). Definisjonene, uten bevis.

Et brev har flere standpunkter. Hvert gjelder én ting og endrer bare det. Alt i brevet virker samtidig. Et brev som
ikke er gyldig, avvises. Et registrert dokument endrer aldri utfallet, men den andre parten kan svare på det i et brev.

Kildene er forkortet slik:
  Q1–Q7        regelen «hvert standpunkt for seg» i bestillingen, kommentar 8062134790
  U1–U25       «Avgjort fra kildene» samme sted
  S1, S5, …    svarene fra oppdragsgiver 25.12, med nummeret på spørsmålet
  B            begge parter kan svare på det den andre har registrert (8061262138, rettet i 8061748988)
  K-<nummer>   et svar fra 24.12, med nummeret på kommentaren
  A1–A9, N1–N6, F1–F17, T1–T11   funnene i 8059235193, 8059365325 og 8060780872
  V1, V2, …    et valg kildene ikke avgjør (README.md)
-/

namespace Standpunkt

/-- Dagen. Klokkeslettet oppgis ikke (S26 B). -/
abbrev Tid := Nat
/-- Nummeret på et brev eller et registrert dokument. -/
abbrev Nr := Nat

/-- Hvert felt er én regel. `Proever.lean` slår av én om gangen. -/
structure Regler where
  /-- S23 A: et registrert dokument endrer ikke utfallet -/
  bareBrevVirker : Bool := true
  /-- S17 A: en endringsordre på papir virker som en utsendt -/
  papirordrenVirker : Bool := true
  /-- S27 A: endringsordren stenger saken -/
  ordrenStenger : Bool := true
  /-- et brev som ikke er gyldig, avvises og endrer ingenting -/
  ugyldigAvvises : Bool := true
  /-- S9–S12, U3: en part sender og registrerer bare det de selv har sagt -/
  bareEgneUtsagn : Bool := true
  /-- Q6: to standpunkter om det samme i ett brev motsier hverandre, og brevet er ikke gyldig -/
  motstridAvvises : Bool := true
  /-- Q6: alt i ett brev virker samtidig -/
  samtidig : Bool := true
  /-- B, S29 A: bare det avsenderen ikke har gått fra i et brev, kan besvares eller godtas -/
  bareDetSomGjelder : Bool := true
  /-- U1, U2, N1: et svar gjelder versjonen det viser til -/
  svaretGjelderVersjonen : Bool := true
  /-- V2: et eldre krav byggherren svarer på, erstatter ikke det nyere kravet -/
  nyesteKravStaar : Bool := true
  /-- K-8049635843: å godta er å godta det siste svaret, eller et registrert svar (S29 A) -/
  bareSisteSvar : Bool := true
  /-- S21 B: et nytt svar må godtas på nytt -/
  nyttSvarMaaGodtas : Bool := true
  /-- Q3: innsigelsene i dokumentet følger med når svaret i det godtas -/
  innsigelsenFoelgerBeloepet : Bool := true
  /-- Q3, U17: en åpen innsigelse er en forutsetning -/
  innsigelsenErForutsetning : Bool := true
  /-- Q3, VS-U88 punkt 16 og 17: «fremdriften ble ikke hindret» er en forutsetning -/
  hindringenErForutsetning : Bool := true
  /-- Q3, K-8037954883: beløpet gjelder hvis forholdet gir rett -/
  forholdetErForutsetning : Bool := true
  /-- Q4: kravpostene innsigelsen ikke gjelder, er uendret -/
  andreErUendret : Bool := true
  /-- Q4, K-8025553244 punkt 2: gjaldt innsigelsen bare noen, må byggherren svare for hver ny kravpost -/
  nyeMaaAvklares : Bool := true
  /-- S15 A, U9: et annet varsel gjelder først når byggherren har svart på det -/
  henvisningenVenter : Bool := true
  /-- N5, U11: et varsel som ikke sier hva det gjelder, kan ikke byttes til -/
  grunnenMaaSies : Bool := true
  /-- S15 A: er kravposten besvart, står en ny innsigelse i et nytt svar på den -/
  innsigelseMedSvar : Bool := true
  /-- S30: A er `true`. Et kort brev er nok for å frafalle. B er `false`. Ikke besvart av oppdragsgiver -/
  frafallAlene : Bool := true
  /-- A2, U12: er innsigelsen godtatt, er kravet tapt, men bare når byggherren har svart for den versjonen -/
  taptKreverSvar : Bool := true
  /-- A4, U25: et varsel etter 34.1.3, 34.3.3 eller 34.4 kan også være varselet etter 34.1.2 -/
  annetVarselKanBrukes : Bool := true
  /-- F17: en oppgjørsform gjelder uansett hvilke varsler som kom for sent -/
  formenGjelderUansett : Bool := true
  /-- U23, VS-U137 punkt 2: etter 33.6.1 er hver versjon et nytt varsel -/
  hverVersjonErEtVarsel : Bool := true
  /-- U24, VS-U88 punkt 6: ingen innsigelse etter 33.6.1 når kravet svarte på forespørselen etter 33.6.2 -/
  sperren : Bool := true
  /-- A7, U14–U16: trekkes påberopelsen, er alle kravene trukket, og de må sendes på nytt -/
  paaberopelsenTrekkerKravene : Bool := true
  /-- K-8037954883: et trukket krav er trukket, også når byggherren svarer på det -/
  trukketStaar : Bool := true
  /-- R4: et dokument som ikke er fulgt opp, får merket -/
  merket : Bool := true
  /-- U5, T7: en innsigelse som alt er med i utfallet, får ikke merket og kan ikke frafalles i dokumentet -/
  medErMed : Bool := true
  /-- S27 A: merkene er borte når endringsordren er sendt -/
  ordrenTarBortMerkene : Bool := true
  /-- Q5, U6: å frafalle ett standpunkt i et dokument tar bort merket for det -/
  frafalletVirker : Bool := true

/-- Reglene, med spørsmål 30 besvart med A (`true`) eller B (`false`). -/
def fasit (sp30A : Bool := true) : Regler := { frafallAlene := sp30A }

/-! ## Partene og det de skriver om -/

/-- Totalentreprenøren og byggherren. -/
inductive Part | te | bh
deriving DecidableEq, Repr

inductive Slag | vederlag | frist
deriving DecidableEq, Repr

/-- En kravpost i vederlagskravet, eller dagene for én frist. -/
structure Post where
  slag : Slag
  nr : Nat
deriving DecidableEq, Repr

/-- Bestemmelsene i NS 8407 som krever varsel fra totalentreprenøren. -/
inductive Punkt | p32_2 | p33_4 | p33_6_1 | p33_6_2 | p34_1_2 | p34_1_3 | p34_3_3 | p34_4
deriving DecidableEq, Repr

/-- Følgen når varselet kom for sent, hvis innsigelsen fører fram. 34.4 er bare en merknad (K-8024895591). -/
inductive Foelge | tapt | begrenset | merknad
deriving DecidableEq, Repr

def Punkt.foelge : Punkt → Foelge
  | .p32_2 | .p33_4 | .p33_6_2 | .p34_1_2 => .tapt
  | .p33_6_1 | .p34_1_3 | .p34_3_3 => .begrenset
  | .p34_4 => .merknad

/-- Et varsel gjelder én ting etter én bestemmelse (S8 A). `grunn` er at varselet sier hva det gjelder (N5). -/
structure Varsel where
  nr : Nat
  punkt : Punkt
  grunn : Bool
deriving DecidableEq, Repr

/-- Det byggherren kan gjøre gjeldende mot et beløp eller dager, i tillegg til at forholdet ikke gir rett. -/
inductive Innsigelse
  | forSent (v : Varsel)
  /-- fremdriften ble ikke hindret (33.1, VS-U88 punkt 16 og 17) -/
  | ikkeHindret
deriving DecidableEq, Repr

/-- Tilfellet der nøyaktig disse innsigelsene fører fram. `[]` er at varslene kom i tide og fremdriften ble hindret. -/
abbrev Tilfelle := List Innsigelse

/-- `V` er kroner eller dager. En oppgjørsform er ikke et beløp (A8). -/
inductive Oppgjoer (V : Type) | sum (v : V) | form (nr : Nat)
deriving DecidableEq, Repr

/-- Én kravpost i én versjon av kravet, med varslene den bygger på (A1). -/
structure Krav (V : Type) where
  oppgjoer : Oppgjoer V
  varsler : List Varsel
deriving DecidableEq, Repr

/-- Byggherrens svar på én kravpost: ett standpunkt med alle beløpene, hvert med tilfellet det gjelder (Q2). -/
structure Svar (V : Type) where
  beloep : List (Tilfelle × Oppgjoer V)
deriving DecidableEq, Repr

/-- Kravpostene et standpunkt om et varsel gjelder. `alle` gjelder også nye (Q4). -/
inductive Gjelder | alle | bare (ps : List Post)
deriving DecidableEq, Repr

def Gjelder.omfatter : Gjelder → Post → Bool
  | .alle, _ => true
  | .bare ps, p => decide (p ∈ ps)

inductive OmForholdet | godkjent | avslaatt | paaleggetFrafalt
deriving DecidableEq, Repr

/-- Et standpunkt i et dokument, slik parten angir det når det frafalles (Q5). -/
inductive Om | forholdet | post (p : Post) | varsel (v : Varsel) (g : Gjelder)
deriving DecidableEq, Repr

inductive Utsagn (V : Type)
  -- totalentreprenøren
  | krever (p : Post) (k : Krav V)
  | trekker (p : Post)
  /-- godtar beløpene for tilfellene `ts` i svaret `svar`: det siste svaret, eller et registrert svar (S29 A).
  `medgir` er at de er enige i at fremdriften ikke ble hindret -/
  | godtar (p : Post) (svar : Nr) (ts : List Tilfelle) (medgir : Bool)
  /-- godtar innsigelsen som står, eller det byggherren sier om varselet i dokumentet `paa` -/
  | godtarOmVarselet (v : Varsel) (g : Gjelder) (paa : Option Nr)
  /-- et kort brev om at kravposten bygger på disse varslene (S15 A) -/
  | viserTil (p : Post) (vs : List Varsel)
  /-- et varsel, som er en opplysning (R9) -/
  | varsler (v : Varsel)
  | paaberoper (vs : List Varsel)
  | trekkerPaaberopelsen
  /-- godtar avslaget som står, eller det byggherren sier om forholdet i dokumentet `paa` -/
  | godtarOmForholdet (paa : Option Nr)
  /-- svarer på forespørselen med en begrunnelse uten dager (33.6.2 andre ledd bokstav b) -/
  | begrunner
  -- byggherren
  /-- svarer på versjonen `krav`: et brev, eller et krav totalentreprenøren har registrert (B, N1) -/
  | svarer (p : Post) (krav : Nr) (sv : Svar V)
  | forSent (v : Varsel) (g : Gjelder)
  /-- varselet kom i tide, eller innsigelsen er frafalt (N4) -/
  | iTide (v : Varsel) (g : Gjelder)
  /-- svarer på påberopelsen som står, eller på den i dokumentet `paa` -/
  | svarerForholdet (paa : Option Nr) (sv : OmForholdet)
  /-- godtar trekket i dokumentet: av kravposten, eller av påberopelsen -/
  | godtarTrekket (dok : Nr) (p : Option Post)
  /-- ber om at dagene spesifiseres (33.6.2) -/
  | sporOmDager
  -- begge
  /-- frafaller det de selv sier om `om` i dokumentet -/
  | frafaller (dok : Nr) (om : Om)
deriving DecidableEq, Repr

/-- Den som kan si det. -/
def Utsagn.part {V} : Utsagn V → Option Part
  | .frafaller .. => none
  | .svarer .. | .forSent .. | .iTide .. | .svarerForholdet .. | .godtarTrekket .. | .sporOmDager => some .bh
  | _ => some .te

/-- Et brev, eller et registrert dokument (S10 A). `tid` er dagen det ble sendt, ikke da det ble registrert. -/
structure Brev (V : Type) where
  nr : Nr
  avsender : Part
  tid : Tid
  utsagn : List (Utsagn V)
deriving DecidableEq, Repr

inductive Hendelse (V : Type)
  | brev (b : Brev V)
  | dokument (d : Brev V)
  /-- byggherrens endringsordre, med dagene for hver frist (F10). Er den sendt på papir, er den registrert i skjemaet
  for ny endringsordre (S17 A) -/
  | ordre (paaPapir : Bool) (dager : List (Post × V))
deriving DecidableEq, Repr

variable {V : Type}

/-! ## Det et standpunkt gjelder (Q1) -/

inductive Emne
  | forholdet
  /-- kravet og svaret på det -/
  | post (p : Post)
  /-- hvilke varsler kravposten bygger på -/
  | varslene (p : Post)
  /-- om varselet kom i tide, for kravposten -/
  | varsel (v : Varsel) (p : Post)
  | forespoerselen
deriving DecidableEq, Repr

def Utsagn.gjelder : Utsagn V → Emne → Bool
  | .krever q _, .post p | .krever q _, .varslene p | .trekker q, .post p | .trekker q, .varslene p
  | .godtar q _ _ _, .post p | .svarer q _ _, .post p | .viserTil q _, .varslene p
  | .godtarTrekket _ (some q), .post p | .godtarTrekket _ (some q), .varslene p => decide (q = p)
  | .trekkerPaaberopelsen, .forholdet | .trekkerPaaberopelsen, .post _ | .trekkerPaaberopelsen, .varslene _
  | .godtarTrekket _ none, .forholdet | .godtarTrekket _ none, .post _ | .godtarTrekket _ none, .varslene _ => true
  | .godtarOmVarselet w g _, .varsel v p | .forSent w g, .varsel v p | .iTide w g, .varsel v p =>
    decide (w = v) && g.omfatter p
  | .paaberoper _, .forholdet | .godtarOmForholdet _, .forholdet | .svarerForholdet _ _, .forholdet => true
  | .sporOmDager, .forespoerselen | .begrunner, .forespoerselen => true
  | _, _ => false

def Om.treffer : Om → Emne → Bool
  | .forholdet, .forholdet => true
  | .post q, .post p | .post q, .varslene p => decide (q = p)
  | .varsel w g, .varsel v p => decide (w = v) && g.omfatter p
  | _, _ => false

/-- Emner som er nok til å se om to utsagn gjelder det samme. -/
def Utsagn.proeves : Utsagn V → List Emne
  | .krever p _ | .trekker p | .godtarTrekket _ (some p) => [.post p, .varslene p]
  | .godtar p _ _ _ | .svarer p _ _ => [.post p]
  | .viserTil p _ => [.varslene p]
  | .godtarOmVarselet v .alle _ | .forSent v .alle | .iTide v .alle => [.varsel v ⟨.vederlag, 0⟩]
  | .godtarOmVarselet v (.bare ps) _ | .forSent v (.bare ps) | .iTide v (.bare ps) => ps.map (.varsel v)
  | .paaberoper _ | .godtarOmForholdet _ | .svarerForholdet _ _ | .trekkerPaaberopelsen | .godtarTrekket _ none =>
    [.forholdet]
  | .sporOmDager | .begrunner => [.forespoerselen]
  | .varsler _ | .frafaller _ _ => []

/-- De to utsagnene gjelder det samme. -/
def Utsagn.moeter (u w : Utsagn V) : Bool := (u.proeves ++ w.proeves).any fun e => u.gjelder e && w.gjelder e

def utenMotstrid : List (Utsagn V) → Bool
  | [] => true
  | u :: us => us.all (fun w => !u.moeter w) && utenMotstrid us

/-- Det brevet sier om `e`. I et gyldig brev er det høyst ett. -/
def Brev.sier (b : Brev V) (e : Emne) : Option (Utsagn V) := b.utsagn.find? (·.gjelder e)

/-- Bare egne utsagn, og ingen motstrid. Det gjelder også et dokument som registreres (U3). -/
def Brev.velformet (R : Regler) (b : Brev V) : Bool :=
  (!R.bareEgneUtsagn || b.utsagn.all fun u => u.part = none || u.part = some b.avsender) &&
  (!R.motstridAvvises || utenMotstrid b.utsagn)

/-! ## Tilstanden -/

/-- En versjon av kravet, med svarene byggherren har gitt på den, det nyeste først. -/
structure Versjon (V : Type) where
  nr : Nr
  tid : Tid
  krav : Krav V
  /-- dagene er svaret på forespørselen etter 33.6.2 (U24) -/
  vernet : Bool
  svar : List (Nr × Svar V)
deriving DecidableEq, Repr

/-- Det siste svaret, og versjonen det gjelder. Det er dette totalentreprenøren kan godta. -/
structure SisteSvar (V : Type) where
  versjon : Nr
  nr : Nr
  sv : Svar V
deriving DecidableEq, Repr

structure Godtakelse where
  tilfeller : List Tilfelle
  medgir : Bool
deriving DecidableEq, Repr

/-- Et kort brev byggherren ikke har svart på: varslene, og de av dem som er nye for kravposten (S15 A). -/
structure Henvisning where
  varsler : List Varsel
  nye : List Varsel
deriving DecidableEq, Repr

structure PostTilstand (V : Type) where
  /-- den nyeste først -/
  versjoner : List (Versjon V) := []
  siste : Option (SisteSvar V) := none
  /-- det siste svaret er godtatt -/
  godtatt : Option Godtakelse := none
  /-- dagen kravet ble trukket, når det er trukket -/
  trukket : Option Tid := none
  henvist : Option Henvisning := none
deriving DecidableEq, Repr

inductive Forhold
  | ikkePaaberopt | ubesvart | godkjent | avslaatt | enigeOmAvslaget | trukket
  /-- forholdet er selv en endringsordre. Ingen svarer på det (U20) -/
  | endringsordre
deriving DecidableEq, Repr

structure ForholdTilstand where
  stilling : Forhold := .ikkePaaberopt
  /-- varslene påberopelsen bygger på (32.2). Alt i saken bygger på dem (A3) -/
  varsler : List Varsel := []
  /-- pålegget er frafalt, og da er også en ny påberopelse godkjent (T2) -/
  frafalt : Bool := false
  /-- dagen påberopelsen sist ble trukket -/
  trukket : Option Tid := none
deriving DecidableEq, Repr

/-- Det byggherren har sagt om et varsel for én kravpost. `mot` er versjonen av kravet som sto da de sa det. -/
inductive Varselstilling
  /-- ikke en innsigelse (N6) -/
  | ikkeNevnt
  /-- byggherren må si om innsigelsen gjelder denne kravposten (Q4) -/
  | uavklart
  | aapen (mot : Option Nr)
  | godtatt (mot : Option Nr)
  | iTide
deriving DecidableEq, Repr

def Varselstilling.erInnsigelse : Varselstilling → Bool
  | .aapen _ | .godtatt _ => true
  | _ => false

inductive Forespoersel | ingen | sendt | besvart
deriving DecidableEq, Repr

/-- Alt utfallet regnes ut av. -/
structure Kjerne (V : Type) where
  post : Post → PostTilstand V
  forhold : ForholdTilstand
  varsel : Varsel → Post → Varselstilling
  forespoersel : Forespoersel

/-- Et registrert dokument, og hvor mange brev som var sendt da det ble registrert. -/
structure Dokument (V : Type) where
  brev : Brev V
  foer : Nat
deriving DecidableEq, Repr

structure Sak (V : Type) where
  kjerne : Kjerne V
  /-- de gyldige brevene -/
  brevene : List (Brev V)
  dokumentene : List (Dokument V)
  /-- dagene i den utsendte endringsordren -/
  stengt : Option (List (Post × V))
  /-- dokumenter registrert etter endringsordren, vist uten virkning og uten merke -/
  etterOrdren : List (Brev V)

def tomKjerne (f : Forhold) : Kjerne V := ⟨fun _ => {}, { stilling := f }, fun _ _ => .ikkeNevnt, .ingen⟩
/-- En ny sak. `erOrdre` er at forholdet er en endringsordre (U20). -/
def tom (erOrdre : Bool := false) : Sak V :=
  ⟨tomKjerne (if erOrdre then .endringsordre else .ikkePaaberopt), [], [], none, []⟩

def Sak.dok (s : Sak V) : List (Brev V) := s.dokumentene.map (·.brev)

/-! ## Kravet som står -/

/-- Versjonen som står: den som er godtatt, ellers den nyeste. Et trukket krav står ikke. -/
def PostTilstand.staar (x : PostTilstand V) : Option (Versjon V) :=
  if x.trukket.isSome then none
  else if x.godtatt.isSome then x.siste.bind fun s => x.versjoner.find? fun w => decide (w.nr = s.versjon)
  else x.versjoner.head?

/-- Svaret på versjonen som står. -/
def PostTilstand.svaret (x : PostTilstand V) : Option (Svar V) :=
  if x.godtatt.isSome then x.siste.map (·.sv) else x.staar.bind fun w => w.svar.head?.map (·.2)

/-- Varslene kravposten bygger på nå. -/
def bygger (f : ForholdTilstand) (x : PostTilstand V) : List Varsel :=
  match x.staar with
  | some w => w.krav.varsler ++ f.varsler
  | none => []

/-! ## Det den andre parten kan svare på eller godta (B)

Regelen er den samme for begge parter. -/

def finnDok (docs : List (Brev V)) (nr : Nr) : Option (Brev V) := docs.find? fun d => decide (d.nr = nr)

/-- Avsenderen har sendt et brev om det samme den samme dagen eller senere. -/
def sagtSenere (brevene : List (Brev V)) (d : Brev V) (e : Emne) : Bool :=
  brevene.any fun b => decide (b.avsender = d.avsender) && decide (d.tid ≤ b.tid) && b.utsagn.any (·.gjelder e)

def frafaltI (brevene : List (Brev V)) (d : Brev V) (e : Emne) : Bool :=
  brevene.any fun b => decide (b.avsender = d.avsender) && b.utsagn.any fun
    | .frafaller nr om => decide (nr = d.nr) && om.treffer e
    | _ => false

def fortsattSagt (R : Regler) (brevene : List (Brev V)) (d : Brev V) (e : Emne) : Bool :=
  !R.bareDetSomGjelder || (!sagtSenere brevene d e && !frafaltI brevene d e)

/-- Dokumentet `nr` fra `a`, når det `a` sier der om `e`, fortsatt gjelder. -/
def registrert (R : Regler) (docs brevene : List (Brev V)) (a : Part) (nr : Nr) (e : Emne) : Option (Brev V) :=
  (finnDok docs nr).filter fun d => decide (d.avsender = a) && fortsattSagt R brevene d e

/-- `t` er fra en senere dag enn trekket. -/
def etter (trekk : Option Tid) (t : Tid) : Bool :=
  match trekk with
  | some t' => decide (t' < t)
  | none => true

/-- Kravet i dokumentet, når det er fra etter at påberopelsen sist ble trukket. -/
def kravI (R : Regler) (f : ForholdTilstand) (p : Post) (d : Brev V) : Option (Krav V) :=
  match d.sier (.post p) with
  | some (.krever _ k) => if etter f.trukket d.tid || !R.paaberopelsenTrekkerKravene then some k else none
  | _ => none

/-- Kravet byggherren kan svare på i dokumentet `nr`. Er kravet trukket, må det være fra en senere dag. -/
def registrertKrav (R : Regler) (docs brevene : List (Brev V)) (K : Kjerne V) (p : Post) (nr : Nr) :
    Option (Brev V × Krav V) :=
  (registrert R docs brevene .te nr (.post p)).bind fun d =>
    if etter (K.post p).trukket d.tid || !R.trukketStaar then (kravI R K.forhold p d).map (d, ·) else none

/-- Etter 33.6.1 er hver versjon av fristkravet selv varselet om dagene (U23). -/
def varsletIKravet (R : Regler) (nr : Nr) (p : Post) (vs : List Varsel) : List Varsel :=
  if R.hverVersjonErEtVarsel && decide (p.slag = .frist) then
    vs.filter (fun v => decide (v.punkt ≠ .p33_6_1)) ++ [⟨nr, .p33_6_1, true⟩]
  else vs

def nyVersjon (R : Regler) (p : Post) (nr : Nr) (tid : Tid) (vernet : Bool) (k : Krav V) : Versjon V :=
  ⟨nr, tid, { k with varsler := varsletIKravet R nr p k.varsler }, vernet, []⟩

/-- Det registrerte svaret totalentreprenøren kan godta, med dokumentet og versjonen det gjelder. Versjonen er et krav i
et brev eller et krav totalentreprenøren selv har registrert, og ikke fra en senere dag enn svaret (S13). -/
def registrertSvar (R : Regler) (docs brevene : List (Brev V)) (K : Kjerne V) (p : Post) (nr : Nr) :
    Option (Brev V × Versjon V × Svar V) :=
  (registrert R docs brevene .bh nr (.post p)).bind fun d =>
    match d.sier (.post p) with
    | some (.svarer _ kn sv) =>
      let w : Option (Versjon V) := match (K.post p).versjoner.find? fun w => decide (w.nr = kn) with
        | some w => some w
        | none => (finnDok docs kn).bind fun kd =>
          if kd.avsender = .te then (kravI R K.forhold p kd).map (nyVersjon R p kd.nr kd.tid false) else none
      w.bind fun w => if w.tid ≤ d.tid then some (d, w, sv) else none
    | _ => none

/-- Innsigelsen mot varselet i svaret selv: et beløp for tilfellet der det kom for sent. -/
def Svar.nevner (sv : Svar V) (i : Innsigelse) : Bool := sv.beloep.any fun b => decide (i ∈ b.1)

/-- Det byggherren sier i dokumentet om varselet for kravposten. `true` er at det kom for sent. -/
def omVarseletI (d : Brev V) (v : Varsel) (p : Post) : Option Bool :=
  match d.sier (.varsel v p) with
  | some (.forSent ..) => some true
  | some (.iTide ..) => some false
  | _ => match d.sier (.post p) with
    | some (.svarer _ _ sv) => if sv.nevner (.forSent v) then some true else none
    | _ => none

def registrertOmVarselet (R : Regler) (docs brevene : List (Brev V)) (nr : Nr) (v : Varsel) (p : Post) :
    Option (Brev V × Bool) :=
  (registrert R docs brevene .bh nr (.varsel v p)).bind fun d => (omVarseletI d v p).map (d, ·)

/-- Påberopelsen byggherren kan svare på i dokumentet `nr`. -/
def paaberopelseI (R : Regler) (f : ForholdTilstand) (d : Brev V) : Option (List Varsel) :=
  match d.sier .forholdet with
  | some (.paaberoper vs) => if etter f.trukket d.tid || !R.paaberopelsenTrekkerKravene then some vs else none
  | _ => none

def Forhold.erPaaberopt : Forhold → Bool
  | .ubesvart | .godkjent | .avslaatt | .enigeOmAvslaget => true
  | _ => false

/-- Det registrerte svaret på forholdet totalentreprenøren kan godta, med varslene i påberopelsen det gjelder. -/
def registrertOmForholdet (R : Regler) (docs brevene : List (Brev V)) (f : ForholdTilstand) (nr : Nr) :
    Option (OmForholdet × List Varsel) :=
  (registrert R docs brevene .bh nr .forholdet).bind fun d =>
    match d.sier .forholdet with
    | some (.svarerForholdet none sv) => if f.stilling.erPaaberopt then some (sv, f.varsler) else none
    | some (.svarerForholdet (some pn) sv) => (finnDok docs pn).bind fun pd =>
      if pd.avsender = .te ∧ pd.tid ≤ d.tid then (paaberopelseI R f pd).map (sv, ·) else none
    | _ => none

/-- Trekket av kravposten (`some p`) eller påberopelsen (`none`) i dokumentet `nr`, med dagen. -/
def registrertTrekk (R : Regler) (docs brevene : List (Brev V)) (nr : Nr) : Option Post → Option Tid
  | some p => (registrert R docs brevene .te nr (.post p)).bind fun d =>
      match d.sier (.post p) with
      | some (.trekker _) => some d.tid
      | _ => none
  | none => (registrert R docs brevene .te nr .forholdet).bind fun d =>
      match d.sier .forholdet with
      | some .trekkerPaaberopelsen => some d.tid
      | _ => none

/-! ## Virkningen av et brev

Hvert emne leser tilstanden fra før brevet og det brevet sier om emnet, så alt virker samtidig (Q6). -/

/-- Et krav fra en eldre dag enn et annet står bak det. -/
def settInn (R : Regler) (v : Versjon V) : List (Versjon V) → List (Versjon V)
  | [] => [v]
  | w :: ws => if w.tid < v.tid ∨ !R.nyesteKravStaar then v :: w :: ws else w :: settInn R v ws

def medSvar (n : Nr) (s : Nr × Svar V) (ws : List (Versjon V)) : List (Versjon V) :=
  ws.map fun w => if w.nr = n then { w with svar := s :: w.svar } else w

def harVersjon (x : PostTilstand V) (n : Nr) : Bool := x.versjoner.any fun w => decide (w.nr = n)

/-- Påberopelsen er trukket. Kravet er trukket, og verken versjonene eller svarene kan brukes igjen (A7, U16). -/
def trekkAlt (R : Regler) (t : Tid) (x : PostTilstand V) : PostTilstand V :=
  if R.paaberopelsenTrekkerKravene then
    if x.versjoner.isEmpty && x.trukket.isNone then x else { trukket := some t }
  else x

def trekk (t : Tid) (x : PostTilstand V) : PostTilstand V := { x with trukket := some t, godtatt := none, henvist := none }

/-- Svaret `sv` i brevet `nr` på versjonen `n`. -/
def faarSvar (R : Regler) (n nr : Nr) (sv : Svar V) (x : PostTilstand V) : PostTilstand V :=
  { x with
    versjoner := medSvar n (nr, sv) x.versjoner
    siste := some ⟨n, nr, sv⟩
    godtatt := if R.nyttSvarMaaGodtas then none else x.godtatt }

def nyPost (R : Regler) (docs brevene : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post) : PostTilstand V :=
  let x := K.post p
  match b.sier (.post p) with
  | some (.krever _ k) =>
    { x with
      versjoner := nyVersjon R p b.nr b.tid (decide (K.forespoersel = .sendt) && decide (p.slag = .frist)) k :: x.versjoner
      godtatt := none, trukket := none, henvist := none }
  | some (.trekker _) => trekk b.tid x
  | some .trekkerPaaberopelsen => trekkAlt R b.tid x
  | some (.godtarTrekket d none) => match registrertTrekk R docs brevene d none with
    | some t => trekkAlt R t x
    | none => x
  | some (.godtarTrekket d (some _)) => match registrertTrekk R docs brevene d (some p) with
    | some t => trekk t x
    | none => x
  | some (.godtar _ n ts medgir) =>
    if x.siste.any fun s => decide (s.nr = n) then { x with godtatt := some ⟨ts, medgir⟩, trukket := none }
    else match registrertSvar R docs brevene K p n with
      | some (_, w, sv) =>
        { faarSvar R w.nr n sv { x with versjoner := if harVersjon x w.nr then x.versjoner else settInn R w x.versjoner } with
          godtatt := some ⟨ts, medgir⟩, trukket := none }
      | none => x
  | some (.svarer _ n sv) =>
    if harVersjon x n then
      let y := faarSvar R (if R.svaretGjelderVersjonen then n else (x.versjoner.head?.map (·.nr)).getD n) b.nr sv x
      if R.trukketStaar then y else { y with trukket := none }
    else match registrertKrav R docs brevene K p n with
      | some (d, k) =>
        faarSvar R n b.nr sv { x with versjoner := settInn R (nyVersjon R p n d.tid false k) x.versjoner, trukket := none }
      | none => x
  | _ => x

/-- Varslene i versjonen som står, byttes med dem i det korte brevet. Versjonen er selv varselet etter 33.6.1. -/
def byttVarsler (R : Regler) (p : Post) (vs : List Varsel) (x : PostTilstand V) : PostTilstand V :=
  match x.staar with
  | some s => { x with
      versjoner := x.versjoner.map fun w =>
        if w.nr = s.nr then { w with krav := { w.krav with varsler := varsletIKravet R w.nr p vs } } else w
      henvist := none }
  | none => x

/-- Byggherren svarer i brevet på varselet for kravposten. -/
def svarerPaaVarselet (b : Brev V) (p : Post) (v : Varsel) : Bool :=
  decide (b.avsender = .bh) && (b.sier (.varsel v p)).isSome

/-- Henvisningen til et annet varsel gjelder når byggherren har svart på alle de nye varslene (S15 A, U9). -/
def medHenvisning (R : Regler) (b : Brev V) (p : Post) (x : PostTilstand V) : PostTilstand V :=
  match b.sier (.varslene p) with
  | some (.viserTil _ vs) =>
    if R.henvisningenVenter then
      { x with henvist := some ⟨vs, vs.filter fun v => decide (v ∉ (x.staar.map (·.krav.varsler)).getD [])⟩ }
    else byttVarsler R p vs x
  | _ => match x.henvist with
    | some h => if !h.nye.isEmpty && h.nye.all (svarerPaaVarselet b p) then byttVarsler R p h.varsler x else x
    | none => x

def besvarForholdet (sv : OmForholdet) (vs : List Varsel) (f : ForholdTilstand) : ForholdTilstand :=
  match sv with
  | .godkjent => { f with stilling := .godkjent, varsler := vs }
  | .avslaatt => { f with stilling := .avslaatt, varsler := vs, frafalt := false }
  | .paaleggetFrafalt => { f with stilling := .godkjent, varsler := vs, frafalt := true }

def nyttForhold (R : Regler) (docs brevene : List (Brev V)) (f : ForholdTilstand) (b : Brev V) : ForholdTilstand :=
  match b.sier .forholdet with
  | some (.paaberoper vs) => { f with stilling := if f.frafalt then .godkjent else .ubesvart, varsler := vs }
  | some .trekkerPaaberopelsen => { f with stilling := .trukket, trukket := some b.tid }
  | some (.godtarTrekket d none) => match registrertTrekk R docs brevene d none with
    | some t => { f with stilling := .trukket, trukket := some t }
    | none => f
  | some (.godtarOmForholdet none) => if f.stilling = .avslaatt then { f with stilling := .enigeOmAvslaget } else f
  | some (.godtarOmForholdet (some d)) => match registrertOmForholdet R docs brevene f d with
    | some (sv, vs) =>
      let y := besvarForholdet sv vs f
      if sv = .avslaatt then { y with stilling := .enigeOmAvslaget } else y
    | none => f
  | some (.svarerForholdet none sv) => if f.stilling.erPaaberopt then besvarForholdet sv f.varsler f else f
  | some (.svarerForholdet (some d) sv) =>
    match (registrert R docs brevene .te d .forholdet).bind (paaberopelseI R f) with
    | some vs => besvarForholdet sv vs f
    | none => f
  | _ => f

/-- Versjonen innsigelsen er rettet mot, når kravposten bygger på varselet. -/
def rettetMot (f : ForholdTilstand) (x : PostTilstand V) (v : Varsel) : Option Nr :=
  if v ∈ bygger f x then x.staar.map (·.nr) else none

/-- Godtar totalentreprenøren svaret i et dokument, følger byggherrens innsigelse der med (Q3). -/
def foelgerMed (R : Regler) (docs brevene : List (Brev V)) (K : Kjerne V) (b : Brev V) (v : Varsel) (p : Post) : Bool :=
  match b.sier (.post p) with
  | some (.godtar _ n _ _) =>
    R.innsigelsenFoelgerBeloepet && !((K.post p).siste.any fun s => decide (s.nr = n)) &&
      (registrertSvar R docs brevene K p n).isSome &&
      ((registrertOmVarselet R docs brevene n v p).map (·.2)) == some true
  | _ => false

/-- Dokumentet svaret i brevet står i, sier selv at varselet kom for sent, og ikke bare et beløp for det tilfellet. -/
def gjentarInnsigelsen (docs : List (Brev V)) (b : Brev V) (v : Varsel) (p : Post) : Bool :=
  match b.sier (.post p) with
  | some (.godtar _ n _ _) => (finnDok docs n).any fun d => (d.sier (.varsel v p)).isSome
  | _ => false

/-- Brevet gjør innsigelse mot varselet, men ikke for `p`. -/
def bareForAndre (b : Brev V) (v : Varsel) (p : Post) : Bool :=
  b.utsagn.any fun
    | .forSent w g => decide (w = v) && !g.omfatter p
    | _ => false

/-- `f` og `x` er forholdet og kravposten etter brevet, og `st` er stillingen før det. -/
def nyVarselstilling (R : Regler) (docs brevene : List (Brev V)) (K : Kjerne V) (b : Brev V) (f : ForholdTilstand)
    (x : PostTilstand V) (v : Varsel) (p : Post) : Varselstilling :=
  let st := K.varsel v p
  let maaAvklares : Varselstilling :=
    if st = .ikkeNevnt ∧ R.nyeMaaAvklares ∧ (v ∉ bygger f x ∨ !R.andreErUendret) then .uavklart else st
  match b.sier (.varsel v p) with
  | some (.forSent _ g) => if v.grunn ∨ g ≠ .alle ∨ v ∈ bygger f x then .aapen (rettetMot f x v) else maaAvklares
  | some (.iTide _ _) => .iTide
  | some (.godtarOmVarselet _ _ none) => match st with
    | .aapen mot => .godtatt mot
    | _ => st
  | some (.godtarOmVarselet _ _ (some d)) => match registrertOmVarselet R docs brevene d v p with
    | some (d, true) => .godtatt (if x.staar.any fun w => decide (w.tid ≤ d.tid) then rettetMot f x v else none)
    | some (_, false) => .iTide
    | none => st
  | _ => if foelgerMed R docs brevene K b v p && (gjentarInnsigelsen docs b v p || !st.erInnsigelse) then .aapen (rettetMot f x v)
    else if bareForAndre b v p then maaAvklares else st

def Utsagn.erFristkrav : Utsagn V → Bool
  | .krever p _ => decide (p.slag = .frist)
  | _ => false

def nyForespoersel (K : Kjerne V) (b : Brev V) : Forespoersel :=
  match b.sier .forespoerselen with
  | some .sporOmDager => .sendt
  | some .begrunner => .besvart
  | _ => if K.forespoersel = .sendt ∧ b.utsagn.any (·.erFristkrav) then .besvart else K.forespoersel

def nyKjerne (R : Regler) (docs brevene : List (Brev V)) (K : Kjerne V) (b : Brev V) : Kjerne V :=
  let f := nyttForhold R docs brevene K.forhold b
  let post := fun p => medHenvisning R b p (nyPost R docs brevene K b p)
  { post, forhold := f
    varsel := fun v p => nyVarselstilling R docs brevene K b f (post p) v p
    forespoersel := nyForespoersel K b }

/-! ## Når et brev er gyldig

Regelen er skilt fra virkningen. Et brev som ikke er gyldig, avvises og endrer ingenting. -/

/-- Kravpostene brevet nevner. -/
def Utsagn.poster : Utsagn V → List Post
  | .krever p _ | .trekker p | .godtar p _ _ _ | .viserTil p _ | .svarer p _ _ | .godtarTrekket _ (some p) => [p]
  | _ => []

/-- Kravpostene i saken, altså dem et brev har nevnt. -/
def kjente (brevene : List (Brev V)) : List Post := brevene.flatMap fun b => b.utsagn.flatMap (·.poster)

def staarKrav (x : PostTilstand V) : Bool := x.staar.isSome

/-- Kravposten er besvart: det er et svar på versjonen som står. -/
def besvart (x : PostTilstand V) : Bool := x.staar.any fun w => !w.svar.isEmpty

def harSvarPaa (b : Brev V) (p : Post) : Bool :=
  match b.sier (.post p) with
  | some (.svarer ..) => true
  | _ => false

def Varselstilling.erAapen : Varselstilling → Bool | .aapen _ => true | _ => false

/-- Innsigelsen i dokumentet er alt med i utfallet (U5, T7). -/
def alleredeMed (R : Regler) (K : Kjerne V) (d : Brev V) : Emne → Bool
  | .varsel v p => R.medErMed && (omVarseletI d v p == some true) && (K.varsel v p).erInnsigelse
  | _ => false

/-- Svaret kan sendes: hvert beløp gjelder et tilfelle byggherren gjør gjeldende, og ingen varsler er uavklart
(VS-U137 punkt 10). -/
def svaretKanSendes (R : Regler) (K' : Kjerne V) (p : Post) (n : Nr) (sv : Svar V) : Bool :=
  let vs := (((K'.post p).versjoner.find? fun w => decide (w.nr = n)).map (·.krav.varsler)).getD [] ++ K'.forhold.varsler
  !sv.beloep.isEmpty &&
  sv.beloep.all (fun x => x.1.all fun
    | .forSent v => decide (v ∈ vs) && (K'.varsel v p).erInnsigelse
    | .ikkeHindret => decide (p.slag = .frist)) &&
  (!R.nyeMaaAvklares || vs.all fun v => decide (K'.varsel v p ≠ .uavklart))

/-- Standpunktet om varselet `v` for kravpostene `g` kan sendes. `K` er før brevet og `K'` etter. -/
def omVarseletKanSendes (R : Regler) (K K' : Kjerne V) (b : Brev V) (poster : List Post) (innsigelse : Bool)
    (v : Varsel) (g : Gjelder) : Bool :=
  (match g with
    | .alle => true
    | .bare ps => !ps.isEmpty && ps.all fun p => decide (v ∈ bygger K'.forhold (K'.post p))) &&
  poster.all fun p => !g.omfatter p ||
    -- alle de nye varslene i det korte brevet besvares samlet, og i et nytt svar når kravposten er besvart (S15 A)
    ((match (K.post p).henvist with
      | some h => !decide (v ∈ h.nye) || (h.nye.all (svarerPaaVarselet b p) && (!besvart (K.post p) || harSvarPaa b p))
      | none => true) &&
    (!decide (v ∈ bygger K'.forhold (K'.post p)) ||
      if innsigelse then
        (!R.innsigelseMedSvar || !besvart (K'.post p) || harSvarPaa b p) &&
        (!R.sperren || !decide (v.punkt = .p33_6_1) || !((K'.post p).staar.any (·.vernet)))
      else R.frafallAlene || !(K.varsel v p).erInnsigelse || !besvart (K.post p) || harSvarPaa b p))

def lovlig (R : Regler) (docs brevene : List (Brev V)) (K K' : Kjerne V) (b : Brev V) : Utsagn V → Bool
  | .krever p k => decide (K'.forhold.stilling ≠ .trukket) &&
      (!R.grunnenMaaSies || (K.post p).versjoner.isEmpty || k.varsler.all fun v => v.grunn ||
        ((K.post p).versjoner.head?.any fun w => decide (v ∈ w.krav.varsler)))
  | .trekker p => staarKrav (K.post p)
  | .godtar p n ts medgir => decide (K'.forhold.stilling ≠ .trukket) &&
      let sv := if (K.post p).siste.any fun s => decide (s.nr = n) then (K.post p).siste.map (·.sv)
        else (registrertSvar R docs brevene K p n).map (·.2.2)
      sv.any fun sv => !ts.isEmpty && ts.all (fun t => sv.beloep.any fun x => decide (x.1 = t)) &&
        (!medgir || sv.nevner .ikkeHindret)
  | .godtarOmVarselet v g none => match g with
      | .alle => (brevene.any fun b => b.utsagn.any fun
        | .forSent w _ => decide (w = v)
        | _ => false) || (kjente brevene).any fun p => (K.varsel v p).erAapen
      | .bare ps => !ps.isEmpty && ps.all fun p => match K.varsel v p with
        | .aapen _ => true
        | _ => false
  | .godtarOmVarselet v g (some d) => match g with
      | .alle => (finnDok docs d).any fun d => decide (d.avsender = .bh) && d.utsagn.any fun
        | .forSent w _ | .iTide w _ => decide (w = v)
        | _ => false
      | .bare ps => !ps.isEmpty && ps.all fun p => (registrertOmVarselet R docs brevene d v p).isSome
  | .viserTil p vs =>
      let naa := ((K.post p).staar.map (·.krav.varsler)).getD []
      staarKrav (K.post p) && vs.any (fun v => decide (v ∉ naa)) &&
        (!R.grunnenMaaSies || vs.all fun v => v.grunn || decide (v ∈ naa))
  | .varsler _ => true
  | .paaberoper _ => decide (K.forhold.stilling ≠ .endringsordre)
  | .trekkerPaaberopelsen => K.forhold.stilling.erPaaberopt
  | .godtarOmForholdet none => decide (K.forhold.stilling = .avslaatt)
  | .godtarOmForholdet (some d) => decide (K.forhold.stilling ≠ .endringsordre) &&
      (registrertOmForholdet R docs brevene K.forhold d).isSome
  | .begrunner => decide (K.forespoersel = .sendt)
  | .svarer p n sv => decide (K'.forhold.stilling ≠ .trukket) &&
      (harVersjon (K.post p) n || (registrertKrav R docs brevene K p n).isSome) && svaretKanSendes R K' p n sv
  | .forSent v g => omVarseletKanSendes R K K' b (kjente (brevene ++ [b])) true v g
  | .iTide v g => omVarseletKanSendes R K K' b (kjente (brevene ++ [b])) false v g
  | .svarerForholdet none _ => K.forhold.stilling.erPaaberopt
  | .svarerForholdet (some d) _ => decide (K.forhold.stilling ≠ .endringsordre) &&
      ((registrert R docs brevene .te d .forholdet).bind (paaberopelseI R K.forhold)).isSome
  | .godtarTrekket d none => K.forhold.stilling.erPaaberopt && (registrertTrekk R docs brevene d none).isSome
  | .godtarTrekket d (some p) => staarKrav (K.post p) && (registrertTrekk R docs brevene d (some p)).isSome
  | .sporOmDager => decide (K.forespoersel = .ingen) &&
      (kjente brevene).all fun p => decide (p.slag ≠ .frist) || (K.post p).versjoner.isEmpty
  | .frafaller nr om => (finnDok docs nr).any fun d => decide (d.avsender = b.avsender) && match om with
      | .forholdet => (d.sier .forholdet).isSome
      | .post p => (d.sier (.post p)).isSome || (d.sier (.varslene p)).isSome
      | .varsel v g =>
        let ps := (kjente (brevene ++ [b])).filter g.omfatter
        ps.isEmpty || ps.any fun p => !alleredeMed R K d (.varsel v p)

def gyldig (R : Regler) (docs brevene : List (Brev V)) (K : Kjerne V) (b : Brev V) : Bool :=
  !R.ugyldigAvvises ||
    (b.velformet R && b.utsagn.all (lovlig R docs brevene K (nyKjerne R docs brevene K b) b))

/-! ## Én hendelse til -/

/-- Kjernen etter brevet. Er alt samtidig, leses hele brevet på én gang. -/
def kjerneEtter (R : Regler) (docs brevene : List (Brev V)) (K : Kjerne V) (b : Brev V) : Kjerne V :=
  if R.samtidig then nyKjerne R docs brevene K b
  else b.utsagn.foldl (fun K u => nyKjerne R docs brevene K { b with utsagn := [u] }) K

def stegBrev (R : Regler) (s : Sak V) (b : Brev V) : Sak V :=
  if gyldig R s.dok s.brevene s.kjerne b then
    { s with kjerne := kjerneEtter R s.dok s.brevene s.kjerne b, brevene := s.brevene ++ [b] }
  else s

def steg (R : Regler) (s : Sak V) : Hendelse V → Sak V
  | .brev b => if s.stengt.isSome && R.ordrenStenger then s else stegBrev R s b
  | .dokument d =>
    if !d.velformet R then s
    else if s.stengt.isSome && R.ordrenStenger then { s with etterOrdren := s.etterOrdren ++ [d] }
    else if R.bareBrevVirker then { s with dokumentene := s.dokumentene ++ [⟨d, s.brevene.length⟩] }
    else stegBrev R s d
  | .ordre paaPapir dager =>
    if s.stengt.isSome && R.ordrenStenger || paaPapir && !R.papirordrenVirker then s else { s with stengt := some dager }

/-- Et forløp er hendelsene i den rekkefølgen brevene sendes og dokumentene registreres. -/
def kjoerFra (R : Regler) (s : Sak V) (h : List (Hendelse V)) : Sak V := h.foldl (steg R) s
def kjoer (R : Regler) (h : List (Hendelse V)) (erOrdre : Bool := false) : Sak V := kjoerFra R (tom erOrdre) h

/-! ## Merket -/

/-- Standpunktene i et dokument som kan ha merket. Et trekk av påberopelsen har ett merke, ikke ett for hver post. -/
def Utsagn.merkes : Utsagn V → Emne → Bool
  | .krever q _, .post p | .trekker q, .post p | .godtar q _ _ _, .post p | .svarer q _ _, .post p
  | .godtarTrekket _ (some q), .post p | .viserTil q _, .varslene p => decide (q = p)
  | .trekkerPaaberopelsen, .forholdet | .godtarTrekket _ none, .forholdet | .paaberoper _, .forholdet
  | .godtarOmForholdet _, .forholdet | .svarerForholdet _ _, .forholdet => true
  | .godtarOmVarselet w g _, .varsel v p | .forSent w g, .varsel v p | .iTide w g, .varsel v p =>
    decide (w = v) && g.omfatter p
  | _, _ => false

/-- Avsenderen har fulgt opp det dokumentet sier om `e`: i et brev om det samme etter registreringen, i et brev fra en
senere dag før den (S1 A, S26 B, S28 A), eller ved å frafalle det. -/
def fulgtOpp (R : Regler) (brevene : List (Brev V)) (d : Dokument V) (e : Emne) : Bool :=
  ((brevene.drop d.foer).any fun b => decide (b.avsender = d.brev.avsender) && b.utsagn.any (·.gjelder e)) ||
  (brevene.any fun b => decide (b.avsender = d.brev.avsender) && decide (d.brev.tid < b.tid) && b.utsagn.any (·.gjelder e)) ||
  (R.frafalletVirker && frafaltI brevene d.brev e)

/-- `u` er et svar på, eller en godtakelse av, det dokumentet `nr` sier om `e`. -/
def Utsagn.svarerPaaDok (nr : Nr) : Utsagn V → Emne → Bool
  | .svarer q n _, .post p | .godtar q n _ _, .post p | .godtarTrekket n (some q), .post p => decide (n = nr) && decide (q = p)
  | .svarerForholdet (some n) _, .forholdet | .godtarTrekket n none, .forholdet | .godtarOmForholdet (some n), .forholdet =>
    decide (n = nr)
  | .godtarOmVarselet w g (some n), .varsel v p => decide (n = nr) && decide (w = v) && g.omfatter p
  | _, _ => false

def besvartAvDenAndre (brevene : List (Brev V)) (d : Brev V) (e : Emne) : Bool :=
  brevene.any fun b => decide (b.avsender ≠ d.avsender) && b.utsagn.any (·.svarerPaaDok d.nr e)

/-- Det dokumentet sier om `e`, har merket: Det er ikke fulgt opp, ikke besvart og ikke alt med i utfallet. -/
def harMerket (R : Regler) (s : Sak V) (d : Dokument V) (e : Emne) : Bool :=
  R.merket && (s.stengt.isNone || !R.ordrenTarBortMerkene) && d.brev.utsagn.any (·.merkes e) &&
    !fulgtOpp R s.brevene d e && !besvartAvDenAndre s.brevene d.brev e && !alleredeMed R s.kjerne d.brev e

/-! ## Utfallet -/

/-- `tapt` er 0 kr eller 0 dager fordi en innsigelse er godtatt (A2), og er noe annet enn ubesvart. -/
inductive Resultat (V : Type) | gir (o : Oppgjoer V) | tapt
deriving DecidableEq, Repr

/-- Det beløpet avhenger av (Q3). -/
inductive Forutsetning
  | forholdetGirRett
  | iTide (v : Varsel)
  /-- byggherren har ikke sagt om innsigelsen mot varselet gjelder kravposten -/
  | avklares (v : Varsel)
  | hindret
deriving DecidableEq, Repr

def sammeTilfelle (a b : Tilfelle) : Bool := a.all (fun x => decide (x ∈ b)) && b.all fun x => decide (x ∈ a)

/-- Beløpet for nøyaktig dette tilfellet. -/
def Svar.finn (sv : Svar V) (t : Tilfelle) : Option (Oppgjoer V) :=
  (sv.beloep.find? fun b => sammeTilfelle b.1 t).map (·.2)

def Svar.form (sv : Svar V) : Option (Oppgjoer V) :=
  (sv.beloep.find? fun b => match b.2 with | .form _ => true | _ => false).map (·.2)

/-- Varslene kravposten bygger på, der byggherrens innsigelse er i stillingen `st`. En merknad etter 34.4 teller ikke. -/
def varslerMed (K : Kjerne V) (p : Post) (st : Varselstilling → Bool) : List Varsel :=
  (bygger K.forhold (K.post p)).filter fun v => decide (v.punkt.foelge ≠ .merknad) && st (K.varsel v p)

def Varselstilling.erGodtatt : Varselstilling → Bool | .godtatt _ => true | _ => false
def Varselstilling.erUavklart : Varselstilling → Bool | .uavklart => true | _ => false

/-- Byggherren har svart for versjonen `w`: på kravet, eller med innsigelsen mens den sto (U12). -/
def Varselstilling.gjelderVersjonen (w : Versjon V) : Varselstilling → Bool
  | .godtatt mot => !w.svar.isEmpty || decide (mot = some w.nr)
  | _ => false

/-- `w` kan også være varselet etter bestemmelsen `pk` (A4). -/
def Varsel.dekker (R : Regler) (pk : Punkt) (w : Varsel) : Bool :=
  decide (w.punkt = pk) ||
    (R.annetVarselKanBrukes && decide (pk = .p34_1_2) &&
      (decide (w.punkt = .p34_1_3) || decide (w.punkt = .p34_3_3) || decide (w.punkt = .p34_4)))

/-- Kravet er helt tapt: Innsigelsen er godtatt mot alle varslene kravposten bygger på etter en bestemmelse som gir tap. -/
def erTapt (R : Regler) (K : Kjerne V) (p : Post) (w : Versjon V) : Bool :=
  let alle := bygger K.forhold (K.post p)
  alle.any fun v => decide (v.punkt.foelge = .tapt) && (K.varsel v p).erGodtatt &&
    (!R.taptKreverSvar || (K.varsel v p).gjelderVersjonen w) &&
    alle.all fun u => !u.dekker R v.punkt || (decide (u.punkt = v.punkt) && (K.varsel u p).erGodtatt)

/-- Tilfellet partene har lagt til grunn: innsigelsene totalentreprenøren har godtatt. -/
def tilfellet (K : Kjerne V) (p : Post) : Tilfelle :=
  (varslerMed K p (·.erGodtatt)).map .forSent ++
    if (K.post p).godtatt.any (·.medgir) then [.ikkeHindret] else []

/-- Det partene har sagt det samme om, med de forutsetningene som fortsatt er åpne. -/
def enighet [DecidableEq V] (R : Regler) (K : Kjerne V) (p : Post) : Option (Resultat V) :=
  match (K.post p).staar with
  | none => none
  | some w =>
    let t := tilfellet K p
    let godtattBeloep : Option (Oppgjoer V) := match (K.post p).godtatt, (K.post p).svaret with
      | some g, some sv => if g.tilfeller.any (sammeTilfelle · t) then sv.finn t else none
      | _, _ => none
    match godtattBeloep with
    | some o => some (.gir o)
    | none =>
      if erTapt R K p w then some .tapt
      else match (K.post p).svaret with
      | none => none
      | some sv =>
        match if R.formenGjelderUansett ∧ ((K.post p).godtatt.isSome ∨ sv.form = some w.krav.oppgjoer) then sv.form else none with
        | some o => some (.gir o)
        -- hele kravposten er godkjent (U8c, U18)
        | none => if t = [] ∧ sv.finn [] = some w.krav.oppgjoer ∧ (K.post p).versjoner.head?.any (fun u => decide (u.nr = w.nr))
          then some (.gir w.krav.oppgjoer) else none

/-- Forutsetningene for beløpet. 0 kr fordi kravet er tapt, har ingen. -/
def forutsetninger (R : Regler) (K : Kjerne V) (p : Post) : List Forutsetning :=
  (if R.forholdetErForutsetning && !(decide (K.forhold.stilling = .godkjent) || decide (K.forhold.stilling = .endringsordre))
    then [.forholdetGirRett] else []) ++
  (if R.innsigelsenErForutsetning then (varslerMed K p (·.erAapen)).map .iTide else []) ++
  (varslerMed K p (·.erUavklart)).map .avklares ++
  (if R.hindringenErForutsetning && (K.post p).svaret.any (·.nevner .ikkeHindret) && !(K.post p).godtatt.any (·.medgir)
    then [.hindret] else [])

/-- Sammenfall: Partene har sagt det samme, og ingen forutsetning er åpen. -/
def sammenfall [DecidableEq V] (R : Regler) (K : Kjerne V) (p : Post) : Option (Resultat V) :=
  match enighet R K p with
  | some .tapt => some .tapt
  | some (.gir o) => if forutsetninger R K p = [] then some (.gir o) else none
  | none => none

/-- Hva visningen sier om kravposten. -/
inductive Stilling | ikkeKrevd | ubesvart | besvart | godtatt | trukket
deriving DecidableEq, Repr

def stilling (x : PostTilstand V) : Stilling :=
  if x.trukket.isSome then .trukket
  else if x.godtatt.isSome then .godtatt
  else match x.versjoner.head? with
    | none => .ikkeKrevd
    | some w => if w.svar.isEmpty then .ubesvart else .besvart

structure Utfall (V : Type) where
  stilling : Stilling
  /-- kravet som står, med nummeret på versjonen -/
  krav : Option (Nr × Krav V)
  svar : Option (Svar V)
  forhold : Forhold
  aapne : List Varsel
  uavklarte : List Varsel
  godtatte : List Varsel
  enighet : Option (Resultat V)
  forutsetninger : List Forutsetning
  sammenfall : Option (Resultat V)
deriving DecidableEq, Repr

def utfall [DecidableEq V] (R : Regler) (K : Kjerne V) (p : Post) : Utfall V where
  stilling := stilling (K.post p)
  krav := (K.post p).staar.map fun w => (w.nr, w.krav)
  svar := (K.post p).svaret
  forhold := K.forhold.stilling
  aapne := varslerMed K p (·.erAapen)
  uavklarte := varslerMed K p (·.erUavklart)
  godtatte := varslerMed K p (·.erGodtatt)
  enighet := enighet R K p
  forutsetninger := forutsetninger R K p
  sammenfall := sammenfall R K p

/-- Beløpet eller dagene som er i sammenfall. -/
def avklart [DecidableEq V] (R : Regler) (K : Kjerne V) (p : Post) : Option V :=
  match sammenfall R K p with
  | some (.gir (.sum v)) => some v
  | _ => none

/-- Summen gjelder bare vederlag. Dagene vises for hver frist og legges ikke sammen (F10). -/
def summen (R : Regler) (K : Kjerne Nat) (ps : List Post) : Nat :=
  ((ps.filter fun p => decide (p.slag = .vederlag)).filterMap (avklart R K)).sum

/-- Saken er avsluttet: Påberopelsen er trukket, eller partene er enige om avslaget og ingen krav står (S5, F9). -/
def avsluttet (s : Sak V) : Bool :=
  decide (s.kjerne.forhold.stilling = .trukket) ||
    (decide (s.kjerne.forhold.stilling = .enigeOmAvslaget) && (kjente s.brevene).all fun p => !staarKrav (s.kjerne.post p))

/-- Dagene i en utsendt endringsordre. Bare den endrer fristen (R11). -/
def fristen (s : Sak V) (p : Post) : Option V :=
  (s.stengt.getD []).findSome? fun x => if x.1 = p then some x.2 else none

end Standpunkt
