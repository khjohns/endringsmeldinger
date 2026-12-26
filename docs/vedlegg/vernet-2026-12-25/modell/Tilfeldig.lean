import Json

/-! # Lange, tilfeldige forløp

Hver hendelse trekkes ut fra saken slik den er. De fleste er gyldige, og noen bryter en regel med vilje. Trekkes påberopelsen, eller godtas
avslaget, fortsetter forløpet som regel i en ny sak (59 B). Det samme frøet gir de samme forløpene. -/

namespace HeleBrev.Tilfeldig
open Eksempler Korte

abbrev T := StateM StdGen

/-- Et tall under `n`. -/
def tall (n : Nat) : T Nat := do
  let (x, g) := randNat (← get) 0 (n - 1)
  set g; return x
def velg {β : Type} [Inhabited β] (l : List β) : T β := return l.getD (← tall l.length) default
/-- Sant i `p` av 100 tilfeller. -/
def sjanse (p : Nat) : T Bool := return decide ((← tall 100) < p)
def kanskje {β : Type} (p : Nat) (m : T β) : T (Option β) := do if ← sjanse p then return some (← m) else return none
def utvalg {β : Type} (p : Nat) (l : List β) : T (List β) := l.filterM fun _ => sjanse p

instance : Inhabited Varsel := ⟨⟨.p33_4, .dokument 1, 0⟩⟩
instance : Inhabited Grunn := ⟨.sviktEllerAnnet⟩
instance : Inhabited Kravpost := ⟨⟨1, .sum 0, [], false⟩⟩
instance : Inhabited Punkt := ⟨.p33_4⟩
instance : Inhabited Form := ⟨.regning⟩
instance : Inhabited Sagt := ⟨.ingenting⟩
instance : Inhabited (Tilfeller Standpunkt) := ⟨.alltid .godkjent⟩

/-- Et varsel etter `q`: et saken har, et i et dokument eller et tilfeldig brev, eller brevet selv. Brevene er nummerert på tvers av sakene. -/
def varsel (K : Kjerne) (nr : Nat) (q : Punkt) : T Varsel := do
  let g ← if q.harGrunn then tall 3 else pure 0
  let gamle := K.varslet.filter (·.punkt = q)
  match ← tall 10 with
  | 0 => return ⟨q, .dokument (← tall 4), g⟩
  | 1 => return ⟨q, .brev (← if K.sendt.isEmpty || (← sjanse 10) then tall (nr + 1) else return (← velg K.sendt).1), g⟩
  | 2 | 3 | 4 | 5 => if gamle.isEmpty then return ⟨q, .brev nr, g⟩ else velg gamle
  | _ => return ⟨q, .brev nr, g⟩

def oppgjoer (s : Slag) : T Oppgjoer := do match s with
  | .frist => return .sum (1 + (← tall 30))
  | .vederlag => match ← tall 8 with
    | 0 => return .form .regning
    | 1 => return .form .justerteEnhetspriser
    | 2 => return .form .enhetspriser
    | _ => return .sum (10 * (1 + (← tall 50)))

/-- Et krav med inntil tre kravposter. Kravposter som ikke er med, trekkes. En sjelden gang glemmer TE det, eller et varsel. -/
def krever (K : Kjerne) (nr : Nat) (s : Slag) : T Handling := do
  let gamle := (K.spor.hent s).krav.getD []
  let navn ← utvalg 70 [1, 2, 3]
  let k ← (if navn.isEmpty then [1] else navn).mapM fun n => do
    let p : Kravpost ← match gamle.find? (·.navn = n), ← sjanse 40 with
      | some p, true => pure p
      | _, _ => do
        let p : Kravpost := ⟨n, ← oppgjoer s, [], decide (s = .vederlag) && (← sjanse 30)⟩
        let vs ← (maaVelge fasit s p).mapM (varsel K nr)
        let flere ← utvalg 15 s.punkter
        pure { p with varsler := unike (vs ++ (← flere.mapM (varsel K nr))) }
    pure (if ← sjanse 3 then { p with varsler := p.varsler.drop 1 } else p)
  let trekker := (gamle.map (·.navn)).filter fun n => k.all fun p => decide (p.navn ≠ n)
  let viserTil ← if ← sjanse 20 then (do return [← varsel K nr s.hovedvarselet]) else pure []
  let glemmer ← tall 40
  let selv ← sjanse 10
  return .krever k (if glemmer = 0 then [] else if glemmer = 1 then trekker ++ [9] else trekker) { viserTil, selv }

