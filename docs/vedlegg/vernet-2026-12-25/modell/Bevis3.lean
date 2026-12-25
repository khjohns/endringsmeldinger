import Bevis2

/-! # H7 og de andre reglene -/

namespace HeleBrev

variable (ar : Arv)

theorem begge_slag (f : Slag → Bool) (h : ∀ s, f s = true) : [Slag.vederlag, .frist].all f = true := by simp [h]

/-! ## H7 -/

/-- Sammenfall om alt: Forholdet er avklart, og det er sammenfall om hvert krav som står. -/
def sammenfallOmAlt (K : Kjerne) : Prop :=
  K.forhold.avklart fasit = true ∧ ∀ s, (K.spor.hent s).krav = none ∨ ((K.spor.hent s).sammenfall fasit).isSome = true

/-- Det partene vil ha sammenfall om: beløpene eller dagene med navn. -/
abbrev Maal := List (Navn × Oppgjoer)

def maalKrav (nr : Nat) (s : Slag) (m : Maal) : Krav :=
  m.map fun x => ⟨x.1, x.2, s.punkter.map (⟨·, .brev nr, 0⟩), false⟩

def maalHandling (K : Kjerne) (nr : Nat) (s : Slag) (m : Maal) : Option Handling :=
  if m.isEmpty then (if (K.spor.hent s).krav.isSome then some .trekker else none)
  else some (.krever (maalKrav nr s m) ((navnene (K.spor.hent s)).filter fun n => decide (n ∉ m.map (·.1))))

/-- Dagen TE har oppgitt, og ellers `d`. -/
def datoen (K : Kjerne) (d : Dato) : Dato := (K.forhold.paaberopt.map (·.dato)).getD d
/-- Grunnen saken gjelder, og ellers `g`. -/
def grunnen (K : Kjerne) (g : Grunn) : Grunn := (K.forhold.paaberopt.map (·.grunn)).getD g

/-- En sak som ikke er stengt, har ingen endringsordre. -/
theorem aapen_uten_ordre {K : Kjerne} (h : erStengt fasit K = false) : K.ordre = none := by
  simp only [erStengt, Bool.or_eq_false_iff] at h
  simpa [fasit] using h.1

/-- TE påberoper forholdet og krever målet. -/
def brevTe (K : Kjerne) (nr : Nat) (d : Dato) (g : Grunn) (m : Begge Maal) : Brev :=
  ⟨nr, d, .te (some (.paaberoper ⟨grunnen K g, datoen K d, [⟨.p32_2, .brev nr, 0⟩]⟩)) (.lag fun s => maalHandling K nr s (m.hent s)) [] [], {}⟩

/-- BH godkjenner alt. -/
def brevBh (nr : Nat) (d : Dato) (m : Begge Maal) : Brev :=
  ⟨nr, d, .bh (some (.alltid .godkjent))
    (.lag fun s => if (m.hent s).isEmpty then none else some ((m.hent s).map fun x => Ledd.alltid x.2)) [] none, {}⟩

theorem ulike_navn (nr s) : ∀ m : Maal, (m.map (·.1)).Nodup → ulike (·.navn) (maalKrav nr s m) = true
  | [], _ => rfl
  | x :: m, h => by
    simp only [List.map_cons, List.nodup_cons] at h
    have := ulike_navn nr s m h.2
    simp only [maalKrav, List.map_cons, ulike, Bool.and_eq_true, List.all_eq_true]
    refine ⟨fun q hq => ?_, this⟩
    obtain ⟨y, hy, rfl⟩ := List.mem_map.1 hq
    exact decide_eq_true fun e => h.1 (List.mem_map.2 ⟨y, hy, e⟩)

theorem kreves_samlet {o : Oppgjoer} (h : o.kanKreves fasit = true) : o.samlet = o := by cases o <;> simp_all [Oppgjoer.kanKreves, Oppgjoer.samlet]

theorem varslene_ok (K : Kjerne) (s : Slag) (p : Kravpost) (nr) :
    varsleneKanStemme fasit s.punkter (maaVelge fasit K s p) (s.punkter.map (⟨·, .brev nr, 0⟩)) = true := by
  cases s
  · cases hg : K.erEndring <;> rcases p with ⟨_, _ | (_ | _ | _) | _, _, _ | _⟩ <;>
      simp [varsleneKanStemme, Slag.punkter, ulike, maaVelge, hg, fasit]
  · simp [varsleneKanStemme, Slag.punkter, ulike, maaVelge]

