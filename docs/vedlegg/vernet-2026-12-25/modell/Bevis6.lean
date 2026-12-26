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
  svaret : (u.svaretForSent.isEmpty || (decide (s = .frist) && ulike id u.svaretForSent && u.svaretForSent.all K.kanViseTil)) = true
  hindret : (!u.ikkeHindret || decide (s = .frist)) = true
  gjelderNoe : (!u.forSent || u.poster.any fun x => decide (x.forSent ≠ .gjelderIkke)) = true
  svaretGjelderNoe : (u.svaretForSent.isEmpty || u.poster.any fun x => decide (x.svaretForSent ≠ .gjelderIkke)) = true

theorem svar_gyldig_iff {K : Kjerne} {s : Slag} {u : Utfylling} {k : Krav} (hk : (K.spor.hent s).krav = some k) : svaretKanSendes fasit K s u = true ↔ SvarGyldig K s u k := by
  have hE : ∀ b : Bool, (b || fasit.innsigelsenKanAlltidGjoeres) = true := fun b => by simp [fasit]
  have e : svaretKanSendes fasit K s u = (alleLedd (Utfylt.kanSendes fasit s u) k u.poster && true &&
      (u.svaretForSent.isEmpty || (decide (s = .frist) && ulike id u.svaretForSent && u.svaretForSent.all K.kanViseTil)) && (!u.ikkeHindret || decide (s = .frist)) &&
      ((!u.forSent || u.poster.any fun x => decide (x.forSent ≠ .gjelderIkke)) && (u.svaretForSent.isEmpty || u.poster.any fun x => decide (x.svaretForSent ≠ .gjelderIkke)))) := by
    simp only [svaretKanSendes, hk, Option.any_some, hE]; rfl
  rw [e]; simp only [Bool.and_eq_true]
  exact ⟨fun ⟨⟨⟨⟨a, _⟩, c⟩, d⟩, e, f⟩ => ⟨a, by simpa only [Bool.and_eq_true] using c, d, e, f⟩, fun h => ⟨⟨⟨⟨h.1, trivial⟩, by simpa only [Bool.and_eq_true] using h.2⟩, h.3⟩, h.4, h.5⟩⟩

/-- Kan hver kravpost sendes etter endringen, kan hele svaret det. -/
theorem endre_kan_sendes {K : Kjerne} {s : Slag} {u : Utfylling} {k : Krav} (hk : (K.spor.hent s).krav = some k) (h : svaretKanSendes fasit K s u = true) (f : Kravpost → Utfylt → Utfylt)
    (hf : ∀ p ∈ k, ∀ x, x.kanSendes fasit s u p = true → (f p x).kanSendes fasit s u p = true) (h1 : ∀ p x, (f p x).forSent = x.forSent ∧ (f p x).svaretForSent = x.svaretForSent) :
    svaretKanSendes fasit K s (u.endre k f) = true := by
  have g := (svar_gyldig_iff hk).1 h
  refine (svar_gyldig_iff hk).2 ⟨alleLedd_endre _ _ f k u.poster hf g.postene, g.svaret, g.hindret, ?_, ?_⟩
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

/-- **Innsigelsen etter 33.4 eller 34.1.2 kan alltid legges til,** uten at BH endrer noe annet i svaret. Det gjelder også innsigelsen etter 34.1.2 når TE påberoper en endring (83 A). -/
theorem varselet_kan_alltid_angripes (h : List Hendelse) (s : Slag) (u : Utfylling) (hu : svaretKanSendes fasit (kjoer fasit h ar).kjerne s u = true) :
    svaretKanSendes fasit (kjoer fasit h ar).kjerne s { u with forSent := true } = true := by
  cases hf : u.forSent with
  | true => have e : { u with forSent := true } = u := by cases u; simp_all
            rw [e]; exact hu
  | false =>
    obtain ⟨k, hk, -⟩ := svar_gyldig hu
    have g := (svar_gyldig_iff hk).1 hu
    refine (svar_gyldig_iff hk).2 ⟨?_, g.svaret, g.hindret, ?_, g.svaretGjelderNoe⟩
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
theorem andre_forespoersler (s : Slag) (p : Kravpost) (x : Utfylt) (u : Utfylling) (fs : List Sted) (h : u.svaretForSent.isEmpty = false) (hf : fs.isEmpty = false) :
    x.kanSendes fasit s { u with svaretForSent := fs } p = x.kanSendes fasit s u p := by
  obtain ⟨a, b, r, t, mk⟩ := x
  simp only [Utfylt.kanSendes, Utfylt.ledd, h, hf, Bool.false_eq_true, if_false]
  generalize hvisJa u.ikkeHindret _ _ _ = q
  cases u.forSent <;> cases a <;> cases b <;> simp [Sagt.foran, fasit, Tilfeller.foerst, Tilfeller.hver, Tilfeller.alle]

