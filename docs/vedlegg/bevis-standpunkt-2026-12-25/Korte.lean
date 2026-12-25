import Eksempler

/-! # Alle korte forløp

Hvert sett har et første krav og en meny. Forløpene er alle rekkefølger av hendelser fra menyen. Menyen leser saken, så et svar
viser til en versjon som finnes. -/

namespace Standpunkt.Korte
open Eksempler

structure Sett where
  navn : String
  start : List H
  poster : List Post
  /-- menyen for hendelse nummer `n` på dag `t` -/
  meny : Sak Nat → Nat → Nat → List H

def nyeste (s : Sak Nat) (p : Post) : Nr := ((s.kjerne.post p).versjoner.head?.map (·.nr)).getD 1
def sisteNr (s : Sak Nat) (p : Post) : Nr := ((s.kjerne.post p).siste.map (·.nr)).getD 0
/-- det siste dokumentet fra `a` -/
def sisteDok (s : Sak Nat) (a : Part) : Nr := ((s.dok.filter fun d => decide (d.avsender = a)).getLast?.map (·.nr)).getD 0

/-- To kravposter med det samme varselet. -/
def toPoster : Sett where
  navn := "to-poster"
  start := [te 1 3 [paab, kr P 100 [vG], kr Q 50 [vG]], bh 2 4 [godkj]]
  poster := [P, Q]
  meny s n t := [
    bh n t [sv P (nyeste s P) 100], bh n t [.svarer P (nyeste s P) (to vG 30 80)], bh n t [sv Q (nyeste s Q) 50],
    bh n t [.forSent vG .alle], bh n t [.forSent vG (.bare [P])], bh n t [.forSent vG (.bare [Q]), sv Q (nyeste s Q) 50],
    bh n t [.iTide vG .alle], bh n t [.iTide vG (.bare [P]), sv P (nyeste s P) 90],
    te n t [godta P (sisteNr s P)], te n t [godta P (sisteNr s P) [[.forSent vG]], godtaInns vG], te n t [godta Q (sisteNr s Q)],
    te n t [godtaInns vG (.bare [P])], te n t [kr P 120 [vG]], te n t [.trekker Q], te n t [.viserTil P [vH]], te n t [kr P3 20 [vG]],
    bhD n (t - 2) [sv P (nyeste s P) 100, .forSent vG (.bare [P])], teD n (t - 2) [kr P 110 [vG], .trekker Q],
    te n t [godta P (sisteDok s .bh)], te n t [godtaInns vG .alle (some (sisteDok s .bh))], bh n t [sv P (sisteDok s .te) 110],
    bh n t [.godtarTrekket (sisteDok s .te) (some Q)]]

/-- Én kravpost der følgen er at kravet er tapt, og forholdet. -/
def enPost : Sett where
  navn := "en-post"
  start := [te 1 3 [paab, kr P 100 [vA]]]
  poster := [P]
  meny s n t := [
    bh n t [godkj], bh n t [avslag], bh n t [sv P (nyeste s P) 100], bh n t [sv P (nyeste s P) 80], bh n t [.forSent vA .alle],
    bh n t [.forSent vA .alle, .svarer P (nyeste s P) (to vA 0 80)], bh n t [.iTide vA .alle],
    te n t [godta P (sisteNr s P)], te n t [godtaInns vA], te n t [.godtarOmForholdet none], te n t [kr P 120 [vA]], te n t [.trekker P],
    te n t [.trekkerPaaberopelsen], te n t [paab], te n t [paab, kr P 90 [vB]], te n t [.viserTil P [vB]], bh n t [.iTide vB .alle],
    teD n (t - 2) [kr P 110 [vA]], teD n (t - 2) [.trekkerPaaberopelsen], bhD n (t - 2) [godkj, sv P (nyeste s P) 80],
    bhD n (t - 2) [.forSent vA .alle], te n t [godta P (sisteDok s .bh)], te n t [.godtarOmForholdet (some (sisteDok s .bh))],
    te n t [godtaInns vA .alle (some (sisteDok s .bh))], bh n t [sv P (sisteDok s .te) 110], bh n t [.godtarTrekket (sisteDok s .te) none],
    bh n t [.frafaller (sisteDok s .bh) (.varsel vA .alle)], .ordre false []]