theorem maalet_kan_sendes (K K' : Kjerne) (nr : Nat) (s : Slag) (m : Maal) (hm : (m.map (·.1)).Nodup)
    (hd : s = .frist → ∀ x ∈ m, x.2.erSum = true) (hu : ∀ x ∈ m, x.2.kanKreves fasit = true) (hs : K'.forhold.staar = true) (hk : K'.spor.hent s = K.spor.hent s) :
    (maalHandling K nr s m).all (handlingenKanSendes fasit K' s) = true := by
  unfold maalHandling
  split
  · split
    · rename_i h; simp [handlingenKanSendes, hk, h]
    · rfl
  · rename_i h
    show kravetKanSendes fasit K' s (maalKrav nr s m) _ = true
    simp only [kravetKanSendes, hs, Bool.and_eq_true, List.all_eq_true]
    refine ⟨⟨⟨⟨⟨by simp, by cases m <;> simp_all [maalKrav]⟩, ulike_navn nr s m hm⟩, ?_⟩, ?_⟩, ?_⟩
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
      refine ⟨⟨varslene_ok K' s _ nr, hu x hx⟩, ?_⟩
      by_cases e : s = .frist
      · simp [hd e x hx]
      · simp [e]

theorem maalHandling_varsler (K : Kjerne) (nr s) (m : Maal) : ∀ a, maalHandling K nr s m = some a → ∀ v ∈ a.varsler, v.sted = .brev nr := by
  intro a ha v hv
  unfold maalHandling at ha
  split at ha
  · split at ha
    · rw [← Option.some.inj ha] at hv; simp [Handling.varsler] at hv
    · simp at ha
  · rw [← Option.some.inj ha] at hv
    simp only [Handling.varsler, maalKrav, List.mem_flatMap, List.mem_map] at hv
    obtain ⟨_, ⟨_, _, rfl⟩, hv⟩ := hv
    obtain ⟨_, _, rfl⟩ := List.mem_map.1 hv
    rfl

/-- Hvert varsel et krav eller en påberopelse bygger på etter brevet, er blant dem brevet viser til. -/
theorem byggerEtter_varsler (K : Kjerne) (d) (o om vs g) : ∀ x ∈ byggerEtter K d o om, x.1 ∈ (Innhold.te o om vs g).varsler := by
  intro x hx
  simp only [byggerEtter, List.mem_append, List.mem_flatMap] at hx
  simp only [Innhold.varsler, List.mem_append, List.mem_flatMap]
  rcases hx with hx | ⟨s, hs, hx⟩
  · left
    split at hx
    · obtain ⟨v, hv, rfl⟩ := List.mem_map.1 hx; exact hv
    · obtain ⟨y, hy, rfl⟩ := List.mem_map.1 hx; exact List.mem_map.2 ⟨y, hy, rfl⟩
    · simp at hx
  · refine .inr ⟨s, hs, ?_⟩
    split at hx
    · rename_i k tr h
      obtain ⟨p, hp, hx⟩ := List.mem_flatMap.1 hx
      obtain ⟨v, hv, rfl⟩ := List.mem_map.1 hx
      simp only [h, Option.map_some', Option.getD_some, Handling.varsler, List.mem_flatMap]
      exact ⟨p, hp, hv⟩
    · rename_i vs h
      obtain ⟨y, hy, rfl⟩ := List.mem_map.1 hx
      simp only [h, Option.map_some', Option.getD_some, Handling.varsler]
      exact List.mem_map.2 ⟨y, hy, rfl⟩
    · simp at hx

theorem datoen_av_brevet (K : Kjerne) (b : Brev) : K.datoenEtter b (.brev b.nr) = some b.dato := by simp [Kjerne.datoenEtter, Kjerne.datoen]

theorem datoen_foer (K : Kjerne) (d : Dato) (h : ∀ p, K.forhold.paaberopt = some p → p.dato ≤ d) : datoen K d ≤ d := by
  unfold datoen
  cases hp : K.forhold.paaberopt with
  | none => exact Nat.le_refl _
  | some p => exact h p hp

theorem brevTe_gyldig (K : Kjerne) (nr d g) (m : Begge Maal) (ho : erStengt fasit K = false) (hf : ∀ p, K.forhold.paaberopt = some p → p.dato ≤ d) (hm : ∀ s, ((m.hent s).map (·.1)).Nodup)
    (hd : ∀ x ∈ m.frist, x.2.erSum = true) (hu : ∀ s, ∀ x ∈ m.hent s, x.2.kanKreves fasit = true) : gyldig fasit K (brevTe K nr d g m) = true := by
  let p : Paaberopelse := ⟨grunnen K g, datoen K d, [⟨.p32_2, .brev nr, 0⟩]⟩
  let om : Begge (Option Handling) := .lag fun s => maalHandling K nr s (m.hent s)
  have hv : ∀ v ∈ (Innhold.te (some (.paaberoper p)) om [] []).varsler, v.sted = .brev nr := by
    intro v hv
    simp only [Innhold.varsler, List.mem_append, List.mem_flatMap, om, hent_lag] at hv
    rcases hv with hv | ⟨s, -, hv⟩
    · simp [OmForholdet.varsler, p] at hv; simp [hv]
    · cases ha : maalHandling K nr s (m.hent s) with
      | none => simp [ha] at hv
      | some a => exact maalHandling_varsler K nr s _ a ha v (by simpa [ha] using hv)
  refine (gyldig_te_iff (o := some (.paaberoper p)) (om := om) (vs := []) (g := []) rfl).2 ⟨.inl ho, .inr ⟨p, rfl⟩, ?_, fun s => ?_, rfl, by simp, ?_, rfl, rfl⟩
  · cases hp : K.forhold.paaberopt <;> cases he : p.grunn.erEndring <;>
      simp [forholdetKanSendes, he, varsleneKanStemme, ulike, p, hp, datoen, grunnen]
  · rw [hent_lag]
    exact maalet_kan_sendes K _ nr s _ (hm s) (fun e => by subst e; exact hd) (hu s) (by simp [Kjerne.etterForholdet, Forhold.etterTe, Forhold.staar])
      (by simp [Kjerne.etterForholdet, sporEtterForholdet, fallerBort])
  · have h1 : ∀ s ∈ (brevTe K nr d g m).steder, s = .brev nr := by
      intro s hs
      simp only [Brev.steder, brevTe, List.map_nil, List.append_nil] at hs
      obtain ⟨v, hv', rfl⟩ := List.mem_map.1 hs
      exact hv v hv'
    have h2 : ∀ x ∈ byggerEtter K d (some (.paaberoper p)) om, x.1.sted = .brev nr ∧ x.2 = d := by
      intro x hx
      refine ⟨hv _ (byggerEtter_varsler K d _ om [] [] x hx), ?_⟩
      simp only [byggerEtter, List.mem_append, List.mem_flatMap, om, hent_lag] at hx
      rcases hx with hx | ⟨s, -, hx⟩
      · obtain ⟨v, hv, rfl⟩ := List.mem_map.1 hx; rfl
      · cases ha : maalHandling K nr s (m.hent s) with
        | none => simp [ha] at hx
        | some a =>
          rw [ha] at hx
          unfold maalHandling at ha
          split at ha
          · split at ha
            · rw [← Option.some.inj ha] at hx; simp at hx
            · simp at ha
          · rw [← Option.some.inj ha] at hx
            obtain ⟨q, -, hx⟩ := List.mem_flatMap.1 hx
            obtain ⟨v, -, rfl⟩ := List.mem_map.1 hx; rfl
    have h3 : K.datoenEtter (brevTe K nr d g m) (.brev nr) = some d := datoen_av_brevet K _
    simp only [datoeneKanStemme, Bool.and_eq_true, Bool.or_eq_true, List.all_eq_true]
    refine ⟨⟨⟨⟨.inr ⟨⟨?_, by simp [brevTe]⟩, by simp [brevTe]⟩, .inr fun s hs => ?_⟩, .inr ⟨fun x hx => ?_, by simp [brevTe]⟩⟩, rfl⟩, by simp [brevTe]⟩
    · simpa [brevTe, Forhold.etterTe, p] using datoen_foer K d hf
    · rw [h1 s hs, h3]; rfl
    · obtain ⟨e1, e2⟩ := h2 x hx
      rw [e1, h3, e2]; simp

theorem alltid_innsigelser {α : Type} (o : α) : (Tilfeller.alltid o).innsigelser = [] := rfl

theorem godkjent_ledd (K : Kjerne) (s : Slag) : ∀ k : Krav, (∀ p ∈ k, (s = .frist → p.oppgjoer.erSum = true) ∧ p.oppgjoer.kanKreves fasit = true) →
    alleLedd (Ledd.kanSendes fasit K s) k (k.map fun p => .alltid p.oppgjoer) = true
  | [], _ => rfl
  | p :: k, h => by
    simp only [List.map_cons, alleLedd, Bool.and_eq_true]
    refine ⟨?_, godkjent_ledd K s k fun q hq => h q (List.mem_cons_of_mem _ hq)⟩
    obtain ⟨h1, h2⟩ := h p (List.mem_cons_self _ _)
    have h3 : delerKanStemme s p [] p.oppgjoer = true := by cases hp : p.oppgjoer <;> simp_all [Oppgjoer.kanKreves, delerKanStemme]
    have h4 : p.oppgjoer.erBegrenset = false := by cases hp : p.oppgjoer <;> simp_all [Oppgjoer.kanKreves, Oppgjoer.erBegrenset, fasit]
    have h5 : begrenserJusteringen p (.alltid p.oppgjoer) = true := by simp [begrenserJusteringen, Tilfeller.begrenses, alltid_innsigelser]
    have h6 : usagtStemmer (.alltid p.oppgjoer) = true := by
      cases hp : p.oppgjoer <;> simp_all [Oppgjoer.kanKreves, usagtStemmer, Tilfeller.hver, Tilfeller.ellers, alltid_innsigelser]
    simp only [Ledd.kanSendes, Ledd.alltid, leddetKanSendes, alltid_innsigelser, Tilfeller.spurtOm, List.flatMap_nil, Tilfeller.hver, Tilfeller.alle, Tilfeller.ellers,
      List.all_nil, ikkeMer_selv, h3, h4, h5, h6]
    cases s with
    | frist => simp [h1 rfl, fordelingenSies, Tilfeller.spurtOm, alltid_innsigelser]
    | vederlag => cases hp : p.oppgjoer.erSum <;> simp [fordelingenSies, Tilfeller.spurtOm, alltid_innsigelser]

/-- BH kan alltid godkjenne kravet som står. -/
theorem godkjent_kan_sendes (K : Kjerne) (s : Slag) (k : Krav) (hk : (K.spor.hent s).krav = some k)
    (h : ∀ p ∈ k, (s = .frist → p.oppgjoer.erSum = true) ∧ p.oppgjoer.kanKreves fasit = true) :
    svaretKanSendes fasit K s (k.map fun p => .alltid p.oppgjoer) = true := by
  simp only [svaretKanSendes, hk, Option.any_some, godkjent_ledd K s k h, Bool.true_and, Bool.or_eq_true]
  exact .inr (List.all_eq_true.2 fun t ht => by obtain ⟨_, _, rfl⟩ := List.mem_map.1 ht; simp [Ledd.alltid, Tilfeller.innsigelser])

theorem foerst_alltid {α : Type} (a : α) : (Tilfeller.alltid a).foerst = a := rfl

theorem zip_lest : ∀ k : Krav, (∀ p ∈ k, p.oppgjoer.samlet = p.oppgjoer) →
    (List.zipWith (Ledd.sammenfall fasit) k (k.map fun p => .alltid p.oppgjoer)).filterMap id = lest k
  | [], _ => rfl
  | p :: k, h => by
    have := zip_lest k fun q hq => h q (List.mem_cons_of_mem _ hq)
    simp only [lest] at this
    simp [lest, Ledd.sammenfall, Ledd.alltid, fasit, foerst_alltid, h p (List.mem_cons_self _ _)]
    simpa [fasit] using this

theorem stemmer_godkjent : ∀ k : Krav, (∀ p ∈ k, p.oppgjoer.samlet = p.oppgjoer) → stemmer fasit k (k.map fun p => .alltid p.oppgjoer) = true
  | [], _ => rfl
  | p :: k, h => by
    have := stemmer_godkjent k fun q hq => h q (List.mem_cons_of_mem _ hq)
    simp only [stemmer] at this
    simp only [stemmer, List.map_cons, alleLedd, this, Bool.and_true]
    simp [Ledd.godkjenner, Ledd.alltid, fasit, h p (List.mem_cons_self _ _)]

theorem sammenfall_godkjent (k : Krav) (g : Bool) (h : ∀ p ∈ k, p.oppgjoer.samlet = p.oppgjoer) :
    (⟨some k, some (k.map fun p => .alltid p.oppgjoer), g, false⟩ : Spor).sammenfall fasit = some (lest k) := by
  have h1 := stemmer_godkjent k h
  have h2 := zip_lest k h
  simp only [Spor.sammenfall, Spor.fulltSamsvar, h1, h2]
  simp [fasit]

theorem lest_maal (nr s) (m : Maal) : lest (maalKrav nr s m) = m := by simp [lest, maalKrav, List.map_map, Function.comp_def]

theorem steg_gyldig (sak : Sak) (b : Brev) (h : gyldig fasit sak.kjerne b = true) :
    steg fasit sak (.brev b) = ⟨virkning fasit sak.kjerne b, sak.brevene ++ [b], sak.dokumentene⟩ := by
  rw [steg_brev, if_pos h]

theorem kjoer_til (h h' : List Hendelse) : kjoer fasit (h ++ h') ar = kjoerFra fasit (kjoer fasit h ar) h' := by
  simp [kjoer, kjoerFra, List.foldl_append]

/-- Uten et krav er sporet tomt. -/
theorem sporet_er_tomt (h : List Hendelse) (s : Slag) (hk : ((kjoer fasit h ar).kjerne.spor.hent s).krav = none) :
    (kjoer fasit h ar).kjerne.spor.hent s = {} := by
  revert hk
  refine alltid_etter (P := fun x => (x.kjerne.spor.hent s).krav = none → x.kjerne.spor.hent s = {}) ?_ h (nySak ar)
    (by cases s <;> simp [Begge.hent, nySak])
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
      have hh : (x.kjerne.etterForholdet o).spor.hent s = (if fallerBort o then {} else x.kjerne.spor.hent s) := by
        simp [Kjerne.etterForholdet, sporEtterForholdet, fasit]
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

/-- **Ingen blindvei.** Fra enhver sak som ikke er stengt, også en ny, blir det sammenfall om akkurat det
partene vil, med to brev: ett fra TE og ett fra BH. Begge er gyldige. Beløpene er over 0 kr, og brevet er ikke eldre enn dagen TE har oppgitt for pålegget. En kravpost de er enige om at skal bort, er
ikke med i `m`. -/
theorem H7 (h : List Hendelse) (nr nr' : Nat) (d d' : Dato) (g : Grunn) (m : Begge Maal)
    (ho : erStengt fasit (kjoer fasit h ar).kjerne = false) (hf : ∀ p, (kjoer fasit h ar).kjerne.forhold.paaberopt = some p → p.dato ≤ d) (hm : ∀ s, ((m.hent s).map (·.1)).Nodup)
    (hd : ∀ x ∈ m.frist, x.2.erSum = true) (hu : ∀ s, ∀ x ∈ m.hent s, x.2.kanKreves fasit = true) :
    let b := brevTe (kjoer fasit h ar).kjerne nr d g m
    let ny := kjoer fasit (h ++ [.brev b, .brev (brevBh nr' d' m)]) ar
    ny.brevene = (kjoer fasit h ar).brevene ++ [b, brevBh nr' d' m] ∧ sammenfallOmAlt ny.kjerne ∧
      ∀ s, ny.kjerne.avklart fasit s = if (m.hent s).isEmpty then none else some (m.hent s) := by
  intro b ny
  have tomt := sporet_er_tomt ar h
  let K := virkning fasit (kjoer fasit h ar).kjerne b
  have hs : ∀ s, K.spor.hent s = if (m.hent s).isEmpty then {} else { krav := some (maalKrav nr s (m.hent s)) } := by
    intro s
    show (virkning fasit (kjoer fasit h ar).kjerne b).spor.hent s = _
    rw [virkning_spor]
    show (if false = true then {} else (kjoer fasit h ar).kjerne.spor.hent s : Spor).etterTe fasit
      ((Begge.lag fun s => maalHandling (kjoer fasit h ar).kjerne nr s (m.hent s)).hent s) = _
    rw [hent_lag, if_neg (by simp)]
    unfold maalHandling
    by_cases he : (m.hent s).isEmpty = true
    · rw [if_pos he, if_pos he]
      cases hk : ((kjoer fasit h ar).kjerne.spor.hent s).krav with
      | none => exact tomt s hk
      | some k => rfl
    · rw [if_neg he, if_neg he]; rfl
  have hm' : ∀ s, ((m.hent s).map fun x => Ledd.alltid x.2) = (maalKrav nr s (m.hent s)).map fun p => .alltid p.oppgjoer := by
    intro s; simp [maalKrav, List.map_map, Function.comp_def]
  have g2 : gyldig fasit K (brevBh nr' d' m) = true := by
    refine (gyldig_bh_iff rfl).2 ⟨?_, rfl, ?_, fun s => ?_, rfl, rfl, rfl, rfl, by simp [brevBh]⟩
    · have h1 : K.ordre = none := (aapen_uten_ordre ho : (kjoer fasit h ar).kjerne.ordre = none)
      have h2 : K.forhold.staar = true := rfl
      simp [erStengt, avsluttet, Forhold.aapent, h1, h2]
    · have : K.forhold.paaberopt = some ⟨grunnen (kjoer fasit h ar).kjerne g, datoen (kjoer fasit h ar).kjerne d, [⟨.p32_2, .brev nr, 0⟩]⟩ := rfl
      simp [svaretOmForholdetKanSendes, this, alltid_innsigelser, Tilfeller.foerst, Tilfeller.ellers]
    · rw [show (Begge.lag fun s => if (m.hent s).isEmpty then none else some ((m.hent s).map fun x => Ledd.alltid x.2) : Begge (Option Svar)).hent s = _ from hent_lag _ s]
      split
      · rfl
      · rename_i he
        rw [Option.all_some, hm']
        refine godkjent_kan_sendes K s _ (by rw [hs, if_neg he]) fun p hp => ?_
        obtain ⟨x, hx, rfl⟩ := List.mem_map.1 hp
        exact ⟨fun e => by subst e; exact hd x hx, hu s x hx⟩
  have e : ny = ⟨virkning fasit K (brevBh nr' d' m), (kjoer fasit h ar).brevene ++ [b] ++ [brevBh nr' d' m], (kjoer fasit h ar).dokumentene⟩ := by
    show kjoer fasit (h ++ [.brev b, .brev (brevBh nr' d' m)]) ar = _
    rw [kjoer_til]
    show steg fasit (steg fasit (kjoer fasit h ar) (.brev b)) (.brev (brevBh nr' d' m)) = _
    rw [steg_gyldig _ _ (brevTe_gyldig _ _ _ _ _ ho hf hm hd hu), steg_gyldig _ _ g2]
  have f : (virkning fasit K (brevBh nr' d' m)).forhold.avklart fasit = true := by
    simp [virkning, brevBh, Forhold.etterBh, Forhold.avklart, Tilfeller.foerst]
  have en : ∀ s, (virkning fasit K (brevBh nr' d' m)).spor.hent s = if (m.hent s).isEmpty then {} else
      ⟨some (maalKrav nr s (m.hent s)), some ((maalKrav nr s (m.hent s)).map fun p => .alltid p.oppgjoer), false, false⟩ := by
    intro s
    rw [virkning_spor]
    simp only [Spor.etter, brevBh, hent_lag, hs, hm']
    split <;> simp [Spor.etterBh, fasit]
  have hh : ∀ s, ∀ p ∈ maalKrav nr s (m.hent s), p.oppgjoer.samlet = p.oppgjoer := by
    intro s p hp; obtain ⟨x, hx, rfl⟩ := List.mem_map.1 hp; exact kreves_samlet (hu s x hx)
  rw [e]
  refine ⟨by simp, ⟨f, fun s => ?_⟩, fun s => ?_⟩
  · show ((virkning fasit K (brevBh nr' d' m)).spor.hent s).krav = none ∨ _
    rw [en]
    split
    · exact .inl rfl
    · exact .inr (by rw [sammenfall_godkjent _ _ (hh s)]; rfl)
  · show Kjerne.avklart fasit (virkning fasit K (brevBh nr' d' m)) s = _
    simp only [Kjerne.avklart, f, Bool.true_or, if_true, en]
    split
    · rfl
    · rw [sammenfall_godkjent _ _ (hh s), lest_maal]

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
    have e : l.sammenfall fasit p = some (p.navn, p.oppgjoer) := by
      obtain ⟨⟨h1, h2⟩, -⟩ := hl
      cases hv : l.svar with
      | hvis i a nei => simp [hv] at h1
      | alltid a => simp only [hv, decide_eq_true_eq] at h1; simp [Ledd.sammenfall, hv, h1, h2, fasit, foerst_alltid]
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

/-- Hver kravpost i kravet som står, er et tall over 0 eller en oppgjørsform uten begrensning, og for fristen er det alltid dager (VS-U88 punkt 12 og HF-U35
punkt 5). -/
theorem kravet_er_tall (h : List Hendelse) (s : Slag) (k : Krav) (hk : ((kjoer fasit h ar).kjerne.spor.hent s).krav = some k) :
    ∀ p ∈ k, (s = .frist → p.oppgjoer.erSum = true) ∧ p.oppgjoer.kanKreves fasit = true := by
  obtain ⟨l, b, m, e, ⟨o, om, vs, g, k0, tr, hi, ho, hl⟩, -⟩ := (opphavet ar h s).1 k hk
  have hb : ∀ b ∈ (kjoer fasit h ar).brevene, ∀ o om vs g k0 tr, b.innhold = .te o om vs g → om.hent s = some (.krever k0 tr) →
      ∀ p ∈ k0, (s = .frist → p.oppgjoer.erSum = true) ∧ p.oppgjoer.kanKreves fasit = true := by
    refine alltid_etter (P := fun x => ∀ b ∈ x.brevene, ∀ o om vs g k0 tr, b.innhold = .te o om vs g →
      om.hent s = some (.krever k0 tr) → ∀ p ∈ k0, (s = .frist → p.oppgjoer.erSum = true) ∧ p.oppgjoer.kanKreves fasit = true) ?_ h (nySak ar) (by simp [nySak])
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
        have := gyldig_te hi hg s _ ho
        simp only [handlingenKanSendes, kravetKanSendes, Bool.and_eq_true, List.all_eq_true] at this
        exact ⟨fun e => by simpa [fasit, e] using (this.2 p hp).2, (this.2 p hp).1.2⟩
  have h0 := hb b (by rw [e]; simp) o om vs g k0 tr hi ho
  intro p hp
  have : (p.navn, p.oppgjoer) ∈ lest k0 := by rw [hl]; exact List.mem_map.2 ⟨p, hp, rfl⟩
  obtain ⟨q, hq, e⟩ := List.mem_map.1 this
  rw [← (Prod.mk.inj e).2]; exact h0 q hq

theorem fristen_er_dager (h : List Hendelse) (k : Krav) (hk : ((kjoer fasit h ar).kjerne.spor.hent .frist).krav = some k) :
    ∀ p ∈ k, p.oppgjoer.erSum = true := fun p hp => (kravet_er_tall ar h .frist k hk p hp).1 rfl

/-- Står forholdet, kan BH alene gi sammenfall om alt, med ett brev som godkjenner det TE krever. TE må i tillegg godta
når de har godtatt et annet svar på det samme kravet før. -/
theorem H7_byggherren (h : List Hendelse) (nr : Nat) (d : Dato) (ho : erStengt fasit (kjoer fasit h ar).kjerne = false)
    (hb : (kjoer fasit h ar).kjerne.begynt = true) (hf : (kjoer fasit h ar).kjerne.forhold.paaberopt.isSome = true)
    (hg : ∀ s, ((kjoer fasit h ar).kjerne.spor.hent s).harGodtatt = false) :
    let K := (kjoer fasit h ar).kjerne
    let b : Brev := ⟨nr, d, .bh (some (.alltid .godkjent))
      (.lag fun s => (K.spor.hent s).krav.map (·.map fun p => .alltid p.oppgjoer)) [] none, {}⟩
    gyldig fasit K b = true ∧ sammenfallOmAlt (virkning fasit K b) := by
  intro K b
  have h6 : svaretOmForholdetKanSendes fasit K (.alltid .godkjent) = true := by
    obtain ⟨p, hp⟩ := Option.isSome_iff_exists.1 hf
    have hp : K.forhold.paaberopt = some p := hp
    simp [svaretOmForholdetKanSendes, hp, alltid_innsigelser, Tilfeller.foerst, Tilfeller.ellers]
  refine ⟨?_, ?_, fun s => ?_⟩
  · refine (gyldig_bh_iff rfl).2 ⟨ho, hb, by simpa using h6, fun s => ?_, rfl, rfl, rfl, rfl, by simp [b]⟩
    rw [hent_lag]
    cases hk : (K.spor.hent s).krav with
    | none => rfl
    | some k => exact godkjent_kan_sendes K s k hk (kravet_er_tall ar h s k hk)
  · simp [virkning, b, Forhold.etterBh, Forhold.avklart, Tilfeller.foerst]
  · rw [virkning_spor]
    simp only [Spor.etter, b, hent_lag]
    have hg : (K.spor.hent s).harGodtatt = false := hg s
    have hu : ∀ k, (K.spor.hent s).krav = some k → _ := kravet_er_tall ar h s
    generalize K.spor.hent s = x at hg hu ⊢
    obtain ⟨krav, sv, gt, hgt⟩ := x
    simp only at hg; subst hg
    cases krav with
    | none => exact .inl rfl
    | some k => exact .inr (by simp only [Option.map_some', Spor.etterBh]; rw [sammenfall_godkjent _ _ fun p hp => kreves_samlet (hu k rfl p hp).2]; rfl)

/-! ## De andre reglene -/

/-- En stengt sak tar bare imot brev som retter datoer. -/
theorem stengt_tar_bare_datoer (K : Kjerne) (b : Brev) (h : erStengt fasit K = true) (hg : gyldig fasit K b = true) : b.retterBareDatoer = true := by
  cases hi : b.innhold with
  | bh t om vs g => simp [((gyldig_bh_iff hi).1 hg).aapen] at h
  | te o om vs g => exact ((gyldig_te_iff hi).1 hg).aapen.resolve_left (by simp [h])

/-- **En endringsordre, et trekk av påberopelsen og et godtatt avslag stenger saken.** Ingen hendelse etterpå endrer utfallet, fristen eller om saken er avsluttet. Saken tar bare imot
dokumenter og rettinger av datoer (OV-U150 punkt 7). -/
theorem stengt_sak_er_uendret (s : Sak) (x : Hendelse) (h : erStengt fasit s.kjerne = true) (hb : s.kjerne.begynt = true) :
    (∀ sl, (steg fasit s x).kjerne.utfall fasit sl = s.kjerne.utfall fasit sl) ∧ (steg fasit s x).kjerne.ordre = s.kjerne.ordre ∧
    (steg fasit s x).kjerne.forhold.avklart fasit = s.kjerne.forhold.avklart fasit ∧
    avsluttet fasit (steg fasit s x).kjerne = avsluttet fasit s.kjerne := by
  cases x with
  | dokument d => exact ⟨fun _ => rfl, rfl, rfl, rfl⟩
  | ordre o =>
    have : steg fasit s (.ordre o) = s := by
      rw [steg_ordre]
      simp only [erStengt, Bool.or_eq_true, Bool.and_eq_true] at h
      rcases h with h | h <;> simp [ordrenKanGis, h.1, h.2]
    rw [this]; exact ⟨fun _ => rfl, rfl, rfl, rfl⟩
  | brev b =>
    rw [steg_brev]; split
    case isFalse => exact ⟨fun _ => rfl, rfl, rfl, rfl⟩
    case isTrue hg =>
    have hr := stengt_tar_bare_datoer s.kjerne b h hg
    cases hi : b.innhold with
    | bh t om vs g => simp [hi, Brev.retterBareDatoer] at hr
    | te o om vs g =>
      simp only [Brev.retterBareDatoer, hi, Bool.and_eq_true, Option.isNone_iff_eq_none] at hr
      obtain ⟨⟨⟨⟨⟨h1, h2⟩, -⟩, -⟩, -⟩, ho⟩ := hr
      have hom : ∀ sl, om.hent sl = none := by intro sl; cases sl <;> assumption
      have hn : nyttOmForholdet o = false := by
        cases o with
        | none => rfl
        | some a => cases a <;> simp at ho <;> rfl
      have hf := forholdet_uendret s.kjerne.forhold o hn
      show (∀ sl, (virkning fasit s.kjerne b).utfall fasit sl = _) ∧ (virkning fasit s.kjerne b).ordre = _ ∧ _ ∧
        avsluttet fasit (virkning fasit s.kjerne b) = _
      refine ⟨fun sl => (H10_forholdet s.kjerne b sl o om vs g hi hn (hom sl)).1, by simp [virkning, hi], by simpa [virkning, hi] using hf.1, ?_⟩
      have ha : (virkning fasit s.kjerne b).forhold.aapent fasit = s.kjerne.forhold.aapent fasit := by simpa [virkning, hi] using hf.2.2.2
      have hb' : (virkning fasit s.kjerne b).begynt = true := by simp [virkning, hi]
      simp only [avsluttet, ha, hb, hb']

/-- En sak som er begynt, er det etter enhver hendelse. -/
theorem er_begynt (s : Sak) (x : Hendelse) (hb : s.kjerne.begynt = true) : (steg fasit s x).kjerne.begynt = true := by
  cases x with
  | dokument d => exact hb
  | ordre o => rw [steg_ordre]; split <;> exact hb
  | brev b =>
    rw [steg_brev]; split
    · show (virkning fasit s.kjerne b).begynt = true
      cases hi : b.innhold <;> simp [virkning, hi, hb]
    · exact hb

/-- **En stengt sak er endelig:** Uansett hva som skjer etterpå, er den stengt, og utfallet for kravene er det samme. Et trukket krav kommer derfor aldri
tilbake i saken. -/
theorem stengt_er_endelig (h : List Hendelse) (s : Sak) (hs : erStengt fasit s.kjerne = true) (hb : s.kjerne.begynt = true) :
    erStengt fasit (kjoerFra fasit s h).kjerne = true ∧ ∀ sl, (kjoerFra fasit s h).kjerne.utfall fasit sl = s.kjerne.utfall fasit sl := by
  have := alltid_etter (P := fun x => (x.kjerne.begynt = true ∧ erStengt fasit x.kjerne = true) ∧
    ∀ sl, x.kjerne.utfall fasit sl = s.kjerne.utfall fasit sl) ?_ h s ⟨⟨hb, hs⟩, fun _ => rfl⟩
  · exact ⟨this.1.2, this.2⟩
  · rintro x y ⟨⟨h1, h2⟩, h3⟩
    obtain ⟨hu, ho, -, ha⟩ := stengt_sak_er_uendret x y h2 h1
    exact ⟨⟨er_begynt x y h1, by simpa only [erStengt, ho, ha] using h2⟩, fun sl => (hu sl).trans (h3 sl)⟩

/-- Uten en endringsordre er fristen uendret, uansett hva det er sammenfall om (L11). Følger av definisjonen. -/
theorem bare_ordren_endrer_fristen (K : Kjerne) (h : K.ordre = none) : fristen fasit K = [] := by simp [fristen, h, fasit]

/-- Et krav står bare når forholdet står. Er saken avsluttet, står det derfor ingen krav. -/
theorem krav_forutsetter_forholdet (h : List Hendelse) (s : Slag) :
    (kjoer fasit h ar).kjerne.forhold.staar = false → ((kjoer fasit h ar).kjerne.spor.hent s).krav = none := by
  refine alltid_etter (P := fun x => x.kjerne.forhold.staar = false → (x.kjerne.spor.hent s).krav = none) ?_ h (nySak ar)
    (by cases s <;> simp [Begge.hent, nySak])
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
          simp [Kjerne.etterForholdet, fasit, hf] at this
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
    ((f.etterBh (some t)).etterTe (some (.paaberoper p))).avklart fasit = false := by
  simp [Forhold.etterBh, Forhold.etterTe, Forhold.avklart, fasit, ht]

/-- BH kan svare bare på et varsel når ingen påberopelse og intet krav som står, bygger på det (S47 B), og de har eller har hatt en
innsigelse mot det, eller det er etter 34.3.3 (P16). Følger av definisjonen. -/
theorem svar_bare_paa_varselet (K : Kjerne) (b : Brev) (t om vs g) (v : Varsel) (i : Bool) (h : b.innhold = .bh t om vs g)
    (hv : (v, i) ∈ vs) (hg : gyldig fasit K b = true) :
    byggerPaa K v = false ∧ (i = true ∨ v ∈ K.innsagt ∨ v.punkt = .p34_3_3) := by
  have := List.all_eq_true.1 ((gyldig_bh_iff h).1 hg).varslene _ hv
  simp only [varseletKanBesvares, fasit, Bool.not_true, Bool.false_or, Bool.true_and, Bool.and_eq_true, Bool.or_eq_true, decide_eq_true_eq,
    Bool.not_eq_true'] at this
  exact ⟨this.1.1.2, by simpa [or_assoc] using this.2⟩

/-- Påberopelsen kan trekkes så lenge saken ikke er stengt, også når BH har godkjent forholdet (svar 49 B), og når TE har godtatt innsigelsen
etter 32.2 i en sak som fortsatt er åpen. -/
theorem paaberopelsen_kan_trekkes (K : Kjerne) (nr : Nat) (d : Dato) (ho : erStengt fasit K = false) (hb : K.begynt = true)
    (hf : K.forhold.paaberopt.isSome = true) : gyldig fasit K ⟨nr, d, .te (some .trekker) ⟨none, none⟩ [] [], {}⟩ = true := by
  refine (gyldig_te_iff rfl).2 ⟨.inl ho, .inl hb, by simp [forholdetKanSendes, hf], fun s => by cases s <;> rfl, rfl, by simp, ?_, rfl, rfl⟩
  simp [datoeneKanStemme, Forhold.etterTe, Brev.steder, Innhold.varsler, OmForholdet.varsler, Begge.hent, byggerEtter, ulike]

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

/-- En ny versjon av påberopelsen har den samme datoen (P17, MM-U59 punkt 10). -/
theorem datoen_endres_ikke (K : Kjerne) (p q : Paaberopelse) (h : forholdetKanSendes fasit K (.paaberoper p) = true)
    (hq : K.forhold.paaberopt = some q) : p.dato = q.dato := by
  simp only [forholdetKanSendes, Bool.and_eq_true] at h
  have := h.2
  simp only [fasit, hq, Bool.not_true, Bool.false_or, Option.all_some, decide_eq_true_eq] at this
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
    (hp : p.oppgjoer.erSum = false) (T : List Innsigelse) (hn : (t.naar T).erSum = true) : (t.naar T).samlet = .sum 0 := by
  simp only [leddetKanSendes, Bool.and_eq_true] at h
  have := alle_naar _ T t (by simpa [fasit, hp] using h.1.1.2)
  simpa [hn] using this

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
    l.svar.alle (fun | .form f | .begrenset f _ => decide (p.oppgjoer ≠ .form f) | .sum _ | .deler _ | .ikkeSagt => true) = true := by
  simp only [Ledd.kanSendes, hb, Bool.and_eq_true, Bool.not_true, Bool.false_or, decide_eq_true_eq] at h
  exact ⟨h.1.2.1.1, h.1.2.1.2, by simpa [fasit, Ledd.godtarFormen] using h.1.2.2⟩

/-- **Et brev som korrigerer dagen pålegget ble mottatt, endrer ikke utfallet,** for det sier ikke noe annet (MM-U59 punkt 10). -/
theorem korrigeringen_endrer_ikke (K : Kjerne) (b : Brev) (d om vs g) (h : b.innhold = .te (some (.korrigererDatoen d)) om vs g)
    (hg : gyldig fasit K b = true) (s : Slag) :
    om = ⟨none, none⟩ ∧ vs = [] ∧ g = [] ∧ b.om.datoer = [] ∧ (virkning fasit K b).utfall fasit s = K.utfall fasit s := by
  have h1 := ((gyldig_te_iff h).1 hg).korrigeringen
  obtain ⟨v, f⟩ := om
  simp only [Brev.korrigererForSeg, Brev.retterBareDatoer, h, Bool.and_eq_true, Option.isNone_iff_eq_none, List.isEmpty_iff] at h1
  obtain ⟨⟨⟨⟨⟨⟨rfl, rfl⟩, rfl⟩, rfl⟩, -⟩, -⟩, hd⟩ := h1
  refine ⟨rfl, rfl, rfl, hd, ?_⟩
  cases s <;> simp [Kjerne.utfall, Kjerne.avklart, virkning, h, sporEtterForholdet, fallerBort, Spor.etterTe, Begge.lag, Begge.hent, Forhold.avklart,
    Forhold.etterTe]

/-- **Merknaden etter 34.4 endrer ikke om det er sammenfall,** eller hva det er sammenfall om (P12 og T8). -/
theorem merknaden_hindrer_ikke (k : Krav) (sv : Svar) (g hg : Bool) (f : Ledd → Option (List Varsel)) :
    (⟨some k, some (sv.map fun l => { l with merknad := f l }), g, hg⟩ : Spor).sammenfall fasit = (⟨some k, some sv, g, hg⟩ : Spor).sammenfall fasit := by
  have : lestSvar (sv.map fun l => { l with merknad := f l }) = lestSvar sv := by simp [lestSvar, Ledd.lest, List.map_map, Function.comp_def]
  simp only [sammenfall_lest, Spor.lest, Option.map_some', this]

/-- Fører innsigelsen etter 34.1.3 eller 34.3.3 fram, er svaret oppgjørsformen begrenset, når BH ellers godkjenner den. Følger av
definisjonen. -/
theorem innsigelsen_begrenser (p : Kravpost) (i a nei) (q : Punkt) (h : tallKanStemme fasit p i a nei = true)
    (hq : q = .p34_1_3 ∨ q = .p34_3_3) (hi : i.er q = true) (hn : nei.foerst.erSum = false) : a = (nei.foerst.somBegrenses p).begrens q := by
  simp only [tallKanStemme, Bool.and_eq_true] at h
  have := h.1.1.2
  simp only [fasit, Bool.not_true, Bool.false_or, List.all_eq_true] at this
  have := this q (by rcases hq with rfl | rfl <;> simp)
  simpa [hi, hn] using this

/-- **BH kan avslå at enhetsprisene justeres, og samtidig gjøre innsigelsen etter 34.3.3** (72 B). Det gjelder hver kravpost med justerte enhetspriser, uansett
hva som er sagt før. Brevet sier at de avslår, og at prisene ellers bare justeres slik de måtte forstå. Det sier ikke hva som gjelder når ingen av dem fører fram. -/
theorem avslag_og_innsigelse_etter_34_3_3 (K : Kjerne) (p : Kravpost) (hp : p.oppgjoer = .form .justerteEnhetspriser) :
    Ledd.kanSendes fasit K .vederlag p (.hvis .ingenJustering (.sum 0) (.hvis (.forSent .p34_3_3) (.begrenset .justerteEnhetspriser [.p34_3_3])
      (.alltid .ikkeSagt))) = true := by
  simp [Ledd.kanSendes, Ledd.hvis, leddetKanSendes, Tilfeller.innsigelser, Tilfeller.hver, Tilfeller.alle, Tilfeller.ellers, Tilfeller.foerst, Tilfeller.spurtOm,
    kanGjoeres, innsigelsenPasser, tallKanStemme, hp, ikkeMer, Oppgjoer.erSum, Oppgjoer.tall, Innsigelse.tap, Innsigelse.er, Innsigelse.plass, delerStaar, delerKanStemme,
    fordelingenSies, Oppgjoer.erBegrenset, Oppgjoer.begrens, Oppgjoer.somBegrenses, Oppgjoer.samlet, begrenserJusteringen, usagtStemmer, Tilfeller.begrenses, fasit]

/-- **Avslår BH justeringen, sier svaret ikke hva som gjelder ellers, og alt annet i svaret er sagt** (VS-U158). Avslaget er 0, og det er det TE godtar når det
står først. -/
theorem resten_er_usagt (K : Kjerne) (s : Slag) (p : Kravpost) (l : Ledd) (h : Ledd.kanSendes fasit K s p l = true) :
    (l.svar.ellers = .ikkeSagt ↔ .ingenJustering ∈ l.svar.innsigelser) ∧ l.svar.foerst ≠ .ikkeSagt := by
  simp only [Ledd.kanSendes, usagtStemmer, Bool.and_eq_true, fasit, Bool.not_true, Bool.false_or, decide_eq_true_eq] at h
  obtain ⟨⟨h1, h2⟩, -⟩ := h.1.1.2.2
  refine ⟨h2, ?_⟩
  cases ht : l.svar with
  | alltid a =>
    rw [ht] at h2
    simpa [Tilfeller.ellers, Tilfeller.innsigelser, Tilfeller.foerst] using h2
  | hvis i a nei =>
    rw [ht] at h1
    simp only [Tilfeller.hver, Bool.and_eq_true, decide_eq_true_eq] at h1
    simpa [Tilfeller.foerst] using h1.1

end HeleBrev
