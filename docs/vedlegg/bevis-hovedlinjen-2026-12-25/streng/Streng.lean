import Modell

/-! # Den strenge regelen (#3462, spørsmålet er ikke besvart)

Bare et brev fra løsningen endrer utfallet. Et registrert dokument står ved siden av med merket, uansett
dato, til parten som skrev det, sender et brev som viser til det. Unntakene er en endringsordre på papir
(17 A), og at motparten svarer på et registrert krav. Utfallet er derfor en tilstand, ikke en rekke.
Typene er de samme som i `Modell.lean`. 20 A og 22 A trenger ingen regel her. 21 B følger av `virk`. -/

namespace Streng
open Hovedlinjen (Part Post Varsel Krav Oppgjoer Resultat BrevNr sammeVarsler erTapt)

inductive Forhold | ubesvart | godkjent | avslaatt | enigeOmAvslaget | trukket
deriving DecidableEq, Repr

/-- Svaret på et varsel lagres for hver post (F2). -/
inductive Varselstilling | ubesvart | iTide | aapen | godtatt | uavklart
deriving DecidableEq, Repr

variable {V : Type}

structure Svar (V : Type) where
  paa : BrevNr
  beloep : List (List Varsel × Oppgjoer V)
deriving DecidableEq, Repr

inductive Utsagn (V : Type)
  | krever (p : Post) (k : Krav V) | trekker (p : Post)
  | godtar (p : Post) (tilfeller : List (List Varsel)) | godtarInnsigelsen (v : Varsel)
  | paaberoper (vs : List Varsel) | trekkerPaaberopelsen | godtarAvslaget
  | svarer (p : Post) (sv : Svar V)
  /-- `alle`, eller bare postene i lista -/
  | innsigelse (v : Varsel) (alle : Bool) (ps : List Post) | iTide (v : Varsel) (alle : Bool) (ps : List Post)
  | svarerForholdet (f : Forhold)
deriving DecidableEq, Repr

def Utsagn.part : Utsagn V → Part
  | .svarer .. | .innsigelse .. | .iTide .. | .svarerForholdet .. => .bh
  | _ => .te

structure Posttilstand (V : Type) where
  krav : Option (BrevNr × Krav V) := none
  trukket : Bool := false
  /-- svaret, med kravet det gjelder -/
  svar : Option (Krav V × Svar V) := none
  godtatt : Option (List (List Varsel)) := none

/-- Alt utfallet leser. -/
structure Tilstand (V : Type) where
  post : Post → Posttilstand V := fun _ => {}
  varsel : Varsel → Post → Varselstilling := fun _ _ => .ubesvart
  forhold : Forhold := .ubesvart
  forholdsvarsler : List Varsel := []

/-- Et krav i saken, og om det bare er registrert. -/
abbrev Arkiv (V : Type) := BrevNr → Post → Option (Krav V × Bool)

def settPost (t : Tilstand V) (p : Post) (x : Posttilstand V) : Tilstand V :=
  { t with post := fun q => if q = p then x else t.post q }

