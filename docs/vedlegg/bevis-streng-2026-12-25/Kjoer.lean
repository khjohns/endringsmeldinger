import Forloep

/-! # Alle korte forløp

`lean --run Kjoer.lean <sett> <antall>` skriver ett forløp per linje som JSON: alle rekkefølger av `antall` hendelser fra
settet, etter det første kravet. `lean --run Kjoer.lean oversikt` skriver tellingene. Formatet står i README.md. -/

namespace Streng.Kjoer
open Eksempler

/-- En hendelse som kan komme i forløpet. Et brev får nummer og dato etter hvor mange brev som er sendt. Et dokument har
alltid det samme nummeret og den samme datoen. -/
inductive Valg
  | brev (a : Part) (us : List U)
  | dok (nr : Nat) (a : Part) (t : Tid) (us : List U)
  | ordre (paaPapir : Bool)
deriving DecidableEq

def Valg.erDok : Valg → Bool | .dok .. => true | _ => false

def forloep (start : List U) (vs : List Valg) : List H :=
  (vs.foldl (fun (r : List H × Nat) v => match v with
    | .brev a us => (r.1 ++ [.brev ⟨r.2, a, d (1100 + r.2), us⟩], r.2 + 1)
    | .dok nr a t us => (r.1 ++ [.dokument ⟨nr, a, t, us⟩], r.2)
    | .ordre p => (r.1 ++ [.ordre p [(D1, 14)]], r.2)) ([.brev ⟨1, .te, d 1003, start⟩], 2)).1

structure Sett where
  navn : String
  poster : List Post
  start : List U
  valg : List Valg

def enPost (navn : String) (p : Post) (x y z : Nat) : Sett := ⟨navn, [p], [paaberop, krev p x [v1]], [
  .brev .te [krev p y [v1]], .brev .te [.trekker p], .brev .te [godta p], .brev .te [godtaInnsigelsen v1],
  .brev .bh [ja, svar p z], .brev .bh [forSent v1], .brev .bh [iTide v1], .brev .bh [svarPaa p 10 y],
  .dok 10 .te (d 1006) [krev p y [v1]], .dok 11 .te (d 1016) [.trekker p], .dok 12 .te (d 1014) [godta p],
  .dok 13 .bh (d 1012) [ja, svar p z], .dok 14 .bh (d 1008) [forSentFor v1 p], .dok 15 .bh (d 1013) [.iTide v1 (.bare [p])]]⟩

def sett : List Sett := [
  enPost "en-post" P1 500000 600000 400000,
  enPost "frist" D1 14 21 7,
  ⟨"to-poster", [P1, P2], [paaberop, krev P1 60000 [stein], krev P2 40000 [stein]], [
    .brev .bh [ja, svar P1 60000, svar P2 40000], .brev .bh [forSentFor stein P1], .brev .bh [forSentFor stein P2],
    .brev .bh [.iTide stein (.bare [P1])], .brev .te [.godtarInnsigelsen stein (.bare [P1])], .brev .te [.trekker P2],
    .brev .bh [svarPaa P2 10 45000],
    .dok 10 .te (d 1006) [krev P2 45000 [stein]], .dok 11 .bh (d 1008) [forSentFor stein P1],
    .dok 12 .bh (d 1012) [ja, svar P1 50000], .dok 13 .te (d 1014) [.trekker P1]]⟩,
  ⟨"forholdet", [P1], [paaberop, krev P1 100000], [
    .brev .bh [ja], .brev .bh [nei], .brev .bh [svar P1 100000], .brev .te [.trekkerPaaberopelsen], .brev .te [paaberop],
    .brev .te [.godtarAvslaget, .trekker P1], .brev .bh [.svarerForholdet none .paaleggetFrafalt],
    .brev .bh [.svarerForholdet (some 10) .godkjent],
    .dok 10 .te (d 1006) [.paaberoper [endring]], .dok 11 .bh (d 1008) [nei], .dok 12 .bh (d 1012) [ja],
    .dok 13 .te (d 1014) [.trekkerPaaberopelsen]]⟩,
  ⟨"henvisningen", [P1], [paaberop, krev P1 60000 [v1]], [
    .brev .te [.viserTil P1 [eldreVarsel]], .brev .te [krev P1 60000 [eldreVarsel]], .brev .bh [ja, svar P1 60000],
    .brev .bh [forSent v1], .brev .bh [iTide eldreVarsel], .brev .bh [forSent eldreVarsel], .brev .te [godta P1],
    .dok 10 .te (d 1001) [.varsler eldreVarsel], .dok 11 .bh (d 1008) [forSentFor v1 P1]]⟩,
  ⟨"endringsordren", [D1], [paaberop, krev D1 14], [
    .brev .bh [ja, svar D1 14], .brev .te [krev D1 21], .brev .bh [svar D1 7], .ordre true, .ordre false,
    .dok 10 .te (d 1006) [krev D1 21], .dok 11 .bh (d 1012) [svar D1 7]]⟩]

