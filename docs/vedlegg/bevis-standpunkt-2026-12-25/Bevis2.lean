import Bevis1

/-! # Rekkefølgen i et brev (Q6), og når dokumentene registreres (E12) -/

namespace Standpunkt
variable {V : Type}

/-! ## Rekkefølgen i brevet -/

/-- De samme standpunktene i en annen rekkefølge. -/
structure Likt (b c : Brev V) : Prop where
  nr : b.nr = c.nr
  avsender : b.avsender = c.avsender
  tid : b.tid = c.tid
  utsagn : b.utsagn.Perm c.utsagn

inductive Parvis {α : Type} (r : α → α → Prop) : List α → List α → Prop
  | nil : Parvis r [] []
  | cons {a b l m} : r a b → Parvis r l m → Parvis r (a :: l) (b :: m)

theorem Parvis.append {α : Type} {r : α → α → Prop} {l m l' m' : List α} (h : Parvis r l m) (h' : Parvis r l' m') :
    Parvis r (l ++ l') (m ++ m') := by
  induction h with
  | nil => exact h'
  | cons x _ ih => exact .cons x ih

theorem Parvis.length {α : Type} {r : α → α → Prop} {l m : List α} (h : Parvis r l m) : l.length = m.length := by
  induction h with
  | nil => rfl
  | cons _ _ ih => simp [ih]

theorem Parvis.drop {α : Type} {r : α → α → Prop} {l m : List α} (h : Parvis r l m) (n : Nat) :
    Parvis r (l.drop n) (m.drop n) := by
  induction h generalizing n with
  | nil => simpa using .nil
  | cons x h ih => cases n with
    | zero => exact .cons x h
    | succ n => exact ih n

theorem Parvis.any {α : Type} {r : α → α → Prop} {l m : List α} (h : Parvis r l m) (f g : α → Bool)
    (hf : ∀ a b, r a b → f a = g b) : l.any f = m.any g := by
  induction h with
  | nil => rfl
  | cons x _ ih => simp [hf _ _ x, ih]

theorem perm_any {α : Type} {l m : List α} (h : l.Perm m) (f : α → Bool) : l.any f = m.any f := by
  apply Bool.eq_iff_iff.mpr; simp only [List.any_eq_true, h.mem_iff]

theorem perm_all {α : Type} {l m : List α} (h : l.Perm m) (f : α → Bool) : l.all f = m.all f := by
  apply Bool.eq_iff_iff.mpr; simp only [List.all_eq_true, h.mem_iff]

theorem moeter_symm (u w : Utsagn V) : u.moeter w = w.moeter u := by
  apply Bool.eq_iff_iff.mpr
  simp only [Utsagn.moeter, List.any_eq_true, List.mem_append, Bool.and_eq_true]
  exact ⟨fun ⟨e, h, a, b⟩ => ⟨e, h.symm, b, a⟩, fun ⟨e, h, a, b⟩ => ⟨e, h.symm, b, a⟩⟩

/-- Gjelder et utsagn et emne som ikke er blant dem i `proeves`, gjelder det påberopelsen eller alle kravpostene. -/
theorem proeves_dekker (x : Utsagn V) (e : Emne) (hx : x.gjelder e = true) (hn : e ∉ x.proeves) :
    (x.gjelder .forholdet = true ∧ .forholdet ∈ x.proeves ∧ ∀ v p, e ≠ .varsel v p) ∨
      ∃ v p, e = .varsel v p ∧ (∀ q, x.gjelder (.varsel v q) = true) ∧ .varsel v ⟨.vederlag, 0⟩ ∈ x.proeves := by
  have o : ∀ {p q : Post}, decide (p = q) = true → p = q := by simp
  have g : ∀ (w v : Varsel) (g : Gjelder) (p : Post), (decide (w = v) && g.omfatter p) = true →
      Emne.varsel v p ∉ (match g with | .alle => [Emne.varsel w ⟨.vederlag, 0⟩] | .bare ps => ps.map (Emne.varsel w)) →
      g = .alle ∧ w = v := by
    intro w v g p h1 h2; cases g <;> simp_all [Gjelder.omfatter]
  cases x with
  | trekkerPaaberopelsen => exact .inl ⟨rfl, by simp [Utsagn.proeves], by rintro v p rfl; exact absurd hx Bool.false_ne_true⟩
  | godtarTrekket d q => cases q with
    | none => exact .inl ⟨rfl, by simp [Utsagn.proeves], by rintro v p rfl; exact absurd hx Bool.false_ne_true⟩
    | some q => cases e <;> first
      | exact absurd hx Bool.false_ne_true
      | (cases o hx; simp [Utsagn.proeves] at hn)
  | godtarOmVarselet v g' q =>
    cases e <;> first
      | exact absurd hx Bool.false_ne_true
      | skip
    next w p =>
      obtain ⟨rfl, rfl⟩ := g v w g' p hx (by cases g' <;> exact hn)
      exact .inr ⟨v, p, rfl, fun q => by show (decide (v = v) && true) = true; simp, by simp [Utsagn.proeves]⟩
  | forSent v g' =>
    cases e <;> first
      | exact absurd hx Bool.false_ne_true
      | skip
    next w p =>
      obtain ⟨rfl, rfl⟩ := g v w g' p hx (by cases g' <;> exact hn)
      exact .inr ⟨v, p, rfl, fun q => by show (decide (v = v) && true) = true; simp, by simp [Utsagn.proeves]⟩
  | iTide v g' =>
    cases e <;> first
      | exact absurd hx Bool.false_ne_true
      | skip
    next w p =>
      obtain ⟨rfl, rfl⟩ := g v w g' p hx (by cases g' <;> exact hn)
      exact .inr ⟨v, p, rfl, fun q => by show (decide (v = v) && true) = true; simp, by simp [Utsagn.proeves]⟩
  | _ => cases e <;> first
      | exact absurd hx Bool.false_ne_true
      | (cases o hx; simp [Utsagn.proeves] at hn)
      | simp [Utsagn.proeves] at hn

/-- `proeves` er nok: Gjelder to utsagn det samme, møtes de. -/
theorem moeter_av_emne {u w : Utsagn V} {e : Emne} (hu : u.gjelder e = true) (hw : w.gjelder e = true) :
    u.moeter w = true := by
  simp only [Utsagn.moeter, List.any_eq_true, List.mem_append, Bool.and_eq_true]
  -- er `e` blant emnene i `proeves`, er det nok
  by_cases h1 : e ∈ u.proeves
  · exact ⟨e, .inl h1, hu, hw⟩
  by_cases h2 : e ∈ w.proeves
  · exact ⟨e, .inr h2, hu, hw⟩
  -- ellers gjelder begge alt: påberopelsen, eller alle kravpostene for et varsel
  have key := fun x : Utsagn V => proeves_dekker x e
  rcases key u hu h1 with ⟨a, b, c⟩ | ⟨v, p, rfl, a, b⟩
  · rcases key w hw h2 with ⟨a', _, _⟩ | ⟨v, p, h, _⟩
    · exact ⟨_, .inl b, a, a'⟩
    · exact absurd h (c v p)
  · rcases key w hw h2 with ⟨_, _, c⟩ | ⟨v', p', h, a', _⟩
    · exact absurd rfl (c v p)
    · cases h; exact ⟨_, .inl b, a _, a' _⟩

