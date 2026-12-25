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
  m.map fun x => ⟨x.1, x.2, s.punkter.map (⟨·, .brev nr, d, 0⟩)⟩

def maalHandling (K : Kjerne) (nr : Nat) (d : Dato) (s : Slag) (m : Maal) : Option Handling :=
  if m.isEmpty then (if (K.spor.hent s).krav.isSome then some .trekker else none)
  else some (.krever (maalKrav nr d s m) ((navnene (K.spor.hent s)).filter fun n => decide (n ∉ m.map (·.1))))

/-- TE påberoper forholdet og krever målet. -/
def brevTe (K : Kjerne) (nr : Nat) (d : Dato) (g : Grunn) (m : Begge Maal) : Brev :=
  ⟨nr, d, .te (some (.paaberoper ⟨K.grunn.getD g, d, [⟨.p32_2, .brev nr, d, 0⟩]⟩)) (.lag fun s => maalHandling K nr d s (m.hent s)) [] false, []⟩

/-- BH godkjenner alt. -/
def brevBh (nr : Nat) (d : Dato) (m : Begge Maal) : Brev :=
  ⟨nr, d, .bh (some (.alltid .godkjent))
    (.lag fun s => if (m.hent s).isEmpty then none else some ((m.hent s).map fun x => .alltid x.2)) [] false, []⟩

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
    varsleneKanStemme fasit s.punkter (maaVelge K s p) (s.punkter.map (⟨·, .brev nr, d, 0⟩)) = true := by
  cases s
  · cases hg : K.forhold.paaberopt.any (·.grunn.erEndring) <;> rcases p with ⟨_, _ | (_ | _ | _) | _, _⟩ <;>
      simp [varsleneKanStemme, Slag.punkter, ulike, maaVelge, hg]
  · simp [varsleneKanStemme, Slag.punkter, ulike, maaVelge]

