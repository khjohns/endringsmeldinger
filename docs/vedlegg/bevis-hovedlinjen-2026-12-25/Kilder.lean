import E2

/-! # Alt saken viser, kommer fra et brev fra riktig part -/

namespace Hovedlinjen
variable {V : Type}

theorem linje_steg_av {s : Sak V} {b : Brev V} {e : Emne} {x : Innslag V}
    (h : x ∈ (steg fasit s b).linje e) :
    x ∈ s.linje e ∨ (s.stengt = none ∧ ∃ u, Del.sier u ∈ b.deler ∧ u.emne = e ∧ u.part = b.avsender ∧
      gaarInn fasit s b u = true ∧ x = ⟨b.nr, b.paa u, u, unntattFor fasit s b u⟩) := by
  cases hs : s.stengt with
  | some d => left; simpa [steg, hs] using h
  | none =>
    rw [steg_aapen _ _ _ hs] at h
    rcases (mem_nyLinje ..).1 h with ⟨d, hd, hx⟩ | h
    · obtain ⟨u, rfl, he, hu, hg, hx⟩ := innslagFor_some hx
      exact .inr ⟨rfl, u, hd, he, eget hu, hg, hx⟩
    · exact .inl h

/-- Hvert utsagn i rekken står i et brev fra den parten det hører til. -/
theorem linje_kilde (h : List (Brev V)) : ∀ e, ∀ x ∈ (kjoer fasit h).linje e,
    ∃ b ∈ h, x.brev = b.nr ∧ x.tid = b.paa x.utsagn ∧ Del.sier x.utsagn ∈ b.deler ∧
      x.utsagn.part = b.avsender ∧ x.utsagn.emne = e := by
  induction h using fra_slutten with
  | tom => intro e x hx; simp [kjoer, kjoerFra, tom] at hx
  | steg h c ih =>
    intro e x hx
    rw [kjoer_sist] at hx
    rcases linje_steg_av hx with hx | ⟨_, u, hu, he, hp, _, rfl⟩
    · obtain ⟨b, hb, r⟩ := ih e x hx
      exact ⟨b, by simp [hb], r⟩
    · exact ⟨c, by simp, rfl, rfl, hu, hp, he⟩

theorem krav_kilde (h : List (Brev V)) : ∀ nr p k t, (kjoer fasit h).krav nr p = some (k, t) →
    ∃ b ∈ h, b.nr = nr ∧ b.avsender = .te ∧ Del.sier (.krever p k) ∈ b.deler := by
  induction h using fra_slutten with
  | tom => intro nr p k t hk; simp [kjoer, kjoerFra, tom] at hk
  | steg h c ih =>
    intro nr p k t hk
    have gammelt : (kjoer fasit h).krav nr p = some (k, t) →
        ∃ b ∈ h ++ [c], b.nr = nr ∧ b.avsender = .te ∧ Del.sier (.krever p k) ∈ b.deler := by
      intro hk
      obtain ⟨b, hb, r⟩ := ih nr p k t hk
      exact ⟨b, by simp [hb], r⟩
    rw [kjoer_sist] at hk
    cases hs : (kjoer fasit h).stengt with
    | some d => exact gammelt (by simpa [steg, hs] using hk)
    | none =>
      rw [steg_aapen _ _ _ hs] at hk
      dsimp only at hk
      split at hk
      · rename_i hn
        subst hn
        cases hki : kravI fasit c p with
        | none => rw [hki] at hk; exact gammelt (by simpa using hk)
        | some kt =>
          rw [hki] at hk
          have hk : some kt = some (k, t) := hk
          obtain rfl := Option.some.inj hk
          obtain ⟨hd, hu, _⟩ := kravI_some hki
          exact ⟨c, by simp, rfl, (eget hu).symm, hd⟩
      · exact gammelt hk

