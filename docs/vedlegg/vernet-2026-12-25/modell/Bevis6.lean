import Bevis5

/-! # 81 A: ingen valg BH gjør i svaret, fjerner muligheten til å gjøre en innsigelse

Hver setning sier det samme om én innsigelse: Kan svaret sendes, kan det også sendes med innsigelsen, og de andre valgene er de samme. Skriver BH et tall eller et svar mer, står det i funksjonen som legger
innsigelsen til. -/

namespace HeleBrev

variable (ar : Arv)

/-- Svaret der `f` er brukt på hver kravpost. -/
def Utfylling.endre (u : Utfylling) (k : Krav) (f : Kravpost → Utfylt → Utfylt) : Utfylling := { u with poster := List.zipWith f k u.poster }

theorem alleLedd_endre (g g' : Kravpost → Utfylt → Bool) (f : Kravpost → Utfylt → Utfylt) : ∀ (k : Krav) (l : List Utfylt), (∀ p ∈ k, ∀ x, g p x = true → g' p (f p x) = true) →
    alleLedd g k l = true → alleLedd g' k (List.zipWith f k l) = true
  | [], [], _, _ => rfl
  | p :: k, x :: l, h, hl => by
    simp only [alleLedd, Bool.and_eq_true, List.zipWith_cons_cons] at hl ⊢
    exact ⟨h p (List.mem_cons_self _ _) x hl.1, alleLedd_endre g g' f k l (fun q hq => h q (List.mem_cons_of_mem _ hq)) hl.2⟩
  | [], _ :: _, _, hl => by simp [alleLedd] at hl
  | _ :: _, [], _, hl => by simp [alleLedd] at hl

theorem noen_endre (g : Kravpost → Utfylt → Bool) (e : Utfylt → Bool) (f : Kravpost → Utfylt → Utfylt) (h : ∀ p x, e x = true → e (f p x) = true) : ∀ (k : Krav) (l : List Utfylt),
    alleLedd g k l = true → l.any e = true → (List.zipWith f k l).any e = true
  | [], [], _, hl => hl
  | p :: k, x :: l, ha, hl => by
    simp only [alleLedd, Bool.and_eq_true, List.zipWith_cons_cons, List.any_cons, Bool.or_eq_true] at ha hl ⊢
    exact hl.imp (h p x) (noen_endre g e f h k l ha.2)
  | [], _ :: _, ha, _ => by simp [alleLedd] at ha
  | _ :: _, [], ha, _ => by simp [alleLedd] at ha

/-- Hva som skal til for at BH kan sende svaret. -/
structure SvarGyldig (K : Kjerne) (s : Slag) (u : Utfylling) (k : Krav) : Prop where
  postene : alleLedd (Utfylt.kanSendes fasit s u) k u.poster = true
  varselet : (!u.forSent || decide (s = .frist) || !K.forhold.erEndring) = true
  svaret : (u.svaretForSent.isEmpty || (decide (s = .frist) && ulike id u.svaretForSent && u.svaretForSent.all K.harSpurt)) = true
  hindret : (!u.ikkeHindret || decide (s = .frist)) = true
  gjelderNoe : (!u.forSent || u.poster.any fun x => decide (x.forSent ≠ .gjelderIkke)) = true
  svaretGjelderNoe : (u.svaretForSent.isEmpty || u.poster.any fun x => decide (x.svaretForSent ≠ .gjelderIkke)) = true

theorem svar_gyldig_iff {K : Kjerne} {s : Slag} {u : Utfylling} {k : Krav} (hk : (K.spor.hent s).krav = some k) : svaretKanSendes fasit K s u = true ↔ SvarGyldig K s u k := by
  have e : svaretKanSendes fasit K s u = (alleLedd (Utfylt.kanSendes fasit s u) k u.poster && (!u.forSent || decide (s = .frist) || !K.forhold.erEndring) &&
      (u.svaretForSent.isEmpty || (decide (s = .frist) && ulike id u.svaretForSent && u.svaretForSent.all K.harSpurt)) && (!u.ikkeHindret || decide (s = .frist)) &&
      ((!u.forSent || u.poster.any fun x => decide (x.forSent ≠ .gjelderIkke)) && (u.svaretForSent.isEmpty || u.poster.any fun x => decide (x.svaretForSent ≠ .gjelderIkke)))) := by
    simp only [svaretKanSendes, hk, Option.any_some]; rfl
  rw [e]; simp only [Bool.and_eq_true]
  exact ⟨fun ⟨⟨⟨⟨a, b⟩, c⟩, d⟩, e, f⟩ => ⟨a, b, by simpa only [Bool.and_eq_true] using c, d, e, f⟩, fun h => ⟨⟨⟨⟨h.1, h.2⟩, by simpa only [Bool.and_eq_true] using h.3⟩, h.4⟩, h.5, h.6⟩⟩

