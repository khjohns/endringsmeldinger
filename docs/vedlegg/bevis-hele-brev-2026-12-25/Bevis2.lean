import Bevis1

/-! # H2, H6 og H8 -/

namespace HeleBrev

/-! ## H2 -/

/-- Brevet har et nytt krav eller trekker det, eller kravet faller bort med forholdet. -/
def nullstiller (b : Brev) (s : Slag) : Bool :=
  match b.innhold with
  | .te o om _ _ => fallerBort o || (match om.hent s with | some (.krever ..) | some .trekker => true | _ => false)
  | .bh .. => false

theorem etter_nullstilling (b : Brev) (s : Slag) (hn : nullstiller b s = true) (x y : Spor) : x.etter b s = y.etter b s := by
  unfold nullstiller at hn; unfold Spor.etter
  cases hi : b.innhold with
  | bh => simp [hi] at hn
  | te o om vs g =>
    simp only [hi] at hn ⊢
    cases hf : fallerBort o
    · cases ho : om.hent s with
      | none => simp [hf, ho] at hn
      | some a => cases a <;> simp [hf, ho] at hn <;> simp [Spor.etterTe, fasit]
    · simp

/-- Sporet følger av brevene alene. -/
theorem sporet_av_brevene (h : List Hendelse) (s : Slag) :
    (kjoer fasit h).kjerne.spor.hent s = (kjoer fasit h).brevene.foldl (fun x b => x.etter b s) {} := by
  refine alltid_etter (P := fun x => x.kjerne.spor.hent s = x.brevene.foldl (fun x b => x.etter b s) {}) ?_ h {}
    (by cases s <;> rfl)
  intro x y hx
  cases y with
  | dokument d => exact hx
  | ordre o => rw [steg_ordre]; split <;> exact hx
  | brev b => rw [steg_brev]; split
              · simp [virkning_spor, hx]
              · exact hx

/-- **Historien er uten betydning.** Er brevene like fra og med det siste brevet med et nytt krav eller et trekk, og er forholdet
avklart i begge sakene eller ingen av dem, er utfallet det samme, uansett hva som er sagt før. -/
theorem H2 (h1 h2 : List Hendelse) (s : Slag) (l1 l2 bs : List Brev) (b : Brev)
    (e1 : (kjoer fasit h1).brevene = l1 ++ b :: bs) (e2 : (kjoer fasit h2).brevene = l2 ++ b :: bs)
    (hn : nullstiller b s = true)
    (hf : (kjoer fasit h1).kjerne.forhold.avklart fasit = (kjoer fasit h2).kjerne.forhold.avklart fasit) :
    (kjoer fasit h1).kjerne.utfall fasit s = (kjoer fasit h2).kjerne.utfall fasit s := by
  have e : (kjoer fasit h1).kjerne.spor.hent s = (kjoer fasit h2).kjerne.spor.hent s := by
    rw [sporet_av_brevene, sporet_av_brevene, e1, e2, List.foldl_append, List.foldl_append, List.foldl_cons, List.foldl_cons,
      etter_nullstilling b s hn]
  simp [Kjerne.utfall, Kjerne.avklart, e, hf]

/-! ## H6 -/

def Brev.kreverI (b : Brev) (s : Slag) (k : Krav) : Prop :=
  ∃ o om vs g k0 tr, b.innhold = .te o om vs g ∧ om.hent s = some (.krever k0 tr) ∧ lest k0 = lest k
def Brev.svarerI (b : Brev) (s : Slag) (sv : Svar) : Prop :=
  ∃ t om vs g, b.innhold = .bh t om vs g ∧ om.hent s = some sv
def Brev.godtarI (b : Brev) (s : Slag) : Prop :=
  ∃ o om vs g, b.innhold = .te o om vs g ∧ om.hent s = some .godtar

