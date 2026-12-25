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
  /-- OV-U144 punkt 2: kravene faller bort når TE godtar avslaget eller trekker påberopelsen -/
  kraveneFallerBort : Bool := true
  /-- KA-U92: TE kan godta det siste avslaget på forholdet også etter en ny påberopelse -/
  sisteAvslagKanGodtas : Bool := true
  /-- P12: det gjelder bare avslaget, ikke en innsigelse der BH ellers godkjente forholdet -/
  bareAvslagetFraFoer : Bool := true
  /-- P19: bare en endringsordre sperrer for å trekke påberopelsen, også når TE har godtatt avslaget -/
  avsluttetKanTrekkes : Bool := true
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
  /-- arbeidsvalg til 58: TE sier hvor mange dager som bygger på et varsel BH har spurt om, som en egen del av kravet -/
  egenDel : Bool := true
  /-- OV-U115 punkt 5a: ber BH om tilbud, er det ikke sammenfall om kravposten -/
  tilbudGirIkkeSammenfall : Bool := true
  /-- OV-U115 punkt 5a og KA-U71: ber BH om tilbud, godtar de ikke oppgjørsformen, heller ikke for det tilfellet at den gjelder -/
  tilbudUtenGodtakelse : Bool := true
  /-- P12 og T8: merknaden om at varselet etter 34.4 kom for sent, hindrer ikke sammenfall -/
  merknadenHindrerIkke : Bool := true
  /-- OV-U147: et nytt avslag åpner ikke en avsluttet sak -/
  nyttAvslagAapnerIkke : Bool := true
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
  etter den bestemmelsen. -/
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
deriving DecidableEq, Repr

structure Kravpost where
  navn : Navn
  oppgjoer : Oppgjoer
  varsler : List Varsel := []
  /-- kravposten er for utgifter som skal varsles særskilt etter 34.1.3 (T6, OV-U115 punkt 19). Kontrakten avgjør hvilke det er. -/
  saerskilt : Bool := false
deriving DecidableEq, Repr

/-- Kravposten bygger på varselet, også når TE har rettet datoen. -/
def Kravpost.bygger (p : Kravpost) (v : Varsel) : Bool := p.varsler.any fun w => v.samme w

/-- Kravposten bygger ikke på et annet varsel etter 33.4 enn `v`, som er etter 33.4. -/
def Kravpost.bare334 (p : Kravpost) (v : Varsel) : Bool :=
  p.varsler.all fun w => decide (w.punkt ≠ .p33_4 ∨ v.sted = w.sted ∧ v.gjelder = w.gjelder)

/-- Hele kravet om vederlaget eller fristen. For fristen er hver kravpost dagene for en frist (VS-U88 punkt 12). Har BH spurt om et varsel,
er dagene som bygger på det, en egen kravpost, og dagene for fristen er summen (58). Navnet er det samme i alle versjonene. -/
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

/-- Det første svaret på en forespørsel: brevet, og dagene som bygger på varselet for hver kravpost. Uten dager er det en begrunnelse. -/
structure SvarPaaForespoersel where
  nr : Nat
  dato : Dato
  dager : Option (List (Navn × Nat))
deriving DecidableEq, Repr

/-- En forespørsel etter 33.6.2 om ett varsel etter 33.4 (58). -/
structure Forespoersel where
  /-- brevet BH spurte i, og dagen -/
  nr : Nat
  spurt : Dato
  varsel : Varsel
  svar : Option SvarPaaForespoersel := none
deriving DecidableEq, Repr

structure Kjerne where
  begynt : Bool := false
  /-- det saken gjelder -/
  grunn : Option Grunn := none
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
  /-- varslene TE har sendt eller vist til i saken -/
  varslet : List Varsel := []
  /-- varslene BH har hatt en innsigelse mot i et brev -/
  innsagt : List Varsel := []
  /-- brevene TE har sendt, med datoen -/
  sendt : List (Nat × Dato) := []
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

/-- BH avslår, også for det tilfellet at innsigelsen ikke fører fram. -/
def heltAvslag (t : Tilfeller Standpunkt) : Bool := decide (t.foerst = .avslaatt ∧ t.ellers = .avslaatt)

