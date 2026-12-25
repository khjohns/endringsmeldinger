import Modell

/-! # E1, E3, E4, E11, 21 B, frafallet og trekket: hva ett brev kan endre -/

namespace Standpunkt
variable {V : Type}

/-! ## Reglene i fasiten -/

section
variable (a : Bool)
@[simp] theorem f01 : (fasit a).bareBrevVirker = true := rfl
@[simp] theorem f02 : (fasit a).papirordrenVirker = true := rfl
@[simp] theorem f03 : (fasit a).ordrenStenger = true := rfl
@[simp] theorem f04 : (fasit a).ugyldigAvvises = true := rfl
@[simp] theorem f05 : (fasit a).bareEgneUtsagn = true := rfl
@[simp] theorem f06 : (fasit a).motstridAvvises = true := rfl
@[simp] theorem f07 : (fasit a).samtidig = true := rfl
@[simp] theorem f08 : (fasit a).bareDetSomGjelder = true := rfl
@[simp] theorem f09 : (fasit a).svaretGjelderVersjonen = true := rfl
@[simp] theorem f10 : (fasit a).nyesteKravStaar = true := rfl
@[simp] theorem f11 : (fasit a).bareSisteSvar = true := rfl
@[simp] theorem f12 : (fasit a).nyttSvarMaaGodtas = true := rfl
@[simp] theorem f13 : (fasit a).innsigelsenFoelgerBeloepet = true := rfl
@[simp] theorem f14 : (fasit a).innsigelsenErForutsetning = true := rfl
@[simp] theorem f15 : (fasit a).hindringenErForutsetning = true := rfl
@[simp] theorem f16 : (fasit a).forholdetErForutsetning = true := rfl
@[simp] theorem f17 : (fasit a).andreErUendret = true := rfl
@[simp] theorem f18 : (fasit a).nyeMaaAvklares = true := rfl
@[simp] theorem f19 : (fasit a).henvisningenVenter = true := rfl
@[simp] theorem f20 : (fasit a).grunnenMaaSies = true := rfl
@[simp] theorem f21 : (fasit a).innsigelseMedSvar = true := rfl
@[simp] theorem f22 : (fasit a).frafallAlene = a := rfl
@[simp] theorem f23 : (fasit a).taptKreverSvar = true := rfl
@[simp] theorem f24 : (fasit a).annetVarselKanBrukes = true := rfl
@[simp] theorem f25 : (fasit a).formenGjelderUansett = true := rfl
@[simp] theorem f26 : (fasit a).hverVersjonErEtVarsel = true := rfl
@[simp] theorem f27 : (fasit a).sperren = true := rfl
@[simp] theorem f28 : (fasit a).paaberopelsenTrekkerKravene = true := rfl
@[simp] theorem f29 : (fasit a).trukketStaar = true := rfl
@[simp] theorem f30 : (fasit a).merket = true := rfl
@[simp] theorem f31 : (fasit a).medErMed = true := rfl
@[simp] theorem f32 : (fasit a).ordrenTarBortMerkene = true := rfl
@[simp] theorem f33 : (fasit a).frafalletVirker = true := rfl
end

/-! ## E1 og E11, rett av definisjonen -/

/-- E1: Et registrert dokument endrer verken utfallet, brevene eller fristen. -/
theorem E1 (a : Bool) (s : Sak V) (d : Brev V) :
    (steg (fasit a) s (.dokument d)).kjerne = s.kjerne ∧ (steg (fasit a) s (.dokument d)).brevene = s.brevene ∧
      (steg (fasit a) s (.dokument d)).stengt = s.stengt := by
  simp only [steg]; split
  · simp
  · split
    · simp
    · simp

/-- Et brev som ikke er gyldig, endrer ingenting. -/
theorem ugyldig_endrer_ingenting (a : Bool) (s : Sak V) (b : Brev V)
    (h : gyldig (fasit a) s.dok s.brevene s.kjerne b = false) : steg (fasit a) s (.brev b) = s := by
  simp only [steg]; split
  · rfl
  · simp [stegBrev, h]

