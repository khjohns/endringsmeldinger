import Bevis3
import Bevis2

/-! # E8: Partene kommer alltid til et utfall uten merker, med gyldige brev. Og B: begge kan svare på det registrerte -/

namespace Standpunkt
variable {V : Type}

/-! ## Dokumentene i saken -/

/-- Dokumentene er uten motstrid og bare med egne utsagn, har ulike numre, og er registrert etter brevene som var sendt. -/
structure DokOk (a : Bool) (s : Sak V) : Prop where
  velformet : ∀ d ∈ s.dokumentene, d.brev.velformet (fasit a) = true
  ulike : (s.dok.map (·.nr)).Nodup
  foer : FoerErSendt s

theorem velformet_steg (a : Bool) (s : Sak V) (h : Hendelse V) (hs : ∀ d ∈ s.dokumentene, d.brev.velformet (fasit a) = true) :
    ∀ d ∈ (steg (fasit a) s h).dokumentene, d.brev.velformet (fasit a) = true := by
  cases h with
  | brev b => simp only [steg, stegBrev]; split
              · exact hs
              · split <;> exact hs
  | dokument e =>
    simp only [steg]; split
    · exact hs
    · next hv => split
                 · exact hs
                 · simp only [f01, if_true]
                   intro d hd
                   simp only [List.mem_append, List.mem_singleton] at hd
                   rcases hd with hd | rfl
                   · exact hs d hd
                   · simpa using hv
  | ordre q dg => simp only [steg]; split <;> exact hs

/-- Kravene i `DokOk` om form og rekkefølge holder i alle forløp. At numrene er ulike, er en forutsetning. -/
theorem dokOk_kjoer (a : Bool) (h : List (Hendelse V)) (o : Bool) (hn : ((kjoer (fasit a) h o).dok.map (·.nr)).Nodup) :
    DokOk a (kjoer (fasit a) h o) := by
  have : ∀ (h : List (Hendelse V)) (s : Sak V), (∀ d ∈ s.dokumentene, d.brev.velformet (fasit a) = true) → FoerErSendt s →
      (∀ d ∈ (kjoerFra (fasit a) s h).dokumentene, d.brev.velformet (fasit a) = true) ∧ FoerErSendt (kjoerFra (fasit a) s h) := by
    intro h; induction h with
    | nil => exact fun s h1 h2 => ⟨h1, h2⟩
    | cons x h ih => exact fun s h1 h2 => ih _ (velformet_steg a s x h1) (foerErSendt_steg a s x h2)
  have := this h (tom o) (by intro d hd; cases hd) (by intro d hd; cases hd)
  exact ⟨this.1, hn, this.2⟩

theorem finnDok_egen {docs : List (Brev V)} (hn : (docs.map (·.nr)).Nodup) {d : Brev V} (hd : d ∈ docs) :
    finnDok docs d.nr = some d := by
  induction docs with
  | nil => cases hd
  | cons x l ih =>
    simp only [List.map_cons, List.nodup_cons] at hn
    simp only [finnDok, List.find?_cons]
    rcases List.mem_cons.mp hd with rfl | hd
    · simp
    · have : x.nr ≠ d.nr := by intro e; exact hn.1 (by rw [e]; exact List.mem_map.mpr ⟨d, hd, rfl⟩)
      simp only [this, decide_false, Bool.false_eq_true, if_false]
      exact ih hn.2 hd

/-! ## Brev som bare frafaller det som står i dokumenter -/

/-- Det utsagnet i dokumentet gjelder, slik parten angir det når det frafalles. -/
def Utsagn.somOm : Utsagn V → Option Om
  | .krever p _ | .trekker p | .godtar p _ _ _ | .svarer p _ _ | .viserTil p _ | .godtarTrekket _ (some p) => some (.post p)
  | .godtarOmVarselet v g _ | .forSent v g | .iTide v g => some (.varsel v g)
  | .paaberoper _ | .trekkerPaaberopelsen | .godtarOmForholdet _ | .svarerForholdet _ _ | .godtarTrekket _ none => some .forholdet
  | _ => none

theorem somOm_treffer {u : Utsagn V} {e : Emne} (h : u.merkes e = true) : ∃ om, u.somOm = some om ∧ om.treffer e = true := by
  cases u with
  | godtarTrekket d q => cases q <;> cases e <;> first | exact absurd h Bool.false_ne_true | exact ⟨_, rfl, h⟩ | exact ⟨_, rfl, rfl⟩
  | _ => cases e <;> first | exact absurd h Bool.false_ne_true | exact ⟨_, rfl, h⟩ | exact ⟨_, rfl, rfl⟩

theorem merkes_gjelder {u : Utsagn V} {e : Emne} (h : u.merkes e = true) : u.gjelder e = true := by
  cases u with
  | godtarTrekket d q => cases q <;> cases e <;> first | exact absurd h Bool.false_ne_true | exact h
  | _ => cases e <;> first | exact absurd h Bool.false_ne_true | exact h

/-- Alle utsagnene i brevet frafaller noe i et dokument. -/
def BareFrafall (b : Brev V) : Prop := ∀ u ∈ b.utsagn, ∃ n om, u = .frafaller n om

theorem frafall_sier {b : Brev V} (h : BareFrafall b) (e : Emne) : b.sier e = none := by
  rw [sier_none]; intro u hu; obtain ⟨n, om, rfl⟩ := h u hu; cases e <;> rfl

