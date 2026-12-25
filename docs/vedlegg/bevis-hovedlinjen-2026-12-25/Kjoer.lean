import Eksempler

/-! # Alle korte forløp

`lean --run Kjoer.lean <sett>` skriver ett forløp per linje, med utfallet, som JSON. Settene er `en-post`,
`frist`, `to-poster`, `forholdet`, `endringsordren`, `henvisningen` og `samme-dag`. `oversikt` teller. Formatet står i README.md. -/

namespace Hovedlinjen.Kjoering
open Eksempler

/-! ## JSON -/

def tekst (s : String) : String := "\"" ++ s ++ "\""
def liste (l : List String) : String := "[" ++ ",".intercalate l ++ "]"
def objekt (l : List (String × String)) : String :=
  "{" ++ ",".intercalate (l.map fun (k, v) => tekst k ++ ":" ++ v) ++ "}"
def ellerNull : Option String → String | some s => s | none => "null"

def punkt : Punkt → String
  | .p32_2 => "32.2" | .p33_4 => "33.4" | .p33_6_1 => "33.6.1" | .p33_6_2 => "33.6.2"
  | .p34_1_2 => "34.1.2" | .p34_1_3 => "34.1.3" | .p34_3_3 => "34.3.3" | .p34_4 => "34.4"
def varsel (v : Varsel) : String := tekst s!"{v.nr}:{punkt v.punkt}"
def varselliste (l : List Varsel) : String := liste (l.map varsel)
def post (p : Post) : String :=
  tekst ((match p.slag with | .vederlag => "vederlag:" | .frist => "frist:") ++ toString p.nr)
def oppgjoer : Oppgjoer Nat → String
  | .sum v => toString v
  | .form n => objekt [("form", toString n)]
def part : Part → String | .te => tekst "TE" | .bh => tekst "BH"
def tid (t : Tid) : List (String × String) :=
  [("dag", toString t.dag), ("klokke", ellerNull (t.klokke.map toString))]
def beloepene (sv : Svar Nat) : String :=
  liste (sv.beloep.map fun (g, o) => objekt [("forSent", varselliste g), ("oppgjoer", oppgjoer o)])

def utsagn : Utsagn Nat → String
  | .krever p k => objekt [("krever", post p), ("oppgjoer", oppgjoer k.oppgjoer), ("varsler", varselliste k.varsler)]
  | .trekker p => objekt [("trekker", post p)]
  | .godtar p t => objekt [("godtar", post p), ("tilfeller", liste (t.map varselliste))]
  | .godtarInnsigelsen v => objekt [("godtarInnsigelsen", varsel v)]
  | .paaberoper vs => objekt [("paaberoper", varselliste vs)]
  | .viserTil p nr vs => objekt [("viserTil", varselliste vs), ("for", post p), ("krav", toString nr)]
  | .svarerPaaHenvisningen p => objekt [("svarerPaaHenvisningen", post p)]
  | .trekkerPaaberopelsen => objekt [("trekkerPaaberopelsen", "true")]
  | .godtarAvslaget => objekt [("godtarAvslaget", "true")]
  | .svarer p sv => objekt [("svarer", post p), ("paa", toString sv.paa), ("beloep", beloepene sv)]
  | .innsigelse v g => objekt [("innsigelse", varsel v), ("gjelder", match g with
      | .alle => tekst "alle"
      | .bare ps => objekt [("bare", liste (ps.map post))]
      | .alleUnntatt ps => objekt [("alleUnntatt", liste (ps.map post))])]
  | .iTide v => objekt [("iTide", varsel v)]
  | .frafallerInnsigelsen v => objekt [("frafallerInnsigelsen", varsel v)]
  | .godkjennerForholdet => objekt [("forholdet", tekst "godkjent")]
  | .avslaarForholdet => objekt [("forholdet", tekst "avslått")]
  | .frafallerPaalegget => objekt [("forholdet", tekst "pålegget frafalt")]

def del : Del Nat → String
  | .sier u => utsagn u
  | .varsler v => objekt [("varsler", varsel v)]
  | .avklarer n => objekt [("avklarer", toString n)]
  | .endringsordre n => objekt [("endringsordre", toString n)]

def brev (b : Brev Nat) : String :=
  objekt ([("nr", toString b.nr), ("fra", part b.avsender),
    ("kanal", tekst (if b.sendt then "sendt" else "registrert"))] ++ tid b.tid ++
    [("deler", liste (b.deler.map del))])