/-- Et gyldig brev i en åpen sak virker samlet. -/
theorem steg_gyldig (a : Bool) (s : Sak V) (b : Brev V) (hs : s.stengt = none)
    (h : gyldig (fasit a) s.dok s.brevene s.kjerne b = true) :
    steg (fasit a) s (.brev b) =
      { s with kjerne := nyKjerne (fasit a) s.dok s.brevene s.kjerne b, brevene := s.brevene ++ [b] } := by
  simp [steg, hs, stegBrev, h, kjerneEtter]

/-- E11: Etter endringsordren endrer ingenting utfallet eller fristen. -/
theorem E11 (a : Bool) (s : Sak V) (hs : s.stengt.isSome) (h : Hendelse V) :
    (steg (fasit a) s h).kjerne = s.kjerne ∧ (steg (fasit a) s h).stengt = s.stengt ∧
      (steg (fasit a) s h).brevene = s.brevene ∧ (steg (fasit a) s h).dokumentene = s.dokumentene := by
  cases h with
  | brev b => simp [steg, hs]
  | dokument d => simp only [steg]; split <;> simp [hs]
  | ordre q dg => simp [steg, hs]

/-- E11 for resten av forløpet. -/
theorem E11_forloep (a : Bool) (h : List (Hendelse V)) (s : Sak V) (hs : s.stengt.isSome) :
    (kjoerFra (fasit a) s h).kjerne = s.kjerne ∧ (kjoerFra (fasit a) s h).stengt = s.stengt := by
  induction h generalizing s with
  | nil => exact ⟨rfl, rfl⟩
  | cons x h ih =>
    have e := E11 a s hs x
    have := ih (steg (fasit a) s x) (by rw [e.2.1]; exact hs)
    exact ⟨this.1.trans e.1, this.2.trans e.2.1⟩

/-- E11: Ingen dokumenter har merket etter endringsordren. -/
theorem E11_merkene (a : Bool) (s : Sak V) (hs : s.stengt.isSome) (d : Dokument V) (e : Emne) :
    harMerket (fasit a) s d e = false := by
  cases h : s.stengt with
  | none => simp [h] at hs
  | some x => simp [harMerket, h]

/-- E11: En endringsordre på papir virker som en utsendt. -/
theorem E11_papir (a : Bool) (s : Sak V) (dg : List (Post × V)) :
    steg (fasit a) s (.ordre true dg) = steg (fasit a) s (.ordre false dg) := by
  simp [steg]

/-! ## Det brevet ikke sier noe om -/

theorem sier_none {b : Brev V} {e : Emne} : b.sier e = none ↔ ∀ u ∈ b.utsagn, u.gjelder e = false := by
  simp [Brev.sier, List.find?_eq_none]

theorem sier_some {b : Brev V} {e : Emne} {u : Utsagn V} (h : b.sier e = some u) : u ∈ b.utsagn ∧ u.gjelder e = true :=
  by
  have h : b.utsagn.find? (fun u => u.gjelder e) = some u := h
  exact ⟨List.mem_of_find?_eq_some h, by simpa using List.find?_some h⟩

section ett_brev
variable (a : Bool) (docs brevene : List (Brev V)) (K : Kjerne V) (b : Brev V)

/-- Q1: Sier brevet ikke noe om forholdet, er forholdet uendret. -/
theorem forholdet_uendret (h : b.sier .forholdet = none) :
    (nyKjerne (fasit a) docs brevene K b).forhold = K.forhold := by
  simp [nyKjerne, nyttForhold, h]

/-- Brevet svarer ikke på alle varslene i et kort brev for `p`. -/
def IkkeHenvisning (x : PostTilstand V) (b : Brev V) (p : Post) : Prop :=
  ∀ h, x.henvist = some h → (!h.nye.isEmpty && h.nye.all (svarerPaaVarselet b p)) = false

/-- Q1: Sier brevet ikke noe om kravposten eller hvilke varsler den bygger på, er kravet og svarene uendret. Unntaket er at
byggherren svarer på varslene i et kort brev (S15 A). -/
theorem posten_uendret (p : Post) (h1 : b.sier (.post p) = none) (h2 : b.sier (.varslene p) = none)
    (h3 : IkkeHenvisning (K.post p) b p) : (nyKjerne (fasit a) docs brevene K b).post p = K.post p := by
  simp only [nyKjerne, medHenvisning, nyPost, h1, h2]
  split
  · next h e => simp [h3 h e]
  · rfl