/-- Påberopelsen står, eller BH har godkjent forholdet for det tilfellet at innsigelsen TE har godtatt, ikke fører fram (OV-U147,
HF-U35 punkt 10). -/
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

/-- Et nytt avslag åpner ikke en sak der TE har godtatt det forrige, og ingenting står. -/
def Forhold.etterBh (R : Regler) (f : Forhold) : Option (Tilfeller Standpunkt) → Forhold
  | none => f
  | some t => { f with
      svar := some t, besvart := true
      avslagetGodtatt := R.nyttAvslagAapnerIkke && f.avslagetGodtatt && !f.aapent R && heltAvslag t }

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
  | _ => 0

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

/-- Det første svaret er kravet når en kravpost bygger på varselet, og ellers begrunnelsen. `krav` er fristkravet som står etter brevet, og
`k` er brevet det ble sendt i. Et senere krav er ikke et nytt svar («V4 og V3»). -/
def Forespoersel.etterTe (f : Forespoersel) (krav : Option Krav) (k : Nat × Dato) (begrunner : List Varsel) (b : Nat × Dato) : Forespoersel :=
  if f.svar.isSome then f
  else match (krav.getD []).filter (·.bygger f.varsel) with
    | [] => if begrunner.any f.varsel.samme then { f with svar := some ⟨b.1, b.2, none⟩ } else f
    | ps => { f with svar := some ⟨k.1, k.2, some (ps.map fun p => (p.navn, p.oppgjoer.tall))⟩ }

/-- Svaret på forespørselen er selv et varsel, etter 33.6.2 (P8). -/
def Forespoersel.svarsvarsel (f : Forespoersel) : Option Varsel := f.svar.map fun s => ⟨.p33_6_2, .brev s.nr, s.dato, f.nr⟩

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

/-- TE påberoper, trekker eller godtar. Et kort brev om varselet eller datoen er ikke noe nytt om forholdet. -/
def nyttOmForholdet : Option OmForholdet → Bool
  | none | some (.viserTil _) | some (.korrigererDatoen _) => false
  | _ => true

def OmForholdet.grunn : Option OmForholdet → Option Grunn
  | some (.paaberoper p) => some p.grunn
  | _ => none

/-- TE har sagt at dagene for fristen ble krevd før BH spurte, og har ikke rettet datoen (S57 A). -/
def Kjerne.sagtFoer (R : Regler) (K : Kjerne) (spurt : Dato) (p : Kravpost) : Bool :=
  R.vernetKreverForespoerselFoerst && krevdeFoer spurt
    (if R.opplysningenStaar then (K.sagt.frist.filter fun x => decide (x.1 = p.navn)).map (·.2) else p.varsler)

/-- Forespørselen om varselet kravposten bygger på. -/
def Kjerne.forespoerselen (R : Regler) (K : Kjerne) (p : Kravpost) : Option Forespoersel :=
  K.forespoersler.find? fun f => p.bygger f.varsel || !R.forespoerselenGjelderVarselet

/-- Dagene BH ikke kan si at kom for sent: dagene i svaret på forespørselen om varselet, i det kravet og i et senere krav som viser til
det (T4 og T3, 33.6.2 fjerde ledd, 58). -/
def vern (R : Regler) (K : Kjerne) (p : Kravpost) : Option Nat :=
  match K.forespoerselen R p with
  | some ⟨_, spurt, _, some ⟨nr, _, some dager⟩⟩ =>
    if K.sagtFoer R spurt p then none
    else if decide (nr = K.fristkrav) || p.varsler.any (fun v => decide ((v.punkt = .p33_6_1 ∨ v.punkt = .p33_6_2) ∧ v.sted = .brev nr))
    then (dager.find? fun d => decide (d.1 = p.navn)).map (·.2) else none
  | _ => none

/-- Varselet er svaret på forespørselen, og dagene i det er vernet for kravposten. -/
def erVernet (R : Regler) (K : Kjerne) (p : Kravpost) (v : Varsel) : Bool :=
  R.vernetFoelgerDagene && (vern R K p).isSome && decide (v.punkt = .p33_6_1) &&
  (K.forespoerselen R p).any fun f => f.svar.any fun s => decide (v.sted = .brev s.nr)