/-- Virkningen av ett utsagn i et brev fra løsningen. -/
def virk (nr : BrevNr) (ark : Arkiv V) (t : Tilstand V) : Utsagn V → Tilstand V
  | .krever p k => settPost t p { krav := some (nr, k) }
  | .trekker p => settPost t p { trukket := (t.post p).krav.isSome || (t.post p).trukket }
  | .godtar p f => if (t.post p).svar.isSome then
      settPost t p { t.post p with godtatt := some f, trukket := false } else t
  | .godtarInnsigelsen v => { t with varsel := (fun w q =>
      if w = v ∧ t.varsel w q = Varselstilling.aapen then .godtatt else t.varsel w q) }
  | .paaberoper vs => { t with forhold := .ubesvart, forholdsvarsler := vs }
  -- alle kravene er trukket med påberopelsen (F1)
  | .trekkerPaaberopelsen => { t with
      forhold := .trukket
      post := fun q => { trukket := (t.post q).krav.isSome || (t.post q).trukket } }
  | .godtarAvslaget => if t.forhold = .avslaatt then { t with forhold := .enigeOmAvslaget } else t
  -- svaret gjelder kravet det viser til: det siste (N1), et trukket (U-8037954883) eller et registrert (R7)
  | .svarer p sv => match ark sv.paa p with
    | none => t
    | some (k, registrert) =>
      if (t.post p).trukket then settPost t p { trukket := true, svar := some (k, sv) }
      else if registrert || (t.post p).krav.map (·.1) == some sv.paa then
        settPost t p { krav := some (sv.paa, k), svar := some (k, sv) }
      else t
  | .innsigelse v alle ps => { t with varsel := (fun w q => if w ≠ v then t.varsel w q
      else if alle ∨ q ∈ ps then .aapen
      else if t.varsel w q = Varselstilling.ubesvart then .uavklart else t.varsel w q) }
  | .iTide v alle ps => { t with varsel := (fun w q => if w ≠ v then t.varsel w q
      else if alle ∨ q ∈ ps then .iTide else t.varsel w q) }
  | .svarerForholdet f => { t with forhold := f }

/-! ## Utfallet -/

/-- En oppgjørsform gjelder uansett hvilke varsler som kom for sent (F17). -/
def finn (sv : Svar V) (g : List Varsel) : Option (Oppgjoer V) :=
  match sv.beloep.find? (fun b => sammeVarsler b.1 g) with
  | some b => some b.2
  | none => (sv.beloep.find? (fun b => match b.2 with | .form _ => true | _ => false)).map (·.2)

/-- Etter 34.4 er innsigelsen bare en merknad. -/
def bygger (t : Tilstand V) (p : Post) : List Varsel :=
  match (t.post p).krav with
  | some (_, k) => (k.varsler ++ t.forholdsvarsler).filter (fun v => decide (v.punkt.foelge ≠ .merknad))
  | none => []

def med (t : Tilstand V) (p : Post) (st : Varselstilling) : List Varsel :=
  (bygger t p).filter fun v => decide (t.varsel v p = st)

def sammenfall [DecidableEq V] (t : Tilstand V) (p : Post) : Option (Resultat V) :=
  let g := med t p .godtatt
  if (t.post p).trukket then none
  else if erTapt (bygger t p) g then some .tapt
  else match (t.post p).svar with
    | none => none
    | some (k, sv) => match (t.post p).godtatt with
      | some f => if f.any (sammeVarsler · g) then (finn sv g).map .gir else none
      | none => if finn sv g = some k.oppgjoer then some (.gir k.oppgjoer) else none

def iSummen [DecidableEq V] (t : Tilstand V) (p : Post) : Option V :=
  if t.forhold = .godkjent ∧ med t p .aapen = [] ∧ med t p .uavklart = [] then
    match sammenfall t p with | some (.gir (.sum v)) => some v | _ => none
  else none

/-- Bare vederlag legges sammen (F10). Dagene står for hver frist. -/
def summen (t : Tilstand Nat) (ps : List Post) : Nat :=
  ((ps.filter (fun p => decide (p.slag = .vederlag))).filterMap (iSummen t)).sum

/-! ## Forløpet -/

structure Brev (V : Type) where
  nr : BrevNr
  fra : Part
  /-- sendt fra løsningen, ellers registrert. Datoen vises, og ingen regel leser den. -/
  sendt : Bool
  dag : Nat
  sier : List (Utsagn V)
  /-- eldre dokumenter brevet holder fast ved eller frafaller -/
  viserTil : List BrevNr := []
  /-- dagene for hver frist, når brevet er en endringsordre (17 A) -/
  ordre : Option (List (Post × Nat)) := none

