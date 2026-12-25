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
  /-- S53 a og HF-U35 punkt 5: et krevd beløp er over 0 kr, og en krevd frist er over 0 dager -/
  kravetErOverNull : Bool := true
  /-- VS-U146 punkt 15: begrensningen av oppgjørsformen følger av innsigelsen, og kan ikke kreves -/
  begrensningenErBareISvaret : Bool := true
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
  /-- 58 og VS-U151: BH kan ikke spørre om et varsel når TE har krevd dager som bygger på det, heller ikke i den avsluttede saken -/
  spoerFoerKravet : Bool := true
  /-- 71 B: innsigelsen etter 33.6.2 gjelder en forespørsel BH har sendt i et brev -/
  forespoerselenMaaVaereSendt : Bool := true
  /-- 58: innsigelsen etter 33.6.2 tar ikke dagene BH godkjenner for de andre varslene -/
  andreDagerStaar : Bool := true
  /-- 68 A og 71 B: gjelder innsigelsen etter 33.6.2 bare noen av varslene, fordeler BH alle tallene -/
  hvertVarselHarSittTall : Bool := true
  /-- P8 og V4: varselet BH spør om, er sendt eller står i et dokument -/
  varseletMaaFinnes : Bool := true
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
  /-- R2 og OV-U115 punkt 19: en kravpost uten beløp besvares med en oppgjørsform eller et avslag, og ikke med et beløp -/
  formenHarIkkeBeloep : Bool := true
  /-- S56 a B og OV-U115 punkt 23: innsigelsen etter 34.1.3 eller 34.3.3 begrenser oppgjørsformen, og er ikke et avslag -/
  begrensningenSies : Bool := true
  /-- OV-U115 punkt 23 og 72 B: mener BH at en annen oppgjørsform gjelder, er svaret en annen form, og avslår de justeringen, er det 0 -/
  avslagetErEtAvslag : Bool := true
  /-- 72 B: begrensningen etter 34.1.3 og 34.3.3 er for det tilfellet at enhetsprisene justeres. Avslår BH justeringen, står avslaget foran -/
  avslagetStaarFoerst : Bool := true
  /-- VS-U158: avslår BH justeringen og gjør innsigelsen, sier svaret ikke hva som gjelder ellers, og bare da -/
  restenErUsagt : Bool := true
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
  /-- P10: et brev TE viser til, er sendt, og et dokument har en dato -/
  brevetMaaFinnes : Bool := true
  /-- ingen dato er senere enn brevet (V12) -/
  ingenDatoErSenere : Bool := true
  /-- P17: varselet er ikke sendt senere enn noe krav eller noen påberopelse som har bygd på det, også de tidligere og de i en sak som er avsluttet -/
  varselFoerKravet : Bool := true
  /-- P11 og P17: datoen for et dokument endres bare i et kort brev -/
  datoenRettesIKortBrev : Bool := true
  /-- MM-U63 og P11: en retting til den samme datoen og et bytte til det samme varselet avvises -/
  byttetEndrerNoe : Bool := true
  /-- VS-U126 og VS-U127: et krav som også er varselet, sendes uten et eget varsel om det samme -/
  ikkeEtEgetVarselITillegg : Bool := true
  /-- L11: bare en endringsordre endrer fristen -/
  bareOrdrenEndrerFristen : Bool := true

def fasit : Regler := {}

/-! ## Varslene -/

/-- Bestemmelsene med en frist for å varsle eller spesifisere. -/
inductive Punkt | p32_2 | p33_4 | p33_6_1 | p33_6_2 | p34_1_2 | p34_1_3 | p34_3_3 | p34_4
deriving DecidableEq, Repr

/-- Et brev og et dokument har det samme nummeret i alle sakene. -/
inductive Sted | brev (nr : Nat) | dokument (nr : Nat)
deriving DecidableEq, Repr

/-- Varselet TE viser til (P9 og P10). Er kravet selv varselet, viser TE til brevet kravet står i. Datoen er ikke en del av varselet: Et brev har dagen
det ble sendt, og et dokument har én dato i saken, den TE sist oppga (P11). -/
structure Varsel where
  punkt : Punkt
  sted : Sted
  /-- hva varselet gjelder: hindringen etter 33.4 (58), utgiftene etter 34.1.3, grunnen etter 34.3.3 eller arbeidet etter 34.4 (P8), og
  brevet med forespørselen etter 33.6.2. Ellers 0, forholdet. -/
  gjelder : Nat
deriving DecidableEq, Repr

/-- TE bytter varselet før pila med det etter, og lar de andre stå. Står det før flere piler, byttes det med alle etter dem. -/
def bytt (vs : List (Varsel × Varsel)) (l : List Varsel) : List Varsel :=
  l.flatMap fun w => if vs.any (fun x => decide (x.1 = w)) then (vs.filter fun x => decide (x.1 = w)).map (·.2) else [w]

/-! ## Svaret: ett tall for hver innsigelse, og ett hvis ingen fører fram (P15, S45 A, S51 A) -/

