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

/-- **E3.** Et brev som ikke sier noe om posten eller varslene den bygger på, om forholdet eller om et varsel posten bygger på, endrer
ikke utfallet for posten. Det gjelder både brev fra løsningen og registrerte dokumenter. -/
theorem E3 (s : Sak V) (b : Brev V) (p : Post)
    (hp : ∀ u, Del.sier u ∈ b.deler → u.emne ≠ .post p)
    (hf : ∀ u, Del.sier u ∈ b.deler → u.emne ≠ .forholdet)
    (hg : ∀ u, Del.sier u ∈ b.deler → u.emne ≠ .grunnlag p)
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
    · exact linje _ hg
    · intro v hvb
      rw [linje _ (hv v hvb)]

omit [DecidableEq V] in
/-- Svarer byggherren ikke, er henvisningen som før. -/
theorem henvisning_venter (l m : List (Innslag V))
    (hm : ∀ x ∈ m, ∃ p nr vs, x.utsagn = .viserTil p nr vs) :
    (henvisningene fasit (l ++ m)).2 = (henvisningene fasit l).2 := by
  simp only [henvisningene, List.foldl_append]
  generalize l.foldl _ (none, none) = h
  induction m generalizing h with
  | nil => rfl
  | cons x m ih =>
    obtain ⟨p, nr, vs, hx⟩ := hm x (by simp)
    simp only [List.foldl_cons, henvisningssteg, hx, fasit_henvisningenVenter, if_true]
    exact ih (fun y hy => hm y (by simp [hy])) _

/-- **E3, henvisningen (S15).** Viser totalentreprenøren i et brev fra løsningen bare til andre varsler for
kravene, er utfallet uendret for alle postene til byggherren svarer. -/
theorem E3_henvisningen (s : Sak V) (b : Brev V) (hb : b.sendt = true)
    (h : ∀ u, Del.sier u ∈ b.deler → ∃ p nr vs, u = .viserTil p nr vs) (p : Post) :
    utfall fasit (steg fasit s b) p = utfall fasit s p := by
  have emne : ∀ u, Del.sier u ∈ b.deler → ∃ q, u.emne = .grunnlag q := by
    intro u hu; obtain ⟨q, nr, vs, rfl⟩ := h u hu; exact ⟨q, rfl⟩
  have ikke : ∀ e, (∀ q, e ≠ .grunnlag q) → ∀ u, Del.sier u ∈ b.deler → u.emne ≠ e := by
    intro e he u hu hue; obtain ⟨q, hq⟩ := emne u hu; exact he q (hue ▸ hq)
  cases hs : s.stengt with
  | some d => simp [steg, hs]; rfl
  | none =>
    have linje : ∀ e, (∀ q, e ≠ .grunnlag q) → (steg fasit s b).linje e = s.linje e := by
      intro e he
      rw [steg_aapen _ _ _ hs]
      exact nyLinje_uroert _ _ _ _ fun u hu h => absurd h (ikke e he u hu)
    have hst : stilling fasit (steg fasit s b) p = stilling fasit s p :=
      stilling_kongr _ _ _ _ (linje _ (by simp)) fun _ _ _ _ _ => krav_uroert hs (ikke _ (by simp)) _
    have hhe : (henvisningene fasit ((steg fasit s b).linje (.grunnlag p))).2 =
        (henvisningene fasit (s.linje (.grunnlag p))).2 := by
      rw [steg_aapen _ _ _ hs]
      dsimp only
      rw [nyLinje_sist _ _ _ (.inr hb)]
      apply henvisning_venter
      intro x hx
      obtain ⟨d, hd, hx⟩ := List.mem_filterMap.1 hx
      obtain ⟨u, rfl, _, _, _, rfl⟩ := innslagFor_some hx
      exact h u hd
    have hby : bygger fasit (steg fasit s b) p = bygger fasit s p := by
      simp only [bygger, kravetsVarsler, hst, hhe, linje .forholdet (by simp), fasit_bareDetSomBygger,
        if_true]
    simp only [utfall, medStilling, hst, hby, linje .forholdet (by simp),
      fun v => linje (.varsel v) (by simp)]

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
    have ikkeGrunnlag : ∀ u, Del.sier u ∈ b.deler → u.emne ≠ .grunnlag p := by
      intro u hu he; obtain ⟨v, hv⟩ := h u hu; rw [hv] at he; simp at he
    have hst : stilling fasit s' p = stilling fasit s p :=
      stilling_kongr _ _ _ _ (linje _ ikkePost) fun _ _ _ _ _ => krav_uroert hs ikkePost _
    have hfo := linje _ ikkeForhold
    exact ⟨hst, by simp only [utfall, hfo], bygger_kongr _ _ _ hst hfo (linje _ ikkeGrunnlag), fun w hw => by rw [linje _ hw]⟩

/-- **E4, posten bygger ikke på varselet.** Da er hele utfallet uendret. Følger av E3. -/
theorem E4_andre_poster (s : Sak V) (b : Brev V) (p : Post)
    (h : ∀ u, Del.sier u ∈ b.deler → ∃ v, u.emne = .varsel v ∧ v ∉ bygger fasit s p) :
    utfall fasit (steg fasit s b) p = utfall fasit s p := by
  apply E3
  · intro u hu he; obtain ⟨v, hv, _⟩ := h u hu; rw [hv] at he; simp at he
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