structure Sak (V : Type) where
  utfall : Tilstand V := {}
  arkiv : Arkiv V := fun _ _ => none
  /-- dokumentene med merket -/
  merket : List (Brev V) := []
  ordre : Option (List (Post × Nat)) := none

def egne (b : Brev V) : List (Utsagn V) := b.sier.filter fun u => decide (u.part = b.fra)

def arkiver (s : Sak V) (b : Brev V) : Arkiv V := fun nr p =>
  if nr = b.nr then (egne b).findSome? fun
    | .krever q k => if q = p then some (k, !b.sendt) else none
    | _ => none
  else s.arkiv nr p

def besvarer (b d : Brev V) : Bool := decide (b.fra ≠ d.fra) && (egne b).any fun
  | .svarer _ sv => decide (sv.paa = d.nr) | _ => false

def steg (s : Sak V) (b : Brev V) : Sak V :=
  if s.ordre.isSome then s
  else if b.fra = .bh ∧ b.ordre.isSome then { s with ordre := b.ordre }
  else if b.sendt then
    { s with
      utfall := (egne b).foldl (virk b.nr s.arkiv) s.utfall
      arkiv := arkiver s b
      merket := s.merket.filter fun d => !(decide (d.fra = b.fra) && decide (d.nr ∈ b.viserTil)) && !besvarer b d }
  else { s with arkiv := arkiver s b, merket := s.merket ++ [b] }

def kjoer (h : List (Brev V)) : Sak V := h.foldl steg {}

/-! ## Egenskapene -/

/-- **E1, uten unntak.** Et registrert dokument endrer aldri utfallet, for noen post, uansett dato.
Følger rett av regelen. -/
theorem E1 (s : Sak V) (b : Brev V) (h : b.sendt = false) : (steg s b).utfall = s.utfall := by
  unfold steg; split
  · rfl
  · split
    · rfl
    · simp [h]

/-- **E2.** Et registrert dokument har merket til den som skrev det, viser til det i et brev, eller den
andre parten svarer på det. -/
theorem E2 (s : Sak V) (b d : Brev V) (hd : d ∈ s.merket) :
    d ∈ (steg s b).merket ∨ (b.sendt = true ∧ ((d.fra = b.fra ∧ d.nr ∈ b.viserTil) ∨ besvarer b d = true)) := by
  unfold steg; split
  · exact .inl hd
  · split
    · exact .inl hd
    · split
      · rename_i hs
        by_cases h1 : d.fra = b.fra ∧ d.nr ∈ b.viserTil
        · exact .inr ⟨hs, .inl h1⟩
        · cases h2 : besvarer b d with
          | true => exact .inr ⟨hs, .inr rfl⟩
          | false =>
            left
            simp only [List.mem_filter, hd, h2, Bool.not_false, Bool.and_true, true_and, Bool.not_eq_true',
              Bool.and_eq_false_iff, decide_eq_false_iff_not]
            exact Decidable.not_and_iff_or_not_not.1 h1
      · simp [hd]

/-- Et nytt dokument får alltid merket, når saken ikke er stengt og det ikke er en endringsordre. -/
theorem E2_nytt (s : Sak V) (b : Brev V) (h : b.sendt = false) (h1 : s.ordre = none) (h2 : b.ordre = none) :
    b ∈ (steg s b).merket := by simp [steg, h, h1, h2]

/-- **E11.** -/
theorem E11 (s : Sak V) (h : s.ordre.isSome) (b : Brev V) : steg s b = s := by simp [steg, h]