inductive Innsigelse
  /-- varselet etter `p` kom for sent eller mangler. `bare` er varslene det gjelder, når det ikke er alle kravposten bygger på
  etter den bestemmelsen. Etter 33.6.2 er det varslene etter 33.4 BH spurte om, og de sies alltid: Svaret på den forespørselen kom for
  sent eller mangler. TE trenger ikke ha vist til dem i kravet (71 B). -/
  | forSent (p : Punkt) (bare : List Varsel := [])
  /-- fremdriften ble ikke hindret (VS-U88 punkt 16 og 17) -/
  | ikkeHindret
  /-- en annen oppgjørsform gjelder enn den TE krever (OV-U115 punkt 23) -/
  | annenForm
  /-- enhetsprisene skal ikke justeres (72 B) -/
  | ingenJustering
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
  /-- BH sier ikke hva de godkjenner. Bare i et svar, for det tilfellet at verken avslaget av justeringen eller innsigelsen fører fram (VS-U158) -/
  | ikkeSagt
deriving DecidableEq, Repr

/-- Delen for varselet. -/
def delen (d : List (Varsel × Nat)) (v : Varsel) : Nat := ((d.find? fun x => decide (x.1 = v)).map (·.2)).getD 0
/-- Dagene BH godkjenner for varselet. Et tall som ikke er fordelt, har ingen del, og 0 er 0 for hvert varsel. -/
def Oppgjoer.del (a : Oppgjoer) (v : Varsel) : Nat := match a with
  | .deler d => delen d v
  | _ => 0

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
deriving DecidableEq, Repr

def Kravpost.bygger (p : Kravpost) (v : Varsel) : Bool := decide (v ∈ p.varsler)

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
  /-- et kort brev om hvilket varsel kravpostene bygger på: varselet før og varselet nå (P11) -/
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

/-- Det brevet sier om dokumenter og tidligere brev. -/
structure Opplysninger where
  /-- hvor og når standpunkter i brevet først ble gitt (S38 A, presisert) -/
  foerstGitt : List (Sted × Dato) := []
  /-- datoen TE oppgir for et dokument. Har det en dato fra før, retter TE den (P10 og P11) -/
  datoer : List (Nat × Dato) := []
  /-- dokumentene TE viser til i kravet, der BH ba om dagene, og varselet etter 33.4 de gjaldt (VS-U156) -/
  spurtI : List (Nat × Varsel) := []
deriving DecidableEq, Repr

structure Brev where
  nr : Nat
  dato : Dato
  innhold : Innhold
  om : Opplysninger := {}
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

/-- Det første svaret på en forespørsel: brevet, datoen og dagene for hver frist som bygger på varselet. En begrunnelse har ingen dager. -/
structure SvarPaaForespoersel where
  nr : Nat
  dato : Dato
  dager : List (Navn × Nat)
deriving DecidableEq, Repr

/-- En forespørsel etter 33.6.2 om ett varsel etter 33.4, i et brev fra BH (58). -/
structure Forespoersel where
  /-- brevet BH spurte i, og dagen -/
  nr : Nat
  spurt : Dato
  varsel : Varsel
  svar : Option SvarPaaForespoersel := none
deriving DecidableEq, Repr

/-- Et dokument TE sier at BH ba om dagene i, og det første kravet som viste til det (VS-U156). -/
structure SpurtIDokument where
  dokument : Nat
  varsel : Varsel
  svar : SvarPaaForespoersel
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
  /-- forespørslene TE viser til i et dokument. Ingen regel leser dem -/
  spurtIDokument : List SpurtIDokument := []
  /-- varslene hvert krav og hver påberopelse har bygd på, med dagen kravet eller påberopelsen ble sendt, også fra den avsluttede saken (P17) -/
  bygdPaa : List (Varsel × Dato) := []
  /-- varslene TE har sendt eller vist til i saken -/
  varslet : List Varsel := []
  /-- og i de avsluttede sakene -/
  andreVarsler : List Varsel := []
  /-- varslene BH har hatt en innsigelse mot i et brev -/
  innsagt : List Varsel := []
  /-- brevene TE har sendt, med datoen, også i de avsluttede sakene (P10) -/
  sendt : List (Nat × Dato) := []
  /-- datoene TE har oppgitt for dokumentene, også i de avsluttede sakene. Den første for et dokument er den som gjelder (P11) -/
  datoer : List (Nat × Dato) := []
  ordre : Option Ordre := none
deriving DecidableEq, Repr

/-- Datoen for et brev er dagen det ble sendt. Datoen for et dokument er den TE sist oppga. -/
def Kjerne.datoen (K : Kjerne) : Sted → Option Dato
  | .brev n => (K.sendt.find? fun x => decide (x.1 = n)).map (·.2)
  | .dokument n => (K.datoer.find? fun x => decide (x.1 = n)).map (·.2)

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

/-- Det første svaret er brevet som gjør at en frist bygger på varselet, enten det er et nytt krav eller et kort brev, og ellers begrunnelsen. `krav` er
fristkravet som står etter brevet. Et senere krav er ikke et nytt svar («V4 og V3»). -/
def Forespoersel.etterTe (f : Forespoersel) (krav : Option Krav) (begrunner : List Varsel) (b : Nat × Dato) : Forespoersel :=
  if f.svar.isSome then f
  else match (krav.getD []).filter (·.bygger f.varsel) with
    | [] => if f.varsel ∈ begrunner then { f with svar := some ⟨b.1, b.2, []⟩ } else f
    | ps => { f with svar := some ⟨b.1, b.2, ps.map fun p => (p.navn, p.oppgjoer.tall)⟩ }

