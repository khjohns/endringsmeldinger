import Kilder

/-! # E6: En part endrer ikke det den andre har sagt -/

namespace Hovedlinjen
variable {V : Type}

theorem filter_settInnSortert (f : Innslag V → Bool) (x : Innslag V) (hx : f x = false)
    (l : List (Innslag V)) : (settInnSortert x l).filter f = l.filter f := by
  induction l with
  | nil => simp [settInnSortert, hx]
  | cons y l ih =>
    simp only [settInnSortert]
    split
    · simp [List.filter_cons, hx]
    · simp [List.filter_cons, ih]

theorem filter_settInn (R : Regler) (b : Bool) (f : Innslag V → Bool) (x : Innslag V) (hx : f x = false)
    (l : List (Innslag V)) : (settInn R b l x).filter f = l.filter f := by
  unfold settInn
  split
  · exact filter_settInnSortert f x hx l
  · simp [hx]

theorem filter_foldl_settInn (R : Regler) (b : Bool) (f : Innslag V → Bool) (m : List (Innslag V))
    (hm : ∀ x ∈ m, f x = false) (l : List (Innslag V)) :
    (m.foldl (settInn R b) l).filter f = l.filter f := by
  induction m generalizing l with
  | nil => rfl
  | cons x m ih =>
    simp only [List.foldl_cons]
    rw [ih (fun y hy => hm y (by simp [hy])), filter_settInn _ _ _ _ (hm x (by simp))]

/-- **E6, rekken.** Et brev endrer ikke det den andre parten har i rekken, verken innholdet,
rekkefølgen, datoen eller postene det står ved siden av for. -/
theorem E6 (s : Sak V) (b : Brev V) (q : Part) (hq : q ≠ b.avsender) (e : Emne) :
    ((steg fasit s b).linje e).filter (fra q) = (s.linje e).filter (fra q) := by
  cases hs : s.stengt with
  | some d => simp [steg, hs]
  | none =>
    rw [steg_aapen _ _ _ hs]
    apply filter_foldl_settInn
    intro x hx
    obtain ⟨d, _, hd⟩ := List.mem_filterMap.1 hx
    obtain ⟨u, _, _, hu, _, rfl⟩ := innslagFor_some hd
    simp only [fra, decide_eq_false_iff_not]
    rw [eget hu]
    exact fun h => hq h.symm

/-- Det saken viser fra den andre parten, av hver art, er derfor det samme. -/
theorem E6_vises (s : Sak V) (b : Brev V) (q : Part) (hq : q ≠ b.avsender) (e : Emne) (u : Utsagn V)
    (hu : u.part = q) :
    vises ((steg fasit s b).linje e) u.art = vises (s.linje e) u.art := by
  have : ∀ l : List (Innslag V), l.filter (fun x => decide (x.utsagn.art = u.art)) =
      (l.filter (fra q)).filter (fun x => decide (x.utsagn.art = u.art)) := by
    intro l
    rw [List.filter_filter]
    apply List.filter_congr
    intro x _
    by_cases hx : x.utsagn.art = u.art
    · simp [hx, fra, art_part _ _ hx, hu]
    · simp [hx]
  simp only [vises, siste]
  rw [this, this (s.linje e), E6 s b q hq e]

/-- **E6, merkene.** Et merke for noe den andre parten har sagt, står, unntatt når byggherren svarer på
totalentreprenørens eldre krav. Da er svaret det siste i utfallet. -/
theorem E6_merkene (s : Sak V) (b : Brev V) (m : Merke V) (hm : m ∈ s.merker)
    (hq : m.utsagn.part ≠ b.avsender) :
    m ∈ (steg fasit s b).merker ∨
      ∃ p k sv, m.utsagn = .krever p k ∧ Del.sier (.svarer p sv) ∈ b.deler ∧ sv.paa = m.brev ∧
        b.avsender = .bh := by
  cases hs : s.stengt with
  | some d => left; simpa [steg, hs] using hm
  | none =>
    rcases merket_staar (b := b) hs hm with h | h | h | h
    · exact .inl h
    · exact absurd (avklarer_av h).1 hq
    · obtain ⟨_, _, u, _, _, hu, _, hp⟩ := erstatter_av h
      exact absurd (hp ▸ eget hu) hq
    · exact .inr (besvarer_av h)

/-- **E6, feil avsender.** Et utsagn i et brev fra den andre parten går ikke inn, og får ikke merket. Det
er dokumentasjon (OV-U123 punkt 2). -/
theorem E6_feil_avsender (h : List (Brev V)) (e : Emne) : ∀ x ∈ (kjoer fasit h).linje e,
    ∃ b ∈ h, x.brev = b.nr ∧ x.utsagn.part = b.avsender := by
  intro x hx
  obtain ⟨b, hb, h1, _, _, h2, _⟩ := linje_kilde h e x hx
  exact ⟨b, hb, h1, h2⟩

end Hovedlinjen
