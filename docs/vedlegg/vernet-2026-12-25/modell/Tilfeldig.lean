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
instance : Inhabited Innsigelse := ⟨.ikkeHindret⟩
instance : Inhabited Kravpost := ⟨⟨1, .sum 0, [], false⟩⟩
instance : Inhabited Punkt := ⟨.p33_4⟩
instance : Inhabited (Tilfeller Standpunkt) := ⟨.alltid .godkjent⟩

/-- Et varsel etter `q`: et saken eller den avsluttede har, et i et dokument eller et tilfeldig brev, eller brevet selv. Brevene er nummerert på tvers av sakene. -/
def varsel (K : Kjerne) (nr : Nat) (q : Punkt) : T Varsel := do
  let g ← if q.harGrunn then tall 3 else pure 0
  -- Også varslene BH har spurt om, og svarene på forespørslene.
  let spurt := K.forespoersler.flatMap fun f => f.varsel :: (f.svar.map fun s => (⟨.p33_6_1, .brev s.nr, 0⟩ : Varsel)).toList
  let gamle := (K.varslet ++ K.andreVarsler ++ spurt).filter (·.punkt = q)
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
        let vs ← (maaVelge fasit K s p).mapM (varsel K nr)
        let flere ← utvalg 15 s.punkter
        pure { p with varsler := unike (vs ++ (← flere.mapM (varsel K nr))) }
    pure (if ← sjanse 3 then { p with varsler := p.varsler.drop 1 } else p)
  let trekker := (gamle.map (·.navn)).filter fun n => k.all fun p => decide (p.navn ≠ n)
  return .krever k (if ← sjanse 95 then trekker else [])