/-- Alle rekkefølger av `n` hendelser. Et dokument registreres høyst én gang, og et brev kan bare svare på et dokument som
er registrert. -/
def alle (s : Sett) : Nat → List (List Valg)
  | 0 => [[]]
  | n + 1 => (alle s n).flatMap fun vs => (s.valg.filter fun v => !(v.erDok && vs.contains v)).map fun v => vs ++ [v]

def lovlig (vs : List Valg) : Bool := (List.range vs.length).all fun i => match vs[i]? with
  | some (.brev _ us) => us.all fun u =>
    let ref := match u with | .svarer _ (some nr) _ | .svarerForholdet (some nr) _ => some nr | _ => none
    ref.all fun nr => (vs.take i).any fun | .dok nr' .. => nr' == nr | _ => false
  | _ => true

/-! ## JSON -/

def liste (xs : List String) : String := "[" ++ ", ".intercalate xs ++ "]"
def felt (xs : List (String × String)) : String := "{" ++ ", ".intercalate (xs.map fun x => s!"\"{x.1}\": {x.2}") ++ "}"
def tekst (s : String) : String := s!"\"{s}\""
def jPost (p : Post) : String := tekst ((match p.slag with | .vederlag => "P" | .frist => "D") ++ toString p.nr)
def jVarsel (v : Varsel) : String := toString v.nr
def jVarsler (vs : List Varsel) : String := liste (vs.map jVarsel)
def jOppgjoer : Oppgjoer Nat → String | .sum v => toString v | .form n => tekst s!"form {n}"
def jGjelder : Gjelder → String | .alle => tekst "alle" | .bare ps => liste (ps.map jPost)
def jNr (n : Option Nat) : String := (n.map toString).getD "null"
def jSvar (sv : Svar Nat) : String :=
  liste (sv.beloep.map fun b => felt [("forSent", jVarsler b.1), ("beloep", jOppgjoer b.2)])
def jForhold : OmForholdet → String
  | .godkjent => tekst "godkjent" | .avslaatt => tekst "avslaatt" | .paaleggetFrafalt => tekst "paaleggetFrafalt"
def jUtsagn (u : U) : String := match u with
  | .krever p k => felt [("sier", tekst "krever"), ("post", jPost p), ("beloep", jOppgjoer k.oppgjoer), ("varsler", jVarsler k.varsler)]
  | .trekker p => felt [("sier", tekst "trekker"), ("post", jPost p)]
  | .godtar p _ t => felt [("sier", tekst "godtar"), ("post", jPost p), ("tilfeller", liste (t.map jVarsler))]
  | .godtarInnsigelsen v g => felt [("sier", tekst "godtarInnsigelsen"), ("varsel", jVarsel v), ("gjelder", jGjelder g)]
  | .viserTil p vs => felt [("sier", tekst "viserTil"), ("post", jPost p), ("varsler", jVarsler vs)]
  | .varsler v => felt [("sier", tekst "varsler"), ("varsel", jVarsel v)]
  | .paaberoper vs => felt [("sier", tekst "paaberoper"), ("varsler", jVarsler vs)]
  | .trekkerPaaberopelsen => felt [("sier", tekst "trekkerPaaberopelsen")]
  | .godtarAvslaget => felt [("sier", tekst "godtarAvslaget")]
  | .svarer p paa sv => felt [("sier", tekst "svarer"), ("post", jPost p), ("paaDokument", jNr paa), ("svar", jSvar sv)]
  | .forSent v g => felt [("sier", tekst "forSent"), ("varsel", jVarsel v), ("gjelder", jGjelder g)]
  | .iTide v g => felt [("sier", tekst "iTide"), ("varsel", jVarsel v), ("gjelder", jGjelder g)]
  | .svarerForholdet paa sv => felt [("sier", tekst "svarerForholdet"), ("paaDokument", jNr paa), ("svar", jForhold sv)]
  | .frafaller n g => felt [("sier", tekst "frafaller"), ("dokument", toString n), ("gjelder", jGjelder g)]
def jBrev (slag : String) (b : Brev Nat) : String :=
  felt [("slag", tekst slag), ("nr", toString b.nr), ("fra", tekst (match b.avsender with | .te => "te" | .bh => "bh")),
    ("tid", toString b.tid), ("utsagn", liste (b.utsagn.map jUtsagn))]