/-- Svaret på forespørselen er selv et varsel, etter 33.6.2 (P8). -/
def Forespoersel.svarsvarsel (f : Forespoersel) : Option Varsel := f.svar.map fun s => ⟨.p33_6_2, .brev s.nr, f.nr⟩

/-- Dokumentene TE viser til i brevet for første gang, med dagene de krever på varselet (VS-U156). -/
def nyeSpurtIDokument (foer : List SpurtIDokument) (krav : Option Krav) (b : Brev) : List SpurtIDokument :=
  (b.om.spurtI.filter fun x => !foer.any fun y => decide (y.dokument = x.1 ∧ y.varsel = x.2)).map fun x =>
    ⟨x.1, x.2, b.nr, b.dato, ((krav.getD []).filter (·.bygger x.2)).map fun p => (p.navn, p.oppgjoer.tall)⟩

/-- Varslene brevet viser til. -/
def Handling.varsler : Handling → List Varsel
  | .krever k _ => k.flatMap (·.varsler)
  | .viserTil vs => vs.map (·.2.2)
  | _ => []

def OmForholdet.varsler : OmForholdet → List Varsel
  | .paaberoper p => p.varsler
  | .viserTil vs => vs.map (·.2)
  | _ => []

/-- Varslene TE viser til i brevet. -/
def Innhold.varsler : Innhold → List Varsel
  | .te o om _ _ => ((o.map (·.varsler)).getD []) ++ [Slag.vederlag, .frist].flatMap fun s => ((om.hent s).map (·.varsler)).getD []
  | .bh .. => []

def OmForholdet.grunn : Option OmForholdet → Option Grunn
  | some (.paaberoper p) => some p.grunn
  | _ => none

/-- Det løsningen viser byggherren når de svarer på fristen, og totalentreprenøren når de godtar svaret (67 B og 71 B): hver forespørsel, med varselet, datoen
og svaret, og fristene som bygger på varselet nå. Ingen regel leser det. -/
structure Opplysning where
  /-- brevet BH spurte i, eller dokumentet TE sier at forespørselen står i -/
  sted : Sted
  spurt : Option Dato
  varsel : Varsel
  svar : Option SvarPaaForespoersel
  fristene : List Navn
deriving DecidableEq, Repr

def Kjerne.opplysningene (K : Kjerne) : List Opplysning :=
  let fristene (v : Varsel) : List Navn := ((K.spor.frist.krav.getD []).filter (·.bygger v)).map (·.navn)
  K.forespoersler.map (fun f => ⟨.brev f.nr, some f.spurt, f.varsel, f.svar, fristene f.varsel⟩) ++
  K.spurtIDokument.map fun x => ⟨.dokument x.dokument, K.datoen (.dokument x.dokument), x.varsel, some x.svar, fristene x.varsel⟩

/-- Varslene hver frist bygger på nå, med datoen. Løsningen viser dem ved siden av forespørslene (71 B). -/
def Kjerne.varsleneVises (K : Kjerne) : List (Navn × List (Varsel × Option Dato)) :=
  (K.spor.frist.krav.getD []).map fun p => (p.navn, p.varsler.map fun v => (v, K.datoen v.sted))

/-- Forespørslene innsigelsen etter 33.6.2 gjelder. -/
def Kjerne.spurtOm (K : Kjerne) (om : List Varsel) : List Forespoersel := K.forespoersler.filter fun f => decide (f.varsel ∈ om)

/-- Varslene innsigelsene i svaret gjelder, av dem svaret er bygget på. `svarene` er svarene på forespørslene om varslene. -/
def Tilfeller.mot (t : Tilfeller α) (varsler : List Varsel) (svarene : List Varsel → List Varsel := fun _ => []) : List Varsel :=
  t.innsigelser.flatMap fun
    | .forSent .p33_6_2 om => svarene om
    | .forSent q bare => if bare.isEmpty then varsler.filter fun v => decide (v.punkt = q) else bare
    | _ => []

/-- Varslene svaret på kravposten har en innsigelse eller en merknad mot. -/
def motPosten (K : Kjerne) (p : Kravpost) (l : Ledd) : List Varsel :=
  l.svar.mot p.varsler (fun om => (K.spurtOm om).filterMap (·.svarsvarsel)) ++
  match l.merknad with
  | some vs => if vs.isEmpty then p.varsler.filter fun v => decide (v.punkt = .p34_4) else vs
  | none => []

/-- Varslene BH har en innsigelse mot i brevet. -/
def innsigelserMot (K : Kjerne) (t : Option (Tilfeller Standpunkt)) (om : Begge (Option Svar)) (vs : List (Varsel × Bool)) :
    List Varsel :=
  ((t.map fun t => t.mot ((K.forhold.paaberopt.map (·.varsler)).getD [])).getD []) ++
  ([Slag.vederlag, .frist].flatMap fun s => (List.zipWith (motPosten K)
    ((K.spor.hent s).krav.getD []) ((om.hent s).getD [])).flatten) ++
  (vs.filter (·.2)).map (·.1)

