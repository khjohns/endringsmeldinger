import E5

/-! # E7: Summen har bare sammenfall uten forutsetninger. E11: Etter endringsordren -/

namespace Hovedlinjen
variable {V : Type}

/-- **E7.** Det som er med i summen, er et sammenfall om et beløp, der byggherren har godkjent forholdet,
og ingen innsigelse er åpen eller uavklart. -/
theorem E7 [DecidableEq V] (s : Sak V) (p : Post) (v : V) (h : iSummen fasit s p = some v) :
    (utfall fasit s p).sammenfall = some (.gir (.sum v)) ∧ (utfall fasit s p).forhold = .godkjent ∧
      (utfall fasit s p).aapne = [] ∧ (utfall fasit s p).uavklarte = [] := by
  simp only [iSummen, fasit_summenUtenForutsetninger, Bool.not_true, Bool.or_false] at h
  split at h
  · rename_i hu
    split at h
    · rename_i w hr
      simp only [Option.some.injEq] at h
      subst h
      simp only [Utfall.utenForutsetninger, Bool.and_eq_true, decide_eq_true_eq, List.isEmpty_iff] at hu
      exact ⟨hr, hu.1.1, hu.1.2, hu.2⟩
    · simp at h
  · simp at h

theorem nodup_leggTil (ps qs : List Post) (h : ps.Nodup) : (leggTil ps qs).Nodup := by
  unfold leggTil
  induction qs generalizing ps with
  | nil => exact h
  | cons q qs ih =>
    simp only [List.foldl_cons]
    apply ih
    split
    · exact h
    · rename_i hq
      refine List.pairwise_append.2 ⟨h, by simp, fun a ha b hb => ?_⟩
      have : b = q := by simpa using hb
      subst this
      exact fun h => hq (h ▸ ha)

/-- **E7, hver post én gang.** -/
theorem E7_en_gang (h : List (Brev V)) : (kjoer fasit h).poster.Nodup := by
  induction h using fra_slutten with
  | tom => simp [kjoer, kjoerFra, tom]
  | steg h c ih =>
    rw [kjoer_sist]
    unfold steg
    split
    · exact ih
    · exact nodup_leggTil _ _ ih

/-- **E7, ingen andre.** Er ingen post uten forutsetninger, er summen 0, uansett hva som er krevd og
svart. -/
theorem E7_ingen (s : Sak Nat) (slag : Slag)
    (h : ∀ p ∈ s.poster, p.slag = slag → (utfall fasit s p).utenForutsetninger = false) :
    summen fasit s slag = 0 := by
  have : (s.poster.filter (fun p => decide (p.slag = slag))).filterMap (iSummen fasit s) = [] := by
    rw [List.filterMap_eq_nil_iff]
    intro p hp
    obtain ⟨hp, hsl⟩ := List.mem_filter.1 hp
    simp [iSummen, h p hp (by simpa using hsl)]
  simp [summen, this]

/-- **E11.** Etter en utsendt endringsordre endrer ingen brev utfallet, merkene, summene eller fristen.
De vises for seg. -/
theorem E11 (s : Sak V) (d : Nat) (hs : s.stengt = some d) (h : List (Brev V)) :
    kjoerFra fasit s h = { s with etterEndringsordren := s.etterEndringsordren ++ h } := by
  induction h generalizing s with
  | nil => simp [kjoerFra]
  | cons b h ih =>
    have : steg fasit s b = { s with etterEndringsordren := s.etterEndringsordren ++ [b] } := by
      simp [steg, hs]
    simp only [kjoerFra, List.foldl_cons] at ih ⊢
    rw [this, ih { s with etterEndringsordren := s.etterEndringsordren ++ [b] } hs]
    simp

/-- **E11, fristen.** Fristen er dagene i endringsordren, og 0 til den er sendt. Et registrert dokument
kan ikke være den. -/
theorem E11_fristen (s : Sak V) (b : Brev V) (hs : s.stengt = none) (hb : b.kanal = .registrert) :
    fristen (steg fasit s b) = 0 := by
  simp [fristen, steg_aapen _ _ _ hs, ordreI, Brev.sendt, hb, hs]
  rfl

end Hovedlinjen
