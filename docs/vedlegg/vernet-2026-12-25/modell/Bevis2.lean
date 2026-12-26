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
  ∃ o om vs g k0 tr hv, b.innhold = .te o om vs g ∧ om.hent s = some (.krever k0 tr hv) ∧ lest k0 = lest k
/-- BH svarer på kravet `k` i brevet, og `sv` er leddene det gir. -/
def Brev.svarerI (b : Brev) (s : Slag) (k : Krav) (sv : Svar) : Prop :=
  ∃ t om vs g u, b.innhold = .bh t om vs g ∧ om.hent s = some u ∧ sv = leddene fasit s u k
def Brev.godtarI (b : Brev) (s : Slag) : Prop :=
  ∃ o om vs g, b.innhold = .te o om vs g ∧ om.hent s = some .godtar

/-- Leddene avhenger ikke av hvilke varsler kravpostene bygger på. -/
theorem leddene_lest (R : Regler) (s : Slag) (u : Utfylling) (k k' : Krav) (h : lest k = lest k') : leddene R s u k = leddene R s u k' := by
  unfold leddene
  generalize u.poster = l
  induction k generalizing k' l with
  | nil => cases k' <;> simp_all [lest]
  | cons p k ih =>
    cases k' with
    | nil => simp [lest] at h
    | cons q k' =>
      simp only [lest, List.map_cons, List.cons.injEq, Prod.mk.injEq] at h
      cases l with
      | nil => rfl
      | cons x l => simp only [List.zipWith_cons_cons, h.1.2, ih k' h.2]

/-- Kravet står i et brev fra TE, svaret i et senere brev fra BH, og godtakelsen i et enda senere brev fra TE. -/
def Opphav (bs : List Brev) (s : Slag) (x : Spor) : Prop :=
  (∀ k, x.krav = some k → ∃ l b m, bs = l ++ b :: m ∧ b.kreverI s k ∧
    ∀ sv, x.svar = some sv → ∃ m1 b' m2, m = m1 ++ b' :: m2 ∧ b'.svarerI s k sv ∧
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

theorem svar_gyldig {K : Kjerne} {s : Slag} {u : Utfylling} (h : svaretKanSendes fasit K s u = true) :
    ∃ k, (K.spor.hent s).krav = some k ∧ alleLedd (Utfylt.kanSendes fasit s u) k u.poster = true := by
  simp only [svaretKanSendes, Bool.and_eq_true] at h
  have h := h.1.1.1
  cases h1 : (K.spor.hent s).krav <;> simp_all

/-- Saken slik den er etter det TE sier om forholdet i brevet. -/
def Kjerne.etterForholdet (K : Kjerne) (o : Option OmForholdet) : Kjerne :=
  { K with forhold := K.forhold.etterTe o, spor := .lag (sporEtterForholdet fasit K o) }

/-- Hva som skal til for at et brev fra TE er gyldig. -/
structure GyldigTe (K : Kjerne) (b : Brev) (o : Option OmForholdet) (om : Begge (Option Handling)) (vs : List (Punkt × Nat)) (g : List Sted) : Prop where
  aapen : erStengt fasit K = false ∨ b.retterBareDatoer = true
  sierNoe : b.sierNoe = true
  begynt : K.begynt = true ∨ ∃ p, o = some (.paaberoper p)
  forholdet : o.all (forholdetKanSendes fasit K) = true
  handlingene : ∀ s, (om.hent s).all (handlingenKanSendes fasit (K.etterForholdet o) s) = true
  svarene : svarerPaaKanStemme fasit K g = true
  varslene : vs.all (egetVarselKanSendes fasit b om) = true
  datoene : datoeneKanStemme fasit K (K.forhold.etterTe o).paaberopt o om g b = true
  korrigeringen : b.korrigererForSeg = true

theorem gyldig_te_iff {K : Kjerne} {b : Brev} {o om vs g} (hi : b.innhold = .te o om vs g) : gyldig fasit K b = true ↔ GyldigTe K b o om vs g := by
  have e : gyldig fasit K b = ((!erStengt fasit K || b.retterBareDatoer) && (b.sierNoe &&
      ((K.begynt || false || (match (generalizing := false) o with | some (.paaberoper _) => true | _ => false)) && o.all (forholdetKanSendes fasit K) &&
      [Slag.vederlag, .frist].all (fun s => (om.hent s).all (handlingenKanSendes fasit (K.etterForholdet o) s)) &&
      svarerPaaKanStemme fasit K g && vs.all (egetVarselKanSendes fasit b om) &&
      datoeneKanStemme fasit K (K.forhold.etterTe o).paaberopt o om g b && b.korrigererForSeg))) := by
    simp only [gyldig, hi]; rfl
  rw [e]
  simp only [Bool.and_eq_true, Bool.or_eq_true, Bool.not_eq_true', Bool.or_false]
  constructor
  · rintro ⟨h0, hn, ⟨⟨⟨⟨⟨h1, h2⟩, h3⟩, h4⟩, h5⟩, h6⟩, h8⟩
    refine ⟨h0, hn, h1.imp_right ?_, h2, fun s => List.all_eq_true.1 h3 s (by cases s <;> simp), h4, h5, h6, h8⟩
    intro h; split at h
    · exact ⟨_, rfl⟩
    · simp at h
  · rintro ⟨h0, hn, h1, h2, h3, h4, h5, h6, h8⟩
    refine ⟨h0, hn, ⟨⟨⟨⟨⟨h1.imp_right ?_, h2⟩, List.all_eq_true.2 fun s _ => h3 s⟩, h4⟩, h5⟩, h6⟩, h8⟩
    rintro ⟨p, rfl⟩; rfl

/-- Hva som skal til for at et brev fra BH er gyldig. -/
structure GyldigBh (K : Kjerne) (b : Brev) (t : Option (Tilfeller Standpunkt)) (om : Begge (Option Utfylling)) (vs : List (Varsel × Bool)) : Prop where
  aapen : erStengt fasit K = false
  sierNoe : b.sierNoe = true
  begynt : K.begynt = true
  forholdet : t.all (svaretOmForholdetKanSendes fasit K) = true
  svarene : ∀ s, (om.hent s).all (svaretKanSendes fasit K s) = true
  varslene : vs.all (fun (v, i) => varseletKanBesvares fasit K v i) = true
  ettSvar : ulike (·.1) vs = true
  datoene : datoeneFraBhKanStemme fasit om b = true

/-- Viser BH ikke til noe dokument, oppgir de ingen datoer. -/
theorem uten_dokumenter {om : Begge (Option Utfylling)} {b : Brev} (hd : b.datoer = []) (h : ∀ u, om.frist = some u → u.svaretForSent = []) : datoeneFraBhKanStemme fasit om b = true := by
  have e : spurtIDokument om = [] := by
    unfold spurtIDokument
    cases hu : om.frist with
    | none => rfl
    | some u => simp [h u hu]
  simp [datoeneFraBhKanStemme, hd, e, ulike]

theorem gyldig_bh_iff {K : Kjerne} {b : Brev} {t om vs g} (hi : b.innhold = .bh t om vs g) : gyldig fasit K b = true ↔ GyldigBh K b t om vs := by
  have e : gyldig fasit K b = ((!erStengt fasit K || b.retterBareDatoer) && (b.sierNoe && (K.begynt && t.all (svaretOmForholdetKanSendes fasit K) &&
      [Slag.vederlag, .frist].all (fun s => (om.hent s).all (svaretKanSendes fasit K s)) &&
      vs.all (fun (v, i) => varseletKanBesvares fasit K v i) && ulike (·.1) vs && datoeneFraBhKanStemme fasit om b))) := by
    simp only [gyldig, hi]; rfl
  have er : b.retterBareDatoer = false := by simp [Brev.retterBareDatoer, hi]
  rw [e, er]
  simp only [Bool.and_eq_true, Bool.or_false, Bool.not_eq_true', List.isEmpty_iff]
  constructor
  · rintro ⟨h0, hn, ⟨⟨⟨⟨h1, h2⟩, h3⟩, h4⟩, h5⟩, h6⟩
    exact ⟨h0, hn, h1, h2, fun s => List.all_eq_true.1 h3 s (by cases s <;> simp), h4, h5, h6⟩
  · rintro ⟨h0, hn, h1, h2, h3, h4, h5, h6⟩
    exact ⟨h0, hn, ⟨⟨⟨⟨h1, h2⟩, List.all_eq_true.2 fun s _ => h3 s⟩, h4⟩, h5⟩, h6⟩

/-- Det et gyldig brev fra TE krever av handlingen. -/
theorem gyldig_te {K : Kjerne} {b : Brev} {o om vs g} (hi : b.innhold = .te o om vs g) (h : gyldig fasit K b = true) (s : Slag)
    (a : Handling) (ha : om.hent s = some a) : handlingenKanSendes fasit (K.etterForholdet o) s a = true := by
  simpa [ha] using ((gyldig_te_iff hi).1 h).handlingene s

theorem gyldig_bh {K : Kjerne} {b : Brev} {t om vs g} (hi : b.innhold = .bh t om vs g) (h : gyldig fasit K b = true) (s : Slag)
    (u : Utfylling) (ha : om.hent s = some u) : svaretKanSendes fasit K s u = true := by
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
        refine ⟨fun k' hk' => ?_, by simp [Spor.etterBh, hk], by simp [Spor.etterBh, hk]⟩
        have : k' = k := by simpa [Spor.etterBh, hk] using hk'.symm
        subst this
        refine ⟨l, c, m ++ [b], by simp [e], hc, fun sv' hv' => ?_⟩
        have : sv' = leddene fasit s sv k' := by simpa [Spor.etterBh, hk] using hv'.symm
        exact ⟨m, b, [], rfl, ⟨t, om, vs, g, sv, hi, ho, this⟩, by simp [Spor.etterBh, fasit]⟩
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
        | krever k tr hv0 =>
          refine ⟨fun k' hk' => ?_, by simp [Spor.etterTe, fasit], by simp [Spor.etterTe, fasit]⟩
          have : k = k' := by simpa [Spor.etterTe, fasit] using hk'
          exact ⟨x.brevene, b, [], rfl, ⟨o, om, vs, g, k, tr, hv0, hi, ho, by rw [this]⟩, by simp [Spor.etterTe, fasit]⟩
        | godtar =>
          obtain ⟨k, sv, hk, hs⟩ := godtar_gyldig (hv _ ho)
          simp only [hh] at hk hs
          refine ⟨fun k' hk' => ?_, by simp [Spor.etterTe, hk], by simp [Spor.etterTe, hs]⟩
          obtain ⟨l, c, m, e, hc, hr⟩ := hy.1 k' hk'
          refine ⟨l, c, m ++ [b], by simp [e], hc, fun sv' hv' => ?_⟩
          obtain ⟨m1, b', m2, e', hb', -⟩ := hr sv' hv'
          exact ⟨m1, b', m2 ++ [b], by simp [e'], hb', fun _ => ⟨b, by simp, o, om, vs, g, hi, ho⟩⟩
        | viserTil ws og =>
          refine ⟨fun k' hk' => ?_, fun hn => ?_, fun hn => ?_⟩
          · obtain ⟨k0, hk0, rfl⟩ : ∃ k0, z.krav = some k0 ∧ k0.map (byttVarsel ws) = k' := by
              simpa [Spor.etterTe, fasit] using hk'
            obtain ⟨l, c, m, e, hc, hr⟩ := (hy.lengre b).1 k0 hk0
            obtain ⟨o', om', vs', g', k1, tr, hv0, h1, h2, h3⟩ := hc
            refine ⟨l, c, m, e, ⟨o', om', vs', g', k1, tr, hv0, h1, h2, by rw [h3, lest_bytt]⟩, fun sv hv' => ?_⟩
            obtain ⟨m1, b', m2, e', ⟨t, om2, vs2, g2, u, i1, i2, i3⟩, hg'⟩ := hr sv (by simpa [Spor.etterTe, fasit] using hv')
            exact ⟨m1, b', m2, e', ⟨t, om2, vs2, g2, u, i1, i2, by rw [i3, leddene_lest fasit s u _ _ (lest_bytt ws k0)]⟩,
              by simpa [Spor.etterTe, fasit] using hg'⟩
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
    ∃ l b m b' n k sv, (kjoer fasit h ar).brevene = l ++ b :: (m ++ b' :: n) ∧ b.kreverI s k ∧ b'.svarerI s k sv ∧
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

/-! ## H8: tallene i svaret -/

theorem ikkeMer_selv (o : Oppgjoer) : ikkeMer o o = true := by simp [ikkeMer]

theorem alle_foerst {α : Type} (f : α → Bool) (t : Tilfeller α) (h : t.alle f = true) : f t.foerst = true := by
  cases t with
  | alltid a => exact h
  | hvis i a nei => simp only [Tilfeller.alle, Bool.and_eq_true] at h; exact h.1

/-- Intet ledd er bedre for TE enn noe av de neste, og ingen er bedre enn kravet (P15, 76 D punkt 6). -/
def tallStemmer (p : Kravpost) (l : Ledd) : Bool :=
  (l.svar.hver fun _ a nei => nei.alle (ikkeMer a)) && l.svar.alle (ikkeMer · p.oppgjoer)

/-- Tallene i rekkefølgen de står. -/
def Tilfeller.liste {α : Type} : Tilfeller α → List α
  | .alltid a => [a]
  | .hvis _ a nei => a :: nei.liste

theorem alle_liste {α : Type} (f : α → Bool) (t : Tilfeller α) : t.alle f = true ↔ ∀ a ∈ t.liste, f a = true := by
  induction t with
  | alltid a => simp [Tilfeller.alle, Tilfeller.liste]
  | hvis i a nei ih => simp [Tilfeller.alle, Tilfeller.liste, ih]

theorem liste_faller (t : Tilfeller Oppgjoer) (h : (t.hver fun _ a nei => nei.alle (ikkeMer a)) = true) :
    t.liste.Pairwise fun a b => ikkeMer a b = true := by
  induction t with
  | alltid a => simp [Tilfeller.liste]
  | hvis i a nei ih =>
    simp only [Tilfeller.hver, Bool.and_eq_true] at h
    exact .cons ((alle_liste _ _).1 h.1) (ih h.2)

theorem alleLedd_leddene (s : Slag) (u : Utfylling) : ∀ (k : Krav) (l : List Utfylt), alleLedd (Utfylt.kanSendes fasit s u) k l = true →
    alleLedd tallStemmer k (List.zipWith (fun p x => ({ svar := x.ledd fasit s p.oppgjoer u, berOmTilbud := x.berOmTilbud, merknad := x.merknad } : Ledd)) k l) = true
  | [], [], _ => rfl
  | p :: k, x :: l, h => by
    simp only [alleLedd, Bool.and_eq_true] at h
    simp only [List.zipWith_cons_cons, alleLedd, Bool.and_eq_true]
    refine ⟨?_, alleLedd_leddene s u k l h.2⟩
    have h1 := h.1
    simp only [Utfylt.kanSendes, Bool.and_eq_true] at h1
    obtain ⟨⟨⟨⟨-, h1⟩, h2⟩, -⟩, -⟩ := h1
    simp only [tallStemmer, Bool.and_eq_true]
    exact ⟨by simpa [fasit] using h1, by simpa [fasit] using h2⟩
  | [], _ :: _, h => by simp [alleLedd] at h
  | _ :: _, [], h => by simp [alleLedd] at h

theorem alleLedd_bytt (ws) : ∀ (k : Krav) (sv : Svar), alleLedd tallStemmer k sv = true → alleLedd tallStemmer (k.map (byttVarsel ws)) sv = true
  | [], [], _ => rfl
  | p :: k, t :: sv, h => by
    simp only [alleLedd, Bool.and_eq_true, List.map_cons] at h ⊢
    exact ⟨by simpa [tallStemmer, (byttVarsel_likt ws p).2] using h.1, alleLedd_bytt ws k sv h.2⟩
  | [], _ :: _, h => by simp [alleLedd] at h
  | _ :: _, [], h => by simp [alleLedd] at h

/-- **Ingen av tallene i svaret er bedre for TE enn det neste, eller enn kravet** (P15 og 76 D punkt 6). Det gjelder hvert svar som står, etter hvert forløp. -/
theorem H8 (h : List Hendelse) (s : Slag) : ∀ k sv, ((kjoer fasit h ar).kjerne.spor.hent s).krav = some k →
    ((kjoer fasit h ar).kjerne.spor.hent s).svar = some sv → alleLedd tallStemmer k sv = true := by
  refine alltid_etter (P := fun x => ∀ k sv, (x.kjerne.spor.hent s).krav = some k → (x.kjerne.spor.hent s).svar = some sv →
    alleLedd tallStemmer k sv = true) ?_ h (nySak ar) (by cases s <;> simp [Begge.hent, nySak])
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
      | some u =>
        obtain ⟨k, hk, hl⟩ := svar_gyldig (gyldig_bh hi hg s u ho)
        intro k' sv' hk' hs'
        have e1 : k = k' := by simpa [Spor.etterBh, hk] using hk'
        have e2 : leddene fasit s u k = sv' := by simpa [Spor.etterBh, hk] using hs'
        subst e1; subst e2
        exact alleLedd_leddene s u k u.poster hl
    | te o om vs g =>
      simp only
      have hy : ∀ k sv, (if fallerBort o then {} else x.kjerne.spor.hent s : Spor).krav = some k →
          (if fallerBort o then {} else x.kjerne.spor.hent s : Spor).svar = some sv → alleLedd tallStemmer k sv = true := by
        split
        · simp
        · exact hx
      generalize (if fallerBort o then {} else x.kjerne.spor.hent s) = z at hy ⊢
      cases ho : om.hent s with
      | none => exact hy
      | some a =>
        cases a with
        | krever k tr hv => simp [Spor.etterTe, fasit]
        | trekker => simp [Spor.etterTe]
        | godtar => exact hy
        | viserTil ws og =>
          intro k' sv' hk' hs'
          obtain ⟨k0, hk0, rfl⟩ : ∃ k0, z.krav = some k0 ∧ k0.map (byttVarsel ws) = k' := by simpa [Spor.etterTe, fasit] using hk'
          exact alleLedd_bytt ws k0 sv' (hy k0 sv' hk0 (by simpa [Spor.etterTe, fasit] using hs'))

/-- For dager og beløp: Står `a` foran `b` i svaret på en frist på `n` dager, er `a ≤ b ≤ n`. -/
theorem H8_tall (p : Kravpost) (l : Ledd) (n a b : Nat) (h : tallStemmer p l = true) (hp : p.oppgjoer = .sum n) (h1 h2 h3 : List Oppgjoer)
    (hl : l.svar.liste = h1 ++ .sum a :: h2 ++ .sum b :: h3) : a ≤ b ∧ b ≤ n := by
  simp only [tallStemmer, Bool.and_eq_true] at h
  have f := liste_faller _ h.1
  have g := (alle_liste _ _).1 h.2 (.sum b) (by simp [hl])
  rw [hl, List.append_assoc, List.pairwise_append] at f
  have f := (List.pairwise_cons.1 f.2.1).1 (.sum b) (by simp)
  exact ⟨by simpa [ikkeMer, Oppgjoer.erSum, Oppgjoer.tall] using f, by simpa [ikkeMer, Oppgjoer.erSum, Oppgjoer.tall, hp] using g⟩

/-- Er det sammenfall om kravposten, er det tallet når alle innsigelsene fører fram, og BH ber ikke om tilbud. -/
theorem ledd_sammenfall {p : Kravpost} {l : Ledd} {x : Navn × Oppgjoer} (h : l.sammenfall fasit p = some x) :
    x = (p.navn, l.svar.foerst) ∧ l.berOmTilbud = false := by
  cases hb : l.berOmTilbud <;> simp [Ledd.sammenfall, fasit, hb] at h
  exact ⟨h.symm, rfl⟩

theorem zip_innenfor : ∀ (k : Krav) (sv : Svar), alleLedd tallStemmer k sv = true →
    ∀ x ∈ (List.zipWith (Ledd.sammenfall fasit) k sv).filterMap id, ∃ p ∈ k, p.navn = x.1 ∧ ikkeMer x.2 p.oppgjoer = true
  | [], _, _, _, hx => by simp at hx
  | _ :: _, [], _, _, hx => by simp at hx
  | p :: k, t :: sv, h, x, hx => by
    simp only [alleLedd, Bool.and_eq_true] at h
    obtain ⟨y, hy, hx⟩ := List.mem_filterMap.1 hx
    simp only [id] at hx; subst hx
    rcases List.mem_cons.1 (by simpa using hy) with hx | hx
    · rw [(ledd_sammenfall hx.symm).1]; exact ⟨p, List.mem_cons_self _ _, rfl, alle_foerst _ _ (Bool.and_eq_true _ _ ▸ h.1).2⟩
    · obtain ⟨q, hq, h1, h2⟩ := zip_innenfor k sv h.2 x (List.mem_filterMap.2 ⟨_, hx, rfl⟩)
      exact ⟨q, List.mem_cons_of_mem _ hq, h1, h2⟩

/-- Det er aldri sammenfall om mer enn det TE krever i kravet som står. -/
theorem H8_sammenfallet (h : List Hendelse) (s : Slag) (e) (he : ((kjoer fasit h ar).kjerne.spor.hent s).sammenfall fasit = some e) :
    ∃ k, ((kjoer fasit h ar).kjerne.spor.hent s).krav = some k ∧ ∀ x ∈ e, ∃ p ∈ k, p.navn = x.1 ∧ ikkeMer x.2 p.oppgjoer = true := by
  have hi := H8 ar h s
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