/-- Varslene kravene og påberopelsen bygger på når TE har sendt brevet dagen `d`, med dagen hver av dem ble sendt. -/
def byggerEtter (K : Kjerne) (d : Dato) (o : Option OmForholdet) (om : Begge (Option Handling)) : List (Varsel × Dato) :=
  (match o with
    | some (.paaberoper p) => p.varsler.map (·, d)
    | some (.viserTil vs) => vs.map fun x => (x.2, K.paaberoptDato)
    | _ => []) ++
  [Slag.vederlag, .frist].flatMap fun s => match om.hent s with
    | some (.krever k _) => k.flatMap fun p => p.varsler.map (·, d)
    | some (.viserTil vs) => vs.map fun y => (y.2.2, K.kravdato.hent s)
    | _ => []

def virkning (R : Regler) (K : Kjerne) (b : Brev) : Kjerne :=
  match b.innhold with
  | .te o om vs begr =>
    let spor : Begge Spor := .lag fun s => (sporEtterForholdet R K o s).etterTe R (om.hent s)
    let forespoersler := K.forespoersler.map (·.etterTe spor.frist.krav begr (b.nr, b.dato))
    { K with
      begynt := true
      forhold := K.forhold.etterTe o
      spor, forespoersler
      kravdato := .lag fun s => if (kravetI (om.hent s)).isSome then b.dato else K.kravdato.hent s
      spurtIDokument := K.spurtIDokument ++ nyeSpurtIDokument K.spurtIDokument spor.frist.krav b
      paaberoptDato := if (OmForholdet.grunn o).isSome then b.dato else K.paaberoptDato
      bygdPaa := unike (K.bygdPaa ++ byggerEtter K b.dato o om)
      varslet := unike (K.varslet ++ b.innhold.varsler ++ (vs.map fun (p, g) => ⟨p, .brev b.nr, g⟩) ++ forespoersler.filterMap (·.svarsvarsel))
      sendt := (b.nr, b.dato) :: K.sendt
      datoer := b.om.datoer ++ K.datoer }
  | .bh t om vs spoer => { K with
      forhold := K.forhold.etterBh t
      spor := .lag fun s => (K.spor.hent s).etterBh R (om.hent s)
      forespoersler := K.forespoersler ++ spoer.toList.map fun v => { nr := b.nr, spurt := b.dato, varsel := v }
      innsagt := unike (K.innsagt ++ innsigelserMot K t om vs) }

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
  | .p33_6_1 => decide (s = .frist)
  | .p33_6_2 => decide (s = .frist) && (!R.forespoerselenMaaVaereSendt || !K.forespoersler.isEmpty)
  | .p34_1_2 => decide (s = .vederlag) && !K.erEndring
  | .p34_1_3 => decide (s = .vederlag) && p.saerskilt
  | .p34_3_3 => decide (s = .vederlag ∧ p.oppgjoer = .form .justerteEnhetspriser)

/-- Innsigelsene med et eget tall BH kan gjøre mot kravposten. -/
def kanGjoeres (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) : Innsigelse → Bool
  -- 71 B: Det er nok at BH har bedt om dagene i et brev. Hva kravet bygger på nå eller har bygd på før, betyr ikke noe.
  | .forSent .p33_6_2 om => decide (s = .frist) && !om.isEmpty && ulike id om &&
      om.all fun v => decide (v.punkt = .p33_4) && (!R.forespoerselenMaaVaereSendt || K.forespoersler.any fun f => decide (f.varsel = v))
  | .forSent q bare => innsigelsenPasser R K s p q && bare.all fun v => decide (v.punkt = q ∧ v ∈ p.varsler)
  | .ikkeHindret => decide (s = .frist)
  | .annenForm | .ingenJustering => decide (s = .vederlag ∧ p.oppgjoer = .form .justerteEnhetspriser)

/-- Rekkefølgen i svaret: T5, avslaget av justeringen, T6, oppgjørsformen og T7 for vederlaget, og T2, T4, hindringen og T3 for fristen
(P15, VS-U88 punkt 16, VS-U158). -/
def Innsigelse.plass : Innsigelse → Nat
  | .forSent .p32_2 _ | .forSent .p33_4 _ | .forSent .p34_1_2 _ => 0
  | .forSent .p33_6_2 _ | .ingenJustering => 1
  | .ikkeHindret | .forSent .p34_1_3 _ => 2
  | .annenForm => 3
  | .forSent .p33_6_1 _ | .forSent .p34_3_3 _ | .forSent .p34_4 _ => 4

def Innsigelse.er (q : Punkt) : Innsigelse → Bool
  | .forSent p _ => decide (p = q)
  | _ => false

/-- Varslene der kravet er tapt når innsigelsen fører fram. Etter 33.6.2 er det dem BH spurte om. -/
def Innsigelse.rammer : Innsigelse → Varsel → Bool
  | .forSent .p33_6_2 om, v => decide (v ∈ om)
  | .forSent q bare, v => decide (q = .p33_4 ∨ q = .p34_1_2) && decide (v.punkt = q) && (bare.isEmpty || decide (v ∈ bare))
  | _, _ => false

/-- Bestemmelsen varslene som rammes, er etter. -/
def Innsigelse.punktet : Innsigelse → Punkt
  | .forSent .p33_6_2 _ => .p33_4
  | .forSent q _ => q
  | _ => .p33_4