/-- Ett ledd i svaret, med innsigelsene i rekkefølge og tall som ikke går ned. -/
def ledd (K : Kjerne) (s : Slag) (p : Kravpost) (hindret : Bool) : T (Tilfeller Oppgjoer) := do
  let mulige := (s.punkter.map (Innsigelse.forSent ·)).filter (kanGjoeres fasit K s p)
  -- 71 B: BH kan ha spurt om et varsel fristen ikke bygger på.
  let spurtOm ← (K.forespoersler.map (·.varsel)).filterM fun v => sjanse (if p.bygger v then 70 else 35)
  let mulige := if s = .frist && !spurtOm.isEmpty then .forSent .p33_6_2 spurtOm :: mulige else mulige
  let justeres := kanGjoeres fasit K s p .annenForm
  let formen ← velg [.annenForm, .ingenJustering]
  let mulige := if justeres then mulige ++ [formen] else mulige
  let is ← mulige.filterM fun i => sjanse (if i.er .p33_6_2 then 80 else if justeres then 50 else 30)
  let is := if hindret then is else .ikkeHindret :: is
  let is := is.toArray.qsort (fun i j => decide (i.plass < j.plass)) |>.toList
  let godkjent ← sjanse 50
  let ellers : Oppgjoer ← match p.oppgjoer with
    | .sum n => do let d ← tall 5; pure (.sum (if godkjent then n else (n * d) / 5))
    | o => do pure (if ← sjanse 85 then o else .sum 0)
  -- Avslår BH justeringen, er resten som regel usagt, og innsigelsene er med bare da (72 B).
  let begrenser (i : Innsigelse) : Bool := i.er .p34_1_3 || i.er .p34_3_3
  let ellers := if is.contains .ingenJustering && (← sjanse 95) then .ikkeSagt else ellers
  let is ← if justeres && ellers = .sum 0 && (← sjanse 95) then pure (is.filter fun i => !begrenser i) else pure is
  let is ← if !is.any begrenser && ellers = .ikkeSagt && (← sjanse 90) then pure (is ++ [.forSent .p34_3_3]) else pure is
  -- Gjelder innsigelsen etter 33.6.2 bare noen av varslene, deler BH alle tallene, også på varslene de spurte om.
  let delt := (← sjanse 50) || is.any (·.er .p33_6_2)
  /- Delene for varslene i `vs`, minst `minst`, og til sammen mellom `fra` og `til`. -/
  let del (vs : List Varsel) (minst : Varsel → Nat) (fra til : Nat) : T Oppgjoer := do
    let mut d := #[]
    let mut igjen := til - (vs.map minst).sum
    let mut mangler := fra - (vs.map minst).sum
    for v in vs do
      let x := mangler.min igjen + (← tall (igjen - mangler + 1))
      d := d.push (v, minst v + x); igjen := igjen - x; mangler := mangler - x
    return .deler d.toList
  let v334 := unike (p.varsler.filter (·.punkt = .p33_4) ++ if is.any (·.er .p33_6_2) then spurtOm else [])
  let ellers ← if s = .frist && delt && v334.length > 1 then del v334 (fun _ => 0) ellers.tall ellers.tall else pure ellers
  let mut t : Tilfeller Oppgjoer := .alltid ellers
  let mut tak := if ellers.erSum then ellers.tall else 100
  for i in is.reverse do
    let vs := p.varsler.filter fun v => i.er v.punkt
    let i' : Innsigelse ← match i with
      | .forSent .p33_6_2 _ => pure i
      | .forSent q _ => do
        let v ← velg vs
        pure (if vs.length > 1 && (← sjanse 50) then .forSent q [v] else i)
      | _ => pure i
    let a : Oppgjoer ← match p.oppgjoer, i' with
      | _, .annenForm => pure (.form .regning)
      | _, .ingenJustering => pure (.sum 0)
      | .form _, .forSent q _ => do
        let feil := if ← sjanse 50 then t.foerst else .sum 20
        let riktig ← sjanse 90
        pure (if i'.tap p || t.foerst.erSum then .sum 0 else if riktig then (t.foerst.somBegrenses p).begrens q else feil)
      | _, _ => do
        if i'.tap p && (← sjanse 97) then pure (.sum 0) else if v334.any i'.rammer && delt && (← sjanse 97) then
          let (minst, fra) := match i.er .p33_6_2, t.foerst with
            | true, .deler e => (delen e, 0)
            | true, nei => (fun _ => 0, nei.tall)
            | false, _ => (fun _ => 0, 0)
          let a ← del (v334.filter fun v => !i'.rammer v) minst fra tak
          pure (match a with | .deler d => .deler ((v334.filter i'.rammer).map (·, 0) ++ d) | a => a) else
          let d ← tall (tak + 1)
          if delt && v334.length > 1 && i.er .p33_6_1 then del v334 (fun _ => 0) d d else
          pure (.sum (if ← sjanse 95 then d else tak + 10))
    if a.erSum then tak := a.tall
    t := .hvis i' a t
  return t

/-- Leddet, noen ganger med et tilbud eller merknaden etter 34.4. -/
def helt (K : Kjerne) (s : Slag) (p : Kravpost) (hindret : Bool) : T Ledd := do
  let t ← ledd K s p hindret
  if (p.oppgjoer.erForm && (← sjanse 20)) || (← sjanse 1) then
    -- BH mener at regningsarbeid gjelder, og avslår eller godtar TEs form for det tilfellet at den gjelder (KA-U71).
    let godtar ← sjanse 40
    let avslag ← sjanse 85
    let regning : Tilfeller Oppgjoer := .hvis .annenForm (.form .regning) (.alltid (if godtar then p.oppgjoer else .sum 0))
    let annen := decide (p.oppgjoer = .form .justerteEnhetspriser) && (← sjanse 50)
    return { svar := if annen then regning else if avslag then .alltid (.sum 0) else t, berOmTilbud := true }
  let m := decide (p.oppgjoer = .form .regning) && (← sjanse 30)
  let vs ← utvalg 30 (p.varsler.filter (·.punkt = .p34_4))
  return { svar := t, merknad := if m || (← sjanse 1) then some vs else none }

def svar (K : Kjerne) (s : Slag) : T (Option Svar) := do
  match (K.spor.hent s).krav with
  | none => do return if ← sjanse 2 then Eksempler.tall [10] else none
  | some k =>
    if ← sjanse 25 then return some (k.map fun p => .alltid p.oppgjoer)
    let hindret ← if s = .frist then sjanse 85 else pure true
    return some (← k.mapM fun p => helt K s p hindret)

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
    | 5 => do pure (some (.viserTil [(← velg ((K.forhold.paaberopt.map (·.varsler)).getD []), ← varsel K 0 .p32_2)]))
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
        let en ← varsel K 0 (if ← sjanse 95 then v.punkt else .p33_4)
        let flere ← if ← sjanse 30 then (do return [(p.navn, v, ← varsel K 0 v.punkt)]) else pure []
        return some (.viserTil ((p.navn, v, en) :: flere))
      | 3 | 4 | 5 | 6 => some <$> krever K' nr s
      | n => return if (x.svar.isSome && !x.godtatt && n < 16) || n = 19 then some .godtar else none
  let vs ← utvalg (if K.varslet.isEmpty then 30 else 9) [.p33_4, .p33_4, .p34_1_2, .p34_1_3, .p34_3_3, .p34_4]
  let vs ← vs.mapM fun q => do let g ← tall 3; return (q, if q.harGrunn then g else 0)
  let om : Begge (Option Handling) := ⟨← handling .vederlag, ← handling .frist⟩
  -- Er kravet selv varselet, er det som regel ikke et eget varsel i tillegg.
  let selv := (Innhold.te o om [] []).varsler
  let vs ← vs.filterM fun (p, g) => if selv.contains ⟨p, .brev nr, g⟩ then sjanse 10 else pure true
  let krevd := (kravetI om.frist).getD []
  let begr ← utvalg 30 ((K.forespoersler.filter fun f => f.svar.isNone && !krevd.any (·.bygger f.varsel)).map (·.varsel))
  let begr ← if ← sjanse 1 then return .te o om vs [← varsel K nr .p33_4] else pure begr
  return .te o om vs begr

def fraBh (K : Kjerne) : T Innhold := do
  let erPaaberopt := K.forhold.paaberopt.isSome
  let t ← kanskje (if erPaaberopt then (if K.forhold.besvart then 15 else 60) else 2) (velg (
    [.alltid .godkjent, .alltid .godkjent, .alltid .avslaatt, .alltid .frafalt] ++
    if K.erEndring then [.hvis (.forSent .p32_2) .avslaatt (.alltid .godkjent)] else []))
  let ett (s : Slag) : T (Option Svar) := do if ← sjanse (if (K.spor.hent s).svar.isSome then 25 else 65) then svar K s else return none
  let om : Begge (Option Svar) := ⟨← ett .vederlag, ← ett .frist⟩
  let vs ← if K.varslet.isEmpty then pure none else kanskje 12 (velg K.varslet)
  let vs ← vs.toList.mapM fun v => return (v, ← sjanse 70)
  -- Forespørselen er om et varsel i saken eller i et dokument, og en sjelden gang om et det ikke kan spørres om.
  let iSaken := K.varslet.filter (kanSpoerres fasit K)
  let dok ← varsel K 0 .p33_4
  let spoer : Option Varsel ← if !iSaken.isEmpty && (← sjanse 60) then some <$> velg iSaken
    else if ← sjanse 4 then pure (some dok) else pure none
  return .bh t om vs spoer

def tomt : Innhold → Bool
  | .te o om vs g => o.isNone && om.vederlag.isNone && om.frist.isNone && vs.isEmpty && g.isEmpty
  | .bh t om vs g => t.isNone && om.vederlag.isNone && om.frist.isNone && vs.isEmpty && g.isNone

/-- Det neste brevet, dokumentet eller endringsordren. -/
def neste (K : Kjerne) (nr dato : Nat) (sist : Bool) : T H := do
  if sist && (← sjanse 50) then
    let dager ← (← utvalg 60 [1, 2]).mapM fun n => do return (n, 1 + (← tall 20))
    return .ordre ⟨← sjanse 40, dager⟩
  let mut i : Innhold := .bh none ⟨none, none⟩ [] none
  for _ in List.range 20 do
    if tomt i then
      if !K.begynt || (← sjanse 50) then i ← fraTe K nr dato else i ← fraBh K
  -- Dokumentene der BH ba om dagene for et varsel det nye kravet bygger på (VS-U156).
  let bygger := match i with
    | .te _ om _ _ => ((kravetI om.frist).getD []).flatMap fun p => p.varsler.filter (·.punkt = .p33_4)
    | .bh .. => []
  let spurtI ← (← utvalg 12 (unike bygger)).mapM fun v => return (← tall 4, v)
  -- En sjelden gang gjelder dokumentet et varsel kravet ikke bygger på.
  let spurtI ← if ← sjanse 2 then (do return (← tall 4, ← varsel K nr .p33_4) :: spurtI) else pure spurtI
  let foer ← kanskje 10 (do return (.dokument (← tall 4), dato - (← tall 5)))
  let mut b : Brev := ⟨nr, dato, i, { foerstGitt := foer.toList, spurtI }⟩
  -- En rettet dato i et eget brev, også når saken er stengt.
  if !K.datoer.isEmpty && (← sjanse 5) then b := { b with innhold := .te none ⟨none, none⟩ [] [], om := {} }
  let utenDato := (unike b.steder).filterMap fun
    | .dokument n => if (K.datoen (.dokument n)).isNone then some n else none
    | .brev _ => none
  let nye ← (← utvalg 97 utenDato).mapM fun n => return (n, dato - (← tall 12))
  let kort := match i with | .te .. => b.innhold.erKort | .bh .. => tomt b.innhold
  let rettet ← if tomt b.innhold || (← sjanse (if kort then 10 else 2)) then
    (if K.datoer.isEmpty then pure [] else do let x ← velg K.datoer; return [(x.1, x.2 + (← tall 8) - 5)]) else pure []
  b := { b with om := { b.om with datoer := nye ++ rettet } }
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
