import Eksempler

/-! # Alle korte forløp

Hvert sett har en start og en meny. Forløpene er alle rekkefølger av hendelser fra menyen. Et brev som avvises, telles, men forløpet
går ikke videre fra det. Kontrollene er skrevet uten å bruke setningene i bevisene, og de leser utfallet av brevene på nytt. -/

namespace HeleBrev.Korte
open Eksempler

structure Sett where
  navn : String
  start : List H
  /-- menyen for hendelse nummer `n` på dag `t` -/
  meny : Nat → Nat → List H

/-- Én kravpost, der varselet etter 34.1.2 kan være for sent, og forholdet. -/
def enPost : Sett where
  navn := "en-post"
  start := [te 1 1 paab (krev [(1, 500)])]
  meny n t := [
    bh n t godkj, bh n t avslag, bh n t none (tall [500]), bh n t none (tall [400]), bh n t none (forSentEller 400), bh n t godkj (tall [450]), bh n t none (tall [600]),
    te n t none godta, te n t none (krev [(1, 500)]), te n t none (krev [(1, 400)]), te n t none (some .trekker),
    te n t none (some (.viserTil [(1, ⟨.p34_1_2, .dokument 5, 2, 0⟩)])), te n t paab, te n t (some .trekker), te n t (some .godtarAvslaget),
    te n t none none none [.p34_1_2], somDokument (bh n t none (tall [500])), eo true [(1, 400)] [(1, 8)]]

/-- To kravposter, der den ene ikke har et beløp, og et pålegg som kan frafalles. -/
def toPoster : Sett where
  navn := "to-poster"
  start := [te 1 1 paal (some (.krever [⟨1, .sum 300, []⟩, ⟨2, .form .regning, []⟩] []))]
  meny n t :=
    let regning : Tilfeller Oppgjoer := .alltid (.form .regning)
    [bh n t godkj, bh n t frafall, bh n t (some (.hvis (.forSent .p32_2) (.alltid .avslaatt) (.alltid .godkjent))),
    bh n t none (some [.alltid (.sum 300), regning]), bh n t none (some [.alltid (.sum 200), regning]),
    bh n t none (some [.alltid (.sum 300), .alltid (.form .enhetspriser)]),
    bh n t none (some [.hvis (.forSent .p34_1_3) (.alltid (.sum 100)) (.alltid (.sum 300)), regning]), bh n t none (tall [300]),
    te n t none godta, te n t none (some (.krever [⟨2, .form .regning, []⟩] [1])), te n t none (some (.krever [⟨2, .form .regning, []⟩] [])),
    te n t none (some (.krever [⟨1, .sum 300, []⟩, ⟨2, .sum 80, []⟩] [])), te n t paal, te n t (some .trekker), te n t (some .godtarAvslaget)]

/-- To frister: 33.4, 33.6.1, 33.6.2 og hindringen. -/
def frister : Sett where
  navn := "frister"
  start := [te 1 1 paab, bh 2 2 godkj]
  meny n t := [
    bh n t none none none [] true, te n t none none none [] true, te n t none none (krev [(1, 14), (2, 5)]), te n t none none (krev [(1, 20)] [] [2]),
    te n t none none (krev [(1, 20)]), bh n t none none (tall [14, 5]), bh n t none none (tall [10, 5]), bh n t none none (tall [20]),
    bh n t none none (some [.hvis (.forSent .p33_4) (.alltid (.sum 0)) (.hvis (.forSent .p33_6_1) (.alltid (.sum 6)) (.alltid (.sum 14))),
      .hvis (.forSent .p33_4) (.alltid (.sum 0)) (.alltid (.sum 5))]),
    bh n t none none (some [.hvis .ikkeHindret (.alltid (.sum 0)) (.alltid (.sum 14)), .hvis .ikkeHindret (.alltid (.sum 0)) (.alltid (.sum 5))]),
    bh n t none none (some [.hvis (.forSent .p33_6_2) (.alltid (.sum 0)) (.alltid (.sum 20))]),
    te n t none none godta, te n t none none (some .trekker), te n t none none none [.p33_4],
    te n t none none (krev [(1, 14)] [⟨.p33_4, .brev n, t, 0⟩, ⟨.p33_6_1, .brev n, t, 0⟩] [2]), eo true [] [(1, 6)], eo false [] [(1, 6)]]

/-- Vederlaget og fristen i de samme brevene. -/
def begge : Sett where
  navn := "begge"
  start := [te 1 1 paab (krev [(1, 500)]) (krev [(1, 14)])]
  meny n t := [
    bh n t godkj (tall [500]) (tall [14]), bh n t none (tall [400]) (tall [10]), bh n t avslag (tall [400]) (tall [14]),
    bh n t none (forSentEller 400), bh n t none none baredagene, bh n t godkj, te n t none godta godta, te n t none godta, te n t none none godta,
    te n t none (krev [(1, 400)]) godta, te n t none (some .trekker), te n t paab none (krev [(1, 10)]), te n t (some .godtarAvslaget)]

