import Bevis4

/-! # 76 D, 77 D og 78 C: varslene, forespørselen og innsigelsene

Bokstavene a–f er kravene i bestillingen av modellen. -/

namespace HeleBrev

variable (ar : Arv)

/-! ## a: et senere varsel -/

/-- Brevet fra TE sier ikke noe om forholdet, og ikke noe annet om vederlaget og fristen enn hvilke varsler de bygger på. Det kan varsle, svare på en forespørsel uten å kreve
dager, eller vise til et varsel i et dokument eller i en annen sak. -/
def Brev.bareOmVarsler (b : Brev) : Prop :=
  ∃ om vs g, b.innhold = .te none om vs g ∧ ∀ s, om.hent s = none ∨ ∃ ws og, om.hent s = some (.viserTil ws og)

theorem godtar_lest (K K' : Kjerne) (s : Slag) (h : (K.spor.hent s).lest = (K'.spor.hent s).lest) :
    handlingenKanSendes fasit K s .godtar = handlingenKanSendes fasit K' s .godtar := by
  simp only [handlingenKanSendes]
  generalize K.spor.hent s = x at h ⊢
  generalize K'.spor.hent s = y at h ⊢
  obtain ⟨k, sv, g, hg⟩ := x
  obtain ⟨k', sv', g', hg'⟩ := y
  simp only [Spor.lest, Prod.mk.injEq] at h
  obtain ⟨h1, h2, rfl, rfl⟩ := h
  cases k <;> cases k' <;> simp at h1 <;> cases sv <;> cases sv' <;> simp at h2 <;> try rfl
  simp only [Spor.fulltSamsvar, stemmer_lest, h1, h2]

/-- Kravet og svaret er de samme etter brevet, når vi ser bort fra varslene. -/
theorem bareOmVarsler_lest (K : Kjerne) (b : Brev) (h : b.bareOmVarsler) (s : Slag) : ((virkning fasit K b).spor.hent s).lest = (K.spor.hent s).lest := by
  obtain ⟨om, vs, g, hi, hs⟩ := h
  rw [virkning_spor]
  simp only [Spor.etter, hi, fallerBort, Bool.false_eq_true, if_false]
  rcases hs s with e | ⟨ws, og, e⟩
  · simp [e, Spor.etterTe]
  · simp [e, Spor.etterTe, fasit, Spor.lest, Option.map_map, Function.comp_def, lest_bytt]

/-- **Et senere varsel endrer ikke kravet, svaret, utfallet eller retten til å godta svaret** (a, 76 D punkt 2 og 77 D). Det gjelder også når TE først etterpå viser til et varsel i et
dokument eller i en annen sak. -/
theorem et_senere_varsel_endrer_ikke (K : Kjerne) (b : Brev) (h : b.bareOmVarsler) (s : Slag) :
    (virkning fasit K b).utfall fasit s = K.utfall fasit s ∧ (virkning fasit K b).forhold = K.forhold ∧ (virkning fasit K b).ordre = K.ordre ∧
    handlingenKanSendes fasit (virkning fasit K b) s .godtar = handlingenKanSendes fasit K s .godtar := by
  refine ⟨?_, ?_, ?_, godtar_lest _ _ s (bareOmVarsler_lest K b h s)⟩
  · obtain ⟨om, vs, g, hi, hs⟩ := h
    rcases hs s with e | ⟨ws, og, e⟩
    · exact (H10_forholdet K b s none om vs g hi rfl e).1
    · exact H10 K b s none om vs g ws og hi rfl e
  · obtain ⟨om, vs, g, hi, -⟩ := h; simp [virkning, hi, Forhold.etterTe]
  · obtain ⟨om, vs, g, hi, -⟩ := h; simp [virkning, hi]

/-- Brevet der TE godtar svaret om `s`. -/
def godtakelsen (nr : Nat) (d : Dato) (s : Slag) : Brev := ⟨nr, d, .te none (.lag fun x => if x = s then some .godtar else none) [] [], []⟩

theorem godtakelsen_gyldig (K : Kjerne) (nr : Nat) (d : Dato) (s : Slag) : gyldig fasit K (godtakelsen nr d s) = true ↔
    erStengt fasit K = false ∧ K.begynt = true ∧ handlingenKanSendes fasit K s .godtar = true ∧ ∀ p, K.forhold.paaberopt = some p → p.dato ≤ d := by
  have hr : (godtakelsen nr d s).retterBareDatoer = false := by cases s <;> rfl
  have hK : ∀ x, handlingenKanSendes fasit (K.etterForholdet none) x .godtar = handlingenKanSendes fasit K x .godtar := by
    intro x; simp [handlingenKanSendes, Kjerne.etterForholdet, sporEtterForholdet, fallerBort]
  rw [gyldig_te_iff rfl]
  constructor
  · intro h
    refine ⟨h.aapen.resolve_right (by simp [hr]), h.begynt.resolve_right (by simp), ?_, fun p hp => ?_⟩
    · have := h.handlingene s
      rw [hent_lag] at this
      simpa [hK] using this
    · have := h.datoene
      simp only [datoeneKanStemme, Bool.and_eq_true, fasit, Bool.not_true, Bool.false_or] at this
      have := this.1.1.1.1.1
      simpa [Forhold.etterTe, hp, godtakelsen] using this
  · rintro ⟨h1, h2, h3, h4⟩
    refine ⟨.inl h1, by cases s <;> rfl, .inl h2, rfl, fun x => ?_, rfl, rfl, ?_, rfl⟩
    · rw [hent_lag]
      by_cases e : x = s
      · subst e; simpa [hK] using h3
      · simp [e]
    · have h5 : K.forhold.paaberopt.all (fun p => decide (p.dato ≤ d)) = true := by
        cases hq : K.forhold.paaberopt with
        | none => rfl
        | some p => simpa using h4 p hq
      cases s <;> simp [datoeneKanStemme, godtakelsen, Forhold.etterTe, h5, Brev.steder, Innhold.varsler, Begge.hent, Begge.lag, byggerEtter, ulike, Handling.varsler]