/-- Svaret med innsigelsen om at svaret på forespørselen i `n` mangler eller kom for sent. Har BH den ikke om en annen forespørsel, skriver de det samme tallet som i det neste leddet. -/
def Utfylling.medSvaretForSent (u : Utfylling) (n : Sted) : Utfylling :=
  if n ∈ u.svaretForSent then u else if u.svaretForSent.isEmpty then
    { u with svaretForSent := [n], poster := u.poster.map fun x => { x with svaretForSent := .godkjenner (if u.ikkeHindret then 0 else (x.resten.tilfeller (.sum 0)).foerst.tall) } }
  else { u with svaretForSent := n :: u.svaretForSent }

/-- **Innsigelsen etter 33.6.2 kan alltid legges til** når BH viser til en forespørsel: et brev de har spurt i, eller et dokument (83 A). -/
theorem svaret_kan_alltid_angripes (h : List Hendelse) (u : Utfylling) (n : Sted) (hu : svaretKanSendes fasit (kjoer fasit h ar).kjerne .frist u = true) (hn : (kjoer fasit h ar).kjerne.kanViseTil n = true) :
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
    refine ⟨by simp, (svar_gyldig_iff hk).2 ⟨?_, by simp [ulike, hn], g.hindret, ?_, ?_⟩⟩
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
    refine ⟨by simp, (svar_gyldig_iff hk).2 ⟨?_, ?_, g.hindret, g.gjelderNoe, ?_⟩⟩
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
/-- Varslene innsigelsen gjaldt fra før, og de nye. -/
def ogMot (foer : Option (List Varsel)) (mot : List Varsel) : List Varsel := (foer.getD []) ++ mot.filter fun v => decide (v ∉ foer.getD [])
/-- Kravposten med innsigelsen etter 34.1.3 mot varslene. Er det ingen, mangler varselet. Har BH den ikke fra før, skriver de det samme tallet som i det neste leddet. -/
def Utfylt.med34_1_3 (mot : List Varsel) (x : Utfylt) : Utfylt := { x with resten := match x.resten with
  | .beloep b c e => .beloep (some (ogMot (b.map (·.1)) mot, (b.map (·.2)).getD ((c.map (·.2)).getD e))) c e
  | .form m m' g h => .form (some (ogMot m mot)) m' g h
  | r => r }
/-- Kravposten med innsigelsen etter 34.3.3. Krever TE justerte enhetspriser, og har BH ikke sagt om prisene justeres hvis de gjelder, sier de her at de ikke justeres. -/
def Utfylt.med34_3_3 (mot : List Varsel) (p : Kravpost) (x : Utfylt) : Utfylt := { x with resten := match x.resten with
  | .beloep b c e => .beloep b (some (ogMot (c.map (·.1)) mot, (c.map (·.2)).getD e)) e
  | .form m m' g h => .form m (some (ogMot m' mot)) g (if p.oppgjoer = .form .justerteEnhetspriser ∧ (h <|> g).any (· ≠ .regning) = false then some .enhetspriser else h)
  | r => r }
def Utfylt.med34_4 (mot : List Varsel) (x : Utfylt) : Utfylt := { x with merknad := some (ogMot x.merknad mot) }

theorem ulike_ogMot (mot : List Varsel) (hm : ulike id mot = true) : ∀ l : List Varsel, ulike id l = true → ulike id (l ++ mot.filter fun v => decide (v ∉ l)) = true := by
  have filt : ∀ (f : Varsel → Bool) (l : List Varsel), ulike id l = true → ulike id (l.filter f) = true := by
    intro f l; induction l with
    | nil => intro h; exact h
    | cons x l ih =>
      simp only [ulike, Bool.and_eq_true, List.all_eq_true]
      intro ⟨h1, h2⟩
      by_cases hf : f x = true
      · rw [List.filter_cons_of_pos hf]
        simp only [ulike, Bool.and_eq_true, List.all_eq_true]
        exact ⟨fun y hy => h1 y (List.mem_filter.1 hy).1, ih h2⟩
      · rw [List.filter_cons_of_neg hf]; exact ih h2
  have app : ∀ (l r : List Varsel), ulike id l = true → ulike id r = true → (∀ v ∈ r, v ∉ l) → ulike id (l ++ r) = true := by
    intro l r; induction l with
    | nil => intro _ h _; exact h
    | cons x l ih =>
      simp only [ulike, Bool.and_eq_true, List.all_eq_true, List.cons_append, List.mem_append, decide_eq_true_eq, id]
      intro ⟨h1, h2⟩ h3 h4
      refine ⟨fun y hy => (List.mem_append.1 hy).elim (h1 y) fun hy e => h4 y hy (e ▸ List.mem_cons_self _ _), ih h2 h3 fun v hv hl => h4 v hv (List.mem_cons_of_mem _ hl)⟩
  intro l hl
  exact app l _ hl (filt _ mot hm) fun v hv => by simpa using (List.mem_filter.1 hv).2