/-- Kravet står i et brev fra TE, svaret i et senere brev fra BH, og godtakelsen i et enda senere brev fra TE. -/
def Opphav (bs : List Brev) (s : Slag) (x : Spor) : Prop :=
  (∀ k, x.krav = some k → ∃ l b m, bs = l ++ b :: m ∧ b.kreverI s k ∧
    ∀ sv, x.svar = some sv → ∃ m1 b' m2, m = m1 ++ b' :: m2 ∧ b'.svarerI s sv ∧
      (x.godtatt = true → ∃ b'' ∈ m2, b''.godtarI s)) ∧
  (x.krav = none → x.svar = none) ∧ (x.svar = none → x.godtatt = false)

theorem Opphav.lengre {bs : List Brev} {s : Slag} {x : Spor} (h : Opphav bs s x) (c : Brev) : Opphav (bs ++ [c]) s x := by
  refine ⟨fun k hk => ?_, h.2⟩
  obtain ⟨l, b, m, e, hb, hs⟩ := h.1 k hk
  refine ⟨l, b, m ++ [c], by simp [e], hb, fun sv hv => ?_⟩
  obtain ⟨m1, b', m2, e', hb', hg⟩ := hs sv hv
  exact ⟨m1, b', m2 ++ [c], by simp [e'], hb', fun g => by
    obtain ⟨b'', hm, hb''⟩ := hg g
    exact ⟨b'', by simp [hm], hb''⟩⟩

theorem Opphav.tomt (bs : List Brev) (s : Slag) : Opphav bs s {} := by simp [Opphav]

theorem godtar_gyldig {K : Kjerne} {s : Slag} (h : handlingenKanSendes fasit K s .godtar = true) :
    ∃ k sv, (K.spor.hent s).krav = some k ∧ (K.spor.hent s).svar = some sv := by
  simp only [handlingenKanSendes] at h
  cases h1 : (K.spor.hent s).krav <;> cases h2 : (K.spor.hent s).svar <;> simp_all

theorem svar_gyldig {K : Kjerne} {s : Slag} {sv : Svar} (h : svaretKanSendes fasit K s sv = true) :
    ∃ k, (K.spor.hent s).krav = some k ∧ alleLedd (leddetKanSendes fasit K s) k sv = true := by
  simp only [svaretKanSendes, Bool.and_eq_true] at h
  have h := h.1
  cases h1 : (K.spor.hent s).krav <;> simp_all