/-- Godtakelsen tas imot etter varselet når den ble det før, og bare da. -/
theorem godtakelsen_etter_et_varsel (K : Kjerne) (b : Brev) (h : b.bareOmVarsler) (hb : K.begynt = true) (nr : Nat) (d : Dato) (s : Slag) :
    gyldig fasit (virkning fasit K b) (godtakelsen nr d s) = gyldig fasit K (godtakelsen nr d s) := by
  obtain ⟨-, h1, h2, h3⟩ := et_senere_varsel_endrer_ikke K b h s
  have h4 : (virkning fasit K b).begynt = true := by obtain ⟨om, vs, g, hi, -⟩ := h; simp [virkning, hi]
  rw [Bool.eq_iff_iff, godtakelsen_gyldig, godtakelsen_gyldig]
  simp only [erStengt, avsluttet, h1, h2, h3, h4, hb]

/-- Varselet endrer heller ikke hva BH kan svare: Skriver de det samme, tas det imot før og etter. -/
theorem svaret_etter_et_varsel (K : Kjerne) (b : Brev) (om vs g) (hi : b.innhold = .te none om vs g) (s : Slag) (hs : om.hent s = none) (u : Utfylling) :
    svaretKanSendes fasit K s u = true → svaretKanSendes fasit (virkning fasit K b) s u = true := by
  have e1 : (virkning fasit K b).spor.hent s = K.spor.hent s := by rw [virkning_spor]; simp [Spor.etter, hi, hs, fallerBort, Spor.etterTe]
  have e2 : (virkning fasit K b).forhold = K.forhold := by simp [virkning, hi, Forhold.etterTe]
  have e3 : ∀ st, K.kanViseTil st = true → (virkning fasit K b).kanViseTil st = true := by
    intro st hn
    cases st with | dokument _ => rfl | brev n => ?_
    obtain ⟨f, hf, e⟩ := List.any_eq_true.1 hn
    simp only [Kjerne.kanViseTil, Kjerne.harSpurt, virkning, hi, forespoerslene, List.any_map]
    refine List.any_eq_true.2 ⟨f, List.mem_append.2 (.inl hf), ?_⟩
    simp only [Function.comp, Forespoersel.etterTe]
    split <;> exact e
  simp only [svaretKanSendes, e1, e2, Bool.and_eq_true, Bool.or_eq_true, List.all_eq_true]
  rintro ⟨⟨⟨h1, h2⟩, h3⟩, h4⟩
  exact ⟨⟨⟨h1, h2.imp_right fun ⟨a, c⟩ => ⟨a, c.imp_right fun c n hn => e3 n (c n hn)⟩⟩, h3⟩, h4⟩

/-! ## b: hvilket varsel som er godt nok -/

/-- To brev som sier det samme om `s` når vi ser bort fra alt om varslene: hvilke TE viser til og varsler om, og hvilke BH mener kom for sent. Kravet, tallene i svaret, godtakelsen
og trekket er de samme. -/
def Samme (s : Slag) (b c : Brev) : Prop :=
  match b.innhold, c.innhold with
  | .te o om _ _, .te o' om' _ _ => fallerBort o = fallerBort o' ∧ (om.hent s).map Handling.lest = (om'.hent s).map Handling.lest
  | .bh _ om _ _, .bh _ om' _ _ => ∀ k, (om.hent s).map (fun u => lestSvar (leddene fasit s u k)) = (om'.hent s).map fun u => lestSvar (leddene fasit s u k)
  | _, _ => False

def alleSamme (s : Slag) : List Brev → List Brev → Prop
  | [], [] => True
  | b :: l, c :: m => Samme s b c ∧ alleSamme s l m
  | _, _ => False