/-- Varslene kravposten bygger på etter den samme bestemmelsen, og som innsigelsen ikke rammer. -/
def Innsigelse.andre (p : Kravpost) (i : Innsigelse) : List Varsel := p.varsler.filter fun v => decide (v.punkt = i.punktet) && !i.rammer v

/-- Fører innsigelsen fram, er kravposten tapt, eller fremdriften ikke hindret. Rammer den bare noen av varslene kravposten bygger på,
er resten ikke tapt, og delene er lagt sammen (P15). -/
def Innsigelse.tap (p : Kravpost) : Innsigelse → Bool
  | .ikkeHindret => true
  | .annenForm | .ingenJustering => false
  | .forSent q bare => decide (q = .p33_4 ∨ q = .p33_6_2 ∨ q = .p34_1_2) && ((Innsigelse.forSent q bare).andre p).isEmpty

def Oppgjoer.erSum : Oppgjoer → Bool
  | .sum _ | .deler _ => true
  | _ => false

/-- `a` er ikke bedre for TE enn `b`. En oppgjørsform uten beløp kan ikke sammenlignes. -/
def ikkeMer (a b : Oppgjoer) : Bool := !a.erSum || !b.erSum || decide (a.tall ≤ b.tall)

/-- Varslene BH spurte om i innsigelsen etter 33.6.2 i svaret. -/
def Tilfeller.spurtOm (t : Tilfeller α) : List Varsel := t.innsigelser.flatMap fun | .forSent .p33_6_2 om => om | _ => []

/-- Delene er for ulike varsler etter den samme bestemmelsen (P15). Kravposten bygger på dem, eller BH har spurt om dem og mener at dagene bygger på dem
(71 B). Dagene deles etter varslene etter 33.4. -/
def delerKanStemme (s : Slag) (p : Kravpost) (spurtOm : List Varsel) : Oppgjoer → Bool
  | .deler d => !d.isEmpty && ulike (·.1) d && d.all fun x => decide (x.1 ∈ p.varsler ∨ x.1 ∈ spurtOm) && decide (s ≠ .frist ∨ x.1.punkt = .p33_4) &&
      d.all fun y => decide (x.1.punkt = y.1.punkt)
  | _ => true

/-- Rammer innsigelsen bare noen av varslene, er delen for dem 0. Etter 33.6.2 er delen for hvert av de andre minst den BH oppgir i det neste tallet,
`nei` (58). -/
def delerStaar (p : Kravpost) (i : Innsigelse) (a nei : Oppgjoer) : Bool :=
  (match a with | .deler d => d.all fun x => !i.rammer x.1 || decide (x.2 = 0) | _ => true) &&
  (!i.er .p33_6_2 || (i.andre p).all fun v => decide (nei.del v ≤ a.del v))

/-- BH sier hvor mange dager de godkjenner for hvert av varslene. 0 er 0 for hvert av dem. -/
def Oppgjoer.fordelt (vs : List Varsel) : Oppgjoer → Bool
  | .deler d => vs.all fun v => d.any fun x => decide (x.1 = v)
  | a => decide (a = .sum 0)

/-- Gjelder innsigelsen etter 33.6.2 bare noen av varslene fristen bygger på, er hvert tall i svaret fordelt på varslene fristen bygger på, og dem BH
spurte om (68 A og 71 B). -/
def fordelingenSies (p : Kravpost) (t : Tilfeller Oppgjoer) : Bool :=
  let andre := (Innsigelse.forSent .p33_6_2 t.spurtOm).andre p
  t.spurtOm.isEmpty || andre.isEmpty || t.alle (·.fordelt (t.spurtOm ++ andre))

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

/-- Det begrensningen gjelder: det BH godkjenner ellers, eller oppgjørsformen TE krever når de ikke har sagt det. -/
def Oppgjoer.somBegrenses (p : Kravpost) : Oppgjoer → Oppgjoer
  | .ikkeSagt => p.oppgjoer
  | a => a

/-- Tallet `a` for innsigelsen `i` stemmer med resten av svaret, `nei`. -/
def tallKanStemme (R : Regler) (p : Kravpost) (i : Innsigelse) (a : Oppgjoer) (nei : Tilfeller Oppgjoer) : Bool :=
  (!R.iRekkefoelge || nei.innsigelser.all fun j => decide (i.plass < j.plass)) &&
  (!R.talleneFaller || nei.alle (ikkeMer a)) &&
  (!R.tapGirNull || !i.tap p || decide (a.samlet = .sum 0)) &&
  (!R.begrensningenSies || [Punkt.p34_1_3, .p34_3_3].all fun q => !i.er q ||
    if nei.foerst.erSum then a.erSum else decide (a = (nei.foerst.somBegrenses p).begrens q)) &&
  (!R.avslagetErEtAvslag || (decide (i ≠ .ingenJustering ∨ a = .sum 0) && (decide (i ≠ .annenForm) || (a.erForm && decide (a ≠ p.oppgjoer))))) &&
  (!R.andreDagerStaar || delerStaar p i a nei.foerst)

