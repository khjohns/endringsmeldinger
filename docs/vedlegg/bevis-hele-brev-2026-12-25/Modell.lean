/-
Modellen med hele brev (#3498 del A). Definisjonene, uten bevis. Tabellen i README.md sier det samme i klarspråk.

Et krav, et svar og en godtakelse gjelder hele kravet om én ting: forholdet, vederlaget eller fristen. Det nyeste erstatter
hele det forrige. Bare brev endrer utfallet.

Kildene: S med nummer er postene i svarregisteret, og de går foran resten. P1–P19 er punktene i den godkjente teksten, og T1–T8
er radene i tabellen over varslene der (V1–V8 i teksten). Resten er vedtak. V med nummer er valg kildene ikke avgjør, og de står i
README.md. TE er totalentreprenøren, BH er byggherren.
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
  /-- OV-U150 punkt 7: endringsordren stenger saken -/
  ordrenStenger : Bool := true
  /-- 59 B: det godtatte avslaget og trekket av påberopelsen stenger saken på samme måte -/
  avslutningenStenger : Bool := true
  /-- et brev som ikke er gyldig, avvises helt -/
  ugyldigAvvises : Bool := true
  /-- S44 A: saken begynner med påberopelsen -/
  begynnerMedPaaberopelsen : Bool := true
  /-- S44 A: et krav kan bare sendes når forholdet står -/
  kravKreverForholdet : Bool := true
  /-- L4: et nytt krav er ubesvart -/
  nyttKravErUbesvart : Bool := true
  /-- S36 B: en ny versjon har med eller trekker hver kravpost -/
  alleKravposterMed : Bool := true
  /-- S53 a: et krevd beløp er alltid over 0 kr -/
  beloepetErOverNull : Bool := true
  /-- KA-U88 punkt 13: et nytt svar må godtas på nytt -/
  nyttSvarMaaGodtas : Bool := true
  /-- S30 B: TE godtar innsigelsen sammen med svaret -/
  innsigelsenGodtasMed : Bool := true
  /-- 24-11 og S21: et krav TE har gitt opp ved å godta svaret, kommer ikke tilbake fordi BH svarer på nytt -/
  oppgittKravKommerIkkeTilbake : Bool := true
  /-- KA-U88 punkt 11: godkjenner BH hele kravet, er det sammenfall uten godtakelse -/
  fullGodkjenningErSammenfall : Bool := true
  /-- KA-U88 punkt 12: sammenfallen er betinget til forholdet er avklart -/
  forholdetMaaAvklares : Bool := true
  /-- 59 B: kravene faller bort når TE godtar avslaget eller trekker påberopelsen -/
  kraveneFallerBort : Bool := true
  /-- KA-U92: TE kan godta det siste avslaget på forholdet også etter en ny påberopelse -/
  sisteAvslagKanGodtas : Bool := true
  /-- P12: det gjelder bare avslaget, ikke en innsigelse der BH ellers godkjente forholdet -/
  bareAvslagetFraFoer : Bool := true
  /-- P17 og MM-U59 punkt 10: en ny versjon endrer ikke dagen pålegget ble mottatt. Den korrigeres i et eget brev -/
  datoenKorrigeresForSeg : Bool := true
  /-- OV-U150 punkt 7: en stengt sak tar imot rettinger av datoer -/
  stengtTarDatoer : Bool := true
  /-- MM-U59 punkt 10 og P17: brevet som korrigerer dagen, sier ikke noe annet, heller ikke når saken er stengt -/
  korrigeringenErEgetBrev : Bool := true
  /-- 58: BH kan sende én forespørsel for hvert varsel etter 33.4 -/
  enForHvertVarsel : Bool := true
  /-- 58: BH kan ikke spørre om et varsel når TE har krevd dager som bygger på det -/
  spoerFoerKravet : Bool := true
  /-- 58: svaret, vernet og innsigelsen etter 33.6.2 gjelder bare dagene som bygger på varselet BH spurte om -/
  forespoerselenGjelderVarselet : Bool := true
  /-- arbeidsvalg til 58: svarer kravet på en forespørsel, sier TE hvor mange av dagene som bygger på varselet BH spurte om -/
  svarteDager : Bool := true
  /-- V23: rammer innsigelsen etter 33.6.2 bare noen av varslene, sier BH hvor mange dager som står for hvert av de andre -/
  delerForHvertVarsel : Bool := true
  /-- V24: bytter TE varselet etter at BH har spurt, kan BH fortsatt gjøre innsigelsen, og vernet er det samme -/
  byttetEndrerIkke : Bool := true
  /-- OV-U115 punkt 5a: ber BH om tilbud, er det ikke sammenfall om kravposten -/
  tilbudGirIkkeSammenfall : Bool := true
  /-- OV-U115 punkt 5a og KA-U71: ber BH om tilbud, godtar de ikke oppgjørsformen, heller ikke for det tilfellet at den gjelder -/
  tilbudUtenGodtakelse : Bool := true
  /-- P12 og T8: merknaden om at varselet etter 34.4 kom for sent, hindrer ikke sammenfall -/
  merknadenHindrerIkke : Bool := true
  /-- HF-U35 punkt 10: saken er åpen når TE har godtatt innsigelsen etter 32.2, og BH har godkjent forholdet for det tilfellet at den
  ikke fører fram -/
  subsidiaerGodkjenningHolderAapen : Bool := true
  /-- GR-U41 punkt 3 og P12: frafallet står når TE påberoper forholdet på nytt, til BH svarer på nytt -/
  frafalletStaar : Bool := true
  /-- P15: svaret går gjennom innsigelsene i rekkefølge, med ett tall for hver -/
  iRekkefoelge : Bool := true
  /-- P15: intet tall er bedre for TE enn det neste -/
  talleneFaller : Bool := true
  /-- KA-U88 punkt 3: BH godkjenner aldri mer enn kravet -/
  ikkeMerEnnKravet : Bool := true
  /-- 32.2, 33.4, 33.6.2 og 34.1.2: kravet er tapt når innsigelsen fører fram -/
  tapGirNull : Bool := true
  /-- T4 og T3: BH kan ikke si at dagene i svaret på forespørselen kom for sent -/
  vernetFoelgerDagene : Bool := true
  /-- VS-U88 punkt 6: vernet gjelder ikke for en frist når TE har sagt at dagene ble krevd før forespørselen -/
  vernetKreverForespoerselFoerst : Bool := true
  /-- S57 A: det gjelder også senere krav, til TE retter datoen -/
  opplysningenStaar : Bool := true
  /-- 60 A: vernet faller bare bort når dagene krevd før forespørselen bygde på varselet BH spurte om -/
  bareDeSammeDagene : Bool := true
  /-- 60 A: svarer kravet på en forespørsel, sier TE hvilket varsel etter 33.4 dagene krevd før den bygde på -/
  sierHvaDeBygdePaa : Bool := true
  /-- 60 A og S57 A: det TE har sagt at dagene bygde på, står når et senere krav ikke sier det igjen -/
  grunnenStaar : Bool := true
  /-- R2 og OV-U115 punkt 19: en kravpost uten beløp besvares med en oppgjørsform eller et avslag, og ikke med et beløp -/
  formenHarIkkeBeloep : Bool := true
  /-- S56 a B og OV-U115 punkt 23: innsigelsen etter 34.1.3 eller 34.3.3 begrenser oppgjørsformen, og er ikke et avslag -/
  begrensningenSies : Bool := true
  /-- OV-U115 punkt 23: mener BH at en annen oppgjørsform gjelder, er svaret den formen -/
  annenFormErEnAnnen : Bool := true
  /-- VS-U88 punkt 12: fristkravet og svaret på det er dager -/
  fristenHarDager : Bool := true
  /-- VS-U88 punkt 17: ett standpunkt om hindringen for hele kravet -/
  hindringenGjelderHele : Bool := true
  /-- VS-U45: et annet forhold går i en ny sak -/
  sammeForhold : Bool := true
  /-- EO-U49 punkt 19: en endringsordre fra løsningen sier at BH er enig i forholdet -/
  ordrenGodkjennerForholdet : Bool := true
  /-- P7: endringsordren på papir er ikke et svar i saken -/
  papirordrenErIkkeSvar : Bool := true
  /-- L9: et kort brev om et annet varsel endrer ikke utfallet -/
  henvisningenVenter : Bool := true
  /-- P9: TE sier i hver versjon hvilket varsel hver kravpost bygger på -/
  varseletMaaVelges : Bool := true
  /-- P9 og T6: det gjelder også varselet etter 34.1.3 -/
  saerskiltVarselMaaVelges : Bool := true
  /-- S47 B: er kravet sendt, svarer BH på varselet i svaret på kravet -/
  varseletBesvaresMedKravet : Bool := true
  /-- P16: BH svarer bare på varselet når de har eller har hatt en innsigelse mot det, eller det er etter 34.3.3 -/
  svarBarePaaVarselTrengerGrunn : Bool := true
  /-- et brev TE viser til, er sendt i saken den dagen TE oppgir -/
  brevetMaaFinnes : Bool := true
  /-- ingen dato er senere enn brevet (V12) -/
  ingenDatoErSenere : Bool := true
  /-- P17: varselet er ikke sendt senere enn kravet som bygger på det -/
  varselFoerKravet : Bool := true
  /-- L11: bare en endringsordre endrer fristen -/
  bareOrdrenEndrerFristen : Bool := true

def fasit : Regler := {}

/-! ## Varslene -/

/-- Bestemmelsene med en frist for å varsle eller spesifisere. -/
inductive Punkt | p32_2 | p33_4 | p33_6_1 | p33_6_2 | p34_1_2 | p34_1_3 | p34_3_3 | p34_4
deriving DecidableEq, Repr

/-- `annenSak` er et brev i en annen sak. Et dokument har det samme nummeret i alle sakene. -/
inductive Sted | brev (nr : Nat) | dokument (nr : Nat) | annenSak (nr : Nat)
deriving DecidableEq, Repr

/-- Varselet TE viser til, med datoen TE oppgir (P9 og P10). Er kravet selv varselet, viser TE til brevet kravet står i. -/
structure Varsel where
  punkt : Punkt
  sted : Sted
  dato : Dato
  /-- hva varselet gjelder: hindringen etter 33.4 (58), utgiftene etter 34.1.3, grunnen etter 34.3.3 eller arbeidet etter 34.4 (P8), og
  brevet med forespørselen etter 33.6.2. Ellers 0, forholdet. -/
  gjelder : Nat
deriving DecidableEq, Repr

/-- Det samme varselet, også når TE har rettet datoen (P11). -/
def Varsel.samme (v w : Varsel) : Bool := decide (v.punkt = w.punkt ∧ v.sted = w.sted ∧ v.gjelder = w.gjelder)

/-- TE bytter varselet før pila med det etter, og lar de andre stå. Står det før flere piler, byttes det med alle etter dem. Å rette
datoen er det samme. -/
def bytt (vs : List (Varsel × Varsel)) (l : List Varsel) : List Varsel :=
  l.flatMap fun w => if vs.any (fun x => decide (x.1 = w)) then (vs.filter fun x => decide (x.1 = w)).map (·.2) else [w]

/-! ## Svaret: ett tall for hver innsigelse, og ett hvis ingen fører fram (P15, S45 A, S51 A) -/

inductive Innsigelse
  /-- varselet etter `p` kom for sent eller mangler. `bare` er varslene det gjelder, når det ikke er alle kravposten bygger på
  etter den bestemmelsen. Etter 33.6.2 er det varslene etter 33.4 BH spurte om, og de sies alltid: Svaret på den forespørselen kom for
  sent eller mangler. -/
  | forSent (p : Punkt) (bare : List Varsel := [])
  /-- fremdriften ble ikke hindret (VS-U88 punkt 16 og 17) -/
  | ikkeHindret
  /-- en annen oppgjørsform enn den TE krever, gjelder (OV-U115 punkt 23) -/
  | annenForm
deriving DecidableEq, Repr

/-- «0 dager hvis varselet kom for sent, 6 hvis bare dagene kom for sent, og ellers 14» er
`.hvis 33.4 0 (.hvis 33.6.1 6 (.alltid 14))`. Hvert tall gjelder når innsigelsen fører fram og de foran ikke gjør det, uansett
de neste. -/
inductive Tilfeller (α : Type)
  | alltid (a : α)
  | hvis (i : Innsigelse) (ja : α) (nei : Tilfeller α)
deriving DecidableEq, Repr

variable {α : Type}

/-- Svaret når innsigelsene i `T` fører fram, og de andre ikke. -/
def Tilfeller.naar (T : List Innsigelse) : Tilfeller α → α
  | .alltid a => a
  | .hvis i a nei => if i ∈ T then a else nei.naar T

/-- Svaret når alle innsigelsene fører fram. Det er det BH mener. De andre er subsidiære. -/
def Tilfeller.foerst : Tilfeller α → α
  | .alltid a => a
  | .hvis _ a _ => a

/-- Svaret når ingen av innsigelsene fører fram. -/
def Tilfeller.ellers : Tilfeller α → α
  | .alltid a => a
  | .hvis _ _ nei => nei.ellers

def Tilfeller.innsigelser : Tilfeller α → List Innsigelse
  | .alltid _ => []
  | .hvis i _ nei => i :: nei.innsigelser

/-- `f` holder for hvert tall i svaret. -/
def Tilfeller.alle (f : α → Bool) : Tilfeller α → Bool
  | .alltid a => f a
  | .hvis _ a nei => f a && nei.alle f

/-- `f` holder for hver innsigelse, med tallet når den fører fram, og resten av svaret. -/
def Tilfeller.hver (f : Innsigelse → α → Tilfeller α → Bool) : Tilfeller α → Bool
  | .alltid _ => true
  | .hvis i a nei => f i a nei && nei.hver f

def unike {β : Type} [DecidableEq β] : List β → List β
  | [] => []
  | x :: xs => if x ∈ xs then unike xs else x :: unike xs

/-! ## Kravet -/

inductive Form | enhetspriser | justerteEnhetspriser | regning
deriving DecidableEq, Repr

/-- Kronene (i øre) eller dagene, eller bare oppgjørsformen når kravposten ikke har et beløp (OV-U115 punkt 19 og 20). -/
inductive Oppgjoer
  | sum (n : Nat)
  | form (f : Form)
  /-- oppgjørsformen, begrenset etter bestemmelsene: ikke for utgiftene som alt er påløpt (34.1.3), og enhetsprisene bare justert slik BH
  måtte forstå (34.3.3) (S56 a B, OV-U115 punkt 23) -/
  | begrenset (f : Form) (etter : List Punkt)
  /-- kronene eller dagene for hvert varsel, lagt sammen. Bare i et svar (P15, V23) -/
  | deler (d : List (Varsel × Nat))
deriving DecidableEq, Repr

/-- Delen for varselet. -/
def delen (d : List (Varsel × Nat)) (v : Varsel) : Nat := ((d.find? fun x => decide (x.1 = v)).map (·.2)).getD 0

def Oppgjoer.tall : Oppgjoer → Nat
  | .sum n => n
  | .deler d => (d.map (·.2)).sum
  | _ => 0

/-- Delene lagt sammen til ett tall. -/
def Oppgjoer.samlet : Oppgjoer → Oppgjoer
  | .deler d => .sum (d.map (·.2)).sum
  | a => a

structure Kravpost where
  navn : Navn
  oppgjoer : Oppgjoer
  varsler : List Varsel := []
  /-- kravposten er for utgifter som skal varsles særskilt etter 34.1.3 (T6, OV-U115 punkt 19). Kontrakten avgjør hvilke det er. -/
  saerskilt : Bool := false
  /-- For en frist som svarer på en forespørsel: hvor mange av dagene som bygger på varselet BH spurte om. Hindringene kan overlappe, så det
  er ikke alltid det som er igjen når de andre er trukket fra. Bygger alle dagene på det, trengs det ikke. -/
  svarte : List (Varsel × Nat) := []
  /-- For en frist som svarer på en forespørsel: varselet etter 33.6.1 fra før den, og varselet etter 33.4 dagene i det bygde på (60 A) -/
  bygdePaa : List (Varsel × Varsel) := []
deriving DecidableEq, Repr

/-- Kravposten bygger på varselet, også når TE har rettet datoen. -/
def Kravpost.bygger (p : Kravpost) (v : Varsel) : Bool := p.varsler.any fun w => v.samme w

/-- Kravposten bygger ikke på et annet varsel etter 33.4 enn `v`, som er etter 33.4. -/
def Kravpost.bare334 (p : Kravpost) (v : Varsel) : Bool :=
  p.varsler.all fun w => decide (w.punkt ≠ .p33_4 ∨ v.sted = w.sted ∧ v.gjelder = w.gjelder)

/-- Dagene som bygger på varselet: alle når kravposten ikke bygger på et annet etter 33.4, og ellers det TE sier. -/
def Kravpost.delenFor (p : Kravpost) (v : Varsel) : Option Nat :=
  if p.bare334 v then some p.oppgjoer.tall else (p.svarte.find? fun x => v.samme x.1).map (·.2)

def Kravpost.varsler334 (p : Kravpost) : List Varsel := p.varsler.filter fun v => decide (v.punkt = .p33_4)

/-- Hele kravet om vederlaget eller fristen. For fristen er hver kravpost dagene for en frist (VS-U88 punkt 12). -/
abbrev Krav := List Kravpost
/-- Svaret på én kravpost. -/
structure Ledd where
  svar : Tilfeller Oppgjoer
  /-- BH ber om et spesifisert tilbud for kravposten (34.2.1, OV-U115 punkt 5a) -/
  berOmTilbud : Bool := false
  /-- merknaden om at varselet etter 34.4 kom for sent (T8), og varslene den gjelder, når det ikke er alle -/
  merknad : Option (List Varsel) := none
deriving DecidableEq, Repr

/-- Et ledd uten tilbud og merknad. -/
def Ledd.alltid (a : Oppgjoer) : Ledd := { svar := .alltid a }
def Ledd.hvis (i : Innsigelse) (ja : Oppgjoer) (nei : Tilfeller Oppgjoer) : Ledd := { svar := .hvis i ja nei }

/-- Hele svaret, med ett ledd for hver kravpost i samme rekkefølge (OV-U115 punkt 23). -/
abbrev Svar := List Ledd

def alleLedd {β : Type} (f : Kravpost → β → Bool) : Krav → List β → Bool
  | [], [] => true
  | p :: k, t :: s => f p t && alleLedd f k s
  | _, _ => false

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
  /-- et kort brev om hvilket varsel kravpostene bygger på, eller om datoen for et dokument: varselet før og varselet nå (P11) -/
  | viserTil (vs : List (Navn × Varsel × Varsel))
deriving DecidableEq, Repr

inductive OmForholdet
  | paaberoper (p : Paaberopelse) | trekker | godtarAvslaget
  /-- et kort brev om hvilket varsel påberopelsen bygger på (P11) -/
  | viserTil (vs : List (Varsel × Varsel))
  /-- et eget brev som korrigerer dagen pålegget ble mottatt, eller dagen TE ble klar over forholdet (P17, MM-U59 punkt 10) -/
  | korrigererDatoen (d : Dato)
deriving DecidableEq, Repr

inductive Innhold
  /-- `varsler` er bestemmelsene TE varsler etter i brevet, og hva hvert varsel gjelder. `begrunner` er varslene etter 33.4 BH har spurt om,
  der TE svarer at dagene ikke kan beregnes ennå (33.6.2). -/
  | te (forhold : Option OmForholdet) (om : Begge (Option Handling)) (varsler : List (Punkt × Nat)) (begrunner : List Varsel)
  /-- `omVarsler` er svar bare på varsler, og om BH har en innsigelse mot dem (P16). `spoer` er forespørselen etter 33.6.2,
  om varselet etter 33.4 den gjelder (58). -/
  | bh (forhold : Option (Tilfeller Standpunkt)) (om : Begge (Option Svar)) (omVarsler : List (Varsel × Bool)) (spoer : Option Varsel)
deriving DecidableEq, Repr

structure Brev where
  nr : Nat
  dato : Dato
  innhold : Innhold
  /-- hvor og når standpunkter i brevet først ble gitt (S38 A, presisert) -/
  foerstGitt : List (Sted × Dato) := []
deriving DecidableEq, Repr

/-- Endringsordren med dagene for hver frist (P7). BH gir de dagene de vil, uansett svaret (S30). Kronene er ikke med, for ingen
regel leser dem. -/
structure Ordre where
  paaPapir : Bool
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
  /-- TE har godtatt dette eller et tidligere svar på kravet -/
  harGodtatt : Bool := false
deriving DecidableEq, Repr

structure Forhold where
  paaberopt : Option Paaberopelse := none
  /-- det siste svaret, også når TE har påberopt forholdet på nytt etterpå -/
  svar : Option (Tilfeller Standpunkt) := none
  /-- svaret gjelder den siste påberopelsen -/
  besvart : Bool := false
  avslagetGodtatt : Bool := false
deriving DecidableEq, Repr

/-- Det første svaret på en forespørsel: stedet, og for hver frist dagene som bygger på varselet BH spurte om, og alle dagene for fristen i
det samme brevet. Uten dager er det en begrunnelse. -/
structure SvarPaaForespoersel where
  sted : Sted
  dato : Dato
  dager : Option (List (Navn × Nat × Nat))
deriving DecidableEq, Repr

/-- En forespørsel etter 33.6.2 om ett varsel etter 33.4 (58). -/
structure Forespoersel where
  /-- brevet BH spurte i, og dagen -/
  nr : Nat
  spurt : Dato
  varsel : Varsel
  svar : Option SvarPaaForespoersel := none
  /-- varslene TE har byttet det til for en frist, i et kort brev etter at BH spurte (V24) -/
  byttet : List (Navn × Varsel) := []
  /-- den fulgte varselet fra en avsluttet sak (59 B) -/
  arvet : Bool := false
deriving DecidableEq, Repr

structure Kjerne where
  begynt : Bool := false
  forhold : Forhold := {}
  spor : Begge Spor := ⟨{}, {}⟩
  /-- dagen den siste påberopelsen og det siste kravet ble sendt -/
  paaberoptDato : Dato := 0
  kravdato : Begge Dato := ⟨0, 0⟩
  /-- forespørslene etter 33.6.2, én for hvert varsel -/
  forespoersler : List Forespoersel := []
  /-- brevet med det siste fristkravet -/
  fristkrav : Nat := 0
  /-- varslene TE har sagt at hver kravpost og hver frist bygger på, i alle kravene og de korte brevene, med datoen slik den er rettet
  (P11, S57 A) -/
  sagt : Begge (List (Navn × Varsel)) := ⟨[], []⟩
  /-- for hver frist: varselet etter 33.6.1, og varslene etter 33.4 dagene i det bygde på (60 A). Datoen leses av `sagt`. -/
  bygde : List (Navn × Varsel × Varsel) := []
  /-- varslene TE har sendt eller vist til i saken -/
  varslet : List Varsel := []
  /-- varslene BH har hatt en innsigelse mot i et brev -/
  innsagt : List Varsel := []
  /-- brevene TE har sendt, med datoen -/
  sendt : List (Nat × Dato) := []
  ordre : Option Ordre := none
deriving DecidableEq, Repr

structure Sak where
  kjerne : Kjerne := {}
  brevene : List Brev := []
  dokumentene : List Brev := []
deriving DecidableEq, Repr

/-- Forholdet er påberopt, ikke trukket, og TE har ikke godtatt avslaget. -/
def Forhold.staar (f : Forhold) : Bool := f.paaberopt.isSome && !f.avslagetGodtatt

/-- BH avslår, også for det tilfellet at innsigelsen ikke fører fram. -/
def heltAvslag (t : Tilfeller Standpunkt) : Bool := decide (t.foerst = .avslaatt ∧ t.ellers = .avslaatt)

/-- Påberopelsen står, eller BH har godkjent forholdet for det tilfellet at innsigelsen TE har godtatt, ikke fører fram
(HF-U35 punkt 10). -/
def Forhold.aapent (R : Regler) (f : Forhold) : Bool :=
  f.staar || (R.subsidiaerGodkjenningHolderAapen && f.paaberopt.isSome && f.svar.any fun t => !heltAvslag t)

/-- Godkjent uten innsigelse, eller frafalt i det siste svaret, også når TE har påberopt forholdet på nytt etterpå (KA-U88 punkt 12,
GR-U41 punkt 3). -/
def Forhold.avklart (R : Regler) (f : Forhold) : Bool :=
  f.svar.any fun t => (f.besvart && decide (t.foerst ≠ .avslaatt)) || (R.frafalletStaar && decide (t.foerst = .frafalt))

/-! ## Virkningen av et brev

Den leser bare det saken husker, og brevet. -/

def byttVarsel (vs : List (Navn × Varsel × Varsel)) (p : Kravpost) : Kravpost :=
  { p with varsler := bytt ((vs.filter fun x => decide (x.1 = p.navn)).map (·.2)) p.varsler }

def Spor.etterTe (R : Regler) (x : Spor) : Option Handling → Spor
  | none => x
  | some (.krever k _) => if R.nyttKravErUbesvart then { krav := some k } else { x with krav := some k }
  | some .trekker => {}
  | some .godtar => { x with godtatt := true, harGodtatt := true }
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
  | some (.viserTil vs) => { f with paaberopt := f.paaberopt.map fun p => { p with varsler := bytt vs p.varsler } }
  | some (.korrigererDatoen d) => { f with paaberopt := f.paaberopt.map fun p => { p with dato := d } }

def Forhold.etterBh (f : Forhold) : Option (Tilfeller Standpunkt) → Forhold
  | none => f
  | some t => { f with svar := some t, besvart := true, avslagetGodtatt := false }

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

/-- Et av varslene sier at TE krevde dager før BH spurte (VS-U88 punkt 6). -/
def krevdeFoer (spurt : Dato) (vs : List Varsel) : Bool := vs.any fun v => decide (v.punkt = .p33_6_1 ∧ v.dato < spurt)

/-- Datoen for varselet slik TE retter den i brevet. Å bytte til et annet varsel er ikke en retting. -/
def rettetI (vs : List (Navn × Varsel × Varsel)) (x : Navn × Varsel) : Navn × Varsel :=
  ((vs.find? fun y => decide (y.1 = x.1 ∧ y.2.1 = x.2) && y.2.1.samme y.2.2).map fun y => (x.1, y.2.2)).getD x

/-- Det TE har sagt om varslene etter det de sier om vederlaget eller fristen i brevet. -/
def sagtEtter (sagt : List (Navn × Varsel)) : Option Handling → List (Navn × Varsel)
  | some (.krever k _) => unike (sagt ++ k.flatMap fun p => p.varsler.map (p.navn, ·))
  | some (.viserTil vs) => unike (sagt.map (rettetI vs) ++ vs.map fun y => (y.1, y.2.2))
  | _ => sagt

/-- Varselet BH spurte om, eller et TE har byttet det til for fristen `n`. -/
def Forespoersel.treffer (f : Forespoersel) (n : Navn) (w : Varsel) : Bool :=
  f.varsel.samme w || f.byttet.any fun x => decide (x.1 = n) && x.2.samme w

/-- Fristen bygger på varselet BH spurte om, eller på et TE har byttet det til. -/
def Forespoersel.gjelder (f : Forespoersel) (p : Kravpost) : Bool := p.varsler.any (f.treffer p.navn)

/-- Varslene TE bytter det BH spurte om til, i et kort brev. -/
def Forespoersel.nyeBytter (R : Regler) (f : Forespoersel) : Option Handling → List (Navn × Varsel)
  | some (.viserTil vs) => (vs.filter fun y => R.byttetEndrerIkke && f.treffer y.1 y.2.1).map fun y => (y.1, y.2.2)
  | _ => []

/-- Det første svaret er kravet når en frist bygger på varselet, og ellers begrunnelsen. `krav` er fristkravet som står etter brevet, og
`k` er brevet det ble sendt i. Et senere krav er ikke et nytt svar («V4 og V3»). -/
def Forespoersel.besvares (f : Forespoersel) (krav : Option Krav) (k : Nat × Dato) (begrunner : List Varsel) (b : Nat × Dato) :
    Option SvarPaaForespoersel :=
  if f.svar.isSome then f.svar
  else match (krav.getD []).filter (·.bygger f.varsel) with
    | [] => if begrunner.any f.varsel.samme then some ⟨.brev b.1, b.2, none⟩ else none
    | ps => some ⟨.brev k.1, k.2, some (ps.map fun p => (p.navn, (p.delenFor f.varsel).getD 0, p.oppgjoer.tall))⟩

def Forespoersel.etterTe (R : Regler) (f : Forespoersel) (a : Option Handling) (krav : Option Krav) (k : Nat × Dato) (begrunner : List Varsel)
    (b : Nat × Dato) : Forespoersel :=
  { f with svar := f.besvares krav k begrunner b, byttet := f.byttet ++ f.nyeBytter R a }

/-- Svaret på forespørselen er selv et varsel, etter 33.6.2 (P8). -/
def Forespoersel.svarsvarsel (f : Forespoersel) : Option Varsel := f.svar.map fun s => ⟨.p33_6_2, s.sted, s.dato, f.nr⟩

/-- Varselet etter 33.4, og det BH spurte om når TE har byttet det med dette for fristen (V24). -/
def medByttet (fs : List Forespoersel) (n : Navn) (g : Varsel) : List Varsel :=
  g :: (fs.filter fun f => f.byttet.any fun x => decide (x.1 = n) && x.2.samme g).map (·.varsel)

/-- Varslene etter 33.4 dagene i varselet `v` etter 33.6.1 bygde på, slik fristen i kravet sier det (60 A): dem TE oppgir, eller det eneste
fristen bygger på. Bygger den på flere, og oppgir ikke TE noen, står det de har sagt før. **Valget i V29 står bare her:** Har de ikke sagt
noe før, er det alle fristen bygger på. -/
def grunnene (R : Regler) (bygde : List (Navn × Varsel × Varsel)) (p : Kravpost) (v : Varsel) : List Varsel :=
  let oppgitt := (p.bygdePaa.filter fun x => x.1.samme v).map (·.2)
  if !oppgitt.isEmpty then oppgitt
  else if R.grunnenStaar && decide (1 < p.varsler334.length) && bygde.any (fun x => decide (x.1 = p.navn) && x.2.1.samme v) then []
  else p.varsler334

/-- Varslene TE bytter `v` med for fristen i et kort brev. Bytter de tilbake til det BH spurte om, er det ikke noe nytt (V24). -/
def byttesMed (fs : List Forespoersel) (vs : List (Navn × Varsel × Varsel)) (n : Navn) (v : Varsel) : List Varsel :=
  (vs.filter fun y => decide (y.1 = n) && y.2.1.samme v && !y.2.1.samme y.2.2 && !fs.any fun f => f.varsel.samme y.2.2 && f.treffer n y.2.1).map (·.2.2)

/-- Det TE har sagt om hva dagene i hvert varsel etter 33.6.1 bygde på, etter det de sier om fristen i brevet. Det blir stående. -/
def bygdeEtter (R : Regler) (fs : List Forespoersel) (bygde : List (Navn × Varsel × Varsel)) : Option Handling → List (Navn × Varsel × Varsel)
  | some (.krever k _) => unike (bygde ++ k.flatMap fun p => (p.varsler.filter fun v => decide (v.punkt = .p33_6_1)).flatMap fun v =>
      ((grunnene R bygde p v).flatMap (medByttet fs p.navn)).map (p.navn, v, ·))
  | some (.viserTil vs) => unike (bygde ++ bygde.flatMap fun (n, v, g) => (v :: byttesMed fs vs n v).flatMap fun v' =>
      (g :: byttesMed fs vs n g).map (n, v', ·))
  | _ => bygde

/-- Varslene brevet viser til. -/
def Handling.varsler : Handling → List Varsel
  | .krever k _ => k.flatMap (·.varsler)
  | .viserTil vs => vs.map (·.2.2)
  | _ => []

def Innhold.varsler : Innhold → List Varsel
  | .te o om _ _ =>
    (match o with | some (.paaberoper p) => p.varsler | some (.viserTil vs) => vs.map (·.2) | _ => []) ++
    [Slag.vederlag, .frist].flatMap fun s => ((om.hent s).map (·.varsler)).getD []
  | .bh _ _ _ spoer => spoer.toList

def OmForholdet.grunn : Option OmForholdet → Option Grunn
  | some (.paaberoper p) => some p.grunn
  | _ => none

/-- TE har sagt at dagene i varselet `v` etter 33.6.1 bygde på varselet `g` for fristen (60 A). -/
def Kjerne.gjaldt (K : Kjerne) (n : Navn) (v g : Varsel) : Bool :=
  K.bygde.any fun x => decide (x.1 = n) && x.2.1.samme v && g.samme x.2.2

/-- TE har sagt at dagene for fristen som bygger på varselet BH spurte om, ble krevd før de spurte, og har ikke rettet datoen (S57 A og
60 A). -/
def Kjerne.sagtFoer (R : Regler) (K : Kjerne) (f : Forespoersel) (p : Kravpost) : Bool :=
  R.vernetKreverForespoerselFoerst &&
    krevdeFoer f.spurt ((if R.opplysningenStaar then (K.sagt.frist.filter fun x => decide (x.1 = p.navn)).map (·.2) else p.varsler).filter
      fun v => !R.bareDeSammeDagene || K.gjaldt p.navn v f.varsel)

/-- Dagene for fristen i svaret på forespørselen, og alle dagene for den i det samme brevet, når de ikke ble krevd før BH spurte. -/
def Kjerne.svartI (R : Regler) (K : Kjerne) (p : Kravpost) (f : Forespoersel) : Option (Nat × Nat) :=
  match f.svar with
  | some ⟨_, _, some dager⟩ => if K.sagtFoer R f p then none else (dager.find? fun d => decide (d.1 = p.navn)).map (·.2)
  | _ => none

/-- Kravet er selv svaret på forespørselen, eller viser til det. -/
def Kjerne.viserTilSvaret (K : Kjerne) (p : Kravpost) (f : Forespoersel) : Bool :=
  f.svar.any fun s => decide (s.sted = .brev K.fristkrav) || p.varsler.any fun v => decide ((v.punkt = .p33_6_1 ∨ v.punkt = .p33_6_2) ∧ v.sted = s.sted)

/-- Forespørslene med et svar som verner dager i kravposten. -/
def Kjerne.verner (R : Regler) (K : Kjerne) (p : Kravpost) : List Forespoersel :=
  K.forespoersler.filter fun f => (f.gjelder p || !R.forespoerselenGjelderVarselet) && K.viserTilSvaret p f

/-- Dagene BH ikke kan si at kom for sent: dagene i svaret på forespørselen om varselet, i det kravet og i et senere krav som viser til
det (T4 og T3, 33.6.2 fjerde ledd, 58). Er flere varsler spurt om, er det summen, men aldri mer enn kravet. 0 er at ingen er vernet. -/
def vern (R : Regler) (K : Kjerne) (p : Kravpost) : Nat :=
  min p.oppgjoer.tall (((K.verner R p).filterMap (K.svartI R p)).map (·.1)).sum

/-- Alle dagene for fristen i brevet er svar på forespørslene i `fs`. -/
def Kjerne.alleErSvar (R : Regler) (K : Kjerne) (p : Kravpost) (fs : List Forespoersel) (st : Sted) : Bool :=
  let ds := (fs.filter fun f => f.svar.any fun s => decide (s.sted = st)).filterMap (K.svartI R p)
  !ds.isEmpty && ds.all fun d => decide (d.2 ≤ (ds.map (·.1)).sum)

/-- Varselet er svaret på forespørselen, og alle dagene i det er vernet for kravposten. -/
def erVernet (R : Regler) (K : Kjerne) (p : Kravpost) (v : Varsel) : Bool :=
  R.vernetFoelgerDagene && decide (v.punkt = .p33_6_1) && K.alleErSvar R p (K.verner R p) v.sted

/-- Dagene i varselet er vernet for alle kravpostene TE har sagt at bygger på det. -/
def svaretErVernet (R : Regler) (K : Kjerne) (v : Varsel) : Bool :=
  let paa := K.sagt.frist.filter fun x => v.samme x.2
  R.vernetFoelgerDagene && decide (v.punkt = .p33_6_1) && !paa.isEmpty && paa.all fun x =>
    K.alleErSvar R { navn := x.1, oppgjoer := .sum 0 } K.forespoersler v.sted

/-- BH kan gjøre innsigelsen etter 33.6.2 mot kravposten: Den bygger på varselet de spurte om, eller TE har sagt det før og byttet varselet
siden (V24), eller TE har ikke svart med dager (NY-6 i formatet). Fulgte forespørselen varselet fra en avsluttet sak, må TE ha vist til
varselet i denne (59 B). Partene avgjør om innsigelsen fører fram. -/
def Kjerne.kanMangle (R : Regler) (K : Kjerne) (p : Kravpost) (f : Forespoersel) : Bool :=
  f.gjelder p || !R.forespoerselenGjelderVarselet || (R.byttetEndrerIkke &&
    (K.sagt.frist.any (fun x => decide (x.1 = p.navn) && f.varsel.samme x.2) ||
      ((f.svar.bind (·.dager)).isNone && (!f.arvet || K.varslet.any f.varsel.samme))))

/-- Forespørslene innsigelsen etter 33.6.2 gjelder. -/
def Kjerne.spurtOm (K : Kjerne) (om : List Varsel) : List Forespoersel := K.forespoersler.filter fun f => om.any f.varsel.samme

/-- Varslene innsigelsene i svaret gjelder, av dem svaret er bygget på. `svarene` er svarene på forespørslene om varslene. -/
def Tilfeller.mot (t : Tilfeller α) (varsler : List Varsel) (svarene : List Varsel → List Varsel := fun _ => []) : List Varsel :=
  t.innsigelser.flatMap fun
    | .forSent .p33_6_2 om => svarene om
    | .forSent q bare => if bare.isEmpty then varsler.filter fun v => decide (v.punkt = q) else bare
    | _ => []

/-- Varslene svaret på kravposten har en innsigelse eller en merknad mot. Uten en avgrensning gjelder den ikke de vernede dagene. -/
def motPosten (R : Regler) (K : Kjerne) (p : Kravpost) (l : Ledd) : List Varsel :=
  l.svar.mot (p.varsler.filter fun v => !erVernet R K p v) (fun om => (K.spurtOm om).filterMap (·.svarsvarsel)) ++
  match l.merknad with
  | some vs => if vs.isEmpty then p.varsler.filter fun v => decide (v.punkt = .p34_4) else vs
  | none => []

/-- Varslene BH har en innsigelse mot i brevet. -/
def innsigelserMot (R : Regler) (K : Kjerne) (t : Option (Tilfeller Standpunkt)) (om : Begge (Option Svar)) (vs : List (Varsel × Bool)) :
    List Varsel :=
  ((t.map fun t => t.mot ((K.forhold.paaberopt.map (·.varsler)).getD [])).getD []) ++
  ([Slag.vederlag, .frist].flatMap fun s => (List.zipWith (motPosten R K)
    ((K.spor.hent s).krav.getD []) ((om.hent s).getD [])).flatten) ++
  (vs.filter (·.2)).map (·.1)

def virkning (R : Regler) (K : Kjerne) (b : Brev) : Kjerne :=
  match b.innhold with
  | .te o om vs begr =>
    let spor : Begge Spor := .lag fun s => (sporEtterForholdet R K o s).etterTe R (om.hent s)
    let kravdato : Begge Dato := .lag fun s => if (kravetI (om.hent s)).isSome then b.dato else K.kravdato.hent s
    let fristkrav := if (kravetI om.frist).isSome then b.nr else K.fristkrav
    let forespoersler := K.forespoersler.map (·.etterTe R om.frist spor.frist.krav (fristkrav, kravdato.frist) begr (b.nr, b.dato))
    { K with
      begynt := true
      forhold := K.forhold.etterTe o
      spor, kravdato, fristkrav, forespoersler
      paaberoptDato := if (OmForholdet.grunn o).isSome then b.dato else K.paaberoptDato
      sagt := .lag fun s => sagtEtter (K.sagt.hent s) (om.hent s)
      bygde := bygdeEtter R K.forespoersler K.bygde om.frist
      varslet := unike (K.varslet ++ b.innhold.varsler ++ (vs.map fun (p, g) => ⟨p, .brev b.nr, b.dato, g⟩) ++
        forespoersler.filterMap (·.svarsvarsel))
      sendt := K.sendt ++ [(b.nr, b.dato)] }
  | .bh t om vs spoer => { K with
      forhold := K.forhold.etterBh t
      spor := .lag fun s => (K.spor.hent s).etterBh R (om.hent s)
      forespoersler := K.forespoersler ++ spoer.toList.map fun v => { nr := b.nr, spurt := b.dato, varsel := v }
      innsagt := unike (K.innsagt ++ innsigelserMot R K t om vs) }

/-! ## Sammenfallen og utfallet -/

/-- BH godkjenner kravposten som krevd og uten innsigelse. Merknaden etter 34.4 hindrer det ikke. -/
def Ledd.godkjenner (R : Regler) (p : Kravpost) (l : Ledd) : Bool :=
  (match l.svar with | .alltid a => decide (a.samlet = p.oppgjoer) | _ => false) && !l.berOmTilbud && (R.merknadenHindrerIkke || l.merknad.isNone)

/-- BH godkjenner hver kravpost (OV-U115 punkt 25, GR-U38). -/
def stemmer (R : Regler) : Krav → Svar → Bool := alleLedd (Ledd.godkjenner R)

/-- Det partene sier det samme om for kravposten når TE godtar svaret. Ber BH om tilbud, venter den på tilbudet. -/
def Ledd.sammenfall (R : Regler) (p : Kravpost) (l : Ledd) : Option (Navn × Oppgjoer) :=
  if R.tilbudGirIkkeSammenfall && l.berOmTilbud then none
  else some (p.navn, (if R.innsigelsenGodtasMed then l.svar.foerst else l.svar.naar []).samlet)

/-- Sammenfall uten godtakelse: BH godkjenner alt, og TE har ikke godtatt et annet svar på kravet før. -/
def Spor.fulltSamsvar (R : Regler) (x : Spor) (k : Krav) (s : Svar) : Bool :=
  R.fullGodkjenningErSammenfall && stemmer R k s && !(R.oppgittKravKommerIkkeTilbake && x.harGodtatt)

/-- Det partene har sagt det samme om, for hver kravpost det ikke er bedt om tilbud for. Det kan være betinget av forholdet. -/
def Spor.sammenfall (R : Regler) (x : Spor) : Option (List (Navn × Oppgjoer)) :=
  match x.krav, x.svar with
  | some k, some s =>
    if x.godtatt || x.fulltSamsvar R k s then
      some ((List.zipWith (Ledd.sammenfall R) k s).filterMap id)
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

/-- TE har trukket påberopelsen eller godtatt avslaget. -/
def avsluttet (R : Regler) (K : Kjerne) : Bool := K.begynt && !K.forhold.aapent R

/-- En endringsordre omfatter saken, eller den er avsluttet. -/
def erStengt (R : Regler) (K : Kjerne) : Bool := (R.ordrenStenger && K.ordre.isSome) || (R.avslutningenStenger && avsluttet R K)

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

/-- Varsler etter bestemmelsen kan gjelde ulike ting i den samme saken (P8 og 58). -/
def Punkt.harGrunn (p : Punkt) : Bool := decide (p = .p33_4 ∨ p = .p33_6_2 ∨ p = .p34_1_3 ∨ p = .p34_3_3 ∨ p = .p34_4)

/-- Påberopelsen gjelder en endring. Da kreves ikke varselet etter 34.1.2 (T5, OV-U89 punkt 13). -/
def Kjerne.erEndring (K : Kjerne) : Bool := K.forhold.paaberopt.any (·.grunn.erEndring)

def ulike {β γ : Type} [DecidableEq γ] (f : β → γ) : List β → Bool
  | [] => true
  | x :: xs => xs.all (fun y => decide (f y ≠ f x)) && ulike f xs

/-- Bestemmelsene BH kan gjøre innsigelse etter mot kravposten. Innsigelsen etter 34.4 er bare en merknad i brevet (T8). -/
def innsigelsenPasser (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) : Punkt → Bool
  | .p32_2 | .p34_4 => false
  | .p33_4 => decide (s = .frist)
  | .p33_6_1 => decide (s = .frist) && (!R.vernetFoelgerDagene || decide (vern R K p = 0 ∨ vern R K p < p.oppgjoer.tall))
  | .p33_6_2 => decide (s = .frist) && K.forespoersler.any (K.kanMangle R p)
  | .p34_1_2 => decide (s = .vederlag) && !K.erEndring
  | .p34_1_3 => decide (s = .vederlag) && p.saerskilt
  | .p34_3_3 => decide (s = .vederlag ∧ p.oppgjoer = .form .justerteEnhetspriser)

/-- Innsigelsene med et eget tall BH kan gjøre mot kravposten. -/
def kanGjoeres (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) : Innsigelse → Bool
  | .forSent .p33_6_2 om => decide (s = .frist) && !om.isEmpty && ulike id om && om.all fun v => K.forespoersler.any fun f => f.varsel.samme v && K.kanMangle R p f
  | .forSent q bare => innsigelsenPasser R K s p q && bare.all fun v => decide (v.punkt = q ∧ v ∈ p.varsler) && !erVernet R K p v
  | .ikkeHindret => decide (s = .frist)
  | .annenForm => decide (s = .vederlag ∧ p.oppgjoer = .form .justerteEnhetspriser)

/-- Rekkefølgen i svaret: T5, T6, oppgjørsformen og T7 for vederlaget, og T2, T4, hindringen og T3 for fristen (P15, VS-U88
punkt 16). -/
def Innsigelse.plass : Innsigelse → Nat
  | .forSent .p32_2 _ | .forSent .p33_4 _ | .forSent .p34_1_2 _ => 0
  | .forSent .p33_6_2 _ | .forSent .p34_1_3 _ => 1
  | .ikkeHindret | .annenForm => 2
  | .forSent .p33_6_1 _ | .forSent .p34_3_3 _ | .forSent .p34_4 _ => 3

/-- Varslene kravposten bygger på, der kravet er tapt når innsigelsen fører fram. Etter 33.6.2 er det varselet BH spurte om, eller det
TE har byttet det til når kravposten ikke lenger bygger på det. -/
def Innsigelse.rammer (K : Kjerne) (p : Kravpost) : Innsigelse → Varsel → Bool
  | .forSent .p33_6_2 om, v => decide (v.punkt = .p33_4) &&
      (K.spurtOm om).any fun f => if p.bygger f.varsel then f.varsel.samme v else f.treffer p.navn v
  | .forSent q bare, v => decide (q = .p33_4 ∨ q = .p34_1_2) && decide (v.punkt = q) && (bare.isEmpty || decide (v ∈ bare))
  | _, _ => false

/-- Bestemmelsen varslene som rammes, er etter. -/
def Innsigelse.punktet : Innsigelse → Punkt
  | .forSent .p33_6_2 _ => .p33_4
  | .forSent q _ => q
  | _ => .p33_4

/-- Varslene kravposten bygger på etter den samme bestemmelsen, og som innsigelsen ikke rammer. -/
def Innsigelse.andre (K : Kjerne) (p : Kravpost) (i : Innsigelse) : List Varsel := p.varsler.filter fun v => decide (v.punkt = i.punktet) && !i.rammer K p v

/-- Fører innsigelsen fram, er kravposten tapt, eller fremdriften ikke hindret. Rammer den bare noen av varslene kravposten bygger på,
er resten ikke tapt, og delene er lagt sammen (P15). -/
def Innsigelse.tap (K : Kjerne) (p : Kravpost) : Innsigelse → Bool
  | .ikkeHindret => true
  | .annenForm => false
  | .forSent .p33_6_2 om => (Innsigelse.forSent .p33_6_2 om).andre K p |>.isEmpty
  | .forSent q bare => decide (q = .p33_4 ∨ q = .p34_1_2) && ((Innsigelse.forSent q bare).andre K p).isEmpty

def Oppgjoer.erSum : Oppgjoer → Bool
  | .sum _ | .deler _ => true
  | _ => false

/-- `a` er ikke bedre for TE enn `b`. En oppgjørsform uten beløp kan ikke sammenlignes. -/
def ikkeMer (a b : Oppgjoer) : Bool := !a.erSum || !b.erSum || decide (a.tall ≤ b.tall)

/-- Delene er for ulike varsler kravposten bygger på, etter den samme bestemmelsen (P15). Dagene deles etter varslene etter 33.4. -/
def delerKanStemme (s : Slag) (p : Kravpost) : Oppgjoer → Bool
  | .deler d => !d.isEmpty && ulike (·.1) d && d.all fun x => decide (x.1 ∈ p.varsler) && decide (s ≠ .frist ∨ x.1.punkt = .p33_4) &&
      d.all fun y => decide (x.1.punkt = y.1.punkt)
  | _ => true

/-- Dagene TE har sagt bygger på varslene BH spurte om, når kravet som står, er svaret på forespørslene. -/
def Kjerne.tapteDager (K : Kjerne) (p : Kravpost) (om : List Varsel) : Option Nat :=
  ((K.spurtOm om).mapM fun (f : Forespoersel) => f.svar.bind fun s =>
    if s.sted = .brev K.fristkrav then ((s.dager.getD []).find? fun d => decide (d.1 = p.navn)).map (·.2.1) else none).map (·.sum)

/-- Rammer innsigelsen bare noen av varslene, er delen for dem 0. Etter 33.6.2 sier BH alltid hva som står for hvert av de andre, og det
er minst det de har sagt om det varselet i de neste tallene (58 og V23). Er det neste tallet ikke delt, faller det ikke med mer enn dagene
TE har sagt bygger på varselet BH spurte om. `nei` er det neste tallet. -/
def delerStaar (K : Kjerne) (p : Kravpost) (i : Innsigelse) (a nei : Oppgjoer) : Bool :=
  (match a with | .deler d => p.varsler.all fun v => !i.rammer K p v || decide (delen d v = 0) | _ => true) &&
  match i with
  | .forSent .p33_6_2 om => i.tap K p || !p.varsler.any (i.rammer K p) || (match a with
    | .deler d => match nei with
      | .deler e => (i.andre K p).all fun v => decide (delen e v ≤ delen d v)
      | _ => decide (nei.tall = 0) || (K.tapteDager p om).any fun n => decide (nei.tall ≤ a.tall + n)
    | _ => false)
  | _ => true

def Oppgjoer.erForm : Oppgjoer → Bool
  | .form _ => true
  | _ => false

/-- Svaret er begrenset etter `q`. Et beløp er begrenset i seg selv. -/
def Oppgjoer.begrens (q : Punkt) : Oppgjoer → Oppgjoer
  | .form f => .begrenset f [q]
  | .begrenset f qs => .begrenset f (q :: qs)
  | a => a

def Oppgjoer.erBegrenset : Oppgjoer → Bool
  | .begrenset .. => true
  | _ => false

def Innsigelse.er (q : Punkt) : Innsigelse → Bool
  | .forSent p _ => decide (p = q)
  | _ => false

/-- Tallet `a` for innsigelsen `i` stemmer med resten av svaret, `nei`. -/
def tallKanStemme (R : Regler) (K : Kjerne) (p : Kravpost) (i : Innsigelse) (a : Oppgjoer) (nei : Tilfeller Oppgjoer) : Bool :=
  (!R.iRekkefoelge || nei.innsigelser.all fun j => decide (i.plass < j.plass)) &&
  (!R.talleneFaller || nei.alle (ikkeMer a)) &&
  (!R.tapGirNull || !i.tap K p || decide (a.samlet = .sum 0)) &&
  (!R.vernetFoelgerDagene || !i.er .p33_6_1 || decide (min (vern R K p) nei.ellers.tall ≤ a.tall)) &&
  (!R.begrensningenSies || [Punkt.p34_1_3, .p34_3_3].all fun q => !i.er q ||
    if nei.foerst.erSum then a.erSum else decide (a = nei.foerst.begrens q)) &&
  (!R.annenFormErEnAnnen || ((decide (i ≠ .annenForm) || (a.erForm && decide (a ≠ p.oppgjoer))) &&
    (!i.er .p34_3_3 || nei.foerst.erSum || decide (nei.foerst = p.oppgjoer)))) &&
  (!R.delerForHvertVarsel || delerStaar K p i a nei.foerst)

/-- Tallene for én kravpost henger sammen (P15). -/
def leddetKanSendes (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) (t : Tilfeller Oppgjoer) : Bool :=
  t.innsigelser.all (kanGjoeres R K s p) && t.hver (tallKanStemme R K p) &&
  t.alle (fun a => (!R.fristenHarDager || decide (s ≠ .frist) || a.erSum) && (!R.ikkeMerEnnKravet || ikkeMer a p.oppgjoer) &&
    delerKanStemme s p a) &&
  (!R.formenHarIkkeBeloep || p.oppgjoer.erSum || t.alle fun a => !a.erSum || decide (a.samlet = .sum 0)) &&
  (!R.begrensningenSies || !t.ellers.erBegrenset || decide (t.ellers = p.oppgjoer))

/-- BH godtar oppgjørsformen TE krever, om enn begrenset eller bare for det tilfellet at den gjelder. -/
def Ledd.godtarFormen (p : Kravpost) (l : Ledd) : Bool :=
  !l.svar.alle fun
    | .form f | .begrenset f _ => decide (p.oppgjoer ≠ .form f)
    | .sum _ | .deler _ => true

/-- BH kan be om tilbud for en kravpost med en oppgjørsform de ikke godtar (OV-U115 punkt 5a, KA-U71). Merknaden gjelder regningsarbeid (T8). -/
def Ledd.kanSendes (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) (l : Ledd) : Bool :=
  leddetKanSendes R K s p l.svar &&
  (!l.berOmTilbud || (decide (s = .vederlag) && p.oppgjoer.erForm && (!R.tilbudUtenGodtakelse || !l.godtarFormen p))) &&
  l.merknad.all fun vs => decide (s = .vederlag ∧ p.oppgjoer = .form .regning) && vs.all fun v => decide (v.punkt = .p34_4 ∧ v ∈ p.varsler)

def svaretKanSendes (R : Regler) (K : Kjerne) (s : Slag) (sv : Svar) : Bool :=
  (K.spor.hent s).krav.any (fun k => alleLedd (Ledd.kanSendes R K s) k sv) &&
  (!R.hindringenGjelderHele || sv.all (fun l => decide (.ikkeHindret ∈ l.svar.innsigelser)) || sv.all fun l => decide (.ikkeHindret ∉ l.svar.innsigelser))

/-- BH kan svare på forholdet når det er påberopt. Et for sent varsel
etter 32.2 gir avslag. Frafallet står alene (GR-U41 punkt 2). -/
def svaretOmForholdetKanSendes (R : Regler) (K : Kjerne) (t : Tilfeller Standpunkt) : Bool :=
  K.forhold.paaberopt.any fun p =>
    decide (t.innsigelser.length ≤ 1) && t.innsigelser.all (fun i => decide (i = .forSent .p32_2) && p.grunn.erEndring) &&
    (!R.tapGirNull || t.innsigelser.isEmpty || decide (t.foerst = .avslaatt)) &&
    (decide (t.foerst ≠ .frafalt ∧ t.ellers ≠ .frafalt) || (decide (t = .alltid .frafalt) && p.grunn.kanFrafalles))

/-- Bestemmelsene TE må si hvilket varsel kravposten bygger på etter. Skjemaet foreslår (P9). Svaret på forespørselen
etter 33.6.2 husker saken selv. -/
def maaVelge (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) : List Punkt :=
  match s with
  | .frist => [.p33_4, .p33_6_1]
  | .vederlag => (if K.erEndring then [] else [.p34_1_2]) ++
    (if R.saerskiltVarselMaaVelges && p.saerskilt then [.p34_1_3] else []) ++ (match p.oppgjoer with
    | .form .justerteEnhetspriser => [.p34_3_3]
    | .form .regning => [.p34_4]
    | _ => [])

/-- Varslene er etter bestemmelsene i `ps`, hvert av dem er med én gang, og alle i `maa` er med. TE kan vise til flere varsler etter
den samme bestemmelsen (P9 og P15). -/
def varsleneKanStemme (R : Regler) (ps maa : List Punkt) (vs : List Varsel) : Bool :=
  vs.all (fun v => decide (v.punkt ∈ ps) && (v.punkt.harGrunn || decide (v.gjelder = 0))) &&
  ulike id vs &&
  (!R.varseletMaaVelges || maa.all fun q => vs.any fun v => decide (v.punkt = q))

/-- Bygger fristen på et varsel BH har spurt om og ikke fått svar om, er det sagt hvor mange av dagene det gjelder (arbeidsvalg til 58). -/
def sierDagene (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) : Bool :=
  !R.svarteDager || decide (s ≠ .frist) || K.forespoersler.all fun f => f.svar.isSome || !p.bygger f.varsel || (p.delenFor f.varsel).isSome

/-- TE sier det bare om varsler BH har spurt om og ikke fått svar om, og aldri flere dager enn kravposten har. -/
def svarteStemmer (K : Kjerne) (p : Kravpost) : Bool :=
  ulike (·.1) p.svarte && p.svarte.all fun x => K.forespoersler.any (fun f => f.svar.isNone && f.varsel.samme x.1) && p.bygger x.1 &&
    (if p.bare334 x.1 then decide (x.2 = p.oppgjoer.tall) else decide (x.2 ≤ p.oppgjoer.tall))

/-- Svarer fristen på en forespørsel, og viser den til et varsel etter 33.6.1 fra før den, er det sagt hvilket varsel etter 33.4 dagene i det
bygde på (60 A). Bygger fristen bare på ett, er det det. -/
def sierGrunnen (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) : Bool :=
  !R.sierHvaDeBygdePaa || decide (s ≠ .frist ∨ p.varsler334.length ≤ 1) || K.forespoersler.all fun f => f.svar.isSome || !p.bygger f.varsel ||
    p.varsler.all fun v => decide (v.punkt ≠ .p33_6_1 ∨ f.spurt ≤ v.dato) || p.bygdePaa.any fun x => x.1.samme v

/-- TE sier det bare der (60 A), og bare om varsler fristen bygger på. -/
def grunnenStemmer (K : Kjerne) (p : Kravpost) : Bool :=
  ulike id p.bygdePaa && p.bygdePaa.all fun x => decide (x.1 ∈ p.varsler ∧ x.2 ∈ p.varsler ∧ x.1.punkt = .p33_6_1 ∧ x.2.punkt = .p33_4) &&
    K.forespoersler.any fun f => f.svar.isNone && p.bygger f.varsel && decide (x.1.dato < f.spurt)

/-- `K` er etter det TE sier om forholdet i det samme brevet. -/
def kravetKanSendes (R : Regler) (K : Kjerne) (s : Slag) (k : Krav) (trekker : List Navn) : Bool :=
  (!R.kravKreverForholdet || K.forhold.staar) && !k.isEmpty && ulike (·.navn) k &&
  (!R.alleKravposterMed || ((K.spor.hent s).krav.getD []).all fun p =>
    decide (p.navn ∈ trekker) || k.any fun q => decide (q.navn = p.navn)) &&
  trekker.all (fun n => k.all fun p => decide (p.navn ≠ n)) &&
  k.all fun p => varsleneKanStemme R s.punkter (maaVelge R K s p) p.varsler && sierDagene R K s p && svarteStemmer K p && sierGrunnen R K s p && grunnenStemmer K p &&
    decide (p.oppgjoer.samlet = p.oppgjoer) && (!R.fristenHarDager || decide (s ≠ .frist) || p.oppgjoer.erSum) &&
    (!R.beloepetErOverNull || decide (s ≠ .vederlag) || decide (p.oppgjoer ≠ .sum 0))

def handlingenKanSendes (R : Regler) (K : Kjerne) (s : Slag) : Handling → Bool
  | .krever k tr => kravetKanSendes R K s k tr
  | .trekker => (K.spor.hent s).krav.isSome
  | .godtar =>
    let x := K.spor.hent s
    !x.godtatt && match x.krav, x.svar with
      | some k, some sv => !x.fulltSamsvar R k sv
      | _, _ => false
  | .viserTil vs =>
    let k := (K.spor.hent s).krav.getD []
    !vs.isEmpty &&
      vs.all (fun (n, foer, naa) => (k.any (fun p => decide (p.navn = n ∧ foer ∈ p.varsler)) ||
          -- datoen TE har oppgitt i et tidligere krav, også når det er trukket (P11, S57 A)
          (decide ((n, foer) ∈ K.sagt.hent s) && foer.samme naa)) &&
        (!R.varselFoerKravet || decide (naa.dato ≤ K.kravdato.hent s))) &&
      k.all fun p => varsleneKanStemme R s.punkter (maaVelge R K s p) (byttVarsel vs p).varsler && sierDagene R K s (byttVarsel vs p)

def forholdetKanSendes (R : Regler) (K : Kjerne) : OmForholdet → Bool
  | .paaberoper p => varsleneKanStemme R [.p32_2] (if p.grunn.erEndring then [.p32_2] else []) p.varsler &&
      (!R.sammeForhold || K.forhold.paaberopt.all fun q => decide (q.grunn = p.grunn)) &&
      (!R.datoenKorrigeresForSeg || K.forhold.paaberopt.all fun q => decide (q.dato = p.dato))
  | .korrigererDatoen _ => K.forhold.paaberopt.isSome
  | .viserTil vs =>
    let naaVarsler := (K.forhold.paaberopt.map (·.varsler)).getD []
    !vs.isEmpty &&
      vs.all (fun (foer, naa) => ((K.forhold.staar && decide (foer ∈ naaVarsler)) ||
          -- datoen TE har oppgitt i en tidligere påberopelse, også når den er trukket (P11)
          (decide (foer ∈ K.varslet ∧ foer.punkt = .p32_2) && foer.samme naa)) &&
        (!R.varselFoerKravet || decide (naa.dato ≤ K.paaberoptDato))) &&
      varsleneKanStemme R [.p32_2] [] (bytt vs naaVarsler)
  | .trekker => K.forhold.paaberopt.isSome
  | .godtarAvslaget => K.forhold.staar && K.forhold.svar.any fun t => decide (t.foerst = .avslaatt) &&
      (K.forhold.besvart || (R.sisteAvslagKanGodtas && (!R.bareAvslagetFraFoer || heltAvslag t)))

/-- Påberopelsen eller et krav som står, bygger på varselet. Et krav om fristforlengelse som bygger på varselet BH spurte
om, bygger også på svaret på forespørselen (T4). -/
def byggerPaa (K : Kjerne) (v : Varsel) : Bool :=
  (K.forhold.staar && K.forhold.paaberopt.any fun p => p.varsler.any v.samme) ||
  (K.forespoersler.any fun f => f.svarsvarsel.any v.samme && K.spor.frist.krav.any fun k => k.any f.gjelder) ||
  [Slag.vederlag, .frist].any fun s => (K.spor.hent s).krav.any fun k => k.any fun p => p.varsler.any v.samme

/-- BH kan svare bare på varselet. `innsigelse` er at de har en mot det (P16 og T5). De kan ikke ha en mot de vernede dagene (T4 og T3). -/
def varseletKanBesvares (R : Regler) (K : Kjerne) (v : Varsel) (innsigelse : Bool) : Bool :=
  decide (v ∈ K.varslet) && !(R.varseletBesvaresMedKravet && byggerPaa K v) && !(decide (v.punkt = .p34_1_2) && K.erEndring) &&
  !(innsigelse && svaretErVernet R K v) &&
  (!R.svarBarePaaVarselTrengerGrunn || innsigelse || K.innsagt.any v.samme || decide (v.punkt = .p34_3_3))

/-- BH kan spørre om et varsel etter 33.4 i saken, også et som bare står i et dokument, én gang og ikke når TE har krevd dager som bygger på
det (58). -/
def kanSpoerres (R : Regler) (K : Kjerne) (v : Varsel) : Bool :=
  K.forhold.staar && decide (v.punkt = .p33_4) && (decide (v ∈ K.varslet) || match v.sted with | .brev _ => false | _ => true) &&
  (!R.enForHvertVarsel || !K.forespoersler.any (·.varsel.samme v)) &&
  (!R.spoerFoerKravet || !K.sagt.frist.any (·.2.samme v))

/-- TE svarer på en forespørsel de ikke har svart på, og krever ikke dager på det varselet i det samme brevet. -/
def kanBegrunnes (K : Kjerne) (krevd : Option Krav) (v : Varsel) : Bool :=
  K.forespoersler.any (fun f => f.svar.isNone && f.varsel.samme v) && !(krevd.getD []).any (·.bygger v)

/-- Ingen dato i brevet er senere enn brevet, og brevene det viser til i saken, er sendt den dagen. `p` er påberopelsen som står
etter brevet. -/
def datoeneKanStemme (R : Regler) (sendt : List (Nat × Dato)) (p : Option Paaberopelse) (b : Brev) : Bool :=
  (!R.ingenDatoErSenere || (p.all (fun p => decide (p.dato ≤ b.dato)) &&
    b.innhold.varsler.all (fun v => decide (v.dato ≤ b.dato)) && b.foerstGitt.all fun x => decide (x.2 ≤ b.dato))) &&
  (!R.brevetMaaFinnes || b.innhold.varsler.all fun v => match v.sted with
    | .brev n => decide ((n, v.dato) = (b.nr, b.dato) ∨ (n, v.dato) ∈ sendt)
    | _ => true)

/-- Brevet retter bare datoer. -/
def Innhold.retterBareDatoer : Innhold → Bool
  | .te o om vs begr => vs.isEmpty && begr.isEmpty && (o.isSome || om.vederlag.isSome || om.frist.isSome) &&
    (match o with
      | none | some (.korrigererDatoen _) => true
      | some (.viserTil vs) => vs.all fun x => x.1.samme x.2
      | _ => false) &&
    [Slag.vederlag, .frist].all fun s => match om.hent s with
      | none => true
      | some (.viserTil vs) => vs.all fun x => x.2.1.samme x.2.2
      | _ => false
  | .bh .. => false

/-- Korrigerer brevet dagen pålegget ble mottatt, eller dagen TE ble klar over forholdet, sier det ikke noe annet (MM-U59 punkt 10). -/
def Innhold.korrigererForSeg : Innhold → Bool
  | .te (some (.korrigererDatoen _)) om vs begr => om.vederlag.isNone && om.frist.isNone && vs.isEmpty && begr.isEmpty
  | _ => true

/-- En stengt sak tar bare imot rettinger av datoer (OV-U150 punkt 7). Dokumentene er uansett uten virkning. -/
def gyldig (R : Regler) (K : Kjerne) (b : Brev) : Bool :=
  (!erStengt R K || (R.stengtTarDatoer && b.innhold.retterBareDatoer)) && (!R.ugyldigAvvises ||
  match b.innhold with
  | .te o om vs begr =>
    let K' := { K with forhold := K.forhold.etterTe o, spor := .lag (sporEtterForholdet R K o) }
    (K.begynt || !R.begynnerMedPaaberopelsen || (match o with | some (.paaberoper _) => true | _ => false)) &&
    o.all (forholdetKanSendes R K) &&
    [Slag.vederlag, .frist].all (fun s => (om.hent s).all (handlingenKanSendes R K' s)) &&
    begr.all (kanBegrunnes K (kravetI om.frist)) &&
    vs.all (fun (p, g) => p.harGrunn || decide (g = 0)) &&
    datoeneKanStemme R K.sendt K'.forhold.paaberopt b &&
    (!R.korrigeringenErEgetBrev || b.innhold.korrigererForSeg)
  | .bh t om vs spoer =>
    K.begynt && t.all (svaretOmForholdetKanSendes R K) &&
    [Slag.vederlag, .frist].all (fun s => (om.hent s).all (svaretKanSendes R K s)) &&
    vs.all (fun (v, i) => varseletKanBesvares R K v i) &&
    spoer.all (kanSpoerres R K) &&
    datoeneKanStemme R K.sendt none b)

/-! ## Én hendelse til -/

def stegBrev (R : Regler) (s : Sak) (b : Brev) : Sak :=
  if gyldig R s.kjerne b then { s with kjerne := virkning R s.kjerne b, brevene := s.brevene ++ [b] } else s

/-- Hver frist står høyst én gang i endringsordren. At den svarer på hvert krav som står (EO-U49 punkt 69), kontrollerer skjemaet før
den sendes. -/
def ordrenKanGis (R : Regler) (K : Kjerne) (o : Ordre) : Bool :=
  K.begynt && !avsluttet R K && !(R.ordrenStenger && K.ordre.isSome) && (!o.paaPapir || R.papirordrenVirker) && ulike (·.1) o.dager

/-- En endringsordre fra løsningen sier at BH er enig i forholdet, når det er påberopt (EO-U49 punkt 15 og 19). En på papir er ikke et
svar i saken (P7). -/
def medOrdre (R : Regler) (K : Kjerne) (o : Ordre) : Kjerne := { K with
  ordre := some o
  forhold := if R.ordrenGodkjennerForholdet && !(R.papirordrenErIkkeSvar && o.paaPapir) && K.forhold.paaberopt.isSome
    then K.forhold.etterBh (some (.alltid .godkjent)) else K.forhold }

def steg (R : Regler) (s : Sak) : Hendelse → Sak
  | .brev b => stegBrev R s b
  | .dokument d => if R.bareBrevVirker then { s with dokumentene := s.dokumentene ++ [d] } else stegBrev R s d
  | .ordre o => if ordrenKanGis R s.kjerne o then { s with kjerne := medOrdre R s.kjerne o } else s

def kjoerFra (R : Regler) (s : Sak) (h : List Hendelse) : Sak := h.foldl (steg R) s
/-! ## En ny sak om et forhold som er trukket, eller der avslaget er godtatt (59 B) -/

/-- Det samme stedet, sett fra den nye saken. Brevene har ulike numre, også på tvers av sakene. -/
def Sted.fraNySak : Sted → Sted
  | .brev n => .annenSak n
  | x => x
def Varsel.fraNySak (v : Varsel) : Varsel := { v with sted := v.sted.fraNySak }

/-- Det som følger varslene til den nye saken. Kravene og de andre svarene gjør det ikke. -/
structure Arv where
  /-- forespørslene etter 33.6.2, med svaret, eller med datoen når de ikke er besvart -/
  forespoersler : List Forespoersel := []
  /-- det TE sa om når dagene ble krevd (VS-U147), til de retter datoen -/
  sagt : List (Navn × Varsel) := []
  /-- og hvilke varsler etter 33.4 dagene bygde på (60 A) -/
  bygde : List (Navn × Varsel × Varsel) := []
deriving DecidableEq, Repr

def Forespoersel.fraNySak (f : Forespoersel) : Forespoersel := { f with
  varsel := f.varsel.fraNySak, svar := f.svar.map fun s => { s with sted := s.sted.fraNySak }
  byttet := f.byttet.map fun x => (x.1, x.2.fraNySak), arvet := true }

def Kjerne.arv (K : Kjerne) : Arv where
  forespoersler := K.forespoersler.map (·.fraNySak)
  sagt := (K.sagt.frist.filter fun x => decide (x.2.punkt = .p33_6_1)).map fun x => (x.1, x.2.fraNySak)
  bygde := K.bygde.map fun x => (x.1, x.2.1.fraNySak, x.2.2.fraNySak)

def nySak (a : Arv) : Sak := { kjerne := { forespoersler := a.forespoersler, sagt := ⟨[], a.sagt⟩, bygde := a.bygde } }

/-- Saken etter hendelsene. `a` er det som følger varslene fra en avsluttet sak. -/
def kjoer (R : Regler) (h : List Hendelse) (a : Arv := {}) : Sak := kjoerFra R (nySak a) h

end HeleBrev