def settene : List Sett := [enPost, toPoster, frister, begge]

structure Forloep where
  hendelser : List H
  sak : Sak

def Forloep.neste (S : Sett) (i : Nat) (f : Forloep) (R : Regler := fasit) : List (H × Bool × Sak) :=
  (S.meny (3 + i) (30 + 2 * i)).map fun h =>
    let s := steg R f.sak h
    (h, (match h with | .dokument _ => true | _ => !decide (s.kjerne = f.sak.kjerne && s.brevene.length = f.sak.brevene.length)), s)

/-- Alle forløp med `k` gyldige hendelser etter starten. -/
def alle (S : Sett) (k : Nat) (R : Regler := fasit) : List Forloep := match k with
  | 0 => [⟨S.start, kjoer R S.start⟩]
  | k + 1 => (alle S k R).flatMap fun f => (f.neste S k R).filterMap fun (h, ok, s) => if ok then some ⟨f.hendelser ++ [h], s⟩ else none

/-! ## Kontrollene -/

/-- Kravet, svaret og godtakelsen, lest bakfra i brevene. -/
def lesBakfra (s : Slag) : List Brev → Option Svar → Bool → Option (List (Navn × Oppgjoer)) × Option Svar × Bool
  | [], _, _ => (none, none, false)
  | b :: bs, sv, g => match b.innhold with
    | .te o om _ _ =>
      match om.hent s with
      | some (.krever k _) => (some (k.map fun p => (p.navn, p.oppgjoer)), sv, g)
      | some .trekker => (none, none, false)
      | some .godtar => lesBakfra s bs sv (g || sv.isNone)
      | _ => if o = some .trekker || o = some .godtarAvslaget then (none, none, false) else lesBakfra s bs sv g
    | .bh _ om _ _ => lesBakfra s bs (if sv.isNone then om.hent s else sv) g

/-- Feilene i forløpet. -/
def feil (f : Forloep) (R : Regler := fasit) : List String :=
  let K := f.sak.kjerne
  let sjekk (navn : String) (ok : Bool) := if ok then [] else [navn]
  [Slag.vederlag, .frist].flatMap (fun s =>
    let u := K.utfall R s
    let (k, sv, g) := lesBakfra s f.sak.brevene.reverse none false
    sjekk "H2: utfallet er det siste kravet, svaret og godtakelsen" (decide (u.krav = k ∧ u.svar = sv ∧ u.godtatt = g)) ++
    sjekk "H6: sammenfall uten svar, eller avklart uten sammenfall" ((u.sammenfall.isNone || sv.isSome) && (u.avklart.isNone || u.avklart == u.sammenfall)) ++
    sjekk "H8: sammenfall om mer enn kravet" ((u.sammenfall.getD []).all fun x => (k.getD []).any fun y => decide (x.1 = y.1) && ikkeMer x.2 y.2) ++
    sjekk "krav uten et forhold som står" (K.forhold.staar || k.isNone)) ++
  sjekk "H1: dokumentene endrer utfallet" (decide ((kjoer R (f.hendelser.filter fun | .dokument _ => false | _ => true)).kjerne = K)) ++
  sjekk "H7: blindvei" (K.ordre.isSome ||
    let s1 := steg R f.sak (te 98 90 (some (.paaberoper ⟨K.grunn.getD .sviktEllerAnnet, 1, []⟩)) (some (.krever [⟨7, .sum 70, [⟨.p34_1_2, .brev 98, 90, 0⟩]⟩]
      (((K.spor.vederlag.krav.getD []).map (·.navn)).filter (· ≠ 7)))))
    summen R (steg R s1 (bh 99 91 godkj (tall [70]))).kjerne == 70)

/-! ## Forløpene som JSON, til sammenligningen med kjernen og programmet fra Codex -/

def jListe (l : List String) : String := "[" ++ ",".intercalate l ++ "]"
def jObj (l : List (String × String)) : String := "{" ++ ",".intercalate (l.map fun (n, v) => s!"\"{n}\":{v}") ++ "}"
def jTekst (s : String) : String := s!"\"{s}\""
def jValg {α : Type} (f : α → String) : Option α → String | none => "null" | some a => f a
/-- Navnet på et tilfelle uten navnerommet. -/
def kort {α : Type} [Repr α] (a : α) : String := jTekst (((toString (repr a)).splitOn ".").getLast!)

def jOppgjoer : Oppgjoer → String
  | .sum n => toString n
  | .form f => kort f
  | .utenPaaloepte f => jObj [("utenPaaloepte", kort f)]
def jInnsigelse : Innsigelse → String
  | .forSent p 0 => kort p
  | .forSent p g => jObj [("punkt", kort p), ("gjelder", toString g)]
  | .ikkeHindret => jTekst "ikkeHindret"
