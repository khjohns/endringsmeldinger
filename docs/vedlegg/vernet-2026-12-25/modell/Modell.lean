/-
Modellen med hele brev (#3498 del A). Definisjonene, uten bevis. Tabellen i README.md sier det samme i klarspråk.

Et krav, et svar og en godtakelse gjelder hele kravet om én ting: forholdet, vederlaget eller fristen. Det nyeste erstatter
hele det forrige. Bare brev endrer utfallet.

Kildene: S med nummer er postene i svarregisteret, og de går foran resten. P1–P19 er punktene i den godkjente teksten, og T1–T8
er radene i tabellen over varslene der (V1–V8 i teksten). Resten er vedtak. V med nummer er valg kildene ikke avgjør, og de står i
README.md. 76 D, 77 D, 78 C, 79 A, 82 B, 83 A og de andre svarene med nummer og bokstav er fra #3498. TE er totalentreprenøren, BH er byggherren.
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
  /-- 76 D punkt 5: står forespørselen innsigelsen etter 33.6.2 gjelder, i et brev, er det et BH har sendt med en forespørsel -/
  forespoerselenMaaVaereSendt : Bool := true
  /-- OV-U115 punkt 5a: ber BH om tilbud, er det ikke sammenfall om kravposten -/
  tilbudGirIkkeSammenfall : Bool := true
  /-- OV-U115 punkt 5a og KA-U71: ber BH om tilbud, godtar de ikke oppgjørsformen. Det gjelder standpunktet som står først (81 A) -/
  tilbudUtenGodtakelse : Bool := true
  /-- OV-U115 punkt 23 og RS-31: har BH innsigelsen etter 34.3.3, sier de om enhetsprisene justeres hvis de gjelder -/
  justeringenBesvares : Bool := true
  /-- P12 og T8: merknaden om at varselet etter 34.4 kom for sent, hindrer ikke sammenfall -/
  merknadenHindrerIkke : Bool := true
  /-- HF-U35 punkt 10: saken er åpen når TE har godtatt innsigelsen etter 32.2, og BH har godkjent forholdet for det tilfellet at den
  ikke fører fram -/
  subsidiaerGodkjenningHolderAapen : Bool := true
  /-- GR-U41 punkt 3 og P12: frafallet står når TE påberoper forholdet på nytt, til BH svarer på nytt -/
  frafalletStaar : Bool := true
  /-- P15: intet tall er bedre for TE enn det neste -/
  talleneFaller : Bool := true
  /-- KA-U88 punkt 3: BH godkjenner aldri mer enn kravet -/
  ikkeMerEnnKravet : Bool := true
  /-- 78 C: sier ikke BH hva de godkjenner hvis innsigelsen fører fram, er det 0 -/
  tomtTallErNull : Bool := true
  /-- 78 C: sier BH at innsigelsen ikke gjelder kravposten eller fristen, finnes ikke leddet der -/
  gjelderIkkeVirker : Bool := true
  /-- 78 C og OV-U115 punkt 25: en innsigelse BH gjør, gjelder minst én kravpost eller frist -/
  innsigelsenGjelderNoe : Bool := true
  /-- OV-U115 punkt 24 og arbeidsvalg 2: BH kan svare med en oppgjørsform på en kravpost med fast sum -/
  formPaaFastSum : Bool := true
  /-- 80 A: fører innsigelsen etter 32.2 fram, er retten til å påberope endringen tapt -/
  forSentErAvslag : Bool := true
  /-- 79 A: kravet er selv varselet når det ikke viser til et annet -/
  kravetErVarsel : Bool := true
  /-- 76 D punkt 4: TE svarer på en forespørsel som finnes -/
  forespoerselenMaaFinnes : Bool := true
  /-- et brev sier noe -/
  tomtBrevAvvises : Bool := true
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
  /-- P10 og 83 A: et brev TE viser til, er sendt, og et dokument en part viser til, har en dato -/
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
  /-- 82 B: BH kan gjøre innsigelsen etter 32.2 og subsidiært frafalle pålegget -/
  subsidiaertFrafall : Bool := true
  /-- 83 A: BH kan gjøre innsigelsen også når de mener at TE krever noe som skulle vært varslet, uten å si det, og når TE ikke har vist til noe varsel -/
  innsigelsenKanAlltidGjoeres : Bool := true

def fasit : Regler := {}
/-! ## Varslene -/

/-- Bestemmelsene med en frist for å varsle eller spesifisere. -/
inductive Punkt | p32_2 | p33_4 | p33_6_1 | p33_6_2 | p34_1_2 | p34_1_3 | p34_3_3 | p34_4
deriving DecidableEq, Repr

/-- Et brev og et dokument har det samme nummeret i alle sakene. -/
inductive Sted | brev (nr : Nat) | dokument (nr : Nat)
deriving DecidableEq, Repr

def Sted.erDokument : Sted → Bool
  | .dokument _ => true
  | .brev _ => false

/-- Et varsel fra TE. Datoen er ikke en del av varselet: Et brev har dagen det ble sendt, og et dokument har én dato i saken, den TE sist oppga (P11). -/
structure Varsel where
  punkt : Punkt
  sted : Sted
  /-- utgiftene etter 34.1.3, grunnen etter 34.3.3 eller arbeidet etter 34.4 (P8). Etter 33.4 og 34.1.2 gjelder varselet forholdet (76 D og 77 D), og dette er 0. -/
  gjelder : Nat
deriving DecidableEq, Repr

/-- TE bytter varselet før pila med det etter, og lar de andre stå. Står det før flere piler, byttes det med alle etter dem. -/
def bytt (vs : List (Varsel × Varsel)) (l : List Varsel) : List Varsel :=
  l.flatMap fun w => if vs.any (fun x => decide (x.1 = w)) then (vs.filter fun x => decide (x.1 = w)).map (·.2) else [w]

/-! ## Leddene i svaret: ett tall for hver innsigelse, og ett hvis ingen fører fram (P15, 76 D punkt 6) -/

inductive Innsigelse
  /-- varselet etter `p` kom for sent eller mangler. Det er ett standpunkt, og `mot` er tom (76 D punkt 3, 77 D og 80 A), unntatt etter 34.1.3 og 34.3.3. Der er
  `mot` varslene det gjelder, og tom når BH mener at varselet mangler (83 A). -/
  | forSent (p : Punkt) (mot : List Varsel := [])
  /-- svaret på forespørslene etter 33.6.2 mangler eller kom for sent. De står i brev fra BH, også i en annen sak, eller i dokumenter (76 D punkt 5 og 83 A) -/
  | svaretForSent (forespoersler : List Sted)
  /-- fremdriften ble ikke hindret (VS-U88 punkt 16 og 17) -/
  | ikkeHindret
  /-- en annen oppgjørsform gjelder enn den TE krever (OV-U115 punkt 23) -/
  | annenForm
  /-- enhetsprisene skal ikke justeres (72 B) -/
  | ingenJustering
deriving DecidableEq, Repr

/-- «0 dager hvis varselet kom for sent, 6 hvis bare dagene kom for sent, og ellers 14» er
`.hvis 33.4 0 (.hvis 33.6.1 6 (.alltid 14))`. Hvert tall forutsetter at innsigelsen og alle de neste fører fram, og at de foran ikke gjør det (76 D punkt 6). -/
inductive Tilfeller (α : Type)
  | alltid (a : α)
  | hvis (i : Innsigelse) (ja : α) (nei : Tilfeller α)
deriving DecidableEq, Repr

variable {α : Type}

/-- Svaret når alle innsigelsene fører fram. Det er det BH mener, og det som gjelder når TE godtar svaret. De andre er subsidiære. -/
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

/-- Kronene (i øre) eller dagene, eller bare oppgjørsformen når kravposten ikke har et beløp (OV-U115 punkt 19 og 20). Bare de to første kan kreves. -/
inductive Oppgjoer
  | sum (n : Nat)
  | form (f : Form)
  /-- oppgjørsformen, begrenset etter bestemmelsene: ikke for utgiftene som alt er påløpt (34.1.3), og enhetsprisene bare justert slik BH
  måtte forstå (34.3.3) (S56 a B, OV-U115 punkt 23) -/
  | begrenset (f : Form) (etter : List Punkt)
  /-- kravposten uten beløp er tapt etter 34.1.2 -/
  | tapt
  /-- BH avslår oppgjørsformen uten å si hvilken som gjelder (OV-U115 punkt 5) -/
  | formenAvslaatt
  /-- det BH beskriver med ord, står igjen av det de ellers sier om oppgjørsformen (77 D). `ord` er nummeret på teksten -/
  | staarIgjen (ord : Nat) (av : Oppgjoer)
  /-- BH sier ikke hva de godkjenner, for det tilfellet at verken avslaget av justeringen eller innsigelsen fører fram (VS-U158) -/
  | ikkeSagt
deriving DecidableEq, Repr

def Oppgjoer.tall : Oppgjoer → Nat
  | .sum n => n
  | _ => 0
def Oppgjoer.erSum : Oppgjoer → Bool
  | .sum _ => true
  | _ => false
def Oppgjoer.erForm : Oppgjoer → Bool
  | .form _ => true
  | _ => false
/-- TE krever enhetspriser, enten de sier at de er justert eller ikke. -/
def Oppgjoer.erEnhetspriser (a : Oppgjoer) : Bool := decide (a = .form .enhetspriser ∨ a = .form .justerteEnhetspriser)

/-- `a` er ikke bedre for TE enn `b`. En oppgjørsform uten beløp kan ikke sammenlignes. -/
def ikkeMer (a b : Oppgjoer) : Bool := !a.erSum || !b.erSum || decide (a.tall ≤ b.tall)

structure Kravpost where
  navn : Navn
  oppgjoer : Oppgjoer
  /-- etter 33.6.1 for en frist, og etter 34.1.3, 34.3.3 og 34.4 for en kravpost. Varslene etter 33.4 og 34.1.2 er kravets, og ikke kravpostens (76 D og 77 D) -/
  varsler : List Varsel := []
  /-- kravposten er for utgifter som skal varsles særskilt etter 34.1.3 (T6, OV-U115 punkt 19). Kontrakten avgjør hvilke det er. -/
  saerskilt : Bool := false
deriving DecidableEq, Repr

/-- Hele kravet om vederlaget eller fristen. For fristen er hver kravpost dagene for en frist (VS-U88 punkt 12). -/
abbrev Krav := List Kravpost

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

/-- Varselet om forholdet: etter 33.4 for fristen og etter 34.1.2 for vederlaget. -/
def Slag.hovedvarselet : Slag → Punkt
  | .vederlag => .p34_1_2
  | .frist => .p33_4

/-! ## Det BH skriver i svaret, og leddene det gir -/

/-- Det BH sier om én kravpost eller frist når de har innsigelsen etter 33.4, 33.6.2 eller 34.1.2 (78 C). -/
inductive Sagt
  /-- ingenting. Da er tallet 0, og godkjenner BH en oppgjørsform uten beløp, er kravposten tapt -/
  | ingenting
  /-- innsigelsen gjelder ikke kravposten eller fristen -/
  | gjelderIkke
  | godkjenner (n : Nat)
  /-- nummeret på teksten som beskriver det som står igjen, når BH godkjenner en oppgjørsform uten beløp (77 D og OV-U115 punkt 24) -/
  | medOrd (nr : Nat)
deriving DecidableEq, Repr

inductive Rest
  /-- dagene hvis de kom for sent etter 33.6.1, når BH har den innsigelsen, og dagene ellers -/
  | dager (hvis33_6_1 : Option Nat) (ellers : Nat)
  /-- varslene innsigelsen etter 34.1.3 gjelder, med beløpet hvis den fører fram, når BH har den, og beløpet ellers. Ingen varsler er at varselet mangler (83 A) -/
  | beloep (hvis34_1_3 : Option (List Varsel × Nat)) (ellers : Nat)
  /-- varslene innsigelsene etter 34.1.3 og 34.3.3 gjelder, når BH har dem, formen BH mener gjelder (`none` er at de avslår formen uten å si hvilken), og det de sier om
  enhetsprisene hvis kravets oppgjørsform likevel gjelder (V31) -/
  | form (mot34_1_3 mot34_3_3 : Option (List Varsel)) (godkjenner hvisKravets : Option Form)
deriving DecidableEq, Repr

/-- Det BH skriver for én kravpost eller frist. Et beløp deles ikke (78 C). -/
structure Utfylt where
  /-- hvis varselet om forholdet mangler eller kom for sent (76 D punkt 3 og 77 D) -/
  forSent : Sagt := .ingenting
  /-- hvis svaret på forespørselen mangler eller kom for sent (76 D punkt 5) -/
  svaretForSent : Sagt := .ingenting
  resten : Rest
  /-- BH ber om et spesifisert tilbud for kravposten (34.2.1, OV-U115 punkt 5a) -/
  berOmTilbud : Bool := false
  /-- varslene merknaden om at varselet etter 34.4 mangler eller kom for sent, gjelder, når BH har den (T8 og 83 A) -/
  merknad : Option (List Varsel) := none
deriving DecidableEq, Repr

/-- Hele svaret på kravet om vederlaget eller fristen, slik BH fyller det ut. Innsigelsene i de to første gjelder alle kravpostene og fristene der BH ikke sier noe annet. -/
structure Utfylling where
  /-- varselet etter 33.4 eller 34.1.2 mangler eller kom for sent, for alt eller noe av kravet (76 D punkt 3 og 77 D) -/
  forSent : Bool := false
  /-- forespørslene svaret mangler på eller kom for sent på (76 D punkt 5) -/
  svaretForSent : List Sted := []
  /-- fremdriften ble ikke hindret (VS-U88 punkt 17) -/
  ikkeHindret : Bool := false
  poster : List Utfylt
deriving DecidableEq, Repr

/-- Svaret på én kravpost, med leddene. -/
structure Ledd where
  svar : Tilfeller Oppgjoer
  berOmTilbud : Bool := false
  merknad : Option (List Varsel) := none
deriving DecidableEq, Repr

/-- Hele svaret, med ett ledd for hver kravpost i samme rekkefølge (OV-U115 punkt 23). -/
abbrev Svar := List Ledd

def hvisJa (b : Bool) (i : Innsigelse) (a : α) (t : Tilfeller α) : Tilfeller α := if b then .hvis i a t else t

/-- Oppgjørsformen begrenset etter 34.1.3 og 34.3.3. Den siste begrenser bare justeringen. -/
def Oppgjoer.begrens (etter34_1_3 etter34_3_3 : Bool) : Oppgjoer → Oppgjoer
  | .form f =>
    let qs := (if etter34_1_3 then [Punkt.p34_1_3] else []) ++ if etter34_3_3 && decide (f = .justerteEnhetspriser) then [.p34_3_3] else []
    if qs.isEmpty then .form f else .begrenset f qs
  | a => a

def formen : Option Form → Oppgjoer
  | some f => .form f
  | none => .formenAvslaatt

/-- Leddene for en kravpost uten beløp. Rekkefølgen er 34.1.3, en annen oppgjørsform og 34.3.3. Avslår BH justeringen og har en av innsigelsene, er den en annen
oppgjørsform, avslaget, 34.1.3 og 34.3.3, og resten er ikke sagt (VS-U158, V30, V31, V33 og V38). Det gjelder også når de ber om tilbud (81 A). -/
def formene (krevd : Oppgjoer) (m m' : Option (List Varsel)) (g h : Option Form) : Tilfeller Oppgjoer :=
  let tre := m.isSome
  let fire := m'.isSome
  let kravets := h <|> g
  if (tre || fire) && decide (krevd = .form .justerteEnhetspriser ∧ kravets = some .enhetspriser) then
    hvisJa h.isSome .annenForm ((formen g).begrens tre fire) <| .hvis .ingenJustering ((formen kravets).begrens tre fire) <|
      hvisJa tre (.forSent .p34_1_3 (m.getD [])) (krevd.begrens tre fire) <| hvisJa fire (.forSent .p34_3_3 (m'.getD [])) (krevd.begrens false fire) (.alltid .ikkeSagt)
  else
    hvisJa tre (.forSent .p34_1_3 (m.getD [])) ((formen g).begrens tre fire) <| hvisJa h.isSome .annenForm ((formen g).begrens false fire) <|
      hvisJa fire (.forSent .p34_3_3 (m'.getD [])) ((formen kravets).begrens false fire) (.alltid (formen kravets))

/-- Leddene etter 34.1.3, 34.3.3 og 33.6.1. -/
def Rest.tilfeller (krevd : Oppgjoer) : Rest → Tilfeller Oppgjoer
  | .dager none e | .beloep none e => .alltid (.sum e)
  | .dager (some b) e => .hvis (.forSent .p33_6_1) (.sum b) (.alltid (.sum e))
  | .beloep (some (mot, b)) e => .hvis (.forSent .p34_1_3 mot) (.sum b) (.alltid (.sum e))
  | .form m m' g h => formene krevd m m' g h

/-- Leddet for innsigelsen `i` etter 33.4, 33.6.2 eller 34.1.2 foran de neste leddene (78 C). -/
def Sagt.foran (R : Regler) (i : Innsigelse) (neste : Tilfeller Oppgjoer) : Sagt → Tilfeller Oppgjoer
  | .godkjenner n => .hvis i (.sum n) neste
  | .medOrd nr => .hvis i (.staarIgjen nr neste.foerst) neste
  | x => if R.gjelderIkkeVirker && decide (x = .gjelderIkke) then neste else .hvis i (if !R.tomtTallErNull then neste.foerst else if neste.foerst.erSum then .sum 0 else .tapt) neste

/-- Rekkefølgen er 34.1.2 og resten for vederlaget, og 33.4, 33.6.2, hindringen og 33.6.1 for fristen (P15, VS-U88 punkt 16). -/
def Utfylt.ledd (R : Regler) (s : Slag) (krevd : Oppgjoer) (u : Utfylling) (x : Utfylt) : Tilfeller Oppgjoer :=
  let t := hvisJa u.ikkeHindret .ikkeHindret (.sum 0) (x.resten.tilfeller krevd)
  let t := if u.svaretForSent.isEmpty then t else x.svaretForSent.foran R (.svaretForSent u.svaretForSent) t
  if u.forSent then x.forSent.foran R (.forSent s.hovedvarselet) t else t

/-- Leddene for hver kravpost, i rekkefølge. -/
def leddene (R : Regler) (s : Slag) (u : Utfylling) (k : Krav) : Svar :=
  List.zipWith (fun p x => { svar := x.ledd R s p.oppgjoer u, berOmTilbud := x.berOmTilbud, merknad := x.merknad }) k u.poster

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

/-- Det kravet sier om varslene etter 33.4 eller 34.1.2 (76 D punkt 2 og 77 D). Kravet viser uansett til alle som er sendt i saken til og med kravet. -/
structure OmVarselet where
  /-- varsler i et dokument eller i en annen sak -/
  viserTil : List Varsel := []
  /-- TE sier at kravet selv er et varsel -/
  selv : Bool := false
deriving DecidableEq, Repr

/-- Det TE sier om vederlaget eller fristen. -/
inductive Handling
  /-- hele kravet, kravpostene som trekkes, og varslene om forholdet -/
  | krever (k : Krav) (trekker : List Navn) (varselet : OmVarselet := {})
  | trekker
  /-- hele svaret -/
  | godtar
  /-- et kort brev om varslene. `vs` er varselet før og varselet nå for en kravpost (P11), og `ogsaa` er varsler etter 33.4 eller 34.1.2 i et dokument eller i en annen
  sak (76 D punkt 2) -/
  | viserTil (vs : List (Navn × Varsel × Varsel)) (ogsaa : List Varsel := [])
deriving DecidableEq, Repr

inductive OmForholdet
  | paaberoper (p : Paaberopelse) | trekker | godtarAvslaget
  /-- et kort brev om hvilket varsel påberopelsen bygger på (P11) -/
  | viserTil (vs : List (Varsel × Varsel))
  /-- et eget brev som korrigerer dagen pålegget ble mottatt, eller dagen TE ble klar over forholdet (P17, MM-U59 punkt 10) -/
  | korrigererDatoen (d : Dato)
deriving DecidableEq, Repr

inductive Innhold
  /-- `varsler` er bestemmelsene TE varsler etter i brevet, og hva hvert varsel gjelder. `svarerPaa` er forespørslene etter 33.6.2 TE sier at brevet svarer på, i et
  brev, også i en annen sak, eller i et dokument (76 D punkt 4 og 70 A). Er det ikke et krav om dager i brevet, sier det hvorfor de ikke kan beregnes. -/
  | te (forhold : Option OmForholdet) (om : Begge (Option Handling)) (varsler : List (Punkt × Nat)) (svarerPaa : List Sted)
  /-- `omVarsler` er svar bare på varsler, og om BH har en innsigelse mot dem (P16). `spoer` er at BH ber om dagene etter 33.6.2 (76 D punkt 4). -/
  | bh (forhold : Option (Tilfeller Standpunkt)) (om : Begge (Option Utfylling)) (omVarsler : List (Varsel × Bool)) (spoer : Bool)
deriving DecidableEq, Repr

structure Brev where
  nr : Nat
  dato : Dato
  innhold : Innhold
  /-- datoen parten oppgir for et dokument. Har det en dato fra TE fra før, retter TE den (P10 og P11). BH oppgir datoen for hvert dokument med en forespørsel de viser til (83 A) -/
  datoer : List (Nat × Dato) := []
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

/-- Et brev fra TE etter forespørselen: et der de sier at de svarer på den, eller et krav om dager der de ikke sier det (76 D punkt 4). -/
structure EtterForespoerselen where
  nr : Nat
  dato : Dato
  /-- dagene for hver frist. Ingen er at TE sier hvorfor de ikke kan beregnes -/
  dager : List (Navn × Nat)
  svarer : Bool
deriving DecidableEq, Repr

/-- En forespørsel etter 33.6.2. Den gjelder ikke et bestemt varsel (76 D punkt 4). Det eneste en regel leser, er stedet. -/
structure Forespoersel where
  /-- brevet BH spurte i, eller dokumentet TE sier at den står i -/
  sted : Sted
  /-- dagen brevet ble sendt. Et dokument har datoen TE sist oppga -/
  spurt : Option Dato := none
  /-- TE hadde alt krevd dager -/
  krevdFoer : Bool := false
  /-- BH spurte i en annen sak. Ingen regel leser det -/
  annenSak : Bool := false
  /-- datoen BH sist oppga for dokumentet (83 A). Ingen regel leser den, og den endrer ikke datoen TE har oppgitt -/
  datoFraBh : Option Dato := none
  etter : List EtterForespoerselen := []
deriving DecidableEq, Repr

/-- Brevet som avsluttet saken: trekket av påberopelsen, eller godtakelsen av avslaget (P20). -/
structure Avslutning where
  nr : Nat
  dato : Dato
  godtok : Bool
deriving DecidableEq, Repr

structure Kjerne where
  begynt : Bool := false
  forhold : Forhold := {}
  spor : Begge Spor := ⟨{}, {}⟩
  /-- dagen den siste påberopelsen og det siste kravet ble sendt -/
  paaberoptDato : Dato := 0
  kravdato : Begge Dato := ⟨0, 0⟩
  /-- varslene kravet som står, viser til: etter 33.4 og 33.6.2 for fristen, og etter 34.1.2 for vederlaget (76 D punkt 2 og 77 D). Ingen regel om utfallet leser dem -/
  kravetsVarsler : Begge (List Varsel) := ⟨[], []⟩
  /-- forespørslene etter 33.6.2, også i de andre sakene -/
  forespoersler : List Forespoersel := []
  /-- brevene og dokumentene et krav eller en påberopelse har vist til, og dokumentene med forespørsler TE har svart på, med dagen brevet ble sendt, også fra den avsluttede saken (P17) -/
  bygdPaa : List (Sted × Dato) := []
  /-- varslene TE har sendt eller vist til i saken -/
  varslet : List Varsel := []
  /-- varslene BH har hatt en innsigelse mot i et brev -/
  innsagt : List Varsel := []
  /-- brevene TE har sendt, med datoen, også i de andre sakene (P10) -/
  sendt : List (Nat × Dato) := []
  /-- datoene TE har oppgitt for dokumentene, også i de andre sakene. Den første for et dokument er den som gjelder (P11) -/
  datoer : List (Nat × Dato) := []
  ordre : Option Ordre := none
  /-- det siste brevet som trakk påberopelsen eller godtok avslaget -/
  avslutning : Option Avslutning := none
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

/-- Påberopelsen står, eller BH har godkjent forholdet eller frafalt pålegget for det tilfellet at innsigelsen TE har godtatt, ikke
fører fram (HF-U35 punkt 10 og HF-U37). -/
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
  | some (.krever k _ _) => if R.nyttKravErUbesvart then { krav := some k } else { x with krav := some k }
  | some .trekker => {}
  | some .godtar => { x with godtatt := true, harGodtatt := true }
  | some (.viserTil vs _) =>
    let y := { x with krav := x.krav.map (·.map (byttVarsel vs)) }
    if R.henvisningenVenter then y else { y with svar := none, godtatt := false }

def Spor.etterBh (R : Regler) (s : Slag) (x : Spor) : Option Utfylling → Spor
  | none => x
  | some u => { x with svar := x.krav.map (leddene R s u), godtatt := !R.nyttSvarMaaGodtas && x.godtatt }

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
  | some (.krever k _ _) => some k
  | _ => none

/-- TE sier at brevet svarer på forespørselen, eller krever dager uten å si det. Det gjelder også en forespørsel fra en annen sak (76 D punkt 4). `krav` er kravet om dager i brevet. -/
def Forespoersel.etterTe (svarerPaa : List Sted) (krav : Option Krav) (b : Nat × Dato) (f : Forespoersel) : Forespoersel :=
  let sagt := decide (f.sted ∈ svarerPaa)
  if sagt || krav.isSome then
    { f with etter := f.etter ++ [⟨b.1, b.2, (krav.getD []).map fun p => (p.navn, p.oppgjoer.tall), sagt⟩] }
  else f

/-- Varslene brevet viser til. -/
def Handling.varsler : Handling → List Varsel
  | .krever k _ v => k.flatMap (·.varsler) ++ v.viserTil
  | .viserTil vs ogsaa => vs.map (·.2.2) ++ ogsaa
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

/-- Bestemmelsene der byggherren svarer samlet på varslene til kravet. -/
def Slag.samlet : Slag → List Punkt
  | .vederlag => [.p34_1_2]
  | .frist => [.p33_4, .p33_6_2]

/-- Påberopelsen gjelder en endring. Da kreves ikke varselet etter 34.1.2 (T5, OV-U89 punkt 13). -/
def Forhold.erEndring (f : Forhold) : Bool := f.paaberopt.any (·.grunn.erEndring)

/-- Kravet i brev `nr` er selv et varsel: TE sier det, eller det viser ikke til et annet (76 D punkt 2 og 79 A). Ved en endring trengs ikke varselet etter 34.1.2. -/
def erSelvVarsel (R : Regler) (s : Slag) (endring : Bool) (andre : List Varsel) (v : OmVarselet) : Bool :=
  v.selv || (R.kravetErVarsel && !(decide (s = .vederlag) && endring) && !(andre ++ v.viserTil).any fun w => decide (w.punkt = s.hovedvarselet))

/-- Varslene kravet viser til etter brevet. `sendt` er varslene som er sendt i saken til og med brevet. -/
def varsleneEtter (R : Regler) (s : Slag) (endring : Bool) (sendt foer : List Varsel) (nr : Nat) : Option Handling → List Varsel
  | some (.krever _ _ v) =>
    let andre := sendt.filter fun w => decide (w.punkt ∈ s.samlet)
    unike (andre ++ v.viserTil ++ if erSelvVarsel R s endring andre v then [⟨s.hovedvarselet, .brev nr, 0⟩] else [])
  | some (.viserTil _ ogsaa) => unike (foer ++ ogsaa)
  | some .trekker => []
  | _ => foer

/-- Varslene innsigelsene i leddene gjelder. `samlede` er varslene BH svarer samlet på, og `egne` er kravpostens. -/
def Tilfeller.mot (t : Tilfeller α) (samlede egne : List Varsel) : List Varsel :=
  t.innsigelser.flatMap fun
    | .svaretForSent _ => samlede.filter fun v => decide (v.punkt = .p33_6_2)
    | .forSent q mot => if !decide (q = .p34_1_3 ∨ q = .p34_3_3) then (samlede ++ egne).filter fun v => decide (v.punkt = q) else mot
    | _ => []

/-- Varslene BH har en innsigelse eller en merknad mot i brevet. -/
def innsigelserMot (R : Regler) (K : Kjerne) (t : Option (Tilfeller Standpunkt)) (om : Begge (Option Utfylling)) (vs : List (Varsel × Bool)) : List Varsel :=
  ((t.map (·.mot ((K.forhold.paaberopt.map (·.varsler)).getD []) [])).getD []) ++
  ([Slag.vederlag, .frist].flatMap fun s => match om.hent s, (K.spor.hent s).krav with
    | some u, some k => (List.zipWith (fun p l => l.svar.mot (K.kravetsVarsler.hent s) p.varsler ++ l.merknad.getD []) k (leddene R s u k)).flatten
    | _, _ => []) ++
  (vs.filter (·.2)).map (·.1)

/-- Det kravene, påberopelsen og svarene på forespørslene bygger på når TE har sendt brevet dagen `d`, med den dagen det ikke kan være senere enn. -/
def byggerEtter (K : Kjerne) (d : Dato) (o : Option OmForholdet) (om : Begge (Option Handling)) (g : List Sted) : List (Sted × Dato) :=
  (match o with
    | some (.paaberoper p) => p.varsler.map (·.sted, d)
    | some (.viserTil vs) => vs.map fun x => (x.2.sted, K.paaberoptDato)
    | _ => []) ++
  ([Slag.vederlag, .frist].flatMap fun s => match om.hent s with
    | some (.krever k tr v) => (Handling.krever k tr v).varsler.map (·.sted, d)
    | some (.viserTil vs ogsaa) => (Handling.viserTil vs ogsaa).varsler.map (·.sted, K.kravdato.hent s)
    | _ => []) ++
  (g.filter (·.erDokument)).map (·, d)

/-- Forespørslene etter et brev fra TE. Dokumentene de viser til for første gang, kommer til. -/
def forespoerslene (K : Kjerne) (b : Brev) (krav : Option Krav) (g : List Sted) : List Forespoersel :=
  (K.forespoersler ++ (g.filter fun x => !K.forespoersler.any fun f => decide (f.sted = x)).map fun x => ({ sted := x } : Forespoersel)).map (·.etterTe g krav (b.nr, b.dato))

/-- Forespørslene etter et brev fra BH der de har oppgitt datoer for dokumenter. Dokumentene de viser til for første gang, kommer til. -/
def forespoerslenEtterBh (l : List Forespoersel) (datoer : List (Nat × Dato)) : List Forespoersel :=
  (l.map fun f => { f with datoFraBh := ((datoer.find? fun x => decide (.dokument x.1 = f.sted)).map (·.2)) <|> f.datoFraBh }) ++
    (datoer.filter fun x => !l.any fun f => decide (f.sted = .dokument x.1)).map fun x => { sted := .dokument x.1, datoFraBh := some x.2 }

def virkning (R : Regler) (K : Kjerne) (b : Brev) : Kjerne :=
  match b.innhold with
  | .te o om vs g =>
    let forhold := K.forhold.etterTe o
    let sendt := K.varslet ++ (vs.map fun (p, g) => ⟨p, .brev b.nr, g⟩) ++ if g.isEmpty then [] else [⟨.p33_6_2, .brev b.nr, 0⟩]
    let kravetsVarsler : Begge (List Varsel) := .lag fun s =>
      varsleneEtter R s forhold.erEndring sendt (if fallerBort o then [] else K.kravetsVarsler.hent s) b.nr (om.hent s)
    { K with
      begynt := true
      forhold, kravetsVarsler
      spor := .lag fun s => (sporEtterForholdet R K o s).etterTe R (om.hent s)
      forespoersler := forespoerslene K b (kravetI om.frist) g
      kravdato := .lag fun s => if (kravetI (om.hent s)).isSome then b.dato else K.kravdato.hent s
      paaberoptDato := if (OmForholdet.grunn o).isSome then b.dato else K.paaberoptDato
      bygdPaa := unike (K.bygdPaa ++ byggerEtter K b.dato o om g)
      varslet := unike (sendt ++ b.innhold.varsler ++ kravetsVarsler.vederlag ++ kravetsVarsler.frist)
      sendt := (b.nr, b.dato) :: K.sendt
      datoer := b.datoer ++ K.datoer
      avslutning := if fallerBort o then some ⟨b.nr, b.dato, decide (o = some .godtarAvslaget)⟩ else K.avslutning }
  | .bh t om vs spoer => { K with
      forhold := K.forhold.etterBh t
      spor := .lag fun s => (K.spor.hent s).etterBh R s (om.hent s)
      forespoersler := forespoerslenEtterBh K.forespoersler b.datoer ++ if spoer then [{ sted := .brev b.nr, spurt := some b.dato, krevdFoer := K.spor.frist.krav.isSome }] else []
      innsagt := unike (K.innsagt ++ innsigelserMot R K t om vs) }

/-! ## Sammenfallen og utfallet -/

/-- BH godkjenner kravposten som krevd og uten innsigelse. Merknaden etter 34.4 hindrer det ikke. -/
def Ledd.godkjenner (R : Regler) (p : Kravpost) (l : Ledd) : Bool :=
  (match l.svar with | .alltid a => decide (a = p.oppgjoer) | _ => false) && !l.berOmTilbud && (R.merknadenHindrerIkke || l.merknad.isNone)

/-- BH godkjenner hver kravpost (OV-U115 punkt 25, GR-U38). -/
def stemmer (R : Regler) : Krav → Svar → Bool := alleLedd (Ledd.godkjenner R)

/-- Det partene sier det samme om for kravposten når TE godtar svaret. Ber BH om tilbud, venter den på tilbudet. -/
def Ledd.sammenfall (R : Regler) (p : Kravpost) (l : Ledd) : Option (Navn × Oppgjoer) :=
  if R.tilbudGirIkkeSammenfall && l.berOmTilbud then none
  else some (p.navn, if R.innsigelsenGodtasMed then l.svar.foerst else l.svar.ellers)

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

/-- Bestemmelsene for varslene hver kravpost bygger på. -/
def Slag.punkter : Slag → List Punkt
  | .vederlag => [.p34_1_3, .p34_3_3, .p34_4]
  | .frist => [.p33_6_1]

/-- Varsler etter bestemmelsen kan gjelde ulike ting i den samme saken (P8). -/
def Punkt.harGrunn (p : Punkt) : Bool := decide (p = .p34_1_3 ∨ p = .p34_3_3 ∨ p = .p34_4)

def ulike {β γ : Type} [DecidableEq γ] (f : β → γ) : List β → Bool
  | [] => true
  | x :: xs => xs.all (fun y => decide (f y ≠ f x)) && ulike f xs

/-- Varslene innsigelsen etter `q` gjelder, er blant dem kravposten bygger på. Ingen er at varselet mangler. -/
def Kravpost.har (p : Kravpost) (q : Punkt) (vs : List Varsel) : Bool := ulike id vs && vs.all fun v => decide (v.punkt = q ∧ v ∈ p.varsler)

/-- BH kan gjøre innsigelsen etter `q` mot kravposten. `trengs` er at TE har sagt at de krever noe som skal varsles, og det avgjør ikke (83 A). -/
def Kravpost.kanAngripes (R : Regler) (p : Kravpost) (q : Punkt) (trengs : Bool) (vs : List Varsel) : Bool :=
  p.har q vs && (R.innsigelsenKanAlltidGjoeres || (trengs && !vs.isEmpty))

/-- Innsigelsen etter 34.3.3 gjelder bare en kravpost som er krevd etter enhetspriser, og merknaden etter 34.4 bare en som er krevd som regningsarbeid (VS-U167).
BH svarer med dager på en frist, med et beløp på et beløp og med en oppgjørsform på en oppgjørsform. Godtar de ikke en fast sum, kan de si hvilken oppgjørsform som
gjelder, og sier da ikke noe om beløpet (OV-U115 punkt 24). -/
def Rest.stemmer (R : Regler) (s : Slag) (p : Kravpost) : Rest → Bool
  | .dager .. => decide (s = .frist)
  | .beloep b _ => decide (s = .vederlag) && p.oppgjoer.erSum && b.all fun b => p.kanAngripes R .p34_1_3 p.saerskilt b.1
  | .form m m' g h => decide (s = .vederlag) && (p.oppgjoer.erForm || (R.formPaaFastSum && p.oppgjoer.erSum && g.isSome)) &&
      m.all (p.kanAngripes R .p34_1_3 p.saerskilt) && m'.all (fun vs => p.oppgjoer.erEnhetspriser && p.kanAngripes R .p34_3_3 (decide (p.oppgjoer = .form .justerteEnhetspriser)) vs) &&
      (m'.isNone || decide (p.oppgjoer ≠ .form .justerteEnhetspriser) || !R.justeringenBesvares || decide ((h <|> g).any (· ≠ .regning))) &&
      (h.isNone || (decide (p.oppgjoer = .form .justerteEnhetspriser ∧ g ≠ some .justerteEnhetspriser) && decide (h ≠ some .regning)))

/-- BH sier bare noe om en innsigelse de har. De skriver et tall når de godkjenner et, og ord når de godkjenner en oppgjørsform uten beløp (OV-U115 punkt 24). -/
def Sagt.stemmer (har : Bool) (godkjent : Oppgjoer) : Sagt → Bool
  | .ingenting => true
  | .gjelderIkke => har
  | .godkjenner _ => har && godkjent.erSum
  | .medOrd _ => har && !godkjent.erSum

/-- BH godkjenner ikke oppgjørsformen TE krever. -/
def Rest.avslaarFormen (p : Kravpost) : Rest → Bool
  | .form _ _ g _ => decide (formen g ≠ p.oppgjoer)
  | _ => false

/-- Det BH har fylt ut for kravposten, henger sammen. BH kan be om tilbud for en kravpost med en oppgjørsform de ikke godtar (OV-U115 punkt 5a, KA-U71). -/
def Utfylt.kanSendes (R : Regler) (s : Slag) (u : Utfylling) (p : Kravpost) (x : Utfylt) : Bool :=
  let godkjent := (x.resten.tilfeller p.oppgjoer).foerst
  x.resten.stemmer R s p && x.forSent.stemmer u.forSent godkjent && x.svaretForSent.stemmer (!u.svaretForSent.isEmpty) godkjent &&
  (!R.talleneFaller || (x.ledd R s p.oppgjoer u).hver fun _ a nei => nei.alle (ikkeMer a)) &&
  (!R.ikkeMerEnnKravet || (x.ledd R s p.oppgjoer u).alle (ikkeMer · p.oppgjoer)) &&
  (!x.berOmTilbud || (p.oppgjoer.erForm && (!R.tilbudUtenGodtakelse || x.resten.avslaarFormen p))) &&
  x.merknad.all fun vs => decide (p.oppgjoer = .form .regning) && p.kanAngripes R .p34_4 true vs

/-- BH har spurt i et brev, i saken eller i en annen sak. -/
def Kjerne.harSpurt (K : Kjerne) (nr : Nat) : Bool := K.forespoersler.any fun f => decide (f.sted = .brev nr)

/-- BH kan gjøre innsigelsen etter 33.6.2 om forespørselen: et brev de har spurt i, eller et dokument. Partene avgjør om dokumentet er nok (83 A og VS-U156). -/
def Kjerne.kanViseTil (K : Kjerne) : Sted → Bool
  | .brev n => K.harSpurt n
  | .dokument _ => true

def svaretKanSendes (R : Regler) (K : Kjerne) (s : Slag) (u : Utfylling) : Bool :=
  (K.spor.hent s).krav.any (fun k => alleLedd (Utfylt.kanSendes R s u) k u.poster) &&
  (!u.forSent || decide (s = .frist) || !K.forhold.erEndring || R.innsigelsenKanAlltidGjoeres) &&
  (u.svaretForSent.isEmpty || (decide (s = .frist) && ulike id u.svaretForSent && (!R.forespoerselenMaaVaereSendt || u.svaretForSent.all K.kanViseTil))) &&
  (!u.ikkeHindret || decide (s = .frist)) &&
  (!R.innsigelsenGjelderNoe || ((!u.forSent || u.poster.any fun x => decide (x.forSent ≠ .gjelderIkke)) &&
    (u.svaretForSent.isEmpty || u.poster.any fun x => decide (x.svaretForSent ≠ .gjelderIkke))))

/-- BH kan svare på forholdet når det er påberopt. De svarer samlet på om det ble varslet i tide etter 32.2 (80 A), også når TE ikke
påberoper en endring (83 A). De kan frafalle pålegget for det tilfellet at innsigelsen ikke fører fram (82 B). -/
def svaretOmForholdetKanSendes (R : Regler) (K : Kjerne) (t : Tilfeller Standpunkt) : Bool :=
  K.forhold.paaberopt.any fun p =>
    (match t with
      | .alltid _ => true
      | .hvis (.forSent .p32_2 []) a (.alltid _) => (R.innsigelsenKanAlltidGjoeres || p.grunn.erEndring) && (!R.forSentErAvslag || decide (a = .avslaatt))
      | _ => false) &&
    (decide (t.foerst ≠ .frafalt ∧ t.ellers ≠ .frafalt) || ((R.subsidiaertFrafall || decide (t = .alltid .frafalt)) && p.grunn.kanFrafalles))

def Oppgjoer.kanKreves (R : Regler) : Oppgjoer → Bool
  | .sum n => !R.kravetErOverNull || decide (n ≠ 0)
  | .form _ => true
  | _ => false

/-- Bestemmelsene TE må si hvilket varsel kravposten bygger på etter. Skjemaet foreslår (P9). -/
def maaVelge (R : Regler) (s : Slag) (p : Kravpost) : List Punkt :=
  match s with
  | .frist => [.p33_6_1]
  | .vederlag => (if R.saerskiltVarselMaaVelges && p.saerskilt then [.p34_1_3] else []) ++ (match p.oppgjoer with
    | .form .justerteEnhetspriser => [.p34_3_3]
    | .form .regning => [.p34_4]
    | _ => [])

/-- Varslene er etter bestemmelsene i `ps`, hvert av dem er med én gang, og alle i `maa` er med. TE kan vise til flere varsler etter
den samme bestemmelsen (P9 og P15). -/
def varsleneKanStemme (R : Regler) (ps maa : List Punkt) (vs : List Varsel) : Bool :=
  vs.all (fun v => decide (v.punkt ∈ ps) && (v.punkt.harGrunn || decide (v.gjelder = 0))) &&
  ulike id vs &&
  (!R.varseletMaaVelges || maa.all fun q => vs.any fun v => decide (v.punkt = q))

/-- TE viser til varsler om forholdet, etter 33.4 eller 34.1.2. -/
def viserTilHovedvarsler (s : Slag) (vs : List Varsel) : Bool := ulike id vs && vs.all fun v => decide (v.punkt = s.hovedvarselet ∧ v.gjelder = 0)

/-- `K` er etter det TE sier om forholdet i det samme brevet. Trekker TE en kravpost, står den i kravet fra før. -/
def kravetKanSendes (R : Regler) (K : Kjerne) (s : Slag) (k : Krav) (trekker : List Navn) (v : OmVarselet) : Bool :=
  (!R.kravKreverForholdet || K.forhold.staar) && !k.isEmpty && ulike (·.navn) k &&
  (!R.alleKravposterMed || ((K.spor.hent s).krav.getD []).all fun p =>
    decide (p.navn ∈ trekker) || k.any fun q => decide (q.navn = p.navn)) &&
  trekker.all (fun n => (k.all fun p => decide (p.navn ≠ n)) && ((K.spor.hent s).krav.getD []).any fun p => decide (p.navn = n)) &&
  viserTilHovedvarsler s v.viserTil &&
  k.all fun p => varsleneKanStemme R s.punkter (maaVelge R s p) p.varsler &&
    p.oppgjoer.kanKreves R && (decide (s ≠ .frist) || p.oppgjoer.erSum)

def handlingenKanSendes (R : Regler) (K : Kjerne) (s : Slag) : Handling → Bool
  | .krever k tr v => kravetKanSendes R K s k tr v
  | .trekker => (K.spor.hent s).krav.isSome
  | .godtar =>
    let x := K.spor.hent s
    !x.godtatt && match x.krav, x.svar with
      | some k, some sv => !x.fulltSamsvar R k sv
      | _, _ => false
  | .viserTil vs ogsaa =>
    let k := (K.spor.hent s).krav.getD []
    !k.isEmpty && !(vs.isEmpty && ogsaa.isEmpty) && vs.all (fun x => k.any (fun p => decide (p.navn = x.1 ∧ x.2.1 ∈ p.varsler)) &&
        (!R.byttetEndrerNoe || vs.any fun y => decide (y.1 = x.1 ∧ y.2.1 = x.2.1 ∧ y.2.2 ≠ x.2.1))) &&
      (k.all fun p => varsleneKanStemme R s.punkter (maaVelge R s p) (byttVarsel vs p).varsler) &&
      viserTilHovedvarsler s ogsaa && (!R.byttetEndrerNoe || ogsaa.all fun v => decide (v ∉ K.kravetsVarsler.hent s))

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

/-- Påberopelsen eller et krav som står, viser til varselet. -/
def byggerPaa (K : Kjerne) (v : Varsel) : Bool :=
  (K.forhold.staar && K.forhold.paaberopt.any fun p => decide (v ∈ p.varsler)) ||
  [Slag.vederlag, .frist].any fun s => (K.spor.hent s).krav.any fun k => decide (v ∈ K.kravetsVarsler.hent s) || k.any fun p => decide (v ∈ p.varsler)

/-- BH kan svare bare på varselet til et krav viser til det. `innsigelse` er at de har en mot det (P16, 76 D punkt 2 og 83 A). -/
def varseletKanBesvares (R : Regler) (K : Kjerne) (v : Varsel) (innsigelse : Bool) : Bool :=
  decide (v ∈ K.varslet) && !(R.varseletBesvaresMedKravet && byggerPaa K v) && (R.innsigelsenKanAlltidGjoeres || !(decide (v.punkt = .p34_1_2) && K.forhold.erEndring)) &&
  (!R.svarBarePaaVarselTrengerGrunn || innsigelse || decide (v ∈ K.innsagt) || decide (v.punkt = .p34_3_3))

/-- TE svarer på en forespørsel BH har sendt, i saken eller i en annen sak, eller på en i et dokument (76 D punkt 4 og 70 A). -/
def svarerPaaKanStemme (R : Regler) (K : Kjerne) (g : List Sted) : Bool :=
  ulike id g && g.all fun
    | .brev n => !R.forespoerselenMaaFinnes || K.harSpurt n
    | .dokument _ => true

/-! ## Datoene -/

/-- Brevet har ikke et nytt krav eller en ny versjon av påberopelsen. -/
def Innhold.erKort : Innhold → Bool
  | .te o om _ _ => (OmForholdet.grunn o).isNone && (kravetI om.vederlag).isNone && (kravetI om.frist).isNone
  | .bh .. => false

/-- Stedene TE viser til i brevet. Forespørslene i brev er fra BH, og er ikke med. -/
def Brev.steder (b : Brev) : List Sted := b.innhold.varsler.map (·.sted) ++ match b.innhold with
  | .te _ _ _ g => g.filter (·.erDokument)
  | .bh .. => []

/-- Datoen når brevet er sendt. -/
def Kjerne.datoenEtter (K : Kjerne) (b : Brev) : Sted → Option Dato :=
  { K with sendt := (b.nr, b.dato) :: K.sendt, datoer := b.datoer ++ K.datoer : Kjerne }.datoen

/-- `p` er påberopelsen som står etter brevet. Brevene TE viser til, er sendt, dokumentene har en dato, og ingenting er senere enn kravet, påberopelsen eller svaret
på forespørselen som bygger på det. TE oppgir datoen for et dokument når de viser til det første gang, og retter den i et kort brev. -/
def datoeneKanStemme (R : Regler) (K : Kjerne) (p : Option Paaberopelse) (o : Option OmForholdet) (om : Begge (Option Handling)) (g : List Sted) (b : Brev) : Bool :=
  (!R.ingenDatoErSenere || (p.all (fun p => decide (p.dato ≤ b.dato)) && b.datoer.all (fun x => decide (x.2 ≤ b.dato)))) &&
  (!R.brevetMaaFinnes || b.steder.all fun s => (K.datoenEtter b s).isSome) &&
  (!R.varselFoerKravet || ((byggerEtter K b.dato o om g).all fun x => (K.datoenEtter b x.1).all fun d => decide (d ≤ x.2)) &&
    b.datoer.all fun y => K.bygdPaa.all fun x => decide (x.1 ≠ .dokument y.1 ∨ y.2 ≤ x.2)) &&
  ulike (·.1) b.datoer && b.datoer.all fun x => match K.datoen (.dokument x.1) with
    | some d => (!R.datoenRettesIKortBrev || b.innhold.erKort) && (!R.byttetEndrerNoe || decide (x.2 ≠ d))
    | none => decide (.dokument x.1 ∈ b.steder)

/-- Brevet retter bare datoer. -/
def Brev.retterBareDatoer (b : Brev) : Bool := match b.innhold with
  | .te o om vs g => om.vederlag.isNone && om.frist.isNone && vs.isEmpty && g.isEmpty && (match o with
    | none => !b.datoer.isEmpty
    | some (.korrigererDatoen _) => true
    | _ => false)
  | .bh .. => false

/-- Korrigerer brevet dagen pålegget ble mottatt, eller dagen TE ble klar over forholdet, sier det ikke noe annet (MM-U59 punkt 10). -/
def Brev.korrigererForSeg (b : Brev) : Bool := match b.innhold with
  | .te (some (.korrigererDatoen _)) .. => b.retterBareDatoer && b.datoer.isEmpty
  | _ => true

def Brev.sierNoe (b : Brev) : Bool := match b.innhold with
  | .te o om vs g => o.isSome || om.vederlag.isSome || om.frist.isSome || !vs.isEmpty || !g.isEmpty || !b.datoer.isEmpty
  | .bh t om vs spoer => t.isSome || om.vederlag.isSome || om.frist.isSome || !vs.isEmpty || spoer

/-- TE sier at kravet selv er varselet. -/
def sierSelv : Option Handling → Bool
  | some (.krever _ _ v) => v.selv
  | _ => false

/-- Et varsel som står for seg i brevet. Er kravet selv varselet, er det ikke et eget varsel om det samme (VS-U126, VS-U127). Svaret på en forespørsel er ikke et slikt
varsel (76 D punkt 4). -/
def egetVarselKanSendes (R : Regler) (b : Brev) (om : Begge (Option Handling)) (x : Punkt × Nat) : Bool :=
  decide (x.1 ≠ .p33_6_2) && (x.1.harGrunn || decide (x.2 = 0)) && (!R.ikkeEtEgetVarselITillegg || (decide (⟨x.1, .brev b.nr, x.2⟩ ∉ b.innhold.varsler) &&
    [Slag.vederlag, .frist].all fun s => !(sierSelv (om.hent s) && decide (x.1 = s.hovedvarselet))))

/-- Dokumentene med en forespørsel BH viser til i svaret på fristen. -/
def spurtIDokument (om : Begge (Option Utfylling)) : List Sted := ((om.frist.map (·.svaretForSent)).getD []).filter (·.erDokument)

/-- BH oppgir én dato for hvert dokument med en forespørsel de viser til, og ikke for noe annet. Ingen er senere enn brevet (V12 og 83 A). -/
def datoeneFraBhKanStemme (R : Regler) (om : Begge (Option Utfylling)) (b : Brev) : Bool :=
  ulike (·.1) b.datoer && b.datoer.all (fun x => decide (.dokument x.1 ∈ spurtIDokument om) && (!R.ingenDatoErSenere || decide (x.2 ≤ b.dato))) &&
  (!R.brevetMaaFinnes || (spurtIDokument om).all fun s => b.datoer.any fun x => decide (.dokument x.1 = s))

/-- En stengt sak tar bare imot rettinger av datoer (OV-U150 punkt 7). Dokumentene er uansett uten virkning. -/
def gyldig (R : Regler) (K : Kjerne) (b : Brev) : Bool :=
  (!erStengt R K || (R.stengtTarDatoer && b.retterBareDatoer)) && (!R.ugyldigAvvises ||
  ((!R.tomtBrevAvvises || b.sierNoe) && match b.innhold with
  | .te o om vs g =>
    let K' := { K with forhold := K.forhold.etterTe o, spor := .lag (sporEtterForholdet R K o) }
    (K.begynt || !R.begynnerMedPaaberopelsen || (match o with | some (.paaberoper _) => true | _ => false)) &&
    o.all (forholdetKanSendes R K) &&
    [Slag.vederlag, .frist].all (fun s => (om.hent s).all (handlingenKanSendes R K' s)) &&
    svarerPaaKanStemme R K g &&
    vs.all (egetVarselKanSendes R b om) &&
    datoeneKanStemme R K K'.forhold.paaberopt o om g b &&
    (!R.korrigeringenErEgetBrev || b.korrigererForSeg)
  | .bh t om vs _ =>
    K.begynt && t.all (svaretOmForholdetKanSendes R K) &&
    [Slag.vederlag, .frist].all (fun s => (om.hent s).all (svaretKanSendes R K s)) &&
    vs.all (fun (v, i) => varseletKanBesvares R K v i) && ulike (·.1) vs &&
    datoeneFraBhKanStemme R om b))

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

/-- Det den nye saken vet om de andre. Kravene og svarene følger ikke med, men dagen et brev ble sendt, begrenser hvilken dato et dokument kan ha (P17). -/
structure Arv where
  /-- hvordan den forrige saken ble avsluttet (P20) -/
  avsluttet : Option Avslutning := none
  forespoersler : List Forespoersel := []
  bygdPaa : List (Sted × Dato) := []
  brevene : List (Nat × Dato) := []
  datoer : List (Nat × Dato) := []
deriving DecidableEq, Repr

def Kjerne.arv (K : Kjerne) : Arv where
  avsluttet := if avsluttet fasit K then K.avslutning else none
  forespoersler := K.forespoersler.map fun f => { f with annenSak := true }
  bygdPaa := K.bygdPaa
  brevene := K.sendt
  datoer := K.datoer

def nySak (a : Arv) : Sak where
  kjerne := { forespoersler := a.forespoersler, bygdPaa := a.bygdPaa, sendt := a.brevene, datoer := a.datoer }

/-- Saken etter hendelsene. `a` er det den vet om de andre sakene. -/
def kjoer (R : Regler) (h : List Hendelse) (a : Arv := {}) : Sak := kjoerFra R (nySak a) h

end HeleBrev