def stillingen : Stilling Nat → List (String × String)
  | .ikkeKrevd => [("stilling", tekst "ikke krevd")]
  | .trukket => [("stilling", tekst "trukket")]
  | .ubesvart n k => [("stilling", tekst "ubesvart"), ("krav", toString n), ("krevd", oppgjoer k.oppgjoer)]
  | .svarUtenKrav sv => [("stilling", tekst "svar uten krav"), ("beloep", beloepene sv)]
  | .besvart n k sv => [("stilling", tekst "besvart"), ("krav", toString n), ("krevd", oppgjoer k.oppgjoer),
      ("beloep", beloepene sv)]
  | .godtatt n k sv t => [("stilling", tekst "godtatt"), ("krav", toString n), ("krevd", oppgjoer k.oppgjoer),
      ("beloep", beloepene sv), ("tilfeller", liste (t.map varselliste))]

def forhold : Forhold → String
  | .ikkePaaberopt => tekst "ikke påberopt" | .ubesvart => tekst "ubesvart" | .godkjent => tekst "godkjent"
  | .avslaatt => tekst "avslått" | .enigeOmAvslaget => tekst "avslaget godtatt" | .trukket => tekst "trukket"

def resultat : Resultat Nat → String | .gir o => oppgjoer o | .tapt => tekst "tapt"

def utfallet (s : Sak Nat) (p : Post) : String :=
  let u := utfall fasit s p
  objekt (("post", post p) :: stillingen u.stilling ++ [("aapneInnsigelser", varselliste u.aapne),
    ("uavklarteInnsigelser", varselliste u.uavklarte), ("godtatteInnsigelser", varselliste u.godtatte),
    ("sammenfall", ellerNull (u.sammenfall.map resultat)),
    ("iSummen", ellerNull ((iSummen fasit s p).map toString))])

def linje (h : List (Brev Nat)) : String :=
  let s := kjoer fasit h
  objekt [("brev", liste (h.map brev)), ("forholdet", forhold (forholdet (s.linje .forholdet))),
    ("poster", liste (s.poster.map (utfallet s))),
    ("sumVederlag", toString (summen fasit s .vederlag)), ("dagerIkkeIOrdre", toString (summen fasit s .frist)),
    ("fristen", toString (fristen s)),
    ("merker", liste (s.merker.map fun m => objekt [("brev", toString m.brev), ("utsagn", utsagn m.utsagn),
      ("poster", liste (m.poster.map post))])),
    ("medDatoen", liste (s.medDatoen.map fun m => objekt [("brev", toString m.brev), ("utsagn", utsagn m.utsagn)])),
    ("etterEndringsordren", liste (s.etterEndringsordren.map fun b => toString b.nr))]

/-! ## Forløpene -/

/-- Et brev uten nummer, dato og kanal. Svaret viser til kravet med nummeret `n`. -/
structure Innhold where
  avsender : Part
  deler : List (Del Nat)

def te (l : List (Del Nat)) : Innhold := ⟨.te, l⟩
def bh (l : List (Del Nat)) : Innhold := ⟨.bh, l⟩

/-- Alle lister med `n` elementer fra `l`. -/
def alleAv {α : Type} (l : List α) : Nat → List (List α)
  | 0 => [[]]
  | n + 1 => l.flatMap fun x => (alleAv l n).map (x :: ·)

/-- Alle rekkefølger. -/
def rekkefoelger {α : Type} : List α → List (List α)
  | [] => [[]]
  | x :: l => (rekkefoelger l).flatMap fun m =>
      (List.range (m.length + 1)).map fun i => m.take i ++ x :: m.drop i

/-- Brev 1 er kravet, dag 1. De andre er fra dag 2, 3 og 4, og registreres i alle rekkefølger. `sendt` er
om brev 1 er sendt fra løsningen. -/
def forloep (krav : List (Del Nat)) (innhold : List Innhold) (n : Nat) : List (List (Brev Nat)) :=
  [Kanal.registrert, .sendt].flatMap fun k =>
    (alleAv innhold n).flatMap fun l =>
      let b := l.enum.map fun (i, x) => (⟨i + 2, x.avsender, .registrert, ⟨i + 2, none⟩, x.deler⟩ : Brev Nat)
      (rekkefoelger b).map fun r => ⟨1, .te, k, ⟨1, none⟩, krav⟩ :: r

def innholdEnPost (p : Post) (v : Varsel) : List Innhold := [
  te [krev p 600 [v]], te [.sier (.trekker p)], te [godta p], te [.sier (.godtar p [[v]]), .sier (.godtarInnsigelsen v)],
  te [.sier (.godtarInnsigelsen v)],
  bh [svar p 1 400], bh [svar p 1 500], bh [svarTo p 1 [v] 100 500, forSent v], bh [forSent v],
  bh [.sier (.iTide v)], bh [.sier (.frafallerInnsigelsen v)], bh [ja], bh [nei]]

def innholdToPoster : List Innhold := [
  te [krev P1 600 [stein], krev P2 300 [stein, vinter]], te [.sier (.trekker P2)], te [godta P1, godta P2],
  bh [ja, svar P1 1 500, svar P2 1 200], bh [ja, svar P2 1 300],
  bh [forSent stein], bh [.sier (.innsigelse stein (.bare [P1]))], bh [forSent stein, forSent vinter],
  bh [.sier (.innsigelse stein (.alleUnntatt [P2]))], bh [.sier (.frafallerInnsigelsen stein)]]

