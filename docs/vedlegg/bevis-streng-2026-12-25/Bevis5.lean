import Bevis2

/-! # Kroner og dager følger de samme reglene (E10)

Byttes alle beløpene i et forløp ut med andre, er utfallet det samme med de nye beløpene. Ingen regel leser hvor stort
et tall er, eller om det er kroner eller dager. -/

namespace Streng

variable {V W : Type}

def Oppgjoer.kart (f : V → W) : Oppgjoer V → Oppgjoer W | .sum v => .sum (f v) | .form n => .form n
def Krav.kart (f : V → W) (k : Krav V) : Krav W := ⟨k.oppgjoer.kart f, k.varsler⟩
def Svar.kart (f : V → W) (sv : Svar V) : Svar W := ⟨sv.beloep.map fun b => (b.1, b.2.kart f)⟩
def Utsagn.kart (f : V → W) : Utsagn V → Utsagn W
  | .krever p k => .krever p (k.kart f)
  | .svarer p paa sv => .svarer p paa (sv.kart f)
  | .trekker p => .trekker p
  | .godtar p paa t => .godtar p paa t
  | .godtarInnsigelsen v g => .godtarInnsigelsen v g
  | .viserTil p vs => .viserTil p vs
  | .varsler v => .varsler v
  | .paaberoper vs => .paaberoper vs
  | .trekkerPaaberopelsen => .trekkerPaaberopelsen
  | .godtarAvslaget => .godtarAvslaget
  | .forSent v g => .forSent v g
  | .iTide v g => .iTide v g
  | .svarerForholdet paa sv => .svarerForholdet paa sv
  | .frafaller n g => .frafaller n g
def Brev.kart (f : V → W) (b : Brev V) : Brev W := ⟨b.nr, b.avsender, b.tid, b.utsagn.map (·.kart f)⟩
def Hendelse.kart (f : V → W) : Hendelse V → Hendelse W
  | .brev b => .brev (b.kart f)
  | .dokument d => .dokument (d.kart f)
  | .ordre a dager => .ordre a (dager.map fun x => (x.1, f x.2))
def Stilling.kart (f : V → W) : Stilling V → Stilling W
  | .ikkeKrevd => .ikkeKrevd
  | .krevd n k sv => .krevd n (k.kart f) (sv.map (·.kart f))
  | .godtatt n k sv t => .godtatt n (k.kart f) (sv.kart f) t
  | .trukket n k => .trukket n (k.kart f)
def PostTilstand.kart (f : V → W) (x : PostTilstand V) : PostTilstand W :=
  ⟨x.stilling.kart f, x.sisteSvar.map fun y => (y.1, y.2.1.kart f, y.2.2.kart f), x.henvist⟩
def Resultat.kart (f : V → W) : Resultat V → Resultat W | .gir o => .gir (o.kart f) | .tapt => .tapt
def Utfall.kart (f : V → W) (u : Utfall V) : Utfall W :=
  ⟨u.stilling.kart f, u.forhold, u.aapne, u.uavklarte, u.godtatte, u.sammenfall.map (·.kart f)⟩

variable (f : V → W)

/-! ## Oppslagene -/

@[simp] theorem Utsagn.kart_part (u : Utsagn V) : (u.kart f).part = u.part := by cases u <;> rfl
@[simp] theorem Brev.kart_nr (b : Brev V) : (b.kart f).nr = b.nr := rfl
@[simp] theorem Brev.kart_avsender (b : Brev V) : (b.kart f).avsender = b.avsender := rfl
@[simp] theorem Brev.kart_tid (b : Brev V) : (b.kart f).tid = b.tid := rfl

