import E2

/-! # E3 og E4: Hver post for seg, og hva en innsigelse rammer -/

namespace Hovedlinjen
variable {V : Type}

theorem kravI_ingen {b : Brev V} {p : Post} (h : ∀ u, Del.sier u ∈ b.deler → u.emne ≠ .post p) :
    kravI fasit b p = none := by
  cases hk : kravI fasit b p with
  | none => rfl
  | some kt => exact absurd rfl (h _ (kravI_some (t := kt.2) (k := kt.1) hk).1)

theorem krav_uroert {s : Sak V} {b : Brev V} {p : Post} (hs : s.stengt = none)
    (h : ∀ u, Del.sier u ∈ b.deler → u.emne ≠ .post p) (nr : BrevNr) :
    (steg fasit s b).krav nr p = s.krav nr p := by
  rw [steg_aapen _ _ _ hs]
  dsimp only
  rw [kravI_ingen h]
  split <;> rfl

variable [DecidableEq V]

/-- **E3.** Et brev som ikke sier noe om posten, om forholdet eller om et varsel posten bygger på, endrer
ikke utfallet for posten. Det gjelder både brev fra løsningen og registrerte dokumenter. -/
theorem E3 (s : Sak V) (b : Brev V) (p : Post)
    (hp : ∀ u, Del.sier u ∈ b.deler → u.emne ≠ .post p)
    (hf : ∀ u, Del.sier u ∈ b.deler → u.emne ≠ .forholdet)
    (hv : ∀ v ∈ bygger fasit s p, ∀ u, Del.sier u ∈ b.deler → u.emne ≠ .varsel v) :
    utfall fasit (steg fasit s b) p = utfall fasit s p := by
  cases hs : s.stengt with
  | some d => simp [steg, hs]; rfl
  | none =>
    have linje : ∀ e, (∀ u, Del.sier u ∈ b.deler → u.emne ≠ e) →
        (steg fasit s b).linje e = s.linje e := by
      intro e he
      rw [steg_aapen _ _ _ hs]
      exact nyLinje_uroert _ _ _ _ fun u hu h => absurd h (he u hu)
    apply utfall_kongr
    · exact stilling_kongr _ _ _ _ (linje _ hp) fun _ _ _ _ _ => krav_uroert hs hp _
    · exact linje _ hf
    · intro v hvb
      rw [linje _ (hv v hvb)]

/-- **E4.** Sier et brev bare noe om varsler, endres verken hva partene har sagt om posten eller
forholdet, og svaret på de andre varslene er som før. Det gjelder også når brevet har flere varsler. -/
theorem E4 (s : Sak V) (b : Brev V) (p : Post)
    (h : ∀ u, Del.sier u ∈ b.deler → ∃ v, u.emne = .varsel v) :
    let s' := steg fasit s b
    (utfall fasit s' p).stilling = (utfall fasit s p).stilling ∧
    (utfall fasit s' p).forhold = (utfall fasit s p).forhold ∧
    bygger fasit s' p = bygger fasit s p ∧
    ∀ w, (∀ u, Del.sier u ∈ b.deler → u.emne ≠ .varsel w) →
      varselstilling (s'.linje (.varsel w)) w p = varselstilling (s.linje (.varsel w)) w p := by
  intro s'
  cases hs : s.stengt with
  | some d =>
    have : s' = { s with etterEndringsordren := s.etterEndringsordren ++ [b] } := by simp [s', steg, hs]
    rw [this]
    exact ⟨rfl, rfl, rfl, fun _ _ => rfl⟩
  | none =>
    have linje : ∀ e, (∀ u, Del.sier u ∈ b.deler → u.emne ≠ e) → s'.linje e = s.linje e := by
      intro e he
      simp only [s', steg_aapen _ _ _ hs]
      exact nyLinje_uroert _ _ _ _ fun u hu h => absurd h (he u hu)
    have ikkePost : ∀ u, Del.sier u ∈ b.deler → u.emne ≠ .post p := by
      intro u hu he; obtain ⟨v, hv⟩ := h u hu; rw [hv] at he; simp at he
    have ikkeForhold : ∀ u, Del.sier u ∈ b.deler → u.emne ≠ .forholdet := by
      intro u hu he; obtain ⟨v, hv⟩ := h u hu; rw [hv] at he; simp at he
    have hst : stilling fasit s' p = stilling fasit s p :=
      stilling_kongr _ _ _ _ (linje _ ikkePost) fun _ _ _ _ _ => krav_uroert hs ikkePost _
    have hfo := linje _ ikkeForhold
    exact ⟨hst, by simp only [utfall, hfo], bygger_kongr _ _ _ hst hfo, fun w hw => by rw [linje _ hw]⟩

/-- **E4, posten bygger ikke på varselet.** Da er hele utfallet uendret. Følger av E3. -/
theorem E4_andre_poster (s : Sak V) (b : Brev V) (p : Post)
    (h : ∀ u, Del.sier u ∈ b.deler → ∃ v, u.emne = .varsel v ∧ v ∉ bygger fasit s p) :
    utfall fasit (steg fasit s b) p = utfall fasit s p := by
  apply E3
  · intro u hu he; obtain ⟨v, hv, _⟩ := h u hu; rw [hv] at he; simp at he
  · intro u hu he; obtain ⟨v, hv, _⟩ := h u hu; rw [hv] at he; simp at he
  · intro w hw u hu he
    obtain ⟨v, hv, hn⟩ := h u hu
    rw [hv] at he
    exact hn (by cases he; exact hw)

/-- **E4, åpne innsigelser.** En åpen innsigelse i utfallet er alltid mot et varsel posten bygger på. -/
theorem E4_aapne (s : Sak V) (p : Post) : ∀ v ∈ (utfall fasit s p).aapne, v ∈ bygger fasit s p :=
  fun _ hv => (List.mem_filter.1 hv).1

end Hovedlinjen