/-- Kan hver kravpost sendes etter endringen, kan hele svaret det. -/
theorem endre_kan_sendes {K : Kjerne} {s : Slag} {u : Utfylling} {k : Krav} (hk : (K.spor.hent s).krav = some k) (h : svaretKanSendes fasit K s u = true) (f : Kravpost → Utfylt → Utfylt)
    (hf : ∀ p ∈ k, ∀ x, x.kanSendes fasit s u p = true → (f p x).kanSendes fasit s u p = true) (h1 : ∀ p x, (f p x).forSent = x.forSent ∧ (f p x).svaretForSent = x.svaretForSent) :
    svaretKanSendes fasit K s (u.endre k f) = true := by
  have g := (svar_gyldig_iff hk).1 h
  refine (svar_gyldig_iff hk).2 ⟨alleLedd_endre _ _ f k u.poster hf g.postene, g.varselet, g.svaret, g.hindret, ?_, ?_⟩
  · have := g.gjelderNoe
    simp only [Utfylling.endre, Bool.or_eq_true] at this ⊢
    exact this.imp_right (noen_endre _ _ f (fun p x hx => by rw [(h1 p x).1]; exact hx) k u.poster g.postene)
  · have := g.svaretGjelderNoe
    simp only [Utfylling.endre, Bool.or_eq_true] at this ⊢
    exact this.imp_right (noen_endre _ _ f (fun p x hx => by rw [(h1 p x).2]; exact hx) k u.poster g.postene)

/-! ## Innsigelsene som gjelder hele kravet -/

theorem null_er_ikke_mer (b : Oppgjoer) : ikkeMer (.sum 0) b = true := by simp [ikkeMer, Oppgjoer.tall]
theorem alle_sann {f : Oppgjoer → Bool} (h : ∀ a, f a = true) : ∀ t : Tilfeller Oppgjoer, t.alle f = true
  | .alltid a => h a
  | .hvis _ a nei => by simp [Tilfeller.alle, h a, alle_sann h nei]

theorem uten_innsigelsen {x : Utfylt} {s : Slag} {u : Utfylling} {p : Kravpost} (hu : u.forSent = false) (h : x.kanSendes fasit s u p = true) : x.forSent = .ingenting := by
  simp only [Utfylt.kanSendes, Bool.and_eq_true, hu] at h
  have := h.1.1.1.1.1.2
  cases hx : x.forSent <;> simp [hx, Sagt.stemmer] at this ⊢

theorem uten_svarinnsigelsen {x : Utfylt} {s : Slag} {u : Utfylling} {p : Kravpost} (hu : u.svaretForSent = []) (h : x.kanSendes fasit s u p = true) : x.svaretForSent = .ingenting := by
  simp only [Utfylt.kanSendes, Bool.and_eq_true, hu] at h
  have := h.1.1.1.1.2
  cases hx : x.svaretForSent <;> simp [hx, Sagt.stemmer] at this ⊢