theorem mem_leggTil (ps qs : List Post) (p : Post) : p ∈ leggTil ps qs ↔ p ∈ ps ∨ p ∈ qs := by
  unfold leggTil
  induction qs generalizing ps with
  | nil => simp
  | cons q qs ih =>
    simp only [List.foldl_cons, ih, List.mem_cons]
    split
    · rename_i hq
      constructor
      · rintro (h | h) <;> simp [h]
      · rintro (h | rfl | h) <;> simp [*]
    · simp only [List.mem_append, List.mem_singleton, or_assoc]

theorem poster_steg (s : Sak V) (b : Brev V) (p : Post) (h : p ∈ s.poster) :
    p ∈ (steg fasit s b).poster := by
  unfold steg; split
  · exact h
  · exact (mem_leggTil ..).2 (.inl h)

/-- Hver post noen har sagt noe om, er med i saken. -/
theorem poster_med (h : List (Brev V)) (p : Post) : ∀ x ∈ (kjoer fasit h).linje (.post p),
    p ∈ (kjoer fasit h).poster := by
  induction h using fra_slutten with
  | tom => intro x hx; simp [kjoer, kjoerFra, tom] at hx
  | steg h c ih =>
    intro x hx
    rw [kjoer_sist] at hx ⊢
    rcases linje_steg_av hx with hx | ⟨hs, u, hu, he, _, _, rfl⟩
    · exact poster_steg _ _ _ (ih x hx)
    · rw [steg_aapen _ _ _ hs]
      refine (mem_leggTil ..).2 (.inr (List.mem_filterMap.2 ⟨_, hu, ?_⟩))
      simp [he]

theorem stilling_kravet_med {R : Regler} {s : Sak V} {p : Post} {k : BrevNr × Krav V}
    (h : (stilling R s p).kravet = some k) : ∃ x, x ∈ s.linje (.post p) := by
  cases hl : (s.linje (.post p)).getLast? with
  | none => simp [stilling, hl, Stilling.kravet] at h
  | some x => exact ⟨x, mem_av_siste hl⟩

theorem bygger_med {s : Sak V} {p : Post} {v : Varsel} (h : v ∈ bygger fasit s p) :
    ∃ x, x ∈ s.linje (.post p) := by
  unfold bygger at h
  split at h
  · rename_i k hk; exact stilling_kravet_med hk
  · simp at h