/-- Det et gyldig brev fra TE krever av handlingen. -/
theorem gyldig_te {K : Kjerne} {b : Brev} {o om vs g} (hi : b.innhold = .te o om vs g) (h : gyldig fasit K b = true) (s : Slag)
    (a : Handling) (ha : om.hent s = some a) :
    handlingenKanSendes fasit { K with forhold := K.forhold.etterTe o, spor := .lag (sporEtterForholdet fasit K o) } s a = true := by
  unfold gyldig at h
  simp only [hi, Bool.and_eq_true] at h
  have h := h.2
  simp only [fasit, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_cons, List.all_nil] at h
  have hv := h.1.1.1.2.1
  have hf := h.1.1.1.2.2.1
  cases s
  · have ha' : om.vederlag = some a := ha
    simpa [Begge.hent, ha', fasit] using hv
  · have ha' : om.frist = some a := ha
    simpa [Begge.hent, ha', fasit] using hf

theorem gyldig_bh {K : Kjerne} {b : Brev} {t om vs g} (hi : b.innhold = .bh t om vs g) (h : gyldig fasit K b = true) (s : Slag)
    (sv : Svar) (ha : om.hent s = some sv) : svaretKanSendes fasit K s sv = true := by
  unfold gyldig at h
  simp only [hi, Bool.and_eq_true] at h
  have h := h.2
  simp only [fasit, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_cons, List.all_nil] at h
  have hv := h.1.1.1.2.1
  have hf := h.1.1.1.2.2.1
  cases s
  · have ha' : om.vederlag = some sv := ha
    simpa [Begge.hent, ha', fasit] using hv
  · have ha' : om.frist = some sv := ha
    simpa [Begge.hent, ha', fasit] using hf

theorem lest_bytt (vs : List (Navn × Varsel)) (k : Krav) : lest (k.map (byttVarsel vs)) = lest k := by
  simp [lest, List.map_map, Function.comp_def, (byttVarsel_likt vs _).1, (byttVarsel_likt vs _).2]

theorem opphavet (h : List Hendelse) (s : Slag) : Opphav (kjoer fasit h).brevene s ((kjoer fasit h).kjerne.spor.hent s) := by
  refine alltid_etter (P := fun x => Opphav x.brevene s (x.kjerne.spor.hent s)) ?_ h {} (by cases s <;> exact Opphav.tomt _ _)
  intro x y hx
  cases y with
  | dokument d => exact hx
  | ordre o => rw [steg_ordre]; split <;> exact hx
  | brev b =>
    rw [steg_brev]; split
    case isFalse => exact hx
    case isTrue hg =>
    show Opphav (x.brevene ++ [b]) s ((virkning fasit x.kjerne b).spor.hent s)
    rw [virkning_spor]
    unfold Spor.etter
    cases hi : b.innhold with
    | bh t om vs g =>
      simp only
      cases ho : om.hent s with
      | none => exact hx.lengre b
      | some sv =>
        obtain ⟨k, hk, -⟩ := svar_gyldig (gyldig_bh hi hg s sv ho)
        obtain ⟨l, c, m, e, hc, -⟩ := hx.1 k hk
        refine ⟨fun k' hk' => ?_, by simp [Spor.etterBh, hk], by simp [Spor.etterBh]⟩
        have : k' = k := by simpa [Spor.etterBh, hk] using hk'.symm
        subst this
        refine ⟨l, c, m ++ [b], by simp [e], hc, fun sv' hv' => ?_⟩
        have : sv' = sv := by simpa [Spor.etterBh] using hv'.symm
        subst this
        exact ⟨m, b, [], rfl, ⟨t, om, vs, g, hi, ho⟩, by simp [Spor.etterBh, fasit]⟩
    | te o om vs g =>
      simp only
      have hy : Opphav x.brevene s (if fallerBort o then {} else x.kjerne.spor.hent s) := by
        split
        · exact Opphav.tomt _ _
        · exact hx
      have hv := gyldig_te hi hg s
      have hh : (Begge.lag (sporEtterForholdet fasit x.kjerne o)).hent s = (if fallerBort o then {} else x.kjerne.spor.hent s) := by
        simp [sporEtterForholdet, fasit]
      generalize (if fallerBort o then {} else x.kjerne.spor.hent s) = z at hy hh ⊢
      cases ho : om.hent s with
      | none => exact hy.lengre b
      | some a =>
        cases a with
        | trekker => exact Opphav.tomt _ _
        | krever k tr =>
          refine ⟨fun k' hk' => ?_, by simp [Spor.etterTe, fasit], by simp [Spor.etterTe, fasit]⟩
          have : k = k' := by simpa [Spor.etterTe, fasit] using hk'
          exact ⟨x.brevene, b, [], rfl, ⟨o, om, vs, g, k, tr, hi, ho, by rw [this]⟩, by simp [Spor.etterTe, fasit]⟩
        | godtar =>
          obtain ⟨k, sv, hk, hs⟩ := godtar_gyldig (hv _ ho)
          simp only [hh] at hk hs
          refine ⟨fun k' hk' => ?_, by simp [Spor.etterTe, hk], by simp [Spor.etterTe, hs]⟩
          obtain ⟨l, c, m, e, hc, hr⟩ := hy.1 k' hk'
          refine ⟨l, c, m ++ [b], by simp [e], hc, fun sv' hv' => ?_⟩
          obtain ⟨m1, b', m2, e', hb', -⟩ := hr sv' hv'
          exact ⟨m1, b', m2 ++ [b], by simp [e'], hb', fun _ => ⟨b, by simp, o, om, vs, g, hi, ho⟩⟩
        | viserTil ws =>
          refine ⟨fun k' hk' => ?_, fun hn => ?_, fun hn => ?_⟩
          · obtain ⟨k0, hk0, rfl⟩ : ∃ k0, z.krav = some k0 ∧ k0.map (byttVarsel ws) = k' := by
              simpa [Spor.etterTe, fasit] using hk'
            obtain ⟨l, c, m, e, hc, hr⟩ := (hy.lengre b).1 k0 hk0
            obtain ⟨o', om', vs', g', k1, tr, h1, h2, h3⟩ := hc
            refine ⟨l, c, m, e, ⟨o', om', vs', g', k1, tr, h1, h2, by rw [h3, lest_bytt]⟩, ?_⟩
            simpa [Spor.etterTe, fasit] using hr
          · have : z.krav = none := by simpa [Spor.etterTe, fasit] using hn
            simpa [Spor.etterTe, fasit] using hy.2.1 this
          · have : z.svar = none := by simpa [Spor.etterTe, fasit] using hn
            simpa [Spor.etterTe, fasit] using hy.2.2 this

/-- **I summen er bare det partene har sagt det samme om.** Er noe avklart, er forholdet avklart, og det finnes et brev der TE krevde det, et
senere brev der BH svarte på det, og et enda senere brev der TE godtok svaret, eller så godkjente BH alt som krevd. Tallene er dem
som gjelder når alle innsigelsene fører fram. -/
theorem H6 (h : List Hendelse) (s : Slag) (e : List (Navn × Oppgjoer))
    (he : (kjoer fasit h).kjerne.avklart fasit s = some e) :
    (kjoer fasit h).kjerne.forhold.avklart fasit = true ∧
    ∃ l b m b' n k sv, (kjoer fasit h).brevene = l ++ b :: (m ++ b' :: n) ∧ b.kreverI s k ∧ b'.svarerI s sv ∧
      ((∃ b'' ∈ n, b''.godtarI s) ∨ stemmer k sv = true) ∧
      e = List.zipWith (fun p t => (p.navn, t.foerst)) k sv := by
  obtain ⟨h1, -, h3⟩ := opphavet h s
  simp only [Kjerne.avklart, fasit, Bool.not_true, Bool.or_false] at he
  split at he
  case isFalse => simp at he
  case isTrue hf =>
  refine ⟨hf, ?_⟩
  simp only [Spor.sammenfall] at he
  split at he
  case h_2 => simp at he
  case h_1 k sv hk hs =>
  split at he
  case isFalse => simp at he
  case isTrue hg =>
  obtain ⟨l, b, m, e1, hb, hr⟩ := h1 k hk
  obtain ⟨m1, b', m2, e2, hb', hr'⟩ := hr sv hs
  refine ⟨l, b, m1, b', m2, k, sv, by simp only [fasit] at e1 ⊢; rw [e1, e2], hb, hb', ?_, by simpa using he.symm⟩
  rcases (by simpa using hg : _ ∨ _) with hg | hg
  · exact .inl (hr' hg)
  · exact .inr (by simp only [Spor.fulltSamsvar, Bool.and_eq_true] at hg; exact hg.1.2)

/-- Summen er summen av de beløpene. Følger av definisjonen. -/
theorem H6_summen (K : Kjerne) : summen fasit K = (((K.avklart fasit .vederlag).getD []).map (·.2.tall)).sum := rfl

/-! ## H8 -/

theorem mem_unike {β : Type} [DecidableEq β] (x : β) : ∀ l : List β, x ∈ unike l ↔ x ∈ l
  | [] => by simp [unike]
  | y :: l => by
    simp only [unike]
    split
    · rename_i h
      rw [mem_unike x l, List.mem_cons]
      exact ⟨.inr, fun h' => h'.elim (fun e => e ▸ h) id⟩
    · rw [List.mem_cons, List.mem_cons, mem_unike x l]

theorem har_mem {α : Type} (t : Tilfeller α) (i : Innsigelse) : i ∈ t.innsigelser ↔ t.har i = true := by
  rw [Tilfeller.innsigelser, mem_unike]
  induction t with
  | alltid => simp [Tilfeller.nevner, Tilfeller.har]
  | hvis j ja nei h1 h2 => simp [Tilfeller.nevner, Tilfeller.har, h1, h2, or_assoc]

theorem naar_likt {α : Type} (t : Tilfeller α) (S T : List Innsigelse) (h : ∀ i, t.har i = true → (i ∈ S ↔ i ∈ T)) :
    t.naar S = t.naar T := by
  induction t with
  | alltid a => rfl
  | hvis i ja nei ih1 ih2 =>
    have hi := h i (by simp [Tilfeller.har])
    have h1 := ih1 fun j hj => h j (by simp [Tilfeller.har, hj])
    have h2 := ih2 fun j hj => h j (by simp [Tilfeller.har, hj])
    simp only [Tilfeller.naar, h1, h2]
    by_cases hS : i ∈ S
    · simp [hS, hi.1 hS]
    · have hT : i ∉ T := fun hT => hS (hi.2 hT)
      simp [hS, hT]

theorem foerst_naar {α : Type} (t : Tilfeller α) (T : List Innsigelse) (h : ∀ i, t.har i = true → i ∈ T) : t.foerst = t.naar T := by
  induction t with
  | alltid a => rfl
  | hvis i ja nei ih1 _ =>
    simp [Tilfeller.foerst, Tilfeller.naar, h i (by simp [Tilfeller.har]), ih1 fun j hj => h j (by simp [Tilfeller.har, hj])]

theorem filter_delmengde {β : Type} (p : β → Bool) (l : List β) : l.filter p ∈ delmengder l := by
  induction l with
  | nil => simp [delmengder]
  | cons x xs ih =>
    simp only [List.filter_cons, delmengder]
    split
    · exact List.mem_append_right _ (List.mem_map.2 ⟨_, ih, rfl⟩)
    · exact List.mem_append_left _ ih

/-- Det leddet sier når `T` fører fram, er det det sier for et av tilfellene som er kontrollert. -/
theorem naar_filter (t : Tilfeller Oppgjoer) (T : List Innsigelse) :
    t.naar T = t.naar (t.innsigelser.filter fun i => decide (i ∈ T)) :=
  naar_likt t _ _ fun i hi => by simp [(har_mem t i).2 hi]

/-- **Fører flere innsigelser fram, får TE ikke mer, og aldri mer enn kravet.** Det gjelder for alle tilfeller, ikke bare dem svaret
nevner. Fører en innsigelse som gir tap, fram, er tallet 0. -/
theorem H8 (K : Kjerne) (s : Slag) (p : Kravpost) (t : Tilfeller Oppgjoer) (h : leddetKanSendes fasit K s p t = true)
    (S T : List Innsigelse) (hST : ∀ i ∈ S, i ∈ T) :
    ikkeMer (t.naar T) (t.naar S) = true ∧ ikkeMer (t.naar T) p.oppgjoer = true ∧
    ((∃ i ∈ T, t.har i = true ∧ i.tap = true) → t.naar T = .sum 0) := by
  simp only [leddetKanSendes, fasit, Bool.and_eq_true, List.all_eq_true, Bool.not_true, Bool.false_or] at h
  obtain ⟨⟨⟨⟨⟨-, -⟩, -⟩, h1⟩, h2⟩, h3⟩ := h.2 _ (filter_delmengde (fun i => decide (i ∈ T)) t.innsigelser)
  rw [naar_filter t T, naar_filter t S]
  refine ⟨?_, h1, ?_⟩
  · have := h3 _ (filter_delmengde (fun i => decide (i ∈ S)) t.innsigelser)
    rcases (by simpa only [Bool.or_eq_true] using this : _ ∨ _) with h | h
    · exfalso
      have : ((t.innsigelser.filter fun i => decide (i ∈ S)).all fun x =>
          decide (x ∈ t.innsigelser.filter fun i => decide (i ∈ T))) = true := by
        simp only [List.all_eq_true, decide_eq_true_eq, List.mem_filter]
        exact fun i hi => ⟨hi.1, hST i hi.2⟩
      rw [Bool.not_eq_true'] at h
      exact Bool.noConfusion (h.symm.trans this)
    · exact h
  · rintro ⟨i, hi, hh, ht⟩
    rcases (by simpa only [Bool.or_eq_true] using h2 : _ ∨ _) with h | h
    · exfalso
      have : ((t.innsigelser.filter fun i => decide (i ∈ T)).any (·.tap)) = true :=
        List.any_eq_true.2 ⟨i, by simp [hi, (har_mem t i).2 hh], ht⟩
      rw [Bool.not_eq_true'] at h
      exact Bool.noConfusion (h.symm.trans this)
    · exact of_decide_eq_true h

/-- For beløp: `a` når færre innsigelser fører fram, og `b` når flere gjør det. -/
theorem H8_tall (K : Kjerne) (s : Slag) (n k a b : Nat) (vs) (t : Tilfeller Oppgjoer)
    (h : leddetKanSendes fasit K s ⟨n, .sum k, vs⟩ t = true) (S T : List Innsigelse) (hST : ∀ i ∈ S, i ∈ T)
    (hS : t.naar S = .sum a) (hT : t.naar T = .sum b) : b ≤ a ∧ a ≤ k := by
  have h1 := (H8 K s _ t h S T hST).1
  have h2 := (H8 K s _ t h S S fun _ => id).2.1
  rw [hS, hT] at h1
  rw [hS] at h2
  exact ⟨by simpa [ikkeMer] using h1, by simpa [ikkeMer] using h2⟩

/-- Det første tallet er ikke høyere enn kravet. -/
def innenfor (p : Kravpost) (t : Tilfeller Oppgjoer) : Bool := ikkeMer t.foerst p.oppgjoer

theorem alleLedd_mono {f g : Kravpost → Tilfeller Oppgjoer → Bool} (hfg : ∀ p t, f p t = true → g p t = true) :
    ∀ (k : Krav) (sv : Svar), alleLedd f k sv = true → alleLedd g k sv = true
  | [], [], _ => rfl
  | p :: k, t :: sv, h => by
    simp only [alleLedd, Bool.and_eq_true] at h ⊢
    exact ⟨hfg _ _ h.1, alleLedd_mono hfg k sv h.2⟩
  | [], _ :: _, h => by simp [alleLedd] at h
  | _ :: _, [], h => by simp [alleLedd] at h

theorem alleLedd_bytt (ws) : ∀ (k : Krav) (sv : Svar), alleLedd innenfor k sv = true → alleLedd innenfor (k.map (byttVarsel ws)) sv = true
  | [], [], _ => rfl
  | p :: k, t :: sv, h => by
    simp only [alleLedd, Bool.and_eq_true, List.map_cons] at h ⊢
    exact ⟨by simpa [innenfor, (byttVarsel_likt ws p).2] using h.1, alleLedd_bytt ws k sv h.2⟩
  | [], _ :: _, h => by simp [alleLedd] at h
  | _ :: _, [], h => by simp [alleLedd] at h

theorem svaret_innenfor (h : List Hendelse) (s : Slag) : ∀ k sv, ((kjoer fasit h).kjerne.spor.hent s).krav = some k →
    ((kjoer fasit h).kjerne.spor.hent s).svar = some sv → alleLedd innenfor k sv = true := by
  refine alltid_etter (P := fun x => ∀ k sv, (x.kjerne.spor.hent s).krav = some k → (x.kjerne.spor.hent s).svar = some sv →
    alleLedd innenfor k sv = true) ?_ h {} (by cases s <;> simp [Begge.hent])
  intro x y hx
  cases y with
  | dokument d => exact hx
  | ordre o => rw [steg_ordre]; split <;> exact hx
  | brev b =>
    rw [steg_brev]; split
    case isFalse => exact hx
    case isTrue hg =>
    show ∀ k sv, ((virkning fasit x.kjerne b).spor.hent s).krav = some k → ((virkning fasit x.kjerne b).spor.hent s).svar = some sv → _
    rw [virkning_spor]; unfold Spor.etter
    cases hi : b.innhold with
    | bh t om vs g =>
      simp only
      cases ho : om.hent s with
      | none => exact hx
      | some sv =>
        obtain ⟨k, hk, hl⟩ := svar_gyldig (gyldig_bh hi hg s sv ho)
        intro k' sv' hk' hs'
        have e1 : k = k' := by simpa [Spor.etterBh, hk] using hk'
        have e2 : sv = sv' := by simpa [Spor.etterBh] using hs'
        subst e1; subst e2
        refine alleLedd_mono (fun p t ht => ?_) k sv hl
        have := (H8 _ _ _ _ ht [] t.innsigelser (by simp)).2.1
        rwa [← foerst_naar t _ fun i hi => (har_mem t i).2 hi] at this
    | te o om vs g =>
      simp only
      have hy : ∀ k sv, (if fallerBort o then {} else x.kjerne.spor.hent s : Spor).krav = some k →
          (if fallerBort o then {} else x.kjerne.spor.hent s : Spor).svar = some sv → alleLedd innenfor k sv = true := by
        split
        · simp
        · exact hx
      generalize (if fallerBort o then {} else x.kjerne.spor.hent s) = z at hy ⊢
      cases ho : om.hent s with
      | none => exact hy
      | some a =>
        cases a with
        | krever k tr => simp [Spor.etterTe, fasit]
        | trekker => simp [Spor.etterTe]
        | godtar => exact hy
        | viserTil ws =>
          intro k' sv' hk' hs'
          obtain ⟨k0, hk0, rfl⟩ : ∃ k0, z.krav = some k0 ∧ k0.map (byttVarsel ws) = k' := by simpa [Spor.etterTe, fasit] using hk'
          exact alleLedd_bytt ws k0 sv' (hy k0 sv' hk0 (by simpa [Spor.etterTe, fasit] using hs'))

theorem zip_innenfor : ∀ (k : Krav) (sv : Svar), alleLedd innenfor k sv = true →
    ∀ x ∈ List.zipWith (fun (p : Kravpost) (t : Tilfeller Oppgjoer) => (p.navn, t.foerst)) k sv,
      ∃ p ∈ k, p.navn = x.1 ∧ ikkeMer x.2 p.oppgjoer = true
  | [], _, _, _, hx => by simp at hx
  | _ :: _, [], _, _, hx => by simp at hx
  | p :: k, t :: sv, h, x, hx => by
    simp only [alleLedd, Bool.and_eq_true] at h
    simp only [List.zipWith_cons_cons, List.mem_cons] at hx
    rcases hx with rfl | hx
    · exact ⟨p, List.mem_cons_self _ _, rfl, h.1⟩
    · obtain ⟨q, hq, h1, h2⟩ := zip_innenfor k sv h.2 x hx
      exact ⟨q, List.mem_cons_of_mem _ hq, h1, h2⟩

/-- Det er aldri sammenfall om mer enn det TE krever i kravet som står. -/
theorem H8_sammenfallet (h : List Hendelse) (s : Slag) (e) (he : ((kjoer fasit h).kjerne.spor.hent s).sammenfall fasit = some e) :
    ∃ k, ((kjoer fasit h).kjerne.spor.hent s).krav = some k ∧ ∀ x ∈ e, ∃ p ∈ k, p.navn = x.1 ∧ ikkeMer x.2 p.oppgjoer = true := by
  have hi := svaret_innenfor h s
  simp only [Spor.sammenfall] at he
  split at he
  case h_2 => simp at he
  case h_1 k sv hk hs =>
  split at he
  case isFalse => simp at he
  have : e = List.zipWith (fun p t => (p.navn, t.foerst)) k sv := by simpa [fasit] using he.symm
  subst this
  exact ⟨k, hk, zip_innenfor k sv (hi k sv hk hs)⟩

end HeleBrev
