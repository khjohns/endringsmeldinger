import Bevis1

/-! # H2, H6 og H8 -/

namespace HeleBrev

variable (ar : Arv)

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
    (kjoer fasit h ar).kjerne.spor.hent s = (kjoer fasit h ar).brevene.foldl (fun x b => x.etter b s) {} := by
  refine alltid_etter (P := fun x => x.kjerne.spor.hent s = x.brevene.foldl (fun x b => x.etter b s) {}) ?_ h (nySak ar)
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
    (e1 : (kjoer fasit h1 ar).brevene = l1 ++ b :: bs) (e2 : (kjoer fasit h2 ar).brevene = l2 ++ b :: bs)
    (hn : nullstiller b s = true)
    (hf : (kjoer fasit h1 ar).kjerne.forhold.avklart fasit = (kjoer fasit h2 ar).kjerne.forhold.avklart fasit) :
    (kjoer fasit h1 ar).kjerne.utfall fasit s = (kjoer fasit h2 ar).kjerne.utfall fasit s := by
  have e : (kjoer fasit h1 ar).kjerne.spor.hent s = (kjoer fasit h2 ar).kjerne.spor.hent s := by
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
    ∃ k, (K.spor.hent s).krav = some k ∧ alleLedd (Ledd.kanSendes fasit K s) k sv = true := by
  simp only [svaretKanSendes, Bool.and_eq_true] at h
  have h := h.1
  cases h1 : (K.spor.hent s).krav <;> simp_all

/-- Saken slik den er etter det TE sier om forholdet i brevet. -/
def Kjerne.etterForholdet (K : Kjerne) (o : Option OmForholdet) : Kjerne :=
  { K with forhold := K.forhold.etterTe o, spor := .lag (sporEtterForholdet fasit K o) }

/-- Hva som skal til for at et brev fra TE er gyldig. -/
structure GyldigTe (K : Kjerne) (b : Brev) (o : Option OmForholdet) (om : Begge (Option Handling)) (vs : List (Punkt × Nat)) (g : List Varsel) : Prop where
  aapen : erStengt fasit K = false ∨ b.retterBareDatoer = true
  begynt : K.begynt = true ∨ ∃ p, o = some (.paaberoper p)
  forholdet : o.all (forholdetKanSendes fasit K) = true
  handlingene : ∀ s, (om.hent s).all (handlingenKanSendes fasit (K.etterForholdet o) s) = true
  begrunnelsene : g.all (kanBegrunnes K (((K.etterForholdet o).spor.hent .frist).etterTe fasit om.frist).krav) = true
  varslene : ∀ x ∈ vs, (x.1.harGrunn = true ∨ x.2 = 0) ∧ ⟨x.1, .brev b.nr, x.2⟩ ∉ b.innhold.varsler
  datoene : datoeneKanStemme fasit K (K.forhold.etterTe o).paaberopt o om b = true
  dokumentene : spurtIKanStemme (kravetI om.frist) b = true
  korrigeringen : b.korrigererForSeg = true

