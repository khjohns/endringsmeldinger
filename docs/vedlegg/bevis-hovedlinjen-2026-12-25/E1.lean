import Grunnlag

/-! # E1: Et eldre dokument endrer ikke utfallet -/

namespace Hovedlinjen
variable {V : Type} [DecidableEq V]

/-- Noen har sagt noe om emnet som dokumentet ikke er sikkert nyere enn, uansett hva det sier. -/
def NoeNyere (s : Sak V) (e : Emne) (b : Brev V) : Prop :=
  ∃ x, (s.linje e).getLast? = some x ∧ x.tid.eldre ⟨b.tid, 2⟩ = false

omit [DecidableEq V] in
theorem ikke_nyere {s : Sak V} {e : Emne} {b : Brev V} (h : NoeNyere s e b) (u : Utsagn V) :
    nyereEnnSiste fasit (s.linje e) (b.paa u) = false := by
  obtain ⟨x, hx, ht⟩ := h
  have ht : x.tid.eldre (b.paa u) = false := ikke_eldre_lavere (rang_le u) ht
  simp [nyereEnnSiste, hx, ht]

omit [DecidableEq V] in
theorem gaarIkkeInn {s : Sak V} {b : Brev V} {u : Utsagn V} (hr : b.kanal = .registrert)
    (hst : s.startet = true) (h : NoeNyere s u.emne b) : gaarInn fasit s b u = false := by
  simp [gaarInn, Brev.sendt, hr, hst, ikke_nyere h u]

omit [DecidableEq V] in
theorem linje_eldre {s : Sak V} {b : Brev V} {e : Emne} (hr : b.kanal = .registrert)
    (hst : s.startet = true) (h : NoeNyere s e b) : nyLinje fasit s b e = s.linje e := by
  apply nyLinje_uroert
  intro u _ he _
  subst he
  exact gaarIkkeInn hr hst h

omit [DecidableEq V] in
/-- Et utsagn om et varsel posten bygger på, står ved siden av for posten når dokumentet ikke er sikkert
nyere enn det siste om posten. -/
theorem varselrekken_eldre {s : Sak V} {b : Brev V} {p : Post} {v : Varsel}
    (hr : b.kanal = .registrert) (hst : s.startet = true) (h : NoeNyere s (.post p) b)
    (hv : v ∈ bygger fasit s p) :
    (nyLinje fasit s b (.varsel v)).filter (fun x => !x.unntatt p) =
      (s.linje (.varsel v)).filter (fun x => !x.unntatt p) := by
  rw [nyLinje_sist s b _ (.inl hst), List.filter_append]
  have : (b.deler.filterMap (innslagFor fasit s b (.varsel v))).filter (fun x => !x.unntatt p) = [] := by
    rw [List.filter_eq_nil_iff]
    intro y hy
    obtain ⟨d, _, hd⟩ := List.mem_filterMap.1 hy
    obtain ⟨u, _, he, _, _, rfl⟩ := innslagFor_some hd
    have hn := ikke_nyere h u
    simp [unntattFor, he, Brev.sendt, hr, hst, hv, hn]
  rw [this, List.append_nil]

/-- **E1.** Et dokument som registreres etter at det første brevet er sendt fra løsningen, og som ikke er
sikkert nyere enn det siste om posten, endrer ikke utfallet for posten. Det gjelder også når dokumentet
sier noe om andre poster eller om varslene posten bygger på. Unntaket er forholdet: Dokumentet må ikke
si noe nytt om det. -/
theorem E1 (s : Sak V) (b : Brev V) (p : Post)
    (hr : b.kanal = .registrert) (hst : s.startet = true) (hnr : NyttNummer s b p)
    (hn : NoeNyere s (.post p) b)
    (hf : (∀ u, Del.sier u ∈ b.deler → u.emne ≠ .forholdet) ∨ NoeNyere s .forholdet b) :
    utfall fasit (steg fasit s b) p = utfall fasit s p := by
  cases hs : s.stengt with
  | some d => simp [steg, hs]; rfl
  | none =>
    have hlf : (steg fasit s b).linje .forholdet = s.linje .forholdet := by
      rw [steg_aapen _ _ _ hs]
      cases hf with
      | inl h => exact nyLinje_uroert _ _ _ _ (fun u hu he => absurd he (h u hu))
      | inr h => exact linje_eldre hr hst h
    have hlp : (steg fasit s b).linje (.post p) = s.linje (.post p) := by
      rw [steg_aapen _ _ _ hs]; exact linje_eldre hr hst hn
    apply utfall_kongr
    · exact stilling_kongr _ _ _ _ hlp fun x hx q sv hu => krav_steg _ _ _ _ _ hs (hnr x hx q sv hu)
    · exact hlf
    · rw [steg_aapen _ _ _ hs]
      apply nyLinje_uroert
      intro u _ he _
      simp [gaarInn, Brev.sendt, hr, hst, nyereOmPosten, he, ikke_nyere hn u]
    · intro v hv
      apply varselstilling_kongr
      rw [steg_aapen _ _ _ hs]
      exact varselrekken_eldre hr hst hn hv

/-- Det som bygger på utfallet, er heller ikke endret. -/
theorem E1_summen (s : Sak V) (b : Brev V) (p : Post)
    (hr : b.kanal = .registrert) (hst : s.startet = true) (hnr : NyttNummer s b p)
    (hn : NoeNyere s (.post p) b)
    (hf : (∀ u, Del.sier u ∈ b.deler → u.emne ≠ .forholdet) ∨ NoeNyere s .forholdet b) :
    iSummen fasit (steg fasit s b) p = iSummen fasit s p := by
  simp only [iSummen, E1 s b p hr hst hnr hn hf]

end Hovedlinjen