/-- Det BH fyller ut for kravposten. Tallene faller som regel. -/
def utfylt (s : Slag) (u : Utfylling) (p : Kravpost) : T Utfylt := do
  let etter (q : Punkt) := p.varsler.filter (·.punkt = q)
  -- Har TE ikke sagt at varselet trengs, gjør BH innsigelsen sjelden (83 A). Ingen varsler er at det mangler.
  let noen (q : Punkt) (trengs : Bool) (n : Nat) : T (Option (List Varsel)) := do if ← sjanse (if trengs then n else 7) then some <$> utvalg 70 (etter q) else return none
  let under (tak : Nat) : T Nat := do if ← sjanse 97 then tall (tak + 1) else return tak + 3
  let krevd := p.oppgjoer.tall
  let ellers ← if ← sjanse 40 then pure krevd else under krevd
  let par : Rest × Nat ← match p.oppgjoer, s with
    | .sum _, .frist => do
      let b ← kanskje 40 (under ellers)
      pure (.dager b ellers, if u.ikkeHindret then 0 else b.getD ellers)
    | .sum _, .vederlag => do
      let mot ← noen .p34_1_3 p.saerskilt 60
      let mot' ← if ← sjanse 2 then noen .p34_3_3 false 0 else pure none
      let b ← if mot.isSome then under ellers else pure ellers
      if ← sjanse 15 then pure (.form mot mot' (← velg [some .regning, some .regning, some .enhetspriser, none]) none, krevd)
      else pure (.beloep (mot.map (·, b)) ellers, b)
    | o, _ => do
      let form : T (Option Form) := do if ← sjanse 45 then (match o with | .form f => return some f | _ => return none) else velg [some .enhetspriser, some .regning, none]
      let g ← form
      let h ← if decide (o = .form .justerteEnhetspriser ∧ g ≠ some .justerteEnhetspriser) && (← sjanse 40) then some <$> velg [.enhetspriser, .justerteEnhetspriser] else pure none
      pure (.form (← noen .p34_1_3 p.saerskilt 50) (← if o.erEnhetspriser || (← sjanse 10) then noen .p34_3_3 (o = .form .justerteEnhetspriser) 50 else pure none) g h, 0)
  let (resten, tak) := par
  let erForm := match resten with | .form .. => true | _ => false
  let sies (har : Bool) (tak : Nat) : T Sagt := do
    if !har then return ← if ← sjanse 1 then velg [.gjelderIkke, .godkjenner 1, .medOrd 1] else pure .ingenting
    match ← tall 10 with
    | 0 | 1 | 2 => return .ingenting
    | 3 | 4 | 5 => return .gjelderIkke
    | _ => if erForm && (← sjanse 97) then return .medOrd (← tall 9) else return .godkjenner (← under tak)
  let b ← sies (!u.svaretForSent.isEmpty) tak
  let tak := if u.svaretForSent.isEmpty then tak else match b with | .godkjenner n => n | .gjelderIkke => tak | _ => 0
  let a ← sies u.forSent tak
  return ⟨a, b, resten, ← sjanse (if p.oppgjoer.erForm then 15 else 1), ← if p.oppgjoer = .form .regning || (← sjanse 5) then noen .p34_4 (p.oppgjoer = .form .regning) 30 else pure none⟩

def svar (K : Kjerne) (s : Slag) : T (Option Utfylling) := do
  match (K.spor.hent s).krav with
  | none => do return if ← sjanse 2 then dager [10] else none
  | some k =>
    let spurt := K.forespoersler.map (·.sted)
    let fs ← if s = .frist && (← sjanse 50) then utvalg 60 spurt else pure []
    let nr ← tall 40
    let nytt ← sjanse 50
    let fs ← if s = .frist && (← sjanse 3) then pure [if nytt then .dokument (nr % 4) else .brev nr] else pure fs
    let u : Utfylling := { forSent := ← sjanse 30, svaretForSent := fs, ikkeHindret := decide (s = .frist) && (← sjanse 15), poster := [] }
    return some { u with poster := ← k.mapM fun p => utfylt s u p }

/-- Det TE sier i brevet. -/
def fraTe (K : Kjerne) (nr dato : Nat) : T Innhold := do
  let g := ((K.forhold.paaberopt.map (·.grunn)).getD : Grunn → Grunn) (← velg [.paaleggFraByggherren, .sviktEllerAnnet, .paaleggFraByggherren, .sviktEllerAnnet, .lovEllerGebyr])
  let paaberop : T OmForholdet := do
    let g ← if ← sjanse 3 then velg [.samordning, .sviktEllerAnnet] else pure g
    let v ← varsel K nr .p32_2
    let ny := dato - (← tall 6)
    let d ← if K.forhold.staar && (← sjanse 90) then pure ((K.forhold.paaberopt.map (·.dato)).getD ny) else pure ny
    return .paaberoper ⟨g, d, if g.erEndring then [v] else []⟩
  let o : Option OmForholdet ← if !K.forhold.staar then kanskje (if K.begynt then 60 else 97) paaberop else match ← tall 25 with
    | 0 | 1 => some <$> paaberop
    | 2 => pure (some .trekker)
    | 3 | 4 => pure (some .godtarAvslaget)
    | 5 => do pure (some (OmForholdet.viserTil [(← velg ((K.forhold.paaberopt.map (·.varsler)).getD []), ← varsel K 0 .p32_2)]))
    | 6 => do pure (some (.korrigererDatoen (dato - (← tall 6))))
    | _ => pure none
  -- Korrigeringen av dagen er som regel alene, slik den skal være.
  if let some (.korrigererDatoen _) := o then if ← sjanse 80 then return .te o ⟨none, none⟩ [] []
  let K' := { K with forhold := K.forhold.etterTe o }
  let handling (s : Slag) : T (Option Handling) := do
    let x := K.spor.hent s
    if !K'.forhold.staar then return ← kanskje 3 (krever K' nr s)
    match x.krav with
    | none => kanskje 55 (krever K' nr s)
    | some k => match ← tall 20 with
      | 0 => return some .trekker
      | 1 | 2 => do
        let p ← velg k
        let v ← velg p.varsler
        if v.punkt = .p33_4 || (← sjanse 30) then return some (.viserTil [] [← varsel K 0 s.hovedvarselet])
        let en ← varsel K 0 (if ← sjanse 95 then v.punkt else .p33_4)
        let flere ← if ← sjanse 30 then (do return [(p.navn, v, ← varsel K 0 v.punkt)]) else pure []
        return some (.viserTil ((p.navn, v, en) :: flere))
      | 3 | 4 | 5 | 6 => some <$> krever K' nr s
      | n => return if (x.svar.isSome && !x.godtatt && n < 16) || n = 19 then some .godtar else none
  let vs ← utvalg (if K.varslet.isEmpty then 30 else 9) [.p33_4, .p33_4, .p34_1_2, .p34_1_3, .p34_3_3, .p34_4]
  let vs ← vs.mapM fun q => do let g ← tall 3; return (q, if q.harGrunn then g else 0)
  let om : Begge (Option Handling) := ⟨← handling .vederlag, ← handling .frist⟩
  -- Forespørslene brevet svarer på, også i en annen sak eller i et dokument.
  let svarer ← utvalg (if (kravetI om.frist).isSome then 50 else 8) (K.forespoersler.map (·.sted))
  let n ← tall 40
  let nytt ← sjanse 70
  let svarer := if ← sjanse 3 then unike ((if nytt then Sted.dokument (n % 4) else Sted.brev n) :: svarer) else svarer
  return .te o om vs svarer

def fraBh (K : Kjerne) : T Innhold := do
  let erPaaberopt := K.forhold.paaberopt.isSome
  let t ← kanskje (if erPaaberopt then (if K.forhold.besvart then 15 else 60) else 2) (velg (
    [.alltid .godkjent, .alltid .godkjent, .alltid .avslaatt, .alltid .frafalt] ++
    [.godkjent, .frafalt].map fun a => .hvis (.forSent .p32_2) .avslaatt (.alltid a)))
  let ett (s : Slag) : T (Option Utfylling) := do if ← sjanse (if (K.spor.hent s).svar.isSome then 25 else 65) then svar K s else return none
  let om : Begge (Option Utfylling) := ⟨← ett .vederlag, ← ett .frist⟩
  let vs ← if K.varslet.isEmpty then pure none else kanskje 12 (velg K.varslet)
  let vs ← vs.toList.mapM fun v => return (v, ← sjanse 70)
  return .bh t om vs (← sjanse 20)

def tomt : Innhold → Bool
  | .te o om vs g => o.isNone && om.vederlag.isNone && om.frist.isNone && vs.isEmpty && g.isEmpty
  | .bh t om vs g => t.isNone && om.vederlag.isNone && om.frist.isNone && vs.isEmpty && !g

/-- Det neste brevet, dokumentet eller endringsordren. -/
def neste (K : Kjerne) (nr dato : Nat) (sist : Bool) : T H := do
  if sist && (← sjanse 50) then
    let dager ← (← utvalg 60 [1, 2]).mapM fun n => do return (n, 1 + (← tall 20))
    return .ordre ⟨← sjanse 40, dager⟩
  let mut i : Innhold := .bh none ⟨none, none⟩ [] false
  for _ in List.range 20 do
    if tomt i then
      if !K.begynt || (← sjanse 50) then i ← fraTe K nr dato else i ← fraBh K
  let mut b : Brev := ⟨nr, dato, i, []⟩
  -- En rettet dato i et eget brev, også når saken er stengt.
  if !K.datoer.isEmpty && (← sjanse 5) then b := { b with innhold := .te none ⟨none, none⟩ [] [] }
  let utenDato := (unike b.steder).filterMap fun
    | .dokument n => if (K.datoen (.dokument n)).isNone then some n else none
    | .brev _ => none
  let utenDato := match b.innhold with
    | .bh _ om _ _ => (spurtIDokument om).filterMap fun | .dokument n => some n | _ => none
    | _ => utenDato
  let nye ← (← utvalg 97 utenDato).mapM fun n => return (n, dato - (← tall 12))
  let kort := match i with | .te .. => b.innhold.erKort | .bh .. => tomt b.innhold
  let rettet ← if tomt b.innhold || (← sjanse (if kort then 10 else 2)) then
    (if K.datoer.isEmpty then pure [] else do let x ← velg K.datoer; return [(x.1, x.2 + (← tall 8) - 5)]) else pure []
  b := { b with datoer := nye ++ rettet }
  return if ← sjanse 8 then .dokument b else .brev b

/-- Ett forløp med `n` hendelser, også dem som avvises. Står det en arv, begynner en ny sak med hendelsen. -/
def forloep (n : Nat) : T (List (Option Arv × H × Bool × Sak)) := do
  let mut s : Sak := {}
  let mut ny : Option Arv := some {}
  let mut dato := 10
  let mut ut := #[]
  for i in List.range n do
    dato := dato + (← tall 4)
    if avsluttet fasit s.kjerne && (← sjanse 60) then
      ny := some s.kjerne.arv
      s := nySak s.kjerne.arv
    let h ← neste s.kjerne (i + 1) dato (decide (n < i + 6))
    let (tatt, s') := proev fasit s h
    ut := ut.push (ny, h, tatt, s')
    ny := none
    s := s'
  return ut.toList

end HeleBrev.Tilfeldig