/-- Tallene for én kravpost henger sammen (P15). -/
def leddetKanSendes (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) (t : Tilfeller Oppgjoer) : Bool :=
  t.innsigelser.all (kanGjoeres R K s p) && t.hver (tallKanStemme R p) &&
  t.alle (fun a => (!R.fristenHarDager || decide (s ≠ .frist) || a.erSum) && (!R.ikkeMerEnnKravet || ikkeMer a p.oppgjoer) &&
    delerKanStemme s p t.spurtOm a) &&
  (!R.formenHarIkkeBeloep || p.oppgjoer.erSum || t.alle fun a => !a.erSum || decide (a.samlet = .sum 0)) &&
  (!R.begrensningenSies || !t.ellers.erBegrenset) &&
  (!R.hvertVarselHarSittTall || fordelingenSies p t)

/-- BH godtar oppgjørsformen TE krever, om enn begrenset eller bare for det tilfellet at den gjelder. -/
def Ledd.godtarFormen (p : Kravpost) (l : Ledd) : Bool :=
  !l.svar.alle fun
    | .form f | .begrenset f _ => decide (p.oppgjoer ≠ .form f)
    | .sum _ | .deler _ | .ikkeSagt => true

/-- BH har en innsigelse som begrenser oppgjørsformen. -/
def Tilfeller.begrenses (t : Tilfeller α) : Bool := t.innsigelser.any fun i => i.er .p34_1_3 || i.er .p34_3_3

/-- Krever TE justerte enhetspriser, og har BH en innsigelse som begrenser dem, er det siste ikke et avslag. Med innsigelsen etter 34.3.3 er det
oppgjørsformen TE krever, eller ikke sagt. -/
def begrenserJusteringen (p : Kravpost) (t : Tilfeller Oppgjoer) : Bool :=
  decide (p.oppgjoer ≠ .form .justerteEnhetspriser) || !t.begrenses ||
    (decide (t.ellers.samlet ≠ .sum 0) && (!t.innsigelser.any (·.er .p34_3_3) || decide (t.ellers = p.oppgjoer ∨ t.ellers = .ikkeSagt)))

/-- BH lar det siste stå usagt når de avslår justeringen og har en innsigelse som begrenser den, og bare da. Alt annet i svaret er sagt. -/
def usagtStemmer (t : Tilfeller Oppgjoer) : Bool :=
  t.hver (fun _ a _ => decide (a ≠ .ikkeSagt)) &&
  decide (t.ellers = .ikkeSagt ↔ .ingenJustering ∈ t.innsigelser) &&
  (decide (.ingenJustering ∉ t.innsigelser) || (t.begrenses && decide (.annenForm ∉ t.innsigelser)))

/-- BH kan be om tilbud for en kravpost med en oppgjørsform de ikke godtar (OV-U115 punkt 5a, KA-U71). Merknaden gjelder regningsarbeid (T8). -/
def Ledd.kanSendes (R : Regler) (K : Kjerne) (s : Slag) (p : Kravpost) (l : Ledd) : Bool :=
  leddetKanSendes R K s p l.svar &&
  -- Ber BH om tilbud, avslår de oppgjørsformen med det, og svaret trenger ikke et eget avslag.
  ((!R.avslagetStaarFoerst || l.berOmTilbud || begrenserJusteringen p l.svar) && (!R.restenErUsagt || usagtStemmer l.svar)) &&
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

/-- TE krever kroner eller dager over 0, eller en oppgjørsform. Resten er bare i svaret. -/
def Oppgjoer.kanKreves (R : Regler) : Oppgjoer → Bool
  | .sum n => !R.kravetErOverNull || decide (n ≠ 0)
  | .form _ => true
  | .begrenset .. => !R.begrensningenErBareISvaret
  | .deler _ | .ikkeSagt => false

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

/-- `K` er etter det TE sier om forholdet i det samme brevet. -/
def kravetKanSendes (R : Regler) (K : Kjerne) (s : Slag) (k : Krav) (trekker : List Navn) : Bool :=
  (!R.kravKreverForholdet || K.forhold.staar) && !k.isEmpty && ulike (·.navn) k &&
  (!R.alleKravposterMed || ((K.spor.hent s).krav.getD []).all fun p =>
    decide (p.navn ∈ trekker) || k.any fun q => decide (q.navn = p.navn)) &&
  trekker.all (fun n => k.all fun p => decide (p.navn ≠ n)) &&
  k.all fun p => varsleneKanStemme R s.punkter (maaVelge R K s p) p.varsler &&
    p.oppgjoer.kanKreves R && (!R.fristenHarDager || decide (s ≠ .frist) || p.oppgjoer.erSum)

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
    !vs.isEmpty && vs.all (fun x => k.any (fun p => decide (p.navn = x.1 ∧ x.2.1 ∈ p.varsler)) &&
        (!R.byttetEndrerNoe || vs.any fun y => decide (y.1 = x.1 ∧ y.2.1 = x.2.1 ∧ y.2.2 ≠ x.2.1))) &&
      k.all fun p => varsleneKanStemme R s.punkter (maaVelge R K s p) (byttVarsel vs p).varsler

