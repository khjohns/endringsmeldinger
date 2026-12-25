import Bevis2

/-! # Rekkefølgen og datoen (E12, E9) -/

namespace Streng

variable {V : Type}

/-! ## Hva et brev leser av dokumentene -/

/-- Dokumentene et brev svarer på eller godtar. -/
def Brev.viserTil (b : Brev V) : List BrevNr := b.utsagn.flatMap (·.viserTilDok)

theorem foldl_likt {α β : Type} {f g : β → α → β} : ∀ {l : List α} {x : β}, (∀ y, ∀ u ∈ l, f y u = g y u) →
    l.foldl f x = l.foldl g x
  | [], _, _ => rfl
  | u :: l, x, h => by
    rw [List.foldl_cons, List.foldl_cons, h x u (List.mem_cons_self ..)]
    exact foldl_likt fun y w hw => h y w (List.mem_cons_of_mem _ hw)

/-- Oppslagene i dokumentet `d` er like. -/
def LiktOppslag (A A' : Oppslag V) (d : BrevNr) : Prop :=
  A.krav d = A'.krav d ∧ A.paaberopelse d = A'.paaberopelse d ∧ A.svar d = A'.svar d ∧ A.omForholdet d = A'.omForholdet d ∧
    A.omVarselet d = A'.omVarselet d ∧ A.trekk d = A'.trekk d ∧ A.trekkAvPaaberopelsen d = A'.trekkAvPaaberopelsen d

theorem siAlt_likt {A A' : Oppslag V} {nr : BrevNr} {K : Kjerne V} {us : List (Utsagn V)}
    (hr : ∀ u ∈ us, ∀ d ∈ u.viserTilDok, LiktOppslag A A' d) : siAlt fasit A nr K us = siAlt fasit A' nr K us := by
  simp only [siAlt, Kjerne.mk.injEq]
  refine ⟨funext fun p => foldl_likt fun y u hu => ?_, foldl_likt fun y u hu => ?_, funext fun v => funext fun p =>
    foldl_likt fun y u hu => ?_⟩
  · have h := hr u hu
    cases u with
    | svarer q paa sv =>
      cases paa with
      | none => rfl
      | some d => simp only [siPost, (h d (by simp [Utsagn.viserTilDok])).1]
    | godtarTrekket d q => simp only [siPost, (h d (by simp [Utsagn.viserTilDok])).2.2.2.2.2.1]
    | godtarRegistrert q d k t => simp only [siPost, (h d (by simp [Utsagn.viserTilDok])).2.2.1]
    | _ => rfl
  · have h := hr u hu
    cases u with
    | svarerForholdet paa sv =>
      cases paa with
      | none => rfl
      | some d => simp only [siForhold, (h d (by simp [Utsagn.viserTilDok])).2.1]
    | godtarTrekket d q => cases q <;> simp only [siForhold, (h d (by simp [Utsagn.viserTilDok])).2.2.2.2.2.2]
    | godtarOmForholdet paa =>
      cases paa with
      | none => rfl
      | some d => simp only [siForhold, (h d (by simp [Utsagn.viserTilDok])).2.2.2.1]
    | _ => rfl
  · have h := hr u hu
    cases u with
    | godtarOmVarselet w g paa =>
      cases paa with
      | none => rfl
      | some d => simp only [siVarsel, (h d (by simp [Utsagn.viserTilDok])).2.2.2.2.1]
    | _ => rfl

abbrev finn (D : List (Brev V)) (nr : BrevNr) : Option (Brev V) := D.find? fun d => decide (d.nr = nr)

theorem oppslag_likt {D D' : List (Brev V)} {l : List (Brev V)} {d : BrevNr} (h : finn D d = finn D' d) :
    LiktOppslag (oppslag fasit D l) (oppslag fasit D' l) d := by
  have h' : D.find? (fun x => decide (x.nr = d)) = D'.find? (fun x => decide (x.nr = d)) := h
  simp only [LiktOppslag, oppslag, registrert, h', and_self]

/-! ## Rekkefølgen dokumentene registreres i (E12) -/

/-- Alt utfallet og merkene leses av, er likt. -/
structure Lik (s s' : Sak V) : Prop where
  kjerne : s.kjerne = s'.kjerne
  brevene : s.brevene = s'.brevene
  stengt : s.stengt = s'.stengt

/-- Da er utfallet, fristene og merket på hvert dokument like. -/
theorem Lik.utfallet [DecidableEq V] {s s' : Sak V} (h : Lik s s') (p : Post) :
    utfall fasit s.kjerne p = utfall fasit s'.kjerne p ∧ fristen s p = fristen s' p ∧
      ∀ d u e, harMerket fasit s d u e = harMerket fasit s' d u e := by
  obtain ⟨h1, h2, h3⟩ := h
  exact ⟨by rw [h1], by simp only [fristen, h3], fun d u e => by simp only [harMerket, h1, h2, h3]⟩

def dokI : List (Hendelse V) → List (Brev V)
  | [] => []
  | .dokument d :: h => d :: dokI h
  | _ :: h => dokI h

/-- Brevene og endringsordren, i den rekkefølgen de kom. -/
def brevI : List (Hendelse V) → List (Hendelse V)
  | [] => []
  | .dokument _ :: h => brevI h
  | e :: h => e :: brevI h

/-- Et brev kan bare svare på et dokument som er registrert. `D` er dokumentene så langt. -/
def Velformet (D : List (Brev V)) : List (Hendelse V) → Prop
  | [] => True
  | .dokument d :: h => Velformet (D ++ [d]) h
  | .brev b :: h => (∀ nr ∈ b.viserTil, (finn D nr).isSome) ∧ Velformet D h
  | .ordre .. :: h => Velformet D h

theorem stengt_uendret {s : Sak V} (hs : s.stengt ≠ none) : ∀ h : List (Hendelse V), Lik (kjoerFra fasit s h) s := by
  intro h
  refine foldl_bevarer (fun t : Sak V => Lik t s) ⟨rfl, rfl, rfl⟩ fun t e _ ht => ?_
  rw [steg_stengt (by rw [ht.stengt]; exact hs)]
  exact ⟨ht.1, ht.2, ht.3⟩

theorem stegBrev_lik {s s' : Sak V} (hl : Lik s s') (b : Brev V)
    (h : ∀ nr ∈ b.viserTil, finn s.dok nr = finn s'.dok nr) : Lik (stegBrev fasit s b) (stegBrev fasit s' b) := by
  refine ⟨?_, by simp only [stegBrev, hl.brevene], hl.stengt⟩
  simp only [stegBrev, hl.kjerne, hl.brevene]
  refine siAlt_likt fun u hu d hd => oppslag_likt (h d ?_)
  exact List.mem_flatMap.2 ⟨u, (mem_egne.1 hu).1, hd⟩

/-- Det er det samme for utfallet om dokumentene registreres underveis eller alle før det første brevet. -/
theorem dokumentene_foerst : ∀ (h : List (Hendelse V)) (s s' : Sak V), Lik s s' → s'.dok = s.dok ++ dokI h →
    Velformet s.dok h → Lik (kjoerFra fasit s h) (kjoerFra fasit s' (brevI h))
  | [], _, _, hl, _, _ => hl
  | e :: h, s, s', hl, hd, hv => by
    by_cases hs : s.stengt = none
    · have hs' : s'.stengt = none := by rw [← hl.stengt]; exact hs
      cases e with
      | dokument d =>
        show Lik (kjoerFra fasit (steg fasit s _) h) _
        rw [steg_aapen hs]
        refine dokumentene_foerst h _ s' ⟨hl.1, hl.2, hl.3⟩ ?_ ?_
        · simpa [Sak.dok, dokI] using hd
        · simpa [Sak.dok, Velformet] using hv
      | brev b =>
        show Lik (kjoerFra fasit (steg fasit s _) h) (kjoerFra fasit (steg fasit s' _) (brevI h))
        rw [steg_aapen hs, steg_aapen hs']
        refine dokumentene_foerst h _ _ (stegBrev_lik hl b fun nr hnr => ?_) hd hv.2
        have := hv.1 nr hnr
        rw [hd]
        simp only [finn, List.find?_append]
        cases hf : s.dok.find? fun d => decide (d.nr = nr) with
        | none => simp [finn, hf] at this
        | some d => rfl
      | ordre a dager =>
        show Lik (kjoerFra fasit (steg fasit s _) h) (kjoerFra fasit (steg fasit s' _) (brevI h))
        rw [steg_aapen hs, steg_aapen hs']
        exact dokumentene_foerst h _ _ ⟨hl.1, hl.2, rfl⟩ hd hv
    · have hs' : s'.stengt ≠ none := by rw [← hl.stengt]; exact hs
      have h1 := stengt_uendret hs (e :: h)
      have h2 := stengt_uendret hs' (brevI (e :: h))
      exact ⟨h1.1.trans (hl.1.trans h2.1.symm), h1.2.trans (hl.2.trans h2.2.symm), h1.3.trans (hl.3.trans h2.3.symm)⟩

theorem kjoer_dokumenter (ds : List (Brev V)) : ∀ s : Sak V, s.stengt = none →
    kjoerFra fasit s (ds.map .dokument) = { s with dokumentene := s.dokumentene ++ ds.map (⟨·, s.brevene.length⟩) } := by
  induction ds with
  | nil => intro s _; simp [kjoerFra]
  | cons d ds ih =>
    intro s hs
    show kjoerFra fasit (steg fasit s (.dokument d)) (ds.map .dokument) = _
    rw [steg_aapen hs]
    refine (ih { s with dokumentene := s.dokumentene ++ [⟨d, s.brevene.length⟩] } hs).trans ?_
    simp

theorem bare_brev : ∀ (h : List (Hendelse V)) (s s' : Sak V), Lik s s' → (∀ nr, finn s.dok nr = finn s'.dok nr) →
    dokI h = [] → Lik (kjoerFra fasit s h) (kjoerFra fasit s' h)
  | [], _, _, hl, _, _ => hl
  | e :: h, s, s', hl, hd, hb => by
    by_cases hs : s.stengt = none
    · have hs' : s'.stengt = none := by rw [← hl.stengt]; exact hs
      show Lik (kjoerFra fasit (steg fasit s _) h) (kjoerFra fasit (steg fasit s' _) h)
      rw [steg_aapen hs, steg_aapen hs']
      cases e with
      | dokument d => simp [dokI] at hb
      | brev b => exact bare_brev h _ _ (stegBrev_lik hl b fun nr _ => hd nr) hd hb
      | ordre a dager => exact bare_brev h _ _ ⟨hl.1, hl.2, rfl⟩ hd hb
    · have hs' : s'.stengt ≠ none := by rw [← hl.stengt]; exact hs
      have h1 := stengt_uendret hs (e :: h)
      have h2 := stengt_uendret hs' (e :: h)
      exact ⟨h1.1.trans (hl.1.trans h2.1.symm), h1.2.trans (hl.2.trans h2.2.symm), h1.3.trans (hl.3.trans h2.3.symm)⟩

theorem dokI_brevI : ∀ h : List (Hendelse V), dokI (brevI h) = []
  | [] => rfl
  | .dokument _ :: h => dokI_brevI h
  | .brev _ :: h => dokI_brevI h
  | .ordre .. :: h => dokI_brevI h

theorem likt_nr : ∀ {l : List (Brev V)}, (l.map (·.nr)).Nodup → ∀ {a b}, a ∈ l → b ∈ l → a.nr = b.nr → a = b
  | [], _, _, _, ha, _, _ => absurd ha (by simp)
  | x :: l, hn, a, b, ha, hb, h => by
    simp only [List.map_cons, List.nodup_cons, List.mem_map, not_exists, not_and] at hn
    rcases List.mem_cons.1 ha with rfl | ha <;> rcases List.mem_cons.1 hb with rfl | hb
    · rfl
    · exact absurd h.symm (hn.1 _ hb)
    · exact absurd h (hn.1 _ (by assumption))
    · exact likt_nr hn.2 ha hb h

theorem finn_perm {l l' : List (Brev V)} (hp : l.Perm l') (hn : (l.map (·.nr)).Nodup) (nr : BrevNr) :
    finn l nr = finn l' nr := by
  cases h : finn l nr with
  | none =>
    symm
    simp only [finn, List.find?_eq_none, decide_eq_true_eq] at h ⊢
    exact fun x hx => h x (hp.mem_iff.2 hx)
  | some d =>
    cases h' : finn l' nr with
    | none =>
      simp only [finn, List.find?_eq_none, decide_eq_true_eq] at h'
      exact absurd (by simpa using List.find?_some h) (h' d (hp.mem_iff.1 (List.mem_of_find?_eq_some h)))
    | some d' =>
      have h1 : d.nr = nr := by simpa using List.find?_some h
      have h2 : d'.nr = nr := by simpa using List.find?_some h'
      rw [likt_nr hn (List.mem_of_find?_eq_some h) (hp.mem_iff.2 (List.mem_of_find?_eq_some h')) (h1.trans h2.symm)]

/-- E12: Har to forløp de samme brevene i samme rekkefølge og de samme dokumentene, er utfallet det samme, uansett når
og i hvilken rekkefølge dokumentene er registrert. Et brev må bare komme etter dokumentet det svarer på. -/
theorem E12 (h h' : List (Hendelse V)) (hv : Velformet [] h) (hv' : Velformet [] h') (hb : brevI h = brevI h')
    (hd : (dokI h).Perm (dokI h')) (hn : ((dokI h).map (·.nr)).Nodup) : Lik (kjoer fasit h) (kjoer fasit h') := by
  let t (g : List (Hendelse V)) : Sak V := kjoerFra fasit tom ((dokI g).map .dokument)
  have ht : ∀ g, t g = { tom with dokumentene := (dokI g).map (⟨·, 0⟩) } := fun g => by
    show kjoerFra fasit tom _ = _; rw [kjoer_dokumenter _ _ rfl]; rfl
  have hdok : ∀ g, (t g).dok = dokI g := fun g => by
    rw [ht]; simp only [Sak.dok, List.map_map]
    exact (List.map_congr_left fun x _ => rfl).trans (List.map_id' _)
  have hl : ∀ g, Lik (tom : Sak V) (t g) := fun g => by rw [ht]; exact ⟨rfl, rfl, rfl⟩
  have h1 := dokumentene_foerst h tom (t h) (hl h) (by rw [hdok]; rfl) hv
  have h2 := dokumentene_foerst h' tom (t h') (hl h') (by rw [hdok]; rfl) hv'
  have h3 : Lik (kjoerFra fasit (t h) (brevI h)) (kjoerFra fasit (t h') (brevI h)) := by
    refine bare_brev _ _ _ ?_ (fun nr => by rw [hdok, hdok]; exact finn_perm hd hn nr) (dokI_brevI h)
    rw [ht, ht]; exact ⟨rfl, rfl, rfl⟩
  rw [← hb] at h2
  exact ⟨h1.1.trans (h3.1.trans h2.1.symm), h1.2.trans (h3.2.trans h2.2.symm), h1.3.trans (h3.3.trans h2.3.symm)⟩

/-- E12: Dokumenter som registreres mellom de samme to brevene, har de samme merkene i alle rekkefølger. -/
theorem E12_merkene (s : Sak V) (hs : s.stengt = none) (ds ds' : List (Brev V)) (hd : ds.Perm ds') :
    let a := kjoerFra fasit s (ds.map .dokument)
    let b := kjoerFra fasit s (ds'.map .dokument)
    a.dokumentene.Perm b.dokumentene ∧ ∀ d u e, harMerket fasit a d u e = harMerket fasit b d u e := by
  simp only [kjoer_dokumenter _ s hs]
  exact ⟨(hd.map _).append_left _, fun _ _ _ => rfl⟩

/-! ## Datoen (E9) -/

def Brev.medTid (f : Brev V → Tid) (b : Brev V) : Brev V := { b with tid := f b }
def Hendelse.medTid (f : Brev V → Tid) : Hendelse V → Hendelse V
  | .brev b => .brev (b.medTid f)
  | .dokument d => .dokument (d.medTid f)
  | .ordre a dager => .ordre a dager

/-- E9: Svarer ingen brev på et registrert dokument, betyr ikke datoene noe for utfallet. Alle kan byttes ut. -/
theorem E9_uten_tid (f : Brev V → Tid) (h : List (Hendelse V)) (hr : ∀ b, .brev b ∈ h → b.viserTil = []) :
    (kjoer fasit (h.map (·.medTid f))).kjerne = (kjoer fasit h).kjerne ∧
      (kjoer fasit (h.map (·.medTid f))).stengt = (kjoer fasit h).stengt := by
  suffices ∀ (h : List (Hendelse V)) (s s' : Sak V), (∀ b, .brev b ∈ h → b.viserTil = []) → s'.kjerne = s.kjerne →
      s'.stengt = s.stengt → (kjoerFra fasit s' (h.map (·.medTid f))).kjerne = (kjoerFra fasit s h).kjerne ∧
        (kjoerFra fasit s' (h.map (·.medTid f))).stengt = (kjoerFra fasit s h).stengt from this h tom tom hr rfl rfl
  intro h
  induction h with
  | nil => intro s s' _ h1 h2; exact ⟨h1, h2⟩
  | cons e h ih =>
    intro s s' hr h1 h2
    refine ih (steg fasit s e) (steg fasit s' (e.medTid f)) (fun b hb => hr b (List.mem_cons_of_mem _ hb)) ?_ ?_
    all_goals
      by_cases hs : s.stengt = none
      · have hs' : s'.stengt = none := h2.trans hs
        rw [steg_aapen hs, steg_aapen hs']
        cases e with
        | dokument d => first | exact h1 | exact h2
        | ordre a dager => first | exact h1 | rfl
        | brev b =>
          first
          | exact h2
          | simp only [Hendelse.medTid, stegBrev, h1]
            refine siAlt_likt fun u hu d hd => ?_
            have h3 := hr b (List.mem_cons_self ..)
            have : d ∈ b.viserTil := List.mem_flatMap.2 ⟨u, (mem_egne.1 hu).1, hd⟩
            rw [h3] at this; simp at this
      · rw [steg_stengt hs, steg_stengt (by rw [h2]; exact hs)]; first | exact h1 | exact h2

theorem any_likt {α : Type} {f g : α → Bool} : ∀ {l : List α}, (∀ x ∈ l, f x = g x) → l.any f = l.any g
  | [], _ => rfl
  | x :: l, h => by
    rw [List.any_cons, List.any_cons, h x (List.mem_cons_self ..), any_likt fun y hy => h y (List.mem_cons_of_mem _ hy)]

/-- Reglene når `gaattFra` er `g`. `fasit` er `sammeDagEllerSenere`. -/
def medDato (g : Foran) : Regler := { gaattFra := g }

theorem steg_medDato (g : Foran) {s : Sak V} (hs : s.stengt = none) (h : Hendelse V) :
    steg (medDato g) s h = match h with
      | .brev b => stegBrev (medDato g) s b
      | .dokument d => { s with dokumentene := s.dokumentene ++ [⟨d, s.brevene.length⟩] }
      | .ordre _ dager => { s with stengt := some dager } := by
  unfold steg; rw [hs]; cases h <;> simp [medDato]

theorem stengt_medDato (g : Foran) {s : Sak V} (hs : s.stengt ≠ none) (h : List (Hendelse V)) :
    (kjoerFra (medDato g) s h).kjerne = s.kjerne ∧ (kjoerFra (medDato g) s h).stengt = s.stengt := by
  refine foldl_bevarer (fun t : Sak V => t.kjerne = s.kjerne ∧ t.stengt = s.stengt) ⟨rfl, rfl⟩ fun t e _ ht => ?_
  have : t.stengt.isSome = true := by rw [ht.2]; cases hh : s.stengt <;> simp_all
  unfold steg
  rw [if_pos (by simp [this, medDato])]; exact ht

section
variable (g : Foran) (f : Brev V → Tid)

theorem sagtNyere_medTid {l : List (Brev V)} {d : Brev V} {e : Emne}
    (h : ∀ b ∈ l, b.avsender = d.avsender → g.holder d.tid b.tid = g.holder (f d) (f b)) :
    sagtNyere g (l.map (·.medTid f)) (d.medTid f) e = sagtNyere g l d e := by
  unfold sagtNyere
  rw [List.any_map]
  refine any_likt fun b hb => ?_
  by_cases ha : b.avsender = d.avsender
  · simp [Brev.medTid, ha, h b hb ha]
  · simp [Brev.medTid, ha]

theorem frafaltI_medTid (l : List (Brev V)) (d : Brev V) (e : Emne) :
    frafaltI (l.map (·.medTid f)) (d.medTid f) e = frafaltI l d e := by
  unfold frafaltI; rw [List.any_map]; rfl

theorem registrert_medTid {α : Type} {D l : List (Brev V)}
    (h : ∀ d ∈ D, ∀ b ∈ l, b.avsender = d.avsender → g.holder d.tid b.tid = g.holder (f d) (f b)) (a : Part) (nr : BrevNr)
    (e : Emne) (velg : Utsagn V → Option α) :
    registrert (medDato g) (D.map (·.medTid f)) (l.map (·.medTid f)) a nr e velg = registrert (medDato g) D l a nr e velg := by
  unfold registrert
  rw [List.find?_map]
  have : ((fun d : Brev V => decide (d.nr = nr)) ∘ fun x : Brev V => x.medTid f) = fun d : Brev V => decide (d.nr = nr) := rfl
  rw [this]
  cases hf : D.find? fun d => decide (d.nr = nr) with
  | none => rfl
  | some d =>
    have hg : (medDato g).gaattFra = g := rfl
    simp only [Option.map_some', gjelder, hg, frafaltI_medTid,
      sagtNyere_medTid g f (h d (List.mem_of_find?_eq_some hf))]
    rfl

theorem oppslag_medTid {D l : List (Brev V)}
    (h : ∀ d ∈ D, ∀ b ∈ l, b.avsender = d.avsender → g.holder d.tid b.tid = g.holder (f d) (f b)) :
    oppslag (medDato g) (D.map (·.medTid f)) (l.map (·.medTid f)) = oppslag (medDato g) D l := by
  simp only [oppslag, registrert_medTid g f h]

theorem E9 (h : List (Hendelse V))
    (ht : ∀ d b, .dokument d ∈ h → .brev b ∈ h → b.avsender = d.avsender → g.holder d.tid b.tid = g.holder (f d) (f b)) :
    (kjoer (medDato g) (h.map (·.medTid f))).kjerne = (kjoer (medDato g) h).kjerne ∧
      (kjoer (medDato g) (h.map (·.medTid f))).stengt = (kjoer (medDato g) h).stengt := by
  suffices ∀ (r : List (Hendelse V)) (s s' : Sak V), (∀ e ∈ r, e ∈ h) → s'.kjerne = s.kjerne → s'.stengt = s.stengt →
      s'.brevene = s.brevene.map (·.medTid f) → s'.dok = s.dok.map (·.medTid f) →
      (∀ b ∈ s.brevene, .brev b ∈ h) → (∀ d ∈ s.dok, .dokument d ∈ h) →
      (kjoerFra (medDato g) s' (r.map (·.medTid f))).kjerne = (kjoerFra (medDato g) s r).kjerne ∧
        (kjoerFra (medDato g) s' (r.map (·.medTid f))).stengt = (kjoerFra (medDato g) s r).stengt from
    this h tom tom (fun _ h => h) rfl rfl rfl rfl (by simp [tom]) (by simp [tom, Sak.dok])
  intro r
  induction r with
  | nil => intro s s' _ h1 h2 _ _ _ _; exact ⟨h1, h2⟩
  | cons e r ih =>
    intro s s' hr h1 h2 h3 h4 h5 h6
    have he := hr e (List.mem_cons_self ..)
    have hr' : ∀ e ∈ r, e ∈ h := fun x hx => hr x (List.mem_cons_of_mem _ hx)
    by_cases hs : s.stengt = none
    · have hs' : s'.stengt = none := h2.trans hs
      cases e with
      | dokument d =>
        simp only [List.map_cons, kjoerFra, List.foldl_cons, steg_medDato g hs, steg_medDato g hs', Hendelse.medTid]
        refine ih _ _ hr' h1 h2 h3 ?_ h5 ?_
        · simpa [Sak.dok] using h4
        · intro x hx
          simp only [Sak.dok, List.map_append, List.mem_append, List.map_cons, List.map_nil, List.mem_singleton] at hx
          rcases hx with hx | rfl
          · exact h6 x hx
          · exact he
      | ordre a dager =>
        simp only [List.map_cons, kjoerFra, List.foldl_cons, steg_medDato g hs, steg_medDato g hs', Hendelse.medTid]
        exact ih _ _ hr' h1 rfl h3 h4 h5 h6
      | brev b =>
        simp only [List.map_cons, kjoerFra, List.foldl_cons, steg_medDato g hs, steg_medDato g hs', Hendelse.medTid]
        refine ih _ _ hr' ?_ h2 (by simp [stegBrev, h3]) h4 ?_ h6
        · simp only [stegBrev, h1, h3, h4,
            oppslag_medTid g f fun d hd b' hb' => ht d b' (h6 d hd) (h5 b' hb')]
          rfl
        · intro x hx
          simp only [stegBrev, List.mem_append, List.mem_singleton] at hx
          rcases hx with hx | rfl
          · exact h5 x hx
          · exact he
    · have a := stengt_medDato g hs (e :: r)
      have b := stengt_medDato g (s := s') (by rw [h2]; exact hs) ((e :: r).map (·.medTid f))
      exact ⟨b.1.trans (h1.trans a.1.symm), b.2.trans (h2.trans a.2.symm)⟩
end

/-- E9: Utfallet er det samme med andre datoer når hvert dokument fortsatt er fra samme dag som eller eldre enn de samme
brevene fra den samme parten. -/
theorem E9_datoene (f : Brev V → Tid) (h : List (Hendelse V))
    (ht : ∀ d b, .dokument d ∈ h → .brev b ∈ h → b.avsender = d.avsender → (d.tid ≤ b.tid ↔ f d ≤ f b)) :
    (kjoer fasit (h.map (·.medTid f))).kjerne = (kjoer fasit h).kjerne ∧
      (kjoer fasit (h.map (·.medTid f))).stengt = (kjoer fasit h).stengt :=
  E9 .sammeDagEllerSenere f h fun d b hd hb ha => by simp only [Foran.holder, decide_eq_decide]; exact ht d b hd hb ha

/-- E9: Kan en part bare svare på det den andre har registrert, når den andre ikke har sendt noe brev om det samme, leser
utfallet ingen datoer. -/
theorem E9_uten_dato (f : Brev V → Tid) (h : List (Hendelse V)) :
    (kjoer (medDato .alltid) (h.map (·.medTid f))).kjerne = (kjoer (medDato .alltid) h).kjerne ∧
      (kjoer (medDato .alltid) (h.map (·.medTid f))).stengt = (kjoer (medDato .alltid) h).stengt :=
  E9 .alltid f h fun _ _ _ _ _ => rfl

end Streng