/-- **E12, uten unntak.** To dokumenter kan registreres i begge rekkefølger. Bare rekkefølgen merkene
står i, er ulik. -/
theorem E12 (s : Sak V) (a b : Brev V) (ha : a.sendt = false) (hb : b.sendt = false) (hn : a.nr ≠ b.nr)
    (oa : a.ordre = none) (ob : b.ordre = none) :
    (steg (steg s a) b).utfall = (steg (steg s b) a).utfall ∧
    (steg (steg s a) b).arkiv = (steg (steg s b) a).arkiv ∧
    ∀ d, d ∈ (steg (steg s a) b).merket ↔ d ∈ (steg (steg s b) a).merket := by
  cases hs : s.ordre with
  | some o => simp [steg, hs]
  | none =>
    refine ⟨by simp [E1 _ _ ha, E1 _ _ hb], ?_, ?_⟩
    · funext nr p
      simp only [steg, hs, ha, hb, oa, ob, Option.isSome_none, Bool.false_eq_true, if_false, and_false, arkiver]
      by_cases h1 : nr = a.nr
      · subst h1; simp [hn]
      · by_cases h2 : nr = b.nr
        · subst h2; simp [Ne.symm hn]
        · simp [h1, h2]
    · intro d
      simp only [steg, hs, ha, hb, oa, ob, Option.isSome_none, Bool.false_eq_true, if_false, and_false,
        List.mem_append, List.mem_singleton]
      constructor <;> rintro ((h | h) | h) <;> simp [h]

/-- **E6.** Et brev fra byggherren endrer verken kravet eller trekket, unntatt når de svarer på et
registrert krav. -/
theorem E6 (nr : BrevNr) (ark : Arkiv V) (t : Tilstand V) (u : Utsagn V) (hu : u.part = .bh) (p : Post) :
    ((virk nr ark t u).post p).trukket = (t.post p).trukket ∧
      (((virk nr ark t u).post p).krav.map (·.1) = (t.post p).krav.map (·.1) ∨
        (t.post p).trukket = true ∨
        ∃ sv k, u = .svarer p sv ∧ ark sv.paa p = some (k, true)) := by
  cases u <;> simp [Utsagn.part] at hu <;> simp only [virk, true_or, and_self]
  rename_i q sv
  split
  · simp
  · rename_i k r hk
    by_cases hq : p = q
    · subst hq
      split
      · rename_i ht; simp [settPost, ht]
      · rename_i ht
        split
        · rename_i hr
          simp only [Bool.or_eq_true, beq_iff_eq] at hr
          refine ⟨by simp [settPost, ht], ?_⟩
          rcases hr with hr | hr
          · subst hr; exact .inr (.inr ⟨sv, k, rfl, hk⟩)
          · left; simp [settPost, hr]
        · simp
    · split
      · simp [settPost, hq]
      · split <;> simp [settPost, hq]

/-- **F1.** Et trukket krav er trukket til totalentreprenøren krever posten eller godtar et svar. Det gjelder
også når det er påberopelsen som er trukket, og når forholdet påberopes og godkjennes på nytt. -/
theorem F1 (nr : BrevNr) (ark : Arkiv V) (t : Tilstand V) (p : Post) (h : (t.post p).trukket = true)
    (u : Utsagn V) (h1 : ∀ k, u ≠ .krever p k) (h2 : ∀ f, u ≠ .godtar p f) :
    ((virk nr ark t u).post p).trukket = true := by
  cases u with
  | krever q k =>
    by_cases hq : p = q
    · subst hq; exact absurd rfl (h1 k)
    · simp [virk, settPost, hq, h]
  | godtar q f =>
    by_cases hq : p = q
    · subst hq; exact absurd rfl (h2 f)
    · simp only [virk]; split <;> simp [settPost, hq, h]
  | trekker q => by_cases hq : p = q <;> simp [virk, settPost, hq, h] <;> (subst hq; simp [h])
  | trekkerPaaberopelsen => simp [virk, h]
  | godtarAvslaget => simp only [virk]; split <;> simp [h]
  | svarer q sv => rw [(E6 nr ark t _ rfl p).1]; exact h
  | _ => simp [virk, h]