/-- **Innsigelsen etter 33.4 eller 34.1.2 kan alltid legges til,** uten at BH endrer noe annet i svaret. For 34.1.2 er forutsetningen at TE ikke har påberopt en endring (77 D). -/
theorem varselet_kan_alltid_angripes (h : List Hendelse) (s : Slag) (u : Utfylling) (hu : svaretKanSendes fasit (kjoer fasit h ar).kjerne s u = true)
    (hs : s = .frist ∨ (kjoer fasit h ar).kjerne.forhold.erEndring = false) : svaretKanSendes fasit (kjoer fasit h ar).kjerne s { u with forSent := true } = true := by
  cases hf : u.forSent with
  | true => have e : { u with forSent := true } = u := by cases u; simp_all
            rw [e]; exact hu
  | false =>
    obtain ⟨k, hk, -⟩ := svar_gyldig hu
    have g := (svar_gyldig_iff hk).1 hu
    refine (svar_gyldig_iff hk).2 ⟨?_, by rcases hs with h | h <;> simp [h], g.svaret, g.hindret, ?_, g.svaretGjelderNoe⟩
    · have := alleLedd_endre (Utfylt.kanSendes fasit s u) (Utfylt.kanSendes fasit s { u with forSent := true }) (fun _ x => x) k u.poster (fun p _ x hx => ?_) g.postene
      · have e : ∀ (k : Krav) (l : List Utfylt), alleLedd (Utfylt.kanSendes fasit s u) k l = true → List.zipWith (fun _ x => x) k l = l := by
          intro k
          induction k with
          | nil => intro l h; cases l <;> simp_all [alleLedd]
          | cons p k ih => intro l h; cases l with
            | nil => simp [alleLedd] at h
            | cons x l => simp only [alleLedd, Bool.and_eq_true] at h; simp [ih l h.2]
        rwa [e k u.poster g.postene] at this
      · have h0 := uten_innsigelsen hf hx
        have e : x.ledd fasit s p.oppgjoer { u with forSent := true } =
            .hvis (.forSent s.hovedvarselet) (if (x.ledd fasit s p.oppgjoer u).foerst.erSum then .sum 0 else .tapt) (x.ledd fasit s p.oppgjoer u) := by
          simp [Utfylt.ledd, hf, h0, Sagt.foran, fasit]
        have h1 : ∀ b, ikkeMer (if (x.ledd fasit s p.oppgjoer u).foerst.erSum then .sum 0 else .tapt) b = true := by
          intro b; split
          · exact null_er_ikke_mer b
          · rfl
        simp only [Utfylt.kanSendes, Bool.and_eq_true, e, Tilfeller.hver, Tilfeller.alle, h0, Sagt.stemmer, h1, alle_sann h1, Bool.true_and] at hx ⊢
        exact hx
    · obtain ⟨p, k, rfl⟩ := List.exists_cons_of_ne_nil (kravet_er_tall ar h s k hk).1
      have := g.postene
      cases hl : u.poster with
      | nil => simp [hl, alleLedd] at this
      | cons x l =>
        simp only [hl, alleLedd, Bool.and_eq_true] at this
        simp [uten_innsigelsen hf this.1]

/-- Hvilke forespørsler innsigelsen gjelder, avgjør ikke om det BH skriver for kravposten, henger sammen. -/
theorem andre_forespoersler (s : Slag) (p : Kravpost) (x : Utfylt) (u : Utfylling) (fs : List Nat) (h : u.svaretForSent.isEmpty = false) (hf : fs.isEmpty = false) :
    x.kanSendes fasit s { u with svaretForSent := fs } p = x.kanSendes fasit s u p := by
  obtain ⟨a, b, r, t, mk⟩ := x
  simp only [Utfylt.kanSendes, Utfylt.ledd, h, hf, Bool.false_eq_true, if_false]
  generalize hvisJa u.ikkeHindret _ _ _ = q
  cases u.forSent <;> cases a <;> cases b <;> simp [Sagt.foran, fasit, Tilfeller.foerst, Tilfeller.hver, Tilfeller.alle]

/-- Svaret med innsigelsen om at svaret på forespørselen i brev `n` mangler eller kom for sent. Har BH den ikke om en annen forespørsel, skriver de det samme tallet som i det neste leddet. -/
def Utfylling.medSvaretForSent (u : Utfylling) (n : Nat) : Utfylling :=
  if n ∈ u.svaretForSent then u else if u.svaretForSent.isEmpty then
    { u with svaretForSent := [n], poster := u.poster.map fun x => { x with svaretForSent := .godkjenner (if u.ikkeHindret then 0 else (x.resten.tilfeller (.sum 0)).foerst.tall) } }
  else { u with svaretForSent := n :: u.svaretForSent }