/-- Dagene i varselet er vernet for alle kravpostene TE har sagt at bygger på det. -/
def svaretErVernet (R : Regler) (K : Kjerne) (v : Varsel) : Bool :=
  let paa := K.sagt.frist.filter fun x => v.samme x.2
  R.vernetFoelgerDagene && decide (v.punkt = .p33_6_1) && !paa.isEmpty && paa.all fun x =>
    K.forespoersler.any fun f => !K.sagtFoer R f.spurt ⟨x.1, .sum 0, [], false⟩ && f.svar.any fun s =>
      decide (v.sted = .brev s.nr) && (s.dager.getD []).any fun d => decide (d.1 = x.1)

/-- Varslene innsigelsene i svaret gjelder, av dem svaret er bygget på. -/
def Tilfeller.mot (t : Tilfeller α) (varsler : List Varsel) : List Varsel :=
  t.innsigelser.flatMap fun
    | .forSent q bare => if bare.isEmpty then varsler.filter fun v => decide (v.punkt = q) else bare
    | _ => []

/-- Varslene svaret på kravposten har en innsigelse eller en merknad mot. Uten en avgrensning gjelder den ikke de vernede dagene. -/
def motPosten (R : Regler) (K : Kjerne) (p : Kravpost) (l : Ledd) : List Varsel :=
  l.svar.mot ((p.varsler ++ ((K.forespoerselen R p).bind (·.svarsvarsel)).toList).filter fun v => !erVernet R K p v) ++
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
    let forespoersler := K.forespoersler.map (·.etterTe spor.frist.krav (fristkrav, kravdato.frist) begr (b.nr, b.dato))
    { K with
      begynt := true
      grunn := K.grunn.or (OmForholdet.grunn o)
      forhold := K.forhold.etterTe o
      spor, kravdato, fristkrav, forespoersler
      paaberoptDato := if (OmForholdet.grunn o).isSome then b.dato else K.paaberoptDato
      sagt := .lag fun s => sagtEtter (K.sagt.hent s) (om.hent s)
      varslet := unike (K.varslet ++ b.innhold.varsler ++ (vs.map fun (p, g) => ⟨p, .brev b.nr, b.dato, g⟩) ++
        forespoersler.filterMap (·.svarsvarsel))
      sendt := K.sendt ++ [(b.nr, b.dato)]
      varsletSiden := (!nyttOmForholdet o && K.varsletSiden) || !vs.isEmpty }
  | .bh t om vs spoer => { K with
      forhold := K.forhold.etterBh R t
      spor := .lag fun s => (K.spor.hent s).etterBh R (om.hent s)
      forespoersler := K.forespoersler ++ spoer.toList.map fun v => { nr := b.nr, spurt := b.dato, varsel := v }
      innsagt := unike (K.innsagt ++ innsigelserMot R K t om vs) }

/-! ## Sammenfallen og utfallet -/

/-- BH godkjenner kravposten som krevd og uten innsigelse. Merknaden etter 34.4 hindrer det ikke. -/
def Ledd.godkjenner (R : Regler) (p : Kravpost) (l : Ledd) : Bool :=
  decide (l.svar = .alltid p.oppgjoer) && !l.berOmTilbud && (R.merknadenHindrerIkke || l.merknad.isNone)

/-- BH godkjenner hver kravpost (OV-U115 punkt 25, GR-U38). -/
def stemmer (R : Regler) : Krav → Svar → Bool := alleLedd (Ledd.godkjenner R)

/-- Det partene sier det samme om for kravposten når TE godtar svaret. Ber BH om tilbud, venter den på tilbudet. -/
def Ledd.sammenfall (R : Regler) (p : Kravpost) (l : Ledd) : Option (Navn × Oppgjoer) :=
  if R.tilbudGirIkkeSammenfall && l.berOmTilbud then none
  else some (p.navn, if R.innsigelsenGodtasMed then l.svar.foerst else l.svar.naar [])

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