/-- Trekkes påberopelsen, er hvert krav trukket. -/
theorem F1_paaberopelsen (nr : BrevNr) (ark : Arkiv V) (t : Tilstand V) (p : Post)
    (h : (t.post p).krav.isSome) : ((virk nr ark t .trekkerPaaberopelsen).post p).trukket = true := by
  simp [virk, h]

theorem F1_summen [DecidableEq V] (t : Tilstand V) (p : Post) (h : (t.post p).trukket = true) :
    iSummen t p = none := by simp [iSummen, sammenfall, h]

/-- **F2.** En innsigelse bare for andre poster endrer ikke svaret for en post de alt har sagt noe om. Har
de ikke det, blir den uavklart. -/
theorem F2 (nr : BrevNr) (ark : Arkiv V) (t : Tilstand V) (v w : Varsel) (ps : List Post) (p : Post)
    (hp : p ∉ ps) : (virk nr ark t (.innsigelse v false ps)).varsel w p = t.varsel w p ∨
      (t.varsel w p = .ubesvart ∧ (virk nr ark t (.innsigelse v false ps)).varsel w p = .uavklart) := by
  simp only [virk, hp, or_false, Bool.false_eq_true, if_false]
  split
  · exact .inl rfl
  · split
    · rename_i h; exact .inr ⟨h, rfl⟩
    · exact .inl rfl

/-- **E3 og E4.** Et utsagn om en post rører ikke de andre, og et om et varsel rører ikke postene. -/
theorem E3 (nr : BrevNr) (ark : Arkiv V) (t : Tilstand V) (p q : Post) (hq : q ≠ p) (sv : Svar V) (k : Krav V) f :
    (virk nr ark t (.krever p k)).post q = t.post q ∧ (virk nr ark t (.trekker p)).post q = t.post q ∧
      (virk nr ark t (.godtar p f)).post q = t.post q ∧ (virk nr ark t (.svarer p sv)).post q = t.post q := by
  refine ⟨by simp [virk, settPost, hq], by simp [virk, settPost, hq], ?_, ?_⟩
  · simp only [virk]; split <;> simp [settPost, hq]
  · simp only [virk]; split
    · rfl
    · split
      · simp [settPost, hq]
      · split <;> simp [settPost, hq]

/-- **E5.** Uten et svar er det ikke sammenfall om et beløp. **E7** står i definisjonen av `iSummen`. -/
theorem E5 [DecidableEq V] (t : Tilstand V) (p : Post) (o : Oppgjoer V) (h : sammenfall t p = some (.gir o)) :
    (t.post p).svar.isSome := by
  unfold sammenfall at h
  dsimp only at h
  split at h
  · simp at h
  · split at h
    · simp at h
    · split at h
      · simp at h
      · rename_i hs; simp [hs]

/-- **21 B.** Et gjentatt svar må godtas på nytt. -/
theorem svar_21B (nr : BrevNr) (ark : Arkiv V) (t : Tilstand V) (p : Post) (sv : Svar V) (k : Krav V)
    (h : ark sv.paa p = some (k, false)) (ht : (t.post p).krav.map (·.1) = some sv.paa)
    (hn : (t.post p).trukket = false) : ((virk nr ark t (.svarer p sv)).post p).godtatt = none := by
  simp [virk, h, ht, hn, settPost]

/-! ## Forløp -/

