import Bevis3

/-! # Reglene én for én

Hver setning her er innholdet i én regel, og faller når regelen slås av (`Proever.lean`). De fleste følger rett av
definisjonen. De står her så ingen regel er uten en egenskap. -/

namespace Standpunkt
variable {V : Type}

/-! ## Versjonene -/

/-- N1, U1, U2: Et svar står bare på versjonen det viser til. De andre versjonene er uendret. -/
theorem svaret_staar_paa_versjonen (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post) (n : Nr) (sv : Svar V)
    (h : b.sier (.post p) = some (.svarer p n sv)) (hk : harVersjon (K.post p) n = true) :
    ((nyKjerne (fasit a) docs br K b).post p).versjoner.map (fun w => (w.nr, w.svar)) =
      (K.post p).versjoner.map fun w => (w.nr, if w.nr = n then (b.nr, sv) :: w.svar else w.svar) := by
  have e : nyPost (fasit a) docs br K b p = faarSvar (fasit a) n b.nr sv (K.post p) := by
    simp only [nyPost, h, hk, if_true, f09, f29]
  have hv := (henvisning_versjoner a b p (nyPost (fasit a) docs br K b p)).1
  have h2 := congrArg (List.map fun x : Nr × Tid × Oppgjoer V × List (Nr × Svar V) => (x.1, x.2.2.2)) hv
  simp only [List.map_map, Function.comp_def] at h2
  show (medHenvisning (fasit a) b p (nyPost (fasit a) docs br K b p)).versjoner.map _ = _
  rw [h2, e]
  simp only [faarSvar, medSvar, List.map_map]
  apply List.map_congr_left; intro w _; simp only [Function.comp]; split <;> rfl

theorem settInn_foerst (a : Bool) (v : Versjon V) (l : List (Versjon V)) :
    (settInn (fasit a) v l).head? = l.head? ∨ ((settInn (fasit a) v l).head? = some v ∧ ∀ w, l.head? = some w → w.tid < v.tid) := by
  cases l with
  | nil => exact .inr ⟨rfl, fun _ h => by cases h⟩
  | cons w l =>
    simp only [settInn, f10, Bool.not_true, Bool.false_eq_true, or_false]; split
    · next h => exact .inr ⟨rfl, fun x hx => by cases hx; exact h⟩
    · exact .inl rfl