/-- Et brev som bare frafaller det som står i dokumenter, endrer ikke noe i utfallet. -/
theorem frafall_endrer_ikke (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (h : BareFrafall b) :
    nyKjerne (fasit a) docs br K b = K := by
  have hs := frafall_sier h
  have h1 := forholdet_uendret a docs br K b (hs _)
  have h2 : ∀ p, (nyKjerne (fasit a) docs br K b).post p = K.post p := by
    intro p; apply posten_uendret a docs br K b p (hs _) (hs _)
    intro x _
    cases hn : x.nye with
    | nil => rfl
    | cons v l => simp [svarerPaaVarselet, hs]
  have h3 : ∀ v p, (nyKjerne (fasit a) docs br K b).varsel v p = K.varsel v p := by
    intro v p
    rcases varselet_uendret a docs br K b v p (hs _) with e | e | e
    · exact e
    · exfalso
      have := e.2.2.1
      simp only [bareForAndre, List.any_eq_true] at this
      obtain ⟨u, hu, hb⟩ := this
      obtain ⟨n, om, rfl⟩ := h u hu; cases hb
    · simp [foelgerMed, hs] at e
  have h4 : (nyKjerne (fasit a) docs br K b).forespoersel = K.forespoersel := by
    have : b.utsagn.any (·.erFristkrav) = false := by
      rw [List.any_eq_false]; intro u hu; obtain ⟨n, om, rfl⟩ := h u hu; simp [Utsagn.erFristkrav]
    simp [nyKjerne, nyForespoersel, hs, this]
  cases K with
  | mk post forhold varsel foresp =>
    generalize hK : nyKjerne (fasit a) docs br ⟨post, forhold, varsel, foresp⟩ b = K' at *
    cases K' with
    | mk post' forhold' varsel' foresp' =>
      simp only at h1 h2 h3 h4
      simp only [Kjerne.mk.injEq]
      exact ⟨funext h2, h1, funext fun v => funext fun p => h3 v p, h4⟩

theorem ikke_moeter {u w : Utsagn V} (h : ∀ e, ¬ (u.gjelder e = true ∧ w.gjelder e = true)) : u.moeter w = false := by
  cases hm : u.moeter w with
  | false => rfl
  | true =>
    simp only [Utsagn.moeter, List.any_eq_true, Bool.and_eq_true] at hm
    obtain ⟨e, _, x⟩ := hm; exact absurd x (h e)

theorem frafall_moeter_ikke (n : Nr) (om : Om) (w : Utsagn V) : (Utsagn.frafaller n om : Utsagn V).moeter w = false :=
  ikke_moeter fun e h => by have := h.1; cases e <;> cases this

/-- Avsenderen kan frafalle dette i dokumentet: Det er ikke alt med i utfallet for alle kravpostene det gjelder. -/
def kanFrafalles (a : Bool) (s : Sak V) (d : Brev V) : Om → Bool
  | .varsel v g =>
    let ps := (kjente s.brevene).filter g.omfatter
    ps.isEmpty || ps.any fun p => !alleredeMed (fasit a) s.kjerne d (.varsel v p)
  | _ => true

/-- Alt parten kan frafalle i dokumentene sine. -/
def frafallene (a : Bool) (s : Sak V) (q : Part) : List (Utsagn V) :=
  (s.dok.filter fun d => decide (d.avsender = q)).flatMap fun d =>
    (d.utsagn.filterMap (·.somOm)).filterMap fun om => if kanFrafalles a s d om then some (.frafaller d.nr om) else none

theorem frafallene_mem {a : Bool} {s : Sak V} {q : Part} {u : Utsagn V} (h : u ∈ frafallene a s q) :
    ∃ d ∈ s.dok, d.avsender = q ∧ ∃ w ∈ d.utsagn, ∃ om, w.somOm = some om ∧ kanFrafalles a s d om = true ∧ u = .frafaller d.nr om := by
  simp only [frafallene, List.mem_flatMap, List.mem_filter, decide_eq_true_eq, List.mem_filterMap] at h
  obtain ⟨d, ⟨hd, hq⟩, om, ⟨w, hw, he⟩, hc⟩ := h
  split at hc
  · next hk => cases hc; exact ⟨d, hd, hq, w, hw, om, he, hk, rfl⟩
  · cases hc

/-- Et utsagn som kan ha merket for `om`, gjelder det samme som `om`. -/
theorem somOm_gjelder {u : Utsagn V} {om : Om} (h : u.somOm = some om) : match om with
    | .forholdet => u.gjelder .forholdet = true
    | .post p => u.gjelder (.post p) = true ∨ u.gjelder (.varslene p) = true
    | .varsel _ _ => True := by
  cases u with
  | godtarTrekket d q => cases q <;> cases h <;> simp [Utsagn.gjelder]
  | varsler v => cases h
  | begrunner => cases h
  | sporOmDager => cases h
  | frafaller n o => cases h
  | _ => cases h <;> simp [Utsagn.gjelder]

/-- E8, for én part alene: En part kan med ett gyldig brev ta bort alle merkene på sine egne dokumenter uten å endre utfallet.
Merket for en innsigelse mot et varsel kan bare stå for kravposter som ikke er krevd ennå. -/
theorem E8_alene (a : Bool) (s : Sak V) (hs : s.stengt = none) (hd : DokOk a s) (q : Part) (n : Nr) (t : Tid) :
    let b : Brev V := ⟨n, q, t, frafallene a s q⟩
    gyldig (fasit a) s.dok s.brevene s.kjerne b = true ∧ (steg (fasit a) s (.brev b)).kjerne = s.kjerne ∧
      ∀ d ∈ (steg (fasit a) s (.brev b)).dokumentene, d.brev.avsender = q → ∀ e,
        harMerket (fasit a) (steg (fasit a) s (.brev b)) d e = true → ∃ v p, e = .varsel v p ∧ p ∉ kjente s.brevene := by
  intro b
  have hbf : BareFrafall b := by
    intro u hu; obtain ⟨d, _, _, _, _, om, _, _, rfl⟩ := frafallene_mem hu; exact ⟨_, _, rfl⟩
  have hkj : ∀ br : List (Brev V), kjente (br ++ [b]) = kjente br := by
    intro br; simp only [kjente, List.flatMap_append]
    have : ([b].flatMap fun b => b.utsagn.flatMap (·.poster)) = [] := by
      simp only [List.flatMap_cons, List.flatMap_nil, List.append_nil, List.flatMap_eq_nil_iff]
      intro u hu; obtain ⟨n, om, rfl⟩ := hbf u hu; rfl
    rw [this, List.append_nil]
  have hvb : b.velformet (fasit a) = true := by
    simp only [Brev.velformet, f05, f06, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_eq_true, utenMotstrid_iff]
    constructor
    · intro u hu; obtain ⟨n, om, rfl⟩ := hbf u hu; simp [Utsagn.part]
    · apply List.Pairwise.imp_of_mem (R := fun _ _ => True)
      · intro u w hu _ _; obtain ⟨n, om, rfl⟩ := hbf u hu; exact frafall_moeter_ikke _ _ _
      · exact List.pairwise_of_forall fun _ _ => trivial
  have hg : gyldig (fasit a) s.dok s.brevene s.kjerne b = true := by
    simp only [gyldig, f04, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_eq_true]
    refine ⟨hvb, fun u hu => ?_⟩
    obtain ⟨d, hdm, hq, w, hw, om, ho, hk, rfl⟩ := frafallene_mem hu
    have hds : d.velformet (fasit a) = true := by
      simp only [Sak.dok, List.mem_map] at hdm; obtain ⟨d', h', rfl⟩ := hdm; exact hd.velformet d' h'
    simp only [lovlig, finnDok_egen hd.ulike hdm, Option.any, Bool.and_eq_true, decide_eq_true_eq]
    refine ⟨hq, ?_⟩
    have hgj := somOm_gjelder ho
    cases om with
    | forholdet => simp only; rw [sier_av hds hw hgj]; rfl
    | post p =>
      simp only [Bool.or_eq_true]
      rcases hgj with h | h
      · left; rw [sier_av hds hw h]; rfl
      · right; rw [sier_av hds hw h]; rfl
    | varsel v g => simp only [hkj]; exact hk
  have hk := frafall_endrer_ikke a s.dok s.brevene s.kjerne b hbf
  refine ⟨hg, by rw [steg_gyldig a s b hs hg]; exact hk, ?_⟩
  rw [steg_gyldig a s b hs hg, hk]
  intro d hdm hq e hm
  simp only [harMerket, Bool.and_eq_true, Bool.not_eq_true'] at hm
  obtain ⟨⟨⟨⟨_, hme⟩, hf⟩, _⟩, hal⟩ := hm
  simp only [List.any_eq_true] at hme
  obtain ⟨u, hu, hue⟩ := hme
  obtain ⟨om, ho, htr⟩ := somOm_treffer hue
  have hdd : d.brev ∈ s.dok := List.mem_map.mpr ⟨d, hdm, rfl⟩
  by_cases hkf : kanFrafalles a s d.brev om = true
  · exfalso
    have hin : (.frafaller d.brev.nr om : Utsagn V) ∈ frafallene a s q := by
      simp only [frafallene, List.mem_flatMap, List.mem_filter, decide_eq_true_eq, List.mem_filterMap]
      exact ⟨d.brev, ⟨hdd, hq⟩, om, ⟨u, hu, ho⟩, by simp [hkf]⟩
    have : frafaltI (s.brevene ++ [b]) d.brev e = true := by
      rw [frafaltI_ny]
      have : frafaltI [b] d.brev e = true := by
        simp only [frafaltI, List.any_cons, List.any_nil, Bool.or_false, Bool.and_eq_true, decide_eq_true_eq, List.any_eq_true]
        exact ⟨hq.symm, _, hin, by simp [htr]⟩
      rw [this, Bool.or_true]
    simp [fulgtOpp, this] at hf
  · cases om with
    | forholdet => exact absurd rfl hkf
    | post p => exact absurd rfl hkf
    | varsel v g =>
      cases e with
      | varsel v' p =>
        simp only [Om.treffer, Bool.and_eq_true, decide_eq_true_eq] at htr
        obtain ⟨rfl, hgp⟩ := htr
        refine ⟨v, p, rfl, fun hp => ?_⟩
        simp only [kanFrafalles, Bool.or_eq_true, List.any_eq_true, not_or, not_exists, not_and, Bool.not_eq_true, Bool.not_eq_false'] at hkf
        have := hkf.2 p (List.mem_filter.mpr ⟨hp, hgp⟩)
        rw [this] at hal; cases hal
      | _ => cases htr

/-! ## E8 -/

theorem uten_like {α : Type} [DecidableEq α] (l : List α) : ∃ m : List α, m.Nodup ∧ ∀ x, x ∈ m ↔ x ∈ l := by
  induction l with
  | nil => exact ⟨[], List.nodup_nil, fun _ => Iff.rfl⟩
  | cons x l ih =>
    obtain ⟨m, h1, h2⟩ := ih
    by_cases hx : x ∈ m
    · exact ⟨m, h1, fun y => by rw [List.mem_cons, h2]; exact ⟨.inr, fun h => h.elim (fun e => e ▸ (h2 x).mp hx) id⟩⟩
    · exact ⟨x :: m, List.nodup_cons.mpr ⟨hx, h1⟩, fun y => by simp [h2]⟩

section
variable (a : Bool) (s : Sak V) (ps : List Post) (vs : List Varsel) (f : Post → V) (n₁ n₂ : Nr) (t₁ t₂ : Tid)

/-- Totalentreprenøren påberoper forholdet, krever alt på nytt og frafaller det de har registrert om varslene. -/
def brevTe : Brev V := ⟨n₁, .te, t₁,
  .paaberoper [] :: (ps.map fun p => .krever p ⟨.sum (f p), []⟩) ++ frafallene a s .te⟩
/-- Byggherren godkjenner alt og frafaller innsigelsene. -/
def brevBh : Brev V := ⟨n₂, .bh, t₂,
  .svarerForholdet none .godkjent :: (ps.map fun p => .svarer p n₁ ⟨[([], .sum (f p))]⟩) ++ vs.map fun v => .iTide v .alle⟩
end

/-- Varslene etter 33.6.1 i kravet fra `brevTe`. -/
def eget (n₁ : Nr) (p : Post) : List Varsel := if p.slag = .frist then [⟨n₁, .p33_6_1, true⟩] else []

section E8
variable {a : Bool} {s : Sak V} {ps : List Post} {vs : List Varsel} {f : Post → V} {n₁ n₂ : Nr} {t₁ t₂ : Tid}

theorem brevTe_velformet (hps : ps.Nodup) : (brevTe a s ps f n₁ t₁).velformet (fasit a) = true := by
  simp only [Brev.velformet, f05, f06, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_eq_true, utenMotstrid_iff, brevTe]
  constructor
  · intro u hu
    simp only [List.cons_append, List.mem_cons, List.mem_append, List.mem_map] at hu
    rcases hu with rfl | ⟨p, _, rfl⟩ | hu
    · simp [Utsagn.part]
    · simp [Utsagn.part]
    · obtain ⟨_, _, _, _, _, _, _, _, rfl⟩ := frafallene_mem hu; simp [Utsagn.part]
  · rw [List.cons_append, List.pairwise_cons, List.pairwise_append]
    refine ⟨?_, ?_, ?_, ?_⟩
    · intro w hw
      simp only [List.mem_append, List.mem_map] at hw
      rcases hw with ⟨p, _, rfl⟩ | hw
      · exact ikke_moeter fun e h => by cases e <;> first | exact absurd h.1 Bool.false_ne_true | exact absurd h.2 Bool.false_ne_true
      · obtain ⟨_, _, _, _, _, _, _, _, rfl⟩ := frafallene_mem hw; rw [moeter_symm]; exact frafall_moeter_ikke _ _ _
    · rw [List.pairwise_map]
      apply List.Pairwise.imp _ hps
      intro p q hpq
      exact ikke_moeter fun e h => by
        cases e <;> first
          | exact absurd h.1 Bool.false_ne_true
          | (have x := h.1; have y := h.2; simp only [Utsagn.gjelder, decide_eq_true_eq] at x y; exact hpq (x.trans y.symm))
    · apply List.Pairwise.imp_of_mem (R := fun _ _ => True)
      · intro u w hu _ _; obtain ⟨_, _, _, _, _, _, _, _, rfl⟩ := frafallene_mem hu; exact frafall_moeter_ikke _ _ _
      · exact List.pairwise_of_forall fun _ _ => trivial
    · intro u _ w hw; obtain ⟨_, _, _, _, _, _, _, _, rfl⟩ := frafallene_mem hw; rw [moeter_symm]; exact frafall_moeter_ikke _ _ _

theorem brevBh_velformet (hps : ps.Nodup) (hvs : vs.Nodup) : (brevBh ps vs f n₁ n₂ t₂).velformet (fasit a) = true := by
  simp only [Brev.velformet, f05, f06, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_eq_true, utenMotstrid_iff, brevBh]
  constructor
  · intro u hu
    simp only [List.cons_append, List.mem_cons, List.mem_append, List.mem_map] at hu
    rcases hu with rfl | ⟨p, _, rfl⟩ | ⟨v, _, rfl⟩ <;> simp [Utsagn.part]
  · rw [List.cons_append, List.pairwise_cons, List.pairwise_append]
    refine ⟨?_, ?_, ?_, ?_⟩
    · intro w hw
      simp only [List.mem_append, List.mem_map] at hw
      rcases hw with ⟨p, _, rfl⟩ | ⟨v, _, rfl⟩ <;>
        exact ikke_moeter fun e h => by cases e <;> first | exact absurd h.1 Bool.false_ne_true | exact absurd h.2 Bool.false_ne_true
    · rw [List.pairwise_map]
      apply List.Pairwise.imp _ hps
      intro p q hpq
      exact ikke_moeter fun e h => by
        cases e <;> first
          | exact absurd h.1 Bool.false_ne_true
          | (have x := h.1; have y := h.2; simp only [Utsagn.gjelder, decide_eq_true_eq] at x y; exact hpq (x.trans y.symm))
    · rw [List.pairwise_map]
      apply List.Pairwise.imp _ hvs
      intro v w hvw
      exact ikke_moeter fun e h => by
        cases e <;> first
          | exact absurd h.1 Bool.false_ne_true
          | (have x := h.1; have y := h.2
             simp only [Utsagn.gjelder, Bool.and_eq_true, decide_eq_true_eq] at x y; exact hvw (x.1.trans y.1.symm))
    · intro u hu w hw
      simp only [List.mem_map] at hu hw
      obtain ⟨p, _, rfl⟩ := hu; obtain ⟨v, _, rfl⟩ := hw
      exact ikke_moeter fun e h => by cases e <;> first | exact absurd h.1 Bool.false_ne_true | exact absurd h.2 Bool.false_ne_true

theorem brevTe_krever (hps : ps.Nodup) {p : Post} (hp : p ∈ ps) {e : Emne} (he : e = .post p ∨ e = .varslene p) :
    (brevTe a s ps f n₁ t₁).sier e = some (.krever p ⟨.sum (f p), []⟩) := by
  apply sier_av (brevTe_velformet (a := a) hps)
  · simp only [brevTe, List.cons_append, List.mem_cons, List.mem_append, List.mem_map]; exact .inr (.inl ⟨p, hp, rfl⟩)
  · rcases he with rfl | rfl <;> simp [Utsagn.gjelder]

theorem brevTe_ellers {e : Emne} (h : (∀ p ∈ ps, e ≠ .post p ∧ e ≠ .varslene p) ∧ e ≠ .forholdet) :
    (brevTe a s ps f n₁ t₁).sier e = none := by
  rw [sier_none]; intro u hu
  simp only [brevTe, List.cons_append, List.mem_cons, List.mem_append, List.mem_map] at hu
  rcases hu with rfl | ⟨p, hp, rfl⟩ | hu
  · cases e <;> first | rfl | exact absurd rfl h.2
  · have := h.1 p hp
    cases e <;> first
      | rfl
      | (simp only [Utsagn.gjelder, decide_eq_false_iff_not]; intro x; subst x; first | exact this.1 rfl | exact this.2 rfl)
  · obtain ⟨_, _, _, _, _, _, _, _, rfl⟩ := frafallene_mem hu; cases e <;> rfl

theorem brevBh_svarer (hps : ps.Nodup) (hvs : vs.Nodup) {p : Post} (hp : p ∈ ps) :
    (brevBh ps vs f n₁ n₂ t₂).sier (.post p) = some (.svarer p n₁ ⟨[([], .sum (f p))]⟩) := by
  apply sier_av (brevBh_velformet (a := true) hps hvs)
  · simp only [brevBh, List.cons_append, List.mem_cons, List.mem_append, List.mem_map]; exact .inr (.inl ⟨p, hp, rfl⟩)
  · simp [Utsagn.gjelder]

theorem brevBh_iTide (hps : ps.Nodup) (hvs : vs.Nodup) {v : Varsel} (hv : v ∈ vs) (p : Post) :
    (brevBh ps vs f n₁ n₂ t₂).sier (.varsel v p) = some (.iTide v .alle) := by
  apply sier_av (brevBh_velformet (a := true) hps hvs)
  · simp only [brevBh, List.cons_append, List.mem_cons, List.mem_append, List.mem_map]; exact .inr (.inr ⟨v, hv, rfl⟩)
  · simp [Utsagn.gjelder, Gjelder.omfatter]

theorem brevBh_varslene (p : Post) : (brevBh ps vs f n₁ n₂ t₂).sier (.varslene p) = none := by
  rw [sier_none]; intro u hu
  simp only [brevBh, List.cons_append, List.mem_cons, List.mem_append, List.mem_map] at hu
  rcases hu with rfl | ⟨p, _, rfl⟩ | ⟨v, _, rfl⟩ <;> rfl

/-- E8: Fra enhver åpen sak kan partene med ett gyldig brev hver komme til et utfall der alt som er krevd, er i sammenfall
uten forutsetninger, med de beløpene de vil, og der ingen dokumenter har merket. Unntaket er en sak endringsordren har stengt.
Er forholdet selv en endringsordre, er det ikke noe å påberope (`h0`). -/
theorem E8 [DecidableEq V] (a : Bool) (s : Sak V) (hs : s.stengt = none) (hd : DokOk a s) (hk : Kilder s)
    (h0 : s.kjerne.forhold.stilling ≠ .endringsordre) (f : Post → V) (qs : List Post) (n₁ n₂ : Nr) (t₁ t₂ : Tid) :
    ∃ b₁ b₂ : Brev V, b₁.avsender = .te ∧ b₂.avsender = .bh ∧ b₁.nr = n₁ ∧ b₁.tid = t₁ ∧ b₂.nr = n₂ ∧ b₂.tid = t₂ ∧
      let s₁ := steg (fasit a) s (.brev b₁)
      let s₂ := steg (fasit a) s₁ (.brev b₂)
      s₂.brevene = s.brevene ++ [b₁] ++ [b₂] ∧
      (∀ p, p ∈ qs ∨ HarVersjoner (s₂.kjerne.post p) → sammenfall (fasit a) s₂.kjerne p = some (.gir (.sum (f p))) ∧
        forutsetninger (fasit a) s₂.kjerne p = []) ∧
      (∀ d ∈ s₂.dokumentene, ∀ e, harMerket (fasit a) s₂ d e = false) := by
  -- kravpostene og varslene som er nevnt noe sted
  let postene : List Post := qs ++ kjente s.brevene ++ s.dok.flatMap fun d => d.utsagn.flatMap (·.poster)
  let varslene : List Varsel := ⟨n₁, .p33_6_1, true⟩ :: s.dok.flatMap fun d => d.utsagn.filterMap fun
    | .forSent v _ | .iTide v _ => some v
    | _ => none
  obtain ⟨ps, hps, mps⟩ := uten_like postene
  obtain ⟨vs, hvs, mvs⟩ := uten_like varslene
  have hkj : ∀ p ∈ kjente s.brevene, p ∈ ps := fun p hp => (mps p).mpr (by simp only [postene, List.mem_append]; exact .inl (.inr hp))
  have hdk : ∀ d ∈ s.dok, ∀ u ∈ d.utsagn, ∀ p ∈ u.poster, p ∈ ps := fun d h1 u h2 p h3 => (mps p).mpr (by
    simp only [postene, List.mem_append, List.mem_flatMap]; exact .inr ⟨d, h1, u, h2, h3⟩)
  have hv1 : (⟨n₁, .p33_6_1, true⟩ : Varsel) ∈ vs := (mvs _).mpr (List.mem_cons_self _ _)
  let b₁ := brevTe a s ps f n₁ t₁
  let b₂ := brevBh ps vs f n₁ n₂ t₂
  refine ⟨b₁, b₂, rfl, rfl, rfl, rfl, rfl, rfl, ?_⟩
  -- brevet fra totalentreprenøren
  have vf1 : b₁.velformet (fasit a) = true := brevTe_velformet hps
  let K₁ := nyKjerne (fasit a) s.dok s.brevene s.kjerne b₁
  have F1 : b₁.sier .forholdet = some (.paaberoper []) := by
    apply sier_av vf1
    · simp [b₁, brevTe]
    · rfl
  have F1' : K₁.forhold = { s.kjerne.forhold with stilling := if s.kjerne.forhold.frafalt then .godkjent else .ubesvart, varsler := [] } := by
    simp only [K₁, nyKjerne, nyttForhold, F1]
  have P1 : ∀ p ∈ ps, ∃ x : PostTilstand V, ∃ vern ws, K₁.post p = x ∧ x.versjoner = ⟨n₁, t₁, ⟨.sum (f p), eget n₁ p⟩, vern, []⟩ :: ws ∧
      x.godtatt = none ∧ x.trukket = none ∧ x.henvist = none := by
    intro p hp
    refine ⟨_, decide (s.kjerne.forespoersel = .sendt) && decide (p.slag = .frist), (s.kjerne.post p).versjoner, rfl, ?_⟩
    have e1 : b₁.sier (.post p) = _ := brevTe_krever hps hp (.inl rfl)
    have e2 : b₁.sier (.varslene p) = _ := brevTe_krever hps hp (.inr rfl)
    simp only [K₁, nyKjerne, nyPost, medHenvisning, e1, e2]
    refine ⟨?_, trivial, trivial, trivial⟩
    simp only [nyVersjon, varsletIKravet, f26, eget, b₁, brevTe]
    by_cases hsl : p.slag = .frist <;> simp [hsl]
  have G1 : gyldig (fasit a) s.dok s.brevene s.kjerne b₁ = true := by
    simp only [gyldig, f04, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_eq_true]
    refine ⟨vf1, fun u hu => ?_⟩
    simp only [b₁, brevTe, List.cons_append, List.mem_cons, List.mem_append, List.mem_map] at hu
    rcases hu with rfl | ⟨p, hp, rfl⟩ | hu
    · simp [lovlig, h0]
    · have : (nyKjerne (fasit a) s.dok s.brevene s.kjerne b₁).forhold.stilling ≠ .trukket := by
        show K₁.forhold.stilling ≠ _
        rw [F1']; simp only; split <;> simp
      simp [lovlig, this]
    · obtain ⟨d, hdm, hq, w, hw, om, ho, _, rfl⟩ := frafallene_mem hu
      have hds : d.velformet (fasit a) = true := by
        simp only [Sak.dok, List.mem_map] at hdm; obtain ⟨d', h', rfl⟩ := hdm; exact hd.velformet d' h'
      simp only [lovlig, finnDok_egen hd.ulike hdm, Option.any, Bool.and_eq_true, decide_eq_true_eq]
      refine ⟨hq, ?_⟩
      have hgj := somOm_gjelder ho
      cases om with
      | forholdet => simp only; rw [sier_av hds hw hgj]; rfl
      | post p =>
        simp only [Bool.or_eq_true]
        rcases hgj with h | h
        · left; rw [sier_av hds hw h]; rfl
        · right; rw [sier_av hds hw h]; rfl
      | varsel v g =>
        -- totalentreprenøren har ikke selv gjort noen innsigelse i dokumentet
        have ingen : ∀ p, alleredeMed (fasit a) s.kjerne d (.varsel v p) = false := by
          intro p
          have : omVarseletI d v p ≠ some true := by
            simp only [omVarseletI]
            have hz : ∀ e u, d.sier e = some u → u.part = none ∨ u.part = some .te := by
              intro e u h; have := egen_part hds (sier_some h).1; rw [hq] at this; exact this
            split
            · next h => have := hz _ _ h; simp [Utsagn.part] at this
            · simp
            · split
              · next h => have := hz _ _ h; simp [Utsagn.part] at this
              · simp
          cases hx : omVarseletI d v p with
          | none => simp [alleredeMed, hx]
          | some z => cases z with
            | false => simp [alleredeMed, hx]
            | true => exact absurd hx this
        simp only [ingen, Bool.not_false]
        generalize List.filter _ _ = l
        cases l <;> simp
  have S1 := steg_gyldig a s b₁ hs G1
  simp only [S1]
  -- brevet fra byggherren
  have vf2 : b₂.velformet (fasit a) = true := brevBh_velformet hps hvs
  have F2 : b₂.sier .forholdet = some (.svarerForholdet none .godkjent) := by
    apply sier_av vf2
    · simp [b₂, brevBh]
    · rfl
  let K₂ := nyKjerne (fasit a) s.dok (s.brevene ++ [b₁]) K₁ b₂
  have er1 : K₁.forhold.stilling.erPaaberopt = true := by rw [F1']; simp only; split <;> rfl
  have F2' : K₂.forhold.stilling = .godkjent ∧ K₂.forhold.varsler = [] := by
    have h1 : K₂.forhold = besvarForholdet .godkjent K₁.forhold.varsler K₁.forhold := by
      simp only [K₂, nyKjerne, nyttForhold, F2, er1, if_true]
    have h2 : K₁.forhold.varsler = [] := by rw [F1']
    rw [h1, h2]; exact ⟨rfl, rfl⟩
  have V2 : ∀ v ∈ vs, ∀ p, K₂.varsel v p = .iTide := by
    intro v hv p
    have e : b₂.sier (.varsel v p) = some (.iTide v .alle) := brevBh_iTide hps hvs hv p
    simp only [K₂, nyKjerne, nyVarselstilling, e]
  have P2 : ∀ p ∈ ps, ∃ x : PostTilstand V, ∃ vern ws, K₂.post p = x ∧
      x.versjoner = ⟨n₁, t₁, ⟨.sum (f p), eget n₁ p⟩, vern, [(n₂, ⟨[([], .sum (f p))]⟩)]⟩ :: ws ∧ x.godtatt = none ∧ x.trukket = none := by
    intro p hp
    obtain ⟨x, vern, ws, e, h1, h2, h3, h4⟩ := P1 p hp
    have e1 : b₂.sier (.post p) = _ := brevBh_svarer hps hvs hp
    have e2 : b₂.sier (.varslene p) = none := brevBh_varslene p
    have hh : harVersjon (K₁.post p) n₁ = true := by rw [e]; simp [harVersjon, h1]
    refine ⟨faarSvar (fasit a) n₁ n₂ ⟨[([], .sum (f p))]⟩ x, vern, medSvar n₁ (n₂, ⟨[([], .sum (f p))]⟩) ws, ?_, ?_, ?_, ?_⟩
    · have : nyPost (fasit a) s.dok (s.brevene ++ [b₁]) K₁ b₂ p = faarSvar (fasit a) n₁ n₂ ⟨[([], .sum (f p))]⟩ x := by
        simp only [nyPost, e1, hh, if_true, f09, f29]; rw [e]; rfl
      simp only [K₂, nyKjerne, this, medHenvisning, e2, faarSvar, h4]
    · simp [faarSvar, h1, medSvar]
    · simp [faarSvar]
    · simp [faarSvar, h3]
  have G2 : gyldig (fasit a) s.dok (s.brevene ++ [b₁]) K₁ b₂ = true := by
    simp only [gyldig, f04, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_eq_true]
    refine ⟨vf2, fun u hu => ?_⟩
    simp only [b₂, brevBh, List.cons_append, List.mem_cons, List.mem_append, List.mem_map] at hu
    rcases hu with rfl | ⟨p, hp, rfl⟩ | ⟨v, hv, rfl⟩
    · exact er1
    · obtain ⟨x, vern, ws, e, h1, h2, h3, h4⟩ := P1 p hp
      obtain ⟨y, vern', ws', e', h1', h2', h3'⟩ := P2 p hp
      have hh : harVersjon (K₁.post p) n₁ = true := by rw [e]; simp [harVersjon, h1]
      have hfo : K₂.forhold.stilling ≠ .trukket := by rw [F2'.1]; simp
      have hin : ∀ v ∈ eget n₁ p, K₂.varsel v p ≠ .uavklart := by
        intro v hv; simp only [eget] at hv; split at hv
        · simp only [List.mem_singleton] at hv; subst hv; rw [V2 _ hv1 p]; simp
        · cases hv
      simp only [lovlig, Bool.and_eq_true, decide_eq_true_eq]
      refine ⟨⟨hfo, by rw [hh]; rfl⟩, ?_⟩
      show svaretKanSendes (fasit a) K₂ p n₁ _ = true
      simp only [svaretKanSendes, e', h1', List.find?_cons, decide_true, Option.map_some', Option.getD_some, F2'.2, List.append_nil]
      simp only [List.isEmpty_cons, Bool.not_false, List.all_cons, List.all_nil, Bool.and_true, Bool.true_and, f18, Bool.not_true,
        Bool.false_or, List.all_eq_true, decide_eq_true_eq]
      exact hin
    · show omVarseletKanSendes (fasit a) K₁ K₂ b₂ (kjente (s.brevene ++ [b₁] ++ [b₂])) false v .alle = true
      simp only [omVarseletKanSendes, Bool.true_and, List.all_eq_true]
      intro p hp
      have hpp : p ∈ ps := by
        simp only [kjente, List.flatMap_append, List.mem_append, List.flatMap_cons, List.flatMap_nil, List.append_nil] at hp
        rcases hp with (hp | hp) | hp
        · exact hkj p hp
        · simp only [b₁, brevTe, List.cons_append, List.mem_flatMap, List.mem_cons, List.mem_append, List.mem_map] at hp
          obtain ⟨u, rfl | ⟨q, hq, rfl⟩ | hu, hup⟩ := hp
          · cases hup
          · simp only [Utsagn.poster, List.mem_singleton] at hup; subst hup; exact hq
          · obtain ⟨_, _, _, _, _, _, _, _, rfl⟩ := frafallene_mem hu; cases hup
        · simp only [b₂, brevBh, List.cons_append, List.mem_flatMap, List.mem_cons, List.mem_append, List.mem_map] at hp
          obtain ⟨u, rfl | ⟨q, hq, rfl⟩ | ⟨v, _, rfl⟩, hup⟩ := hp
          · cases hup
          · simp only [Utsagn.poster, List.mem_singleton] at hup; subst hup; exact hq
          · cases hup
      obtain ⟨x, vern, ws, e, h1, h2, h3, h4⟩ := P1 p hpp
      have hsv : harSvarPaa b₂ p = true := by
        have e1 : b₂.sier (.post p) = _ := brevBh_svarer hps hvs hpp
        simp only [harSvarPaa, e1]
      rw [e]; simp only [h4]
      simp [hsv]
  have S2 := steg_gyldig a { s with kjerne := K₁, brevene := s.brevene ++ [b₁] } b₂ hs G2
  refine ⟨by rw [S2], ?_, ?_⟩
  · rw [S2]
    intro p hp
    have hpp : p ∈ ps := by
      rcases hp with hp | hp
      · exact (mps p).mpr (by simp only [postene, List.mem_append]; exact .inl (.inl hp))
      · -- et krav som står, er nevnt i et brev eller et dokument
        have x : ∀ {b : Brev V} {k : Krav V}, (.krever p k : Utsagn V) ∈ b.utsagn → b ∈ s.brevene ++ [b₁] ++ [b₂] ∨ b ∈ s.dok → p ∈ ps := by
          intro b k hk hb
          rcases hb with hb | hb
          · simp only [List.mem_append, List.mem_singleton] at hb
            rcases hb with (hb | rfl) | rfl
            · exact hkj p (by simp only [kjente, List.mem_flatMap]; exact ⟨b, hb, _, hk, List.mem_singleton.mpr rfl⟩)
            · simp only [b₁, brevTe, List.cons_append, List.mem_cons, List.mem_append, List.mem_map] at hk
              rcases hk with hk | ⟨q, hq, hk⟩ | hk
              · cases hk
              · cases hk; exact hq
              · obtain ⟨_, _, _, _, _, _, _, _, hk⟩ := frafallene_mem hk; cases hk
            · simp only [b₂, brevBh, List.cons_append, List.mem_cons, List.mem_append, List.mem_map] at hk
              rcases hk with hk | ⟨q, hq, hk⟩ | ⟨v, _, hk⟩ <;> cases hk
          · exact hdk b hb _ hk p (List.mem_singleton.mpr rfl)
        rcases nyPost_krav a s.dok (s.brevene ++ [b₁]) K₁ b₂ p hp with h | ⟨k, h⟩ | ⟨d, h1, _, k, h2⟩
        · rcases nyPost_krav a s.dok s.brevene s.kjerne b₁ p h with h | ⟨k, h⟩ | ⟨d, h1, _, k, h2⟩
          · rcases hk.krav p h with ⟨b, h1, _, k, h2⟩ | ⟨d, h1, _, k, h2⟩
            · exact x h2 (.inl (by simp [h1]))
            · exact x h2 (.inr h1)
          · exact x h (.inl (by simp))
          · exact x h2 (.inr h1)
        · exact x h (.inl (by simp))
        · exact x h2 (.inr h1)
    obtain ⟨x, vern, ws, e, h1, h2, h3⟩ := P2 p hpp
    have st : (K₂.post p).staar = some ⟨n₁, t₁, ⟨.sum (f p), eget n₁ p⟩, vern, [(n₂, ⟨[([], .sum (f p))]⟩)]⟩ := by
      rw [e]; simp [PostTilstand.staar, h1, h2, h3]
    have sv : (K₂.post p).svaret = some ⟨[([], .sum (f p))]⟩ := by
      simp only [PostTilstand.svaret, st]; rw [e]; simp [h2]
    have hby : bygger K₂.forhold (K₂.post p) = eget n₁ p := by simp only [bygger, st, F2'.2, List.append_nil]
    have hall : ∀ v ∈ bygger K₂.forhold (K₂.post p), K₂.varsel v p = .iTide := by
      intro v hv; rw [hby] at hv; simp only [eget] at hv; split at hv
      · simp only [List.mem_singleton] at hv; subst hv; exact V2 _ hv1 p
      · cases hv
    have hvm : ∀ g : Varselstilling → Bool, g .iTide = false → varslerMed K₂ p g = [] := by
      intro g hg; simp only [varslerMed, List.filter_eq_nil_iff]; intro v hv; rw [hall v hv, hg]; simp
    have htp : ∀ w, erTapt (fasit a) K₂ p w = false := by
      intro w; simp only [erTapt, List.any_eq_false]; intro v hv; rw [hall v hv]; simp [Varselstilling.erGodtatt]
    have hg0 : (K₂.post p).godtatt = none := by rw [e]; exact h2
    have hti : tilfellet K₂ p = [] := by simp [tilfellet, hvm (·.erGodtatt) rfl, hg0]
    have hfo : forutsetninger (fasit a) K₂ p = [] := by
      simp [forutsetninger, F2'.1, hvm (·.erAapen) rfl, hvm (·.erUavklart) rfl, sv, Svar.nevner]
    have hhd : (K₂.post p).versjoner.head?.any (fun u => decide (u.nr = n₁)) = true := by rw [e, h1]; simp
    have hen : enighet (fasit a) K₂ p = some (.gir (.sum (f p))) := by
      simp only [enighet, godtattBeloep, st, sv, hg0, htp, hti, Svar.form, Svar.finn, hhd]
      simp [sammeTilfelle]
    refine ⟨?_, hfo⟩
    show sammenfall (fasit a) K₂ p = _
    simp only [sammenfall, hen, hfo, if_true]
  · rw [S2]
    intro d hdm e
    cases hm : harMerket (fasit a) _ d e with
    | false => rfl
    | true =>
      exfalso
      simp only [harMerket, Bool.and_eq_true, Bool.not_eq_true'] at hm
      obtain ⟨⟨⟨⟨_, hme⟩, hf⟩, _⟩, _⟩ := hm
      simp only [List.any_eq_true] at hme
      obtain ⟨u, hu, hue⟩ := hme
      have hdd : d.brev ∈ s.dok := List.mem_map.mpr ⟨d, hdm, rfl⟩
      have hvd := hd.velformet d hdm
      have hpt := egen_part hvd hu
      have hl := hd.foer d hdm
      have ho : List.drop d.foer (s.brevene ++ [b₁] ++ [b₂]) = List.drop d.foer s.brevene ++ [b₁] ++ [b₂] := by
        rw [List.append_assoc, List.drop_append_of_le_length hl, List.append_assoc]
      -- et brev fra avsenderen om det samme er nok
      have nok : ∀ b, (b = b₁ ∨ b = b₂) → b.avsender = d.brev.avsender → b.utsagn.any (·.gjelder e) = true → False := by
        intro b hb h1 h2
        have : fulgtOpp (fasit a) (s.brevene ++ [b₁] ++ [b₂]) d e = true := by
          simp only [fulgtOpp, Bool.or_eq_true]; left; left
          rw [ho, List.any_eq_true]
          exact ⟨b, by rcases hb with rfl | rfl <;> simp, by simp [h1, h2]⟩
        rw [this] at hf; cases hf
      have t1 : ∀ p ∈ ps, ∀ e, e = .post p ∨ e = .varslene p → b₁.utsagn.any (·.gjelder e) = true := by
        intro p hp e he
        have x : b₁.sier e = _ := brevTe_krever hps hp he
        rw [List.any_eq_true]; exact ⟨_, sier_some x⟩
      have t2 : ∀ p ∈ ps, b₂.utsagn.any (·.gjelder (.post p)) = true := by
        intro p hp
        have x : b₂.sier (.post p) = _ := brevBh_svarer hps hvs hp
        rw [List.any_eq_true]; exact ⟨_, sier_some x⟩
      have hpo : ∀ p, e = .post p ∨ e = .varslene p → p ∈ ps := by
        intro p he
        apply hdk _ hdd u hu
        have o : ∀ {p q : Post}, decide (p = q) = true → q = p := by intro p q h; simpa using (of_decide_eq_true h).symm
        rcases he with rfl | rfl <;> cases u <;> first
          | exact absurd hue Bool.false_ne_true
          | (cases o hue; exact List.mem_singleton.mpr rfl)
          | (next q => cases q <;> first
              | exact absurd hue Bool.false_ne_true
              | (cases o hue; exact List.mem_singleton.mpr rfl))
      cases hav : d.brev.avsender with
      | te =>
        rw [hav] at hpt
        cases e with
        | forholdet => exact nok b₁ (.inl rfl) hav.symm (by rw [List.any_eq_true]; exact ⟨_, sier_some F1⟩)
        | post p => exact nok b₁ (.inl rfl) hav.symm (t1 p (hpo p (.inl rfl)) _ (.inl rfl))
        | varslene p => exact nok b₁ (.inl rfl) hav.symm (t1 p (hpo p (.inr rfl)) _ (.inr rfl))
        | forespoerselen => cases u with
          | godtarTrekket d q => cases q <;> cases hue
          | _ => cases hue
        | varsel v p =>
          cases u with
          | forSent w g => simp [Utsagn.part] at hpt
          | iTide w g => simp [Utsagn.part] at hpt
          | godtarTrekket d q => cases q <;> cases hue
          | godtarOmVarselet w g q =>
            have hkf : kanFrafalles a s d.brev (.varsel w g) = true := by
              have ingen : ∀ p, alleredeMed (fasit a) s.kjerne d.brev (.varsel w p) = false := by
                intro p
                have hz : ∀ e u, d.brev.sier e = some u → u.part = none ∨ u.part = some .te := by
                  intro e u h; have := egen_part hvd (sier_some h).1; rw [hav] at this; exact this
                have : omVarseletI d.brev w p ≠ some true := by
                  simp only [omVarseletI]
                  split
                  · next h => have := hz _ _ h; simp [Utsagn.part] at this
                  · simp
                  · split
                    · next h => have := hz _ _ h; simp [Utsagn.part] at this
                    · simp
                cases hx : omVarseletI d.brev w p with
                | none => simp [alleredeMed, hx]
                | some z => cases z with
                  | false => simp [alleredeMed, hx]
                  | true => exact absurd hx this
              simp only [kanFrafalles, ingen, Bool.not_false]
              generalize List.filter _ _ = l
              cases l <;> simp
            have hin : (.frafaller d.brev.nr (.varsel w g) : Utsagn V) ∈ b₁.utsagn := by
              simp only [b₁, brevTe, List.cons_append, List.mem_cons, List.mem_append]
              right; right
              simp only [frafallene, List.mem_flatMap, List.mem_filter, decide_eq_true_eq, List.mem_filterMap]
              exact ⟨d.brev, ⟨hdd, hav⟩, _, ⟨_, hu, rfl⟩, by simp [hkf]⟩
            have : frafaltI (s.brevene ++ [b₁] ++ [b₂]) d.brev (.varsel v p) = true := by
              simp only [frafaltI, List.any_eq_true]
              refine ⟨b₁, by simp, ?_⟩
              simp only [Bool.and_eq_true, decide_eq_true_eq, List.any_eq_true]
              refine ⟨hav.symm, _, hin, ?_⟩
              simp only [decide_true, Bool.true_and]; exact hue
            have h' : fulgtOpp (fasit a) (s.brevene ++ [b₁] ++ [b₂]) d (.varsel v p) = true := by
              simp only [fulgtOpp, f33, this, Bool.and_self, Bool.or_true]
            exact absurd (h'.symm.trans hf) (by simp)
          | _ => cases hue
      | bh =>
        rw [hav] at hpt
        cases e with
        | forholdet => exact nok b₂ (.inr rfl) hav.symm (by rw [List.any_eq_true]; exact ⟨_, sier_some F2⟩)
        | post p => exact nok b₂ (.inr rfl) hav.symm (t2 p (hpo p (.inl rfl)))
        | varslene p => cases u with
          | viserTil q vs => simp [Utsagn.part] at hpt
          | godtarTrekket d q => cases q <;> cases hue
          | _ => cases hue
        | forespoerselen => cases u with
          | godtarTrekket d q => cases q <;> cases hue
          | _ => cases hue
        | varsel v p =>
          have hvv : v ∈ vs := by
            apply (mvs v).mpr
            simp only [varslene, List.mem_cons, List.mem_flatMap, List.mem_filterMap]
            right; refine ⟨d.brev, hdd, u, hu, ?_⟩
            have o : ∀ {w' : Varsel} {g : Gjelder}, (decide (w' = v) && g.omfatter p) = true → w' = v := by
              intro w' g h; simp only [Bool.and_eq_true, decide_eq_true_eq] at h; exact h.1
            cases u with
            | forSent w g => cases o hue; rfl
            | iTide w g => cases o hue; rfl
            | godtarOmVarselet w g q => simp [Utsagn.part] at hpt
            | godtarTrekket d q => cases q <;> cases hue
            | _ => cases hue
          have x : b₂.sier (.varsel v p) = _ := brevBh_iTide hps hvs hvv p
          exact nok b₂ (.inr rfl) hav.symm (by rw [List.any_eq_true]; exact ⟨_, sier_some x⟩)

end E8

/-! ## B: begge parter kan svare på det den andre har registrert, etter den samme regelen -/

/-- Byggherren svarer på et krav totalentreprenøren har registrert. Er det nyere enn kravene i saken og trekkene, er brevet
gyldig, og kravet står med svaret. -/
theorem B_byggherren (a : Bool) (s : Sak V) (hs : s.stengt = none) (d b : Brev V) (p : Post) (k : Krav V) (o : Oppgjoer V)
    (hd : finnDok s.dok d.nr = some d) (ha : d.avsender = .te) (hk : d.sier (.post p) = some (.krever p k))
    (hg : fortsattSagt (fasit a) s.brevene d (.post p) = true) (h1 : etter (s.kjerne.post p).trukket d.tid = true)
    (h2 : etter s.kjerne.forhold.trukket d.tid = true) (h3 : s.kjerne.forhold.stilling ≠ .trukket)
    (h4 : ∀ w ∈ (s.kjerne.post p).versjoner, w.tid < d.tid) (h5 : harVersjon (s.kjerne.post p) d.nr = false)
    (h6 : ∀ v, s.kjerne.varsel v p ≠ .uavklart) (hh : (s.kjerne.post p).henvist = none)
    (hb : b.avsender = .bh) (hu : b.utsagn = [.svarer p d.nr ⟨[([], o)]⟩]) :
    gyldig (fasit a) s.dok s.brevene s.kjerne b = true ∧
      ∃ w, ((steg (fasit a) s (.brev b)).kjerne.post p).staar = some w ∧ w.nr = d.nr ∧ w.krav.oppgjoer = k.oppgjoer ∧
        w.svar = [(b.nr, ⟨[([], o)]⟩)] := by
  have hs1 : b.sier (.post p) = some (.svarer p d.nr ⟨[([], o)]⟩) := by simp [Brev.sier, hu, Utsagn.gjelder]
  have hs2 : ∀ e, e ≠ .post p → b.sier e = none := by
    intro e he; rw [sier_none, hu]; intro u hu'; simp only [List.mem_singleton] at hu'; subst hu'
    cases e <;> first | rfl | (simp only [Utsagn.gjelder, decide_eq_false_iff_not]; intro x; subst x; exact he rfl)
  have hrk : registrertKrav (fasit a) s.dok s.brevene s.kjerne p d.nr = some (d.tid, k) := by
    have : registrert (fasit a) s.dok s.brevene .te d.nr (.post p) = some d := by simp [registrert, hd, Option.filter, ha, hg]
    simp only [registrertKrav, this, Option.some_bind, h1, Bool.true_or, if_true, kravI, hk, h2, Option.map_some']
  have hsi : settInn (fasit a) (nyVersjon (fasit a) p d.nr d.tid false k) (s.kjerne.post p).versjoner =
      nyVersjon (fasit a) p d.nr d.tid false k :: (s.kjerne.post p).versjoner := by
    cases hv : (s.kjerne.post p).versjoner with
    | nil => rfl
    | cons w ws => simp only [settInn]; rw [if_pos]; left; exact h4 w (by rw [hv]; exact List.mem_cons_self _ _)
  let K' := nyKjerne (fasit a) s.dok s.brevene s.kjerne b
  have hp : K'.post p = faarSvar (fasit a) d.nr b.nr ⟨[([], o)]⟩ { s.kjerne.post p with
      versjoner := nyVersjon (fasit a) p d.nr d.tid false k :: (s.kjerne.post p).versjoner, trukket := none } := by
    have : nyPost (fasit a) s.dok s.brevene s.kjerne b p = faarSvar (fasit a) d.nr b.nr ⟨[([], o)]⟩ { s.kjerne.post p with
      versjoner := nyVersjon (fasit a) p d.nr d.tid false k :: (s.kjerne.post p).versjoner, trukket := none } := by
      simp only [nyPost, hs1, h5, Bool.false_eq_true, if_false, hrk, hsi]
    simp only [K', nyKjerne, this, medHenvisning, hs2 (.varslene p) (by simp), faarSvar, hh]
  have hst : (K'.post p).staar = some { nyVersjon (fasit a) p d.nr d.tid false k with svar := [(b.nr, ⟨[([], o)]⟩)] } := by
    rw [hp]; simp [PostTilstand.staar, faarSvar, medSvar, nyVersjon]
  have hvs : ∀ v, K'.varsel v p ≠ .uavklart := by
    intro v e
    rcases varselet_uendret a s.dok s.brevene s.kjerne b v p (hs2 _ (by simp)) with h | h | h
    · exact h6 v (h.symm.trans e)
    · have := h.2.2.1; simp [bareForAndre, hu] at this
    · simp [foelgerMed, hs1] at h
  have hf : K'.forhold = s.kjerne.forhold := forholdet_uendret a _ _ _ _ (hs2 _ (by simp))
  have G : gyldig (fasit a) s.dok s.brevene s.kjerne b = true := by
    simp only [gyldig, f04, Bool.not_true, Bool.false_or, Bool.and_eq_true]
    constructor
    · simp [Brev.velformet, hu, Utsagn.part, hb, utenMotstrid]
    · simp only [hu, List.all_cons, List.all_nil, Bool.and_true, lovlig, hrk, Option.isSome_some, Bool.or_true, Bool.true_and,
        Bool.and_eq_true, decide_eq_true_eq]
      refine ⟨by show K'.forhold.stilling ≠ _; rw [hf]; exact h3, ?_⟩
      show svaretKanSendes (fasit a) K' p d.nr _ = true
      simp [svaretKanSendes, hvs]
  refine ⟨G, ?_⟩
  rw [steg_gyldig a s b hs G]
  exact ⟨_, hst, rfl, rfl, rfl⟩

/-- Totalentreprenøren godtar et svar byggherren har registrert, på et krav i saken. Brevet er gyldig, og svaret er godtatt. -/
theorem B_totalentreprenoeren (a : Bool) (s : Sak V) (hs : s.stengt = none) (d b : Brev V) (p : Post) (w : Versjon V) (sv : Svar V)
    (o : Oppgjoer V) (hd : finnDok s.dok d.nr = some d) (ha : d.avsender = .bh) (hk : d.sier (.post p) = some (.svarer p w.nr sv))
    (hg : fortsattSagt (fasit a) s.brevene d (.post p) = true) (h1 : (s.kjerne.post p).versjoner.head? = some w) (h2 : w.tid ≤ d.tid)
    (h3 : s.kjerne.forhold.stilling ≠ .trukket) (h4 : (s.kjerne.post p).siste.any (fun x => decide (x.nr = d.nr)) = false)
    (ho : ([], o) ∈ sv.beloep) (hb : b.avsender = .te) (hu : b.utsagn = [.godtar p d.nr [[]] false]) :
    gyldig (fasit a) s.dok s.brevene s.kjerne b = true ∧
      let x := (steg (fasit a) s (.brev b)).kjerne.post p
      x.godtatt = some ⟨[[]], false⟩ ∧ x.svaret = some sv := by
  have hs1 : b.sier (.post p) = some (.godtar p d.nr [[]] false) := by simp [Brev.sier, hu, Utsagn.gjelder]
  have hs2 : b.sier .forholdet = none := by simp [Brev.sier, hu, Utsagn.gjelder]
  have hfi : (s.kjerne.post p).versjoner.find? (fun x => decide (x.nr = w.nr)) = some w := by
    cases hv : (s.kjerne.post p).versjoner with
    | nil => rw [hv] at h1; cases h1
    | cons x l => rw [hv] at h1; cases h1; simp
  have hr : registrertSvar (fasit a) s.dok s.brevene s.kjerne p d.nr = some (w, sv) := by
    have : registrert (fasit a) s.dok s.brevene .bh d.nr (.post p) = some d := by simp [registrert, hd, Option.filter, ha, hg]
    simp only [registrertSvar, this, Option.some_bind, hk, hfi, h2, if_true]
  have G : gyldig (fasit a) s.dok s.brevene s.kjerne b = true := by
    simp only [gyldig, f04, Bool.not_true, Bool.false_or, Bool.and_eq_true]
    constructor
    · simp [Brev.velformet, hu, Utsagn.part, hb, utenMotstrid]
    · simp only [hu, List.all_cons, List.all_nil, Bool.and_true, lovlig, h4, Bool.false_eq_true, if_false, hr, Option.map_some']
      simp only [Option.any, Bool.and_eq_true, decide_eq_true_eq]
      refine ⟨by rw [forholdet_uendret a _ _ _ _ hs2]; exact h3, ?_⟩
      simp only [List.isEmpty_cons, Bool.not_false, Bool.true_and, Bool.or_true, Bool.and_true, List.any_eq_true, List.all_cons, List.all_nil, decide_eq_true_eq]
      exact ⟨⟨trivial, _, ho, rfl⟩, by simp⟩
  refine ⟨G, ?_⟩
  rw [steg_gyldig a s b hs G]
  have hk := henvisning_versjoner a b p (nyPost (fasit a) s.dok s.brevene s.kjerne b p)
  have e : (nyKjerne (fasit a) s.dok s.brevene s.kjerne b).post p = medHenvisning (fasit a) b p (nyPost (fasit a) s.dok s.brevene s.kjerne b p) := rfl
  simp only [e, PostTilstand.svaret, hk.2.1, hk.2.2.1]
  simp [nyPost, hs1, h4, hr, faarSvar]

end Standpunkt