def forholdetKanSendes (R : Regler) (K : Kjerne) : OmForholdet → Bool
  | .paaberoper p => varsleneKanStemme R [.p32_2] (if p.grunn.erEndring then [.p32_2] else []) p.varsler &&
      (!R.sammeForhold || K.forhold.paaberopt.all fun q => decide (q.grunn = p.grunn)) &&
      (!R.datoenKorrigeresForSeg || K.forhold.paaberopt.all fun q => decide (q.dato = p.dato))
  | .korrigererDatoen _ => K.forhold.paaberopt.isSome
  | .viserTil vs =>
    let naaVarsler := (K.forhold.paaberopt.map (·.varsler)).getD []
    K.forhold.staar && !vs.isEmpty && vs.all (fun x => decide (x.1 ∈ naaVarsler) &&
        (!R.byttetEndrerNoe || vs.any fun y => decide (y.1 = x.1 ∧ y.2 ≠ x.1))) &&
      varsleneKanStemme R [.p32_2] [] (bytt vs naaVarsler)
  | .trekker => K.forhold.paaberopt.isSome
  | .godtarAvslaget => K.forhold.staar && K.forhold.svar.any fun t => decide (t.foerst = .avslaatt) &&
      (K.forhold.besvart || (R.sisteAvslagKanGodtas && (!R.bareAvslagetFraFoer || heltAvslag t)))

/-- Påberopelsen eller et krav som står, bygger på varselet. Et krav om fristforlengelse som bygger på varselet BH spurte
om, bygger også på svaret på forespørselen (T4). -/
def byggerPaa (K : Kjerne) (v : Varsel) : Bool :=
  (K.forhold.staar && K.forhold.paaberopt.any fun p => decide (v ∈ p.varsler)) ||
  (K.forespoersler.any fun f => decide (f.svarsvarsel = some v) && K.spor.frist.krav.any fun k => k.any (·.bygger f.varsel)) ||
  [Slag.vederlag, .frist].any fun s => (K.spor.hent s).krav.any fun k => k.any (·.bygger v)

/-- BH kan svare bare på varselet. `innsigelse` er at de har en mot det (P16 og T5). -/
def varseletKanBesvares (R : Regler) (K : Kjerne) (v : Varsel) (innsigelse : Bool) : Bool :=
  decide (v ∈ K.varslet) && !(R.varseletBesvaresMedKravet && byggerPaa K v) && !(decide (v.punkt = .p34_1_2) && K.erEndring) &&
  (!R.svarBarePaaVarselTrengerGrunn || innsigelse || decide (v ∈ K.innsagt) || decide (v.punkt = .p34_3_3))

/-- BH kan spørre om et varsel etter 33.4 TE har sendt, i saken eller i en avsluttet sak, eller et som står i et dokument, én gang og ikke når TE har krevd
dager som bygger på det (58), heller ikke når det var i den avsluttede saken (VS-U151). -/
def kanSpoerres (R : Regler) (K : Kjerne) (v : Varsel) : Bool :=
  K.forhold.staar && decide (v.punkt = .p33_4) &&
  (!R.varseletMaaFinnes || decide (v ∈ K.varslet ∨ v ∈ K.andreVarsler) || match v.sted with | .dokument _ => true | .brev _ => false) &&
  (!R.enForHvertVarsel || !K.forespoersler.any fun f => decide (f.varsel = v)) &&
  (!R.spoerFoerKravet || !K.bygdPaa.any fun x => decide (x.1 = v))

/-- TE svarer på en forespørsel de ikke har svart på. `krav` er fristkravet som står etter brevet. Bygger det på varselet, er kravet svaret. -/
def kanBegrunnes (K : Kjerne) (krav : Option Krav) (v : Varsel) : Bool :=
  K.forespoersler.any (fun f => f.svar.isNone && decide (f.varsel = v)) && !(krav.getD []).any (·.bygger v)

/-! ## Datoene -/

/-- Brevet har ikke et nytt krav eller en ny versjon av påberopelsen. -/
def Innhold.erKort : Innhold → Bool
  | .te o om _ _ => (OmForholdet.grunn o).isNone && (kravetI om.vederlag).isNone && (kravetI om.frist).isNone
  | .bh .. => false

/-- Stedene TE viser til i brevet. -/
def Brev.steder (b : Brev) : List Sted := b.innhold.varsler.map (·.sted) ++ b.om.spurtI.map (.dokument ·.1)

/-- Datoen når brevet er sendt. -/
def Kjerne.datoenEtter (K : Kjerne) (b : Brev) : Sted → Option Dato :=
  { K with sendt := (b.nr, b.dato) :: K.sendt, datoer := b.om.datoer ++ K.datoer : Kjerne }.datoen

/-- `p` er påberopelsen som står etter brevet. Brevene TE viser til, er sendt, dokumentene har en dato, og intet varsel er senere enn kravet eller påberopelsen
som bygger på det. TE oppgir datoen for et dokument når de viser til det første gang, og retter den i et kort brev. -/
def datoeneKanStemme (R : Regler) (K : Kjerne) (p : Option Paaberopelse) (o : Option OmForholdet) (om : Begge (Option Handling)) (b : Brev) : Bool :=
  (!R.ingenDatoErSenere || (p.all (fun p => decide (p.dato ≤ b.dato)) && b.om.datoer.all (fun x => decide (x.2 ≤ b.dato)) &&
    b.om.foerstGitt.all fun x => decide (x.2 ≤ b.dato))) &&
  (!R.brevetMaaFinnes || b.steder.all fun s => (K.datoenEtter b s).isSome) &&
  (!R.varselFoerKravet || ((byggerEtter K b.dato o om).all fun x => (K.datoenEtter b x.1.sted).all fun d => decide (d ≤ x.2)) &&
    b.om.datoer.all fun y => K.bygdPaa.all fun x => decide (x.1.sted ≠ .dokument y.1 ∨ y.2 ≤ x.2)) &&
  ulike (·.1) b.om.datoer && b.om.datoer.all fun x => match K.datoen (.dokument x.1) with
    | some d => (!R.datoenRettesIKortBrev || b.innhold.erKort) && (!R.byttetEndrerNoe || decide (x.2 ≠ d))
    | none => decide (.dokument x.1 ∈ b.steder)

