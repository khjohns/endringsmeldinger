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
  ⟨nr, d, .te (some (.paaberoper ⟨K.grunn.getD g, datoen K d, [⟨.p32_2, .brev nr, d, 0⟩]⟩)) (.lag fun s => maalHandling K nr d s (m.hent s)) [] [], []⟩

/-- BH godkjenner alt. -/
def brevBh (nr : Nat) (d : Dato) (m : Begge Maal) : Brev :=
  ⟨nr, d, .bh (some (.alltid .godkjent))
    (.lag fun s => if (m.hent s).isEmpty then none else some ((m.hent s).map fun x => Ledd.alltid x.2)) [] none, []⟩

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

/-- Bygger kravposten bare på varslene i ett brev, bygger den bare på ett varsel etter 33.4. -/
theorem egen_del_ok (K : Kjerne) (s : Slag) (p : Navn × Oppgjoer) (nr d) :
    erEgenDel fasit K s ⟨p.1, p.2, s.punkter.map (⟨·, .brev nr, d, 0⟩), false⟩ = true := by
  cases s
  · simp [erEgenDel]
  · simp only [erEgenDel, Bool.or_eq_true, List.all_eq_true]
    refine .inr fun f _ => ?_
    rcases f with ⟨_, _, ⟨q, st, dt, g⟩, _⟩
    by_cases e : st = .brev nr ∧ g = 0
    · cases q <;> simp [Kravpost.bygger, Kravpost.bare334, Slag.punkter, Varsel.samme, e.1, e.2]
    · have : st = .brev nr → ¬g = 0 := fun a b => e ⟨a, b⟩
      cases q <;> simp [Kravpost.bygger, Kravpost.bare334, Slag.punkter, Varsel.samme] <;>
        (by_cases a : st = .brev nr <;> simp_all)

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
      refine ⟨⟨⟨varslene_ok K' s _ nr d, egen_del_ok K' s _ nr d⟩, ?_⟩, ?_⟩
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
      (.lag fun s => (K.spor.hent s).krav.map (·.map fun p => .alltid p.oppgjoer)) [] none, []⟩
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
    (hf : K.forhold.paaberopt.isSome = true) : gyldig fasit K ⟨nr, d, .te (some .trekker) ⟨none, none⟩ [] [], []⟩ = true := by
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
    om = ⟨none, none⟩ ∧ vs = [] ∧ g = [] ∧ (virkning fasit K b).utfall fasit s = K.utfall fasit s := by
  have h1 : b.innhold.korrigererForSeg = true := by
    simp only [gyldig, h, Bool.and_eq_true] at hg
    have := hg.2
    simp only [fasit, Bool.not_true, Bool.false_or, Bool.and_eq_true] at this
    simpa [h] using this.2
  obtain ⟨v, f⟩ := om
  simp only [h, Innhold.korrigererForSeg, Bool.and_eq_true, Option.isNone_iff_eq_none, List.isEmpty_iff] at h1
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

theorem samme_symm {v w : Varsel} (h : v.samme w = true) : w.samme v = true := by
  simp only [Varsel.samme, decide_eq_true_eq] at h ⊢; exact ⟨h.1.symm, h.2.1.symm, h.2.2.symm⟩