def jTilfeller {α : Type} (f : α → String) : Tilfeller α → String
  | .alltid a => f a
  | .hvis i ja nei => jObj [("hvis", jInnsigelse i), ("ja", jTilfeller f ja), ("nei", jTilfeller f nei)]
def jSted : Sted → String
  | .brev n => jObj [("brev", toString n)]
  | .dokument n => jObj [("dokument", toString n)]
  | .annenSak n => jObj [("annenSak", toString n)]
def jVarsel (v : Varsel) : String := jObj [("punkt", kort v.punkt), ("sted", jSted v.sted), ("dato", toString v.dato), ("gjelder", toString v.gjelder)]
def jHandling : Handling → String
  | .krever k tr => jObj [("krever", jListe (k.map fun p =>
      jObj [("navn", toString p.navn), ("oppgjoer", jOppgjoer p.oppgjoer), ("varsler", jListe (p.varsler.map jVarsel))])),
      ("trekkerKravposter", jListe (tr.map toString))]
  | .trekker => jTekst "trekker"
  | .godtar => jTekst "godtar"
  | .viserTil vs => jObj [("viserTil", jListe (vs.map fun (n, v) => jObj [("navn", toString n), ("varsel", jVarsel v)]))]
def jForhold : OmForholdet → String
  | .paaberoper p => jObj [("paaberoper", jObj [("grunn", kort p.grunn), ("dato", toString p.dato), ("varsler", jListe (p.varsler.map jVarsel))])]
  | .trekker => jTekst "trekker"
  | .godtarAvslaget => jTekst "godtarAvslaget"
def jSvar (s : Svar) : String := jListe (s.map (jTilfeller jOppgjoer))
def jBrev (b : Brev) : List (String × String) :=
  [("nr", toString b.nr), ("dato", toString b.dato)] ++ match b.innhold with
  | .te o om vs g => [("fra", jTekst "TE"), ("forholdet", jValg jForhold o), ("vederlaget", jValg jHandling om.vederlag),
      ("fristen", jValg jHandling om.frist), ("varsler", jListe (vs.map fun (p, g) => jObj [("punkt", kort p), ("gjelder", toString g)])), ("begrunner", toString g)]
  | .bh t om vs g => [("fra", jTekst "BH"), ("forholdet", jValg (jTilfeller kort) t), ("vederlaget", jValg jSvar om.vederlag),
      ("fristen", jValg jSvar om.frist), ("omVarsler", jListe (vs.map jVarsel)), ("spoer", toString g)]
def jDager (l : List (Navn × Nat)) : String := jListe (l.map fun (n, d) => jObj [("navn", toString n), ("dager", toString d)])
def jOrdre (l : List (Navn × IOrdren)) : String := jListe (l.map fun (n, i) => jObj [("navn", toString n), match i with
  | .gir o => ("gir", jOppgjoer o)
  | .inngaarI m => ("inngaarI", toString m)
  | .avslaatt => ("avslaatt", "true")])
def jHendelse : H → String
  | .brev b => jObj [("brev", jObj (jBrev b))]
  | .dokument b => jObj [("dokument", jObj (jBrev b))]
  | .ordre o => jObj [("ordre", jObj [("paaPapir", toString o.paaPapir), ("vederlaget", jOrdre o.poster.vederlag), ("fristen", jOrdre o.poster.frist)])]
def jPoster (l : List (Navn × Oppgjoer)) : String := jListe (l.map fun (n, o) => jObj [("navn", toString n), ("oppgjoer", jOppgjoer o)])
def jUtfall (u : SporUtfall) : String :=
  jObj [("krav", jValg jPoster u.krav), ("svar", jValg jSvar u.svar), ("godtatt", toString u.godtatt), ("sammenfall", jValg jPoster u.sammenfall),
    ("avklart", jValg jPoster u.avklart)]
def jSak (s : Sak) : String :=
  let K := s.kjerne
  jObj [("forholdetStaar", toString K.forhold.staar), ("forholdetAvklart", toString (K.forhold.avklart fasit)),
    ("vederlaget", jUtfall (K.utfall fasit .vederlag)), ("fristen", jUtfall (K.utfall fasit .frist)), ("summen", toString (summen fasit K)),
    ("forlengelsen", jDager (fristen fasit K)), ("avsluttet", toString (avsluttet K))]
/-- Forløpet, utfallet, og hvilke av de neste hendelsene som avvises. -/
def json (f : Forloep) : String := jObj [("forloep", jListe (f.hendelser.map jHendelse)), ("utfall", jSak f.sak)]
def jAvvist (S : Sett) (k : Nat) (f : Forloep) : List String :=
  (f.neste S k).filterMap fun (h, ok, _) =>
    if ok then none else some (jObj [("forloep", jListe (f.hendelser.map jHendelse)), ("avvist", jHendelse h)])

end HeleBrev.Korte
