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
def jVarsel (v : Varsel) : String := jObj [("punkt", kort v.punkt), ("sted", jSted v.sted), ("gjelder", toString v.gjelder)]
def jVarsler (vs : List Varsel) : String := jListe (vs.map jVarsel)
def jOppgjoer : Oppgjoer → String
  | .sum n => toString n
  | .form f => kort f
  | .begrenset f qs => jObj [("begrenset", kort f), ("etter", jListe (qs.map kort))]
  | .tapt => jTekst "tapt"
  | .formenAvslaatt => jTekst "formenAvslaatt"
  | .staarIgjen ord a => jObj [("staarIgjen", toString ord), ("av", jOppgjoer a)]
  | .ikkeSagt => jTekst "ikkeSagt"
def jInnsigelse : Innsigelse → String
  | .forSent p mot => jObj ([("forSent", kort p)] ++ if p = .p34_1_3 ∨ p = .p34_3_3 then [("mot", jVarsler mot)] else [])
  | .svaretForSent fs => jObj [("forSent", jTekst "p33_6_2"), ("forespoersler", jListe (fs.map jSted))]
  | .ikkeHindret => jTekst "ikkeHindret"
  | .annenForm => jTekst "annenForm"
  | .ingenJustering => jTekst "ingenJustering"
def jTrinn {α : Type} (f : α → String) : Tilfeller α → List String
  | .alltid _ => []
  | .hvis i a nei => jObj [("innsigelse", jInnsigelse i), ("svar", f a)] :: jTrinn f nei
def jTilfeller {α : Type} (f : α → String) (t : Tilfeller α) : String := jObj [("hvis", jListe (jTrinn f t)), ("ellers", f t.ellers)]
def jHandling : Handling → String
  | .krever k tr v => jObj [("krever", jListe (k.map fun p =>
      jObj [("navn", toString p.navn), ("oppgjoer", jOppgjoer p.oppgjoer), ("saerskilt", toString p.saerskilt), ("varsler", jVarsler p.varsler)])),
      ("trekkerKravposter", jListe (tr.map toString)), ("viserTil", jVarsler v.viserTil), ("selvVarsel", toString v.selv)]
  | .trekker => jTekst "trekker"
  | .godtar => jTekst "godtar"
  | .viserTil vs ogsaa => jObj [("bytter", jListe (vs.map fun (n, v) => jObj [("navn", toString n), ("foer", jVarsel v.1), ("naa", jVarsel v.2)])), ("viserTil", jVarsler ogsaa)]
def jForhold : OmForholdet → String
  | .paaberoper p => jObj [("paaberoper", jObj [("grunn", kort p.grunn), ("dato", toString p.dato), ("varsler", jListe (p.varsler.map jVarsel))])]
  | .trekker => jTekst "trekker"
  | .godtarAvslaget => jTekst "godtarAvslaget"
  | .viserTil vs => jObj [("viserTil", jListe (vs.map fun (v, w) => jObj [("foer", jVarsel v), ("naa", jVarsel w)]))]
  | .korrigererDatoen d => jObj [("korrigererDatoen", toString d)]
def jLedd (l : Ledd) : List (String × String) := [("hvis", jListe (jTrinn jOppgjoer l.svar)), ("ellers", jOppgjoer l.svar.ellers),
  ("berOmTilbud", toString l.berOmTilbud), ("merknad344", jValg jVarsler l.merknad)]
def jSvar (s : Svar) : String := jListe (s.map fun l => jObj (jLedd l))
def jSagt : Sagt → String
  | .ingenting => "null"
  | .gjelderIkke => jTekst "gjelderIkke"
  | .godkjenner n => toString n
  | .medOrd nr => jObj [("medOrd", toString nr)]
def jRest : Rest → List (String × String)
  | .dager b e => [("hvis33_6_1", jValg toString b), ("godkjenner", toString e)]
  | .beloep b b' e => [("mot34_1_3", jValg (jVarsler ·.1) b), ("hvis34_1_3", jValg (toString ·.2) b), ("mot34_3_3", jValg (jVarsler ·.1) b'), ("hvis34_3_3", jValg (toString ·.2) b'),
      ("godkjenner", toString e)]
  | .form m m' g h => [("mot34_1_3", jValg jVarsler m), ("mot34_3_3", jValg jVarsler m'), ("godkjenner", jOppgjoer (formen g)), ("hvisKravetsForm", jValg kort h)]
/-- Det BH har fylt ut. `ledd` er leddene det gir, når kravet står. -/
def jUtfylling (s : Slag) (k : Option Krav) (u : Utfylling) : String := jObj [("forSent", toString u.forSent), ("svaretForSent", jListe (u.svaretForSent.map jSted)),
  ("ikkeHindret", toString u.ikkeHindret), ("poster", jListe (u.poster.map fun x => jObj ([("hvisForSent", jSagt x.forSent),
    ("hvisSvaretForSent", jSagt x.svaretForSent)] ++ jRest x.resten ++ [("berOmTilbud", toString x.berOmTilbud), ("merknad344", jValg jVarsler x.merknad)]))),
  ("ledd", jValg (fun k => jSvar (leddene fasit s u k)) k)]