theorem samme_trans {v w x : Varsel} (h : v.samme w = true) (h' : w.samme x = true) : v.samme x = true := by
  simp only [Varsel.samme, decide_eq_true_eq] at h h' ⊢; exact ⟨h.1.trans h'.1, h.2.1.trans h'.2.1, h.2.2.trans h'.2.2⟩

/-- Svarer TE på forespørselen med et krav, husker saken brevet, og dagene som bygger på varselet BH spurte om. -/
theorem vernet_oppstaar (K : Kjerne) (b : Brev) (o om vs g k tr) (f : Forespoersel) (h : b.innhold = .te o om vs g)
    (hs : om.frist = some (.krever k tr)) (hf : f ∈ K.forespoersler) (hn : f.svar = none) (hp : ∃ p ∈ k, p.bygger f.varsel = true) :
    { f with svar := some ⟨b.nr, b.dato, some ((k.filter (·.bygger f.varsel)).map fun p => (p.navn, p.oppgjoer.tall))⟩ } ∈
      (virkning fasit K b).forespoersler ∧ (virkning fasit K b).fristkrav = b.nr := by
  obtain ⟨p, hp, hb⟩ := hp
  simp only [virkning, h]
  refine ⟨List.mem_map.2 ⟨f, hf, ?_⟩, by simp [hs, kravetI]⟩
  simp only [Forespoersel.etterTe, hn, Begge.lag, Begge.hent, hs, kravetI, Spor.etterTe, fasit]
  cases hq : k.filter (·.bygger f.varsel) with
  | nil => exact absurd hb (by simpa using List.filter_eq_nil_iff.1 hq p hp)
  | cons x xs => simp [hq]

/-- En forespørsel som er besvart, endres ikke av et brev fra TE. -/
theorem besvart_staar (f : Forespoersel) (k n g b) (h : f.svar.isSome = true) : f.etterTe k n g b = f := by simp [Forespoersel.etterTe, h]

theorem varselet_staar (f : Forespoersel) (k n g b) : (f.etterTe k n g b).varsel = f.varsel := by
  unfold Forespoersel.etterTe; split
  · rfl
  · split
    · split <;> rfl
    · rfl

/-- **Saken husker det første svaret på hver forespørsel gjennom resten av forløpet,** uansett hva som skjer, også når påberopelsen
trekkes. -/
theorem vernet_varer (h : List Hendelse) (sak : Sak) (f : Forespoersel) (hf : f ∈ sak.kjerne.forespoersler) (hs : f.svar.isSome = true) :
    f ∈ (kjoerFra fasit sak h).kjerne.forespoersler := by
  refine alltid_etter (P := fun x => f ∈ x.kjerne.forespoersler) ?_ h sak hf
  intro x y hx
  cases y with
  | dokument d => exact hx
  | ordre o => rw [steg_ordre]; split <;> exact hx
  | brev b =>
    rw [steg_brev]; split
    case isFalse => exact hx
    case isTrue =>
    show f ∈ (virkning fasit x.kjerne b).forespoersler
    cases hi : b.innhold with
    | te o om vs g => simp only [virkning, hi]; exact List.mem_map.2 ⟨f, hx, besvart_staar f _ _ _ _ hs⟩
    | bh t om vs g => simp only [virkning, hi]; exact List.mem_append.2 (.inl hx)

/-- Det TE har sagt om hva en kravpost bygger på, kan få en ny dato, men varselet er det samme. -/
theorem sagt_varer (sagt : List (Navn × Varsel)) (a : Option Handling) (v : Varsel) (h : ∃ x ∈ sagt, v.samme x.2 = true) :
    ∃ x ∈ sagtEtter sagt a, v.samme x.2 = true := by
  obtain ⟨x, hx, hv⟩ := h
  rcases a with _ | (⟨k, tr⟩ | _ | _ | ws)
  · exact ⟨x, hx, hv⟩
  · exact ⟨x, (mem_unike _ _).2 (List.mem_append.2 (.inl hx)), hv⟩
  · exact ⟨x, hx, hv⟩
  · exact ⟨x, hx, hv⟩
  · refine ⟨rettetI ws x, (mem_unike _ _).2 (List.mem_append.2 (.inl (List.mem_map.2 ⟨x, hx, rfl⟩))), ?_⟩
    unfold rettetI
    cases hf : ws.find? (fun y => decide (y.1 = x.1 ∧ y.2.1 = x.2) && y.2.1.samme y.2.2) with
    | none => exact hv
    | some y =>
      have h1 := List.find?_some hf
      simp only [Bool.and_eq_true, decide_eq_true_eq] at h1
      exact samme_trans hv (h1.1.2 ▸ h1.2)

/-- BH har spurt om varselet, eller TE har krevd dager som bygger på det. -/
def kanIkkeSpoerres (K : Kjerne) (v : Varsel) : Prop := (∃ f ∈ K.forespoersler, f.varsel.samme v = true) ∨ ∃ x ∈ K.sagt.frist, v.samme x.2 = true

/-- **BH kan sende én forespørsel for hvert varsel, og ingen når TE har krevd dager som bygger på det** (58): Har de spurt, eller har TE krevd
dager, avvises hver senere forespørsel om det samme varselet, uansett hva som skjer imens, også når TE retter datoen eller trekker
påberopelsen. -/
theorem en_for_hvert_varsel (h : List Hendelse) (sak : Sak) (v w : Varsel) (hv : kanIkkeSpoerres sak.kjerne v) (hw : v.samme w = true)
    (c : Brev) (t om vs) (hc : c.innhold = .bh t om vs (some w)) : gyldig fasit (kjoerFra fasit sak h).kjerne c = false := by
  have h1 : kanIkkeSpoerres (kjoerFra fasit sak h).kjerne v := by
    refine alltid_etter (P := fun x => kanIkkeSpoerres x.kjerne v) ?_ h sak hv
    intro x y hx
    cases y with
    | dokument d => exact hx
    | ordre o => rw [steg_ordre]; split <;> exact hx
    | brev b =>
      rw [steg_brev]; split
      case isFalse => exact hx
      case isTrue =>
      show kanIkkeSpoerres (virkning fasit x.kjerne b) v
      cases hi : b.innhold with
      | te o om vs g =>
        rcases hx with ⟨f, hf, e⟩ | hx
        · refine .inl ⟨_, by simp only [virkning, hi]; exact List.mem_map.2 ⟨f, hf, rfl⟩, by rw [varselet_staar]; exact e⟩
        · refine .inr ?_
          have := sagt_varer _ (om.hent .frist) v hx
          simpa only [virkning, hi, Begge.lag] using this
      | bh t om vs g =>
        rcases hx with ⟨f, hf, e⟩ | hx
        · exact .inl ⟨f, by simp only [virkning, hi]; exact List.mem_append.2 (.inl hf), e⟩
        · exact .inr (by simpa only [virkning, hi] using hx)
  have h2 : kanSpoerres fasit (kjoerFra fasit sak h).kjerne w = false := by
    rw [Bool.eq_false_iff]
    intro hs
    simp only [kanSpoerres, fasit, Bool.not_true, Bool.false_or, Bool.and_eq_true, Bool.not_eq_true'] at hs
    rcases h1 with ⟨f, hf, e⟩ | ⟨x, hx, e⟩
    · exact absurd (samme_trans e hw) (by simpa using List.any_eq_false.1 hs.1.2 f hf)
    · exact absurd (samme_symm (samme_trans (samme_symm hw) e)) (by simpa using List.any_eq_false.1 hs.2 x hx)
  rw [Bool.eq_false_iff]
  intro hg
  simp only [gyldig, hc, Option.all_some, h2, Bool.and_false, Bool.false_and, Bool.or_false, Bool.and_eq_true] at hg
  exact absurd hg.2 (by decide)

/-- TE har sagt at dagene for fristen ble krevd før BH spurte. Det leser bare det de har sagt om den fristen. -/
theorem sagt_foer (K : Kjerne) (spurt : Dato) (p : Kravpost) :
    K.sagtFoer fasit spurt p = true ↔ ∃ v, (p.navn, v) ∈ K.sagt.frist ∧ v.punkt = .p33_6_1 ∧ v.dato < spurt := by
  simp only [Kjerne.sagtFoer, fasit, Bool.true_and, if_true, krevdeFoer, List.any_eq_true, List.mem_map, List.mem_filter, decide_eq_true_eq]
  constructor
  · rintro ⟨_, ⟨⟨n, v⟩, ⟨hm, rfl⟩, rfl⟩, h⟩; exact ⟨v, hm, h⟩
  · rintro ⟨v, hm, h⟩; exact ⟨v, ⟨(p.navn, v), ⟨hm, rfl⟩, rfl⟩, h⟩

/-- Dagene i svaret på forespørselen er vernet i det kravet og i et senere krav som viser til det, når TE ikke har sagt at dagene for den
fristen ble krevd før BH spurte. Det de har sagt om en annen frist eller en annen del, betyr ikke noe. -/
theorem vernet_gjelder (K : Kjerne) (p : Kravpost) (f : Forespoersel) (nr dt d n) (hf : K.forespoerselen fasit p = some f)
    (hs : f.svar = some ⟨nr, dt, some d⟩) (hk : ∀ v, (p.navn, v) ∈ K.sagt.frist → v.punkt = .p33_6_1 → f.spurt ≤ v.dato)
    (hv : nr = K.fristkrav ∨ ∃ v ∈ p.varsler, (v.punkt = .p33_6_1 ∨ v.punkt = .p33_6_2) ∧ v.sted = .brev nr)
    (hd : d.find? (fun x => decide (x.1 = p.navn)) = some (p.navn, n)) : vern fasit K p = some n := by
  have : (decide (nr = K.fristkrav) || p.varsler.any fun v => decide ((v.punkt = .p33_6_1 ∨ v.punkt = .p33_6_2) ∧ v.sted = .brev nr)) = true := by
    rcases hv with hv | ⟨v, hv, he⟩
    · simp [hv]
    · rw [Bool.or_eq_true]; exact .inr (List.any_eq_true.2 ⟨v, hv, decide_eq_true he⟩)
  obtain ⟨fnr, spurt, fv, fs⟩ := f
  simp only at hs hk; subst hs
  have hs : K.sagtFoer fasit spurt p = false := by
    rw [Bool.eq_false_iff]
    intro h
    obtain ⟨v, hm, hq, hl⟩ := (sagt_foer K spurt p).1 h
    exact absurd (hk v hm hq) (Nat.not_le.2 hl)
  simp only [vern, hf, hs, this, hd, if_true, Option.map_some']
  rfl

/-- Har TE sagt at dagene for fristen ble krevd før BH spurte, gjelder vernet ikke for den (VS-U88 punkt 6). -/
theorem uten_vern (K : Kjerne) (p : Kravpost) (v : Varsel) (f : Forespoersel) (hf : K.forespoerselen fasit p = some f)
    (hm : (p.navn, v) ∈ K.sagt.frist) (hq : v.punkt = .p33_6_1) (hl : v.dato < f.spurt) : vern fasit K p = none := by
  obtain ⟨fnr, spurt, fv, fs⟩ := f
  rcases fs with _ | ⟨nr, dt, _ | d⟩
  · simp only [vern, hf]
  · simp only [vern, hf]
  · simp only [vern, hf, (sagt_foer K spurt p).2 ⟨v, hm, hq, hl⟩, if_true]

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
    gyldig fasit K ⟨nr, d, .te none (.lag fun x => if x = s then some (.viserTil [(n, v, v')]) else none) [] [], []⟩ = true := by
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
theorem vernet_sperrer (K : Kjerne) (p : Kravpost) (t : Tilfeller Oppgjoer) (n : Nat) (hv : vern fasit K p = some n)
    (hn : p.oppgjoer.tall ≤ n) (h : leddetKanSendes fasit K .frist p t = true) (bare : List Varsel) :
    .forSent .p33_6_1 bare ∉ t.innsigelser := by
  intro hh
  have := (ledd_gyldig h).1 _ hh
  have hv' : vern { } K p = some n := hv
  simp [kanGjoeres, innsigelsenPasser, fasit, hv'] at this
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
theorem vernet_foelger_dagene (K : Kjerne) (p : Kravpost) (t : Tilfeller Oppgjoer) (n : Nat) (hv : vern fasit K p = some n)
    (h : leddetKanSendes fasit K .frist p t = true) (T : List Innsigelse) :
    min n (t.naar (T.filter fun i => !i.er .p33_6_1)).tall ≤ (t.naar T).tall := by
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
        have hmin := (tall_gyldig h2.1).2.2.2 he n hv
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

/-! ## 58: forespørselen gjelder bare dagene som bygger på varselet -/

/-- Fristkravet som står, er delt slik det skal: TE har sagt hva hver kravpost bygger på, og har BH spurt om et av varslene, bygger
kravposten ikke på et annet varsel etter 33.4, og forespørselen er besvart. -/
def erDelt (K : Kjerne) : Prop := ∀ k, K.spor.frist.krav = some k → ∀ p ∈ k, (∀ v ∈ p.varsler, (p.navn, v) ∈ K.sagt.frist) ∧
  ∀ f ∈ K.forespoersler, p.bygger f.varsel = true → p.bare334 f.varsel = true ∧ f.svar.isSome = true

theorem besvares (f : Forespoersel) (k : Krav) (n g b) (p : Kravpost) (hp : p ∈ k) (h : p.bygger f.varsel = true) :
    (f.etterTe (some k) n g b).svar.isSome = true := by
  unfold Forespoersel.etterTe
  split
  · assumption
  · cases hq : k.filter (·.bygger f.varsel) with
    | nil => exact absurd h (by simpa using List.filter_eq_nil_iff.1 hq p hp)
    | cons x xs => simp [hq]

/-- Det gjelder etter ethvert forløp. -/
theorem kravet_er_delt (h : List Hendelse) : erDelt (kjoer fasit h).kjerne := by
  refine alltid_etter (P := fun x => erDelt x.kjerne) ?_ h {} (fun k hk => by simp at hk)
  intro x y hx
  cases y with
  | dokument d => exact hx
  | ordre o => rw [steg_ordre]; split <;> exact hx
  | brev b =>
    rw [steg_brev]; split
    case isFalse => exact hx
    case isTrue hg =>
    show erDelt (virkning fasit x.kjerne b)
    cases hi : b.innhold with
    | bh t om vs g =>
      intro k hk p hp
      have hk : x.kjerne.spor.frist.krav = some k := by
        have := (H5_byggherren x.kjerne b .frist t om vs g hi).1
        simpa [Begge.hent, hk] using this.symm
      obtain ⟨h1, h2⟩ := hx k hk p hp
      refine ⟨by simpa only [virkning, hi] using h1, fun f hf hb => ?_⟩
      simp only [virkning, hi, List.mem_append, List.mem_map] at hf
      rcases hf with hf | ⟨v, hv, rfl⟩
      · exact h2 f hf hb
      · have hv : g = some v := by simpa using hv
        subst hv
        have : kanSpoerres fasit x.kjerne v = true := by
          simp only [gyldig, hi, Bool.and_eq_true] at hg
          have := hg.2
          simp only [fasit, Bool.not_true, Bool.false_or, Bool.and_eq_true, Option.all_some] at this
          exact this.1.2
        simp only [kanSpoerres, fasit, Bool.not_true, Bool.false_or, Bool.and_eq_true, Bool.not_eq_true'] at this
        obtain ⟨w, hw, e⟩ := List.any_eq_true.1 hb
        exact absurd (samme_symm e) (by simpa using List.any_eq_false.1 this.2 _ (h1 w hw))
    | te o om vs g =>
      have hv := gyldig_te hi hg .frist
      intro k hk p hp
      have hk' : ((sporEtterForholdet fasit x.kjerne o .frist).etterTe fasit om.frist).krav = some k := by
        simpa only [virkning, hi, Begge.lag, Begge.hent] using hk
      have hforr : ∀ k0, (sporEtterForholdet fasit x.kjerne o .frist).krav = some k0 → x.kjerne.spor.frist.krav = some k0 := by
        intro k0 h0
        unfold sporEtterForholdet at h0
        split at h0
        · simp at h0
        · exact h0
      -- de to påstandene om kravposten holder når den er delt slik, og TE har sagt det
      suffices hs : (∀ v ∈ p.varsler, (p.navn, v) ∈ sagtEtter x.kjerne.sagt.frist om.frist) ∧
          ∀ f ∈ x.kjerne.forespoersler, p.bygger f.varsel = true → p.bare334 f.varsel = true by
        refine ⟨by simpa only [virkning, hi, Begge.lag, Begge.hent] using hs.1, fun f hf hb => ?_⟩
        simp only [virkning, hi] at hf
        obtain ⟨f0, hf0, rfl⟩ := List.mem_map.1 hf
        rw [varselet_staar] at hb ⊢
        refine ⟨hs.2 f0 hf0 hb, ?_⟩
        have e : (Begge.lag fun s => (sporEtterForholdet fasit x.kjerne o s).etterTe fasit (om.hent s)).frist.krav = some k := hk'
        rw [e]
        exact besvares f0 k _ _ _ p hp hb
      cases ho : om.frist with
      | none =>
        rw [ho] at hk'
        obtain ⟨h1, h2⟩ := hx k (hforr k hk') p hp
        exact ⟨h1, fun f hf hb => (h2 f hf hb).1⟩
      | some a =>
        rw [ho] at hk'
        have hv := hv a ho
        cases a with
        | krever k1 tr =>
          have : k1 = k := by simpa [Spor.etterTe, fasit] using hk'
          subst this
          refine ⟨fun v hv => (mem_unike _ _).2 (List.mem_append.2 (.inr (List.mem_flatMap.2 ⟨p, hp, List.mem_map.2 ⟨v, hv, rfl⟩⟩))), fun f hf hb => ?_⟩
          simp only [handlingenKanSendes, kravetKanSendes, Bool.and_eq_true, List.all_eq_true] at hv
          have := (hv.2 p hp).1.1.2
          simp only [erEgenDel, fasit, Bool.not_true, Bool.false_or, ne_eq, not_true_eq_false, decide_false, List.all_eq_true] at this
          simpa [hb] using this f hf
        | trekker => simp [Spor.etterTe] at hk'
        | godtar =>
          obtain ⟨h1, h2⟩ := hx k (hforr k (by simpa [Spor.etterTe] using hk')) p hp
          exact ⟨h1, fun f hf hb => (h2 f hf hb).1⟩
        | viserTil ws =>
          simp only [Spor.etterTe, fasit, if_true, Option.map_eq_some'] at hk'
          obtain ⟨k0, h0, rfl⟩ := hk'
          obtain ⟨p0, hp0, rfl⟩ := List.mem_map.1 hp
          obtain ⟨h1, -⟩ := hx k0 (hforr k0 h0) p0 hp0
          refine ⟨fun v hv => (mem_unike _ _).2 (List.mem_append.2 ?_), fun f hf hb => ?_⟩
          · obtain ⟨w, hw, hv⟩ := List.mem_flatMap.1 hv
            split at hv
            · obtain ⟨y, hy, rfl⟩ := List.mem_map.1 hv
              obtain ⟨z, hz, rfl⟩ := List.mem_map.1 (List.mem_filter.1 hy).1
              obtain ⟨hz1, hz2⟩ := List.mem_filter.1 hz
              exact .inr (List.mem_map.2 ⟨z, hz1, by simp [byttVarsel, of_decide_eq_true hz2]⟩)
            · rename_i hn
              rw [List.mem_singleton.1 hv]
              refine .inl (List.mem_map.2 ⟨(p0.navn, w), h1 w hw, ?_⟩)
              unfold rettetI
              cases hq : ws.find? (fun y => decide (y.1 = p0.navn ∧ y.2.1 = w) && y.2.1.samme y.2.2) with
              | none => rfl
              | some y =>
                have h3 := List.find?_some hq
                simp only [Bool.and_eq_true, decide_eq_true_eq] at h3
                refine absurd (List.any_eq_true.2 ⟨y.2, List.mem_map.2 ⟨y, List.mem_filter.2 ⟨List.mem_of_find?_eq_some hq, ?_⟩, rfl⟩, ?_⟩) hn
                · exact decide_eq_true h3.1.1
                · exact decide_eq_true h3.1.2
          · have e : (({ x.kjerne with forhold := x.kjerne.forhold.etterTe o, spor := .lag (sporEtterForholdet fasit x.kjerne o) } : Kjerne).spor.hent .frist).krav = some k0 := h0
            simp only [handlingenKanSendes, e, Option.getD_some, Bool.and_eq_true, List.all_eq_true] at hv
            have := (hv.2 p0 hp0).2
            simp only [erEgenDel, fasit, Bool.not_true, Bool.false_or, ne_eq, not_true_eq_false, decide_false, List.all_eq_true] at this
            simpa [hb] using this f hf

/-- Hver forespørsel er om et varsel etter 33.4. -/
theorem forespoerselen_er_om_334 (h : List Hendelse) : ∀ f ∈ (kjoer fasit h).kjerne.forespoersler, f.varsel.punkt = .p33_4 := by
  refine alltid_etter (P := fun x => ∀ f ∈ x.kjerne.forespoersler, f.varsel.punkt = .p33_4) ?_ h {} (fun f hf => by simp at hf)
  intro x y hx
  cases y with
  | dokument d => exact hx
  | ordre o => rw [steg_ordre]; split <;> exact hx
  | brev b =>
    rw [steg_brev]; split
    case isFalse => exact hx
    case isTrue hg =>
    show ∀ f ∈ (virkning fasit x.kjerne b).forespoersler, _
    intro f hf
    cases hi : b.innhold with
    | te o om vs g =>
      simp only [virkning, hi] at hf
      obtain ⟨f0, hf0, rfl⟩ := List.mem_map.1 hf
      rw [varselet_staar]; exact hx f0 hf0
    | bh t om vs g =>
      simp only [virkning, hi, List.mem_append, List.mem_map] at hf
      rcases hf with hf | ⟨v, hv, rfl⟩
      · exact hx f hf
      · have hv : g = some v := by simpa using hv
        subst hv
        simp only [gyldig, hi, Bool.and_eq_true] at hg
        have := hg.2
        simp only [fasit, Bool.not_true, Bool.false_or, Bool.and_eq_true, Option.all_some, kanSpoerres, decide_eq_true_eq] at this
        exact this.1.2.1.1.1.2

/-- **Innsigelsen etter 33.6.2 mot en kravpost gjelder svaret på én forespørsel, og alle dagene i kravposten bygger på varselet BH spurte
om.** -/
theorem innsigelsen_gjelder_ett_varsel (h : List Hendelse) (k : Krav) (hk : (kjoer fasit h).kjerne.spor.frist.krav = some k) (p : Kravpost)
    (hp : p ∈ k) (t : Tilfeller Oppgjoer) (hl : leddetKanSendes fasit (kjoer fasit h).kjerne .frist p t = true) (bare)
    (hi : .forSent .p33_6_2 bare ∈ t.innsigelser) :
    bare = [] ∧ ∃ f ∈ (kjoer fasit h).kjerne.forespoersler, f.svar.isSome = true ∧ p.bygger f.varsel = true ∧
      ∀ w ∈ p.varsler, w.punkt = .p33_4 → f.varsel.samme w = true := by
  have h1 := (ledd_gyldig hl).1 _ hi
  simp only [kanGjoeres, innsigelsenPasser, Bool.and_eq_true] at h1
  refine ⟨by simpa using h1.1.2, ?_⟩
  obtain ⟨f, hf, hs⟩ : ∃ f, (kjoer fasit h).kjerne.forespoerselen fasit p = some f ∧ f.svar.isSome = true := by
    cases hq : (kjoer fasit h).kjerne.forespoerselen fasit p with
    | none => simp [hq] at h1
    | some f => exact ⟨f, rfl, by simpa [hq] using h1.1.1.2⟩
  have hf' : (kjoer fasit h).kjerne.forespoersler.find? (fun f => p.bygger f.varsel || !fasit.forespoerselenGjelderVarselet) = some f := hf
  have hm := List.mem_of_find?_eq_some hf'
  have hb : p.bygger f.varsel = true := by simpa [fasit] using List.find?_some hf'
  refine ⟨f, hm, hs, hb, fun w hw hq => ?_⟩
  have := List.all_eq_true.1 ((kravet_er_delt h k hk p hp).2 f hm hb).1 w hw
  have h2 := forespoerselen_er_om_334 h f hm
  simpa [hq, h2, Varsel.samme] using this

/-- Innsigelsene som fører fram mot kravposten: de i `T`, og den etter 33.6.2 når svaret kom for sent for et varsel kravposten bygger på. -/
def foererFram (T : List Innsigelse) (sent : Varsel → Bool) (p : Kravpost) : List Innsigelse :=
  T.filter (fun i => !i.er .p33_6_2) ++ if p.varsler.any (fun w => decide (w.punkt = .p33_4) && sent w) then [.forSent .p33_6_2] else []

theorem naar_uten {α : Type} (T T' : List Innsigelse) : ∀ t : Tilfeller α, (∀ i ∈ t.innsigelser, i ∈ T ↔ i ∈ T') → t.naar T = t.naar T'
  | .alltid _, _ => rfl
  | .hvis i a nei, h => by
    simp only [Tilfeller.naar]
    rw [naar_uten T T' nei fun j hj => h j (List.mem_cons_of_mem _ hj)]
    have := h i (List.mem_cons_self _ _)
    by_cases hi : i ∈ T
    · simp [hi, this.1 hi]
    · simp [hi, mt this.2 hi]

/-- **En innsigelse om én forespørsel endrer aldri dagene som bygger på et annet varsel** (58). `v` er varselet BH spurte om. Om svaret på
den forespørselen kom for sent (`sent`) eller ikke (`sent'`), er dagene de samme for hver kravpost som bygger på et annet varsel, uansett
hvilke andre innsigelser som fører fram. -/
theorem andre_dager_roeres_ikke (h : List Hendelse) (k : Krav) (hk : (kjoer fasit h).kjerne.spor.frist.krav = some k) (p : Kravpost) (hp : p ∈ k)
    (t : Tilfeller Oppgjoer) (hl : leddetKanSendes fasit (kjoer fasit h).kjerne .frist p t = true) (v w : Varsel) (hw : w ∈ p.varsler)
    (hq : w.punkt = .p33_4) (hn : v.samme w = false) (sent sent' : Varsel → Bool) (hs : ∀ x, v.samme x = false → sent x = sent' x)
    (T : List Innsigelse) : t.naar (foererFram T sent p) = t.naar (foererFram T sent' p) := by
  refine naar_uten _ _ t fun i hi => ?_
  by_cases hv : p.varsler.any (fun x => decide (x.punkt = .p33_4) && v.samme x) = true
  · -- kravposten bygger også på `v`, og da har svaret ingen innsigelse etter 33.6.2
    have : ∀ bare, i ≠ .forSent .p33_6_2 bare := by
      rintro bare rfl
      obtain ⟨-, f, -, -, -, hall⟩ := innsigelsen_gjelder_ett_varsel h k hk p hp t hl bare hi
      obtain ⟨x, hx, e⟩ := List.any_eq_true.1 hv
      simp only [Bool.and_eq_true, decide_eq_true_eq] at e
      have := samme_trans e.2 (samme_trans (samme_symm (hall x hx e.1)) (hall w hw hq))
      simp [hn] at this
    simp only [foererFram, List.mem_append]
    refine or_congr Iff.rfl ⟨fun hx => ?_, fun hx => ?_⟩ <;> split at hx <;> simp at hx <;> exact absurd hx (this [])
  · have : p.varsler.any (fun x => decide (x.punkt = .p33_4) && sent x) = p.varsler.any (fun x => decide (x.punkt = .p33_4) && sent' x) := by
      rw [Bool.eq_iff_iff, List.any_eq_true, List.any_eq_true]
      refine exists_congr fun x => and_congr_right fun hx => ?_
      by_cases e : x.punkt = .p33_4
      · have : v.samme x = false := by
          rw [Bool.eq_false_iff]
          exact fun h' => hv (List.any_eq_true.2 ⟨x, hx, by simp [e, h']⟩)
        simp [e, hs x this]
      · simp [e]
    simp only [foererFram, this]

end HeleBrev