/-- **E2, for hver post.** Står et utsagn om et varsel ved siden av for en post, har det merket for den
posten, eller så er det avklart eller erstattet av den som sa det. -/
theorem E2_for_posten (h : List (Brev V)) : ∀ v, ∀ x ∈ (kjoer fasit h).linje (.varsel v), ∀ p,
    x.unntatt p = true →
    (∃ m ∈ (kjoer fasit h).merker, m.brev = x.brev ∧ m.utsagn = x.utsagn ∧ p ∈ m.poster) ∨
    (∃ b ∈ h, b.avsender = x.utsagn.part ∧ Del.avklarer x.brev ∈ b.deler) ∨
    (x.utsagn.erInnsigelse = false ∧ ∃ y ∈ (kjoer fasit h).linje (.varsel v),
      y.utsagn.part = x.utsagn.part ∧ ∃ b ∈ h, y.brev = b.nr ∧ (b.sendt = true ∨ x.tid.tid.eldre b.tid = true)) := by
  -- tidspunktet i merket må følge med i induksjonen
  suffices H : ∀ v, ∀ x ∈ (kjoer fasit h).linje (.varsel v), ∀ p, x.unntatt p = true →
      (∃ m ∈ (kjoer fasit h).merker, (m.brev = x.brev ∧ m.tid = x.tid.tid) ∧ m.utsagn = x.utsagn ∧ p ∈ m.poster) ∨
      (∃ b ∈ h, b.avsender = x.utsagn.part ∧ Del.avklarer x.brev ∈ b.deler) ∨
      (x.utsagn.erInnsigelse = false ∧ ∃ y ∈ (kjoer fasit h).linje (.varsel v),
        y.utsagn.part = x.utsagn.part ∧ ∃ b ∈ h, y.brev = b.nr ∧ (b.sendt = true ∨ x.tid.tid.eldre b.tid = true)) by
    intro v x hx p hp
    refine (H v x hx p hp).imp ?_ id
    rintro ⟨m, hm, hn, r⟩; exact ⟨m, hm, hn.1, r⟩
  induction h using fra_slutten with
  | tom => intro v x hx; simp [kjoer, kjoerFra, tom] at hx
  | steg h c ih =>
    intro v x hx p hp
    rw [kjoer_sist] at hx ⊢
    rcases linje_steg_av hx with hx | ⟨hs, u, hu, he, hpart, hg, rfl⟩
    · obtain ⟨_, _, _, _, _, _, hemne⟩ := linje_kilde h _ x hx
      rcases ih v x hx p hp with ⟨m, hm, ⟨hn, ht⟩, hmu, hmp⟩ | ⟨b, hb, r⟩ | ⟨hi, y, hy, hyp, b, hb, r⟩
      · cases hs : (kjoer fasit h).stengt with
        | some d => exact .inl ⟨m, by simpa [steg, hs] using hm, ⟨hn, ht⟩, hmu, hmp⟩
        | none =>
          rcases merket_staar (b := c) hs hm with h1 | h1 | h1 | h1
          · exact .inl ⟨m, h1, ⟨hn, ht⟩, hmu, hmp⟩
          · obtain ⟨hpa, hd⟩ := avklarer_av h1
            exact .inr (.inl ⟨c, by simp, by rw [← hpa, hmu], hn ▸ hd⟩)
          · obtain ⟨hi, ht', u', hd, he', heg, hg, hpa⟩ := erstatter_av h1
            refine .inr (.inr ⟨hmu ▸ hi, ⟨c.nr, c.paa u', u', unntattFor fasit (kjoer fasit h) c u'⟩, ?_,
              by rw [← hmu]; exact hpa, c, by simp, rfl, by rw [← ht]; exact ht'⟩)
            rw [steg_aapen _ _ _ hs]
            refine (mem_nyLinje ..).2 (.inl ⟨_, hd, ?_⟩)
            simp [innslagFor, he', hmu, hemne, heg, hg]
          · obtain ⟨q, k, sv, hm', _⟩ := besvarer_av h1
            rw [← hmu, hm'] at hemne
            simp [Utsagn.emne] at hemne
      · exact .inr (.inl ⟨b, by simp [hb], r⟩)
      · exact .inr (.inr ⟨hi, y, linje_vokser _ _ _ _ hy, hyp, b, by simp [hb], r⟩)
    · left
      dsimp only at hp
      have hmed : p ∈ (kjoer fasit h).poster := by
        have hp' := hp
        simp only [unntattFor, he, Bool.and_eq_true, decide_eq_true_eq] at hp'
        obtain ⟨y, hy⟩ := bygger_med hp'.1.2
        exact poster_med h p y hy
      have hpf : p ∈ (kjoer fasit h).poster.filter (unntattFor fasit (kjoer fasit h) c u) :=
        List.mem_filter.2 ⟨hmed, hp⟩
      refine ⟨⟨c.nr, c.tid, u, (kjoer fasit h).poster.filter (unntattFor fasit (kjoer fasit h) c u)⟩,
        ?_, ⟨rfl, rfl⟩, rfl, hpf⟩
      rw [steg_aapen _ _ _ hs]
      simp only [nyeMerker, List.mem_append]
      refine .inr (List.mem_filterMap.2 ⟨_, hu, ?_⟩)
      have heg : egetUtsagn fasit c u = true := by simp [egetUtsagn, hpart]
      cases hl : (kjoer fasit h).poster.filter (unntattFor fasit (kjoer fasit h) c u) with
      | nil => rw [hl] at hpf; simp at hpf
      | cons q qs => simp [merkeFor, heg, hg, hl]

end Hovedlinjen