/-- Brevene eller dokumentene med datoen. -/
def jNumre (l : List (Nat × Dato)) : String := jListe (l.map fun (n, d) => jObj [("nr", toString n), ("dato", toString d)])
/-- `K` er saken før brevet. -/
def jBrev (K : Kjerne) (b : Brev) : List (String × String) :=
  [("nr", toString b.nr), ("dato", toString b.dato), ("datoer", jNumre b.datoer)] ++ match b.innhold with
  | .te o om vs g => [("fra", jTekst "TE"), ("forholdet", jValg jForhold o), ("vederlaget", jValg jHandling om.vederlag),
      ("fristen", jValg jHandling om.frist), ("varsler", jListe (vs.map fun (p, g) => jObj [("punkt", kort p), ("gjelder", toString g)])), ("svarerPaa", jListe (g.map jSted))]
  | .bh t om vs g => [("fra", jTekst "BH"), ("forholdet", jValg (jTilfeller kort) t), ("vederlaget", jValg (jUtfylling .vederlag K.spor.vederlag.krav) om.vederlag),
      ("fristen", jValg (jUtfylling .frist K.spor.frist.krav) om.frist), ("omVarsler", jListe (vs.map fun (v, i) => jObj [("varsel", jVarsel v), ("innsigelse", toString i)])),
      ("spoer", toString g)]
def jDager (l : List (Navn × Nat)) : String := jListe (l.map fun (n, d) => jObj [("navn", toString n), ("dager", toString d)])
def jHendelse (K : Kjerne) : H → String
  | .brev b => jObj [("brev", jObj (jBrev K b))]
  | .dokument b => jObj [("dokument", jObj (jBrev K b))]
  | .ordre o => jObj [("ordre", jObj [("paaPapir", toString o.paaPapir), ("fristen", jDager o.dager)])]
/-- Det løsningen viser om hver forespørsel: når BH spurte, og brevene fra TE etterpå (76 D punkt 4 og 5). -/
def jForespoersel (K : Kjerne) (f : Forespoersel) : String := jObj [("sted", jSted f.sted), ("spurt", jValg toString (f.spurt <|> K.datoen f.sted)), ("datoFraBh", jValg toString f.datoFraBh),
  ("krevdFoer", toString f.krevdFoer), ("annenSak", toString f.annenSak), ("etter", jListe (f.etter.map fun x =>
    jObj [("nr", toString x.nr), ("dato", toString x.dato), ("dager", jDager x.dager), ("svarer", toString x.svarer)]))]
/-- Varslene kravet som står, viser til, med datoen (76 D punkt 2 og 77 D). -/
def jKravetsVarsler (K : Kjerne) (s : Slag) : String :=
  jListe ((K.kravetsVarsler.hent s).map fun v => jObj [("varsel", jVarsel v), ("dato", jValg toString (K.datoen v.sted))])
def jPoster (l : List (Navn × Oppgjoer)) : String := jListe (l.map fun (n, o) => jObj [("navn", toString n), ("oppgjoer", jOppgjoer o)])
def jUtfall (u : SporUtfall) : String :=
  jObj [("krav", jValg jPoster u.krav), ("svar", jValg jSvar u.svar), ("godtatt", toString u.godtatt), ("sammenfall", jValg jPoster u.sammenfall),
    ("avklart", jValg jPoster u.avklart)]
def jSak (s : Sak) : String :=
  let K := s.kjerne
  jObj [("forholdetStaar", toString K.forhold.staar), ("forholdetAvklart", toString (K.forhold.avklart fasit)),
    ("vederlaget", jUtfall (K.utfall fasit .vederlag)), ("fristen", jUtfall (K.utfall fasit .frist)), ("summen", toString (summen fasit K)),
    ("forlengelsen", jDager (fristen fasit K)), ("forespurt", jListe (K.forespoersler.map (jForespoersel K))),
    ("kravetViserTil", jObj [("vederlaget", jKravetsVarsler K .vederlag), ("fristen", jKravetsVarsler K .frist)]), ("avsluttet", toString (avsluttet fasit K)), ("stengt", toString (erStengt fasit K))]
/-- Det den nye saken vet om de andre. -/
def jArv (a : Arv) : String := jObj [("avsluttet", jValg (fun x => jObj [("nr", toString x.nr), ("dato", toString x.dato), ("godtok", toString x.godtok)]) a.avsluttet),
  ("forespoersler", jListe (a.forespoersler.map (jForespoersel { datoer := a.datoer }))),
  ("bygdPaa", jListe (a.bygdPaa.map fun (s, d) => jObj [("sted", jSted s), ("dato", toString d)])), ("brevene", jNumre a.brevene), ("datoer", jNumre a.datoer)]
/-- Én linje for hver hendelse. `etter` er linja for hendelsen før, i det samme settet. -/
def jLinje (sett : String) (nr : Nat) (etter : Option Nat) (foer : Sak) (h : H) (tatt : Bool) (s : Sak) (arv : Arv := {}) : String :=
  jObj ((if arv = {} then [] else [("arv", jArv arv)]) ++ [("sett", jTekst sett), ("nr", toString nr), ("etter", jValg toString etter), ("hendelse", jHendelse foer.kjerne h), ("avvist", toString !tatt)] ++
    if tatt then [("utfall", jSak s)] else [])

end HeleBrev.Korte