/-- **Innsigelsen etter 33.6.2 kan alltid legges til** når BH har bedt om dagene i et brev (71 B). -/
theorem svaret_kan_alltid_angripes (h : List Hendelse) (u : Utfylling) (n : Nat) (hu : svaretKanSendes fasit (kjoer fasit h ar).kjerne .frist u = true) (hn : (kjoer fasit h ar).kjerne.harSpurt n = true) :
    n ∈ (u.medSvaretForSent n).svaretForSent ∧ svaretKanSendes fasit (kjoer fasit h ar).kjerne .frist (u.medSvaretForSent n) = true := by
  unfold Utfylling.medSvaretForSent
  split
  · exact ⟨‹_›, hu⟩
  rename_i hm
  obtain ⟨k, hk, -⟩ := svar_gyldig hu
  have g := (svar_gyldig_iff hk).1 hu
  have zip : ∀ (f : Utfylt → Utfylt) (g : Kravpost → Utfylt → Bool) (k : Krav) (l : List Utfylt), alleLedd g k l = true → List.zipWith (fun _ x => f x) k l = l.map f := by
    intro f g k
    induction k with
    | nil => intro l h; cases l <;> simp_all [alleLedd]
    | cons p k ih => intro l h; cases l with
      | nil => simp [alleLedd] at h
      | cons x l => simp only [alleLedd, Bool.and_eq_true] at h; simp [ih l h.2]
  split
  · rename_i he
    have he : u.svaretForSent = [] := List.isEmpty_iff.1 he
    refine ⟨by simp, (svar_gyldig_iff hk).2 ⟨?_, g.varselet, by simp [ulike, hn], g.hindret, ?_, ?_⟩⟩
    · rw [← zip _ _ k u.poster g.postene]
      refine alleLedd_endre (Utfylt.kanSendes fasit .frist u) _ _ k u.poster (fun p hp x hx => ?_) g.postene
      have hs := fristen_er_dager ar h k hk p hp
      have h0 := uten_svarinnsigelsen he hx
      obtain ⟨nv, o, vs, ss⟩ := p
      obtain ⟨a, b, r, t, mk⟩ := x
      cases o <;> simp only [Oppgjoer.erSum, Bool.false_eq_true] at hs
      simp only at h0
      subst h0
      cases r with
      | beloep b e => simp [Utfylt.kanSendes, Rest.stemmer] at hx
      | form => simp [Utfylt.kanSendes, Rest.stemmer] at hx
      | dager b e =>
        cases hi : u.ikkeHindret <;> cases hf : u.forSent <;> cases a <;> cases b <;>
          simp_all [Utfylt.kanSendes, Rest.stemmer, Utfylt.ledd, hvisJa, Rest.tilfeller, Sagt.foran, Sagt.stemmer, fasit, Tilfeller.foerst, Tilfeller.hver, Tilfeller.alle, ikkeMer, Oppgjoer.erSum, Oppgjoer.tall]
    · have := g.gjelderNoe; simpa [List.any_map, Function.comp_def] using this
    · obtain ⟨p, k, rfl⟩ := List.exists_cons_of_ne_nil (kravet_er_tall ar h .frist k hk).1
      cases hl : u.poster with
      | nil => have := g.postene; simp [hl, alleLedd] at this
      | cons x l => simp
  · rename_i he
    have he : u.svaretForSent.isEmpty = false := by simpa using he
    have g2 := g.svaret
    simp only [he, Bool.false_or, Bool.and_eq_true, decide_true, true_and] at g2
    refine ⟨by simp, (svar_gyldig_iff hk).2 ⟨?_, g.varselet, ?_, g.hindret, g.gjelderNoe, ?_⟩⟩
    · have := alleLedd_endre (Utfylt.kanSendes fasit .frist u) (Utfylt.kanSendes fasit .frist { u with svaretForSent := n :: u.svaretForSent }) (fun _ x => x) k u.poster (fun p _ x hx => ?_) g.postene
      · rwa [zip (fun x => x) _ k u.poster g.postene, List.map_id'] at this
      · rw [andre_forespoersler .frist p x u (n :: u.svaretForSent) he rfl]; exact hx
    · simp only [ulike, List.all_cons, hn, g2.1, g2.2, Bool.and_true, List.isEmpty_cons, Bool.false_or, decide_true, Bool.true_and, List.all_eq_true, decide_eq_true_eq, id]
      exact fun y hy e => hm (e ▸ hy)
    · have := g.svaretGjelderNoe
      simp only [he, Bool.false_or] at this
      rw [Bool.or_eq_true]; exact .inr this

/-! ## Innsigelsene som gjelder én kravpost eller frist -/

/-- Dagene med innsigelsen etter 33.6.1. BH skriver det samme tallet som ellers når de ikke har den fra før. -/
def Utfylt.med33_6_1 (x : Utfylt) : Utfylt := { x with resten := match x.resten with | .dager none e => .dager (some e) e | r => r }
/-- Kravposten med innsigelsen etter 34.1.3 mot varslene. -/
def Utfylt.med34_1_3 (mot : List Varsel) (x : Utfylt) : Utfylt := { x with resten := match x.resten with
  | .beloep b e => .beloep (some (mot, (b.map (·.2)).getD e)) e
  | .form _ m' g h => .form mot m' g h
  | r => r }
/-- Kravposten med innsigelsen etter 34.3.3 mot varslene. Har BH ikke sagt om enhetsprisene justeres hvis de gjelder, sier de her at de ikke justeres. -/
def Utfylt.med34_3_3 (mot : List Varsel) (x : Utfylt) : Utfylt := { x with resten := match x.resten with
  | .form m _ g h => .form m mot g (if (h <|> g).any (· ≠ .regning) then h else some .enhetspriser)
  | r => r }

/-- **Innsigelsen etter 33.6.1 kan alltid legges til.** -/
theorem dagene_kan_alltid_angripes (u : Utfylling) (p : Kravpost) (x : Utfylt) (h : x.kanSendes fasit .frist u p = true) (hs : p.oppgjoer.erSum = true) :
    (∃ b e, x.med33_6_1.resten = .dager (some b) e) ∧ x.med33_6_1.kanSendes fasit .frist u p = true := by
  obtain ⟨a, c, r, t, mk⟩ := x
  obtain ⟨nv, o, vs, ss⟩ := p
  cases o <;> simp only [Oppgjoer.erSum, Bool.false_eq_true] at hs
  cases r with
  | beloep b e => simp [Utfylt.kanSendes, Rest.stemmer] at h
  | form => simp [Utfylt.kanSendes, Rest.stemmer] at h
  | dager b e =>
    refine ⟨by cases b <;> simp [Utfylt.med33_6_1], ?_⟩
    cases b with
    | some b => exact h
    | none =>
      cases hi : u.ikkeHindret <;> cases hf : u.forSent <;> cases he : u.svaretForSent.isEmpty <;> cases a <;> cases c <;>
        simp_all [Utfylt.med33_6_1, Utfylt.kanSendes, Rest.stemmer, Utfylt.ledd, hvisJa, Rest.tilfeller, Sagt.foran, Sagt.stemmer, fasit, Tilfeller.foerst, Tilfeller.hver, Tilfeller.alle, ikkeMer,
          Oppgjoer.erSum, Oppgjoer.erForm, Oppgjoer.tall]

theorem formene_uten_beloep (krevd : Oppgjoer) (m m' : List Varsel) (g h : Option Form) : (formene krevd m m' g h).alle (fun a => !a.erSum) = true := by
  have hf : ∀ (o : Option Form) (a b : Bool), ((formen o).begrens a b).erSum = false := by
    intro o a b; rcases o with _ | f
    · rfl
    · cases a <;> cases b <;> cases f <;> rfl
  have hg : ∀ o : Option Form, (formen o).erSum = false := fun o => by cases o <;> rfl
  unfold formene; simp only
  split
  · rename_i hk
    simp only [Bool.and_eq_true, decide_eq_true_eq] at hk
    have hj : ∀ a b, (Oppgjoer.begrens a b (.form .justerteEnhetspriser)).erSum = false := by intro a b; cases a <;> cases b <;> rfl
    have hs : Oppgjoer.ikkeSagt.erSum = false := rfl
    cases h.isSome <;> cases (!m.isEmpty) <;> cases (!m'.isEmpty) <;> simp [hvisJa, Tilfeller.alle, hf, hk.2.1, hj, hs]
  · cases h.isSome <;> cases (!m.isEmpty) <;> cases (!m'.isEmpty) <;> simp [hvisJa, Tilfeller.alle, hf, hg]

/-- Godkjenner BH en oppgjørsform, avgjør ikke leddene om svaret kan sendes. -/
theorem form_kan_sendes (u : Utfylling) (p : Kravpost) (x : Utfylt) (m m' : List Varsel) (g h : Option Form) (hr : x.resten = .form m m' g h) (hs : u.svaretForSent = []) (hi : u.ikkeHindret = false) :
    x.kanSendes fasit .vederlag u p = (x.resten.stemmer fasit .vederlag p && x.forSent.stemmer u.forSent .formenAvslaatt && x.svaretForSent.stemmer false .formenAvslaatt &&
      (!x.berOmTilbud || (p.oppgjoer.erForm && decide (formen g ≠ p.oppgjoer))) && (x.merknad.isEmpty || (decide (p.oppgjoer = .form .regning) && p.har .p34_4 x.merknad))) := by
  have ha := formene_uten_beloep p.oppgjoer m m' g h
  generalize ht : formene p.oppgjoer m m' g h = t at ha
  have hfoerst : t.foerst.erSum = false := by cases t <;> simp [Tilfeller.alle, Tilfeller.foerst] at ha ⊢ <;> simp [ha]
  have h1 : ∀ (t : Tilfeller Oppgjoer) (b : Oppgjoer), t.alle (fun a => !a.erSum) = true → t.alle (ikkeMer · b) = true := by
    intro t b; induction t with
    | alltid a => simp only [Tilfeller.alle, ikkeMer]; intro h; simp [h]
    | hvis i a nei ih => simp only [Tilfeller.alle, Bool.and_eq_true]; exact fun h => ⟨by simp [ikkeMer, h.1], ih h.2⟩
  have h2 : ∀ (a : Oppgjoer), a.erSum = false → ∀ t : Tilfeller Oppgjoer, t.alle (ikkeMer a) = true := fun a h t => alle_sann (fun b => by simp [ikkeMer, h]) t
  have h3 : ∀ t : Tilfeller Oppgjoer, t.alle (fun a => !a.erSum) = true → t.hver (fun _ a nei => nei.alle (ikkeMer a)) = true := by
    intro t; induction t with
    | alltid a => intro _; rfl
    | hvis i a nei ih => simp only [Tilfeller.alle, Tilfeller.hver, Bool.and_eq_true]; exact fun h => ⟨h2 a (by simpa using h.1) nei, ih h.2⟩
  have e1 : Oppgjoer.formenAvslaatt.erSum = false := rfl
  have e2 : Oppgjoer.tapt.erSum = false := rfl
  have e3 : ∀ n a, (Oppgjoer.staarIgjen n a).erSum = false := fun _ _ => rfl
  have hu : x.svaretForSent.stemmer false t.foerst = x.svaretForSent.stemmer false .formenAvslaatt := by cases x.svaretForSent <;> simp [Sagt.stemmer]
  have hv : x.forSent.stemmer u.forSent t.foerst = x.forSent.stemmer u.forSent .formenAvslaatt := by cases x.forSent <;> simp [Sagt.stemmer, hfoerst, e1]
  simp only [Utfylt.kanSendes, Utfylt.ledd, hs, hi, hr, Rest.tilfeller, ht, List.isEmpty_nil, Bool.not_true, hvisJa, Bool.false_eq_true, if_false, if_true, hu, hv, Rest.avslaarFormen]
  have h4 : x.forSent.stemmer u.forSent .formenAvslaatt = true → ((if u.forSent then x.forSent.foran fasit (.forSent Slag.vederlag.hovedvarselet) t else t).alle fun a => !a.erSum) = true := by
    intro hw
    split
    · rename_i hf
      cases hx : x.forSent <;> simp [hx, hf, Sagt.stemmer, e1] at hw <;> simp [Sagt.foran, fasit, Tilfeller.alle, hfoerst, ha, e2, e3]
    · exact ha
  cases hw : x.forSent.stemmer u.forSent .formenAvslaatt with
  | false => simp
  | true =>
    have a1 := h1 _ p.oppgjoer (h4 hw)
    have a2 := h3 _ (h4 hw)
    have a3 : fasit.tilbudUtenGodtakelse = true := rfl
    simp [a1, a2, a3]

/-- **Innsigelsen etter 34.1.3 kan alltid legges til** for en kravpost TE har krevd særskilt. `mot` er varsler kravposten viser til. -/
theorem saerskilt_varsel_kan_alltid_angripes (u : Utfylling) (p : Kravpost) (x : Utfylt) (mot : List Varsel) (h : x.kanSendes fasit .vederlag u p = true) (hs : u.svaretForSent = []) (hi : u.ikkeHindret = false)
    (hp : p.saerskilt = true) (hm : mot ≠ []) (hv : p.har .p34_1_3 mot = true) : (x.med34_1_3 mot).kanSendes fasit .vederlag u p = true := by
  cases hr : x.resten with
  | dager b e => simp [Utfylt.kanSendes, hr, Rest.stemmer] at h
  | form m m' g i =>
    rw [form_kan_sendes u p x m m' g i hr hs hi] at h
    rw [form_kan_sendes u p _ mot m' g i (by simp [Utfylt.med34_1_3, hr]) hs hi]
    simp only [Utfylt.med34_1_3, hr, Rest.stemmer, Bool.and_eq_true, hv, hp, Bool.or_true] at h ⊢
    simp_all
  | beloep b e =>
    obtain ⟨a, c, r, t, mk⟩ := x
    obtain ⟨nv, o, vs, ss⟩ := p
    simp only at hr hp
    subst hr hp
    cases o <;> try simp [Utfylt.kanSendes, Rest.stemmer, Oppgjoer.erSum] at h
    rcases b with _ | ⟨m0, b⟩ <;> cases hf : u.forSent <;> cases a <;>
      simp_all [Utfylt.med34_1_3, Utfylt.kanSendes, Rest.stemmer, Utfylt.ledd, hvisJa, Rest.tilfeller, Sagt.foran, Sagt.stemmer, fasit, Tilfeller.foerst, Tilfeller.hver, Tilfeller.alle, ikkeMer,
        Oppgjoer.erSum, Oppgjoer.erForm, Oppgjoer.tall]

/-- **Innsigelsen etter 34.3.3 kan alltid legges til** for en kravpost der TE krever justerte enhetspriser, også når BH ber om tilbud eller mener at en annen oppgjørsform gjelder. -/
theorem justeringsvarselet_kan_alltid_angripes (u : Utfylling) (p : Kravpost) (x : Utfylt) (mot : List Varsel) (h : x.kanSendes fasit .vederlag u p = true) (hs : u.svaretForSent = []) (hi : u.ikkeHindret = false)
    (hp : p.oppgjoer = .form .justerteEnhetspriser) (hv : p.har .p34_3_3 mot = true) : (x.med34_3_3 mot).kanSendes fasit .vederlag u p = true := by
  cases hr : x.resten with
  | dager b e => simp [Utfylt.kanSendes, hr, Rest.stemmer] at h
  | beloep b e => simp [Utfylt.kanSendes, hr, Rest.stemmer, hp, Oppgjoer.erSum] at h
  | form m m' g i =>
    rw [form_kan_sendes u p x m m' g i hr hs hi] at h
    rw [form_kan_sendes u p _ m mot g (if (i <|> g).any (· ≠ .regning) then i else some .enhetspriser) (by simp only [Utfylt.med34_3_3, hr]) hs hi]
    simp only [Utfylt.med34_3_3, hr, Rest.stemmer, Bool.and_eq_true, hv, hp] at h ⊢
    rcases g with _ | (_ | _ | _) <;> rcases i with _ | (_ | _ | _) <;> simp_all [fasit, Oppgjoer.erForm, formen]

/-- **Merknaden om at varselet etter 34.4 kom for sent, kan alltid legges til** for en kravpost der TE krever regningsarbeid. -/
theorem merknaden_kan_alltid_legges_til (u : Utfylling) (p : Kravpost) (x : Utfylt) (mot : List Varsel) (h : x.kanSendes fasit .vederlag u p = true) (hp : p.oppgjoer = .form .regning)
    (hv : p.har .p34_4 mot = true) : ({ x with merknad := mot } : Utfylt).kanSendes fasit .vederlag u p = true := by
  simp only [Utfylt.kanSendes, Bool.and_eq_true] at h ⊢
  exact ⟨h.1, by simp [hp, hv]⟩

/-- Endringen `g` av det BH skriver for kravposten eller fristen med navnet `n`. -/
def iPosten (n : Navn) (g : Utfylt → Utfylt) (p : Kravpost) (x : Utfylt) : Utfylt := if p.navn = n then g x else x

/-- **Hele svaret kan sendes når innsigelsen er lagt til for én kravpost eller frist.** Resten av svaret er det samme. -/
theorem innsigelsen_i_svaret {K : Kjerne} {s : Slag} {u : Utfylling} {k : Krav} (hk : (K.spor.hent s).krav = some k) (h : svaretKanSendes fasit K s u = true) (n : Navn) (g : Utfylt → Utfylt)
    (hg : ∀ p ∈ k, p.navn = n → ∀ x, x.kanSendes fasit s u p = true → (g x).kanSendes fasit s u p = true) (h1 : ∀ x, (g x).forSent = x.forSent ∧ (g x).svaretForSent = x.svaretForSent) :
    svaretKanSendes fasit K s (u.endre k (iPosten n g)) = true := by
  refine endre_kan_sendes hk h _ (fun p hp x hx => ?_) (fun p x => ?_) <;> unfold iPosten <;> split
  · exact hg p hp ‹_› x hx
  · exact hx
  · exact h1 x
  · exact ⟨rfl, rfl⟩

/-- De fire innsigelsene over, i hele svaret, etter hvert forløp. -/
theorem egne_innsigelser_kan_alltid_legges_til (h : List Hendelse) (s : Slag) (u : Utfylling) (k : Krav) (n : Navn) (mot : List Varsel) (hu : svaretKanSendes fasit (kjoer fasit h ar).kjerne s u = true)
    (hk : ((kjoer fasit h ar).kjerne.spor.hent s).krav = some k) :
    let kan := fun g => svaretKanSendes fasit (kjoer fasit h ar).kjerne s (u.endre k (iPosten n g)) = true
    (s = .frist → kan Utfylt.med33_6_1) ∧
    (s = .vederlag → mot ≠ [] → (∀ p ∈ k, p.navn = n → p.saerskilt = true ∧ p.har .p34_1_3 mot = true) → kan (Utfylt.med34_1_3 mot)) ∧
    (s = .vederlag → (∀ p ∈ k, p.navn = n → p.oppgjoer = .form .justerteEnhetspriser ∧ p.har .p34_3_3 mot = true) → kan (Utfylt.med34_3_3 mot)) ∧
    (s = .vederlag → (∀ p ∈ k, p.navn = n → p.oppgjoer = .form .regning ∧ p.har .p34_4 mot = true) → kan fun x => { x with merknad := mot }) := by
  have g := (svar_gyldig_iff hk).1 hu
  have hv : s = .vederlag → u.svaretForSent = [] ∧ u.ikkeHindret = false := by
    rintro rfl
    exact ⟨by simpa using g.svaret, by simpa using g.hindret⟩
  refine ⟨?_, ?_, ?_, ?_⟩
  · rintro rfl
    exact innsigelsen_i_svaret hk hu n _ (fun p hp _ x hx => (dagene_kan_alltid_angripes u p x hx (fristen_er_dager ar h k hk p hp)).2) fun x => ⟨rfl, rfl⟩
  · rintro rfl hm hp
    exact innsigelsen_i_svaret hk hu n _ (fun p hq e x hx => saerskilt_varsel_kan_alltid_angripes u p x mot hx (hv rfl).1 (hv rfl).2 (hp p hq e).1 hm (hp p hq e).2) fun x => ⟨rfl, rfl⟩
  · rintro rfl hp
    exact innsigelsen_i_svaret hk hu n _ (fun p hq e x hx => justeringsvarselet_kan_alltid_angripes u p x mot hx (hv rfl).1 (hv rfl).2 (hp p hq e).1 (hp p hq e).2) fun x => ⟨rfl, rfl⟩
  · rintro rfl hp
    exact innsigelsen_i_svaret hk hu n _ (fun p hq e x hx => merknaden_kan_alltid_legges_til u p x mot hx (hp p hq e).1 (hp p hq e).2) fun x => ⟨rfl, rfl⟩

/-! ## Innsigelsen etter 32.2 -/

/-- Svaret på forholdet med innsigelsen etter 32.2. -/
def medInnsigelsen : Tilfeller Standpunkt → Tilfeller Standpunkt
  | .alltid a => .hvis (.forSent .p32_2) .avslaatt (.alltid a)
  | t => t

/-- **Innsigelsen etter 32.2 kan legges til** når TE har påberopt en endring, og BH ikke frafaller pålegget. -/
theorem varselet_etter_32_2_kan_angripes (K : Kjerne) (t : Tilfeller Standpunkt) (h : svaretOmForholdetKanSendes fasit K t = true) (he : K.forhold.erEndring = true) (hf : t ≠ .alltid .frafalt) :
    (medInnsigelsen t).ellers = t.ellers ∧ (medInnsigelsen t).innsigelser = [.forSent .p32_2] ∧ svaretOmForholdetKanSendes fasit K (medInnsigelsen t) = true := by
  cases hp : K.forhold.paaberopt with
  | none => simp [svaretOmForholdetKanSendes, hp] at h
  | some p =>
    have he : p.grunn.erEndring = true := by simpa [Forhold.erEndring, hp] using he
    simp only [svaretOmForholdetKanSendes, hp, Option.any_some] at h ⊢
    cases t with
    | alltid a => cases a <;> simp [medInnsigelsen, Tilfeller.ellers, Tilfeller.foerst, Tilfeller.innsigelser, he, fasit] at hf ⊢
    | hvis i a nei =>
      refine ⟨rfl, ?_, h⟩
      split at h <;> simp_all [medInnsigelsen, Tilfeller.innsigelser]

/-- **Unntaket er frafallet:** BH kan ikke frafalle pålegget og ha innsigelsen etter 32.2 i det samme svaret (GR-U41 punkt 2). -/
theorem frafallet_utelukker_innsigelsen (K : Kjerne) (i : Innsigelse) (a : Standpunkt) : svaretOmForholdetKanSendes fasit K (.hvis i a (.alltid .frafalt)) = false := by
  cases hp : K.forhold.paaberopt <;> simp [svaretOmForholdetKanSendes, hp, Tilfeller.foerst, Tilfeller.ellers]

end HeleBrev