/-- Q1: Sier brevet ikke noe om varselet for kravposten, er stillingen den samme, med to unntak: Innsigelsen gjaldt andre
kravposter, og denne bygger ikke på varselet, så byggherren må svare for den (Q4). Eller totalentreprenøren godtok et
registrert svar der innsigelsen er en forutsetning (Q3). -/
theorem varselet_uendret (v : Varsel) (p : Post) (h : b.sier (.varsel v p) = none) :
    let K' := nyKjerne (fasit a) docs brevene K b
    K'.varsel v p = K.varsel v p ∨
      (K.varsel v p = .ikkeNevnt ∧ K'.varsel v p = .uavklart ∧ bareForAndre b v p = true ∧
        v ∉ bygger K'.forhold (K'.post p)) ∨
      foelgerMed (fasit a) docs brevene K b v p = true := by
  simp only [nyKjerne, nyVarselstilling, h]
  by_cases hf : foelgerMed (fasit a) docs brevene K b v p = true
  · exact .inr (.inr hf)
  · simp only [hf, Bool.false_and, Bool.false_eq_true, if_false]
    by_cases hb : bareForAndre b v p = true
    · simp only [hb, if_true]
      split
      · next hh => exact .inr (.inl ⟨hh.1, rfl, trivial, by simpa using hh.2.2⟩)
      · exact .inl rfl
    · simp [hb]

end ett_brev

/-! ## E3 -/

/-- Utfallet for en kravpost leser bare kravposten, forholdet og stillingen til varslene den bygger på. -/
theorem utfall_kongruens [DecidableEq V] (R : Regler) (K K' : Kjerne V) (p : Post) (h1 : K'.post p = K.post p)
    (h2 : K'.forhold = K.forhold) (h3 : ∀ v ∈ bygger K.forhold (K.post p), K'.varsel v p = K.varsel v p) :
    utfall R K' p = utfall R K p := by
  have hf : ∀ g : Varselstilling → Bool, varslerMed K' p g = varslerMed K p g := by
    intro g; simp only [varslerMed, h1, h2]
    exact List.filter_congr fun v hv => by rw [h3 v hv]
  have ht : ∀ w, erTapt R K' p w = erTapt R K p w := by
    intro w; simp only [erTapt, h1, h2]
    apply Bool.eq_iff_iff.mpr
    simp only [List.any_eq_true, List.all_eq_true, Bool.and_eq_true]
    constructor
    · rintro ⟨v, hv, ⟨⟨x, y⟩, z⟩, w'⟩
      rw [h3 v hv] at y z
      exact ⟨v, hv, ⟨⟨x, y⟩, z⟩, fun u hu => by have := w' u hu; rwa [h3 u hu] at this⟩
    · rintro ⟨v, hv, ⟨⟨x, y⟩, z⟩, w'⟩
      refine ⟨v, hv, ⟨⟨x, ?_⟩, ?_⟩, fun u hu => ?_⟩
      · rwa [h3 v hv]
      · rwa [h3 v hv]
      · rw [h3 u hu]; exact w' u hu
  have hc : tilfellet K' p = tilfellet K p := by simp [tilfellet, hf, h1]
  have he : enighet R K' p = enighet R K p := by simp only [enighet, h1, hc, ht]
  have hg : forutsetninger R K' p = forutsetninger R K p := by simp only [forutsetninger, h1, h2, hf]
  simp only [utfall, h1, h2, hf, he, hg, sammenfall]

/-- Brevet nevner verken forholdet, kravposten, hvilke varsler den bygger på, eller et varsel den bygger på eller et ubesvart
kort brev viser til. -/
structure NevnerIkke (K : Kjerne V) (b : Brev V) (p : Post) : Prop where
  forholdet : b.sier .forholdet = none
  posten : b.sier (.post p) = none
  varslene : b.sier (.varslene p) = none
  varselet : ∀ v ∈ bygger K.forhold (K.post p), b.sier (.varsel v p) = none
  henvisningen : ∀ h, (K.post p).henvist = some h → ∀ v ∈ h.nye, b.sier (.varsel v p) = none