theorem gyldig_te_iff {K : Kjerne} {b : Brev} {o om vs g} (hi : b.innhold = .te o om vs g) : gyldig fasit K b = true ↔ GyldigTe K b o om vs g := by
  have e : gyldig fasit K b = ((!erStengt fasit K || b.retterBareDatoer) &&
      ((K.begynt || false || (match (generalizing := false) o with | some (.paaberoper _) => true | _ => false)) && o.all (forholdetKanSendes fasit K) &&
      [Slag.vederlag, .frist].all (fun s => (om.hent s).all (handlingenKanSendes fasit (K.etterForholdet o) s)) &&
      g.all (kanBegrunnes K (((K.etterForholdet o).spor.hent .frist).etterTe fasit om.frist).krav) &&
      vs.all (fun (p, g) => (p.harGrunn || decide (g = 0)) && decide (⟨p, .brev b.nr, g⟩ ∉ b.innhold.varsler)) &&
      datoeneKanStemme fasit K (K.forhold.etterTe o).paaberopt o om b && spurtIKanStemme (kravetI om.frist) b && b.korrigererForSeg)) := by
    simp only [gyldig, hi]; rfl
  rw [e]
  simp only [Bool.and_eq_true, Bool.or_eq_true, Bool.not_eq_true', Bool.or_false]
  constructor
  · rintro ⟨h0, ⟨⟨⟨⟨⟨⟨h1, h2⟩, h3⟩, h4⟩, h5⟩, h6⟩, h7⟩, h8⟩
    refine ⟨h0, h1.imp_right ?_, h2, fun s => List.all_eq_true.1 h3 s (by cases s <;> simp), h4, fun x hx => ?_, h6, h7, h8⟩
    · intro h; split at h
      · exact ⟨_, rfl⟩
      · simp at h
    · simpa using List.all_eq_true.1 h5 x hx
  · rintro ⟨h0, h1, h2, h3, h4, h5, h6, h7, h8⟩
    refine ⟨h0, ⟨⟨⟨⟨⟨⟨h1.imp_right ?_, h2⟩, List.all_eq_true.2 fun s _ => h3 s⟩, h4⟩, List.all_eq_true.2 fun x hx => ?_⟩, h6⟩, h7⟩, h8⟩
    · rintro ⟨p, rfl⟩; rfl
    · simpa using h5 x hx

/-- Hva som skal til for at et brev fra BH er gyldig. -/
structure GyldigBh (K : Kjerne) (b : Brev) (t : Option (Tilfeller Standpunkt)) (om : Begge (Option Svar)) (vs : List (Varsel × Bool)) (g : Option Varsel) : Prop where
  aapen : erStengt fasit K = false
  begynt : K.begynt = true
  forholdet : t.all (svaretOmForholdetKanSendes fasit K) = true
  svarene : ∀ s, (om.hent s).all (svaretKanSendes fasit K s) = true
  varslene : vs.all (fun (v, i) => varseletKanBesvares fasit K v i) = true
  forespoerselen : g.all (kanSpoerres fasit K) = true
  datoene : b.om.datoer = [] ∧ b.om.spurtI = [] ∧ ∀ x ∈ b.om.foerstGitt, x.2 ≤ b.dato

theorem gyldig_bh_iff {K : Kjerne} {b : Brev} {t om vs g} (hi : b.innhold = .bh t om vs g) : gyldig fasit K b = true ↔ GyldigBh K b t om vs g := by
  have e : gyldig fasit K b = ((!erStengt fasit K || b.retterBareDatoer) && (K.begynt && t.all (svaretOmForholdetKanSendes fasit K) &&
      [Slag.vederlag, .frist].all (fun s => (om.hent s).all (svaretKanSendes fasit K s)) &&
      vs.all (fun (v, i) => varseletKanBesvares fasit K v i) && g.all (kanSpoerres fasit K) &&
      b.om.datoer.isEmpty && b.om.spurtI.isEmpty && b.om.foerstGitt.all fun x => decide (x.2 ≤ b.dato))) := by
    simp only [gyldig, hi]; rfl
  have er : b.retterBareDatoer = false := by simp [Brev.retterBareDatoer, hi]
  rw [e, er]
  simp only [Bool.and_eq_true, Bool.or_false, Bool.not_eq_true', List.isEmpty_iff]
  constructor
  · rintro ⟨h0, ⟨⟨⟨⟨⟨⟨h1, h2⟩, h3⟩, h4⟩, h5⟩, h6⟩, h7⟩, h8⟩
    exact ⟨h0, h1, h2, fun s => List.all_eq_true.1 h3 s (by cases s <;> simp), h4, h5, h6, h7, fun x hx => by simpa using List.all_eq_true.1 h8 x hx⟩
  · rintro ⟨h0, h1, h2, h3, h4, h5, h6, h7, h8⟩
    exact ⟨h0, ⟨⟨⟨⟨⟨⟨h1, h2⟩, List.all_eq_true.2 fun s _ => h3 s⟩, h4⟩, h5⟩, h6⟩, h7⟩, List.all_eq_true.2 fun x hx => by simpa using h8 x hx⟩

/-- Det et gyldig brev fra TE krever av handlingen. -/
theorem gyldig_te {K : Kjerne} {b : Brev} {o om vs g} (hi : b.innhold = .te o om vs g) (h : gyldig fasit K b = true) (s : Slag)
    (a : Handling) (ha : om.hent s = some a) : handlingenKanSendes fasit (K.etterForholdet o) s a = true := by
  simpa [ha] using ((gyldig_te_iff hi).1 h).handlingene s

theorem gyldig_bh {K : Kjerne} {b : Brev} {t om vs g} (hi : b.innhold = .bh t om vs g) (h : gyldig fasit K b = true) (s : Slag)
    (sv : Svar) (ha : om.hent s = some sv) : svaretKanSendes fasit K s sv = true := by
  simpa [ha] using ((gyldig_bh_iff hi).1 h).svarene s

theorem lest_bytt (vs : List (Navn × Varsel × Varsel)) (k : Krav) : lest (k.map (byttVarsel vs)) = lest k := by
  simp [lest, List.map_map, Function.comp_def, (byttVarsel_likt vs _).1, (byttVarsel_likt vs _).2]

theorem opphavet (h : List Hendelse) (s : Slag) : Opphav (kjoer fasit h ar).brevene s ((kjoer fasit h ar).kjerne.spor.hent s) := by
  refine alltid_etter (P := fun x => Opphav x.brevene s (x.kjerne.spor.hent s)) ?_ h (nySak ar) (by cases s <;> exact Opphav.tomt _ _)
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
      have hh : (x.kjerne.etterForholdet o).spor.hent s = (if fallerBort o then {} else x.kjerne.spor.hent s) := by
        simp [Kjerne.etterForholdet, sporEtterForholdet, fasit]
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
som gjelder når alle innsigelsene fører fram, og en kravpost BH ber om tilbud for, er ikke med. -/
theorem H6 (h : List Hendelse) (s : Slag) (e : List (Navn × Oppgjoer))
    (he : (kjoer fasit h ar).kjerne.avklart fasit s = some e) :
    (kjoer fasit h ar).kjerne.forhold.avklart fasit = true ∧
    ∃ l b m b' n k sv, (kjoer fasit h ar).brevene = l ++ b :: (m ++ b' :: n) ∧ b.kreverI s k ∧ b'.svarerI s sv ∧
      ((∃ b'' ∈ n, b''.godtarI s) ∨ stemmer fasit k sv = true) ∧
      e = (List.zipWith (Ledd.sammenfall fasit) k sv).filterMap id := by
  obtain ⟨h1, -, h3⟩ := opphavet ar h s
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

theorem alle_naar {α : Type} (f : α → Bool) (T : List Innsigelse) (t : Tilfeller α) (h : t.alle f = true) : f (t.naar T) = true := by
  induction t with
  | alltid a => exact h
  | hvis i a nei ih =>
    simp only [Tilfeller.alle, Bool.and_eq_true] at h
    simp only [Tilfeller.naar]
    split
    · exact h.1
    · exact ih h.2

theorem alle_mono {α : Type} {f g : α → Bool} (hfg : ∀ a, f a = true → g a = true) (t : Tilfeller α) (h : t.alle f = true) : t.alle g = true := by
  induction t with
  | alltid a => exact hfg _ h
  | hvis i a nei ih => simp only [Tilfeller.alle, Bool.and_eq_true] at h ⊢; exact ⟨hfg _ h.1, ih h.2⟩

theorem foerst_naar {α : Type} (t : Tilfeller α) : t.foerst = t.naar t.innsigelser := by
  cases t with
  | alltid a => rfl
  | hvis i a nei => simp [Tilfeller.foerst, Tilfeller.naar, Tilfeller.innsigelser]

/-- Det kontrollen av et ledd sier om hver innsigelse og hvert tall. -/
theorem ledd_gyldig {K : Kjerne} {s : Slag} {p : Kravpost} {t : Tilfeller Oppgjoer} (h : leddetKanSendes fasit K s p t = true) :
    (∀ i ∈ t.innsigelser, kanGjoeres fasit K s p i = true) ∧ t.hver (tallKanStemme fasit p) = true ∧
    t.alle (fun a => (decide (s ≠ .frist) || a.erSum) && ikkeMer a p.oppgjoer && delerKanStemme s p t.spurtOm a) = true := by
  simp only [leddetKanSendes, Bool.and_eq_true, List.all_eq_true] at h
  exact ⟨h.1.1.1.1.1, h.1.1.1.1.2, by simpa [fasit] using h.1.1.1.2⟩

theorem tall_gyldig {p : Kravpost} {i a nei} (h : tallKanStemme fasit p i a nei = true) :
    (∀ j ∈ nei.innsigelser, i.plass < j.plass) ∧ nei.alle (ikkeMer a) = true ∧ (i.tap p = true → a.samlet = .sum 0) ∧
    delerStaar p i a nei.foerst = true := by
  simp only [tallKanStemme, fasit, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_eq_true, decide_eq_true_eq] at h
  obtain ⟨⟨⟨⟨⟨h1, h2⟩, h3⟩, -⟩, -⟩, h5⟩ := h
  exact ⟨h1, h2, fun ht => by simpa [ht] using h3, h5⟩

theorem ikkeMer_selv (o : Oppgjoer) : ikkeMer o o = true := by simp [ikkeMer]

theorem faller_naar {p : Kravpost} (S T : List Innsigelse) (hST : ∀ i ∈ S, i ∈ T) (t : Tilfeller Oppgjoer)
    (h : t.hver (tallKanStemme fasit p) = true) : ikkeMer (t.naar T) (t.naar S) = true := by
  induction t with
  | alltid a => exact ikkeMer_selv a
  | hvis i a nei ih =>
    simp only [Tilfeller.hver, Bool.and_eq_true] at h
    simp only [Tilfeller.naar]
    by_cases hS : i ∈ S
    · rw [if_pos hS, if_pos (hST i hS)]; exact ikkeMer_selv a
    · rw [if_neg hS]
      by_cases hT : i ∈ T
      · rw [if_pos hT]; exact alle_naar _ S nei (tall_gyldig h.1).2.1
      · rw [if_neg hT]; exact ih h.2

theorem null_er_minst {a b : Oppgjoer} (h : ikkeMer a b = true) (hb : b.samlet = .sum 0) (hs : a.erSum = true) : a.samlet = .sum 0 := by
  have : b.erSum = true ∧ b.tall = 0 := by cases b <;> simp_all [Oppgjoer.samlet, Oppgjoer.erSum, Oppgjoer.tall]
  cases a <;> simp_all [ikkeMer, Oppgjoer.erSum, Oppgjoer.samlet, Oppgjoer.tall]

/-- Tallet når det er tap, er 0: Innsigelsene foran er også tap, eller tallene deres er ikke høyere. -/
theorem tap_naar {K : Kjerne} {s : Slag} {p : Kravpost} (T : List Innsigelse) (i : Innsigelse) (hi : i ∈ T) (ht : i.tap p = true)
    (t : Tilfeller Oppgjoer) (hk : ∀ i ∈ t.innsigelser, kanGjoeres fasit K s p i = true)
    (h : t.hver (tallKanStemme fasit p) = true) (hd : t.alle (fun a => decide (s ≠ .frist) || a.erSum) = true)
    (hh : i ∈ t.innsigelser) : (t.naar T).samlet = .sum 0 := by
  induction t with
  | alltid a => simp [Tilfeller.innsigelser] at hh
  | hvis j a nei ih =>
    simp only [Tilfeller.hver, Tilfeller.alle, Tilfeller.innsigelser, Bool.and_eq_true, List.mem_cons] at h hd hk hh
    simp only [Tilfeller.naar]
    by_cases e : i = j
    · subst e; rw [if_pos hi]; exact (tall_gyldig h.1).2.2.1 ht
    have hn : i ∈ nei.innsigelser := hh.resolve_left e
    have rest := ih (fun x hx => hk x (.inr hx)) h.2 hd.2 hn
    split
    · have hp := (tall_gyldig h.1).1 i hn
      have h0 := alle_naar _ T nei (tall_gyldig h.1).2.1
      cases s with
      | frist => exact null_er_minst h0 rest (by simpa using hd.1)
      | vederlag =>
        exfalso
        have hki := hk i (.inr hn)
        cases i with
        | ikkeHindret => simp [kanGjoeres] at hki
        | annenForm => simp [Innsigelse.tap] at ht
        | ingenJustering => simp [Innsigelse.tap] at ht
        | forSent q bare => cases q <;> simp [kanGjoeres, innsigelsenPasser, Innsigelse.tap, Innsigelse.plass] at hki ht hp
    · exact rest

/-- **Fører flere innsigelser fram, får TE ikke mer, og aldri mer enn kravet.** Det gjelder for alle tilfeller, ikke bare dem svaret
har et tall for. Fører en innsigelse som gir tap, fram, er tallet 0. -/
theorem H8 (K : Kjerne) (s : Slag) (p : Kravpost) (t : Tilfeller Oppgjoer) (h : leddetKanSendes fasit K s p t = true)
    (S T : List Innsigelse) (hST : ∀ i ∈ S, i ∈ T) :
    ikkeMer (t.naar T) (t.naar S) = true ∧ ikkeMer (t.naar T) p.oppgjoer = true ∧
    ((∃ i ∈ T, i ∈ t.innsigelser ∧ i.tap p = true) → (t.naar T).samlet = .sum 0) := by
  obtain ⟨h1, h2, h3⟩ := ledd_gyldig h
  refine ⟨faller_naar S T hST t h2, ?_, ?_⟩
  · have := alle_naar _ T t h3
    simp only [Bool.and_eq_true] at this
    exact this.1.2
  · rintro ⟨i, hi, hh, ht⟩
    refine tap_naar T i hi ht t h1 h2 ?_ hh
    exact alle_mono (fun a h => by simp only [Bool.and_eq_true] at h; exact h.1.1) t h3

/-- Innsigelsene i svaret står i rekkefølgen i punkt 15, hver høyst én gang. Følger av
definisjonen. -/
theorem svaret_i_rekkefoelge (p : Kravpost) (t : Tilfeller Oppgjoer) (h : t.hver (tallKanStemme fasit p) = true) :
    t.innsigelser.Pairwise fun i j => i.plass < j.plass := by
  induction t with
  | alltid a => exact .nil
  | hvis i a nei ih =>
    simp only [Tilfeller.hver, Bool.and_eq_true] at h
    exact .cons (tall_gyldig h.1).1 (ih h.2)

/-- For beløp: `a` når færre innsigelser fører fram, og `b` når flere gjør det. -/
theorem H8_tall (K : Kjerne) (s : Slag) (n k a b : Nat) (vs ss) (t : Tilfeller Oppgjoer)
    (h : leddetKanSendes fasit K s ⟨n, .sum k, vs, ss⟩ t = true) (S T : List Innsigelse) (hST : ∀ i ∈ S, i ∈ T)
    (hS : t.naar S = .sum a) (hT : t.naar T = .sum b) : b ≤ a ∧ a ≤ k := by
  have h1 := (H8 K s _ t h S T hST).1
  have h2 := (H8 K s _ t h S S fun _ => id).2.1
  rw [hS, hT] at h1
  rw [hS] at h2
  exact ⟨by simpa [ikkeMer, Oppgjoer.erSum, Oppgjoer.tall] using h1, by simpa [ikkeMer, Oppgjoer.erSum, Oppgjoer.tall] using h2⟩

theorem ikkeMer_samlet (a b : Oppgjoer) : ikkeMer a.samlet b = ikkeMer a b := by cases a <;> rfl

/-- Det første tallet er ikke høyere enn kravet. -/
def innenfor (p : Kravpost) (l : Ledd) : Bool := ikkeMer l.svar.foerst.samlet p.oppgjoer

theorem alleLedd_mono {f g : Kravpost → Ledd → Bool} (hfg : ∀ p t, f p t = true → g p t = true) :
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

theorem svaret_innenfor (h : List Hendelse) (s : Slag) : ∀ k sv, ((kjoer fasit h ar).kjerne.spor.hent s).krav = some k →
    ((kjoer fasit h ar).kjerne.spor.hent s).svar = some sv → alleLedd innenfor k sv = true := by
  refine alltid_etter (P := fun x => ∀ k sv, (x.kjerne.spor.hent s).krav = some k → (x.kjerne.spor.hent s).svar = some sv →
    alleLedd innenfor k sv = true) ?_ h (nySak ar) (by cases s <;> simp [Begge.hent, nySak])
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
        simp only [Ledd.kanSendes, Bool.and_eq_true] at ht
        have := (H8 _ _ _ _ ht.1.1.1 [] t.svar.innsigelser (by simp)).2.1
        rw [← foerst_naar t.svar] at this
        rw [innenfor, ikkeMer_samlet]; exact this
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

/-- Er det sammenfall om kravposten, er det tallet når alle innsigelsene fører fram, og BH ber ikke om tilbud. -/
theorem ledd_sammenfall {p : Kravpost} {l : Ledd} {x : Navn × Oppgjoer} (h : l.sammenfall fasit p = some x) :
    x = (p.navn, l.svar.foerst.samlet) ∧ l.berOmTilbud = false := by
  cases hb : l.berOmTilbud <;> simp [Ledd.sammenfall, fasit, hb] at h
  exact ⟨h.symm, rfl⟩

theorem zip_innenfor : ∀ (k : Krav) (sv : Svar), alleLedd innenfor k sv = true →
    ∀ x ∈ (List.zipWith (Ledd.sammenfall fasit) k sv).filterMap id, ∃ p ∈ k, p.navn = x.1 ∧ ikkeMer x.2 p.oppgjoer = true
  | [], _, _, _, hx => by simp at hx
  | _ :: _, [], _, _, hx => by simp at hx
  | p :: k, t :: sv, h, x, hx => by
    simp only [alleLedd, Bool.and_eq_true] at h
    obtain ⟨y, hy, hx⟩ := List.mem_filterMap.1 hx
    simp only [id] at hx; subst hx
    rcases List.mem_cons.1 (by simpa using hy) with hx | hx
    · rw [(ledd_sammenfall hx.symm).1]; exact ⟨p, List.mem_cons_self _ _, rfl, h.1⟩
    · obtain ⟨q, hq, h1, h2⟩ := zip_innenfor k sv h.2 x (List.mem_filterMap.2 ⟨_, hx, rfl⟩)
      exact ⟨q, List.mem_cons_of_mem _ hq, h1, h2⟩

/-- Det er aldri sammenfall om mer enn det TE krever i kravet som står. -/
theorem H8_sammenfallet (h : List Hendelse) (s : Slag) (e) (he : ((kjoer fasit h ar).kjerne.spor.hent s).sammenfall fasit = some e) :
    ∃ k, ((kjoer fasit h ar).kjerne.spor.hent s).krav = some k ∧ ∀ x ∈ e, ∃ p ∈ k, p.navn = x.1 ∧ ikkeMer x.2 p.oppgjoer = true := by
  have hi := svaret_innenfor ar h s
  simp only [Spor.sammenfall] at he
  split at he
  case h_2 => simp at he
  case h_1 k sv hk hs =>
  split at he
  case isFalse => simp at he
  have : e = (List.zipWith (Ledd.sammenfall fasit) k sv).filterMap id := (Option.some.inj he).symm
  subst this
  exact ⟨k, hk, zip_innenfor k sv (hi k sv hk hs)⟩

end HeleBrev
