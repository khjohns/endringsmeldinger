import Kilder

/-! # E5: Sammenfall krever at begge har sagt noe -/

namespace Hovedlinjen
variable {V : Type}

/-- Et svar i utfallet står i rekken, og gjelder kravet det viser til. -/
theorem svaret_i_stillingen {s : Sak V} {p : Post} {nr : BrevNr} {k : Krav V} {sv : Svar V}
    (h : stilling fasit s p = .besvart nr k sv ∨ ∃ t, stilling fasit s p = .godtatt nr k sv t) :
    nr = sv.paa ∧ (∃ t, s.krav sv.paa p = some (k, t)) ∧
      ∃ x ∈ s.linje (.post p), ∃ q, x.utsagn = .svarer q sv := by
  have ubesvart : ∀ l : List (Innslag V), (ubesvartKrav l ≠ .besvart nr k sv) ∧
      ∀ t, ubesvartKrav l ≠ .godtatt nr k sv t := by
    intro l; unfold ubesvartKrav; split <;> simp
  unfold stilling at h
  dsimp only at h
  split at h
  · simp at h
  · rename_i x hx
    split at h
    · simp at h
    · rename_i q t hu
      split at h
      · rename_i a b c q' sv' d hs
        split at h
        · rename_i k' t' hk
          simp only [reduceCtorEq, Stilling.godtatt.injEq, false_or] at h
          obtain ⟨_, rfl, rfl, rfl, _⟩ := h
          exact ⟨rfl, ⟨_, hk⟩, _, (siste_mem hs).1, _, rfl⟩
        · simp at h
      · simp only [fasit_godtaKreverSvar, if_true] at h
        rcases h with h | ⟨t, h⟩
        · exact absurd h (ubesvart _).1
        · exact absurd h ((ubesvart _).2 t)
    · rename_i q sv' hu
      split at h
      · simp at h
      · unfold stillingEtterSvar at h
        dsimp only at h
        split at h
        · simp at h
        · rename_i k' t' _ hk
          simp only [Stilling.besvart.injEq, reduceCtorEq, exists_false, or_false] at h
          obtain ⟨rfl, rfl, rfl⟩ := h
          exact ⟨rfl, ⟨_, hk⟩, x, mem_av_siste hx, q, hu⟩
        · rcases h with h | ⟨t, h⟩
          · exact absurd h (ubesvart _).1
          · exact absurd h ((ubesvart _).2 t)
        · rename_i y k' t' hk
          split at h
          · simp only [fasit_svaretGjelderVersjonen, if_true] at h
            rcases h with h | ⟨t, h⟩
            · exact absurd h (ubesvart _).1
            · exact absurd h ((ubesvart _).2 t)
          · simp only [Stilling.besvart.injEq, reduceCtorEq, exists_false, or_false] at h
            obtain ⟨rfl, rfl, rfl⟩ := h
            exact ⟨rfl, ⟨_, hk⟩, x, mem_av_siste hx, q, hu⟩
    · rcases h with h | ⟨t, h⟩
      · exact absurd h (ubesvart _).1
      · exact absurd h ((ubesvart _).2 t)

/-- Er svaret godtatt, står godtakelsen i rekken. -/
theorem godtakelsen_i_stillingen {s : Sak V} {p : Post} {nr : BrevNr} {k : Krav V} {sv : Svar V} {t}
    (h : stilling fasit s p = .godtatt nr k sv t) :
    ∃ x ∈ s.linje (.post p), ∃ q, x.utsagn = .godtar q t := by
  have ubesvart : ∀ l : List (Innslag V), ∀ t, ubesvartKrav l ≠ .godtatt nr k sv t := by
    intro l; unfold ubesvartKrav; split <;> simp
  unfold stilling at h
  dsimp only at h
  split at h
  · simp at h
  · rename_i x hx
    split at h
    · simp at h
    · rename_i q t' hu
      split at h
      · split at h
        · simp only [Stilling.godtatt.injEq] at h
          obtain ⟨_, _, _, rfl⟩ := h
          exact ⟨x, mem_av_siste hx, q, hu⟩
        · simp at h
      · simp only [fasit_godtaKreverSvar, if_true] at h
        exact absurd h (ubesvart _ _)
    · split at h
      · simp at h
      · unfold stillingEtterSvar at h
        dsimp only at h
        split at h
        · simp at h
        · simp at h
        · exact absurd h (ubesvart _ _)
        · split at h
          · simp only [fasit_svaretGjelderVersjonen, if_true] at h
            exact absurd h (ubesvart _ _)
          · simp at h
    · exact absurd h (ubesvart _ _)