/-- E3: Et brev som ikke nevner kravposten, forholdet eller et varsel den bygger på, endrer ikke utfallet for den. Det
gjelder også når brevet gjør innsigelse mot det samme varselet for en annen kravpost (Q4). -/
theorem E3 [DecidableEq V] (a : Bool) (s : Sak V) (b : Brev V) (p : Post) (h : NevnerIkke s.kjerne b p) :
    utfall (fasit a) (steg (fasit a) s (.brev b)).kjerne p = utfall (fasit a) s.kjerne p := by
  simp only [steg]; split
  · rfl
  simp only [stegBrev]; split
  · next hg =>
    have hp := posten_uendret a s.dok s.brevene s.kjerne b p h.posten h.varslene (by
      intro x hx
      cases hn : x.nye with
      | nil => rfl
      | cons v l =>
        have := h.henvisningen x hx v (by simp [hn])
        simp [svarerPaaVarselet, this])
    have hf := forholdet_uendret a s.dok s.brevene s.kjerne b h.forholdet
    simp only [kjerneEtter, f07, if_true]
    apply utfall_kongruens _ _ _ _ hp hf
    intro v hv
    rcases varselet_uendret a s.dok s.brevene s.kjerne b v p (h.varselet v hv) with h' | h' | h'
    · exact h'
    · rw [hp, hf] at h'; exact absurd hv h'.2.2.2
    · simp [foelgerMed, h.posten] at h'
  · rfl

/-! ## E4 -/

/-- E4: Et brev som ikke sier noe om kravposten eller varslene den bygger på, endrer verken beløpene, svarene, godtakelsen
eller trekket. Svarer byggherren på varslene i et kort brev, byttes bare varslene. -/
theorem E4 (a : Bool) (docs brevene : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post)
    (h1 : b.sier (.post p) = none) (h2 : b.sier (.varslene p) = none) :
    let y := (nyKjerne (fasit a) docs brevene K b).post p
    y.siste = (K.post p).siste ∧ y.godtatt = (K.post p).godtatt ∧ y.trukket = (K.post p).trukket ∧
      y.versjoner.map (fun w => (w.nr, w.krav.oppgjoer, w.svar)) =
        (K.post p).versjoner.map (fun w => (w.nr, w.krav.oppgjoer, w.svar)) := by
  simp only [nyKjerne, medHenvisning, nyPost, h1, h2]
  split
  · split
    · simp only [byttVarsler]; split
      · refine ⟨rfl, rfl, rfl, ?_⟩
        simp only [List.map_map]
        apply List.map_congr_left
        intro w _; simp only [Function.comp]; split <;> rfl
      · exact ⟨rfl, rfl, rfl, rfl⟩
    · exact ⟨rfl, rfl, rfl, rfl⟩
  · exact ⟨rfl, rfl, rfl, rfl⟩