abbrev Kr := Nat
def P1 : Post := ⟨.vederlag, 1⟩
def P2 : Post := ⟨.vederlag, 2⟩
def F1' : Post := ⟨.frist, 1⟩
def stein : Varsel := ⟨4, .p34_3_3⟩
def krev (p : Post) (v : Kr) (vs : List Varsel := []) : Utsagn Kr := .krever p ⟨.sum v, vs⟩
def svar (p : Post) (paa v : Kr) : Utsagn Kr := .svarer p ⟨paa, [([], .sum v)]⟩
def ja : Utsagn Kr := .svarerForholdet .godkjent
def te (nr dag : Nat) (l : List (Utsagn Kr)) (viser : List Nat := []) : Brev Kr := ⟨nr, .te, true, dag, l, viser, none⟩
def bh (nr dag : Nat) (l : List (Utsagn Kr)) (viser : List Nat := []) : Brev Kr := ⟨nr, .bh, true, dag, l, viser, none⟩
def dokTe (nr dag : Nat) (l : List (Utsagn Kr)) : Brev Kr := ⟨nr, .te, false, dag, l, [], none⟩
def dokBh (nr dag : Nat) (l : List (Utsagn Kr)) : Brev Kr := ⟨nr, .bh, false, dag, l, [], none⟩
def sum (h : List (Brev Kr)) : Kr := summen (kjoer h).utfall [P1, P2]
def merker (h : List (Brev Kr)) : List Nat := (kjoer h).merket.map (·.nr)

-- F1: påberopelsen trekkes og sendes på nytt
example : sum [te 1 101 [.paaberoper [], krev P1 100000], bh 2 110 [ja, svar P1 1 100000],
    te 3 201 [.trekkerPaaberopelsen], te 4 210 [.paaberoper []], bh 5 220 [ja]] = 0 := by decide
-- F2: «for sent» for P1 10.10 og for P2 20.10
example : let t := (kjoer [te 1 1001 [krev P1 60000 [stein], krev P2 40000 [stein]],
    bh 2 1010 [.innsigelse stein false [P1]], bh 3 1020 [.innsigelse stein false [P2]]]).utfall
    t.varsel stein P1 = .aapen ∧ t.varsel stein P2 = .aapen := by decide
-- F17: sammenfall om formen når innsigelsen er godtatt
example : sammenfall (kjoer [te 1 1101 [.krever P1 ⟨.form 1, [stein]⟩],
    bh 2 1110 [.innsigelse stein true [], .svarer P1 ⟨1, [([], .form 1)]⟩],
    te 3 1115 [.godtarInnsigelsen stein]]).utfall P1 = some (.gir (.form 1)) := by decide
-- Motparten svarer på et registrert krav: Kravet og svaret går inn, og merket er borte.
example : let h := [dokTe 1 1003 [krev P1 500000], bh 2 1012 [ja, svar P1 1 500000]]
    sum h = 500000 ∧ merker h = [] := by decide

/-- **Verst 1.** Alt er sagt på e-post og registrert: krav 500 000 kr 3.10, forholdet og 400 000 kr godkjent
12.10, og godtatt 14.10. Løsningen viser ingenting i summen og tre merker. Partene må sende tre brev om det
de alt har sagt. -/
def paaEpost := [dokTe 1 1003 [.paaberoper [], krev P1 500000], dokBh 2 1012 [ja, svar P1 1 400000],
  dokTe 3 1014 [.godtar P1 [[]]]]
theorem verst1 : sum paaEpost = 0 ∧ merker paaEpost = [1, 2, 3] ∧ ((kjoer paaEpost).utfall.post P1).krav.isNone ∧
    sum (paaEpost ++ [bh 4 1101 [ja, svar P1 1 400000] [2], te 5 1102 [.godtar P1 [[]]] [3]]) = 400000 := by
  decide

/-- **Verst 2.** 500 000 kr er godkjent i løsningen 12.10. Totalentreprenøren trekker kravet på e-post
1.11. Summen er 500 000 kr med merket til de sender et brev, uansett hvor lenge det varer. Det samme gjelder
en innsigelse fra byggherren på e-post, som må fram uten ugrunnet opphold. -/
def trekkPaaEpost := [te 1 1003 [.paaberoper [], krev P1 500000], bh 2 1012 [ja, svar P1 1 500000],
  dokTe 3 1101 [.trekker P1]]
theorem verst2 : sum trekkPaaEpost = 500000 ∧ merker trekkPaaEpost = [3] := by decide

end Streng