/-- Byggherren kan ikke bytte ut det nyeste kravet med et eldre: Svarer de på et registrert krav, står det bare hvis det er fra
en senere dag enn det nyeste. -/
theorem nyeste_krav_staar (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post) (n : Nr) (sv : Svar V)
    (h : b.sier (.post p) = some (.svarer p n sv)) (w : Versjon V) (hw : (K.post p).versjoner.head? = some w) :
    ∃ w', ((nyKjerne (fasit a) docs br K b).post p).versjoner.head? = some w' ∧ (w'.nr = w.nr ∨ w.tid < w'.tid) := by
  have hv := (henvisning_versjoner a b p (nyPost (fasit a) docs br K b p)).1
  -- det korte brevet endrer verken nummeret eller datoen
  suffices ∃ w', (nyPost (fasit a) docs br K b p).versjoner.head? = some w' ∧ (w'.nr = w.nr ∨ w.tid < w'.tid) by
    obtain ⟨w', h1, h2⟩ := this
    have h3 := congrArg List.head? hv
    simp only [List.head?_map, h1, Option.map_some'] at h3
    show ∃ w', (medHenvisning (fasit a) b p (nyPost (fasit a) docs br K b p)).versjoner.head? = some w' ∧ _
    cases h4 : (medHenvisning (fasit a) b p (nyPost (fasit a) docs br K b p)).versjoner.head? with
    | none => rw [h4] at h3; cases h3
    | some z =>
      rw [h4] at h3
      simp only [Option.map_some', Option.some.injEq, Prod.mk.injEq] at h3
      exact ⟨z, rfl, by rw [h3.1, h3.2.1]; exact h2⟩
  have hm : ∀ (m : Nr) (x : Nr × Svar V) (l : List (Versjon V)) z, l.head? = some z →
      ∃ z', (medSvar m x l).head? = some z' ∧ z'.nr = z.nr ∧ z'.tid = z.tid := by
    intro m x l z hz
    cases l with
    | nil => cases hz
    | cons y l => cases hz; refine ⟨_, rfl, ?_⟩; dsimp only; split <;> exact ⟨rfl, rfl⟩
  simp only [nyPost, h, f09, f29, if_true]
  split
  · obtain ⟨z, h1, h2, _⟩ := hm n (b.nr, sv) _ w hw
    exact ⟨z, h1, .inl h2⟩
  · split
    · next t k _ =>
      simp only [faarSvar]
      rcases settInn_foerst a (nyVersjon (fasit a) p n t false k) (K.post p).versjoner with h1 | ⟨h1, h2⟩
      · obtain ⟨z, h3, h4, _⟩ := hm n (b.nr, sv) _ w (h1.trans hw)
        exact ⟨z, h3, .inl h4⟩
      · obtain ⟨z, h3, _, h5⟩ := hm n (b.nr, sv) _ _ h1
        exact ⟨z, h3, .inr (by rw [h5]; exact h2 w hw)⟩
    · exact ⟨w, hw, .inl rfl⟩

/-- U23: Etter 33.6.1 er en ny versjon av fristkravet et nytt varsel. Kravet bygger på seg selv, og ikke på et tidligere varsel
etter bestemmelsen. En innsigelse mot en eldre versjon gjelder derfor ikke den nye. -/
theorem hver_versjon_er_et_varsel (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post) (k : Krav V)
    (h : b.sier (.post p) = some (.krever p k)) (h' : b.sier (.varslene p) = some (.krever p k)) (hs : p.slag = .frist) :
    ∃ w, ((nyKjerne (fasit a) docs br K b).post p).staar = some w ∧
      ∀ v ∈ w.krav.varsler, v.punkt = .p33_6_1 → v = ⟨b.nr, .p33_6_1, true⟩ := by
  refine ⟨_, by simp only [nyKjerne, medHenvisning, nyPost, h, h', PostTilstand.staar]; rfl, ?_⟩
  intro v hv hp
  simp only [nyVersjon, varsletIKravet, f26, hs, decide_true, Bool.and_self, if_true, List.mem_append, List.mem_filter,
    List.mem_singleton, hp, ne_eq, not_true, decide_false, Bool.false_eq_true, and_false, false_or] at hv
  exact hv

/-- B: Den andre parten kan bare svare på eller godta det avsenderen selv har registrert, og ikke har sendt et brev om den samme
dagen eller senere. Regelen er den samme for begge parter, for `q` er hvem som helst av dem. -/
theorem gaatt_fra (a : Bool) (docs br : List (Brev V)) (q : Part) (n : Nr) (e : Emne) (d : Brev V)
    (h : registrert (fasit a) docs br q n e = some d) :
    d ∈ docs ∧ d.nr = n ∧ d.avsender = q ∧ sagtSenere br d e = false ∧ frafaltI br d e = false := by
  have h := registrert_av h
  have h4 := h.2.2.2
  simp only [fortsattSagt, f08, Bool.not_true, Bool.false_or, Bool.and_eq_true, Bool.not_eq_true'] at h4
  exact ⟨h.1, h.2.1, h.2.2.1, h4.1, h4.2⟩

/-! ## Varslene -/

/-- Q4: Gjaldt innsigelsen bare noen kravposter, må byggherren svare for en ny som bygger på varselet. Til da er den uavklart. -/
theorem nye_maa_avklares (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (v : Varsel) (p : Post)
    (hb : bareForAndre b v p = true) (h : b.sier (.varsel v p) = none) (hp : b.sier (.post p) = none)
    (h1 : K.varsel v p = .ikkeNevnt)
    (h2 : let K' := nyKjerne (fasit a) docs br K b; v ∉ bygger K'.forhold (K'.post p)) :
    (nyKjerne (fasit a) docs br K b).varsel v p = .uavklart := by
  simp only [nyKjerne] at h2
  simp only [nyKjerne, nyVarselstilling, h, foelgerMed, hp, Bool.false_and, Bool.false_eq_true, if_false, hb, if_true, h1, f18, h2,
    not_false_iff, true_or, and_self]

/-- S15 A, U9: Et kort brev om at kravposten bygger på et annet varsel, endrer ikke utfallet. Det skjer først når byggherren
svarer. -/
theorem kort_brev_venter [DecidableEq V] (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post) (vs : List Varsel)
    (hb : b.utsagn = [.viserTil p vs]) : utfall (fasit a) (nyKjerne (fasit a) docs br K b) p = utfall (fasit a) K p := by
  have s1 : b.sier (.post p) = none := by simp [Brev.sier, hb, Utsagn.gjelder]
  have s2 : b.sier .forholdet = none := by simp [Brev.sier, hb, Utsagn.gjelder]
  have s3 : b.sier (.varslene p) = some (.viserTil p vs) := by simp [Brev.sier, hb, Utsagn.gjelder]
  have hf := forholdet_uendret a docs br K b s2
  have hp : ∃ q, (nyKjerne (fasit a) docs br K b).post p = { K.post p with henvist := q } := by
    simp only [nyKjerne, medHenvisning, nyPost, s1, s3, f19, if_true]; exact ⟨_, rfl⟩
  obtain ⟨q, hp⟩ := hp
  have hv : ∀ v, (nyKjerne (fasit a) docs br K b).varsel v p = K.varsel v p := by
    intro v
    rcases varselet_uendret a docs br K b v p (by simp [Brev.sier, hb, Utsagn.gjelder]) with h | h | h
    · exact h
    · simp [bareForAndre, hb] at h
    · simp [foelgerMed, s1] at h
  -- utfallet leser ikke henvisningen
  have hst : ({ K.post p with henvist := q } : PostTilstand V).staar = (K.post p).staar := rfl
  have hsv : ({ K.post p with henvist := q } : PostTilstand V).svaret = (K.post p).svaret := rfl
  have hby : bygger K.forhold ({ K.post p with henvist := q } : PostTilstand V) = bygger K.forhold (K.post p) := rfl
  have hvm : ∀ g, varslerMed (nyKjerne (fasit a) docs br K b) p g = varslerMed K p g := by
    intro g; simp only [varslerMed, hp, hf, hby, hv]
  have hti : tilfellet (nyKjerne (fasit a) docs br K b) p = tilfellet K p := by simp only [tilfellet, hvm, hp]
  have hta : ∀ w, erTapt (fasit a) (nyKjerne (fasit a) docs br K b) p w = erTapt (fasit a) K p w := by
    intro w; simp only [erTapt, hp, hf, hby, hv]
  have hen : enighet (fasit a) (nyKjerne (fasit a) docs br K b) p = enighet (fasit a) K p := by
    simp only [enighet, godtattBeloep, hti, hta, hp, hst, hsv]
  have hfo : forutsetninger (fasit a) (nyKjerne (fasit a) docs br K b) p = forutsetninger (fasit a) K p := by
    simp only [forutsetninger, hvm, hp, hf, hsv]
  simp only [utfall, hen, hfo, sammenfall, hvm, hp, hf, hst, hsv]; rfl

/-- N5, U11: I et gyldig brev kan en ny versjon ikke bytte til et varsel som ikke sier hva det gjelder. -/
theorem bytte_krever_grunn (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post) (k : Krav V) (w : Versjon V)
    (hg : gyldig (fasit a) docs br K b = true) (hu : .krever p k ∈ b.utsagn) (hw : (K.post p).versjoner.head? = some w) :
    ∀ v ∈ k.varsler, v.grunn = true ∨ v ∈ w.krav.varsler := by
  simp only [gyldig, f04, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_eq_true] at hg
  have h := hg.2 _ hu
  have he : (K.post p).versjoner.isEmpty = false := by cases h : (K.post p).versjoner <;> simp_all
  simp only [lovlig, f20, Bool.not_true, Bool.false_or, he, Bool.and_eq_true, List.all_eq_true, hw, Option.any, Bool.or_eq_true,
    decide_eq_true_eq] at h
  exact h.2

theorem gyldig_omVarselet {a : Bool} {docs br : List (Brev V)} {K : Kjerne V} {b : Brev V} {v : Varsel} {g : Gjelder}
    (hg : gyldig (fasit a) docs br K b = true) (hu : .forSent v g ∈ b.utsagn) :
    omVarseletKanSendes (fasit a) K (nyKjerne (fasit a) docs br K b) b (kjente (br ++ [b])) true v g = true := by
  simp only [gyldig, f04, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_eq_true] at hg
  exact hg.2 _ hu

/-- S15 A: Er en kravpost som bygger på varselet, besvart, står en innsigelse i et gyldig brev sammen med et nytt svar på den. -/
theorem innsigelsen_staar_med_svar (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (v : Varsel) (g : Gjelder)
    (hg : gyldig (fasit a) docs br K b = true) (hu : .forSent v g ∈ b.utsagn) (p : Post) (hp : p ∈ kjente (br ++ [b]))
    (ho : g.omfatter p = true) (hv : let K' := nyKjerne (fasit a) docs br K b; v ∈ bygger K'.forhold (K'.post p))
    (hs : besvart ((nyKjerne (fasit a) docs br K b).post p) = true) : harSvarPaa b p = true := by
  have h := gyldig_omVarselet hg hu
  simp only at hv
  simp only [omVarseletKanSendes, Bool.and_eq_true, List.all_eq_true] at h
  have h := h.2 p hp
  simp only [ho, Bool.not_true, Bool.false_or, hv, decide_true, if_true, f21, hs, Bool.and_eq_true] at h
  exact h.2.1

/-- U24: Svarte kravet på forespørselen etter 33.6.2, er et brev med innsigelse etter 33.6.1 mot det ikke gyldig. -/
theorem sperren_holder (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (v : Varsel) (g : Gjelder)
    (hu : .forSent v g ∈ b.utsagn) (h1 : v.punkt = .p33_6_1) (p : Post) (hp : p ∈ kjente (br ++ [b])) (ho : g.omfatter p = true)
    (hv : let K' := nyKjerne (fasit a) docs br K b; v ∈ bygger K'.forhold (K'.post p))
    (hs : ((nyKjerne (fasit a) docs br K b).post p).staar.any (·.vernet) = true) : gyldig (fasit a) docs br K b = false := by
  cases hg : gyldig (fasit a) docs br K b with
  | false => rfl
  | true =>
    exfalso
    have h := gyldig_omVarselet hg hu
    simp only at hv
    simp only [omVarseletKanSendes, Bool.and_eq_true, List.all_eq_true] at h
    have h := h.2 p hp
    simp only [ho, Bool.not_true, Bool.false_or, hv, decide_true, if_true, f27, h1, hs, Bool.and_eq_true] at h
    simp at h

/-! ## Utfallet -/

/-- A4, U25: Er kravet tapt etter 34.1.2, bygger det ikke på et varsel etter 34.1.3, 34.3.3 eller 34.4, som også kan brukes. -/
theorem tapt_uten_annet_varsel (a : Bool) (K : Kjerne V) (p : Post) (w : Versjon V) (h : erTapt (fasit a) K p w = true)
    (h1 : ∀ v ∈ bygger K.forhold (K.post p), v.punkt.foelge = .tapt → v.punkt = .p34_1_2) :
    ∀ u ∈ bygger K.forhold (K.post p), u.punkt ≠ .p34_1_3 ∧ u.punkt ≠ .p34_3_3 ∧ u.punkt ≠ .p34_4 := by
  simp only [erTapt, List.any_eq_true, Bool.and_eq_true, List.all_eq_true, decide_eq_true_eq] at h
  obtain ⟨v, hv, ⟨⟨h2, _⟩, _⟩, h3⟩ := h
  have hp := h1 v hv h2
  intro u hu
  have := h3 u hu
  rw [hp] at this
  refine ⟨?_, ?_, ?_⟩ <;> intro e <;> simp [Varsel.dekker, e] at this

/-- F17: Godtar totalentreprenøren et svar om oppgjørsformen, er partene enige om formen uansett hvilke varsler som kom for sent,
så lenge kravet ikke er tapt eller de har godtatt et eget beløp for tilfellet. -/
theorem formen_gjelder_uansett [DecidableEq V] (a : Bool) (K : Kjerne V) (p : Post) (w : Versjon V) (sv : Svar V) (o : Oppgjoer V)
    (h1 : (K.post p).staar = some w) (h2 : (K.post p).godtatt.isSome = true) (h3 : (K.post p).svaret = some sv)
    (h4 : sv.form = some o) (h5 : godtattBeloep K p = none) (h6 : erTapt (fasit a) K p w = false) :
    enighet (fasit a) K p = some (.gir o) := by
  simp [enighet, h1, h2, h3, h4, h5, h6]

/-- A7, U14–U16: Er påberopelsen trukket, står ingen krav, og ingen svar kan godtas. -/
theorem paaberopelsen_trekker_alt (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post)
    (h1 : b.sier (.post p) = some .trekkerPaaberopelsen) :
    let x := (nyKjerne (fasit a) docs br K b).post p
    x.staar = none ∧ (x.siste = none ∨ (K.post p).versjoner = []) := by
  have hk := henvisning_versjoner a b p (nyPost (fasit a) docs br K b p)
  have hn : nyPost (fasit a) docs br K b p = trekkAlt (fasit a) b.tid (K.post p) := by simp only [nyPost, h1]
  simp only [show (nyKjerne (fasit a) docs br K b).post p = medHenvisning (fasit a) b p (nyPost (fasit a) docs br K b p) from rfl]
  rw [hn] at hk ⊢
  simp only [trekkAlt, f28, if_true] at hk ⊢
  split at hk
  · next he =>
    rw [if_pos he]
    simp only [Bool.and_eq_true, List.isEmpty_iff, Option.isNone_iff_eq_none] at he
    refine ⟨?_, .inr he.1⟩
    have : (medHenvisning (fasit a) b p (K.post p)).versjoner = [] := by
      have := hk.1; rw [he.1] at this; simpa using this
    simp only [PostTilstand.staar, this]
    split
    · rfl
    · split
      · cases (medHenvisning (fasit a) b p (K.post p)).siste <;> rfl
      · rfl
  · next he =>
    rw [if_neg he]
    refine ⟨?_, .inl hk.2.1⟩
    simp only [PostTilstand.staar, hk.2.2.2, Option.isSome_some, if_true]

/-- U14–U16: Er påberopelsen trukket, kan verken et krav eller en godtakelse sendes uten at forholdet er påberopt på nytt. -/
theorem trukket_paaberopelse_stenger (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post)
    (hf : (nyKjerne (fasit a) docs br K b).forhold.stilling = .trukket)
    (hu : (∃ k, .krever p k ∈ b.utsagn) ∨ (∃ n ts m, .godtar p n ts m ∈ b.utsagn) ∨ (∃ n sv, .svarer p n sv ∈ b.utsagn)) :
    gyldig (fasit a) docs br K b = false := by
  cases hg : gyldig (fasit a) docs br K b with
  | false => rfl
  | true =>
    exfalso
    simp only [gyldig, f04, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_eq_true] at hg
    rcases hu with ⟨k, hu⟩ | ⟨n, ts, m, hu⟩ | ⟨n, sv, hu⟩ <;>
      (have := hg.2 _ hu; simp [lovlig, hf] at this)

end Standpunkt