def jHendelse : H → String
  | .brev b => jBrev "brev" b
  | .dokument b => jBrev "dokument" b
  | .ordre p ds => felt [("slag", tekst "endringsordre"), ("paaPapir", toString p),
      ("dager", liste (ds.map fun x => felt [("frist", jPost x.1), ("dager", toString x.2)]))]
def jEmne : Emne → String
  | .forholdet => tekst "forholdet"
  | .post p => jPost p
  | .varsel v p => felt [("varsel", jVarsel v), ("post", jPost p)]
def jForholdet : Forhold → String
  | .ikkePaaberopt => tekst "ikkePaaberopt" | .ubesvart => tekst "ubesvart" | .godkjent => tekst "godkjent"
  | .avslaatt => tekst "avslaatt" | .enigeOmAvslaget => tekst "enigeOmAvslaget" | .trukket => tekst "trukket"
def jStilling : Stilling Nat → List (String × String)
  | .ikkeKrevd => [("stilling", tekst "ikkeKrevd")]
  | .krevd n k none => [("stilling", tekst "ubesvart"), ("krav", toString n), ("krevd", jOppgjoer k.oppgjoer)]
  | .krevd n k (some s) => [("stilling", tekst "besvart"), ("krav", toString n), ("krevd", jOppgjoer k.oppgjoer), ("svar", jSvar s)]
  | .godtatt n k s _ => [("stilling", tekst "godtatt"), ("krav", toString n), ("krevd", jOppgjoer k.oppgjoer), ("svar", jSvar s)]
  | .trukket n k => [("stilling", tekst "trukket"), ("krav", toString n), ("krevd", jOppgjoer k.oppgjoer)]
def jUtfall (s : Sak Nat) (p : Post) : String :=
  let u := utfall fasit s.kjerne p
  felt ([("post", jPost p)] ++ jStilling u.stilling ++ [("aapne", jVarsler u.aapne), ("uavklarte", jVarsler u.uavklarte),
    ("godtatte", jVarsler u.godtatte), ("sammenfall", match u.sammenfall with
      | none => "null" | some .tapt => tekst "tapt" | some (.gir o) => jOppgjoer o),
    ("avklart", jNr (u.avklart fasit)), ("fristen", jNr (fristen s p))])

def linje (s : Sett) (vs : List Valg) : String :=
  let h := forloep s.start vs
  let k := kjoer fasit h
  felt [("hendelser", liste (h.map jHendelse)), ("forholdet", jForholdet k.kjerne.forhold.stilling),
    ("poster", liste (s.poster.map (jUtfall k))),
    ("merker", liste ((merker h).filter (fun m => match m.2 with
      | .post p | .varsel _ p => s.poster.contains p | _ => true) |>.map fun m => liste [toString m.1, jEmne m.2]))]

/-! ## Tellingene -/

def nokkel (vs : List Valg) : List Valg × List Nat :=
  (vs.filter (!·.erDok), (vs.filterMap fun | .dok nr .. => some nr | _ => none).mergeSort)

/-- Forløpene, hvor mange som har et merke, og hvor mange sett av de samme brevene og dokumentene som gir ulikt utfall
etter når dokumentene registreres. Det siste skal være 0 (E12). -/
def telling (s : Sett) (n : Nat) : String := Id.run do
  let hs := (alle s n).filter lovlig
  let mut merket := 0
  let mut sett' : List ((List Valg × List Nat) × List (Utfall Nat × Option Nat)) := []
  let mut ulike := 0
  for vs in hs do
    let h := forloep s.start vs
    if !(merker h).isEmpty then merket := merket + 1
    let k := kjoer fasit h
    let u := s.poster.map fun p => (utfall fasit k.kjerne p, fristen k p)
    let nk := nokkel vs
    match sett'.find? (·.1 == nk) with
    | some x => if x.2 != u then ulike := ulike + 1
    | none => sett' := (nk, u) :: sett'
  return s!"| `{s.navn}` | {hs.length} | {merket} | {sett'.length} | {ulike} |"

end Streng.Kjoer

open Streng.Kjoer in
def main (args : List String) : IO UInt32 := do
  match args with
  | ["oversikt"] =>
    IO.println "| Sett, tre hendelser etter kravet | Forløp | Med merke | Ulike sett av brev og dokumenter | Sett med ulikt utfall etter registreringen |"
    IO.println "| --- | --- | --- | --- | --- |"
    for s in sett do IO.println (telling s 3)
    return 0
  | [navn, n] =>
    match sett.find? (·.navn == navn), n.toNat? with
    | some s, some n => for vs in (alle s n).filter lovlig do IO.println (linje s vs)
                        return 0
    | _, _ => IO.eprintln "Ukjent sett eller antall."; return 1
  | _ => IO.eprintln "Bruk: Kjoer.lean oversikt | <sett> <antall>"; return 1
