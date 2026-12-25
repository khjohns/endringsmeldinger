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

def maalKrav (d : Dato) (s : Slag) (m : Maal) : Krav :=
  m.map fun x => ⟨x.1, x.2, s.punkter.map (⟨·, .brevetSelv, d⟩)⟩

def maalHandling (K : Kjerne) (d : Dato) (s : Slag) (m : Maal) : Option Handling :=
  if m.isEmpty then (if (K.spor.hent s).krav.isSome then some .trekker else none)
  else some (.krever (maalKrav d s m) ((navnene (K.spor.hent s)).filter fun n => decide (n ∉ m.map (·.1))))

/-- TE påberoper forholdet og krever målet. -/
def brevTe (K : Kjerne) (nr : Nat) (d : Dato) (g : Grunn) (m : Begge Maal) : Brev :=
  ⟨nr, d, .te (some (.paaberoper ⟨g, d, [⟨.p32_2, .brevetSelv, d⟩]⟩)) (.lag fun s => maalHandling K d s (m.hent s)) [] false, []⟩

/-- BH godkjenner alt. -/
def brevBh (nr : Nat) (d : Dato) (m : Begge Maal) : Brev :=
  ⟨nr, d, .bh (some (.alltid .godkjent))
    (.lag fun s => if (m.hent s).isEmpty then none else some ((m.hent s).map fun x => .alltid x.2)) [] false, []⟩

theorem ulike (d s) : ∀ m : Maal, (m.map (·.1)).Nodup → ulikeNavn (maalKrav d s m) = true
  | [], _ => rfl
  | x :: m, h => by
    simp only [List.map_cons, List.nodup_cons] at h
    have := ulike d s m h.2
    simp only [maalKrav, List.map_cons, ulikeNavn, Bool.and_eq_true, List.all_eq_true]
    refine ⟨fun q hq => ?_, this⟩
    obtain ⟨y, hy, rfl⟩ := List.mem_map.1 hq
    exact decide_eq_true fun e => h.1 (List.mem_map.2 ⟨y, hy, e⟩)

theorem harValgt_alle (K : Kjerne) (ps : List Punkt) (d : Dato) :
    harValgt fasit K ps (ps.map (⟨·, .brevetSelv, d⟩)) = true := by
  simp only [harValgt, fasit, Bool.not_true, Bool.false_or, List.all_eq_true]
  intro v _
  by_cases hv : v.punkt ∈ ps
  · simp only [hv, decide_true, Bool.not_true, Bool.false_or, List.any_eq_true]
    exact ⟨_, List.mem_map.2 ⟨v.punkt, hv, rfl⟩, by simp⟩
  · simp [hv]

