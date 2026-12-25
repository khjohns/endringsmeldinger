import Korte

/-! # Forløpene som JSON, til sammenligningen med kjernen. Formatet står i README.md. -/

namespace HeleBrev.Korte
open Eksempler

def jListe (l : List String) : String := "[" ++ ",".intercalate l ++ "]"
def jObj (l : List (String × String)) : String := "{" ++ ",".intercalate (l.map fun (n, v) => s!"\"{n}\":{v}") ++ "}"
def jTekst (s : String) : String := s!"\"{s}\""
def jValg {α : Type} (f : α → String) : Option α → String | none => "null" | some a => f a
/-- Navnet på et tilfelle uten navnerommet. -/
def kort {α : Type} [Repr α] (a : α) : String := jTekst (((toString (repr a)).splitOn ".").getLast!)

def jSted : Sted → String
  | .brev n => jObj [("brev", toString n)]
  | .dokument n => jObj [("dokument", toString n)]
  | .annenSak n => jObj [("annenSak", toString n)]
def jVarsel (v : Varsel) : String := jObj [("punkt", kort v.punkt), ("sted", jSted v.sted), ("dato", toString v.dato), ("gjelder", toString v.gjelder)]
def jDeler (d : List (Varsel × Nat)) : String := jListe (d.map fun (v, n) => jObj [("varsel", jVarsel v), ("tall", toString n)])
def jOppgjoer : Oppgjoer → String
  | .sum n => toString n
  | .form f => kort f
  | .begrenset f qs => jObj [("begrenset", kort f), ("etter", jListe (qs.map kort))]
  | .deler d => jObj [("deler", jDeler d)]
def jInnsigelse : Innsigelse → String
  | .forSent p bare => jObj ([("forSent", kort p)] ++ if bare.isEmpty then [] else [("bareMot", jListe (bare.map jVarsel))])
  | .ikkeHindret => jTekst "ikkeHindret"
  | .annenForm => jTekst "annenForm"
def jTrinn {α : Type} (f : α → String) : Tilfeller α → List String
  | .alltid _ => []
  | .hvis i a nei => jObj [("innsigelse", jInnsigelse i), ("svar", f a)] :: jTrinn f nei
def jTilfeller {α : Type} (f : α → String) (t : Tilfeller α) : String := jObj [("hvis", jListe (jTrinn f t)), ("ellers", f t.ellers)]
def jHandling : Handling → String
  | .krever k tr => jObj [("krever", jListe (k.map fun p =>
      jObj [("navn", toString p.navn), ("oppgjoer", jOppgjoer p.oppgjoer), ("saerskilt", toString p.saerskilt), ("varsler", jListe (p.varsler.map jVarsel))])),
      ("trekkerKravposter", jListe (tr.map toString))]
  | .trekker => jTekst "trekker"
  | .godtar => jTekst "godtar"
  | .viserTil vs => jObj [("viserTil", jListe (vs.map fun (n, v) => jObj [("navn", toString n), ("foer", jVarsel v.1), ("naa", jVarsel v.2)]))]
def jForhold : OmForholdet → String
  | .paaberoper p => jObj [("paaberoper", jObj [("grunn", kort p.grunn), ("dato", toString p.dato), ("varsler", jListe (p.varsler.map jVarsel))])]
  | .trekker => jTekst "trekker"
  | .godtarAvslaget => jTekst "godtarAvslaget"
  | .viserTil vs => jObj [("viserTil", jListe (vs.map fun (v, w) => jObj [("foer", jVarsel v), ("naa", jVarsel w)]))]
  | .korrigererDatoen d => jObj [("korrigererDatoen", toString d)]
def jLedd (l : Ledd) : String := jObj [("hvis", jListe (jTrinn jOppgjoer l.svar)), ("ellers", jOppgjoer l.svar.ellers),
  ("berOmTilbud", toString l.berOmTilbud), ("merknad344", jValg (fun vs => jListe (vs.map jVarsel)) l.merknad)]