/-- E4 og Q4: En innsigelse som bare gjelder andre kravposter, endrer ikke det byggherren har sagt om varselet for en kravpost
som bygger på det. -/
theorem E4_per_post (a : Bool) (docs brevene : List (Brev V)) (K : Kjerne V) (b : Brev V) (v : Varsel) (p : Post)
    (hb : b.avsender = .bh) (hv : b.velformet (fasit a) = true) (h : b.sier (.varsel v p) = none)
    (hp : let K' := nyKjerne (fasit a) docs brevene K b; v ∈ bygger K'.forhold (K'.post p)) :
    (nyKjerne (fasit a) docs brevene K b).varsel v p = K.varsel v p := by
  rcases varselet_uendret a docs brevene K b v p h with h' | h' | h'
  · exact h'
  · exact absurd hp h'.2.2.2
  · exfalso
    simp only [foelgerMed] at h'
    split at h'
    · next q n t m hs =>
      have hu := (sier_some hs).1
      simp only [Brev.velformet, f05, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_eq_true] at hv
      have := hv.1 _ hu
      simp [Utsagn.part, hb] at this
    · exact absurd h' (by simp)

/-! ## 21 B og frafallet -/

/-- 21 B: Et nytt svar på kravposten må godtas på nytt, også når det er likt. -/
theorem nytt_svar_maa_godtas (a : Bool) (docs brevene : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post) (n : Nr)
    (sv : Svar V) (h : b.sier (.post p) = some (.svarer p n sv)) (hk : harVersjon (K.post p) n = true) :
    ((nyKjerne (fasit a) docs brevene K b).post p).godtatt = none ∧
      ((nyKjerne (fasit a) docs brevene K b).post p).siste = some ⟨n, b.nr, sv⟩ := by
  have key : ∀ y : PostTilstand V, ∀ q vs, (byttVarsler (fasit a) q vs y).godtatt = y.godtatt ∧
      (byttVarsler (fasit a) q vs y).siste = y.siste := by
    intro y q vs; simp only [byttVarsler]; split <;> exact ⟨rfl, rfl⟩
  have key2 : ∀ y : PostTilstand V, (medHenvisning (fasit a) b p y).godtatt = y.godtatt ∧
      (medHenvisning (fasit a) b p y).siste = y.siste := by
    intro y; simp only [medHenvisning]; split
    · simp
    · split
      · split
        · exact key _ _ _
        · exact ⟨rfl, rfl⟩
      · exact ⟨rfl, rfl⟩
  have e : (nyKjerne (fasit a) docs brevene K b).post p = medHenvisning (fasit a) b p (faarSvar (fasit a) n b.nr sv (K.post p)) := by
    simp [nyKjerne, nyPost, h, hk]
  rw [e]
  exact ⟨(key2 _).1.trans (by simp [faarSvar]), (key2 _).2.trans (by simp [faarSvar])⟩

theorem filter_uten {α : Type} [DecidableEq α] (l : List α) (f g : α → Bool) (v : α)
    (h : ∀ u ∈ l, u ≠ v → g u = f u) (hv : g v = false) : l.filter g = (l.filter f).filter (fun u => decide (u ≠ v)) := by
  rw [List.filter_filter]
  apply List.filter_congr
  intro u hu
  by_cases e : u = v
  · subst e; simp [hv]
  · simp [e, h u hu e]

/-- Spørsmål 30 A: Byggherren frafaller bare innsigelsen. Det partene er enige om, også et godtatt beløp, er uendret, og
forutsetningen om varselet er borte. De andre forutsetningene står. -/
theorem frafall_beholder_beloepet [DecidableEq V] (a : Bool) (docs brevene : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post) (v : Varsel)
    (g : Gjelder) (hb : b.utsagn = [.iTide v g]) (hg : g.omfatter p = true) (mot : Option Nr) (hv : K.varsel v p = .aapen mot)
    (hh : (K.post p).henvist = none) :
    let K' := nyKjerne (fasit a) docs brevene K b
    K'.post p = K.post p ∧ enighet (fasit a) K' p = enighet (fasit a) K p ∧
      forutsetninger (fasit a) K' p = (forutsetninger (fasit a) K p).filter (fun x => decide (x ≠ .iTide v)) := by
  have s1 : b.sier .forholdet = none := by simp [Brev.sier, hb, Utsagn.gjelder]
  have s2 : b.sier (.post p) = none := by simp [Brev.sier, hb, Utsagn.gjelder]
  have s3 : b.sier (.varslene p) = none := by simp [Brev.sier, hb, Utsagn.gjelder]
  have s4 : ∀ u, b.sier (.varsel u p) = if v = u then some (.iTide v g) else none := by
    intro u; by_cases e : v = u <;> simp [Brev.sier, hb, Utsagn.gjelder, hg, e]
  have hp := posten_uendret a docs brevene K b p s2 s3 (by intro h e; rw [hh] at e; cases e)
  have hf := forholdet_uendret a docs brevene K b s1
  have hba : ∀ u, bareForAndre b u p = false := by intro u; simp [bareForAndre, hb]
  have w1 : (nyKjerne (fasit a) docs brevene K b).varsel v p = .iTide := by
    simp [nyKjerne, nyVarselstilling, s4]
  have w2 : ∀ u, u ≠ v → (nyKjerne (fasit a) docs brevene K b).varsel u p = K.varsel u p := by
    intro u hu
    have e : b.sier (.varsel u p) = none := by rw [s4]; simp [Ne.symm hu]
    rcases varselet_uendret a docs brevene K b u p e with h' | h' | h'
    · exact h'
    · rw [hba] at h'; exact absurd h'.2.2.1 (by simp)
    · simp [foelgerMed, s2] at h'
  generalize hK : nyKjerne (fasit a) docs brevene K b = K' at *
  have gd : ∀ u, (K'.varsel u p).erGodtatt = (K.varsel u p).erGodtatt := by
    intro u; by_cases e : u = v
    · subst e; simp [w1, hv, Varselstilling.erGodtatt]
    · rw [w2 u e]
  have gv : ∀ u w, (K'.varsel u p).gjelderVersjonen w = (K.varsel u p).gjelderVersjonen (V := V) w := by
    intro u w; by_cases e : u = v
    · subst e; simp [w1, hv, Varselstilling.gjelderVersjonen]
    · rw [w2 u e]
  have ht : ∀ w, erTapt (fasit a) K' p w = erTapt (fasit a) K p w := by
    intro w; simp only [erTapt, hp, hf, gd, gv]
  have hc : tilfellet K' p = tilfellet K p := by simp only [tilfellet, varslerMed, hp, hf, gd]
  refine ⟨hp, by simp only [enighet, hp, hc, ht], ?_⟩
  have u1 : varslerMed K' p (·.erUavklart) = varslerMed K p (·.erUavklart) := by
    simp only [varslerMed, hp, hf]
    apply List.filter_congr
    intro u _; by_cases e : u = v
    · subst e; simp [w1, hv, Varselstilling.erUavklart]
    · rw [w2 u e]
  have u2 : varslerMed K' p (·.erAapen) = (varslerMed K p (·.erAapen)).filter (fun u => decide (u ≠ v)) := by
    simp only [varslerMed, hp, hf]
    apply filter_uten
    · intro u _ e; rw [w2 u e]
    · simp [w1, Varselstilling.erAapen]
  have m : ∀ l : List Varsel, (l.map Forutsetning.iTide).filter (fun x => decide (x ≠ .iTide v)) =
      (l.filter (fun u => decide (u ≠ v))).map Forutsetning.iTide := by
    intro l; induction l with
    | nil => rfl
    | cons x l ih => by_cases e : x = v <;> simp_all
  have m2 : ∀ l : List Varsel, (l.map Forutsetning.avklares).filter (fun x => decide (x ≠ .iTide v)) = l.map Forutsetning.avklares := by
    intro l; rw [List.filter_eq_self]; simp
  simp only [forutsetninger, hp, hf, u1, u2, f14, f15, f16, List.filter_append, if_true, m, m2]
  congr 1
  · congr 2
    split <;> simp
  · split <;> simp

/-- Spørsmål 30 A: Et godtatt beløp kommer inn i sammenfallet når den siste forutsetningen er frafalt. -/
theorem frafall_gir_sammenfall [DecidableEq V] (a : Bool) (docs brevene : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post) (v : Varsel)
    (g : Gjelder) (hb : b.utsagn = [.iTide v g]) (hg : g.omfatter p = true) (mot : Option Nr) (hv : K.varsel v p = .aapen mot)
    (hh : (K.post p).henvist = none) (o : Oppgjoer V) (he : enighet (fasit a) K p = some (.gir o))
    (hf : ∀ x ∈ forutsetninger (fasit a) K p, x = .iTide v) :
    sammenfall (fasit a) (nyKjerne (fasit a) docs brevene K b) p = some (.gir o) := by
  have h := frafall_beholder_beloepet a docs brevene K b p v g hb hg mot hv hh
  have : (forutsetninger (fasit a) K p).filter (fun x => decide (x ≠ .iTide v)) = [] := by
    rw [List.filter_eq_nil_iff]; intro x hx; simp [hf x hx]
  simp only [sammenfall, h.2.1, he, h.2.2, this, if_true]

/-- Spørsmål 30 B: Er kravposten besvart, avvises et brev som bare frafaller innsigelsen. -/
theorem frafall_alene_avvises_i_B (docs brevene : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post) (v : Varsel)
    (hb : b.utsagn = [.iTide v (.bare [p])]) (hi : (K.varsel v p).erInnsigelse = true) (hs : besvart (K.post p) = true)
    (hv : v ∈ bygger K.forhold (K.post p)) (hp : p ∈ kjente brevene) (hh : (K.post p).henvist = none) :
    gyldig (fasit false) docs brevene K b = false := by
  have s1 : b.sier .forholdet = none := by simp [Brev.sier, hb, Utsagn.gjelder]
  have s2 : b.sier (.post p) = none := by simp [Brev.sier, hb, Utsagn.gjelder]
  have s3 : b.sier (.varslene p) = none := by simp [Brev.sier, hb, Utsagn.gjelder]
  have e1 := posten_uendret false docs brevene K b p s2 s3 (by intro h e; rw [hh] at e; cases e)
  have e2 := forholdet_uendret false docs brevene K b s1
  have hk : p ∈ kjente (brevene ++ [b]) := by simp only [kjente, List.flatMap_append, List.mem_append]; exact .inl hp
  apply Bool.eq_false_iff.mpr
  intro hc
  simp only [gyldig, f04, Bool.not_true, Bool.false_or, Bool.and_eq_true, hb, List.all_cons, lovlig, omVarseletKanSendes, List.all_eq_true] at hc
  have := hc.2.1.2 p hk
  simp [Gjelder.omfatter, e1, e2, hv, hi, hs, hh, harSvarPaa, s2] at this

/-! ## Trekket -/

/-- Et trukket krav kommer bare tilbake når totalentreprenøren krever det eller godtar et svar i et brev, eller når byggherren
svarer på et krav totalentreprenøren har registrert, fra en senere dag enn trekket og som de ikke har gått fra. -/
theorem trukket_staar (a : Bool) (docs brevene : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post) (t : Tid)
    (h : (K.post p).trukket = some t) :
    ((nyKjerne (fasit a) docs brevene K b).post p).trukket.isSome ∨
      (∃ k, b.sier (.post p) = some (.krever p k)) ∨ (∃ n ts m, b.sier (.post p) = some (.godtar p n ts m)) ∨
      (∃ n sv d k, b.sier (.post p) = some (.svarer p n sv) ∧ finnDok docs n = some d ∧ d.avsender = .te ∧
        d.sier (.post p) = some (.krever p k) ∧ t < d.tid ∧ sagtSenere brevene d (.post p) = false) := by
  have key2 : ∀ y : PostTilstand V, (medHenvisning (fasit a) b p y).trukket = y.trukket := by
    intro y; simp only [medHenvisning, byttVarsler]; repeat' split
    all_goals simp_all
  have hsm : ∀ {c : Brev V} {q : Post} {u : Utsagn V}, c.sier (.post q) = some u → u.gjelder (.post q) = true := fun h => (sier_some h).2
  simp only [nyKjerne, key2]
  cases hs : b.sier (.post p) with
  | none => left; simp [nyPost, hs, h]
  | some u =>
    have hu := hsm hs
    cases u <;> simp only [Utsagn.gjelder, decide_eq_true_eq, Bool.false_eq_true] at hu
    case krever q k => subst hu; exact .inr (.inl ⟨k, rfl⟩)
    case godtar q n ts m => subst hu; exact .inr (.inr (.inl ⟨n, ts, m, rfl⟩))
    case trekker q => left; simp [nyPost, hs, trekk]
    case trekkerPaaberopelsen => left; simp [nyPost, hs, trekkAlt, h]
    case godtarTrekket d q =>
      left
      cases q with
      | none => simp only [nyPost, hs]; split <;> simp [trekkAlt, h]
      | some q => simp only [nyPost, hs]; split <;> simp [trekk, h]
    case svarer q n sv =>
      subst hu
      by_cases hv : harVersjon (K.post q) n = true
      · left; simp [nyPost, hs, hv, faarSvar, h]
      · cases hr : registrertKrav (fasit a) docs brevene K q n with
        | none => left; simp [nyPost, hs, hv, hr, h]
        | some x =>
          right; right; right
          simp only [registrertKrav, registrert, Option.bind_eq_some, Option.filter_eq_some] at hr
          obtain ⟨d, ⟨hd, hc⟩, hr⟩ := hr
          simp only [fortsattSagt, f08, Bool.not_true, Bool.false_or, Bool.and_eq_true, decide_eq_true_eq, Bool.not_eq_true'] at hc
          split at hr
          · next ht =>
            simp only [kravI] at hr
            split at hr
            · next q' k hk =>
              have := hsm hk
              simp only [Utsagn.gjelder, decide_eq_true_eq] at this
              subst this
              refine ⟨n, sv, d, k, rfl, hd, hc.1, hk, ?_, hc.2.1⟩
              simpa [etter, h] using ht
            · simp at hr
          · simp at hr

end Standpunkt