theorem etter_samme (s : Slag) (b c : Brev) (h : Samme s b c) (x y : Spor) (hx : x.lest = y.lest) : (x.etter b s).lest = (y.etter c s).lest := by
  unfold Samme at h
  unfold Spor.etter
  cases hb : b.innhold with
  | te o om vs g =>
    cases hc : c.innhold with
    | bh => simp [hb, hc] at h
    | te o' om' vs' g' =>
      simp only [hb, hc] at h ⊢
      rw [h.1]
      have h' : (if fallerBort o' then {} else x : Spor).lest = (if fallerBort o' then {} else y : Spor).lest := by split <;> simp [hx]
      generalize (if fallerBort o' then {} else x : Spor) = x at h' ⊢
      generalize (if fallerBort o' then {} else y : Spor) = y at h' ⊢
      obtain ⟨k1, s1, g1, i1⟩ := x
      obtain ⟨k2, s2, g2, i2⟩ := y
      have h2 := h.2
      cases ha : om.hent s <;> cases hd : om'.hent s <;> simp only [ha, hd, Option.map_some', Option.map_none'] at h2
      · exact h'
      · simp at h2
      · simp at h2
      · rename_i a d
        cases a <;> cases d <;> simp_all [Handling.lest, Spor.lest, Spor.etterTe, fasit, Option.map_map, Function.comp_def, lest_bytt]
  | bh t om vs g =>
    cases hc : c.innhold with
    | te => simp [hb, hc] at h
    | bh t' om' vs' g' =>
      simp only [hb, hc] at h ⊢
      obtain ⟨k1, s1, g1, i1⟩ := x
      obtain ⟨k2, s2, g2, i2⟩ := y
      simp only [Spor.lest, Prod.mk.injEq] at hx
      obtain ⟨e1, e2, rfl, rfl⟩ := hx
      cases ha : om.hent s <;> cases hd : om'.hent s
      · simp [Spor.etterBh, Spor.lest, e1, e2]
      · have := h []; simp [ha, hd] at this
      · have := h []; simp [ha, hd] at this
      · rename_i u u'
        cases k1 <;> cases k2 <;> simp at e1
        · simp [Spor.etterBh, Spor.lest]
        · rename_i k k'
          have h3 := h k
          simp only [ha, hd, Option.map_some', Option.some.injEq] at h3
          simp [Spor.etterBh, Spor.lest, e1, h3, leddene_lest fasit s u' k k' e1]

theorem foldl_samme (s : Slag) : ∀ (l m : List Brev), alleSamme s l m → ∀ x y : Spor, x.lest = y.lest →
    (l.foldl (fun x b => x.etter b s) x).lest = (m.foldl (fun x b => x.etter b s) y).lest
  | [], [], _, _, _, h => h
  | b :: l, c :: m, h, x, y, hx => foldl_samme s l m h.2 _ _ (etter_samme s b c h.1 x y hx)
  | [], _ :: _, h, _, _, _ => h.elim
  | _ :: _, [], h, _, _, _ => h.elim

/-- **Utfallet avhenger ikke av varslene** (b, 76 D og 77 D). To forløp har den samme avklarte enigheten når brevene parvis har det samme kravet og
den samme godtakelsen, og svarene for hver kravpost har det samme første tallet, begge en innsigelse eller ingen, og begge et ønske om tilbud eller ingen (`Samme`). Det gjelder uansett hvilke varsler TE har sendt og
vist til, når de gjorde det, og hvilke av dem som var gode nok. Forutsetningen er at forholdet er avklart i begge eller ingen av dem. -/
theorem utfallet_avhenger_ikke_av_varslene (ar' : Arv) (h h' : List Hendelse) (s : Slag) (hs : alleSamme s (kjoer fasit h ar).brevene (kjoer fasit h' ar').brevene)
    (hf : (kjoer fasit h ar).kjerne.forhold.avklart fasit = (kjoer fasit h' ar').kjerne.forhold.avklart fasit) :
    (kjoer fasit h ar).kjerne.avklart fasit s = (kjoer fasit h' ar').kjerne.avklart fasit s := by
  have : ((kjoer fasit h ar).kjerne.spor.hent s).lest = ((kjoer fasit h' ar').kjerne.spor.hent s).lest := by
    rw [sporet_av_brevene, sporet_av_brevene]; exact foldl_samme s _ _ hs _ _ rfl
  simp only [Kjerne.avklart, sammenfall_lest, this, hf]

/-! ## c og e: det TE får når de godtar svaret, og tallet når BH ikke skriver noe -/

theorem foerst_hvisJa {α : Type} (b : Bool) (i : Innsigelse) (a : α) (t : Tilfeller α) : (hvisJa b i a t).foerst = if b then a else t.foerst := by
  cases b <;> rfl

/-- **Det første tallet er det BH skrev for det tilfellet at varselet etter 33.4 eller 34.1.2 mangler eller kom for sent, og 0 når de ikke skrev noe** (c, e, 76 D punkt 3, 77 D og 78 C). Godkjenner de en
oppgjørsform uten beløp, er kravposten tapt. Det BH beskriver med ord, står igjen av det neste leddet. Sier de at innsigelsen ikke gjelder, er det første tallet det samme som uten den. -/
theorem foerste_ledd (s : Slag) (krevd : Oppgjoer) (u : Utfylling) (x : Utfylt) (hu : u.forSent = true) :
    (x.ledd fasit s krevd u).foerst =
      let uten := (x.ledd fasit s krevd { u with forSent := false }).foerst
      match x.forSent with
      | .ingenting => if uten.erSum then .sum 0 else .tapt
      | .gjelderIkke => uten
      | .godkjenner n => .sum n
      | .medOrd ord => .staarIgjen ord uten := by
  simp only [Utfylt.ledd, hu, if_true]
  cases x.forSent <;> simp [Sagt.foran, fasit, Tilfeller.foerst]

/-- Er innsigelsen etter 33.6.2 den første, er tallet 0 når BH ikke skrev noe for den (76 D punkt 5). -/
theorem foerste_ledd_33_6_2 (s : Slag) (krevd : Oppgjoer) (u : Utfylling) (x : Utfylt) (b : Option Nat) (e : Nat) (hr : x.resten = .dager b e) (hu : u.forSent = false) (hs : u.svaretForSent ≠ []) (hx : x.svaretForSent = .ingenting) :
    (x.ledd fasit s krevd u).foerst = .sum 0 := by
  cases b <;> cases hh : u.ikkeHindret <;> simp [Utfylt.ledd, hvisJa, Rest.tilfeller, hr, hh, hu, hs, hx, Sagt.foran, fasit, Tilfeller.foerst, Oppgjoer.erSum]

/-- **Godtar TE svaret, gjelder leddet der alle innsigelsene fører fram, og aldri mer enn kravet** (c). `e` er det det er sammenfall om. -/
theorem godtakelsen_gir_det_foerste (h : List Hendelse) (s : Slag) (nr : Nat) (d : Dato) (k : Krav) (sv : Svar)
    (hk : ((kjoer fasit h ar).kjerne.spor.hent s).krav = some k) (hs : ((kjoer fasit h ar).kjerne.spor.hent s).svar = some sv)
    (hg : gyldig fasit (kjoer fasit h ar).kjerne (godtakelsen nr d s) = true) :
    let e := (List.zipWith (Ledd.sammenfall fasit) k sv).filterMap id
    ((kjoer fasit (h ++ [.brev (godtakelsen nr d s)]) ar).kjerne.spor.hent s).sammenfall fasit = some e ∧
    ∀ x ∈ e, ∃ p ∈ k, p.navn = x.1 ∧ ikkeMer x.2 p.oppgjoer = true := by
  refine ⟨?_, zip_innenfor k sv (H8 ar h s k sv hk hs)⟩
  rw [kjoer_til]
  show ((steg fasit (kjoer fasit h ar) (.brev (godtakelsen nr d s))).kjerne.spor.hent s).sammenfall fasit = _
  rw [steg_gyldig _ _ hg]
  show ((virkning fasit (kjoer fasit h ar).kjerne (godtakelsen nr d s)).spor.hent s).sammenfall fasit = _
  rw [virkning_spor]
  have : (Begge.lag fun x => if x = s then some Handling.godtar else none).hent s = some .godtar := by rw [hent_lag]; simp
  simp [Spor.etter, godtakelsen, this, fallerBort, Spor.etterTe, Spor.sammenfall, hk, hs]

/-! ## f: samme rekke av brev gir ett utfall -/

def Hendelse.erOrdre : Hendelse → Bool
  | .ordre _ => true
  | _ => false

/-- **Brevene som er tatt imot, gir hele saken** (f): Kjøres de på nytt i den samme rekkefølgen, tas de imot, og saken husker det samme. Brev som ble avvist, og dokumenter, har ingen virkning. Uten en
endringsordre. -/
theorem brevene_gir_saken (h : List Hendelse) (ho : ∀ x ∈ h, x.erOrdre = false) :
    let s := kjoer fasit h ar
    (kjoer fasit (s.brevene.map .brev) ar).kjerne = s.kjerne ∧ (kjoer fasit (s.brevene.map .brev) ar).brevene = s.brevene := by
  have gen : ∀ (h : List Hendelse) (s : Sak), (∀ x ∈ h, x.erOrdre = false) →
      ((kjoer fasit (s.brevene.map .brev) ar).kjerne = s.kjerne ∧ (kjoer fasit (s.brevene.map .brev) ar).brevene = s.brevene) →
      (kjoer fasit ((kjoerFra fasit s h).brevene.map .brev) ar).kjerne = (kjoerFra fasit s h).kjerne ∧
        (kjoer fasit ((kjoerFra fasit s h).brevene.map .brev) ar).brevene = (kjoerFra fasit s h).brevene := by
    intro h
    induction h with
    | nil => intro s _ hs; exact hs
    | cons x xs ih =>
      intro s hx hs
      refine ih (steg fasit s x) (fun y hy => hx y (List.mem_cons_of_mem _ hy)) ?_
      cases x with
      | dokument d => exact hs
      | ordre o => have := hx (.ordre o) (List.mem_cons_self _ _); simp [Hendelse.erOrdre] at this
      | brev b =>
        rw [steg_brev]; split
        · rename_i hg
          simp only [List.map_append, List.map_cons, List.map_nil]
          rw [kjoer_til]
          show (steg fasit (kjoer fasit (s.brevene.map .brev) ar) (.brev b)).kjerne = _ ∧ (steg fasit (kjoer fasit (s.brevene.map .brev) ar) (.brev b)).brevene = _
          rw [steg_gyldig _ _ (by rw [hs.1]; exact hg)]
          exact ⟨by rw [hs.1], by simp [hs.2]⟩
        · exact hs
  exact gen h (nySak ar) ho ⟨rfl, rfl⟩

/-! ## Det BH kan svare om fristen -/

/-- Dagene for én frist: `a` hvis varselet mangler eller kom for sent, `b` hvis svaret på forespørselen gjorde det, `c` hvis dagene gjorde det, og ellers `d`. -/
structure FireTall where
  a : Nat
  b : Nat
  c : Nat
  d : Nat

/-- Svaret med innsigelsen etter 33.4 når `i` er sann, etter 33.6.2 om forespørslene `fs`, og etter 33.6.1 når `j` er sann. -/
def fristsvaret (k : Krav) (i : Bool) (fs : List Sted) (j : Bool) (f : Navn → FireTall) : Utfylling where
  forSent := i
  svaretForSent := fs
  poster := k.map fun p => {
    forSent := if i then .godkjenner (f p.navn).a else .ingenting
    svaretForSent := if fs.isEmpty then .ingenting else .godkjenner (f p.navn).b
    resten := .dager (if j then some (f p.navn).c else none) (f p.navn).d }

/-- **BH kan alltid gjøre innsigelsene mot fristen, hver for seg og sammen, med de tallene de vil,** når ingen er høyere enn det neste eller kravet (67 B, 76 D og 83 A). Det gjelder uansett hvilke varsler TE har
sendt og vist til. For 33.6.2 viser de til et brev de har spurt i, i saken eller i en annen sak, eller til et dokument. -/
theorem fristen_kan_alltid_besvares (h : List Hendelse) (k : Krav) (hk : ((kjoer fasit h ar).kjerne.spor.hent .frist).krav = some k) (i j : Bool) (fs : List Sted)
    (hfs : ulike id fs = true) (hsp : ∀ n ∈ fs, (kjoer fasit h ar).kjerne.kanViseTil n = true) (f : Navn → FireTall)
    (hf : ∀ p ∈ k, (f p.navn).a ≤ (f p.navn).b ∧ (f p.navn).b ≤ (f p.navn).c ∧ (f p.navn).c ≤ (f p.navn).d ∧ (f p.navn).d ≤ p.oppgjoer.tall) :
    svaretKanSendes fasit (kjoer fasit h ar).kjerne .frist (fristsvaret k i fs j f) = true := by
  have hd := fristen_er_dager ar h k hk
  have : ∀ (u : Utfylling), u.forSent = i → u.svaretForSent = fs → u.ikkeHindret = false → ∀ l : Krav, (∀ p ∈ l, p ∈ k) →
      alleLedd (Utfylt.kanSendes fasit .frist u) l (fristsvaret l i fs j f).poster = true := by
    intro u h1 h2 h3 l
    induction l with
    | nil => intro _; rfl
    | cons p l ih =>
      intro hl
      have ih := ih fun q hq => hl q (List.mem_cons_of_mem _ hq)
      have hp := hl p (List.mem_cons_self _ _)
      obtain ⟨e1, e2, e3, e4⟩ := hf p hp
      have hs := hd p hp
      simp only [fristsvaret, List.map_cons, alleLedd, Bool.and_eq_true] at ih ⊢
      refine ⟨?_, ih⟩
      have e5 := Nat.le_trans e1 e2
      have e6 := Nat.le_trans e2 e3
      have e7 := Nat.le_trans e1 e6
      have e8 := Nat.le_trans e3 e4
      have e9 := Nat.le_trans e2 e8
      have e10 := Nat.le_trans e1 e9
      obtain ⟨nv, o, vs, ss⟩ := p
      cases o <;> simp only [Oppgjoer.erSum, Bool.false_eq_true] at hs
      simp only [Oppgjoer.tall] at e4 e8 e9 e10
      have hR : fasit.ikkeMerEnnKravet = true ∧ fasit.talleneFaller = true := ⟨rfl, rfl⟩
      cases hn : fs.isEmpty <;> cases i <;> cases j <;>
        simp [Utfylt.kanSendes, Rest.stemmer, h1, h2, h3, hn, Utfylt.ledd, hvisJa, Rest.tilfeller, Tilfeller.hver, Tilfeller.alle, Tilfeller.foerst, Sagt.foran, Sagt.stemmer, ikkeMer,
          Oppgjoer.erSum, Oppgjoer.tall, hR, e1, e2, e3, e4, e5, e6, e7, e8, e9, e10]
  have e := this (fristsvaret k i fs j f) rfl rfl rfl k fun _ h => h
  have hk' : ((kjoer fasit h ar).kjerne.spor.hent .frist).krav = some k := hk
  have hne := (kravet_er_tall ar h .frist k hk).1
  simp only [svaretKanSendes, hk', Option.any_some, e, Bool.true_and, decide_true, Bool.or_true, Bool.true_or, Bool.and_true]
  obtain ⟨p, k, rfl⟩ := List.exists_cons_of_ne_nil hne
  have e6 : (fs.isEmpty || (ulike id fs && (!fasit.forespoerselenMaaVaereSendt || fs.all (kjoer fasit h ar).kjerne.kanViseTil))) = true := by
    simp only [hfs, Bool.true_and, Bool.or_eq_true, List.all_eq_true]; exact .inr (.inr hsp)
  simp only [fristsvaret, e6, Bool.true_and]
  cases i <;> cases hn : fs.isEmpty <;> simp [hn]

/-- Innsigelsen etter 33.6.2 viser til en forespørsel: et brev BH har spurt i, eller et dokument (76 D punkt 5 og 83 A). -/
theorem innsigelsen_krever_en_forespoersel (K : Kjerne) (s : Slag) (u : Utfylling) (n : Sted) (hn : n ∈ u.svaretForSent) (h : svaretKanSendes fasit K s u = true) :
    s = .frist ∧ K.kanViseTil n = true := by
  simp only [svaretKanSendes, Bool.and_eq_true, Bool.or_eq_true, List.isEmpty_iff, List.all_eq_true, decide_eq_true_eq] at h
  rcases h.1.1.2 with h | h
  · simp [h] at hn
  · exact ⟨h.1.1, (h.2.resolve_left (by simp [fasit])) n hn⟩

/-! ## Forespørselen (76 D punkt 4) -/

/-- **BH kan be om dagene så lenge saken er åpen,** også flere ganger og etter at TE har krevd dager. -/
theorem bh_kan_alltid_spoerre (K : Kjerne) (nr : Nat) (d : Dato) :
    gyldig fasit K ⟨nr, d, .bh none ⟨none, none⟩ [] true, []⟩ = true ↔ erStengt fasit K = false ∧ K.begynt = true := by
  rw [gyldig_bh_iff rfl]
  exact ⟨fun h => ⟨h.aapen, h.begynt⟩, fun h => ⟨h.1, rfl, h.2, rfl, fun s => by cases s <;> rfl, rfl, rfl, rfl⟩⟩

/-- `f'` er den samme forespørselen senere, med det TE har sendt etterpå. -/
structure Forespoersel.varer (f f' : Forespoersel) : Prop where
  sted : f'.sted = f.sted
  spurt : f'.spurt = f.spurt
  foer : f'.krevdFoer = f.krevdFoer
  etter : ∃ l, f'.etter = f.etter ++ l

theorem varer_etterTe (f : Forespoersel) (g k b) : f.varer (f.etterTe g k b) := by
  simp only [Forespoersel.etterTe]
  split
  · exact ⟨rfl, rfl, rfl, _, rfl⟩
  · exact ⟨rfl, rfl, rfl, [], by simp⟩

/-- **Løsningen viser hver forespørsel gjennom resten av forløpet,** med dagen og alt TE har svart eller krevd etterpå. Ingenting av det blir borte eller endret. -/
theorem forespoerselen_varer (h : List Hendelse) (sak : Sak) (f : Forespoersel) (hf : f ∈ sak.kjerne.forespoersler) :
    ∃ f' ∈ (kjoerFra fasit sak h).kjerne.forespoersler, f.varer f' := by
  refine etter_brevene (P := fun K => ∃ f' ∈ K.forespoersler, f.varer f') ?_ (fun K o hx => hx) h sak ⟨f, hf, rfl, rfl, rfl, [], by simp⟩
  rintro K b ⟨f', hm, v⟩ -
  cases hi : b.innhold with
  | bh t om vs g =>
    refine ⟨_, by simp only [virkning, hi]; exact List.mem_append.2 (.inl (List.mem_append.2 (.inl (List.mem_map_of_mem _ hm)))), ?_⟩
    exact ⟨v.sted, v.spurt, v.foer, v.etter⟩
  | te o om vs g =>
    have w := varer_etterTe f' g (kravetI om.frist) (b.nr, b.dato)
    refine ⟨_, by simp only [virkning, hi, forespoerslene]; exact List.mem_map.2 ⟨f', List.mem_append.2 (.inl hm), rfl⟩, w.sted.trans v.sted, w.spurt.trans v.spurt, w.foer.trans v.foer, ?_⟩
    obtain ⟨l, hl⟩ := v.etter
    obtain ⟨m, hm⟩ := w.etter
    exact ⟨l ++ m, by rw [hm, hl, List.append_assoc]⟩

/-- **Krever TE dager etter forespørselen, også når BH spurte i en annen sak, eller sier de at brevet svarer på den, viser løsningen brevet,** og sier ikke at svaret mangler. Den viser om TE sa at det var et svar. -/
theorem brevet_vises_ved_forespoerselen (K : Kjerne) (b : Brev) (o om vs g) (hi : b.innhold = .te o om vs g) (f : Forespoersel) (hf : f ∈ K.forespoersler)
    (h : f.sted ∈ g ∨ (kravetI om.frist).isSome = true) :
    ∃ f' ∈ (virkning fasit K b).forespoersler, f.varer f' ∧ ∃ x ∈ f'.etter, x.nr = b.nr ∧ x.dato = b.dato ∧ x.svarer = decide (f.sted ∈ g) := by
  refine ⟨f.etterTe g (kravetI om.frist) (b.nr, b.dato), by simp only [virkning, hi, forespoerslene]; exact List.mem_map.2 ⟨f, List.mem_append.2 (.inl hf), rfl⟩, varer_etterTe .., ?_⟩
  have : (decide (f.sted ∈ g) || (kravetI om.frist).isSome) = true := by rcases h with h | h <;> simp [h]
  simp only [Forespoersel.etterTe, this, if_true]
  exact ⟨_, List.mem_append.2 (.inr (List.mem_singleton.2 rfl)), rfl, rfl, rfl⟩

/-! ## 78 C: innsigelsen gjelder ikke kravposten eller fristen -/

/-- Det samme svaret uten innsigelsen etter 33.4 eller 34.1.2. -/
def Utfylling.utenForSent (u : Utfylling) : Utfylling := { u with forSent := false, poster := u.poster.map ({ · with forSent := .ingenting }) }
/-- Det samme svaret uten innsigelsen etter 33.6.2. -/
def Utfylling.utenSvaretForSent (u : Utfylling) : Utfylling := { u with svaretForSent := [], poster := u.poster.map ({ · with svaretForSent := .ingenting }) }

/-- Leddene er de samme som uten innsigelsen, og BH kan sende det ene når de kan sende det andre. -/
theorem gjelder_ikke_leddene (s : Slag) (p : Kravpost) (u : Utfylling) (x : Utfylt) (hu : u.forSent = true) (hx : x.forSent = .gjelderIkke) :
    x.ledd fasit s p.oppgjoer u = { x with forSent := .ingenting }.ledd fasit s p.oppgjoer u.utenForSent ∧
    x.kanSendes fasit s u p = { x with forSent := .ingenting }.kanSendes fasit s u.utenForSent p := by
  have e : x.ledd fasit s p.oppgjoer u = { x with forSent := .ingenting }.ledd fasit s p.oppgjoer u.utenForSent := by
    simp [Utfylt.ledd, hu, hx, Sagt.foran, fasit, Utfylling.utenForSent]
  refine ⟨e, ?_⟩
  simp only [Utfylt.kanSendes, e]
  simp [hu, hx, Sagt.stemmer, Utfylling.utenForSent]

theorem gjelder_ikke_leddene_33_6_2 (s : Slag) (p : Kravpost) (u : Utfylling) (x : Utfylt) (hu : u.svaretForSent ≠ []) (hx : x.svaretForSent = .gjelderIkke) :
    x.ledd fasit s p.oppgjoer u = { x with svaretForSent := .ingenting }.ledd fasit s p.oppgjoer u.utenSvaretForSent ∧
    x.kanSendes fasit s u p = { x with svaretForSent := .ingenting }.kanSendes fasit s u.utenSvaretForSent p := by
  have e : x.ledd fasit s p.oppgjoer u = { x with svaretForSent := .ingenting }.ledd fasit s p.oppgjoer u.utenSvaretForSent := by
    simp [Utfylt.ledd, hu, hx, Sagt.foran, fasit, Utfylling.utenSvaretForSent]
  refine ⟨e, ?_⟩
  simp only [Utfylt.kanSendes, e]
  have hu' : u.svaretForSent.isEmpty = false := by simp [hu]
  cases x.forSent <;> simp [hu', hx, Sagt.stemmer, Utfylling.utenSvaretForSent]

/-- Det det er sammenfall om for kravposten eller fristen `n`. -/
def faar (n : Navn) (e : List (Navn × Oppgjoer)) : List (Navn × Oppgjoer) := e.filter fun x => decide (x.1 = n)

theorem faar_samme (s : Slag) (n : Navn) (u u' : Utfylling) (f : Utfylt → Utfylt) (hf : ∀ x, (f x).berOmTilbud = x.berOmTilbud) : ∀ (k : Krav) (l : List Utfylt),
    (∀ y ∈ List.zip k l, y.1.navn = n → y.2.ledd fasit s y.1.oppgjoer u = (f y.2).ledd fasit s y.1.oppgjoer u') →
    faar n ((List.zipWith (Ledd.sammenfall fasit) k (leddene fasit s { u with poster := l } k)).filterMap id) =
    faar n ((List.zipWith (Ledd.sammenfall fasit) k (leddene fasit s { u' with poster := l.map f } k)).filterMap id)
  | [], _, _ => by simp [leddene]
  | _ :: _, [], _ => by simp [leddene]
  | p :: k, x :: l, h => by
    have ih := faar_samme s n u u' f hf k l fun y hy => h y (List.mem_cons_of_mem _ hy)
    have h1 : p.navn = n → x.ledd fasit s p.oppgjoer u = (f x).ledd fasit s p.oppgjoer u' := h (p, x) (List.mem_cons_self _ _)
    have hu : ∀ (u : Utfylling) (l : List Utfylt) (x : Utfylt) (o : Oppgjoer), x.ledd fasit s o { u with poster := l } = x.ledd fasit s o u := fun _ _ _ _ => rfl
    simp only [leddene, List.map_cons, List.zipWith_cons_cons, faar, hu] at ih ⊢
    simp only [Ledd.sammenfall, hf]
    by_cases hb : (fasit.tilbudGirIkkeSammenfall && x.berOmTilbud) = true
    · simpa [hb] using ih
    · by_cases hn : p.navn = n
      · simp [hb, hn, h1 hn, ih]
      · simp [hb, hn, ih]

theorem sammenfallet_er {x : Spor} {k : Krav} {sv : Svar} {e : List (Navn × Oppgjoer)} (hk : x.krav = some k) (hs : x.svar = some sv) (h : x.sammenfall fasit = some e) :
    e = (List.zipWith (Ledd.sammenfall fasit) k sv).filterMap id := by
  simp only [Spor.sammenfall, hk, hs] at h
  split at h
  · exact (Option.some.inj h).symm
  · simp at h

/-- **Sier BH at innsigelsen etter 33.4 eller 34.1.2 ikke gjelder kravposten eller fristen `n`, får TE det samme for den som om BH ikke hadde hatt innsigelsen** (78 C). `x` er kravet før svaret, og `y` og `y'` er
det etter svaret med og uten innsigelsen, når det er sammenfall. Uten innsigelsen kan det være det uten at TE har godtatt svaret (OV-U115 punkt 25). -/
theorem gjelder_ikke (s : Slag) (n : Navn) (x : Spor) (k : Krav) (hk : x.krav = some k) (u : Utfylling) (hu : u.forSent = true)
    (hn : ∀ y ∈ List.zip k u.poster, y.1.navn = n → y.2.forSent = .gjelderIkke) (g g' : Bool) (e e' : List (Navn × Oppgjoer))
    (he : ({ x.etterBh fasit s (some u) with godtatt := g } : Spor).sammenfall fasit = some e)
    (he' : ({ x.etterBh fasit s (some u.utenForSent) with godtatt := g' } : Spor).sammenfall fasit = some e') : faar n e = faar n e' := by
  rw [sammenfallet_er (k := k) (sv := leddene fasit s u k) (by simpa [Spor.etterBh] using hk) (by simp [Spor.etterBh, hk]) he,
    sammenfallet_er (k := k) (sv := leddene fasit s u.utenForSent k) (by simpa [Spor.etterBh] using hk) (by simp [Spor.etterBh, hk]) he']
  exact faar_samme s n u u.utenForSent ({ · with forSent := .ingenting }) (fun _ => rfl) k u.poster fun y hy h => (gjelder_ikke_leddene s y.1 u y.2 hu (hn y hy h)).1

/-- Det samme for innsigelsen etter 33.6.2. -/
theorem gjelder_ikke_33_6_2 (s : Slag) (n : Navn) (x : Spor) (k : Krav) (hk : x.krav = some k) (u : Utfylling) (hu : u.svaretForSent ≠ [])
    (hn : ∀ y ∈ List.zip k u.poster, y.1.navn = n → y.2.svaretForSent = .gjelderIkke) (g g' : Bool) (e e' : List (Navn × Oppgjoer))
    (he : ({ x.etterBh fasit s (some u) with godtatt := g } : Spor).sammenfall fasit = some e)
    (he' : ({ x.etterBh fasit s (some u.utenSvaretForSent) with godtatt := g' } : Spor).sammenfall fasit = some e') : faar n e = faar n e' := by
  rw [sammenfallet_er (k := k) (sv := leddene fasit s u k) (by simpa [Spor.etterBh] using hk) (by simp [Spor.etterBh, hk]) he,
    sammenfallet_er (k := k) (sv := leddene fasit s u.utenSvaretForSent k) (by simpa [Spor.etterBh] using hk) (by simp [Spor.etterBh, hk]) he']
  exact faar_samme s n u u.utenSvaretForSent ({ · with svaretForSent := .ingenting }) (fun _ => rfl) k u.poster fun y hy h => (gjelder_ikke_leddene_33_6_2 s y.1 u y.2 hu (hn y hy h)).1

/-! ## Det BH kan svare om en kravpost med fast sum -/

/-- **BH kan alltid skrive de tallene de vil for kravposten,** når ingen er høyere enn det neste eller kravet: `a` hvis innsigelsen etter 34.1.2 fører fram, `b` hvis den etter 34.1.3 gjør det, `d` hvis den etter 34.3.3 gjør det, og ellers `c` (78 C). Hvordan TE har
beskrevet kravposten, avgjør ikke (83 A). -/
theorem beloepet_kan_alltid_besvares (p : Kravpost) (n a b d c : Nat) (hp : p.oppgjoer = .sum n) (u : Utfylling) (hu : u.forSent = true) (hs : u.svaretForSent = []) (hh : u.ikkeHindret = false)
    (mot mot' : List Varsel) (hv : p.har .p34_1_3 mot = true) (hv' : p.har .p34_3_3 mot' = true) (h1 : a ≤ b) (h2 : b ≤ d) (h3 : d ≤ c) (h4 : c ≤ n) :
    ({ forSent := .godkjenner a, resten := .beloep (some (mot, b)) (some (mot', d)) c } : Utfylt).kanSendes fasit .vederlag u p = true := by
  have h5 := Nat.le_trans h1 h2
  have h6 := Nat.le_trans h2 h3
  have h7 := Nat.le_trans h1 h6
  have h8 := Nat.le_trans h3 h4
  have h9 := Nat.le_trans h2 h8
  have h10 := Nat.le_trans h1 h9
  have hR : fasit.ikkeMerEnnKravet = true ∧ fasit.talleneFaller = true ∧ fasit.innsigelsenKanAlltidGjoeres = true := ⟨rfl, rfl, rfl⟩
  simp [Utfylt.kanSendes, Rest.stemmer, Kravpost.kanAngripes, medBeloep, hp, hu, hs, hh, hv, hv', hR, Sagt.stemmer, Utfylt.ledd, hvisJa, Rest.tilfeller, Sagt.foran, Tilfeller.foerst, Tilfeller.hver, Tilfeller.alle, ikkeMer, Oppgjoer.erSum, Oppgjoer.tall, h1, h2, h3, h4, h5, h6, h7, h8, h9, h10]

/-- **BH kan svare med en oppgjørsform på en fast sum, og beskrive med ord det som står igjen** når varselet etter 34.1.2 kom for sent (arbeidsvalg 2, 77 D og OV-U115 punkt 24). -/
theorem fast_sum_kan_besvares_med_en_form (p : Kravpost) (n ord : Nat) (f : Form) (hp : p.oppgjoer = .sum n) (u : Utfylling) (hu : u.forSent = true) (hs : u.svaretForSent = []) (hh : u.ikkeHindret = false) :
    let x : Utfylt := { forSent := .medOrd ord, resten := .form none none (some f) none }
    x.kanSendes fasit .vederlag u p = true ∧ x.ledd fasit .vederlag p.oppgjoer u = .hvis (.forSent .p34_1_2) (.staarIgjen ord (.form f)) (.alltid (.form f)) := by
  have e : formene (.sum n) none none (some f) none = .alltid (.form f) := by simp [formene, hvisJa, formen]
  simp [Utfylt.kanSendes, Rest.stemmer, hp, hu, hs, hh, Sagt.stemmer, Utfylt.ledd, hvisJa, Rest.tilfeller, e, Sagt.foran, Tilfeller.hver, Tilfeller.alle, Tilfeller.foerst, ikkeMer, Oppgjoer.erSum, Oppgjoer.erForm,
    Kravpost.har, ulike, fasit, Slag.hovedvarselet]

/-- Godkjenner BH en oppgjørsform uten beløp, kan de ikke skrive et beløp for innsigelsen etter 34.1.2 (OV-U115 punkt 24). -/
theorem ikke_beloep_med_en_form (s : Slag) (u : Utfylling) (p : Kravpost) (x : Utfylt) (m m' : Option (List Varsel)) (g h : Option Form) (hr : x.resten = .form m m' g h) (hk : x.kanSendes fasit s u p = true) (n : Nat) :
    x.forSent ≠ .godkjenner n := by
  intro e
  have key : (formene p.oppgjoer m m' g h).foerst.erSum = false := by
    have hf : ∀ (o : Option Form) (a b : Bool), ((formen o).begrens a b).erSum = false := by
      intro o a b; rcases o with _ | f
      · rfl
      · cases a <;> cases b <;> cases f <;> rfl
    have hg : ∀ o : Option Form, (formen o).erSum = false := fun o => by cases o <;> rfl
    unfold formene; simp only
    have h2 : ∀ (i : Innsigelse) (a : Oppgjoer) (t : Tilfeller Oppgjoer), (Tilfeller.hvis i a t).foerst = a := fun _ _ _ => rfl
    have h3 : ∀ a : Oppgjoer, (Tilfeller.alltid a).foerst = a := fun _ => rfl
    split <;> simp only [foerst_hvisJa, h2, h3] <;> repeat' first | exact hf .. | exact hg .. | split
  simp [Utfylt.kanSendes, e, hr, Sagt.stemmer, Rest.tilfeller, key] at hk

/-! ## V30, V31, V33 og V38: oppgjørsformen -/

/-- Oppgjørsformen i leddet, uten begrensningene. -/
def Oppgjoer.formI : Oppgjoer → Option Form
  | .form f | .begrenset f _ => some f
  | .staarIgjen _ (.form f) | .staarIgjen _ (.begrenset f _) => some f
  | _ => none

/-- **Avslår BH at enhetsprisene justeres, får TE aldri justerte enhetspriser ved å godta svaret,** uansett hvilke innsigelser BH også har (funn 3 fra Codex på `be917fe`). -/
theorem avslaget_staar (s : Slag) (u : Utfylling) (x : Utfylt) (m m' : Option (List Varsel)) (g h : Option Form) (hr : x.resten = .form m m' g h) (hu : u.ikkeHindret = false)
    (hv : u.svaretForSent = []) (hg : g ≠ some .justerteEnhetspriser) (ha : (h <|> g) ≠ some .justerteEnhetspriser) :
    (x.ledd fasit s (.form .justerteEnhetspriser) u).foerst.formI ≠ some .justerteEnhetspriser := by
  have key : (formene (.form .justerteEnhetspriser) m m' g h).foerst.formI ≠ some .justerteEnhetspriser ∧ ∀ n, (Oppgjoer.staarIgjen n (formene (.form .justerteEnhetspriser) m m' g h).foerst).formI ≠ some .justerteEnhetspriser := by
    cases m <;> cases m' <;> rcases g with _ | (_ | _ | _) <;> rcases h with _ | (_ | _ | _) <;> simp at hg ha <;>
      simp [formene, hvisJa, Tilfeller.foerst, formen, Oppgjoer.begrens, Oppgjoer.formI]
  simp only [Utfylt.ledd, hvisJa, hu, hv, List.isEmpty_nil, hr, Rest.tilfeller, Bool.false_eq_true, if_false, if_true]
  split
  · cases x.forSent with
    | medOrd n => exact key.2 n
    | gjelderIkke => simpa [Sagt.foran, fasit] using key.1
    | godkjenner n => simp [Sagt.foran, Tilfeller.foerst, Oppgjoer.formI]
    | ingenting =>
      have e : ∀ i t, (Sagt.foran fasit i t .ingenting).foerst = if t.foerst.erSum then .sum 0 else .tapt := fun _ _ => rfl
      rw [e]; split <;> simp [Oppgjoer.formI]
  · exact key.1

/-- **Kom varselet etter 34.1.3 for sent, gjelder den oppgjørsformen TE godtar, aldri utgiftene som alt er påløpt** (V33 og V38), enten BH avslår justeringen, mener at en annen form gjelder, eller begge deler. -/
theorem utgiftene_er_med (krevd : Oppgjoer) (mot : List Varsel) (m' : Option (List Varsel)) (g h : Option Form) :
    (formene krevd (some mot) m' g h).foerst = .formenAvslaatt ∨ ∃ f qs, (formene krevd (some mot) m' g h).foerst = .begrenset f (.p34_1_3 :: qs) := by
  have key : ∀ (o : Option Form) (b : Bool), (formen o).begrens true b = .formenAvslaatt ∨ ∃ f qs, (formen o).begrens true b = .begrenset f (.p34_1_3 :: qs) := by
    intro o b; rcases o with _ | f
    · exact .inl rfl
    · exact .inr ⟨f, _, by simp [formen, Oppgjoer.begrens]; rfl⟩
  unfold formene
  simp only [Option.isSome_some]
  split
  · rw [foerst_hvisJa]; split <;> exact key ..
  · exact key ..

/-- **Ber BH om tilbud, er standpunktet som står først, aldri at oppgjørsformen TE krever, gjelder** (OV-U115 punkt 5a, KA-U71 og 81 A). For det tilfellet at det ikke fører fram, kan de si at den gjelder. -/
theorem tilbud_uten_godtakelse (s : Slag) (u : Utfylling) (p : Kravpost) (x : Utfylt) (f : Form) (hp : p.oppgjoer = .form f) (h : x.kanSendes fasit s u p = true) (hb : x.berOmTilbud = true) :
    (x.resten.tilfeller p.oppgjoer).foerst.formI ≠ some f := by
  simp only [Utfylt.kanSendes, Bool.and_eq_true, hb, Bool.not_true, Bool.false_or] at h
  have h1 : x.resten.avslaarFormen p = true := by simpa [fasit] using h.1.2.2
  cases hr : x.resten with
  | dager b e => simp [hr, Rest.avslaarFormen] at h1
  | beloep m d => simp [hr, Rest.avslaarFormen] at h1
  | form m m' g i =>
    have h2 := h.1.1.1.1.1.1
    simp only [hr, Rest.avslaarFormen, hp, decide_eq_true_eq] at h1
    simp only [hr, Rest.stemmer, hp, Bool.and_eq_true] at h2
    have h3 := h2.2
    rw [hp]
    cases m <;> cases m' <;> rcases g with _ | (_ | _ | _) <;> rcases i with _ | (_ | _ | _) <;> cases f <;> simp [formen] at h1 h3 <;>
      simp [Rest.tilfeller, formene, hvisJa, Tilfeller.foerst, formen, Oppgjoer.begrens, Oppgjoer.formI]

/-- **Krever TE justerte enhetspriser, har innsigelsen etter 34.3.3 alltid begrensningen den gjelder** (OV-U115 punkt 23, VS-U158 og RS-31): Fører den fram, og avslaget og en annen oppgjørsform ikke gjør det, justeres enhetsprisene bare slik BH måtte
forstå. Det gjelder også når de ber om tilbud. -/
theorem begrensningen_er_med (s : Slag) (u : Utfylling) (p : Kravpost) (x : Utfylt) (m : Option (List Varsel)) (mot : List Varsel) (g h : Option Form) (hr : x.resten = .form m (some mot) g h)
    (hp : p.oppgjoer = .form .justerteEnhetspriser) (hk : x.kanSendes fasit s u p = true) : (.begrenset .justerteEnhetspriser [.p34_3_3]) ∈ (x.resten.tilfeller p.oppgjoer).liste := by
  simp only [Utfylt.kanSendes, Bool.and_eq_true] at hk
  have h1 := hk.1.1.1.1.1.1
  simp only [hr, Rest.stemmer, fasit, hp, Bool.and_eq_true] at h1
  have h3 := h1.1.2
  rw [hr, hp]
  cases m <;> rcases g with _ | (_ | _ | _) <;> rcases h with _ | (_ | _ | _) <;> simp at h3 <;>
    simp [Rest.tilfeller, formene, hvisJa, Tilfeller.liste, formen, Oppgjoer.begrens]

end HeleBrev