theorem maalet_kan_sendes (K K' : Kjerne) (nr : Nat) (d : Dato) (s : Slag) (m : Maal) (hm : (m.map (·.1)).Nodup)
    (hd : s = .frist → ∀ x ∈ m, x.2.erSum = true) (hs : K'.forhold.staar = true) (hk : K'.spor.hent s = K.spor.hent s) :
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
      refine ⟨varslene_ok K' s _ nr d, ?_⟩
      by_cases e : s = .frist
      · simp [hd e x hx]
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

theorem brevTe_gyldig (K : Kjerne) (nr d g) (m : Begge Maal) (ho : K.ordre = none) (hm : ∀ s, ((m.hent s).map (·.1)).Nodup)
    (hd : ∀ x ∈ m.frist, x.2.erSum = true) : gyldig fasit K (brevTe K nr d g m) = true := by
  let p : Paaberopelse := ⟨K.grunn.getD g, d, [⟨.p32_2, .brev nr, d, 0⟩]⟩
  let K' : Kjerne := { K with forhold := K.forhold.etterTe (some (.paaberoper p)), spor := .lag (sporEtterForholdet fasit K (some (.paaberoper p))) }
  have h1 : forholdetKanSendes fasit K (.paaberoper p) = true := by
    cases hg : K.grunn <;> cases he : p.grunn.erEndring <;>
      simp [forholdetKanSendes, he, varsleneKanStemme, ulike, p, hg]
  have h2 : ∀ s, (maalHandling K nr d s (m.hent s)).all (handlingenKanSendes fasit K' s) = true := fun s =>
    maalet_kan_sendes K _ nr d s _ (hm s) (fun e => by subst e; exact hd) (by simp [K', Forhold.etterTe, Forhold.staar])
      (by simp [K', sporEtterForholdet, fallerBort])
  have h4 : datoeneKanStemme fasit K.sendt (some p) (brevTe K nr d g m) = true := by
    have hv := brevTe_varsler K nr d g m
    simp only [datoeneKanStemme, Bool.and_eq_true, Bool.or_eq_true, List.all_eq_true]
    refine ⟨.inr ⟨⟨by simp [p, brevTe], fun v h => by simp [(hv v h).2, brevTe]⟩, by simp [brevTe]⟩, .inr fun v h => ?_⟩
    simp [(hv v h).1, (hv v h).2, brevTe]
  have h5 : gyldig fasit K (brevTe K nr d g m) = (!(true && K.ordre.isSome) && (false ||
      ((K.begynt || false || true) && forholdetKanSendes fasit K (.paaberoper p) &&
      [Slag.vederlag, .frist].all (fun s => ((Begge.lag fun s => maalHandling K nr d s (m.hent s)).hent s).all (handlingenKanSendes fasit K' s)) &&
      true && true && datoeneKanStemme fasit K.sendt (some p) (brevTe K nr d g m)))) := rfl
  rw [h5, begge_slag _ fun s => by rw [hent_lag]; exact h2 s, h1, ho, h4]
  simp

theorem alltid_innsigelser {α : Type} (o : α) : (Tilfeller.alltid o).innsigelser = [] := by
  simp [Tilfeller.innsigelser, Tilfeller.nevner, unike]

theorem ikkeMer_selv (o : Oppgjoer) : ikkeMer o o = true := by cases o <;> simp [ikkeMer]

theorem godkjent_ledd (K : Kjerne) (s : Slag) : ∀ k : Krav, (s = .frist → ∀ p ∈ k, p.oppgjoer.erSum = true) →
    alleLedd (leddetKanSendes fasit K s) k (k.map fun p => .alltid p.oppgjoer) = true
  | [], _ => rfl
  | p :: k, h => by
    simp only [List.map_cons, alleLedd, Bool.and_eq_true]
    refine ⟨?_, godkjent_ledd K s k fun e q hq => h e q (List.mem_cons_of_mem _ hq)⟩
    simp only [leddetKanSendes, alltid_innsigelser, delmengder, Tilfeller.naar, List.all_cons, List.all_nil, ikkeMer_selv]
    by_cases e : s = .frist
    · simp [e, h e p (List.mem_cons_self _ _)]
    · cases hp : p.oppgjoer.erSum <;> simp [e]

/-- BH kan alltid godkjenne kravet som står. -/
theorem godkjent_kan_sendes (K : Kjerne) (s : Slag) (k : Krav) (hk : (K.spor.hent s).krav = some k)
    (h : s = .frist → ∀ p ∈ k, p.oppgjoer.erSum = true) :
    svaretKanSendes fasit K s (k.map fun p => .alltid p.oppgjoer) = true := by
  simp only [svaretKanSendes, hk, Option.any_some, godkjent_ledd K s k h, Bool.true_and, Bool.or_eq_true]
  exact .inr (List.all_eq_true.2 fun t ht => by obtain ⟨_, _, rfl⟩ := List.mem_map.1 ht; simp [Tilfeller.har])

theorem zip_lest : ∀ k : Krav,
    List.zipWith (fun (p : Kravpost) (t : Tilfeller Oppgjoer) => (p.navn, t.foerst)) k (k.map fun p => .alltid p.oppgjoer) = lest k
  | [] => rfl
  | p :: k => by
    have := zip_lest k
    simp only [lest] at this
    simp [lest, Tilfeller.foerst, this]

theorem sammenfall_godkjent (k : Krav) (g : Bool) :
    (⟨some k, some (k.map fun p => .alltid p.oppgjoer), g, false⟩ : Spor).sammenfall fasit = some (lest k) := by
  simp [Spor.sammenfall, Spor.fulltSamsvar, fasit, stemmer, zip_lest]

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
partene vil, med to brev: ett fra TE og ett fra BH. Begge er gyldige. -/
theorem H7 (h : List Hendelse) (nr nr' : Nat) (d d' : Dato) (g : Grunn) (m : Begge Maal)
    (ho : (kjoer fasit h).kjerne.ordre = none) (hm : ∀ s, ((m.hent s).map (·.1)).Nodup)
    (hd : ∀ x ∈ m.frist, x.2.erSum = true) :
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
  have hm' : ∀ s, ((m.hent s).map fun x => Tilfeller.alltid x.2) = (maalKrav nr d s (m.hent s)).map fun p => .alltid p.oppgjoer := by
    intro s; simp [maalKrav, List.map_map, Function.comp_def]
  have g2 : gyldig fasit K (brevBh nr' d' m) = true := by
    have h5 : gyldig fasit K (brevBh nr' d' m) = (!(true && (kjoer fasit h).kjerne.ordre.isSome) && (false ||
        (true && svaretOmForholdetKanSendes fasit K (.alltid .godkjent) &&
        [Slag.vederlag, .frist].all (fun s => ((Begge.lag fun s => if (m.hent s).isEmpty then none else
          some ((m.hent s).map fun x => Tilfeller.alltid x.2)).hent s).all (svaretKanSendes fasit K s)) &&
        true && true && datoeneKanStemme fasit K.sendt none (brevBh nr' d' m)))) := rfl
    have h6 : svaretOmForholdetKanSendes fasit K (.alltid .godkjent) = true := by
      have : K.forhold.paaberopt = some ⟨(kjoer fasit h).kjerne.grunn.getD g, d, [⟨.p32_2, .brev nr, d, 0⟩]⟩ := rfl
      simp [svaretOmForholdetKanSendes, this, alltid_innsigelser, Tilfeller.foerst, Tilfeller.naar]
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
    rw [steg_gyldig _ _ (brevTe_gyldig _ _ _ _ _ ho hm hd), steg_gyldig _ _ g2]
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
          have : sv = k.map fun p => .alltid p.oppgjoer := of_decide_eq_true hst
          subst this
          exact ⟨k, rfl, by simpa [zip_lest] using he.symm⟩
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
        simpa [fasit] using (this.2 p hp).2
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
    simp [svaretOmForholdetKanSendes, hp, alltid_innsigelser, Tilfeller.foerst, Tilfeller.naar]
  refine ⟨?_, ?_, fun s => ?_⟩
  · have h5 : gyldig fasit K b = (!(true && (kjoer fasit h).kjerne.ordre.isSome) && (false ||
        ((kjoer fasit h).kjerne.begynt && svaretOmForholdetKanSendes fasit K (.alltid .godkjent) &&
        [Slag.vederlag, .frist].all (fun s => ((Begge.lag fun s =>
          (K.spor.hent s).krav.map (·.map fun p => Tilfeller.alltid p.oppgjoer)).hent s).all (svaretKanSendes fasit K s)) &&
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

/-! ## De andre reglene -/

/-- Endringsordren stenger saken. Følger av definisjonen. -/
theorem ordren_stenger (s : Sak) (x : Hendelse) (h : s.kjerne.ordre.isSome = true) : (steg fasit s x).kjerne = s.kjerne := by
  cases x with
  | dokument d => rfl
  | brev b => rw [steg_brev]; simp [gyldig, fasit, h]
  | ordre o => rw [steg_ordre]; simp [ordrenKanGis, fasit, h]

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
      | some q => simp [medOrdre, fasit, hp, Forhold.etterBh, Forhold.staar] at hf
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
          simp only [Forhold.staar, Forhold.etterBh, Bool.not_false, Bool.and_true] at hf ⊢
          simp [hf]
      cases om.hent s <;> simpa [Spor.etterBh] using this
    | te o om vs g =>
      simp only [virkning, hi]
      intro hf
      have hy : (if fallerBort o then {} else x.kjerne.spor.hent s : Spor).krav = none := by
        cases o with
        | none => simpa [fallerBort] using hx hf
        | some a => cases a <;> simp [fallerBort] ; simp [Forhold.staar, Forhold.etterTe] at hf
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
    (hs : om.hent s = some sv) (hk : (K.spor.hent s).krav = some k) (hn : stemmer k sv = false) :
    ((virkning fasit K b).spor.hent s).sammenfall fasit = none := by
  rw [virkning_spor]
  simp [Spor.etter, h, hs, Spor.etterBh, Spor.sammenfall, Spor.fulltSamsvar, hk, fasit, hn]

/-- Frafallet står når TE påberoper forholdet på nytt. -/
theorem frafallet_staar (f : Forhold) (p : Paaberopelse) (h : f.frafalt = true) :
    (f.etterTe (some (.paaberoper p))).avklart fasit = true := by simp [Forhold.etterTe, Forhold.avklart, fasit, h]

/-- Er kravet sendt, kan BH ikke svare bare på varselet det bygger på (S47 B). Følger av definisjonen. -/
theorem varselet_besvares_med_kravet (K : Kjerne) (b : Brev) (t om vs g) (v : Varsel) (h : b.innhold = .bh t om vs g) (hv : v ∈ vs)
    (hb : byggerPaa K v = true) : gyldig fasit K b = false := by
  have : (vs.all fun v => decide (v ∈ K.varslet) && !(true && byggerPaa K v)) = false := by
    rw [List.all_eq_false]; exact ⟨v, hv, by simp [hb]⟩
  unfold gyldig
  simp only [h, fasit]
  rw [this]; simp

/-- Bare en endringsordre sperrer for å trekke påberopelsen (svar 49 B). Også når BH har godkjent forholdet, er trekket gyldig. -/
theorem paaberopelsen_kan_trekkes (K : Kjerne) (nr : Nat) (d : Dato) (ho : K.ordre = none) (hb : K.begynt = true)
    (hf : K.forhold.staar = true) : gyldig fasit K ⟨nr, d, .te (some .trekker) ⟨none, none⟩ [] false, []⟩ = true := by
  simp [gyldig, ho, hb, hf, forholdetKanSendes, Begge.hent, datoeneKanStemme, Innhold.varsler, Forhold.etterTe]

/-- BH kan gi en endringsordre med de kronene og dagene de vil, uansett innsigelsene i svaret, når den svarer på hver kravpost som står
(R4, EO-U49 punkt 69). -/
theorem ordren_uansett_svaret (s : Sak) (o : Ordre) (ho : s.kjerne.ordre = none) (hb : s.kjerne.begynt = true)
    (ha : avsluttet s.kjerne = false) (hf : ordrenErFullstendig fasit s.kjerne o = true) :
    (steg fasit s (.ordre o)).kjerne.ordre = some o := by
  have : ordrenKanGis fasit s.kjerne o = true := by simp [ordrenKanGis, ho, hb, ha, hf]; simp [fasit]
  rw [steg_ordre, if_pos this]; rfl

/-- Etter endringsordren er forholdet avklart når det er påberopt. -/
theorem ordren_avklarer_forholdet (K : Kjerne) (o : Ordre) (h : K.forhold.paaberopt.isSome = true) :
    (medOrdre fasit K o).forhold.avklart fasit = true := by
  simp [medOrdre, h, fasit, Forhold.etterBh, Forhold.avklart, Tilfeller.foerst]

/-- Et krav TE har gitt opp ved å godta et svar, kommer ikke tilbake fordi BH svarer på nytt, heller ikke når BH godkjenner alt. -/
theorem oppgitt_krav_kommer_ikke_tilbake (K : Kjerne) (b : Brev) (s : Slag) (t om vs g sv) (h : b.innhold = .bh t om vs g)
    (hs : om.hent s = some sv) (hg : (K.spor.hent s).harGodtatt = true) :
    ((virkning fasit K b).spor.hent s).sammenfall fasit = none := by
  rw [virkning_spor]
  cases hk : (K.spor.hent s).krav <;> simp [Spor.etter, h, hs, Spor.etterBh, Spor.sammenfall, Spor.fulltSamsvar, hk, fasit, hg]

/-- Svarer TE på forespørselen med et krav, husker saken brevet og dagene. -/
theorem vernet_oppstaar (K : Kjerne) (b : Brev) (o om vs g k tr) (h : b.innhold = .te o om vs g) (hs : om.frist = some (.krever k tr))
    (hf : K.forespoersel = .sendt) :
    (virkning fasit K b).forespoersel = .kravetSvarte b.nr (k.map fun p => (p.navn, p.oppgjoer.tall)) true := by
  simp [virkning, h, hs, hf, kravetI, Forespoersel.etterTe]

/-- Saken husker dem gjennom alle senere brev fra TE. -/
theorem vernet_varer (K : Kjerne) (b : Brev) (o om vs g nr d st) (h : b.innhold = .te o om vs g)
    (hf : K.forespoersel = .kravetSvarte nr d st) (hg : gyldig fasit K b = true) :
    ∃ st', (virkning fasit K b).forespoersel = .kravetSvarte nr d st' := by
  cases hk : kravetI om.frist with
  | some k => exact ⟨false, by simp [virkning, h, hf, hk, Forespoersel.etterTe]⟩
  | none =>
    cases g with
    | false => exact ⟨st, by simp [virkning, h, hf, hk, Forespoersel.etterTe]⟩
    | true => simp [gyldig, h, hf, fasit] at hg

/-- Er dagene ikke flere enn i svaret på forespørselen, kan BH ikke si at de kom for sent (33.6.2 fjerde ledd). -/
theorem vernet_sperrer (K : Kjerne) (p : Kravpost) (t : Tilfeller Oppgjoer) (n : Nat) (hv : vern K p = some n)
    (hn : p.oppgjoer.tall ≤ n) (h : leddetKanSendes fasit K .frist p t = true) (g : Nat) : t.har (.forSent .p33_6_1 g) = false := by
  cases hh : t.har (.forSent .p33_6_1 g) with
  | false => rfl
  | true =>
    simp only [leddetKanSendes, Bool.and_eq_true, List.all_eq_true] at h
    have := h.1 _ ((har_mem t _).2 hh)
    simp [kanGjoeres, fasit, hv] at this
    omega

/-- Krever TE flere dager enn det, gjelder innsigelsen bare de nye, også sammen med andre innsigelser: Tallet går ikke under dagene i
svaret på forespørselen, eller under det BH ellers godkjenner når det er lavere. -/
theorem vernet_foelger_dagene (K : Kjerne) (p : Kravpost) (t : Tilfeller Oppgjoer) (n : Nat) (hv : vern K p = some n)
    (h : leddetKanSendes fasit K .frist p t = true) (T : List Innsigelse) :
    min n (t.naar (T.filter fun i => !i.er .p33_6_1)).tall ≤ (t.naar T).tall := by
  simp only [leddetKanSendes, Bool.and_eq_true, List.all_eq_true] at h
  have hD := (h.2 _ (filter_delmengde (fun i => decide (i ∈ T)) t.innsigelser)).1.1.1.2
  have e : t.naar ((t.innsigelser.filter fun i => decide (i ∈ T)).filter fun i => !i.er .p33_6_1) =
      t.naar (T.filter fun i => !i.er .p33_6_1) := naar_likt t _ _ fun i hi => by
    simp only [List.mem_filter, decide_eq_true_eq]
    exact ⟨fun h => ⟨h.1.2, h.2⟩, fun h => ⟨⟨(har_mem t i).2 hi, h.1⟩, h.2⟩⟩
  rw [hv, ← naar_filter t T, e] at hD
  simp only [fasit, Bool.not_true, Bool.false_or, Option.all_some, Bool.or_eq_true, decide_eq_true_eq] at hD
  rcases hD with hD | hD
  · have : t.naar (T.filter fun i => !i.er .p33_6_1) = t.naar T := naar_likt t _ _ fun i hi => by
      simp only [List.mem_filter]
      refine ⟨fun h => h.1, fun hT => ⟨hT, ?_⟩⟩
      cases he : i.er .p33_6_1 with
      | false => rfl
      | true =>
        rw [Bool.not_eq_true'] at hD
        exact absurd he (by simpa using List.any_eq_false.1 hD i (List.mem_filter.2 ⟨(har_mem t i).2 hi, by simpa using hT⟩))
    rw [this]; exact Nat.min_le_right _ _
  · exact hD

end HeleBrev