/-- Er innsigelsen godtatt, står både innsigelsen og godtakelsen i rekken for varselet. -/
theorem godtatt_innsigelse {l : List (Innslag V)} {v : Varsel} {p : Post}
    (h : varselstilling l v p = .godtatt) :
    (∃ x ∈ l, ∃ w g, x.utsagn = .innsigelse w g) ∧ ∃ x ∈ l, ∃ w, x.utsagn = .godtarInnsigelsen w := by
  unfold varselstilling at h
  dsimp only at h
  split at h
  · simp at h
  · split at h
    · rename_i a b w g d hs
      have h1 := (List.mem_filter.1 (siste_mem hs).1).1
      split at h
      · simp at h
      · simp at h
      · split at h
        · rename_i a' b' w' d' hs'
          exact ⟨⟨_, h1, _, _, rfl⟩, _, (List.mem_filter.1 (mem_av_siste hs')).1, _, rfl⟩
        · simp at h
    · simp at h

variable [DecidableEq V]

/-- **E5.** Er det sammenfall om en post, har begge parter sagt det i hvert sitt brev:
* et beløp: Totalentreprenøren har krevd posten, og byggherren har i et svar på nettopp det kravet
  oppgitt beløpet for det tilfellet som gjelder. Beløpet er enten det som var krevd, eller
  totalentreprenøren har godtatt svaret for det tilfellet.
* tapt: Byggherren har gjort innsigelse mot et varsel posten bygger på, etter en bestemmelse som gir tap,
  og totalentreprenøren har godtatt innsigelsen. -/
theorem E5 (h : List (Brev V)) (p : Post) (r : Resultat V)
    (hr : (utfall fasit (kjoer fasit h) p).sammenfall = some r) :
    (∃ o k sv, r = .gir o ∧
      (∃ b ∈ h, b.avsender = .te ∧ b.nr = sv.paa ∧ Del.sier (.krever p k) ∈ b.deler) ∧
      (∃ b ∈ h, b.avsender = .bh ∧ Del.sier (.svarer p sv) ∈ b.deler) ∧
      sv.finn (utfall fasit (kjoer fasit h) p).godtatte = some o ∧
      (k.oppgjoer = o ∨ ∃ b ∈ h, b.avsender = .te ∧ ∃ t, Del.sier (.godtar p t) ∈ b.deler ∧
        ∃ g ∈ t, sammeVarsler g (utfall fasit (kjoer fasit h) p).godtatte = true)) ∨
    (r = .tapt ∧ ∃ v ∈ bygger fasit (kjoer fasit h) p, v.punkt.foelge = .tapt ∧
      (∃ b ∈ h, b.avsender = .bh ∧ ∃ g, Del.sier (.innsigelse v g) ∈ b.deler) ∧
      (∃ b ∈ h, b.avsender = .te ∧ Del.sier (.godtarInnsigelsen v) ∈ b.deler)) := by
  have fraSvaret : ∀ {nr k sv}, (stilling fasit (kjoer fasit h) p = .besvart nr k sv ∨
      ∃ t, stilling fasit (kjoer fasit h) p = .godtatt nr k sv t) →
      (∃ b ∈ h, b.avsender = .te ∧ b.nr = sv.paa ∧ Del.sier (.krever p k) ∈ b.deler) ∧
      (∃ b ∈ h, b.avsender = .bh ∧ Del.sier (.svarer p sv) ∈ b.deler) := by
    intro nr k sv hst
    obtain ⟨_, ⟨t, hk⟩, x, hx, q, hu⟩ := svaret_i_stillingen hst
    obtain ⟨b, hb, h1, h2, h3⟩ := krav_kilde h _ _ _ _ hk
    obtain ⟨b', hb', _, _, hd, hp, he⟩ := linje_kilde h _ x hx
    rw [hu] at hd hp he
    simp only [Utsagn.emne, Emne.post.injEq] at he
    subst he
    exact ⟨⟨b, hb, h2, h1, h3⟩, ⟨b', hb', hp.symm, hd⟩⟩
  simp only [utfall] at hr ⊢
  unfold sammenfallet at hr
  split at hr
  · rename_i ht
    right
    refine ⟨(Option.some.inj hr).symm, ?_⟩
    simp only [erTapt, List.any_eq_true, Bool.and_eq_true, decide_eq_true_eq] at ht
    obtain ⟨v, hv, hf, _⟩ := ht
    obtain ⟨hvb, hvg⟩ := List.mem_filter.1 hv
    simp only [decide_eq_true_eq] at hvg
    refine ⟨v, hvb, hf, ?_⟩
    obtain ⟨⟨x, hx, w, g, hxu⟩, y, hy, w', hyu⟩ := godtatt_innsigelse hvg
    obtain ⟨b, hb, _, _, hd, hp, he⟩ := linje_kilde h _ x hx
    obtain ⟨b', hb', _, _, hd', hp', he'⟩ := linje_kilde h _ y hy
    rw [hxu] at hd hp he
    rw [hyu] at hd' hp' he'
    simp only [Utsagn.emne, Emne.varsel.injEq] at he he'
    subst he he'
    exact ⟨⟨b, hb, hp.symm, g, hd⟩, ⟨b', hb', hp'.symm, hd'⟩⟩
  · left
    split at hr
    · rename_i nr k sv hst
      split at hr
      · rename_i hf
        obtain ⟨h1, h2⟩ := fraSvaret (.inl hst)
        exact ⟨k.oppgjoer, k, sv, (Option.some.inj hr).symm, h1, h2, hf, .inl rfl⟩
      · simp at hr
    · rename_i nr k sv t hst
      split at hr
      · rename_i ht
        simp only [Option.map_eq_some'] at hr
        obtain ⟨o, hf, rfl⟩ := hr
        obtain ⟨h1, h2⟩ := fraSvaret (.inr ⟨t, hst⟩)
        refine ⟨o, k, sv, rfl, h1, h2, hf, .inr ?_⟩
        obtain ⟨x, hx, q, hu⟩ := godtakelsen_i_stillingen hst
        obtain ⟨b, hb, _, _, hd, hp, he⟩ := linje_kilde h _ x hx
        rw [hu] at hd hp he
        simp only [Utsagn.emne, Emne.post.injEq] at he
        subst he
        exact ⟨b, hb, hp.symm, t, hd, List.any_eq_true.1 ht⟩
      · simp at hr
    · simp at hr

/-- **E5, ubesvart.** Et ubesvart krav er verken sammenfall eller med i summen, så lenge
totalentreprenøren ikke har godtatt en innsigelse. Det er ikke 0 kr eller 0 dager. -/
theorem E5_ubesvart (s : Sak V) (p : Post) (nr : BrevNr) (k : Krav V)
    (hst : (utfall fasit s p).stilling = .ubesvart nr k) (hg : (utfall fasit s p).godtatte = []) :
    (utfall fasit s p).sammenfall = none ∧ iSummen fasit s p = none := by
  have : (utfall fasit s p).sammenfall = none := by
    simp only [utfall] at hst hg ⊢
    simp [sammenfallet, hst, hg, erTapt]
  refine ⟨this, ?_⟩
  simp [iSummen, this]

/-- **E5, taushet.** Har byggherren verken svart på posten eller gjort innsigelse mot et varsel, er det
ikke sammenfall. -/
theorem E5_taushet (h : List (Brev V)) (p : Post)
    (h1 : ∀ b ∈ h, b.avsender = .bh → ∀ sv, Del.sier (.svarer p sv) ∉ b.deler)
    (h2 : ∀ b ∈ h, b.avsender = .bh → ∀ v g, Del.sier (.innsigelse v g) ∉ b.deler) :
    (utfall fasit (kjoer fasit h) p).sammenfall = none := by
  cases hr : (utfall fasit (kjoer fasit h) p).sammenfall with
  | none => rfl
  | some r =>
    rcases E5 h p r hr with ⟨o, k, sv, _, _, ⟨b, hb, ha, hd⟩, _⟩ | ⟨_, v, _, _, ⟨b, hb, ha, g, hd⟩, _⟩
    · exact absurd hd (h1 b hb ha sv)
    · exact absurd hd (h2 b hb ha v g)

end Hovedlinjen