theorem har_ogMot {p : Kravpost} {q : Punkt} {foer : Option (List Varsel)} {mot : List Varsel} (h : foer.all (p.har q) = true) (hm : p.har q mot = true) : p.har q (ogMot foer mot) = true := by
  have h : p.har q (foer.getD []) = true := by cases foer with | none => rfl | some l => exact h
  simp only [Kravpost.har, Bool.and_eq_true, List.all_eq_true] at h hm ⊢
  refine ⟨ulike_ogMot mot hm.1 _ h.1, fun v hv => ?_⟩
  rcases List.mem_append.1 hv with hv | hv
  · exact h.2 v hv
  · exact hm.2 v (List.mem_filter.1 hv).1

theorem mot_ogMot (foer : Option (List Varsel)) (mot : List Varsel) : ∀ v ∈ mot, v ∈ ogMot foer mot := by
  intro v hv
  by_cases h : v ∈ foer.getD []
  · exact List.mem_append.2 (.inl h)
  · exact List.mem_append.2 (.inr (List.mem_filter.2 ⟨hv, by simpa using h⟩))

/-- Hvordan TE har beskrevet kravposten, avgjør ikke om BH kan gjøre innsigelsen (83 A). -/
theorem kan_angripes (p : Kravpost) (q : Punkt) (trengs : Bool) : p.kanAngripes fasit q trengs = p.har q := by
  funext vs; simp [Kravpost.kanAngripes, fasit]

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

theorem formene_uten_beloep (krevd : Oppgjoer) (m m' : Option (List Varsel)) (g h : Option Form) : (formene krevd m m' g h).alle (fun a => !a.erSum) = true := by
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
    cases h.isSome <;> cases m.isSome <;> cases m'.isSome <;> simp [hvisJa, Tilfeller.alle, hf, hk.2.1, hj, hs]
  · cases h.isSome <;> cases m.isSome <;> cases m'.isSome <;> simp [hvisJa, Tilfeller.alle, hf, hg]

/-- Godkjenner BH en oppgjørsform, avgjør ikke leddene om svaret kan sendes. -/
theorem form_kan_sendes (u : Utfylling) (p : Kravpost) (x : Utfylt) (m m' : Option (List Varsel)) (g h : Option Form) (hr : x.resten = .form m m' g h) (hs : u.svaretForSent = []) (hi : u.ikkeHindret = false) :
    x.kanSendes fasit .vederlag u p = (x.resten.stemmer fasit .vederlag p && x.forSent.stemmer u.forSent .formenAvslaatt && x.svaretForSent.stemmer false .formenAvslaatt &&
      (!x.berOmTilbud || (p.oppgjoer.erForm && decide (formen g ≠ p.oppgjoer))) && x.merknad.all fun vs => decide (Slag.vederlag = .vederlag) && p.kanAngripes fasit .p34_4 (decide (p.oppgjoer = .form .regning)) vs) := by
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