theorem utenMotstrid_iff (us : List (Utsagn V)) : utenMotstrid us = true ↔ us.Pairwise (fun u w => u.moeter w = false) := by
  induction us with
  | nil => simp [utenMotstrid]
  | cons u us ih => simp [utenMotstrid, ih, List.pairwise_cons]

theorem velformet_likt (a : Bool) {b c : Brev V} (h : Likt b c) : b.velformet (fasit a) = c.velformet (fasit a) := by
  have : utenMotstrid b.utsagn = utenMotstrid c.utsagn := by
    apply Bool.eq_iff_iff.mpr
    rw [utenMotstrid_iff, utenMotstrid_iff]
    exact h.utsagn.pairwise_iff fun {x y} e => by rw [moeter_symm]; exact e
  simp only [Brev.velformet, this, perm_all h.utsagn, h.avsender]

/-- I et brev uten motstrid er det høyst ett utsagn om hvert emne. -/
theorem ett_om_emnet {a : Bool} {b : Brev V} (hv : b.velformet (fasit a) = true) {e : Emne} {u w : Utsagn V}
    (hu : u ∈ b.utsagn) (hw : w ∈ b.utsagn) (gu : u.gjelder e = true) (gw : w.gjelder e = true) : u = w := by
  simp only [Brev.velformet, f06, Bool.not_true, Bool.false_or, Bool.and_eq_true, utenMotstrid_iff] at hv
  have hp := hv.2
  have hm := moeter_av_emne gu gw
  generalize b.utsagn = l at hu hw hp
  induction l with
  | nil => cases hu
  | cons x l ih =>
    rw [List.pairwise_cons] at hp
    rcases List.mem_cons.mp hu with rfl | hu'
    · rcases List.mem_cons.mp hw with rfl | hw'
      · rfl
      · rw [hp.1 _ hw'] at hm; cases hm
    · rcases List.mem_cons.mp hw with rfl | hw'
      · have := hp.1 _ hu'; rw [moeter_symm, hm] at this; cases this
      · exact ih hu' hw' hp.2

theorem sier_av {a : Bool} {b : Brev V} (hv : b.velformet (fasit a) = true) {e : Emne} {u : Utsagn V}
    (hu : u ∈ b.utsagn) (gu : u.gjelder e = true) : b.sier e = some u := by
  cases h : b.sier e with
  | none => rw [sier_none] at h; rw [h u hu] at gu; cases gu
  | some w =>
    have := sier_some h
    rw [ett_om_emnet hv this.1 hu this.2 gu]

theorem sier_likt {a : Bool} {b c : Brev V} (h : Likt b c) (hv : b.velformet (fasit a) = true) : b.sier = c.sier := by
  funext e
  cases hs : b.sier e with
  | none =>
    symm; rw [sier_none] at hs ⊢
    intro u hu; exact hs u (h.utsagn.mem_iff.mpr hu)
  | some u =>
    have := sier_some hs
    symm; exact sier_av (a := a) (by rw [← velformet_likt a h]; exact hv) (h.utsagn.mem_iff.mp this.1) this.2

/-! ### Oppslagene -/

/-- Dokumentene er like, og er registrert, altså uten motstrid. -/
def LikDok (a : Bool) (docs docs' : List (Brev V)) : Prop :=
  Parvis (fun d d' => Likt d d' ∧ d.velformet (fasit a) = true) docs docs'

inductive LikOpt (a : Bool) : Option (Brev V) → Option (Brev V) → Prop
  | none : LikOpt a none none
  | some {d d'} : Likt d d' → d.velformet (fasit a) = true → LikOpt a (some d) (some d')

theorem finnDok_likt {a : Bool} {docs docs' : List (Brev V)} (h : LikDok a docs docs') (nr : Nr) :
    LikOpt a (finnDok docs nr) (finnDok docs' nr) := by
  induction h with
  | nil => exact .none
  | @cons d d' l m x h ih =>
    simp only [finnDok, List.find?_cons] at ih ⊢
    rw [← x.1.nr]
    split
    · exact .some x.1 x.2
    · exact ih

theorem sagtSenere_likt {br br' : List (Brev V)} (h : Parvis Likt br br') {d d' : Brev V} (hd : Likt d d') (e : Emne) :
    sagtSenere br d e = sagtSenere br' d' e := by
  apply h.any; intro x y hxy
  rw [hxy.avsender, hxy.tid, perm_any hxy.utsagn, hd.avsender, hd.tid]

theorem frafaltI_likt {br br' : List (Brev V)} (h : Parvis Likt br br') {d d' : Brev V} (hd : Likt d d') (e : Emne) :
    frafaltI br d e = frafaltI br' d' e := by
  apply h.any; intro x y hxy
  rw [hxy.avsender, perm_any hxy.utsagn, hd.avsender, hd.nr]

theorem registrert_likt {a : Bool} {docs docs' br br' : List (Brev V)} (h : LikDok a docs docs') (hb : Parvis Likt br br')
    (q : Part) (nr : Nr) (e : Emne) : LikOpt a (registrert (fasit a) docs br q nr e) (registrert (fasit a) docs' br' q nr e) := by
  simp only [registrert]
  have hf := finnDok_likt h nr
  revert hf; generalize finnDok docs nr = o; generalize finnDok docs' nr = o'
  intro hf; cases hf with
  | none => exact .none
  | @some d d' x y =>
    have e1 : fortsattSagt (fasit a) br d e = fortsattSagt (fasit a) br' d' e := by
      simp only [fortsattSagt, sagtSenere_likt hb x, frafaltI_likt hb x]
    simp only [Option.filter, x.avsender, e1]
    split
    · exact .some x y
    · exact .none

section
variable {a : Bool} {docs docs' br br' : List (Brev V)} (h : LikDok a docs docs') (hb : Parvis Likt br br') (K : Kjerne V)
include h hb

omit h hb in
theorem kravI_likt {d d' : Brev V} (x : Likt d d') (y : d.velformet (fasit a) = true) (f : ForholdTilstand) (p : Post) :
    kravI (fasit a) f p d = kravI (fasit a) f p d' := by simp only [kravI, sier_likt x y, x.tid]

theorem registrertKrav_likt (p : Post) (nr : Nr) :
    registrertKrav (fasit a) docs br K p nr = registrertKrav (fasit a) docs' br' K p nr := by
  simp only [registrertKrav]
  have := registrert_likt h hb .te nr (.post p)
  revert this; generalize registrert (fasit a) docs br .te nr (.post p) = o
  generalize registrert (fasit a) docs' br' .te nr (.post p) = o'
  intro this; cases this with
  | none => rfl
  | some x y => simp only [Option.some_bind, x.tid, kravI_likt x y]

theorem registrertSvar_likt (p : Post) (nr : Nr) :
    registrertSvar (fasit a) docs br K p nr = registrertSvar (fasit a) docs' br' K p nr := by
  simp only [registrertSvar]
  have := registrert_likt h hb .bh nr (.post p)
  revert this; generalize registrert (fasit a) docs br .bh nr (.post p) = o
  generalize registrert (fasit a) docs' br' .bh nr (.post p) = o'
  intro this; cases this with
  | none => rfl
  | some x y =>
    simp only [Option.some_bind, x.tid, sier_likt x y]
    split
    · next q kn sv _ =>
      have e : ∀ o o' : Option (Brev V), LikOpt a o o' → (o.bind fun kd => if kd.avsender = .te then
          (kravI (fasit a) K.forhold p kd).map (nyVersjon (fasit a) p kd.nr kd.tid false) else none) =
          (o'.bind fun kd => if kd.avsender = .te then
          (kravI (fasit a) K.forhold p kd).map (nyVersjon (fasit a) p kd.nr kd.tid false) else none) := by
        intro o o' h'; cases h' with
        | none => rfl
        | some x y => simp only [Option.some_bind, x.tid, x.nr, x.avsender, kravI_likt x y]
      rw [e _ _ (finnDok_likt h kn)]
    · rfl

theorem registrertOmVarselet_likt (nr : Nr) (v : Varsel) (p : Post) :
    registrertOmVarselet (fasit a) docs br nr v p = registrertOmVarselet (fasit a) docs' br' nr v p := by
  simp only [registrertOmVarselet]
  have := registrert_likt h hb .bh nr (.varsel v p)
  revert this; generalize registrert (fasit a) docs br .bh nr (.varsel v p) = o
  generalize registrert (fasit a) docs' br' .bh nr (.varsel v p) = o'
  intro this; cases this with
  | none => rfl
  | some x y => simp only [Option.some_bind, x.tid, omVarseletI, sier_likt x y]

theorem registrertTrekk_likt (nr : Nr) (p : Option Post) :
    registrertTrekk (fasit a) docs br nr p = registrertTrekk (fasit a) docs' br' nr p := by
  cases p with
  | none =>
    simp only [registrertTrekk]
    have := registrert_likt h hb .te nr .forholdet
    revert this; generalize registrert (fasit a) docs br .te nr .forholdet = o
    generalize registrert (fasit a) docs' br' .te nr .forholdet = o'
    intro this; cases this with
    | none => rfl
    | some x y => simp only [Option.some_bind, x.tid, sier_likt x y]
  | some p =>
    simp only [registrertTrekk]
    have := registrert_likt h hb .te nr (.post p)
    revert this; generalize registrert (fasit a) docs br .te nr (.post p) = o
    generalize registrert (fasit a) docs' br' .te nr (.post p) = o'
    intro this; cases this with
    | none => rfl
    | some x y => simp only [Option.some_bind, x.tid, sier_likt x y]

theorem paaberopelse_likt (f : ForholdTilstand) (nr : Nr) :
    (registrert (fasit a) docs br .te nr .forholdet).bind (paaberopelseI (fasit a) f) =
      (registrert (fasit a) docs' br' .te nr .forholdet).bind (paaberopelseI (fasit a) f) := by
  have := registrert_likt h hb .te nr .forholdet
  revert this; generalize registrert (fasit a) docs br .te nr .forholdet = o
  generalize registrert (fasit a) docs' br' .te nr .forholdet = o'
  intro this; cases this with
  | none => rfl
  | some x y => simp only [Option.some_bind, paaberopelseI, x.tid, sier_likt x y]

theorem registrertOmForholdet_likt (f : ForholdTilstand) (nr : Nr) :
    registrertOmForholdet (fasit a) docs br f nr = registrertOmForholdet (fasit a) docs' br' f nr := by
  simp only [registrertOmForholdet]
  have := registrert_likt h hb .bh nr .forholdet
  revert this; generalize registrert (fasit a) docs br .bh nr .forholdet = o
  generalize registrert (fasit a) docs' br' .bh nr .forholdet = o'
  intro this; cases this with
  | none => rfl
  | some x y =>
    simp only [Option.some_bind, x.tid, sier_likt x y]
    split
    · rfl
    · next pn sv _ =>
      have hf := finnDok_likt h pn
      revert hf; generalize finnDok docs pn = o; generalize finnDok docs' pn = o'
      intro hf; cases hf with
      | none => rfl
      | some x y => simp only [Option.some_bind, x.tid, x.avsender, paaberopelseI, sier_likt x y]
    · rfl

omit hb in
theorem finnDok_any_likt (nr : Nr) (f g : Brev V → Bool)
    (hf : ∀ d d', Likt d d' → d.velformet (fasit a) = true → f d = g d') :
    (finnDok docs nr).any f = (finnDok docs' nr).any g := by
  have hf := finnDok_likt h nr
  revert hf; generalize finnDok docs nr = o; generalize finnDok docs' nr = o'
  intro hf; cases hf with
  | none => rfl
  | some x y => simp only [Option.any, hf _ _ x y]

/-- Rekkefølgen av standpunktene i brevet betyr ikke noe for virkningen (Q6). -/
theorem nyKjerne_likt {b b' : Brev V} (x : Likt b b') (y : b.velformet (fasit a) = true) :
    nyKjerne (fasit a) docs br K b = nyKjerne (fasit a) docs' br' K b' := by
  have hs := sier_likt x y
  have e1 : ∀ f, nyttForhold (fasit a) docs br f b = nyttForhold (fasit a) docs' br' f b' := by
    intro f; simp only [nyttForhold, hs, x.tid, registrertTrekk_likt h hb, registrertOmForholdet_likt h hb, paaberopelse_likt h hb]
  have e2 : ∀ p, nyPost (fasit a) docs br K b p = nyPost (fasit a) docs' br' K b' p := by
    intro p; simp only [nyPost, hs, x.tid, x.nr, registrertTrekk_likt h hb, registrertSvar_likt h hb, registrertKrav_likt h hb]
  have e3 : ∀ p v, svarerPaaVarselet b p v = svarerPaaVarselet b' p v := by
    intro p v; simp only [svarerPaaVarselet, hs, x.avsender]
  have e4 : ∀ p y, medHenvisning (fasit a) b p y = medHenvisning (fasit a) b' p y := by
    intro p y; simp only [medHenvisning, hs, funext (e3 p)]
  have e5 : ∀ v p, foelgerMed (fasit a) docs br K b v p = foelgerMed (fasit a) docs' br' K b' v p := by
    intro v p; simp only [foelgerMed, hs, registrertSvar_likt h hb, registrertOmVarselet_likt h hb]
  have e6 : ∀ v p, gjentarInnsigelsen docs b v p = gjentarInnsigelsen docs' b' v p := by
    intro v p; simp only [gjentarInnsigelsen, hs]; split
    · exact finnDok_any_likt h _ _ _ fun d d' x y => by rw [sier_likt x y]
    · rfl
  have e7 : ∀ v p, bareForAndre b v p = bareForAndre b' v p := by
    intro v p; simp only [bareForAndre]; exact perm_any x.utsagn _
  have e8 : ∀ f y v p, nyVarselstilling (fasit a) docs br K b f y v p = nyVarselstilling (fasit a) docs' br' K b' f y v p := by
    intro f y v p; simp only [nyVarselstilling, hs, e5, e6, e7, registrertOmVarselet_likt h hb]
  have e9 : nyForespoersel K b = nyForespoersel K b' := by simp only [nyForespoersel, hs, perm_any x.utsagn]
  simp only [nyKjerne, e1, e2, e4, e8, e9]

omit h in
theorem kjente_likt : (kjente br).Perm (kjente br') := by
  induction hb with
  | nil => exact .refl _
  | cons x _ ih => simp only [kjente, List.flatMap_cons]; exact (x.utsagn.flatMap_right _).append ih

theorem lovlig_likt {b b' : Brev V} (x : Likt b b') (y : b.velformet (fasit a) = true) (K' : Kjerne V) (u : Utsagn V) :
    lovlig (fasit a) docs br K K' b u = lovlig (fasit a) docs' br' K K' b' u := by
  have hs := sier_likt x y
  have e3 : ∀ p v, svarerPaaVarselet b p v = svarerPaaVarselet b' p v := by
    intro p v; simp only [svarerPaaVarselet, hs, x.avsender]
  have hk : (kjente (br ++ [b])).Perm (kjente (br' ++ [b'])) := kjente_likt (hb.append (.cons x .nil))
  have e4 : ∀ p, harSvarPaa b p = harSvarPaa b' p := by intro p; simp only [harSvarPaa, hs]
  have e5 : ∀ i v g, omVarseletKanSendes (fasit a) K K' b (kjente (br ++ [b])) i v g =
      omVarseletKanSendes (fasit a) K K' b' (kjente (br' ++ [b'])) i v g := by
    intro i v g; simp only [omVarseletKanSendes, e4, perm_all hk, funext (e3 _)]
  cases u with
  | godtar p n ts m => simp only [lovlig, registrertSvar_likt h hb]
  | svarer p n sv => simp only [lovlig, registrertKrav_likt h hb]
  | forSent v g => simp only [lovlig, e5]
  | iTide v g => simp only [lovlig, e5]
  | sporOmDager => simp only [lovlig, perm_all (kjente_likt hb)]
  | svarerForholdet q sv => cases q with
    | none => rfl
    | some d => simp only [lovlig, paaberopelse_likt h hb]
  | godtarOmForholdet q => cases q with
    | none => rfl
    | some d => simp only [lovlig, registrertOmForholdet_likt h hb]
  | godtarTrekket d q => cases q with
    | none => simp only [lovlig, registrertTrekk_likt h hb]
    | some p => simp only [lovlig, registrertTrekk_likt h hb]
  | godtarOmVarselet v g q => cases q with
    | none => cases g with
      | alle =>
        simp only [lovlig, perm_any (kjente_likt hb)]; congr 1
        exact hb.any _ _ fun _ _ z => perm_any z.utsagn _
      | bare ps => rfl
    | some d => cases g with
      | alle =>
        simp only [lovlig]
        exact finnDok_any_likt h _ _ _ fun d d' x _ => by rw [x.avsender, perm_any x.utsagn]
      | bare ps => simp only [lovlig, registrertOmVarselet_likt h hb]
  | frafaller nr om =>
    simp only [lovlig]
    apply finnDok_any_likt h
    intro d d' z w
    have hd : ∀ v p, alleredeMed (fasit a) K d (.varsel v p) = alleredeMed (fasit a) K d' (.varsel v p) := by
      intro v p; simp only [alleredeMed, omVarseletI, sier_likt z w]
    cases om <;> simp only [z.avsender, x.avsender, sier_likt z w, hd, (hk.filter _).isEmpty_eq, perm_any (hk.filter _)]
  | _ => rfl

theorem gyldig_likt {b b' : Brev V} (x : Likt b b') :
    gyldig (fasit a) docs br K b = gyldig (fasit a) docs' br' K b' := by
  simp only [gyldig, velformet_likt a x]
  by_cases y : b.velformet (fasit a) = true
  · rw [nyKjerne_likt h hb K x y, perm_all x.utsagn, funext (lovlig_likt h hb K x y _)]
  · have y' := y; rw [velformet_likt a x] at y'; simp [y']
end

/-! ### Hele forløpet -/

inductive LikHendelse : Hendelse V → Hendelse V → Prop
  | brev {b b'} : Likt b b' → LikHendelse (.brev b) (.brev b')
  | dokument {d d'} : Likt d d' → LikHendelse (.dokument d) (.dokument d')
  | ordre (q dg) : LikHendelse (.ordre q dg) (.ordre q dg)

structure LikSak (a : Bool) (s s' : Sak V) : Prop where
  kjerne : s.kjerne = s'.kjerne
  brevene : Parvis Likt s.brevene s'.brevene
  dokumentene : Parvis (fun d d' => (Likt d.brev d'.brev ∧ d.brev.velformet (fasit a) = true) ∧ d.foer = d'.foer)
    s.dokumentene s'.dokumentene
  stengt : s.stengt = s'.stengt

theorem LikSak.dok {a : Bool} {s s' : Sak V} (h : LikSak a s s') : LikDok a s.dok s'.dok := by
  have := h.dokumentene
  simp only [Sak.dok, LikDok]
  generalize s.dokumentene = l at this; generalize s'.dokumentene = m at this
  induction this with
  | nil => exact .nil
  | cons x _ ih => exact .cons x.1 ih

theorem steg_likt {a : Bool} {s s' : Sak V} (h : LikSak a s s') {x x' : Hendelse V} (hx : LikHendelse x x') :
    LikSak a (steg (fasit a) s x) (steg (fasit a) s' x') := by
  cases hx with
  | @brev b b' hb =>
    simp only [steg, h.stengt]; split
    · exact h
    · simp only [stegBrev, h.kjerne, gyldig_likt h.dok h.brevene s'.kjerne hb]
      split
      · next hg =>
        have y : b.velformet (fasit a) = true := by
          simp only [gyldig, f04, Bool.not_true, Bool.false_or, Bool.and_eq_true] at hg
          rw [velformet_likt a hb]; exact hg.1
        exact ⟨by simp only [kjerneEtter, f07, if_true]; exact nyKjerne_likt h.dok h.brevene s'.kjerne hb y,
          h.brevene.append (.cons hb .nil), h.dokumentene, h.stengt⟩
      · exact h
  | @dokument d d' hd =>
    simp only [steg, h.stengt, velformet_likt a hd]; split
    · exact h
    · next hv =>
      split
      · exact ⟨h.kjerne, h.brevene, h.dokumentene, rfl⟩
      · simp only [f01, if_true]
        refine ⟨h.kjerne, h.brevene, h.dokumentene.append (.cons ⟨⟨hd, ?_⟩, h.brevene.length⟩ .nil), rfl⟩
        rw [velformet_likt a hd]; simpa using hv
  | ordre q dg =>
    simp only [steg, h.stengt]; split
    · exact h
    · exact ⟨h.kjerne, h.brevene, h.dokumentene, rfl⟩

theorem kjoer_likt {a : Bool} {h h' : List (Hendelse V)} (hh : Parvis LikHendelse h h') {s s' : Sak V} (hs : LikSak a s s') :
    LikSak a (kjoerFra (fasit a) s h) (kjoerFra (fasit a) s' h') := by
  induction hh generalizing s s' with
  | nil => exact hs
  | cons x _ ih => exact ih (steg_likt hs x)

/-- Q6: Byttes rekkefølgen av standpunktene i hvert brev og hvert dokument, er alle utfallene, fristen og hvilke brev som er
gyldige, det samme. -/
theorem rekkefoelgen_i_brevet {a : Bool} {h h' : List (Hendelse V)} (hh : Parvis LikHendelse h h') (o : Bool) :
    (kjoer (fasit a) h o).kjerne = (kjoer (fasit a) h' o).kjerne ∧ (kjoer (fasit a) h o).stengt = (kjoer (fasit a) h' o).stengt ∧
      (kjoer (fasit a) h o).brevene.map (·.nr) = (kjoer (fasit a) h' o).brevene.map (·.nr) := by
  have := kjoer_likt (a := a) hh (s := tom o) (s' := tom o) ⟨rfl, .nil, .nil, rfl⟩
  refine ⟨this.kjerne, this.stengt, ?_⟩
  have hb := this.brevene
  simp only [kjoer]
  generalize (kjoerFra (fasit a) (tom o) h).brevene = l at hb
  generalize (kjoerFra (fasit a) (tom o) h').brevene = m at hb
  induction hb with
  | nil => rfl
  | cons x _ ih => simp [x.nr, ih]

/-! ## E12: når dokumentene registreres -/

/-- Dokumentene et utsagn viser til. -/
def Utsagn.viser : Utsagn V → List Nr
  | .godtar _ n _ _ | .svarer _ n _ | .godtarTrekket n _ | .frafaller n _ => [n]
  | .godtarOmVarselet _ _ (some n) | .godtarOmForholdet (some n) | .svarerForholdet (some n) _ => [n]
  | _ => []

/-- Numrene brevet viser til, og numrene dokumentene det viser til, viser til igjen. -/
def nevnt (docs : List (Brev V)) (b : Brev V) : List Nr :=
  let ns := b.utsagn.flatMap (·.viser)
  ns ++ ns.flatMap fun n => match finnDok docs n with
    | some d => d.utsagn.flatMap (·.viser)
    | none => []

theorem nevnt_av {docs : List (Brev V)} {b : Brev V} {u : Utsagn V} {n : Nr} (hu : u ∈ b.utsagn) (hn : n ∈ u.viser) :
    n ∈ nevnt docs b := by
  simp only [nevnt, List.mem_append, List.mem_flatMap]; exact .inl ⟨u, hu, hn⟩

theorem nevnt_videre {docs : List (Brev V)} {b : Brev V} {u w : Utsagn V} {n m : Nr} {d : Brev V} (hu : u ∈ b.utsagn)
    (hn : n ∈ u.viser) (hd : finnDok docs n = some d) (hw : w ∈ d.utsagn) (hm : m ∈ w.viser) : m ∈ nevnt docs b := by
  simp only [nevnt, List.mem_append, List.mem_flatMap]
  exact .inr ⟨n, ⟨u, hu, hn⟩, by simp only [hd, List.mem_flatMap]; exact ⟨w, hw, hm⟩⟩

section
variable (R : Regler) (docs docs' br : List (Brev V)) (K : Kjerne V)

theorem registrert_enig {nr : Nr} (h : finnDok docs' nr = finnDok docs nr) (q : Part) (e : Emne) :
    registrert R docs' br q nr e = registrert R docs br q nr e := by simp only [registrert, h]

theorem registrert_finn {q : Part} {nr : Nr} {e : Emne} {d : Brev V} (h : registrert R docs br q nr e = some d) :
    finnDok docs nr = some d := by
  simp only [registrert, Option.filter_eq_some] at h; exact h.1

theorem registrertSvar_enig {b : Brev V} {u : Utsagn V} {nr : Nr} (h : ∀ n ∈ nevnt docs b, finnDok docs' n = finnDok docs n)
    (hu : u ∈ b.utsagn) (hn : nr ∈ u.viser) (p : Post) : registrertSvar R docs' br K p nr = registrertSvar R docs br K p nr := by
  simp only [registrertSvar, registrert_enig R docs docs' br (h _ (nevnt_av hu hn))]
  cases hr : registrert R docs br .bh nr (.post p) with
  | none => rfl
  | some d =>
    simp only [Option.some_bind]; split
    · next hs => rw [h _ (nevnt_videre hu hn (registrert_finn _ _ _ hr) (sier_some hs).1 (List.mem_singleton.mpr rfl))]
    · rfl

theorem registrertOmForholdet_enig {b : Brev V} {u : Utsagn V} {nr : Nr} (h : ∀ n ∈ nevnt docs b, finnDok docs' n = finnDok docs n)
    (hu : u ∈ b.utsagn) (hn : nr ∈ u.viser) (f : ForholdTilstand) :
    registrertOmForholdet R docs' br f nr = registrertOmForholdet R docs br f nr := by
  simp only [registrertOmForholdet, registrert_enig R docs docs' br (h _ (nevnt_av hu hn))]
  cases hr : registrert R docs br .bh nr .forholdet with
  | none => rfl
  | some d =>
    simp only [Option.some_bind]; split
    · rfl
    · next hs => rw [h _ (nevnt_videre hu hn (registrert_finn _ _ _ hr) (sier_some hs).1 (List.mem_singleton.mpr rfl))]
    · rfl

theorem nyKjerne_enig {b : Brev V} (h : ∀ n ∈ nevnt docs b, finnDok docs' n = finnDok docs n) :
    nyKjerne R docs' br K b = nyKjerne R docs br K b := by
  have e1 : nyttForhold R docs' br K.forhold b = nyttForhold R docs br K.forhold b := by
    simp only [nyttForhold]
    cases hs : b.sier .forholdet with
    | none => rfl
    | some u =>
      have hu := (sier_some hs).1
      cases u with
      | godtarTrekket d q => cases q with
        | none => simp only [registrertTrekk, registrert_enig R docs docs' br (h d (nevnt_av hu (List.mem_singleton.mpr rfl)))]
        | some q => rfl
      | godtarOmForholdet q => cases q with
        | none => rfl
        | some d => simp only [registrertOmForholdet_enig R docs docs' br h hu (List.mem_singleton.mpr rfl)]
      | svarerForholdet q sv => cases q with
        | none => rfl
        | some d => simp only [registrert_enig R docs docs' br (h d (nevnt_av hu (List.mem_singleton.mpr rfl)))]
      | _ => rfl
  have e2 : ∀ p, nyPost R docs' br K b p = nyPost R docs br K b p := by
    intro p; simp only [nyPost]
    cases hs : b.sier (.post p) with
    | none => rfl
    | some u =>
      have hu := (sier_some hs).1
      cases u with
      | godtarTrekket d q =>
        have := h d (nevnt_av hu (List.mem_singleton.mpr rfl))
        cases q with
        | none => simp only [registrertTrekk, registrert_enig R docs docs' br this]
        | some q => simp only [registrertTrekk, registrert_enig R docs docs' br this]
      | godtar q n ts m => simp only [registrertSvar_enig R docs docs' br K h hu (List.mem_singleton.mpr rfl)]
      | svarer q n sv =>
        simp only [registrertKrav, registrert_enig R docs docs' br (h n (nevnt_av hu (List.mem_singleton.mpr rfl)))]
      | _ => rfl
  have e3 : ∀ f y v p, nyVarselstilling R docs' br K b f y v p = nyVarselstilling R docs br K b f y v p := by
    intro f y v p
    have f1 : foelgerMed R docs' br K b v p = foelgerMed R docs br K b v p := by
      simp only [foelgerMed]
      cases hs : b.sier (.post p) with
      | none => rfl
      | some u =>
        have hu := (sier_some hs).1
        cases u with
        | godtar q n ts m => simp only [registrertSvar_enig R docs docs' br K h hu (List.mem_singleton.mpr rfl),
            registrertOmVarselet, registrert_enig R docs docs' br (h n (nevnt_av hu (List.mem_singleton.mpr rfl)))]
        | _ => rfl
    have f2 : gjentarInnsigelsen docs' b v p = gjentarInnsigelsen docs b v p := by
      simp only [gjentarInnsigelsen]
      cases hs : b.sier (.post p) with
      | none => rfl
      | some u =>
        have hu := (sier_some hs).1
        cases u with
        | godtar q n ts m => simp only [h n (nevnt_av hu (List.mem_singleton.mpr rfl))]
        | _ => rfl
    simp only [nyVarselstilling, f1, f2]
    cases hs : b.sier (.varsel v p) with
    | none => rfl
    | some u =>
      have hu := (sier_some hs).1
      cases u with
      | godtarOmVarselet w g q => cases q with
        | none => rfl
        | some d => simp only [registrertOmVarselet, registrert_enig R docs docs' br (h d (nevnt_av hu (List.mem_singleton.mpr rfl)))]
      | _ => rfl
  simp only [nyKjerne, e1, e2, e3]

theorem gyldig_enig {b : Brev V} (h : ∀ n ∈ nevnt docs b, finnDok docs' n = finnDok docs n) :
    gyldig R docs' br K b = gyldig R docs br K b := by
  simp only [gyldig, nyKjerne_enig R docs docs' br K h]
  have : b.utsagn.all (lovlig R docs' br K (nyKjerne R docs br K b) b) = b.utsagn.all (lovlig R docs br K (nyKjerne R docs br K b) b) := by
    apply Bool.eq_iff_iff.mpr
    simp only [List.all_eq_true]
    apply forall_congr'; intro u
    apply forall_congr'; intro hu
    have : ∀ K', lovlig R docs' br K K' b u = lovlig R docs br K K' b u := by
      intro K'
      cases u with
      | godtar p n ts m => simp only [lovlig, registrertSvar_enig R docs docs' br K h hu (List.mem_singleton.mpr rfl)]
      | svarer p n sv =>
        simp only [lovlig, registrertKrav, registrert_enig R docs docs' br (h n (nevnt_av hu (List.mem_singleton.mpr rfl)))]
      | svarerForholdet q sv => cases q with
        | none => rfl
        | some d => simp only [lovlig, registrert_enig R docs docs' br (h d (nevnt_av hu (List.mem_singleton.mpr rfl)))]
      | godtarOmForholdet q => cases q with
        | none => rfl
        | some d => simp only [lovlig, registrertOmForholdet_enig R docs docs' br h hu (List.mem_singleton.mpr rfl)]
      | godtarTrekket d q =>
        have := h d (nevnt_av hu (List.mem_singleton.mpr rfl))
        cases q with
        | none => simp only [lovlig, registrertTrekk, registrert_enig R docs docs' br this]
        | some q => simp only [lovlig, registrertTrekk, registrert_enig R docs docs' br this]
      | godtarOmVarselet v g q => cases q with
        | none => rfl
        | some d =>
          have := h d (nevnt_av hu (List.mem_singleton.mpr rfl))
          cases g with
          | alle => simp only [lovlig, this]
          | bare ps => simp only [lovlig, registrertOmVarselet, registrert_enig R docs docs' br this]
      | frafaller n om => simp only [lovlig, h n (nevnt_av hu (List.mem_singleton.mpr rfl))]
      | _ => rfl
    rw [this]
  rw [this]
end

/-- Dokumentene i forløpet. -/
def alleDok (a : Bool) (h : List (Hendelse V)) : List (Brev V) := h.filterMap fun
  | .dokument d => if d.velformet (fasit a) then some d else none
  | _ => none

/-- Brevene og endringsordrene i forløpet. -/
def utenDok (h : List (Hendelse V)) : List (Hendelse V) := h.filter fun | .dokument _ => false | _ => true

/-- Et brev viser bare til dokumenter som er registrert før det. -/
def Klar (a : Bool) (h : List (Hendelse V)) : Prop :=
  ∀ h₁ b h₂, h = h₁ ++ .brev b :: h₂ → ∀ n ∈ nevnt (alleDok a h) b,
    n ∈ (alleDok a h).map (·.nr) → n ∈ (alleDok a h₁).map (·.nr)

theorem finnDok_none {docs : List (Brev V)} {n : Nr} : finnDok docs n = none ↔ n ∉ docs.map (·.nr) := by
  simp only [finnDok, List.find?_eq_none, List.mem_map, not_exists, not_and]
  constructor
  · intro h x hx e; exact h x hx (by simp [e])
  · intro h x hx e; exact h x hx (by simpa using e)

theorem finnDok_foerste {l m : List (Brev V)} {n : Nr} (h : n ∈ (l ++ m).map (·.nr) → n ∈ l.map (·.nr)) :
    finnDok l n = finnDok (l ++ m) n := by
  simp only [finnDok, List.find?_append]
  cases e : l.find? (fun d => decide (d.nr = n)) with
  | some d => rfl
  | none =>
    simp only [Option.none_or]; symm
    have h1 : n ∉ l.map (·.nr) := finnDok_none.mp e
    have h2 : n ∉ m.map (·.nr) := fun hm => h1 (h (by simp only [List.map_append, List.mem_append]; exact .inr hm))
    exact finnDok_none.mpr h2

/-- Forløpet når alle dokumentene er registrert på forhånd. -/
def stegMed (a : Bool) (D : List (Brev V)) (t : Sak V) : Hendelse V → Sak V
  | .brev b => if t.stengt.isSome then t else if gyldig (fasit a) D t.brevene t.kjerne b then
      { t with kjerne := nyKjerne (fasit a) D t.brevene t.kjerne b, brevene := t.brevene ++ [b] } else t
  | .dokument _ => t
  | .ordre _ dg => if t.stengt.isSome then t else { t with stengt := some dg }

theorem stegMed_utenDok (a : Bool) (D : List (Brev V)) (h : List (Hendelse V)) (t : Sak V) :
    h.foldl (stegMed a D) t = (utenDok h).foldl (stegMed a D) t := by
  induction h generalizing t with
  | nil => rfl
  | cons x h ih =>
    cases x with
    | dokument d => simp only [utenDok, List.filter_cons, List.foldl_cons, stegMed]; exact ih t
    | brev b => simp only [utenDok, List.filter_cons, List.foldl_cons, if_true]; exact ih _
    | ordre q dg => simp only [utenDok, List.filter_cons, List.foldl_cons, if_true]; exact ih _

theorem kjoer_som_paa_forhaand (a : Bool) (h : List (Hendelse V)) (hk : Klar a h) (o : Bool) :
    let s := kjoer (fasit a) h o
    let t := h.foldl (stegMed a (alleDok a h)) (tom o)
    s.kjerne = t.kjerne ∧ s.brevene = t.brevene ∧ s.stengt = t.stengt := by
  have key : ∀ (h₂ h₁ : List (Hendelse V)) (s t : Sak V), h = h₁ ++ h₂ → s.kjerne = t.kjerne → s.brevene = t.brevene →
      s.stengt = t.stengt → (s.stengt = none → s.dok = alleDok a h₁) →
      (h₂.foldl (steg (fasit a)) s).kjerne = (h₂.foldl (stegMed a (alleDok a h)) t).kjerne ∧
      (h₂.foldl (steg (fasit a)) s).brevene = (h₂.foldl (stegMed a (alleDok a h)) t).brevene ∧
      (h₂.foldl (steg (fasit a)) s).stengt = (h₂.foldl (stegMed a (alleDok a h)) t).stengt := by
    intro h₂
    induction h₂ with
    | nil => intro _ s t _ a1 a2 a3 _; exact ⟨a1, a2, a3⟩
    | cons x h₂ ih =>
      intro h₁ s t e a1 a2 a3 a4
      have e' : h = (h₁ ++ [x]) ++ h₂ := by simp [e]
      simp only [List.foldl_cons]
      cases x with
      | dokument d =>
        apply ih (h₁ ++ [.dokument d]) _ _ e'
        · simp only [stegMed, (E1 a s d).1, a1]
        · simp only [stegMed, (E1 a s d).2.1, a2]
        · simp only [stegMed, (E1 a s d).2.2, a3]
        · intro hs
          rw [(E1 a s d).2.2] at hs
          simp only [steg, hs, Option.isSome_none, Bool.false_and, Bool.false_eq_true, if_false, f01, if_true, alleDok, List.filterMap_append]
          by_cases hv : d.velformet (fasit a) = true
          · simp only [hv, Bool.not_true, Bool.false_eq_true, if_false, Sak.dok, List.map_append]
            have := a4 hs; simp only [Sak.dok, alleDok] at this; rw [this]; simp [hv]
          · simp only [hv, Bool.not_false, if_true]; have := a4 hs; simp only [alleDok] at this; rw [this]; simp [hv]
      | ordre q dg =>
        by_cases hs : s.stengt.isSome
        · have hs' : t.stengt.isSome := by rw [← a3]; exact hs
          have x1 : steg (fasit a) s (.ordre q dg) = s := by simp [steg, hs]
          have x2 : stegMed a (alleDok a h) t (.ordre q dg) = t := by simp [stegMed, hs']
          rw [x1, x2]
          exact ih _ _ _ e' a1 a2 a3 (by intro hn; rw [hn] at hs; cases hs)
        · have hs' : ¬ t.stengt.isSome := by rw [← a3]; exact hs
          have x1 : steg (fasit a) s (.ordre q dg) = { s with stengt := some dg } := by simp [steg, hs]
          have x2 : stegMed a (alleDok a h) t (.ordre q dg) = { t with stengt := some dg } := by simp [stegMed, hs']
          rw [x1, x2]
          exact ih _ _ _ e' a1 a2 rfl (by intro hn; cases hn)
      | brev b =>
        by_cases hs : s.stengt.isSome
        · have hs' : t.stengt.isSome := by rw [← a3]; exact hs
          have x1 : steg (fasit a) s (.brev b) = s := by simp [steg, hs]
          have x2 : stegMed a (alleDok a h) t (.brev b) = t := by simp [stegMed, hs']
          rw [x1, x2]
          exact ih _ _ _ e' a1 a2 a3 (by intro hn; rw [hn] at hs; cases hs)
        · have hs0 : s.stengt = none := by simpa using hs
          have hs' : t.stengt = none := by rw [← a3]; exact hs0
          have hd := a4 hs0
          have en : ∀ n ∈ nevnt (alleDok a h) b, finnDok s.dok n = finnDok (alleDok a h) n := by
            intro n hn
            have hk' := hk h₁ b h₂ e n hn
            have split' : alleDok a h = alleDok a h₁ ++ alleDok a (.brev b :: h₂) := by
              rw [e]; simp only [alleDok, List.filterMap_append]
            rw [split'] at hk' ⊢
            rw [hd]; exact finnDok_foerste hk'
          have x1 : steg (fasit a) s (.brev b) = if gyldig (fasit a) (alleDok a h) t.brevene t.kjerne b then
              { s with kjerne := nyKjerne (fasit a) (alleDok a h) t.brevene t.kjerne b, brevene := s.brevene ++ [b] } else s := by
            simp only [steg, hs0, Option.isSome_none, Bool.false_and, Bool.false_eq_true, if_false, stegBrev, a1, a2,
              gyldig_enig _ _ _ _ _ en, kjerneEtter, f07, if_true, nyKjerne_enig _ _ _ _ _ en]
          have x2 : stegMed a (alleDok a h) t (.brev b) = if gyldig (fasit a) (alleDok a h) t.brevene t.kjerne b then
              { t with kjerne := nyKjerne (fasit a) (alleDok a h) t.brevene t.kjerne b, brevene := t.brevene ++ [b] } else t := by
            simp [stegMed, hs']
          have ad : alleDok a (h₁ ++ [.brev b]) = alleDok a h₁ := by simp [alleDok]
          rw [x1, x2]
          split
          · exact ih _ _ _ e' rfl (by simp only [a2]) a3 (by intro _; rw [ad]; exact hd)
          · exact ih _ _ _ e' a1 a2 a3 (by intro _; rw [ad]; exact hd)
  exact key h [] _ _ rfl rfl rfl rfl (by intro _; rfl)

theorem finnDok_perm {D D' : List (Brev V)} (h : D.Perm D') (hn : (D.map (·.nr)).Nodup) (n : Nr) :
    finnDok D n = finnDok D' n := by
  induction h with
  | nil => rfl
  | cons x _ ih =>
    simp only [List.map_cons, List.nodup_cons] at hn
    simp only [finnDok, List.find?_cons] at ih ⊢; split
    · rfl
    · exact ih hn.2
  | swap x y l =>
    simp only [List.map_cons, List.nodup_cons, List.mem_cons, not_or] at hn
    simp only [finnDok, List.find?_cons]
    by_cases h1 : x.nr = n <;> by_cases h2 : y.nr = n <;> simp [h1, h2]
    exact absurd (h2.trans h1.symm) hn.1.1
  | trans h1 _ ih1 ih2 => exact (ih1 hn).trans (ih2 ((h1.map _).nodup_iff.mp hn))

/-- E12: To forløp med de samme brevene i samme rekkefølge og de samme dokumentene gir samme utfall, de samme gyldige brevene
og samme frist, uansett når og i hvilken rekkefølge dokumentene er registrert. -/
theorem E12 (a : Bool) (h h' : List (Hendelse V)) (o : Bool) (hb : utenDok h = utenDok h') (hd : (alleDok a h).Perm (alleDok a h'))
    (hn : ((alleDok a h).map (·.nr)).Nodup) (hk : Klar a h) (hk' : Klar a h') :
    (kjoer (fasit a) h o).kjerne = (kjoer (fasit a) h' o).kjerne ∧ (kjoer (fasit a) h o).brevene = (kjoer (fasit a) h' o).brevene ∧
      (kjoer (fasit a) h o).stengt = (kjoer (fasit a) h' o).stengt := by
  have e1 := kjoer_som_paa_forhaand a h hk o
  have e2 := kjoer_som_paa_forhaand a h' hk' o
  have hD : stegMed a (alleDok a h) = stegMed (V := V) a (alleDok a h') := by
    funext t x
    cases x with
    | brev b =>
      have en : ∀ n ∈ nevnt (alleDok a h') b, finnDok (alleDok a h) n = finnDok (alleDok a h') n := fun n _ => finnDok_perm hd hn n
      simp only [stegMed, gyldig_enig _ _ _ _ _ en, nyKjerne_enig _ _ _ _ _ en]
    | dokument d => rfl
    | ordre q dg => rfl
  simp only at e1 e2
  rw [stegMed_utenDok, hD, hb, ← stegMed_utenDok] at e1
  exact ⟨e1.1.trans e2.1.symm, e1.2.1.trans e2.2.1.symm, e1.2.2.trans e2.2.2.symm⟩

/-- E1 for hele forløpet: Et forløp med bare dokumenter har ikke noe utfall. -/
theorem bare_dokumenter (a : Bool) (h : List (Hendelse V)) (o : Bool) (hh : utenDok h = []) :
    (kjoer (fasit a) h o).kjerne = tomKjerne (if o then .endringsordre else .ikkePaaberopt) := by
  have : ∀ (h : List (Hendelse V)) (s : Sak V), utenDok h = [] → (kjoerFra (fasit a) s h).kjerne = s.kjerne := by
    intro h; induction h with
    | nil => intro s _; rfl
    | cons x h ih =>
      intro s hh
      cases x with
      | dokument d => exact (ih _ (by simpa [utenDok] using hh)).trans (E1 a s d).1
      | brev b => simp [utenDok] at hh
      | ordre q dg => simp [utenDok] at hh
  exact this h _ hh

/-- E12, det sterkeste tilfellet: Svarer ingen brev på et dokument, er utfallet det samme som uten dokumentene. -/
theorem dokumenter_ingen_svarer_paa (a : Bool) (h : List (Hendelse V)) (o : Bool)
    (hk : ∀ b, .brev b ∈ h → ∀ n ∈ b.utsagn.flatMap (·.viser), n ∉ (alleDok a h).map (·.nr)) :
    (kjoer (fasit a) h o).kjerne = (kjoer (fasit a) (utenDok h) o).kjerne := by
  have nv : ∀ b, .brev b ∈ h → nevnt (alleDok a h) b = b.utsagn.flatMap (·.viser) := by
    intro b hb
    simp only [nevnt]
    suffices ((b.utsagn.flatMap (·.viser)).flatMap fun n => match finnDok (alleDok a h) n with
        | some d => d.utsagn.flatMap (·.viser)
        | none => []) = [] by rw [this, List.append_nil]
    rw [List.flatMap_eq_nil_iff]
    intro n hn; rw [finnDok_none.mpr (hk b hb n hn)]
  have k1 : Klar a h := by
    intro h₁ b h₂ e n hn hm
    have hb : Hendelse.brev b ∈ h := by rw [e]; simp
    rw [nv b hb] at hn
    exact absurd hm (hk b hb n hn)
  have ad : alleDok a (utenDok h) = [] := by
    simp only [alleDok, List.filterMap_eq_nil_iff, utenDok, List.mem_filter]
    intro x hx; cases x with
    | dokument d => simp at hx
    | _ => rfl
  have k2 : Klar a (utenDok h) := by intro h₁ b h₂ _ n _ hm; rw [ad] at hm; simp at hm
  have e1 := kjoer_som_paa_forhaand a h k1 o
  have e2 := kjoer_som_paa_forhaand a (utenDok h) k2 o
  simp only at e1 e2
  rw [ad] at e2
  rw [e1.1, e2.1]
  suffices ∀ (l : List (Hendelse V)) (t : Sak V), (∀ x ∈ l, x ∈ h) →
      l.foldl (stegMed a (alleDok a h)) t = l.foldl (stegMed a []) t by
    rw [this h _ (fun _ hx => hx), stegMed_utenDok a [] h]
  intro l
  induction l with
  | nil => intro t _; rfl
  | cons x l ih =>
    intro t hl
    simp only [List.foldl_cons]
    have : stegMed a (alleDok a h) t x = stegMed a [] t x := by
      cases x with
      | brev b =>
        have hb := hl _ (List.mem_cons_self _ _)
        have en : ∀ n ∈ nevnt (alleDok a h) b, finnDok [] n = finnDok (alleDok a h) n := by
          intro n hn; rw [nv b hb] at hn; rw [finnDok_none.mpr (hk b hb n hn)]; rfl
        simp only [stegMed, gyldig_enig _ _ _ _ _ en, nyKjerne_enig _ _ _ _ _ en]
      | _ => rfl
    rw [this]
    exact ih _ fun y hy => hl y (List.mem_cons_of_mem _ hy)

end Standpunkt
