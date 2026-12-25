import Bevis2

/-! # H7, H11 og de andre reglene -/

namespace HeleBrev

theorem begge_slag (f : Slag → Bool) (h : ∀ s, f s = true) : [Slag.vederlag, .frist].all f = true := by simp [h]

/-! ## H7 -/

/-- Sammenfall om alt: Forholdet er avklart, og det er sammenfall om hvert krav som står. -/
def sammenfallOmAlt (K : Kjerne) : Prop :=
  K.forhold.avklart fasit = true ∧ ∀ s, (K.spor.hent s).krav = none ∨ ((K.spor.hent s).sammenfall fasit).isSome = true

/-- Det partene vil ha sammenfall om: beløpene eller dagene med navn. -/
abbrev Maal := List (Navn × Oppgjoer)

def maalKrav (nr : Nat) (d : Dato) (s : Slag) (m : Maal) : Krav :=
  m.map fun x => ⟨x.1, x.2, s.punkter.map (⟨·, .brev nr, d, 0⟩), false⟩

def maalHandling (K : Kjerne) (nr : Nat) (d : Dato) (s : Slag) (m : Maal) : Option Handling :=
  if m.isEmpty then (if (K.spor.hent s).krav.isSome then some .trekker else none)
  else some (.krever (maalKrav nr d s m) ((navnene (K.spor.hent s)).filter fun n => decide (n ∉ m.map (·.1))))

/-- Dagen TE har oppgitt når påberopelsen står, og ellers `d`. -/
def datoen (K : Kjerne) (d : Dato) : Dato := if K.forhold.staar then (K.forhold.paaberopt.map (·.dato)).getD d else d

/-- TE påberoper forholdet og krever målet. -/
def brevTe (K : Kjerne) (nr : Nat) (d : Dato) (g : Grunn) (m : Begge Maal) : Brev :=
  ⟨nr, d, .te (some (.paaberoper ⟨K.grunn.getD g, datoen K d, [⟨.p32_2, .brev nr, d, 0⟩]⟩)) (.lag fun s => maalHandling K nr d s (m.hent s)) [] false, []⟩

/-- BH godkjenner alt. -/
def brevBh (nr : Nat) (d : Dato) (m : Begge Maal) : Brev :=
  ⟨nr, d, .bh (some (.alltid .godkjent))
    (.lag fun s => if (m.hent s).isEmpty then none else some ((m.hent s).map fun x => Ledd.alltid x.2)) [] false, []⟩

theorem ulike_navn (nr d s) : ∀ m : Maal, (m.map (·.1)).Nodup → ulike (·.navn) (maalKrav nr d s m) = true
  | [], _ => rfl
  | x :: m, h => by
    simp only [List.map_cons, List.nodup_cons] at h
    have := ulike_navn nr d s m h.2
    simp only [maalKrav, List.map_cons, ulike, Bool.and_eq_true, List.all_eq_true]
    refine ⟨fun q hq => ?_, this⟩
    obtain ⟨y, hy, rfl⟩ := List.mem_map.1 hq
    exact decide_eq_true fun e => h.1 (List.mem_map.2 ⟨y, hy, e⟩)

theorem varslene_ok (K : Kjerne) (s : Slag) (p : Kravpost) (nr d) :
    varsleneKanStemme fasit s.punkter (maaVelge fasit K s p) (s.punkter.map (⟨·, .brev nr, d, 0⟩)) = true := by
  cases s
  · cases hg : K.erEndring <;> rcases p with ⟨_, _ | (_ | _ | _) | _, _, _ | _⟩ <;>
      simp [varsleneKanStemme, Slag.punkter, ulike, maaVelge, hg, fasit]
  · simp [varsleneKanStemme, Slag.punkter, ulike, maaVelge]