theorem sagtNyere_kart (l : List (Brev V)) (d : Brev V) (g : Utsagn V → Bool) (g' : Utsagn W → Bool)
    (h : ∀ u, g' (u.kart f) = g u) : sagtNyere (l.map (·.kart f)) (d.kart f) g' = sagtNyere l d g := by
  unfold sagtNyere
  rw [List.any_map]
  congr 1; funext b
  simp only [Function.comp, Brev.kart, List.any_map]
  congr 2; funext u; exact h u

theorem frafaltI_kart (l : List (Brev V)) (d : Brev V) (g : Gjelder → Bool) :
    frafaltI (l.map (·.kart f)) (d.kart f) g = frafaltI l d g := by
  unfold frafaltI
  rw [List.any_map]
  congr 1; funext b
  simp only [Function.comp, Brev.kart, List.any_map]
  congr 2; funext u; cases u <;> rfl

theorem finnDok_kart (D : List (Brev V)) (nr : BrevNr) (a : Part) :
    finnDok (D.map (·.kart f)) nr a = (finnDok D nr a).map (·.kart f) := by
  unfold finnDok
  rw [List.find?_map]
  have : ((fun d : Brev W => decide (d.nr = nr)) ∘ fun x : Brev V => x.kart f) = fun d : Brev V => decide (d.nr = nr) := rfl
  rw [this]
  cases D.find? fun d => decide (d.nr = nr) with
  | none => rfl
  | some d => by_cases h : d.avsender = a <;> simp [h]

theorem findSome_kart {α β : Type} (g : Utsagn V → Option α) (g' : Utsagn W → Option β) (m : α → β)
    (h : ∀ u, g' (u.kart f) = (g u).map m) : ∀ us : List (Utsagn V),
    (us.map (·.kart f)).findSome? g' = (us.findSome? g).map m
  | [] => rfl
  | u :: us => by
    simp only [List.map_cons, List.findSome?_cons, h u]
    cases g u with
    | none => simpa using findSome_kart g g' m h us
    | some a => rfl

theorem oppslag_krav_kart (D l : List (Brev V)) (nr : BrevNr) (p : Post) :
    (oppslag fasit (D.map (·.kart f)) (l.map (·.kart f))).krav nr p =
      ((oppslag fasit D l).krav nr p).map (·.kart f) := by
  simp only [oppslag, fasit, if_true, registrertKrav, finnDok_kart]
  cases finnDok D nr .te with
  | none => rfl
  | some d =>
    simp only [Option.map_some', frafaltI_kart,
      sagtNyere_kart f l d (avgjoerKravet p) (avgjoerKravet p) (fun u => by cases u <;> rfl)]
    split
    · rfl
    · refine findSome_kart f _ _ _ (fun u => ?_) d.utsagn
      cases u <;> try rfl
      simp only [Utsagn.kart]; split <;> rfl

theorem oppslag_paaberopelse_kart (D l : List (Brev V)) (nr : BrevNr) :
    (oppslag fasit (D.map (·.kart f)) (l.map (·.kart f))).paaberopelse nr = (oppslag fasit D l).paaberopelse nr := by
  simp only [oppslag, fasit, if_true, registrertPaaberopelse, finnDok_kart]
  cases finnDok D nr .te with
  | none => rfl
  | some d =>
    simp only [Option.map_some', frafaltI_kart,
      sagtNyere_kart f l d avgjoerPaaberopelsen avgjoerPaaberopelsen (fun u => by cases u <;> rfl)]
    split
    · rfl
    · refine (findSome_kart f _ _ id (fun u => ?_) d.utsagn).trans (by rw [Option.map_id]; rfl)
      cases u <;> rfl

/-! ## Ett utsagn -/

theorem siVarsel_kart (v : Varsel) (p : Post) (st : Varselstilling) (u : Utsagn V) :
    siVarsel fasit v p st (u.kart f) = siVarsel fasit v p st u := by cases u <;> rfl

theorem siForhold_kart {A : Oppslag V} {A' : Oppslag W} (h : ∀ n, A'.paaberopelse n = A.paaberopelse n)
    (x : ForholdTilstand) (u : Utsagn V) : siForhold A' x (u.kart f) = siForhold A x u := by
  cases u <;> try rfl
  rename_i paa sv; cases paa <;> simp only [Utsagn.kart, siForhold, h]

theorem medHenvisningen_kart (x : PostTilstand V) (k : Krav V) :
    medHenvisningen (x.kart f) (k.kart f) = (medHenvisningen x k).kart f := by
  cases x with | mk st s h => cases h <;> rfl

theorem svarPaaHenvisningen_kart (v : Varsel) (g : Gjelder) (p : Post) (x : PostTilstand V) :
    svarPaaHenvisningen v g p (x.kart f) = (svarPaaHenvisningen v g p x).kart f := by
  obtain ⟨st, s, h⟩ := x
  cases st with
  | krevd n k sv =>
    cases sv <;> cases h <;> try rfl
    simp only [svarPaaHenvisningen, PostTilstand.kart, Stilling.kart, Option.map_none']
    split <;> rfl
  | _ => cases h <;> rfl

theorem siPost_kart {A : Oppslag V} {A' : Oppslag W} (h : ∀ n p, A'.krav n p = (A.krav n p).map (·.kart f))
    (hs : ∀ n p, A.svar n p = none) (hs' : ∀ n p, A'.svar n p = none) (nr : BrevNr) (p : Post) (x : PostTilstand V)
    (u : Utsagn V) : siPost fasit A' nr p (x.kart f) (u.kart f) = (siPost fasit A nr p x u).kart f := by
  cases u with
  | krever q k => simp only [Utsagn.kart, siPost]; split <;> rfl
  | trekker q =>
    simp only [Utsagn.kart, siPost]; split
    · obtain ⟨st, s, h⟩ := x; cases st <;> rfl
    · rfl
  | trekkerPaaberopelsen => obtain ⟨st, s, h⟩ := x; cases st <;> rfl
  | godtar q paa t =>
    simp only [Utsagn.kart, siPost]; split
    · obtain ⟨st, s, h⟩ := x
      cases paa with
      | none =>
        cases s with
        | none => cases st <;> try rfl
                  rename_i sv; cases sv <;> rfl
        | some s => cases st <;> rfl
      | some d => simp only [hs, hs']
    · rfl
  | viserTil q vs =>
    simp only [Utsagn.kart, siPost]; split
    · obtain ⟨st, s, h⟩ := x; cases st <;> rfl
    · rfl
  | svarer q paa sv =>
    simp only [Utsagn.kart, siPost]; split
    · cases paa with
      | none =>
        have hm := medHenvisningen_kart f x
        cases hst : x.stilling <;>
          simp only [besvarDetSomStaar, show (x.kart f).stilling = x.stilling.kart f from rfl, hst, Stilling.kart, fasit,
            if_true, hm] <;> rfl
      | some d => simp only [h]; cases A.krav d p <;> rfl
    · rfl
  | forSent v g => exact svarPaaHenvisningen_kart f v g p x
  | iTide v g => exact svarPaaHenvisningen_kart f v g p x
  | _ => rfl

theorem egne_kart (b : Brev V) : (b.kart f).egne fasit = (b.egne fasit).map (·.kart f) := by
  simp only [Brev.egne, Brev.kart, List.filter_map]
  congr 1; congr 1; funext u; simp [Function.comp]

/-! ## Forløpet -/

structure Kartet (s : Sak V) (s' : Sak W) : Prop where
  post : ∀ p, s'.kjerne.post p = (s.kjerne.post p).kart f
  forhold : s'.kjerne.forhold = s.kjerne.forhold
  varsel : s'.kjerne.varsel = s.kjerne.varsel
  brevene : s'.brevene = s.brevene.map (·.kart f)
  dok : s'.dok = s.dok.map (·.kart f)
  stengt : s'.stengt = s.stengt.map fun l => l.map fun x => (x.1, f x.2)

theorem steg_kart {s : Sak V} {s' : Sak W} (h : Kartet f s s') (e : Hendelse V) :
    Kartet f (steg fasit s e) (steg fasit s' (e.kart f)) := by
  by_cases hs : s.stengt = none
  · have hs' : s'.stengt = none := by rw [h.stengt, hs]; rfl
    rw [steg_aapen hs, steg_aapen hs']
    cases e with
    | dokument d => exact ⟨h.1, h.2, h.3, h.4, by simpa [Sak.dok, Hendelse.kart] using h.5, h.6⟩
    | ordre a dager => exact ⟨h.1, h.2, h.3, h.4, h.5, rfl⟩
    | brev b =>
      have hf : ∀ {α β : Type} (F : α → Utsagn V → α) (F' : β → Utsagn W → β) (m : α → β)
          (_ : ∀ x u, F' (m x) (u.kart f) = m (F x u)) (us : List (Utsagn V)) (x : α),
          (us.map (·.kart f)).foldl F' (m x) = m (us.foldl F x) := by
        intro α β F F' m hF us
        induction us with
        | nil => intro x; rfl
        | cons u us ih => intro x; rw [List.map_cons, List.foldl_cons, List.foldl_cons, hF, ih]
      refine ⟨fun p => ?_, ?_, ?_, by simp [stegBrev, Hendelse.kart, h.4], h.5, h.6⟩
      · simp only [stegBrev, siAlt, Hendelse.kart, egne_kart, h.post, h.brevene, h.dok, Brev.kart_nr]
        exact hf _ _ (·.kart f) (fun x u => siPost_kart f (oppslag_krav_kart f _ _) (fun _ _ => by simp [oppslag, fasit])
          (fun _ _ => by simp [oppslag, fasit]) _ _ x u) _ _
      · simp only [stegBrev, siAlt, Hendelse.kart, egne_kart, h.forhold, h.brevene, h.dok]
        exact hf _ _ id (fun x u => siForhold_kart f (oppslag_paaberopelse_kart f _ _) x u) _ _
      · simp only [stegBrev, siAlt, Hendelse.kart, egne_kart, h.varsel]
        funext v p
        exact hf _ _ id (fun x u => siVarsel_kart f v p x u) _ _
  · have hs' : s'.stengt ≠ none := by rw [h.stengt]; cases hh : s.stengt <;> simp_all
    rw [steg_stengt hs, steg_stengt hs']
    exact ⟨h.1, h.2, h.3, h.4, h.5, h.6⟩

theorem kjoer_kart (h : List (Hendelse V)) : Kartet f (kjoer fasit h) (kjoer fasit (h.map (·.kart f))) := by
  suffices ∀ (h : List (Hendelse V)) (s : Sak V) (s' : Sak W), Kartet f s s' →
      Kartet f (kjoerFra fasit s h) (kjoerFra fasit s' (h.map (·.kart f))) from
    this h tom tom ⟨fun _ => rfl, rfl, rfl, rfl, rfl, rfl⟩
  intro h
  induction h with
  | nil => intro s s' hs; exact hs
  | cons e h ih => intro s s' hs; exact ih _ _ (steg_kart f hs e)

theorem Oppgjoer.kart_inj (hf : ∀ a b, f a = f b → a = b) {o o' : Oppgjoer V} (h : o.kart f = o'.kart f) : o = o' := by
  cases o <;> cases o' <;> simp [Oppgjoer.kart] at h
  · rw [hf _ _ h]
  · rw [h]

theorem finn_kart (sv : Svar V) (g : List Varsel) : (sv.kart f).finn fasit g = (sv.finn fasit g).map (·.kart f) := by
  obtain ⟨l⟩ := sv
  unfold Svar.finn Svar.kart
  simp only [List.find?_map]
  have : ((fun b : List Varsel × Oppgjoer W => sammeVarsler b.1 g || (fasit.formenGjelderUansett && b.2.erForm)) ∘
      fun b : List Varsel × Oppgjoer V => (b.1, b.2.kart f)) =
      fun b => sammeVarsler b.1 g || (fasit.formenGjelderUansett && b.2.erForm) := by
    funext b; simp only [Function.comp]; cases b.2 <;> rfl
  rw [this]
  cases l.find? _ <;> rfl

theorem utfall_kart [DecidableEq V] [DecidableEq W] (hf : ∀ a b, f a = f b → a = b) {K : Kjerne V} {K' : Kjerne W}
    (p : Post) (h1 : K'.post p = (K.post p).kart f) (h2 : K'.forhold = K.forhold) (h3 : K'.varsel = K.varsel) :
    utfall fasit K' p = (utfall fasit K p).kart f := by
  have hst : (K'.post p).stilling = (K.post p).stilling.kart f := by rw [h1]; rfl
  have hb : bygger K' p = bygger K p := by
    unfold bygger; rw [hst, h2]; cases (K.post p).stilling <;> rfl
  have hm : ∀ st, medStilling fasit K' p [] st = medStilling fasit K p [] st := by
    intro st; simp only [medStilling, hb, h3]
  simp only [utfall, Utfall.kart, Utfall.mk.injEq, hst, h2, hb, hm, true_and]
  generalize medStilling fasit K p [] .godtatt = g
  unfold sammenfallet
  split
  · rfl
  · cases (K.post p).stilling with
    | krevd n k sv =>
      cases sv with
      | none => rfl
      | some sv =>
        simp only [Stilling.kart, Option.map_some', finn_kart]
        cases hfi : sv.finn fasit g with
        | none => simp
        | some o =>
          by_cases ho : o = k.oppgjoer
          · subst ho; simp [Krav.kart, Resultat.kart]
          · have : ¬o.kart f = k.oppgjoer.kart f := fun h => ho (Oppgjoer.kart_inj f hf h)
            simp [Krav.kart, ho, this]
    | godtatt n k sv t =>
      simp only [Stilling.kart, finn_kart]
      split
      · cases sv.finn fasit g <;> rfl
      · cases sv.finn fasit g with
        | none => rfl
        | some o => cases o <;> rfl
    | _ => rfl

/-- E10. -/
theorem E10 [DecidableEq V] [DecidableEq W] (hf : ∀ a b, f a = f b → a = b) (h : List (Hendelse V)) (p : Post) :
    utfall fasit (kjoer fasit (h.map (·.kart f))).kjerne p = (utfall fasit (kjoer fasit h).kjerne p).kart f :=
  let k := kjoer_kart f h
  utfall_kart f hf p (k.post p) k.forhold k.varsel

end Streng