/-- Ingenting står (OV-U147). -/
def avsluttet (R : Regler) (K : Kjerne) : Bool := K.begynt && !K.forhold.aapent R && !K.varsletSiden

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

/-- Bestemmelsene BH kan gjøre innsigelse etter mot kravposten. Innsigelsen etter 34.4 er bare en merknad i brevet (T8). -/
def innsigelsenPasser (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) : Punkt → Bool
  | .p32_2 | .p34_4 => false
  | .p33_4 => decide (s = .frist)
  | .p33_6_1 => decide (s = .frist) && (!R.vernetFoelgerDagene || (vern R K p).all fun n => decide (n < p.oppgjoer.tall))
  | .p33_6_2 => decide (s = .frist) && (K.forespoerselen R p).any (·.svar.isSome)
  | .p34_1_2 => decide (s = .vederlag) && !K.erEndring
  | .p34_1_3 => decide (s = .vederlag) && p.saerskilt
  | .p34_3_3 => decide (s = .vederlag ∧ p.oppgjoer = .form .justerteEnhetspriser)

/-- Innsigelsene med et eget tall BH kan gjøre mot kravposten. -/
def kanGjoeres (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) : Innsigelse → Bool
  | .forSent q bare => innsigelsenPasser R K s p q && (decide (q ≠ .p33_6_2) || bare.isEmpty) && bare.all fun v => decide (v.punkt = q ∧ v ∈ p.varsler) && !erVernet R K p v
  | .ikkeHindret => decide (s = .frist)
  | .annenForm => decide (s = .vederlag ∧ p.oppgjoer = .form .justerteEnhetspriser)

/-- Rekkefølgen i svaret: T5, T6, oppgjørsformen og T7 for vederlaget, og T2, T4, hindringen og T3 for fristen (P15, VS-U88
punkt 16). -/
def Innsigelse.plass : Innsigelse → Nat
  | .forSent .p32_2 _ | .forSent .p33_4 _ | .forSent .p34_1_2 _ => 0
  | .forSent .p33_6_2 _ | .forSent .p34_1_3 _ => 1
  | .ikkeHindret | .annenForm => 2
  | .forSent .p33_6_1 _ | .forSent .p34_3_3 _ | .forSent .p34_4 _ => 3

/-- Fører innsigelsen fram, er kravposten tapt, eller fremdriften ikke hindret. Gjelder den bare noen av varslene kravposten bygger på,
er resten ikke tapt, og delene er lagt sammen (P15). -/
def Innsigelse.tap (p : Kravpost) : Innsigelse → Bool
  | .forSent q bare => decide (q = .p33_4 ∨ q = .p33_6_2 ∨ q = .p34_1_2) &&
      (bare.isEmpty || p.varsler.all fun v => decide (v.punkt ≠ q ∨ v ∈ bare))
  | .ikkeHindret => true
  | .annenForm => false

/-- `a` er ikke bedre for TE enn `b`. En oppgjørsform uten beløp kan ikke sammenlignes. -/
def ikkeMer : Oppgjoer → Oppgjoer → Bool
  | .sum a, .sum b => decide (a ≤ b)
  | _, _ => true

def Oppgjoer.erSum : Oppgjoer → Bool
  | .sum _ => true
  | _ => false

def Oppgjoer.erForm : Oppgjoer → Bool
  | .form _ => true
  | _ => false

/-- Svaret er begrenset etter `q`. Et beløp er begrenset i seg selv. -/
def Oppgjoer.begrens (q : Punkt) : Oppgjoer → Oppgjoer
  | .form f => .begrenset f [q]
  | .begrenset f qs => .begrenset f (q :: qs)
  | .sum n => .sum n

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
  (!R.tapGirNull || !i.tap p || decide (a = .sum 0)) &&
  (!R.vernetFoelgerDagene || !i.er .p33_6_1 || (vern R K p).all fun n => decide (min n nei.ellers.tall ≤ a.tall)) &&
  (!R.begrensningenSies || [Punkt.p34_1_3, .p34_3_3].all fun q => !i.er q ||
    if nei.foerst.erSum then a.erSum else decide (a = nei.foerst.begrens q)) &&
  (!R.annenFormErEnAnnen || ((decide (i ≠ .annenForm) || (a.erForm && decide (a ≠ p.oppgjoer))) &&
    (!i.er .p34_3_3 || nei.foerst.erSum || decide (nei.foerst = p.oppgjoer))))