/-- To frister: 33.4, 33.6.1, 33.6.2 og hindringen. -/
def frister : Sett where
  navn := "frister"
  start := [te 1 3 [paab], bh 2 4 [godkj]]
  poster := [F, F2]
  meny s n t := [
    bh n t [.sporOmDager], te n t [.begrunner], te n t [kr F 14 [v334], kr F2 5 [v334]], te n t [kr F 20 [v334]],
    bh n t [sv F (nyeste s F) 14], bh n t [.svarer F (nyeste s F) (hindring 0 14)], bh n t [sv F2 (nyeste s F2) 5],
    bh n t [.forSent v334 .alle], bh n t [.forSent v334 .alle, .svarer F (nyeste s F) (to v334 0 14), sv F2 (nyeste s F2) 5],
    bh n t [.forSent (v361 (nyeste s F)) (.bare [F]), .svarer F (nyeste s F) (to (v361 (nyeste s F)) 6 14)],
    bh n t [.iTide v334 .alle], te n t [godta F (sisteNr s F)], te n t [.godtar F (sisteNr s F) [[.ikkeHindret]] true],
    te n t [godtaInns v334], te n t [godtaInns (v361 (nyeste s F)), godta F (sisteNr s F) [[.forSent (v361 (nyeste s F))]]],
    bhD n (t - 2) [.svarer F (nyeste s F) (hindring 0 14)], te n t [godta F (sisteDok s .bh)], .ordre true [(F, 6)]]

def settene : List Sett := [toPoster, enPost, frister]

structure Forloep where
  hendelser : List H
  sak : Sak Nat

/-- Alle forløp med `k` hendelser etter starten. Brev som avvises, er med som forsøk, men forgrenes ikke videre. -/
def alle (R : Regler) (S : Sett) (k : Nat) : List Forloep :=
  (List.range k).foldl (init := [⟨S.start, kjoer R S.start⟩]) fun fs i => fs.flatMap fun f =>
    (S.meny f.sak (3 + i) (7 + 2 * i)).filterMap fun h =>
      let s := steg R f.sak h
      match h with
      | .brev b => if s.brevene.any (fun c => c.nr = b.nr) then some ⟨f.hendelser ++ [h], s⟩ else none
      | _ => some ⟨f.hendelser ++ [h], s⟩

/-- Hvor mange forsøk på det siste steget som avvises. -/
def avviste (R : Regler) (S : Sett) (k : Nat) : Nat × Nat :=
  let fs := (alle R S (k - 1)).flatMap fun f => (S.meny f.sak (2 + k) (5 + 2 * k)).map fun h => (f, h)
  (fs.length, (fs.filter fun (f, h) => match h with
    | .brev b => !(steg R f.sak h).brevene.any fun c => c.nr = b.nr
    | _ => false).length)

/-! ## Kontroller på hvert forløp, skrevet uten å bruke setningene i bevisene -/

def nevner (p : Post) : Utsagn Nat → Bool
  | .krever q _ | .trekker q | .godtar q _ _ _ | .svarer q _ _ | .viserTil q _ | .godtarTrekket _ (some q) => decide (q = p)
  | .forSent _ (.bare ps) | .iTide _ (.bare ps) | .godtarOmVarselet _ (.bare ps) _ => decide (p ∈ ps)
  | .frafaller _ _ => false
  | _ => true