theorem maalet_kan_sendes (K K' : Kjerne) (nr : Nat) (d : Dato) (s : Slag) (m : Maal) (hm : (m.map (·.1)).Nodup)
    (hd : s = .frist → ∀ x ∈ m, x.2.erSum = true) (hn : s = .vederlag → ∀ x ∈ m, x.2 ≠ .sum 0) (hs : K'.forhold.staar = true) (hk : K'.spor.hent s = K.spor.hent s) :
    (maalHandling K nr d s m).all (handlingenKanSendes fasit K' s) = true := by
  unfold maalHandling
  split
  · split
    · rename_i h; simp [handlingenKanSendes, hk, h]
    · rfl
  · rename_i h
    show kravetKanSendes fasit K' s (maalKrav nr d s m) _ = true
    simp only [kravetKanSendes, hs, Bool.and_eq_true, List.all_eq_true]
    refine ⟨⟨⟨⟨⟨by simp, by cases m <;> simp_all [maalKrav]⟩, ulike_navn nr d s m hm⟩, ?_⟩, ?_⟩, ?_⟩
    · simp only [fasit, Bool.not_true, Bool.false_or, List.all_eq_true]
      intro p hp
      by_cases hn : p.navn ∈ m.map (·.1)
      · obtain ⟨x, hx, e⟩ := List.mem_map.1 hn
        simp only [Bool.or_eq_true]
        exact .inr (List.any_eq_true.2 ⟨_, List.mem_map.2 ⟨x, hx, rfl⟩, by simp [e]⟩)
      · simp only [Bool.or_eq_true]
        refine .inl (decide_eq_true (List.mem_filter.2 ⟨?_, by simpa using hn⟩))
        rw [hk] at hp
        exact List.mem_map.2 ⟨p, hp, rfl⟩
    · intro n hn p hp
      obtain ⟨x, hx, rfl⟩ := List.mem_map.1 hp
      have := (List.mem_filter.1 hn).2
      exact decide_eq_true fun e => (of_decide_eq_true this) (List.mem_map.2 ⟨x, hx, e⟩)
    · intro p hp
      obtain ⟨x, hx, rfl⟩ := List.mem_map.1 hp
      refine ⟨⟨varslene_ok K' s _ nr d, ?_⟩, ?_⟩
      · by_cases e : s = .frist
        · simp [hd e x hx]
        · simp [e]
      · by_cases e : s = .vederlag
        · simp [hn e x hx]
        · simp [e]

theorem brevTe_varsler (K : Kjerne) (nr d g) (m : Begge Maal) :
    ∀ v ∈ (brevTe K nr d g m).innhold.varsler, v.sted = .brev nr ∧ v.dato = d := by
  have h3 : ∀ s, ∀ v ∈ ((maalHandling K nr d s (m.hent s)).map (·.varsler)).getD [], v.sted = .brev nr ∧ v.dato = d := by
    intro s v hv
    unfold maalHandling at hv
    split at hv
    · split at hv <;> simp [Handling.varsler] at hv
    · simp only [Option.map_some', Option.getD_some, Handling.varsler, maalKrav, List.mem_flatMap, List.mem_map] at hv
      obtain ⟨_, ⟨_, _, rfl⟩, hv⟩ := hv
      obtain ⟨_, _, rfl⟩ := List.mem_map.1 hv
      exact ⟨rfl, rfl⟩
  intro v hv
  simp only [brevTe, Innhold.varsler, List.mem_append, List.mem_flatMap, hent_lag] at hv
  rcases hv with hv | ⟨s, -, hs⟩
  · simp at hv; simp [hv]
  · exact h3 s v hs

theorem datoen_foer (K : Kjerne) (d : Dato) (h : ∀ p, K.forhold.paaberopt = some p → p.dato ≤ d) : datoen K d ≤ d := by
  unfold datoen
  split
  · cases hp : K.forhold.paaberopt with
    | none => exact Nat.le_refl _
    | some p => exact h p hp
  · exact Nat.le_refl _

theorem brevTe_gyldig (K : Kjerne) (nr d g) (m : Begge Maal) (ho : K.ordre = none) (hf : ∀ p, K.forhold.paaberopt = some p → p.dato ≤ d) (hm : ∀ s, ((m.hent s).map (·.1)).Nodup)
    (hd : ∀ x ∈ m.frist, x.2.erSum = true) (hn : ∀ x ∈ m.vederlag, x.2 ≠ .sum 0) : gyldig fasit K (brevTe K nr d g m) = true := by
  let p : Paaberopelse := ⟨K.grunn.getD g, datoen K d, [⟨.p32_2, .brev nr, d, 0⟩]⟩
  let K' : Kjerne := { K with forhold := K.forhold.etterTe (some (.paaberoper p)), spor := .lag (sporEtterForholdet fasit K (some (.paaberoper p))) }
  have h1 : forholdetKanSendes fasit K (.paaberoper p) = true := by
    have hq : (!K.forhold.staar || K.forhold.paaberopt.all fun q => decide (q.dato = datoen K d)) = true := by
      cases hs : K.forhold.staar <;> cases hp : K.forhold.paaberopt <;> simp [datoen, hs, hp]
    cases hg : K.grunn <;> cases he : p.grunn.erEndring <;>
      simp [forholdetKanSendes, he, varsleneKanStemme, ulike, p, hg] <;> simpa [fasit] using hq
  have h2 : ∀ s, (maalHandling K nr d s (m.hent s)).all (handlingenKanSendes fasit K' s) = true := fun s =>
    maalet_kan_sendes K _ nr d s _ (hm s) (fun e => by subst e; exact hd) (fun e => by subst e; exact hn) (by simp [K', Forhold.etterTe, Forhold.staar])
      (by simp [K', sporEtterForholdet, fallerBort])
  have h4 : datoeneKanStemme fasit K.sendt (some p) (brevTe K nr d g m) = true := by
    have hv := brevTe_varsler K nr d g m
    simp only [datoeneKanStemme, Bool.and_eq_true, Bool.or_eq_true, List.all_eq_true]
    refine ⟨.inr ⟨⟨by simpa [p, brevTe] using datoen_foer K d hf, fun v h => by simp [(hv v h).2, brevTe]⟩, by simp [brevTe]⟩, .inr fun v h => ?_⟩
    simp [(hv v h).1, (hv v h).2, brevTe]
  have h5 : gyldig fasit K (brevTe K nr d g m) = ((!(true && K.ordre.isSome) || (true && (brevTe K nr d g m).innhold.retterBareDatoer)) && (false ||
      ((K.begynt || false || true) && forholdetKanSendes fasit K (.paaberoper p) &&
      [Slag.vederlag, .frist].all (fun s => ((Begge.lag fun s => maalHandling K nr d s (m.hent s)).hent s).all (handlingenKanSendes fasit K' s)) &&
      true && true && datoeneKanStemme fasit K.sendt (some p) (brevTe K nr d g m) && (false || true)))) := rfl
  rw [h5, begge_slag _ fun s => by rw [hent_lag]; exact h2 s, h1, ho, h4]
  simp

theorem alltid_innsigelser {α : Type} (o : α) : (Tilfeller.alltid o).innsigelser = [] := rfl

theorem godkjent_ledd (K : Kjerne) (s : Slag) : ∀ k : Krav, (s = .frist → ∀ p ∈ k, p.oppgjoer.erSum = true) →
    alleLedd (Ledd.kanSendes fasit K s) k (k.map fun p => .alltid p.oppgjoer) = true
  | [], _ => rfl
  | p :: k, h => by
    simp only [List.map_cons, alleLedd, Bool.and_eq_true]
    refine ⟨?_, godkjent_ledd K s k fun e q hq => h e q (List.mem_cons_of_mem _ hq)⟩
    simp only [Ledd.kanSendes, Ledd.alltid, leddetKanSendes, alltid_innsigelser, Tilfeller.hver, Tilfeller.alle, Tilfeller.ellers, List.all_nil, ikkeMer_selv]
    by_cases e : s = .frist
    · simp [e, h e p (List.mem_cons_self _ _)]
    · cases hp : p.oppgjoer.erSum <;> simp [e]

/-- BH kan alltid godkjenne kravet som står. -/
theorem godkjent_kan_sendes (K : Kjerne) (s : Slag) (k : Krav) (hk : (K.spor.hent s).krav = some k)
    (h : s = .frist → ∀ p ∈ k, p.oppgjoer.erSum = true) :
    svaretKanSendes fasit K s (k.map fun p => .alltid p.oppgjoer) = true := by
  simp only [svaretKanSendes, hk, Option.any_some, godkjent_ledd K s k h, Bool.true_and, Bool.or_eq_true]
  exact .inr (List.all_eq_true.2 fun t ht => by obtain ⟨_, _, rfl⟩ := List.mem_map.1 ht; simp [Ledd.alltid, Tilfeller.innsigelser])

theorem foerst_alltid {α : Type} (a : α) : (Tilfeller.alltid a).foerst = a := rfl

theorem zip_lest : ∀ k : Krav,
    (List.zipWith (Ledd.sammenfall fasit) k (k.map fun p => .alltid p.oppgjoer)).filterMap id = lest k
  | [] => rfl
  | p :: k => by
    have := zip_lest k
    simp only [lest] at this
    simp [lest, Ledd.sammenfall, Ledd.alltid, fasit, foerst_alltid]
    simpa [fasit] using this

theorem stemmer_godkjent : ∀ k : Krav, stemmer fasit k (k.map fun p => .alltid p.oppgjoer) = true
  | [] => rfl
  | p :: k => by
    have := stemmer_godkjent k
    simp only [stemmer] at this
    simp only [stemmer, List.map_cons, alleLedd, this, Bool.and_true]
    simp [Ledd.godkjenner, Ledd.alltid, fasit]

theorem sammenfall_godkjent (k : Krav) (g : Bool) :
    (⟨some k, some (k.map fun p => .alltid p.oppgjoer), g, false⟩ : Spor).sammenfall fasit = some (lest k) := by
  have h1 := stemmer_godkjent k
  have h2 := zip_lest k
  simp only [Spor.sammenfall, Spor.fulltSamsvar, h1, h2]
  simp [fasit]

theorem lest_maal (nr d s) (m : Maal) : lest (maalKrav nr d s m) = m := by simp [lest, maalKrav, List.map_map, Function.comp_def]

theorem steg_gyldig (sak : Sak) (b : Brev) (h : gyldig fasit sak.kjerne b = true) :
    steg fasit sak (.brev b) = ⟨virkning fasit sak.kjerne b, sak.brevene ++ [b], sak.dokumentene⟩ := by
  rw [steg_brev, if_pos h]

theorem kjoer_til (h h' : List Hendelse) : kjoer fasit (h ++ h') = kjoerFra fasit (kjoer fasit h) h' := by
  simp [kjoer, kjoerFra, List.foldl_append]

/-- Uten et krav er sporet tomt. -/
theorem sporet_er_tomt (h : List Hendelse) (s : Slag) (hk : ((kjoer fasit h).kjerne.spor.hent s).krav = none) :
    (kjoer fasit h).kjerne.spor.hent s = {} := by
  revert hk
  refine alltid_etter (P := fun x => (x.kjerne.spor.hent s).krav = none → x.kjerne.spor.hent s = {}) ?_ h {}
    (by cases s <;> simp [Begge.hent])
  intro x y hx
  cases y with
  | dokument d => exact hx
  | ordre o => rw [steg_ordre]; split <;> exact hx
  | brev b =>
    rw [steg_brev]; split
    case isFalse => exact hx
    case isTrue hg =>
    show ((virkning fasit x.kjerne b).spor.hent s).krav = none → (virkning fasit x.kjerne b).spor.hent s = {}
    rw [virkning_spor]; unfold Spor.etter
    cases hi : b.innhold with
    | bh t om vs g =>
      simp only
      cases ho : om.hent s with
      | none => exact hx
      | some sv =>
        obtain ⟨k, hk, -⟩ := svar_gyldig (gyldig_bh hi hg s sv ho)
        simp [Spor.etterBh, hk]
    | te o om vs g =>
      simp only
      have hy : (if fallerBort o then {} else x.kjerne.spor.hent s : Spor).krav = none →
          (if fallerBort o then {} else x.kjerne.spor.hent s : Spor) = {} := by
        split
        · simp
        · exact hx
      have hv := gyldig_te hi hg s
      have hh : (Begge.lag (sporEtterForholdet fasit x.kjerne o)).hent s = (if fallerBort o then {} else x.kjerne.spor.hent s) := by
        simp [sporEtterForholdet, fasit]
      generalize (if fallerBort o then {} else x.kjerne.spor.hent s : Spor) = z at hy hh ⊢
      cases ho : om.hent s with
      | none => exact hy
      | some a =>
        cases a with
        | krever k tr => simp [Spor.etterTe, fasit]
        | trekker => simp [Spor.etterTe]
        | godtar =>
          obtain ⟨k, sv, hk, -⟩ := godtar_gyldig (hv _ ho)
          simp only [hh] at hk
          simp [Spor.etterTe, hk]
        | viserTil ws =>
          intro hn
          have : z.krav = none := by simpa [Spor.etterTe, fasit] using hn
          rw [hy this]; rfl

/-- **Ingen blindvei.** Fra enhver sak uten en endringsordre, også en ny, trukket eller avsluttet, blir det sammenfall om akkurat det
partene vil, med to brev: ett fra TE og ett fra BH. Begge er gyldige. Beløpene er over 0 kr, og brevet er ikke eldre enn dagen TE har oppgitt for pålegget. En kravpost de er enige om at skal bort, er
ikke med i `m`. -/
theorem H7 (h : List Hendelse) (nr nr' : Nat) (d d' : Dato) (g : Grunn) (m : Begge Maal)
    (ho : (kjoer fasit h).kjerne.ordre = none) (hf : ∀ p, (kjoer fasit h).kjerne.forhold.paaberopt = some p → p.dato ≤ d) (hm : ∀ s, ((m.hent s).map (·.1)).Nodup)
    (hd : ∀ x ∈ m.frist, x.2.erSum = true) (hn : ∀ x ∈ m.vederlag, x.2 ≠ .sum 0) :
    let b := brevTe (kjoer fasit h).kjerne nr d g m
    let ny := kjoer fasit (h ++ [.brev b, .brev (brevBh nr' d' m)])
    ny.brevene = (kjoer fasit h).brevene ++ [b, brevBh nr' d' m] ∧ sammenfallOmAlt ny.kjerne ∧
      ∀ s, ny.kjerne.avklart fasit s = if (m.hent s).isEmpty then none else some (m.hent s) := by
  intro b ny
  have tomt := sporet_er_tomt h
  let K := virkning fasit (kjoer fasit h).kjerne b
  have hs : ∀ s, K.spor.hent s = if (m.hent s).isEmpty then {} else { krav := some (maalKrav nr d s (m.hent s)) } := by
    intro s
    show (virkning fasit (kjoer fasit h).kjerne b).spor.hent s = _
    rw [virkning_spor]
    show (if false = true then {} else (kjoer fasit h).kjerne.spor.hent s : Spor).etterTe fasit
      ((Begge.lag fun s => maalHandling (kjoer fasit h).kjerne nr d s (m.hent s)).hent s) = _
    rw [hent_lag, if_neg (by simp)]
    unfold maalHandling
    by_cases he : (m.hent s).isEmpty = true
    · rw [if_pos he, if_pos he]
      cases hk : ((kjoer fasit h).kjerne.spor.hent s).krav with
      | none => exact tomt s hk
      | some k => rfl
    · rw [if_neg he, if_neg he]; rfl
  have hm' : ∀ s, ((m.hent s).map fun x => Ledd.alltid x.2) = (maalKrav nr d s (m.hent s)).map fun p => .alltid p.oppgjoer := by
    intro s; simp [maalKrav, List.map_map, Function.comp_def]
  have g2 : gyldig fasit K (brevBh nr' d' m) = true := by
    have h5 : gyldig fasit K (brevBh nr' d' m) = ((!(true && (kjoer fasit h).kjerne.ordre.isSome) || (true && false)) && (false ||
        (true && svaretOmForholdetKanSendes fasit K (.alltid .godkjent) &&
        [Slag.vederlag, .frist].all (fun s => ((Begge.lag fun s => if (m.hent s).isEmpty then none else
          some ((m.hent s).map fun x => Ledd.alltid x.2)).hent s).all (svaretKanSendes fasit K s)) &&
        true && true && datoeneKanStemme fasit K.sendt none (brevBh nr' d' m)))) := rfl
    have h6 : svaretOmForholdetKanSendes fasit K (.alltid .godkjent) = true := by
      have : K.forhold.paaberopt = some ⟨(kjoer fasit h).kjerne.grunn.getD g, datoen (kjoer fasit h).kjerne d, [⟨.p32_2, .brev nr, d, 0⟩]⟩ := rfl
      simp [svaretOmForholdetKanSendes, this, alltid_innsigelser, Tilfeller.foerst, Tilfeller.ellers]
    rw [h5, h6, ho, begge_slag]
    · simp [datoeneKanStemme, brevBh, Innhold.varsler]
    · intro s
      rw [hent_lag]
      split
      · rfl
      · rename_i he
        rw [Option.all_some, hm']
        refine godkjent_kan_sendes K s _ (by rw [hs, if_neg he]) fun e p hp => ?_
        subst e
        obtain ⟨x, hx, rfl⟩ := List.mem_map.1 hp
        exact hd x hx
  have e : ny = ⟨virkning fasit K (brevBh nr' d' m), (kjoer fasit h).brevene ++ [b] ++ [brevBh nr' d' m], (kjoer fasit h).dokumentene⟩ := by
    show kjoer fasit (h ++ [.brev b, .brev (brevBh nr' d' m)]) = _
    rw [kjoer_til]
    show steg fasit (steg fasit (kjoer fasit h) (.brev b)) (.brev (brevBh nr' d' m)) = _
    rw [steg_gyldig _ _ (brevTe_gyldig _ _ _ _ _ ho hf hm hd hn), steg_gyldig _ _ g2]
  have f : (virkning fasit K (brevBh nr' d' m)).forhold.avklart fasit = true := by
    simp [virkning, brevBh, Forhold.etterBh, Forhold.avklart, Tilfeller.foerst]
  have en : ∀ s, (virkning fasit K (brevBh nr' d' m)).spor.hent s = if (m.hent s).isEmpty then {} else
      ⟨some (maalKrav nr d s (m.hent s)), some ((maalKrav nr d s (m.hent s)).map fun p => .alltid p.oppgjoer), false, false⟩ := by
    intro s
    rw [virkning_spor]
    simp only [Spor.etter, brevBh, hent_lag, hs, hm']
    split <;> simp [Spor.etterBh, fasit]
  rw [e]
  refine ⟨by simp, ⟨f, fun s => ?_⟩, fun s => ?_⟩
  · show ((virkning fasit K (brevBh nr' d' m)).spor.hent s).krav = none ∨ _
    rw [en]
    split
    · exact .inl rfl
    · exact .inr (by rw [sammenfall_godkjent]; rfl)
  · show Kjerne.avklart fasit (virkning fasit K (brevBh nr' d' m)) s = _
    simp only [Kjerne.avklart, f, Bool.true_or, if_true, en]
    split
    · rfl
    · rw [sammenfall_godkjent, lest_maal]

/-- Godkjenner BH hver kravpost, er det sammenfall om hele kravet, også med merknaden etter 34.4. -/
theorem stemmer_sammenfall : ∀ (k : Krav) (sv : Svar), stemmer fasit k sv = true → (List.zipWith (Ledd.sammenfall fasit) k sv).filterMap id = lest k
  | [], [], _ => rfl
  | [], _ :: _, h => by simp [stemmer, alleLedd] at h
  | _ :: _, [], h => by simp [stemmer, alleLedd] at h
  | p :: k, l :: sv, h => by
    simp only [stemmer, alleLedd, Bool.and_eq_true] at h
    have ih := stemmer_sammenfall k sv h.2
    have hl := h.1
    simp only [Ledd.godkjenner, Bool.and_eq_true, decide_eq_true_eq, Bool.not_eq_true'] at hl
    have e : l.sammenfall fasit p = some (p.navn, p.oppgjoer) := by simp [Ledd.sammenfall, hl.1.1, hl.1.2, fasit, foerst_alltid]
    simp only [lest] at ih
    simp [List.zipWith_cons_cons, e, ih, lest]

/-- Ett brev er ikke alltid nok: Er kravet ubesvart, gir neste brev ikke sammenfall om noe annet enn det TE krever. -/
theorem H7_ett_brev_er_ikke_nok (K : Kjerne) (b : Brev) (s : Slag) (e) (h0 : (K.spor.hent s).svar = none)
    (hg : (K.spor.hent s).godtatt = false) (he : ((virkning fasit K b).spor.hent s).sammenfall fasit = some e) :
    ∃ k, (K.spor.hent s).krav = some k ∧ e = lest k := by
  rw [virkning_spor] at he
  unfold Spor.etter at he
  generalize K.spor.hent s = x at h0 hg he
  obtain ⟨krav, svar, godtatt, harGodtatt⟩ := x
  simp only at h0 hg
  subst h0; subst hg
  cases hi : b.innhold with
  | te o om vs g =>
    simp only [hi] at he
    have : (if fallerBort o then {} else ⟨krav, none, false, harGodtatt⟩ : Spor).svar = none := by split <;> rfl
    generalize (if fallerBort o then {} else ⟨krav, none, false, harGodtatt⟩ : Spor) = y at this he
    obtain ⟨yk, ys, yg, yh⟩ := y
    simp only at this; subst this
    exfalso
    cases ho : om.hent s with
    | none => cases yk <;> simp [ho, Spor.etterTe, Spor.sammenfall] at he
    | some a => cases a <;> cases yk <;> simp [ho, Spor.etterTe, Spor.sammenfall, fasit] at he
  | bh t om vs g =>
    simp only [hi] at he
    cases ho : om.hent s with
    | none => cases krav <;> simp [ho, Spor.etterBh, Spor.sammenfall] at he
    | some sv =>
      cases krav with
      | none => simp [ho, Spor.etterBh, Spor.sammenfall] at he
      | some k =>
        simp only [ho, Spor.etterBh, Spor.sammenfall, Spor.fulltSamsvar, fasit, Bool.not_true, Bool.false_and, Bool.false_or, Bool.true_and] at he
        split at he
        · rename_i hst
          have hst := (Bool.and_eq_true _ _ ▸ hst).1
          exact ⟨k, rfl, (Option.some.inj he).symm.trans (stemmer_sammenfall k sv hst)⟩
        · simp at he

/-- Fristkravet som står, er alltid dager (VS-U88 punkt 12). -/
theorem fristen_er_dager (h : List Hendelse) (k : Krav) (hk : ((kjoer fasit h).kjerne.spor.hent .frist).krav = some k) :
    ∀ p ∈ k, p.oppgjoer.erSum = true := by
  obtain ⟨l, b, m, e, ⟨o, om, vs, g, k0, tr, hi, ho, hl⟩, -⟩ := (opphavet h .frist).1 k hk
  have hb : ∀ b ∈ (kjoer fasit h).brevene, ∀ o om vs g k0 tr, b.innhold = .te o om vs g → om.hent .frist = some (.krever k0 tr) →
      ∀ p ∈ k0, p.oppgjoer.erSum = true := by
    refine alltid_etter (P := fun x => ∀ b ∈ x.brevene, ∀ o om vs g k0 tr, b.innhold = .te o om vs g →
      om.hent .frist = some (.krever k0 tr) → ∀ p ∈ k0, p.oppgjoer.erSum = true) ?_ h {} (by simp)
    intro x y hx
    cases y with
    | dokument d => exact hx
    | ordre o => rw [steg_ordre]; split <;> exact hx
    | brev c =>
      rw [steg_brev]; split
      case isFalse => exact hx
      case isTrue hg =>
      intro b hb o om vs g k0 tr hi ho p hp
      rcases List.mem_append.1 hb with hb | hb
      · exact hx b hb o om vs g k0 tr hi ho p hp
      · rw [List.mem_singleton.1 hb] at hi
        have := gyldig_te hi hg .frist _ ho
        simp only [handlingenKanSendes, kravetKanSendes, Bool.and_eq_true, List.all_eq_true] at this
        simpa [fasit] using (this.2 p hp).1.2
  have h0 := hb b (by rw [e]; simp) o om vs g k0 tr hi ho
  intro p hp
  have : (p.navn, p.oppgjoer) ∈ lest k0 := by rw [hl]; exact List.mem_map.2 ⟨p, hp, rfl⟩
  obtain ⟨q, hq, e⟩ := List.mem_map.1 this
  rw [← (Prod.mk.inj e).2]; exact h0 q hq

/-- Står forholdet, kan BH alene gi sammenfall om alt, med ett brev som godkjenner det TE krever. TE må i tillegg godta
når de har godtatt et annet svar på det samme kravet før. -/
theorem H7_byggherren (h : List Hendelse) (nr : Nat) (d : Dato) (ho : (kjoer fasit h).kjerne.ordre = none)
    (hb : (kjoer fasit h).kjerne.begynt = true) (hf : (kjoer fasit h).kjerne.forhold.paaberopt.isSome = true)
    (hg : ∀ s, ((kjoer fasit h).kjerne.spor.hent s).harGodtatt = false) :
    let K := (kjoer fasit h).kjerne
    let b : Brev := ⟨nr, d, .bh (some (.alltid .godkjent))
      (.lag fun s => (K.spor.hent s).krav.map (·.map fun p => .alltid p.oppgjoer)) [] false, []⟩
    gyldig fasit K b = true ∧ sammenfallOmAlt (virkning fasit K b) := by
  intro K b
  have h6 : svaretOmForholdetKanSendes fasit K (.alltid .godkjent) = true := by
    obtain ⟨p, hp⟩ := Option.isSome_iff_exists.1 hf
    have hp : K.forhold.paaberopt = some p := hp
    simp [svaretOmForholdetKanSendes, hp, alltid_innsigelser, Tilfeller.foerst, Tilfeller.ellers]
  refine ⟨?_, ?_, fun s => ?_⟩
  · have h5 : gyldig fasit K b = ((!(true && (kjoer fasit h).kjerne.ordre.isSome) || (true && false)) && (false ||
        ((kjoer fasit h).kjerne.begynt && svaretOmForholdetKanSendes fasit K (.alltid .godkjent) &&
        [Slag.vederlag, .frist].all (fun s => ((Begge.lag fun s =>
          (K.spor.hent s).krav.map (·.map fun p => Ledd.alltid p.oppgjoer)).hent s).all (svaretKanSendes fasit K s)) &&
        true && true && datoeneKanStemme fasit K.sendt none b))) := rfl
    rw [h5, h6, ho, hb, begge_slag]
    · simp [datoeneKanStemme, b, Innhold.varsler]
    · intro s
      rw [hent_lag]
      cases hk : (K.spor.hent s).krav with
      | none => rfl
      | some k => exact godkjent_kan_sendes K s k hk fun e => by subst e; exact fristen_er_dager h k hk
  · simp [virkning, b, Forhold.etterBh, Forhold.avklart, Tilfeller.foerst]
  · rw [virkning_spor]
    simp only [Spor.etter, b, hent_lag]
    have hg : (K.spor.hent s).harGodtatt = false := hg s
    generalize K.spor.hent s = x at hg ⊢
    obtain ⟨krav, sv, gt, hgt⟩ := x
    simp only at hg; subst hg
    cases krav with
    | none => exact .inl rfl
    | some k => exact .inr (by simp only [Option.map_some', Spor.etterBh]; rw [sammenfall_godkjent]; rfl)

/-! ## H11 -/

/-- Datoene er riktige: Ingen er senere enn brevet, og brevene TE viser til i saken, er sendt den dagen. -/
structure RiktigeDatoer (sendt : List (Nat × Dato)) (p : Option Paaberopelse) (b : Brev) : Prop where
  forholdet : ∀ q, p = some q → q.dato ≤ b.dato
  varslene : ∀ v ∈ b.innhold.varsler, v.dato ≤ b.dato
  foerst : ∀ x ∈ b.foerstGitt, x.2 ≤ b.dato
  brevene : ∀ v ∈ b.innhold.varsler, ∀ n, v.sted = .brev n → (n, v.dato) = (b.nr, b.dato) ∨ (n, v.dato) ∈ sendt

/-- Datokontrollen godtar riktige datoer og avviser andre. Den spør ikke om varselet er eldre enn pålegget eller dagen TE ble klar over
forholdet. -/
theorem H11 (sendt : List (Nat × Dato)) (p : Option Paaberopelse) (b : Brev) :
    datoeneKanStemme fasit sendt p b = true ↔ RiktigeDatoer sendt p b := by
  simp only [datoeneKanStemme, fasit, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_eq_true, decide_eq_true_eq]
  constructor
  · rintro ⟨⟨⟨h1, h2⟩, h3⟩, h4⟩
    exact ⟨fun q e => by subst e; simpa using h1, h2, h3, fun v hv n hn => by simpa [hn] using h4 v hv⟩
  · rintro ⟨h1, h2, h3, h4⟩
    refine ⟨⟨⟨?_, h2⟩, h3⟩, fun v hv => ?_⟩
    · cases p with
      | none => rfl
      | some q => simpa using h1 q rfl
    · cases hs : v.sted with
      | brev n => simpa [hs] using h4 v hv n hs
      | _ => rfl

theorem bytt_mem (vs : List (Varsel × Varsel)) (l : List Varsel) (v : Varsel) (h : v ∈ bytt vs l) : v ∈ l ∨ ∃ y ∈ vs, y.2 = v := by
  obtain ⟨w, hw, h⟩ := List.mem_flatMap.1 h
  split at h
  · obtain ⟨y, hy, e⟩ := List.mem_map.1 h
    exact .inr ⟨y, (List.mem_filter.1 hy).1, e⟩
  · exact .inl (by rwa [List.mem_singleton.1 h])

/-- Hvert varsel i brevet kommer med når det det skal erstatte, står. Rekkefølgen betyr ikke noe. -/
theorem alle_byttes (vs : List (Varsel × Varsel)) (l : List Varsel) (y : Varsel × Varsel) (hy : y ∈ vs) (hl : y.1 ∈ l) : y.2 ∈ bytt vs l := by
  refine List.mem_flatMap.2 ⟨y.1, hl, ?_⟩
  rw [if_pos (List.any_eq_true.2 ⟨y, hy, by simp⟩)]
  exact List.mem_map.2 ⟨y, List.mem_filter.2 ⟨hy, by simp⟩, rfl⟩

/-- Det påberopelsen og kravene som står, bygger på, er ikke sendt senere enn dem. -/
def varsleneErFoer (K : Kjerne) : Prop :=
  (∀ p, K.forhold.paaberopt = some p → ∀ v ∈ p.varsler, v.dato ≤ K.paaberoptDato) ∧
  ∀ s k, (K.spor.hent s).krav = some k → ∀ p ∈ k, ∀ v ∈ p.varsler, v.dato ≤ K.kravdato.hent s

theorem varslene_i_brevet {b : Brev} {o om vs g} (hi : b.innhold = .te o om vs g) {K : Kjerne} (hg : gyldig fasit K b = true) :
    ∀ v ∈ b.innhold.varsler, v.dato ≤ b.dato := by
  unfold gyldig at hg
  simp only [hi, Bool.and_eq_true] at hg
  have hg := hg.2
  simp only [Bool.or_eq_true, Bool.and_eq_true] at hg
  have h : datoeneKanStemme fasit K.sendt (K.forhold.etterTe o).paaberopt b = true := by
    rcases hg with hg | hg
    · simp [fasit] at hg
    · exact hg.1.2
  exact ((H11 _ _ _).1 h).varslene

/-- Det holder etter ethvert forløp, også når TE bytter varsel i et kort brev (P17). -/
theorem H11_varselet_foer_kravet (h : List Hendelse) : varsleneErFoer (kjoer fasit h).kjerne := by
  refine alltid_etter (P := fun x => varsleneErFoer x.kjerne) ?_ h {} ⟨by simp, fun s k hk => by cases s <;> simp [Begge.hent] at hk⟩
  intro x y hx
  cases y with
  | dokument d => exact hx
  | ordre o =>
    rw [steg_ordre]; split
    · refine ⟨fun p hp => hx.1 p ?_, hx.2⟩
      simp only [medOrdre] at hp
      split at hp <;> simpa [Forhold.etterBh] using hp
    · exact hx
  | brev b =>
    rw [steg_brev]; split
    case isFalse => exact hx
    case isTrue hg =>
    show varsleneErFoer (virkning fasit x.kjerne b)
    cases hi : b.innhold with
    | bh t om vs g =>
      refine ⟨fun p hp => ?_, fun s k hk => ?_⟩
      · have : (virkning fasit x.kjerne b).paaberoptDato = x.kjerne.paaberoptDato := by simp [virkning, hi]
        rw [this]; apply hx.1
        cases t <;> simpa [virkning, hi, Forhold.etterBh] using hp
      · have : (virkning fasit x.kjerne b).kravdato = x.kjerne.kravdato := by simp [virkning, hi]
        rw [this]; apply hx.2
        rwa [(H5_byggherren _ _ s t om vs g hi).1] at hk
    | te o om vs g =>
      have hb := varslene_i_brevet hi hg
      simp only [hi, Innhold.varsler, List.mem_append, List.mem_flatMap] at hb
      have hv := gyldig_te hi hg
      refine ⟨fun p hp v hpv => ?_, fun s k hk => ?_⟩
      · simp only [virkning, hi] at hp ⊢
        cases o with
        | none => simpa [OmForholdet.grunn] using hx.1 p hp v hpv
        | some a =>
          cases a with
          | paaberoper q =>
            have : q = p := by simpa [Forhold.etterTe] using hp
            subst this
            simpa [OmForholdet.grunn] using hb v (.inl hpv)
          | trekker => simp [Forhold.etterTe] at hp
          | korrigererDatoen d =>
            obtain ⟨q, hq, rfl⟩ : ∃ q, x.kjerne.forhold.paaberopt = some q ∧ { q with dato := d } = p := by simpa [Forhold.etterTe] using hp
            simpa [OmForholdet.grunn] using hx.1 q hq v hpv
          | godtarAvslaget => simpa [OmForholdet.grunn] using hx.1 p (by simpa [Forhold.etterTe] using hp) v hpv
          | viserTil ws =>
            obtain ⟨q, hq, rfl⟩ : ∃ q, x.kjerne.forhold.paaberopt = some q ∧ { q with varsler := bytt ws q.varsler } = p := by
              simpa [Forhold.etterTe] using hp
            unfold gyldig at hg
            simp only [hi, Bool.and_eq_true] at hg
            have hg := hg.2
            simp only [fasit, Bool.not_true, Bool.false_or, Bool.and_eq_true, Option.all_some, forholdetKanSendes, List.all_eq_true,
              decide_eq_true_eq] at hg
            have hg := hg.1.1.1.1.1.2.1.2
            simp only [OmForholdet.grunn, Option.isSome_none, Bool.false_eq_true, if_false]
            rcases bytt_mem _ _ _ hpv with hpv | ⟨y, hy, rfl⟩
            · exact hx.1 q hq v hpv
            · exact (hg y hy).2
      · rw [virkning_spor] at hk
        have hd : (virkning fasit x.kjerne b).kravdato.hent s = if (kravetI (om.hent s)).isSome then b.dato else x.kjerne.kravdato.hent s := by
          simp [virkning, hi]
        rw [hd]
        have hy : ∀ k, (if fallerBort o then {} else x.kjerne.spor.hent s : Spor).krav = some k →
            ∀ p ∈ k, ∀ v ∈ p.varsler, v.dato ≤ x.kjerne.kravdato.hent s := by
          split
          · simp
          · exact hx.2 s
        simp only [Spor.etter, hi] at hk
        generalize (if fallerBort o then {} else x.kjerne.spor.hent s : Spor) = z at hy hk
        cases ho : om.hent s with
        | none => simp only [ho, Spor.etterTe] at hk; simpa [kravetI] using hy k hk
        | some a =>
          cases a with
          | krever k0 tr =>
            have : k0 = k := by simpa [ho, Spor.etterTe, fasit] using hk
            subst this
            intro p hp v hpv
            simp only [kravetI, Option.isSome_some, if_true]
            refine hb v (.inr ⟨s, by cases s <;> simp, ?_⟩)
            simp only [ho, Option.map_some', Option.getD_some, Handling.varsler, List.mem_flatMap]
            exact ⟨p, hp, hpv⟩
          | trekker => simp [ho, Spor.etterTe] at hk
          | godtar => simp only [ho, Spor.etterTe] at hk; simpa [kravetI] using hy k hk
          | viserTil ws =>
            obtain ⟨k0, hk0, rfl⟩ : ∃ k0, z.krav = some k0 ∧ k0.map (byttVarsel ws) = k := by simpa [ho, Spor.etterTe, fasit] using hk
            intro p hp v hpv
            obtain ⟨q, hq, rfl⟩ := List.mem_map.1 hp
            simp only [kravetI, Option.isSome_none, Bool.false_eq_true, if_false]
            rcases bytt_mem _ _ _ hpv with hpv | ⟨y, hw, rfl⟩
            · exact hy k0 hk0 q hq v hpv
            · obtain ⟨z, hz, rfl⟩ := List.mem_map.1 hw
              have := hv s _ ho
              simp only [handlingenKanSendes] at this
              simp only [fasit, Bool.and_eq_true, List.all_eq_true, Bool.not_true, Bool.false_or, decide_eq_true_eq] at this
              exact (this.1.2 z (List.mem_filter.1 hz).1).2

/-! ## De andre reglene -/

/-- **Endringsordren stenger saken.** Ingen hendelse etter den endrer utfallet, fristen eller om saken er avsluttet. Saken tar bare imot
dokumenter og rettinger av datoer (OV-U150 punkt 7). -/
theorem ordren_stenger (s : Sak) (x : Hendelse) (h : s.kjerne.ordre.isSome = true) (hb : s.kjerne.begynt = true) :
    (∀ sl, (steg fasit s x).kjerne.utfall fasit sl = s.kjerne.utfall fasit sl) ∧ (steg fasit s x).kjerne.ordre = s.kjerne.ordre ∧
    (steg fasit s x).kjerne.forhold.avklart fasit = s.kjerne.forhold.avklart fasit ∧
    avsluttet fasit (steg fasit s x).kjerne = avsluttet fasit s.kjerne := by
  cases x with
  | dokument d => exact ⟨fun _ => rfl, rfl, rfl, rfl⟩
  | ordre o =>
    have : steg fasit s (.ordre o) = s := by rw [steg_ordre]; simp [ordrenKanGis, fasit, h]
    rw [this]; exact ⟨fun _ => rfl, rfl, rfl, rfl⟩
  | brev b =>
    rw [steg_brev]; split
    case isFalse => exact ⟨fun _ => rfl, rfl, rfl, rfl⟩
    case isTrue hg =>
    have hr : b.innhold.retterBareDatoer = true := by
      simp only [gyldig, Bool.and_eq_true, Bool.or_eq_true] at hg
      simpa [fasit, h] using hg.1
    cases hi : b.innhold with
    | bh t om vs g => simp [hi, Innhold.retterBareDatoer] at hr
    | te o om vs g =>
      simp only [hi, Innhold.retterBareDatoer, Bool.and_eq_true, List.all_eq_true] at hr
      obtain ⟨⟨⟨⟨hv, hgr⟩, -⟩, ho⟩, hom⟩ := hr
      have hn : nyttOmForholdet o = false := by
        cases o with
        | none => rfl
        | some a => cases a <;> simp at ho <;> rfl
      have hf := forholdet_uendret s.kjerne.forhold o hn
      have hv : vs = [] := by simpa using hv
      show (∀ sl, (virkning fasit s.kjerne b).utfall fasit sl = _) ∧ (virkning fasit s.kjerne b).ordre = _ ∧ _ ∧
        avsluttet fasit (virkning fasit s.kjerne b) = _
      refine ⟨fun sl => ?_, by simp [virkning, hi], by simpa [virkning, hi] using hf.1, ?_⟩
      · have := hom sl (by cases sl <;> simp)
        cases hs : om.hent sl with
        | none => exact (H10_forholdet s.kjerne b sl o om vs g hi hn hs).1
        | some a =>
          cases a with
          | viserTil ws => exact H10 s.kjerne b sl o om vs g ws hi hn hs
          | _ => simp [hs] at this
      · have ha : (virkning fasit s.kjerne b).forhold.aapent fasit = s.kjerne.forhold.aapent fasit := by simpa [virkning, hi] using hf.2.2.2
        have hs : (virkning fasit s.kjerne b).varsletSiden = s.kjerne.varsletSiden := by simp [virkning, hi, hn, hv]
        have hb' : (virkning fasit s.kjerne b).begynt = true := by simp [virkning, hi]
        simp only [avsluttet, ha, hs, hb, hb']

/-- Uten en endringsordre er fristen uendret, uansett hva det er sammenfall om (L11). Følger av definisjonen. -/
theorem bare_ordren_endrer_fristen (K : Kjerne) (h : K.ordre = none) : fristen fasit K = [] := by simp [fristen, h, fasit]

/-- Et krav står bare når forholdet står. Er saken avsluttet, står det derfor ingen krav. -/
theorem krav_forutsetter_forholdet (h : List Hendelse) (s : Slag) :
    (kjoer fasit h).kjerne.forhold.staar = false → ((kjoer fasit h).kjerne.spor.hent s).krav = none := by
  refine alltid_etter (P := fun x => x.kjerne.forhold.staar = false → (x.kjerne.spor.hent s).krav = none) ?_ h {}
    (by cases s <;> simp [Begge.hent])
  intro x y hx
  cases y with
  | dokument d => exact hx
  | ordre o =>
    rw [steg_ordre]; split
    · intro hf
      apply hx
      cases hp : x.kjerne.forhold.paaberopt with
      | none => simp [Forhold.staar, hp]
      | some q =>
        cases hq : o.paaPapir <;> simp [medOrdre, fasit, hp, hq, Forhold.etterBh, Forhold.staar] at hf
        all_goals simp [Forhold.staar, hp, hf]
    · exact hx
  | brev b =>
    rw [steg_brev]; split
    case isFalse => exact hx
    case isTrue hg =>
    show (virkning fasit x.kjerne b).forhold.staar = false → ((virkning fasit x.kjerne b).spor.hent s).krav = none
    rw [virkning_spor]; unfold Spor.etter
    cases hi : b.innhold with
    | bh t om vs g =>
      simp only [virkning, hi]
      intro hf
      have : (x.kjerne.spor.hent s).krav = none := by
        apply hx
        cases t with
        | none => exact hf
        | some t =>
          simp only [Forhold.staar, Forhold.etterBh] at hf ⊢
          cases hp : x.kjerne.forhold.paaberopt <;> cases ha : x.kjerne.forhold.avslagetGodtatt <;> simp_all
      cases om.hent s <;> simpa [Spor.etterBh] using this
    | te o om vs g =>
      simp only [virkning, hi]
      intro hf
      have hy : (if fallerBort o then {} else x.kjerne.spor.hent s : Spor).krav = none := by
        cases o with
        | none => simpa [fallerBort] using hx hf
        | some a =>
          cases a with
          | paaberoper p => simp [Forhold.staar, Forhold.etterTe] at hf
          | viserTil ws => simpa [fallerBort] using hx (by simpa [Forhold.staar, Forhold.etterTe] using hf)
          | korrigererDatoen d => simpa [fallerBort] using hx (by simpa [Forhold.staar, Forhold.etterTe] using hf)
          | _ => simp [fallerBort]
      have hv := gyldig_te hi hg s
      generalize (if fallerBort o then {} else x.kjerne.spor.hent s : Spor) = z at hy ⊢
      cases ho : om.hent s with
      | none => simpa [Spor.etterTe] using hy
      | some a =>
        cases a with
        | krever k tr =>
          have := hv _ ho
          simp only [handlingenKanSendes, kravetKanSendes, Bool.and_eq_true] at this
          simp [fasit, hf] at this
        | trekker => simp [Spor.etterTe]
        | godtar => simpa [Spor.etterTe] using hy
        | viserTil ws => simp [Spor.etterTe, fasit, hy]

/-- Godtar TE avslaget, eller trekker de påberopelsen, faller kravene bort. -/
theorem kravene_faller_bort (K : Kjerne) (b : Brev) (s : Slag) (o om vs g) (h : b.innhold = .te o om vs g)
    (ho : fallerBort o = true) (hs : om.hent s = none) : (virkning fasit K b).spor.hent s = {} := by
  rw [virkning_spor]; simp [Spor.etter, h, ho, hs, Spor.etterTe]

/-- Et nytt svar som ikke godkjenner alt, må godtas på nytt. -/
theorem nytt_svar_maa_godtas (K : Kjerne) (b : Brev) (s : Slag) (t om vs g k sv) (h : b.innhold = .bh t om vs g)
    (hs : om.hent s = some sv) (hk : (K.spor.hent s).krav = some k) (hn : stemmer fasit k sv = false) :
    ((virkning fasit K b).spor.hent s).sammenfall fasit = none := by
  rw [virkning_spor]
  simp only [Spor.etter, h, hs, Spor.etterBh, Spor.sammenfall, Spor.fulltSamsvar, hk, hn]
  simp [fasit]

/-- Frafallet står når TE påberoper forholdet på nytt. -/
theorem frafallet_staar (f : Forhold) (p : Paaberopelse) (t) (h : f.svar = some t) (ht : t.foerst = .frafalt) :
    (f.etterTe (some (.paaberoper p))).avklart fasit = true := by simp [Forhold.etterTe, Forhold.avklart, fasit, h, ht]

/-- Svarer BH på nytt etter frafallet, gjelder det nye svaret (P12). Påberoper TE forholdet på nytt etterpå, er det ikke avklart. -/
theorem nytt_svar_erstatter_frafallet (f : Forhold) (t : Tilfeller Standpunkt) (p : Paaberopelse) (ht : t.foerst ≠ .frafalt) :
    ((f.etterBh fasit (some t)).etterTe (some (.paaberoper p))).avklart fasit = false := by
  simp [Forhold.etterBh, Forhold.etterTe, Forhold.avklart, fasit, ht]

/-- BH kan svare bare på et varsel når ingen påberopelse og intet krav som står, bygger på det (S47 B), og de har eller har hatt en
innsigelse mot det, eller det er etter 34.3.3 (P16). Følger av definisjonen. -/
theorem svar_bare_paa_varselet (K : Kjerne) (b : Brev) (t om vs g) (v : Varsel) (i : Bool) (h : b.innhold = .bh t om vs g)
    (hv : (v, i) ∈ vs) (hg : gyldig fasit K b = true) :
    byggerPaa K v = false ∧ (i = true → svaretErVernet fasit K v = false) ∧ (i = true ∨ (∃ w ∈ K.innsagt, v.samme w = true) ∨ v.punkt = .p34_3_3) := by
  unfold gyldig at hg
  simp only [h, Bool.and_eq_true] at hg
  have hg := hg.2
  simp only [fasit, Bool.not_true, Bool.false_or, Bool.and_eq_true] at hg
  have := List.all_eq_true.1 hg.1.1.2 _ hv
  simp only [varseletKanBesvares, Bool.not_true, Bool.false_or, Bool.true_and, Bool.and_eq_true, Bool.or_eq_true, decide_eq_true_eq,
    Bool.not_eq_true'] at this
  exact ⟨this.1.1.1.2, fun hi => by simpa [hi] using this.1.2, by simpa [or_assoc] using this.2⟩

/-- Bare en endringsordre sperrer for å trekke påberopelsen (svar 49 B). Trekket er gyldig også når BH har godkjent forholdet, og når TE har
godtatt avslaget, enten saken er avsluttet eller ikke. -/
theorem paaberopelsen_kan_trekkes (K : Kjerne) (nr : Nat) (d : Dato) (ho : K.ordre = none) (hb : K.begynt = true)
    (hf : K.forhold.paaberopt.isSome = true) : gyldig fasit K ⟨nr, d, .te (some .trekker) ⟨none, none⟩ [] false, []⟩ = true := by
  simp [gyldig, ho, hb, hf, forholdetKanSendes, Begge.hent, datoeneKanStemme, Innhold.varsler, Forhold.etterTe, Innhold.korrigererForSeg]
  exact .inr (.inl rfl)

/-- Et nytt avslag åpner ikke en avsluttet sak (OV-U147), hva brevet ellers sier. -/
theorem nytt_avslag_aapner_ikke (K : Kjerne) (b : Brev) (t om vs g) (h : b.innhold = .bh (some t) om vs g)
    (ha : avsluttet fasit K = true) (ht : heltAvslag t = true) : avsluttet fasit (virkning fasit K b) = true := by
  simp only [avsluttet, Bool.and_eq_true, Bool.not_eq_true'] at ha ⊢
  obtain ⟨⟨hb, hf⟩, hv⟩ := ha
  refine ⟨⟨by simp [virkning, h, hb], ?_⟩, by simp [virkning, h, hv]⟩
  have hs : K.forhold.staar = false := (by simpa [Forhold.aapent] using hf : _ ∧ _).1
  simp only [virkning, h, Forhold.etterBh, hf, ht]
  cases hp : K.forhold.paaberopt <;> cases hg : K.forhold.avslagetGodtatt <;>
    simp_all [Forhold.aapent, Forhold.staar, fasit]

/-- Godkjenner BH forholdet, eller frafaller de det, er saken åpen, også når de bare gjør det for det tilfellet at innsigelsen etter 32.2
ikke fører fram, og også når TE har godtatt et avslag før. -/
theorem godkjenningen_aapner (K : Kjerne) (b : Brev) (t om vs g) (h : b.innhold = .bh (some t) om vs g)
    (hp : K.forhold.paaberopt.isSome = true) (ht : heltAvslag t = false) : avsluttet fasit (virkning fasit K b) = false := by
  simp [avsluttet, virkning, h, Forhold.etterBh, Forhold.aapent, hp, ht, fasit]

/-- Godtar TE innsigelsen etter 32.2, og har BH godkjent forholdet for det tilfellet at den ikke fører fram, faller kravene bort, men saken er
åpen (HF-U35 punkt 10). -/
theorem godtatt_innsigelse_lukker_ikke (K : Kjerne) (b : Brev) (om vs g t) (h : b.innhold = .te (some .godtarAvslaget) om vs g)
    (hp : K.forhold.paaberopt.isSome = true) (hs : K.forhold.svar = some t) (ht : heltAvslag t = false) (ho : ∀ s, om.hent s = none) :
    avsluttet fasit (virkning fasit K b) = false ∧ ∀ s, (virkning fasit K b).spor.hent s = {} :=
  ⟨by simp [avsluttet, virkning, h, Forhold.etterTe, Forhold.aapent, hp, hs, ht, fasit],
    fun s => kravene_faller_bort K b s _ om vs g h rfl (ho s)⟩

/-- Etter en ny versjon av påberopelsen kan TE bare godta et helt avslag fra før, ikke en innsigelse etter 32.2 der BH ellers godkjente
forholdet (P12). -/
theorem bare_avslaget_fra_foer (K : Kjerne) (t : Tilfeller Standpunkt) (h : forholdetKanSendes fasit K .godtarAvslaget = true)
    (hs : K.forhold.svar = some t) (hb : K.forhold.besvart = false) : heltAvslag t = true := by
  simp only [forholdetKanSendes, hs, hb, Bool.and_eq_true, Option.any_some] at h
  simpa [fasit] using h.2.2

/-- En ny versjon av en påberopelse som står, har den samme datoen (P17, MM-U59 punkt 10). -/
theorem datoen_endres_ikke (K : Kjerne) (p q : Paaberopelse) (h : forholdetKanSendes fasit K (.paaberoper p) = true)
    (hs : K.forhold.staar = true) (hq : K.forhold.paaberopt = some q) : p.dato = q.dato := by
  simp only [forholdetKanSendes, Bool.and_eq_true] at h
  have := h.2
  simp only [fasit, hs, hq, Bool.not_true, Bool.false_or, Option.all_some, decide_eq_true_eq] at this
  exact this.symm

/-- BH kan gi en endringsordre med de dagene de vil, uansett svaret. -/
theorem ordren_uansett_svaret (s : Sak) (o : Ordre) (ho : s.kjerne.ordre = none) (hb : s.kjerne.begynt = true)
    (ha : avsluttet fasit s.kjerne = false) (hf : ulike (·.1) o.dager = true) :
    fristen fasit (steg fasit s (.ordre o)).kjerne = o.dager := by
  have : ordrenKanGis fasit s.kjerne o = true := by simp [ordrenKanGis, ho, hb, ha, hf]; simp [fasit]
  rw [steg_ordre, if_pos this]; rfl

/-- Etter en endringsordre fra løsningen er forholdet avklart når det er påberopt. -/
theorem ordren_avklarer_forholdet (K : Kjerne) (d : List (Navn × Nat)) (h : K.forhold.paaberopt.isSome = true) :
    (medOrdre fasit K ⟨false, d⟩).forhold.avklart fasit = true := by
  simp [medOrdre, h, fasit, Forhold.etterBh, Forhold.avklart, Tilfeller.foerst]

/-- Et krav TE har gitt opp ved å godta et svar, kommer ikke tilbake fordi BH svarer på nytt, heller ikke når BH godkjenner alt. -/
theorem oppgitt_krav_kommer_ikke_tilbake (K : Kjerne) (b : Brev) (s : Slag) (t om vs g sv) (h : b.innhold = .bh t om vs g)
    (hs : om.hent s = some sv) (hg : (K.spor.hent s).harGodtatt = true) :
    ((virkning fasit K b).spor.hent s).sammenfall fasit = none := by
  rw [virkning_spor]
  cases hk : (K.spor.hent s).krav <;> simp [Spor.etter, h, hs, Spor.etterBh, Spor.sammenfall, Spor.fulltSamsvar, hk, fasit, hg]

/-- Har kravposten ikke et beløp, som justerte enhetspriser og regningsarbeid, svarer BH aldri med et beløp, uansett hvilke innsigelser som
fører fram. De godkjenner eller avslår oppgjørsformen (S56 a B). -/
theorem aldri_et_beloep (K : Kjerne) (s : Slag) (p : Kravpost) (t : Tilfeller Oppgjoer) (h : leddetKanSendes fasit K s p t = true)
    (hp : p.oppgjoer.erSum = false) (T : List Innsigelse) (n : Nat) (hn : t.naar T = .sum n) : n = 0 := by
  simp only [leddetKanSendes, Bool.and_eq_true] at h
  have := alle_naar _ T t (by simpa [fasit, hp] using h.1.2)
  simpa [hn, Oppgjoer.erSum] using this

theorem i_zipWith {α β γ : Type} (f : α → β → γ) {c : γ} : ∀ (l : List α) (m : List β), c ∈ List.zipWith f l m →
    ∃ a b, (a, b) ∈ List.zip l m ∧ f a b = c
  | [], _, h => by simp at h
  | _ :: _, [], h => by simp at h
  | a :: l, b :: m, h => by
    rcases List.mem_cons.1 (by simpa using h) with rfl | h
    · exact ⟨a, b, by simp, rfl⟩
    · obtain ⟨x, y, h1, h2⟩ := i_zipWith f l m h
      exact ⟨x, y, by simp [h1], h2⟩

/-- **Ber BH om tilbud for en kravpost, er det ikke sammenfall om den,** heller ikke når TE godtar svaret (OV-U115 punkt 5a). -/
theorem tilbud_gir_ikke_sammenfall (x : Spor) (k : Krav) (sv : Svar) (e) (hk : x.krav = some k) (hs : x.svar = some sv)
    (he : x.sammenfall fasit = some e) (n : Navn)
    (h : ∀ y ∈ List.zip k sv, y.1.navn = n → y.2.berOmTilbud = true) : ∀ o, (n, o) ∉ e := by
  intro o ho
  simp only [Spor.sammenfall, hk, hs] at he
  split at he
  case isFalse => simp at he
  case isTrue =>
  rw [← Option.some.inj he] at ho
  obtain ⟨y, hy, e⟩ := List.mem_filterMap.1 ho
  simp only [id] at e; subst e
  obtain ⟨p, l, hm, hl⟩ := i_zipWith _ k sv hy
  obtain ⟨h1, h2⟩ := ledd_sammenfall hl
  have := h (p, l) hm (Prod.mk.inj h1).1.symm
  simp [h2] at this

/-- Ber BH om tilbud for en kravpost, godtar de ikke samtidig oppgjørsformen i noe tilfelle, heller ikke begrenset (OV-U115 punkt 5a,
KA-U71). Følger av definisjonen. -/
theorem tilbud_uten_godtakelse (K : Kjerne) (s : Slag) (p : Kravpost) (l : Ledd) (h : Ledd.kanSendes fasit K s p l = true)
    (hb : l.berOmTilbud = true) : s = .vederlag ∧ p.oppgjoer.erForm = true ∧
    l.svar.alle (fun | .form f | .begrenset f _ => decide (p.oppgjoer ≠ .form f) | .sum _ => true) = true := by
  simp only [Ledd.kanSendes, hb, Bool.and_eq_true, Bool.not_true, Bool.false_or, decide_eq_true_eq] at h
  exact ⟨h.1.2.1.1, h.1.2.1.2, by simpa [fasit, Ledd.godtarFormen] using h.1.2.2⟩

/-- **Et brev som korrigerer dagen pålegget ble mottatt, endrer ikke utfallet,** for det sier ikke noe annet (MM-U59 punkt 10). -/
theorem korrigeringen_endrer_ikke (K : Kjerne) (b : Brev) (d om vs g) (h : b.innhold = .te (some (.korrigererDatoen d)) om vs g)
    (hg : gyldig fasit K b = true) (s : Slag) :
    om = ⟨none, none⟩ ∧ vs = [] ∧ g = false ∧ (virkning fasit K b).utfall fasit s = K.utfall fasit s := by
  have h1 : b.innhold.korrigererForSeg = true := by
    simp only [gyldig, h, Bool.and_eq_true] at hg
    have := hg.2
    simp only [fasit, Bool.not_true, Bool.false_or, Bool.and_eq_true] at this
    simpa [h] using this.2
  obtain ⟨v, f⟩ := om
  simp only [h, Innhold.korrigererForSeg, Bool.and_eq_true, Option.isNone_iff_eq_none, List.isEmpty_iff, Bool.not_eq_true'] at h1
  obtain ⟨⟨⟨rfl, rfl⟩, rfl⟩, rfl⟩ := h1
  refine ⟨rfl, rfl, rfl, ?_⟩
  cases s <;> simp [Kjerne.utfall, Kjerne.avklart, virkning, h, sporEtterForholdet, fallerBort, Spor.etterTe, Begge.lag, Begge.hent, Forhold.avklart,
    Forhold.etterTe]

/-- **Merknaden etter 34.4 endrer ikke om det er sammenfall,** eller hva det er sammenfall om (P12 og T8). -/
theorem merknaden_hindrer_ikke (k : Krav) (sv : Svar) (g hg : Bool) (f : Ledd → Option (List Varsel)) :
    (⟨some k, some (sv.map fun l => { l with merknad := f l }), g, hg⟩ : Spor).sammenfall fasit = (⟨some k, some sv, g, hg⟩ : Spor).sammenfall fasit := by
  have : lestSvar (sv.map fun l => { l with merknad := f l }) = lestSvar sv := by simp [lestSvar, Ledd.lest, List.map_map, Function.comp_def]
  simp only [sammenfall_lest, Spor.lest, Option.map_some', this]

/-- Fører innsigelsen etter 34.1.3 eller 34.3.3 fram, er svaret oppgjørsformen begrenset, når BH ellers godkjenner den. Følger av
definisjonen. -/
theorem innsigelsen_begrenser (K : Kjerne) (p : Kravpost) (i a nei) (q : Punkt) (h : tallKanStemme fasit K p i a nei = true)
    (hq : q = .p34_1_3 ∨ q = .p34_3_3) (hi : i.er q = true) (hn : nei.foerst.erSum = false) : a = nei.foerst.begrens q := by
  simp only [tallKanStemme, Bool.and_eq_true] at h
  have := h.1.2
  simp only [fasit, Bool.not_true, Bool.false_or, List.all_eq_true] at this
  have := this q (by rcases hq with rfl | rfl <;> simp)
  simpa [hi, hn] using this

/-! ## Vernet etter 33.6.2 fjerde ledd (T4 og T3) -/

/-- Svarer TE på forespørselen med et krav, husker saken brevet og dagene. -/
theorem vernet_oppstaar (K : Kjerne) (b : Brev) (o om vs g k tr spurt) (h : b.innhold = .te o om vs g)
    (hs : om.frist = some (.krever k tr)) (hf : K.forespoersel.spurt = some spurt) :
    (virkning fasit K b).forespoersel.svarene = K.forespoersel.svarene ++ [⟨spurt, b.nr, k.map fun p => (p.navn, p.oppgjoer.tall)⟩] ∧
    (virkning fasit K b).forespoersel.sisteKrav = b.nr ∧ (virkning fasit K b).forespoersel.besvart = true := by
  simp [virkning, h, hs, hf, kravetI, Forespoersel.etterTe, Kjerne.foerKravet]

/-- **Saken husker dagene, og at TE har svart, gjennom resten av forløpet,** uansett hva som skjer, også når påberopelsen trekkes og når BH
spør på nytt (S5 i kartleggingen). -/
theorem vernet_varer (h : List Hendelse) (sak : Sak) :
    (∀ sv ∈ sak.kjerne.forespoersel.svarene, sv ∈ (kjoerFra fasit sak h).kjerne.forespoersel.svarene) ∧
    (sak.kjerne.forespoersel.besvart = true → (kjoerFra fasit sak h).kjerne.forespoersel.besvart = true) := by
  refine alltid_etter (P := fun x => (∀ sv ∈ sak.kjerne.forespoersel.svarene, sv ∈ x.kjerne.forespoersel.svarene) ∧
    (sak.kjerne.forespoersel.besvart = true → x.kjerne.forespoersel.besvart = true)) ?_ h sak ⟨fun _ h => h, id⟩
  rintro x y ⟨h1, h2⟩
  cases y with
  | dokument d => exact ⟨h1, h2⟩
  | ordre o => rw [steg_ordre]; split <;> exact ⟨h1, h2⟩
  | brev b =>
    rw [steg_brev]; split
    case isFalse => exact ⟨h1, h2⟩
    case isTrue =>
    show (∀ sv ∈ _, sv ∈ (virkning fasit x.kjerne b).forespoersel.svarene) ∧ (_ → (virkning fasit x.kjerne b).forespoersel.besvart = true)
    cases hi : b.innhold with
    | te o om vs g =>
      cases hk : kravetI om.frist with
      | some k =>
        refine ⟨fun sv hs => ?_, fun hb => ?_⟩
        · simp only [virkning, hi, hk, Forespoersel.etterTe, Kjerne.foerKravet, List.mem_append]; exact .inl (h1 sv hs)
        · simp [virkning, hi, hk, Forespoersel.etterTe, Kjerne.foerKravet, h2 hb]
      | none =>
        cases g with
        | false => exact ⟨by simpa [virkning, hi, hk, Forespoersel.etterTe, Kjerne.foerKravet] using h1,
            by simpa [virkning, hi, hk, Forespoersel.etterTe, Kjerne.foerKravet] using h2⟩
        | true => exact ⟨by simpa [virkning, hi, hk, Forespoersel.etterTe, Kjerne.foerKravet] using h1,
            fun _ => by simp [virkning, hi, hk, Forespoersel.etterTe]⟩
    | bh t om vs g =>
      cases g <;> exact ⟨by simpa [virkning, hi, Forespoersel.etterBh] using h1, by simpa [virkning, hi, Forespoersel.etterBh] using h2⟩

/-- **BH kan spørre på nytt når TE har påberopt forholdet på nytt** og ikke har krevd dager i det samme brevet (S5 i kartleggingen). -/
theorem bh_kan_spoerre_paa_nytt (K : Kjerne) (b : Brev) (p om vs g) (nr : Nat) (d : Dato) (h : b.innhold = .te (some (.paaberoper p)) om vs g)
    (ho : K.ordre = none) (hs : K.forhold.staar = false) (hk : om.frist = none) :
    gyldig fasit (virkning fasit K b) ⟨nr, d, .bh none ⟨none, none⟩ [] true, []⟩ = true := by
  have h1 : (virkning fasit K b).forespoersel.kanSendes = true := by
    cases g <;> simp [virkning, h, hk, kravetI, Forespoersel.etterTe, Kjerne.foerKravet, hs, fasit, OmForholdet.grunn]
  have h2 : (virkning fasit K b).forhold.staar = true := by simp [virkning, h, Forhold.etterTe, Forhold.staar]
  have h3 : (virkning fasit K b).begynt = true := by simp [virkning, h]
  have h4 : (virkning fasit K b).ordre = none := by simp [virkning, h, ho]
  simp [gyldig, h1, h2, h3, h4, Begge.hent, datoeneKanStemme, Innhold.varsler]

/-- TE har sagt at dagene for fristen ble krevd før BH spurte. Det leser bare det de har sagt om den fristen. -/
theorem sagt_foer (K : Kjerne) (spurt : Dato) (p : Kravpost) :
    K.sagtFoer fasit spurt p = true ↔ ∃ v, (p.navn, v) ∈ K.sagt.frist ∧ v.punkt = .p33_6_1 ∧ v.dato < spurt := by
  simp only [Kjerne.sagtFoer, fasit, Bool.true_and, if_true, krevdeFoer, List.any_eq_true, List.mem_map, List.mem_filter, decide_eq_true_eq]
  constructor
  · rintro ⟨_, ⟨⟨n, v⟩, ⟨hm, rfl⟩, rfl⟩, h⟩; exact ⟨v, hm, h⟩
  · rintro ⟨v, hm, h⟩; exact ⟨v, ⟨(p.navn, v), ⟨hm, rfl⟩, rfl⟩, h⟩

theorem minst_max (n : Nat) : ∀ l : List Nat, n ∈ l → n ≤ l.foldr max 0
  | x :: l, h => by
    simp only [List.foldr_cons]
    rcases List.mem_cons.1 h with rfl | h
    · exact Nat.le_max_left _ _
    · exact Nat.le_trans (minst_max n l h) (Nat.le_max_right _ _)

/-- Dagene i svaret på forespørselen er vernet i det kravet og i et senere krav som viser til det, når TE ikke har sagt at dagene for den
fristen ble krevd før BH spurte. Det de har sagt om en annen frist, betyr ikke noe. -/
theorem vernet_gjelder (K : Kjerne) (p : Kravpost) (sv : SvarMedDager) (n) (hf : sv ∈ K.forespoersel.svarene)
    (hk : ∀ v, (p.navn, v) ∈ K.sagt.frist → v.punkt = .p33_6_1 → sv.spurt ≤ v.dato)
    (hv : sv.nr = K.forespoersel.sisteKrav ∨ ∃ v ∈ p.varsler, (v.punkt = .p33_6_1 ∨ v.punkt = .p33_6_2) ∧ v.sted = .brev sv.nr)
    (hd : sv.dager.find? (fun x => decide (x.1 = p.navn)) = some (p.navn, n)) : n ≤ vern fasit K p := by
  have : (decide (sv.nr = K.forespoersel.sisteKrav) ||
      p.varsler.any fun v => decide ((v.punkt = .p33_6_1 ∨ v.punkt = .p33_6_2) ∧ v.sted = .brev sv.nr)) = true := by
    rcases hv with hv | ⟨v, hv, he⟩
    · simp [hv]
    · rw [Bool.or_eq_true]; exact .inr (List.any_eq_true.2 ⟨v, hv, decide_eq_true he⟩)
  have hs : K.sagtFoer fasit sv.spurt p = false := by
    rw [Bool.eq_false_iff]
    intro h
    obtain ⟨v, hm, hq, hl⟩ := (sagt_foer K sv.spurt p).1 h
    exact absurd (hk v hm hq) (Nat.not_le.2 hl)
  refine minst_max n _ (List.mem_filterMap.2 ⟨sv, hf, ?_⟩)
  simp only [vernetI, hs, this, hd, if_true, Option.map_some', Bool.false_eq_true, if_false]

/-- Har TE sagt at dagene for fristen ble krevd før BH spurte, gjelder vernet ikke for den (VS-U88 punkt 6). -/
theorem uten_vern (K : Kjerne) (p : Kravpost) (v : Varsel) (hm : (p.navn, v) ∈ K.sagt.frist) (hq : v.punkt = .p33_6_1)
    (hl : ∀ sv ∈ K.forespoersel.svarene, v.dato < sv.spurt) : vern fasit K p = 0 := by
  have : K.forespoersel.svarene.filterMap (vernetI fasit K p) = [] := by
    refine List.filterMap_eq_nil_iff.2 fun sv hs => ?_
    simp only [vernetI, (sagt_foer K sv.spurt p).2 ⟨v, hm, hq, hl sv hs⟩, if_true]
  simp [vern, this]

theorem mem_unike {β : Type} [DecidableEq β] (x : β) : ∀ l : List β, x ∈ unike l ↔ x ∈ l
  | [] => Iff.rfl
  | y :: l => by
    have ih := mem_unike x l
    simp only [unike]
    split
    · rename_i h
      rw [ih, List.mem_cons]
      exact ⟨.inr, fun h' => h'.elim (fun e => e ▸ h) id⟩
    · simp [ih]

/-- Hvert varsel et krav bygger på, huskes med navnet på kravposten eller fristen. -/
theorem kravet_huskes (K : Kjerne) (b : Brev) (s : Slag) (o om vs g k tr) (h : b.innhold = .te o om vs g) (hs : om.hent s = some (.krever k tr))
    (p : Kravpost) (hp : p ∈ k) (v : Varsel) (hv : v ∈ p.varsler) : (p.navn, v) ∈ (virkning fasit K b).sagt.hent s := by
  simp only [virkning, h, hent_lag, hs, sagtEtter, mem_unike, List.mem_append, List.mem_flatMap, List.mem_map]
  exact .inr ⟨p, hp, v, hv, rfl⟩

/-- Hendelsen er et kort brev der TE retter datoen for varselet `v` for kravposten eller fristen `n`. -/
def Hendelse.retter (s : Slag) (n : Navn) (v : Varsel) : Hendelse → Bool
  | .brev ⟨_, _, .te _ om _ _, _⟩ => match om.hent s with
    | some (.viserTil ws) => ws.any fun y => decide (y.1 = n ∧ y.2.1 = v ∧ y.2.2 ≠ v) && y.2.1.samme y.2.2
    | _ => false
  | _ => false

/-- **Det TE har sagt om varselet for en kravpost eller en frist, står til de retter datoen,** uansett hva som ellers skjer: nye krav som ikke nevner det, bytte til
et annet varsel, eller at kravet eller påberopelsen trekkes (S57 A). -/
theorem opplysningen_staar (h : List Hendelse) (sak : Sak) (s : Slag) (n : Navn) (v : Varsel) (hm : (n, v) ∈ sak.kjerne.sagt.hent s)
    (hh : ∀ x ∈ h, x.retter s n v = false) : (n, v) ∈ (kjoerFra fasit sak h).kjerne.sagt.hent s := by
  induction h generalizing sak with
  | nil => exact hm
  | cons x xs ih =>
    refine ih (steg fasit sak x) ?_ (fun y hy => hh y (List.mem_cons_of_mem _ hy))
    have hx := hh x (List.mem_cons_self _ _)
    cases x with
    | dokument d => exact hm
    | ordre o => rw [steg_ordre]; split <;> exact hm
    | brev b =>
      rw [steg_brev]; split
      case isFalse => exact hm
      case isTrue =>
      obtain ⟨nr, dato, i, fg⟩ := b
      cases i with
      | bh t om vs g => exact hm
      | te o om vs g =>
        show (n, v) ∈ (Begge.lag fun s => sagtEtter (sak.kjerne.sagt.hent s) (om.hent s)).hent s
        rw [hent_lag]
        cases ho : om.hent s with
        | none => exact hm
        | some a =>
          cases a with
          | krever k tr => simp only [sagtEtter, mem_unike, List.mem_append]; exact .inl hm
          | trekker => exact hm
          | godtar => exact hm
          | viserTil ws =>
            simp only [sagtEtter, mem_unike, List.mem_append, List.mem_map]
            refine .inl ⟨(n, v), hm, ?_⟩
            simp only [Hendelse.retter, ho] at hx
            unfold rettetI
            cases hf : ws.find? (fun y => decide (y.1 = n ∧ y.2.1 = v) && y.2.1.samme y.2.2) with
            | none => rfl
            | some y =>
              have h1 := List.find?_some hf
              have h2 := List.any_eq_false.1 hx y (List.mem_of_find?_eq_some hf)
              simp only [Bool.and_eq_true, decide_eq_true_eq] at h1 h2
              have : y.2.2 = v := Decidable.byContradiction fun e => h2 ⟨⟨h1.1.1, h1.1.2, e⟩, h1.2⟩
              simp [this]

/-- Retter TE datoen, husker saken bare den nye. Da er dagene vernet når den ikke er før forespørselen. -/
theorem rettingen_virker (K : Kjerne) (b : Brev) (s : Slag) (o om vs g n v v') (h : b.innhold = .te o om vs g)
    (hs : om.hent s = some (.viserTil [(n, v, v')])) (he : v.samme v' = true) (hn : v' ≠ v) :
    (n, v) ∉ (virkning fasit K b).sagt.hent s ∧ (n, v') ∈ (virkning fasit K b).sagt.hent s := by
  simp only [virkning, h, hent_lag, hs, sagtEtter, mem_unike, List.mem_append, List.mem_map, List.map_cons, List.map_nil, List.mem_singleton]
  refine ⟨?_, .inr trivial⟩
  rintro (⟨⟨m, w⟩, -, e⟩ | e)
  · by_cases hx : n = m ∧ v = w
    · obtain ⟨rfl, rfl⟩ := hx
      simp [rettetI, he, hn] at e
    · simp [rettetI, hx] at e
      exact hx ⟨e.1.symm, e.2.symm⟩
  · exact hn (Prod.mk.inj e).2.symm

/-- **TE kan rette datoen også når kravet er trukket eller falt bort,** likt for vederlaget og fristen, og uansett om forholdet står (P11). -/
theorem datoen_kan_rettes (K : Kjerne) (s : Slag) (nr : Nat) (d : Dato) (n : Navn) (v v' : Varsel) (ho : K.ordre = none)
    (hb : K.begynt = true) (hk : (K.spor.hent s).krav = none) (hs : (n, v) ∈ K.sagt.hent s) (he : v.samme v' = true)
    (h1 : v'.dato ≤ K.kravdato.hent s) (h2 : v'.dato ≤ d) (h3 : ∀ m, v'.sted ≠ .brev m)
    (h4 : ∀ p, K.forhold.paaberopt = some p → p.dato ≤ d) :
    gyldig fasit K ⟨nr, d, .te none (.lag fun x => if x = s then some (.viserTil [(n, v, v')]) else none) [] false, []⟩ = true := by
  have hp : K.forhold.paaberopt.all (fun p => decide (p.dato ≤ d)) = true := by
    cases hq : K.forhold.paaberopt with
    | none => rfl
    | some p => simpa using h4 p hq
  have hd : (match v'.sted with | .brev m => decide ((m, v'.dato) = (nr, d) ∨ (m, v'.dato) ∈ K.sendt) | _ => true) = true := by
    cases hq : v'.sted with
    | brev m => exact absurd hq (h3 m)
    | _ => rfl
  cases s <;> simp_all [gyldig, handlingenKanSendes, Begge.lag, Begge.hent, sporEtterForholdet, fallerBort, datoeneKanStemme,
    Innhold.varsler, Handling.varsler, Forhold.etterTe, Innhold.korrigererForSeg, fasit]

/-- En innsigelse mot kravposten registreres ikke mot svaret på forespørselen når dagene i det er vernet, heller ikke når BH ikke avgrenser
den. -/
theorem vernet_registreres_ikke (K : Kjerne) (p : Kravpost) (l : Ledd) (v : Varsel) (he : erVernet fasit K p v = true)
    (h : Ledd.kanSendes fasit K .frist p l = true) : v ∉ motPosten fasit K p l := by
  simp only [Ledd.kanSendes, Bool.and_eq_true] at h
  have hm : l.merknad = none := by
    cases hl : l.merknad with
    | none => rfl
    | some vs => simp [hl] at h
  simp only [motPosten, hm, List.append_nil]
  intro hv
  obtain ⟨i, hi, hv⟩ := List.mem_flatMap.1 hv
  have hk := (ledd_gyldig h.1.1).1 i hi
  cases i with
  | ikkeHindret => simp at hv
  | annenForm => simp at hv
  | forSent q bare =>
    simp only at hv
    split at hv
    · have := (List.mem_filter.1 (List.mem_filter.1 hv).1).2
      simp [he] at this
    · simp only [kanGjoeres, Bool.and_eq_true, List.all_eq_true] at hk
      simpa [he] using hk.2 v hv

/-- Er dagene ikke flere enn dem som er vernet, kan BH ikke si at de kom for sent. -/
theorem vernet_sperrer (K : Kjerne) (p : Kravpost) (t : Tilfeller Oppgjoer) (hv : 0 < vern fasit K p)
    (hn : p.oppgjoer.tall ≤ vern fasit K p) (h : leddetKanSendes fasit K .frist p t = true) (bare : List Varsel) :
    .forSent .p33_6_1 bare ∉ t.innsigelser := by
  intro hh
  have := (ledd_gyldig h).1 _ hh
  simp only [kanGjoeres, innsigelsenPasser, Bool.and_eq_true, Bool.or_eq_true, decide_eq_true_eq] at this
  have h1 := this.1.2
  simp only [fasit, Bool.not_true, Bool.false_eq_true, false_or] at h1
  simp only [fasit] at hv hn
  omega

/-- BH kan ikke rette innsigelsen særskilt mot svaret på forespørselen når dagene i det er vernet. -/
theorem svaret_kan_ikke_rammes (K : Kjerne) (p : Kravpost) (t : Tilfeller Oppgjoer) (v : Varsel) (bare : List Varsel) (hv : v ∈ bare)
    (he : erVernet fasit K p v = true) (h : leddetKanSendes fasit K .frist p t = true) : .forSent .p33_6_1 bare ∉ t.innsigelser := by
  intro hh
  have := (ledd_gyldig h).1 _ hh
  simp only [kanGjoeres, Bool.and_eq_true, List.all_eq_true] at this
  simpa [he] using this.2 v hv

/-- Krever TE flere dager enn det, gjelder innsigelsen bare de nye, også sammen med andre innsigelser: Tallet går ikke under dagene som er
vernet, eller under det BH ellers godkjenner når det er lavere. -/
theorem vernet_foelger_dagene (K : Kjerne) (p : Kravpost) (t : Tilfeller Oppgjoer)
    (h : leddetKanSendes fasit K .frist p t = true) (T : List Innsigelse) :
    min (vern fasit K p) (t.naar (T.filter fun i => !i.er .p33_6_1)).tall ≤ (t.naar T).tall := by
  have h2 := (ledd_gyldig h).2.1
  clear h
  induction t with
  | alltid a => exact Nat.min_le_right _ _
  | hvis i a nei ih =>
    simp only [Tilfeller.hver, Bool.and_eq_true] at h2
    simp only [Tilfeller.naar, List.mem_filter]
    cases he : i.er .p33_6_1 with
    | false =>
      by_cases hi : i ∈ T
      · simp [hi]; exact Nat.min_le_right _ _
      · simp [hi]; exact ih h2.2
    | true =>
      simp only [Bool.not_true, Bool.false_eq_true, and_false, if_false]
      split
      · have hs := (tall_gyldig h2.1).1
        have hp : i.plass = 3 := by
          cases i with
          | forSent q bare => have : q = .p33_6_1 := by simpa [Innsigelse.er] using he
                              subst this; rfl
          | _ => simp [Innsigelse.er] at he
        have hmin := (tall_gyldig h2.1).2.2.2 he
        cases nei with
        | alltid e => exact hmin
        | hvis j b r =>
          have := hs j (by simp [Tilfeller.innsigelser])
          have hj : j.plass ≤ 3 := by
            cases j with
            | forSent q _ => cases q <;> simp [Innsigelse.plass]
            | _ => simp [Innsigelse.plass]
          omega
      · exact ih h2.2

end HeleBrev