/-- Tallene for én kravpost henger sammen (P15). -/
def leddetKanSendes (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) (t : Tilfeller Oppgjoer) : Bool :=
  t.innsigelser.all (kanGjoeres R K s p) && t.hver (tallKanStemme R K p) &&
  t.alle (fun a => (!R.fristenHarDager || decide (s ≠ .frist) || a.erSum) && (!R.ikkeMerEnnKravet || ikkeMer a p.oppgjoer)) &&
  (!R.formenHarIkkeBeloep || p.oppgjoer.erSum || t.alle fun a => !a.erSum || decide (a = .sum 0)) &&
  (!R.begrensningenSies || !t.ellers.erBegrenset || decide (t.ellers = p.oppgjoer))

/-- BH godtar oppgjørsformen TE krever, om enn begrenset eller bare for det tilfellet at den gjelder. -/
def Ledd.godtarFormen (p : Kravpost) (l : Ledd) : Bool :=
  !l.svar.alle fun
    | .form f | .begrenset f _ => decide (p.oppgjoer ≠ .form f)
    | .sum _ => true

/-- BH kan be om tilbud for en kravpost med en oppgjørsform de ikke godtar (OV-U115 punkt 5a, KA-U71). Merknaden gjelder regningsarbeid (T8). -/
def Ledd.kanSendes (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) (l : Ledd) : Bool :=
  leddetKanSendes R K s p l.svar &&
  (!l.berOmTilbud || (decide (s = .vederlag) && p.oppgjoer.erForm && (!R.tilbudUtenGodtakelse || !l.godtarFormen p))) &&
  l.merknad.all fun vs => decide (s = .vederlag ∧ p.oppgjoer = .form .regning) && vs.all fun v => decide (v.punkt = .p34_4 ∧ v ∈ p.varsler)

def svaretKanSendes (R : Regler) (K : Kjerne) (s : Slag) (sv : Svar) : Bool :=
  (K.spor.hent s).krav.any (fun k => alleLedd (Ledd.kanSendes R K s) k sv) &&
  (!R.hindringenGjelderHele || sv.all (fun l => decide (.ikkeHindret ∈ l.svar.innsigelser)) || sv.all fun l => decide (.ikkeHindret ∉ l.svar.innsigelser))

/-- BH kan svare på forholdet når det er påberopt, også etter at TE har godtatt avslaget (OV-U146 punkt 2). Et for sent varsel
etter 32.2 gir avslag. Frafallet står alene (GR-U41 punkt 2). -/
def svaretOmForholdetKanSendes (R : Regler) (K : Kjerne) (t : Tilfeller Standpunkt) : Bool :=
  K.forhold.paaberopt.any fun p =>
    decide (t.innsigelser.length ≤ 1) && t.innsigelser.all (fun i => decide (i = .forSent .p32_2) && p.grunn.erEndring) &&
    (!R.tapGirNull || t.innsigelser.isEmpty || decide (t.foerst = .avslaatt)) &&
    (decide (t.foerst ≠ .frafalt ∧ t.ellers ≠ .frafalt) || (decide (t = .alltid .frafalt) && p.grunn.kanFrafalles))

def ulike {β γ : Type} [DecidableEq γ] (f : β → γ) : List β → Bool
  | [] => true
  | x :: xs => xs.all (fun y => decide (f y ≠ f x)) && ulike f xs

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

/-- Har BH spurt om et varsel kravposten bygger på, bygger den ikke på et annet varsel etter 33.4. TE sier dermed hvor mange dager det er
(arbeidsvalg til 58). -/
def erEgenDel (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) : Bool :=
  !R.egenDel || decide (s ≠ .frist) || K.forespoersler.all fun f => !p.bygger f.varsel || p.bare334 f.varsel