def innholdForholdet : List Innhold := [
  bh [ja], bh [nei], bh [.sier .frafallerPaalegget], bh [forSent endring],
  te [.sier .godtarAvslaget, .sier (.trekker P1)], te [.sier .trekkerPaaberopelsen],
  te [.sier (.paaberoper [endring])], te [.sier (.godtarInnsigelsen endring)],
  bh [svar P1 1 500, svar F1 1 14], te [krev P1 600, krev F1 21]]

/-- Henvisningen til et eldre varsel (S15), sammen med svarene og en ny versjon av kravet. -/
def innholdHenvisningen : List Innhold := [
  te [.varsler eldreVarsel, .sier (.viserTil P1 1 [eldreVarsel])], te [krev P1 600 [v1]], te [godta P1],
  bh [ja, svar P1 1 500], bh [forSent v1],
  bh [.sier (.iTide eldreVarsel), .sier (.svarerPaaHenvisningen P1), svar P1 1 500],
  bh [forSent eldreVarsel, .sier (.svarerPaaHenvisningen P1), svar P1 1 500]]

/-- Etter kravet og svaret dag 5 klokka 14 fra løsningen registreres to dokumenter fra den dagen, med ukjent
klokkeslett, klokka 13 eller klokka 15. -/
def sammeDagForloep : List (List (Brev Nat)) :=
  let start : List (Brev Nat) := [fraTe 1 (d 1) [paaberop, krev P1 500 [v1]], fraBh 2 (kl 5 14) [ja, svar P1 1 400]]
  let tider := [d 5, kl 5 13, kl 5 15]
  (alleAv (innholdEnPost P1 v1) 2).flatMap fun l => (alleAv tider 2).map fun t =>
    start ++ (l.zip t).enum.map fun (i, (x, t)) => ⟨i + 3, x.avsender, .registrert, t, x.deler⟩

/-- Med endringsordren som brev 5, og et dokument etterpå. -/
def medOrdre (h : List (Brev Nat)) : List (Brev Nat) :=
  h ++ [fraBh 5 (d 5) [.endringsordre 14], ePostTe 6 (d 3) [krev P1 900, .sier .trekkerPaaberopelsen]]

def settene : List (String × (Nat → List (List (Brev Nat)))) := [
  ("en-post", fun n => forloep [paaberop, krev P1 500 [v1]] (innholdEnPost P1 v1) n),
  ("frist", fun n => forloep [paaberop, krev F1 500 [v1]] (innholdEnPost F1 v1) n),
  ("to-poster", fun n => forloep [paaberop, krev P1 500 [stein], krev P2 300 [vinter]] innholdToPoster n),
  ("forholdet", fun n => forloep [.sier (.paaberoper [endring]), krev P1 500, krev F1 14] innholdForholdet n),
  ("endringsordren", fun n => (forloep [.sier (.paaberoper [endring]), krev P1 500, krev F1 14]
    innholdForholdet n).map medOrdre),
  ("henvisningen", fun n => forloep [paaberop, krev P1 500 [v1]] innholdHenvisningen n),
  ("samme-dag", fun n => if n = 2 then sammeDagForloep else [])]

end Hovedlinjen.Kjoering

open Hovedlinjen Hovedlinjen.Kjoering in
/-- `Kjoer.lean <sett> <antall brev etter kravet>`, eller `oversikt`. -/
def main (arg : List String) : IO UInt32 := do
  match arg with
  | ["oversikt"] =>
    IO.println "| Sett | Brev etter kravet | Forløp | Med merket | Sammenfall om minst én post | Med i summen |"
    IO.println "| --- | --- | --- | --- | --- | --- |"
    for (navn, f) in settene do
      for n in [1, 2] do
        let l := (f n).map (kjoer fasit)
        if !l.isEmpty then
          let tell (g : Sak Nat → Bool) := (l.filter g).length
          let merket := tell fun s => !s.merker.isEmpty
          let sammen := tell fun s => s.poster.any fun p => (utfall fasit s p).sammenfall.isSome
          let summen := tell fun s => s.poster.any fun p => (iSummen fasit s p).isSome
          IO.println s!"| {navn} | {n} | {l.length} | {merket} | {sammen} | {summen} |"
    return 0
  | [navn, antall] =>
    match settene.lookup navn, antall.toNat? with
    | some f, some n =>
      let ut ← IO.getStdout
      for h in f n do ut.putStrLn (linje h)
      return 0
    | _, _ => IO.eprintln s!"Settene er {settene.map (·.1)}"; return 1
  | _ => IO.eprintln "Bruk: Kjoer.lean <sett> <antall brev etter kravet>, eller oversikt"; return 1