def jSvar (s : Svar) : String := jListe (s.map jLedd)
def jBrev (b : Brev) : List (String × String) :=
  [("nr", toString b.nr), ("dato", toString b.dato),
    ("foerstGitt", jListe (b.foerstGitt.map fun (s, d) => jObj [("sted", jSted s), ("dato", toString d)]))] ++ match b.innhold with
  | .te o om vs g => [("fra", jTekst "TE"), ("forholdet", jValg jForhold o), ("vederlaget", jValg jHandling om.vederlag),
      ("fristen", jValg jHandling om.frist), ("varsler", jListe (vs.map fun (p, g) => jObj [("punkt", kort p), ("gjelder", toString g)])), ("begrunner", jListe (g.map jVarsel))]
  | .bh t om vs g => [("fra", jTekst "BH"), ("forholdet", jValg (jTilfeller kort) t), ("vederlaget", jValg jSvar om.vederlag),
      ("fristen", jValg jSvar om.frist), ("omVarsler", jListe (vs.map fun (v, i) => jObj [("varsel", jVarsel v), ("innsigelse", toString i)])), ("spoer", jValg jVarsel g)]
def jDager (l : List (Navn × Nat)) : String := jListe (l.map fun (n, d) => jObj [("navn", toString n), ("dager", toString d)])
def jHendelse : H → String
  | .brev b => jObj [("brev", jObj (jBrev b))]
  | .dokument b => jObj [("dokument", jObj (jBrev b))]
  | .ordre o => jObj [("ordre", jObj [("paaPapir", toString o.paaPapir), ("fristen", jDager o.dager)])]
def jForespoersel (f : Forespoersel) : String := jObj [("nr", toString f.nr), ("spurt", toString f.spurt), ("varsel", jVarsel f.varsel),
  ("svar", jValg (fun s => jObj [("sted", jSted s.sted), ("dato", toString s.dato), ("dager", jDager s.dager)]) f.svar),
  ("byttet", jListe (f.byttet.map fun (n, v) => jObj [("navn", toString n), ("varsel", jVarsel v)]))]
/-- Det løsningen viser for hver frist som bygger på et varsel BH har spurt om (67 B). -/
def jOpplysningen (K : Kjerne) : String := jListe (((K.spor.frist.krav.getD []).filter fun p => !(K.opplysningen p).isEmpty).map fun p =>
  jObj [("navn", toString p.navn), ("forespoersler", jListe ((K.opplysningen p).map fun f => jObj [("spurt", toString f.spurt), ("varsel", jVarsel f.varsel),
    ("svart", jValg (fun s => jObj [("dato", toString s.dato), ("dager", jDager s.dager)]) f.svar)]))])
def jPoster (l : List (Navn × Oppgjoer)) : String := jListe (l.map fun (n, o) => jObj [("navn", toString n), ("oppgjoer", jOppgjoer o)])
def jUtfall (u : SporUtfall) : String :=
  jObj [("krav", jValg jPoster u.krav), ("svar", jValg jSvar u.svar), ("godtatt", toString u.godtatt), ("sammenfall", jValg jPoster u.sammenfall),
    ("avklart", jValg jPoster u.avklart)]
def jSak (s : Sak) : String :=
  let K := s.kjerne
  jObj [("forholdetStaar", toString K.forhold.staar), ("forholdetAvklart", toString (K.forhold.avklart fasit)),
    ("vederlaget", jUtfall (K.utfall fasit .vederlag)), ("fristen", jUtfall (K.utfall fasit .frist)), ("summen", toString (summen fasit K)),
    ("forlengelsen", jDager (fristen fasit K)), ("forespurt", jOpplysningen K), ("avsluttet", toString (avsluttet fasit K)), ("stengt", toString (erStengt fasit K))]
/-- Det som følger varslene fra en avsluttet sak. -/
def jArv (a : Arv) : String := jObj [("forespoersler", jListe (a.forespoersler.map jForespoersel)),
  ("bygdPaa", jListe (a.bygdPaa.map fun (v, d) => jObj [("varsel", jVarsel v), ("dato", toString d)])),
  ("brevene", jListe (a.brevene.map fun (n, d) => jObj [("nr", toString n), ("dato", toString d)]))]
/-- Én linje for hver hendelse. `etter` er linja for hendelsen før, i det samme settet. -/
def jLinje (sett : String) (nr : Nat) (etter : Option Nat) (h : H) (tatt : Bool) (s : Sak) (arv : Arv := {}) : String :=
  jObj ((if arv = {} then [] else [("arv", jArv arv)]) ++ [("sett", jTekst sett), ("nr", toString nr), ("etter", jValg toString etter), ("hendelse", jHendelse h), ("avvist", toString !tatt)] ++
    if tatt then [("utfall", jSak s)] else [])

end HeleBrev.Korte