/-- `K` er etter det TE sier om forholdet i det samme brevet. -/
def kravetKanSendes (R : Regler) (K : Kjerne) (s : Slag) (k : Krav) (trekker : List Navn) : Bool :=
  (!R.kravKreverForholdet || K.forhold.staar) && !k.isEmpty && ulike (·.navn) k &&
  (!R.alleKravposterMed || ((K.spor.hent s).krav.getD []).all fun p =>
    decide (p.navn ∈ trekker) || k.any fun q => decide (q.navn = p.navn)) &&
  trekker.all (fun n => k.all fun p => decide (p.navn ≠ n)) &&
  k.all fun p => varsleneKanStemme R s.punkter (maaVelge R K s p) p.varsler && erEgenDel R K s p &&
    (!R.fristenHarDager || decide (s ≠ .frist) || p.oppgjoer.erSum) &&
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
      k.all fun p => varsleneKanStemme R s.punkter (maaVelge R K s p) (byttVarsel vs p).varsler && erEgenDel R K s (byttVarsel vs p)

def forholdetKanSendes (R : Regler) (K : Kjerne) : OmForholdet → Bool
  | .paaberoper p => varsleneKanStemme R [.p32_2] (if p.grunn.erEndring then [.p32_2] else []) p.varsler &&
      (!R.sammeForhold || K.grunn.all fun g => decide (g = p.grunn)) &&
      -- påberoper TE forholdet på nytt etter at det ikke sto, oppgir de datoen på nytt (OV-U144 punkt 3)
      (!R.datoenKorrigeresForSeg || !K.forhold.staar || K.forhold.paaberopt.all fun q => decide (q.dato = p.dato))
  | .korrigererDatoen _ => K.forhold.paaberopt.isSome
  | .viserTil vs =>
    let naaVarsler := (K.forhold.paaberopt.map (·.varsler)).getD []
    !vs.isEmpty &&
      vs.all (fun (foer, naa) => ((K.forhold.staar && decide (foer ∈ naaVarsler)) ||
          -- datoen TE har oppgitt i en tidligere påberopelse, også når den er trukket (P11)
          (decide (foer ∈ K.varslet ∧ foer.punkt = .p32_2) && foer.samme naa)) &&
        (!R.varselFoerKravet || decide (naa.dato ≤ K.paaberoptDato))) &&
      varsleneKanStemme R [.p32_2] [] (bytt vs naaVarsler)
  | .trekker => if R.avsluttetKanTrekkes then K.forhold.paaberopt.isSome else K.forhold.aapent R
  | .godtarAvslaget => K.forhold.staar && K.forhold.svar.any fun t => decide (t.foerst = .avslaatt) &&
      (K.forhold.besvart || (R.sisteAvslagKanGodtas && (!R.bareAvslagetFraFoer || heltAvslag t)))

/-- Påberopelsen eller et krav som står, bygger på varselet. Et krav om fristforlengelse som bygger på varselet BH spurte
om, bygger også på svaret på forespørselen (T4). -/
def byggerPaa (K : Kjerne) (v : Varsel) : Bool :=
  (K.forhold.staar && K.forhold.paaberopt.any fun p => p.varsler.any v.samme) ||
  (K.forespoersler.any fun f => f.svarsvarsel.any v.samme && K.spor.frist.krav.any fun k => k.any (·.bygger f.varsel)) ||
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
  (!(R.ordrenStenger && K.ordre.isSome) || (R.stengtTarDatoer && b.innhold.retterBareDatoer)) && (!R.ugyldigAvvises ||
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
    then K.forhold.etterBh R (some (.alltid .godkjent)) else K.forhold }

def steg (R : Regler) (s : Sak) : Hendelse → Sak
  | .brev b => stegBrev R s b
  | .dokument d => if R.bareBrevVirker then { s with dokumentene := s.dokumentene ++ [d] } else stegBrev R s d
  | .ordre o => if ordrenKanGis R s.kjerne o then { s with kjerne := medOrdre R s.kjerne o } else s

def kjoerFra (R : Regler) (s : Sak) (h : List Hendelse) : Sak := h.foldl (steg R) s
def kjoer (R : Regler) (h : List Hendelse) : Sak := kjoerFra R {} h

end HeleBrev