/-- Feilene i forløpet: et brev endret en kravpost det ikke nevner, rekkefølgen i det siste brevet betød noe, et ubesvart krav er i
sammenfall om et beløp, eller et dokument endret utfallet. -/
def feil (S : Sett) (f : Forloep) : List String :=
  let foer := kjoer fasit f.hendelser.dropLast
  let u := fun (s : Sak Nat) p => utfall fasit s.kjerne p
  match f.hendelser.getLast? with
  | some (.brev b) =>
    (if S.poster.any (fun p => !b.utsagn.any (nevner p) && u foer p != u f.sak p) then ["isolasjon"] else []) ++
    (if S.poster.any (fun p => u (steg fasit foer (.brev { b with utsagn := b.utsagn.reverse })) p != u f.sak p) then ["rekkefølge"] else []) ++
    (if S.poster.any (fun p => (u f.sak p).stilling == .ubesvart && (u f.sak p).sammenfall.isSome && (u f.sak p).sammenfall != some .tapt)
      then ["ubesvart"] else [])
  | some (.dokument _) => if S.poster.any (fun p => u foer p != u f.sak p) then ["dokument"] else []
  | _ => []

/-! ## JSON -/

def oppgjoer : Oppgjoer Nat → String | .sum v => toString v | .form n => s!"\"form {n}\""
def resultat : Option (Resultat Nat) → String
  | none => "null" | some .tapt => "\"tapt\"" | some (.gir o) => oppgjoer o
def varsel (v : Varsel) : String := s!"\"{((reprStr v.punkt).splitOn ".").getLast!}:{v.nr}\""
def forut : Forutsetning → String
  | .forholdetGirRett => "\"forholdet gir rett\"" | .hindret => "\"fremdriften ble hindret\""
  | .iTide v => s!"\"i tide {v.nr}\"" | .avklares v => s!"\"avklares {v.nr}\""
def liste {α : Type} (l : List α) (g : α → String) : String := "[" ++ ", ".intercalate (l.map g) ++ "]"
def ettUtsagn (u : Utsagn Nat) : String :=
  let t := ((reprStr u).replace "\n" " ").replace "Standpunkt." ""
  "\"" ++ (" ".intercalate ((t.splitOn " ").filter (· ≠ ""))).replace "\"" "'" ++ "\""
def hendelse : H → String
  | .brev b => s!"\{\"slag\": \"brev\", \"nr\": {b.nr}, \"fra\": \"{if b.avsender = .te then "te" else "bh"}\", \"dag\": {b.tid}, \"utsagn\": {liste b.utsagn ettUtsagn}}"
  | .dokument b => s!"\{\"slag\": \"dokument\", \"nr\": {b.nr}, \"fra\": \"{if b.avsender = .te then "te" else "bh"}\", \"dag\": {b.tid}, \"utsagn\": {liste b.utsagn ettUtsagn}}"
  | .ordre q dg => s!"\{\"slag\": \"endringsordre\", \"papir\": {q}, \"dager\": {liste dg fun x => toString x.2}}"
def json (S : Sett) (f : Forloep) : String :=
  let post := fun p => let u := utfall fasit f.sak.kjerne p
    s!"\{\"post\": \"{if p.slag = .frist then "frist" else "vederlag"} {p.nr}\", \"stilling\": \"{((reprStr u.stilling).splitOn ".").getLast!}\", \"versjon\": {match u.krav with | some k => toString k.1 | none => "null"}, \"aapne\": {liste u.aapne varsel}, \"godtatte\": {liste u.godtatte varsel}, \"uavklarte\": {liste u.uavklarte varsel}, \"enighet\": {resultat u.enighet}, \"forutsetninger\": {liste u.forutsetninger forut}, \"sammenfall\": {resultat u.sammenfall}}"
  s!"\{\"sett\": \"{S.navn}\", \"hendelser\": {liste f.hendelser hendelse}, \"avvist\": {liste (avvist f.hendelser) toString}, \"forholdet\": \"{((reprStr f.sak.kjerne.forhold.stilling).splitOn ".").getLast!}\", \"poster\": {liste S.poster post}, \"merker\": {(merker f.hendelser).length}}"

end Standpunkt.Korte