/-- **Innsigelsen etter 34.1.3 kan alltid legges til,** også når TE ikke har krevd kravposten særskilt (83 A). `mot` er varsler kravposten viser til, og ingen er at varselet mangler. -/
theorem saerskilt_varsel_kan_alltid_angripes (u : Utfylling) (p : Kravpost) (x : Utfylt) (mot : List Varsel) (h : x.kanSendes fasit .vederlag u p = true) (hs : u.svaretForSent = []) (hi : u.ikkeHindret = false)
    (hv : p.har .p34_1_3 mot = true) : (x.med34_1_3 mot).kanSendes fasit .vederlag u p = true := by
  cases hr : x.resten with
  | dager b e => simp [Utfylt.kanSendes, hr, Rest.stemmer] at h
  | form m m' g i =>
    rw [form_kan_sendes u p x m m' g i hr hs hi] at h
    rw [form_kan_sendes u p _ (some (ogMot m mot)) m' g i (by simp [Utfylt.med34_1_3, hr]) hs hi]
    simp only [Utfylt.med34_1_3, hr, Rest.stemmer, Bool.and_eq_true, kan_angripes, Option.all_some] at h ⊢
    have := har_ogMot h.1.1.1.1.1.1.1.2 hv
    simp_all
  | beloep b c e =>
    have hb : b.all (fun b => p.har .p34_1_3 b.1) = true := by
      simp only [Utfylt.kanSendes, hr, Rest.stemmer, Bool.and_eq_true, kan_angripes] at h; exact h.1.1.1.1.1.1.1.2
    have ho := har_ogMot (foer := b.map (·.1)) (mot := mot) (by cases b <;> simp_all) hv
    generalize hq : ogMot (b.map (·.1)) mot = m at ho
    obtain ⟨a, d, r, t, mk⟩ := x
    obtain ⟨nv, o, vs, ss⟩ := p
    simp only at hr
    subst hr
    cases o <;> try simp [Utfylt.kanSendes, Rest.stemmer, Oppgjoer.erSum] at h
    rcases b with _ | ⟨m0, b⟩ <;> rcases c with _ | ⟨m1, c⟩ <;> cases hf : u.forSent <;> cases a <;>
      simp_all [Utfylt.med34_1_3, Utfylt.kanSendes, Rest.stemmer, Kravpost.kanAngripes, medBeloep, Utfylt.ledd, hvisJa, Rest.tilfeller, Sagt.foran, Sagt.stemmer, fasit, Tilfeller.foerst, Tilfeller.hver, Tilfeller.alle, ikkeMer,
        Oppgjoer.erSum, Oppgjoer.erForm, Oppgjoer.tall]

/-- **Innsigelsen etter 34.3.3 kan alltid legges til,** også når TE ikke krever justerte enhetspriser (83 A), og når BH ber om tilbud eller mener at en annen oppgjørsform gjelder. -/
theorem justeringsvarselet_kan_alltid_angripes (u : Utfylling) (p : Kravpost) (x : Utfylt) (mot : List Varsel) (h : x.kanSendes fasit .vederlag u p = true) (hs : u.svaretForSent = []) (hi : u.ikkeHindret = false)
    (hv : p.har .p34_3_3 mot = true) : (x.med34_3_3 mot p).kanSendes fasit .vederlag u p = true := by
  cases hr : x.resten with
  | dager b e => simp [Utfylt.kanSendes, hr, Rest.stemmer] at h
  | form m m' g i =>
    rw [form_kan_sendes u p x m m' g i hr hs hi] at h
    rw [form_kan_sendes u p _ m (some (ogMot m' mot)) g _ (by simp only [Utfylt.med34_3_3, hr]; rfl) hs hi]
    simp only [Utfylt.med34_3_3, hr, Rest.stemmer, Bool.and_eq_true, kan_angripes, Option.all_some] at h ⊢
    have := har_ogMot h.1.1.1.1.1.1.2 hv
    by_cases hp : p.oppgjoer = .form .justerteEnhetspriser
    · rcases g with _ | (_ | _ | _) <;> rcases i with _ | (_ | _ | _) <;> simp_all [fasit, Oppgjoer.erForm, formen]
    · simp_all
  | beloep b c e =>
    have hb : c.all (fun b => p.har .p34_3_3 b.1) = true := by
      simp only [Utfylt.kanSendes, hr, Rest.stemmer, Bool.and_eq_true, kan_angripes] at h; exact h.1.1.1.1.1.1.2
    have ho := har_ogMot (foer := c.map (·.1)) (mot := mot) (by cases c <;> simp_all) hv
    generalize hq : ogMot (c.map (·.1)) mot = m at ho
    obtain ⟨a, d, r, t, mk⟩ := x
    obtain ⟨nv, o, vs, ss⟩ := p
    simp only at hr
    subst hr
    cases o <;> try simp [Utfylt.kanSendes, Rest.stemmer, Oppgjoer.erSum] at h
    rcases b with _ | ⟨m0, b⟩ <;> rcases c with _ | ⟨m1, c⟩ <;> cases hf : u.forSent <;> cases a <;>
      simp_all [Utfylt.med34_3_3, Utfylt.kanSendes, Rest.stemmer, Kravpost.kanAngripes, medBeloep, Utfylt.ledd, hvisJa, Rest.tilfeller, Sagt.foran, Sagt.stemmer, fasit, Tilfeller.foerst, Tilfeller.hver, Tilfeller.alle, ikkeMer,
        Oppgjoer.erSum, Oppgjoer.erForm, Oppgjoer.tall]

/-- **Merknaden om at varselet etter 34.4 mangler eller kom for sent, kan alltid legges til,** også når TE ikke krever regningsarbeid (83 A). -/
theorem merknaden_kan_alltid_legges_til (u : Utfylling) (p : Kravpost) (x : Utfylt) (mot : List Varsel) (h : x.kanSendes fasit .vederlag u p = true)
    (hv : p.har .p34_4 mot = true) : (x.med34_4 mot).kanSendes fasit .vederlag u p = true := by
  simp only [Utfylt.kanSendes, Bool.and_eq_true, kan_angripes, decide_true, Bool.true_and] at h ⊢
  exact ⟨h.1, har_ogMot h.2 hv⟩

end HeleBrev