theorem maalet_kan_sendes (K K' : Kjerne) (d : Dato) (s : Slag) (m : Maal) (hm : (m.map (·.1)).Nodup)
    (hs : K'.forhold.staar = true) (hk : K'.spor.hent s = K.spor.hent s) :
    (maalHandling K d s m).all (handlingenKanSendes fasit K' s) = true := by
  unfold maalHandling
  split
  · split
    · rename_i h; simp [handlingenKanSendes, hk, h]
    · rfl
  · rename_i h
    show kravetKanSendes fasit K' s (maalKrav d s m) _ = true
    simp only [kravetKanSendes, hs, Bool.and_eq_true, List.all_eq_true]
    refine ⟨⟨⟨⟨⟨by simp, by cases m <;> simp_all [maalKrav]⟩, ulike d s m hm⟩, ?_⟩, ?_⟩, ?_⟩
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
      refine ⟨harValgt_alle _ _ _, fun v hv => ?_⟩
      obtain ⟨q, hq, rfl⟩ := List.mem_map.1 hv
      exact decide_eq_true hq

theorem brevTe_gyldig (K : Kjerne) (nr d g) (m : Begge Maal) (ho : K.ordre = none) (hm : ∀ s, ((m.hent s).map (·.1)).Nodup) :
    gyldig fasit K (brevTe K nr d g m) = true := by
  have h2 : ∀ s, (maalHandling K d s (m.hent s)).all (handlingenKanSendes fasit
      { K with forhold := K.forhold.etterTe (some (.paaberoper ⟨g, d, [⟨.p32_2, .brevetSelv, d⟩]⟩)),
               spor := .lag (sporEtterForholdet fasit K (some (.paaberoper ⟨g, d, [⟨.p32_2, .brevetSelv, d⟩]⟩))) } s) = true :=
    fun s => maalet_kan_sendes K _ d s _ (hm s) (by simp [Forhold.etterTe, Forhold.staar]) (by simp [sporEtterForholdet, fallerBort])
  have h1 : harValgt fasit K [.p32_2] [⟨.p32_2, .brevetSelv, d⟩] = true := harValgt_alle K [.p32_2] d
  have h3 : ∀ s, ((maalHandling K d s (m.hent s)).map (·.varsler)).getD [] |>.all (fun v => decide (v.sted = .brevetSelv)) := by
    intro s
    unfold maalHandling
    split
    · split <;> simp [Handling.varsler]
    · simp [Handling.varsler, maalKrav, List.all_eq_true]
  have h4 : ((brevTe K nr d g m).innhold.varsler.all fun v => decide (v.sted = .brevetSelv) || decide (v.dato ≤ d)) = true := by
    have hv := h3 .vederlag
    have hf := h3 .frist
    simp only [List.all_eq_true, decide_eq_true_eq] at hv hf
    simp only [List.all_eq_true, brevTe, Innhold.varsler, List.mem_append, List.mem_flatMap, hent_lag]
    rintro v (hv' | ⟨s, -, hs⟩)
    · simp at hv'; simp [hv']
    · cases s
      · simp [hv v hs]
      · simp [hf v hs]
  have h5 : gyldig fasit K (brevTe K nr d g m) = (!(true && K.ordre.isSome) && (false ||
      ((K.begynt || false || true) && harValgt fasit K [.p32_2] [⟨.p32_2, .brevetSelv, d⟩] &&
      [Slag.vederlag, .frist].all (fun s => ((Begge.lag fun s => maalHandling K d s (m.hent s)).hent s).all (handlingenKanSendes fasit
        { K with forhold := K.forhold.etterTe (some (.paaberoper ⟨g, d, [⟨.p32_2, .brevetSelv, d⟩]⟩)),
                 spor := .lag (sporEtterForholdet fasit K (some (.paaberoper ⟨g, d, [⟨.p32_2, .brevetSelv, d⟩]⟩))) } s)) &&
      true && datoeneKanStemme fasit (some ⟨g, d, [⟨.p32_2, .brevetSelv, d⟩]⟩) (brevTe K nr d g m)))) := rfl
  rw [h5, begge_slag _ fun s => by rw [hent_lag]; exact h2 s, h1, ho]
  have h6 : (brevTe K nr d g m).dato = d := rfl
  have h7 : (brevTe K nr d g m).foerstGitt = [] := rfl
  simp only [datoeneKanStemme, h6, h7, h4]
  simp

theorem alltid_innsigelser {α : Type} (o : α) : (Tilfeller.alltid o).innsigelser = [] := by
  simp [Tilfeller.innsigelser, Tilfeller.har]

theorem ikkeMer_selv (o : Oppgjoer) : ikkeMer o o = true := by cases o <;> simp [ikkeMer]

theorem godkjent_kan_sendes (K : Kjerne) (s : Slag) : ∀ k : Krav,
    alleLedd (leddetKanSendes fasit K s) k (k.map fun p => .alltid p.oppgjoer) = true
  | [] => rfl
  | p :: k => by
    simp only [List.map_cons, alleLedd, Bool.and_eq_true]
    refine ⟨?_, godkjent_kan_sendes K s k⟩
    simp only [leddetKanSendes, alltid_innsigelser, delmengder, Tilfeller.naar, List.all_cons, List.all_nil, ikkeMer_selv]
    by_cases h : p.oppgjoer = .form .regning <;> simp [h, Oppgjoer.erForm]

theorem zip_lest : ∀ k : Krav,
    List.zipWith (fun (p : Kravpost) (t : Tilfeller Oppgjoer) => (p.navn, t.foerst)) k (k.map fun p => .alltid p.oppgjoer) = lest k
  | [] => rfl
  | p :: k => by
    have := zip_lest k
    simp only [lest] at this
    simp [lest, Tilfeller.foerst, this]

theorem sammenfall_godkjent (k : Krav) (g : Bool) :
    (⟨some k, some (k.map fun p => .alltid p.oppgjoer), g⟩ : Spor).sammenfall fasit = some (lest k) := by
  simp [Spor.sammenfall, fasit, stemmer, zip_lest]

theorem lest_maal (d s) (m : Maal) : lest (maalKrav d s m) = m := by simp [lest, maalKrav, List.map_map, Function.comp_def]

theorem steg_gyldig (sak : Sak) (b : Brev) (h : gyldig fasit sak.kjerne b = true) :
    steg fasit sak (.brev b) = ⟨virkning fasit sak.kjerne b, sak.brevene ++ [b], sak.dokumentene⟩ := by
  rw [steg_brev, if_pos h]

theorem kjoer_til (h h' : List Hendelse) : kjoer fasit (h ++ h') = kjoerFra fasit (kjoer fasit h) h' := by
  simp [kjoer, kjoerFra, List.foldl_append]

/-- **Ingen blindvei.** Fra enhver sak uten en endringsordre, også en ny, trukket eller avsluttet, blir det sammenfall om akkurat det
partene vil, med to brev: ett fra TE og ett fra BH. Begge er gyldige. -/
theorem H7 (h : List Hendelse) (nr nr' : Nat) (d d' : Dato) (g : Grunn) (m : Begge Maal)
    (ho : (kjoer fasit h).kjerne.ordre = none) (hm : ∀ s, ((m.hent s).map (·.1)).Nodup) :
    let b := brevTe (kjoer fasit h).kjerne nr d g m
    let ny := kjoer fasit (h ++ [.brev b, .brev (brevBh nr' d' m)])
    ny.brevene = (kjoer fasit h).brevene ++ [b, brevBh nr' d' m] ∧ sammenfallOmAlt ny.kjerne ∧
      ∀ s, ny.kjerne.avklart fasit s = if (m.hent s).isEmpty then none else some (m.hent s) := by
  intro b ny
  have tomt : ∀ s, ((kjoer fasit h).kjerne.spor.hent s).krav = none → (kjoer fasit h).kjerne.spor.hent s = {} := by
    intro s hk
    obtain ⟨-, h2, h3⟩ := opphavet h s
    have a := h2 hk
    have c := h3 a
    generalize (kjoer fasit h).kjerne.spor.hent s = x at hk a c
    obtain ⟨_, _, _⟩ := x
    simp_all
  let K := virkning fasit (kjoer fasit h).kjerne b
  have hs : ∀ s, K.spor.hent s = if (m.hent s).isEmpty then {} else { krav := some (maalKrav d s (m.hent s)) } := by
    intro s
    show (virkning fasit (kjoer fasit h).kjerne b).spor.hent s = _
    rw [virkning_spor]
    show (if false = true then {} else (kjoer fasit h).kjerne.spor.hent s : Spor).etterTe fasit
      ((Begge.lag fun s => maalHandling (kjoer fasit h).kjerne d s (m.hent s)).hent s) = _
    rw [hent_lag, if_neg (by simp)]
    unfold maalHandling
    by_cases he : (m.hent s).isEmpty = true
    · rw [if_pos he, if_pos he]
      cases hk : ((kjoer fasit h).kjerne.spor.hent s).krav with
      | none => exact tomt s hk
      | some k => rfl
    · rw [if_neg he, if_neg he]; rfl
  have hm' : ∀ s, ((m.hent s).map fun x => Tilfeller.alltid x.2) = (maalKrav d s (m.hent s)).map fun p => .alltid p.oppgjoer := by
    intro s; simp [maalKrav, List.map_map, Function.comp_def]
  have g2 : gyldig fasit K (brevBh nr' d' m) = true := by
    have h5 : gyldig fasit K (brevBh nr' d' m) = (!(true && (kjoer fasit h).kjerne.ordre.isSome) && (false ||
        (true && svaretOmForholdetKanSendes fasit K (.alltid .godkjent) &&
        [Slag.vederlag, .frist].all (fun s => ((Begge.lag fun s => if (m.hent s).isEmpty then none else
          some ((m.hent s).map fun x => Tilfeller.alltid x.2)).hent s).all (svaretKanSendes fasit K s)) &&
        true && true && datoeneKanStemme fasit none (brevBh nr' d' m)))) := rfl
    have h6 : svaretOmForholdetKanSendes fasit K (.alltid .godkjent) = true := by
      have : K.forhold.paaberopt = some ⟨g, d, [⟨.p32_2, .brevetSelv, d⟩]⟩ := rfl
      simp [svaretOmForholdetKanSendes, this, alltid_innsigelser, Tilfeller.foerst, Tilfeller.naar]
    rw [h5, h6, ho, begge_slag]
    · simp [datoeneKanStemme, brevBh, Innhold.varsler]
    · intro s
      rw [hent_lag]
      split
      · rfl
      · rename_i he
        simp only [Option.all_some, svaretKanSendes, hs, if_neg he, Option.any_some, hm']
        exact godkjent_kan_sendes K s _
  have e : ny = ⟨virkning fasit K (brevBh nr' d' m), (kjoer fasit h).brevene ++ [b] ++ [brevBh nr' d' m], (kjoer fasit h).dokumentene⟩ := by
    show kjoer fasit (h ++ [.brev b, .brev (brevBh nr' d' m)]) = _
    rw [kjoer_til]
    show steg fasit (steg fasit (kjoer fasit h) (.brev b)) (.brev (brevBh nr' d' m)) = _
    rw [steg_gyldig _ _ (brevTe_gyldig _ _ _ _ _ ho hm), steg_gyldig _ _ g2]
  have f : (virkning fasit K (brevBh nr' d' m)).forhold.avklart fasit = true := by
    simp [virkning, brevBh, Forhold.etterBh, Forhold.avklart, Tilfeller.foerst]
  have en : ∀ s, (virkning fasit K (brevBh nr' d' m)).spor.hent s = if (m.hent s).isEmpty then {} else
      ⟨some (maalKrav d s (m.hent s)), some ((maalKrav d s (m.hent s)).map fun p => .alltid p.oppgjoer), false⟩ := by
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
  obtain ⟨krav, svar, godtatt⟩ := x
  simp only at h0 hg
  subst h0; subst hg
  cases hi : b.innhold with
  | te o om vs g =>
    simp only [hi] at he
    have : (if fallerBort o then {} else ⟨krav, none, false⟩ : Spor).svar = none := by split <;> rfl
    generalize (if fallerBort o then {} else ⟨krav, none, false⟩ : Spor) = y at this he
    obtain ⟨yk, ys, yg⟩ := y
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
        simp only [ho, Spor.etterBh, Spor.sammenfall, fasit, Bool.not_true, Bool.false_and, Bool.false_or, Bool.true_and] at he
        split at he
        · rename_i hst
          have : sv = k.map fun p => .alltid p.oppgjoer := of_decide_eq_true hst
          subst this
          exact ⟨k, rfl, by simpa [zip_lest] using he.symm⟩
        · simp at he

/-- Står forholdet, kan BH alene gi sammenfall om alt, med ett brev som godkjenner det TE krever. -/
theorem H7_byggherren (h : List Hendelse) (nr : Nat) (d : Dato) (ho : (kjoer fasit h).kjerne.ordre = none)
    (hb : (kjoer fasit h).kjerne.begynt = true) (hf : (kjoer fasit h).kjerne.forhold.paaberopt.isSome = true) :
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
        true && true && datoeneKanStemme fasit none b))) := rfl
    rw [h5, h6, ho, hb, begge_slag]
    · simp [datoeneKanStemme, b, Innhold.varsler]
    · intro s
      rw [hent_lag]
      cases hk : (K.spor.hent s).krav with
      | none => rfl
      | some k => simp only [Option.map_some', Option.all_some, svaretKanSendes, hk, Option.any_some]
                  exact godkjent_kan_sendes K s k
  · simp [virkning, b, Forhold.etterBh, Forhold.avklart, Tilfeller.foerst]
  · rw [virkning_spor]
    simp only [Spor.etter, b, hent_lag]
    generalize K.spor.hent s = x
    obtain ⟨krav, sv, gt⟩ := x
    cases krav with
    | none => exact .inl rfl
    | some k => exact .inr (by simp only [Option.map_some', Spor.etterBh]; rw [sammenfall_godkjent]; rfl)

/-! ## H11 -/

/-- Datoene er riktige: TE ble klar over forholdet, eller mottok pålegget, før brevet, og det brevet viser til, er sendt før det. -/
structure RiktigeDatoer (p : Option Paaberopelse) (b : Brev) : Prop where
  forholdet : ∀ q, p = some q → q.dato ≤ b.dato
  varslene : ∀ v ∈ b.innhold.varsler, v.sted ≠ .brevetSelv → v.dato ≤ b.dato
  foerst : ∀ x ∈ b.foerstGitt, x.2 ≤ b.dato

/-- Riktige datoer avvises aldri, heller ikke når varselet er eldre enn pålegget eller dagen TE ble klar over forholdet. -/
theorem H11 (p : Option Paaberopelse) (b : Brev) (h : RiktigeDatoer p b) : datoeneKanStemme fasit p b = true := by
  obtain ⟨h1, h2, h3⟩ := h
  have a1 : (p.all fun p => decide (p.dato ≤ b.dato)) = true := by
    cases p with
    | none => rfl
    | some q => exact decide_eq_true (h1 q rfl)
  have a2 : (b.innhold.varsler.all fun v => decide (v.sted = .brevetSelv) || decide (v.dato ≤ b.dato)) = true := by
    refine List.all_eq_true.2 fun v hv => ?_
    by_cases hs : v.sted = .brevetSelv
    · simp [hs]
    · simp [h2 v hv hs]
  have a3 : (b.foerstGitt.all fun x => decide (x.2 ≤ b.dato)) = true := List.all_eq_true.2 fun x hx => decide_eq_true (h3 x hx)
  show (false || (_ && _ && _)) = true
  simp only [a1, a2, a3]; rfl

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
  | ordre o => rw [steg_ordre]; split <;> exact hx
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
  simp [Spor.etter, h, hs, Spor.etterBh, Spor.sammenfall, hk, fasit, hn]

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

/-- BH kan gi en endringsordre med de kronene og dagene de vil, uansett innsigelsene i svaret (R4). -/
theorem ordren_uansett_svaret (s : Sak) (o : Ordre) (ho : s.kjerne.ordre = none) (hb : s.kjerne.begynt = true)
    (ha : avsluttet s.kjerne = false) : (steg fasit s (.ordre o)).kjerne.ordre = some o := by
  rw [steg_ordre]; simp [ordrenKanGis, ho, hb, ha, fasit]

/-- Er dagene ikke flere enn i svaret på forespørselen, kan BH ikke si at de kom for sent (33.6.2 fjerde ledd). -/
theorem vernet_sperrer (K : Kjerne) (p : Kravpost) (t : Tilfeller Oppgjoer) (n : Nat) (hv : vern K p = some n)
    (hn : p.oppgjoer.tall ≤ n) (h : leddetKanSendes fasit K .frist p t = true) : t.har (.forSent .p33_6_1) = false := by
  cases hh : t.har (.forSent .p33_6_1) with
  | false => rfl
  | true =>
    simp only [leddetKanSendes, Bool.and_eq_true, List.all_eq_true] at h
    have := h.1 _ ((har_mem t _).2 hh)
    simp [kanGjoeres, fasit, hv] at this
    omega

/-- Krever TE flere dager enn det, gjelder innsigelsen bare de nye: Tallet går ikke under dagene i svaret på forespørselen, eller
under det BH ellers godkjenner når det er lavere. -/
theorem vernet_foelger_dagene (K : Kjerne) (p : Kravpost) (t : Tilfeller Oppgjoer) (n : Nat) (hv : vern K p = some n)
    (h : leddetKanSendes fasit K .frist p t = true) :
    min n (t.naar []).tall ≤ (t.naar [.forSent .p33_6_1]).tall := by
  cases hh : t.har (.forSent .p33_6_1) with
  | false =>
    have : t.naar [.forSent .p33_6_1] = t.naar [] := naar_likt t _ _ fun i hi => by
      have : i ≠ .forSent .p33_6_1 := fun e => by rw [e, hh] at hi; exact Bool.noConfusion hi
      simp [this]
    rw [this]; exact Nat.min_le_right _ _
  | true =>
    simp only [leddetKanSendes, Bool.and_eq_true, List.all_eq_true] at h
    have hD := (h.2 _ (filter_delmengde (fun i => decide (i ∈ [Innsigelse.forSent .p33_6_1])) t.innsigelser)).1.1.1.2
    have hm : Innsigelse.forSent .p33_6_1 ∈ t.innsigelser.filter (fun i => decide (i ∈ [Innsigelse.forSent .p33_6_1])) :=
      List.mem_filter.2 ⟨(har_mem t _).2 hh, by simp⟩
    rw [hv] at hD
    simp only [hm, decide_true, Bool.not_true, Bool.or_false, Bool.false_or, Option.all_some, fasit, decide_eq_true_eq] at hD
    rw [← naar_filter t [.forSent .p33_6_1]] at hD
    have e : t.naar ((t.innsigelser.filter fun i => decide (i ∈ [Innsigelse.forSent .p33_6_1])).filter
        fun i => decide (i ≠ .forSent .p33_6_1)) = t.naar [] := naar_likt t _ _ fun i _ => by simp
    rw [e] at hD
    exact hD

end HeleBrev