/-- Dokumentene der BH ba om dagene, viser TE til i et krav om fristforlengelse som bygger på varselet (VS-U156). -/
def spurtIKanStemme (krav : Option Krav) (b : Brev) : Bool :=
  b.om.spurtI.isEmpty || krav.any fun k => ulike id b.om.spurtI && b.om.spurtI.all fun x => decide (x.2.punkt = .p33_4) && k.any (·.bygger x.2)

/-- Brevet retter bare datoer. -/
def Brev.retterBareDatoer (b : Brev) : Bool := match b.innhold with
  | .te o om vs begr => om.vederlag.isNone && om.frist.isNone && vs.isEmpty && begr.isEmpty && b.om.spurtI.isEmpty && (match o with
    | none => !b.om.datoer.isEmpty
    | some (.korrigererDatoen _) => true
    | _ => false)
  | .bh .. => false

/-- Korrigerer brevet dagen pålegget ble mottatt, eller dagen TE ble klar over forholdet, sier det ikke noe annet (MM-U59 punkt 10). -/
def Brev.korrigererForSeg (b : Brev) : Bool := match b.innhold with
  | .te (some (.korrigererDatoen _)) .. => b.retterBareDatoer && b.om.datoer.isEmpty
  | _ => true

/-- En stengt sak tar bare imot rettinger av datoer (OV-U150 punkt 7). Dokumentene er uansett uten virkning. -/
def gyldig (R : Regler) (K : Kjerne) (b : Brev) : Bool :=
  (!erStengt R K || (R.stengtTarDatoer && b.retterBareDatoer)) && (!R.ugyldigAvvises ||
  match b.innhold with
  | .te o om vs begr =>
    let K' := { K with forhold := K.forhold.etterTe o, spor := .lag (sporEtterForholdet R K o) }
    (K.begynt || !R.begynnerMedPaaberopelsen || (match o with | some (.paaberoper _) => true | _ => false)) &&
    o.all (forholdetKanSendes R K) &&
    [Slag.vederlag, .frist].all (fun s => (om.hent s).all (handlingenKanSendes R K' s)) &&
    begr.all (kanBegrunnes K ((K'.spor.hent .frist).etterTe R om.frist).krav) &&
    vs.all (fun (p, g) => (p.harGrunn || decide (g = 0)) &&
      (!R.ikkeEtEgetVarselITillegg || decide (⟨p, .brev b.nr, g⟩ ∉ b.innhold.varsler))) &&
    datoeneKanStemme R K K'.forhold.paaberopt o om b && spurtIKanStemme (kravetI om.frist) b &&
    (!R.korrigeringenErEgetBrev || b.korrigererForSeg)
  | .bh t om vs spoer =>
    K.begynt && t.all (svaretOmForholdetKanSendes R K) &&
    [Slag.vederlag, .frist].all (fun s => (om.hent s).all (svaretKanSendes R K s)) &&
    vs.all (fun (v, i) => varseletKanBesvares R K v i) &&
    spoer.all (kanSpoerres R K) &&
    -- Datoene er TEs opplysninger (P10).
    b.om.datoer.isEmpty && b.om.spurtI.isEmpty && (!R.ingenDatoErSenere || b.om.foerstGitt.all fun x => decide (x.2 ≤ b.dato)))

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

/-- Det som følger varslene til den nye saken. Kravene og de andre svarene gjør det ikke, men dagen et krav ble sendt, begrenser hvilken dato
varselet kan ha (P17), og om BH kan spørre om det (VS-U151). -/
structure Arv where
  /-- forespørslene etter 33.6.2, med svaret, eller med datoen når de ikke er besvart -/
  forespoersler : List Forespoersel := []
  spurtIDokument : List SpurtIDokument := []
  bygdPaa : List (Varsel × Dato) := []
  varsler : List Varsel := []
  brevene : List (Nat × Dato) := []
  datoer : List (Nat × Dato) := []
deriving DecidableEq, Repr

def Kjerne.arv (K : Kjerne) : Arv where
  forespoersler := K.forespoersler
  spurtIDokument := K.spurtIDokument
  bygdPaa := K.bygdPaa
  varsler := unike (K.andreVarsler ++ K.varslet)
  brevene := K.sendt
  datoer := K.datoer

def nySak (a : Arv) : Sak where
  kjerne := { forespoersler := a.forespoersler, spurtIDokument := a.spurtIDokument, bygdPaa := a.bygdPaa, andreVarsler := a.varsler, sendt := a.brevene, datoer := a.datoer }

/-- Saken etter hendelsene. `a` er det som følger varslene fra en avsluttet sak. -/
def kjoer (R : Regler) (h : List Hendelse) (a : Arv := {}) : Sak := kjoerFra R (nySak a) h

end HeleBrev
