import Modell

/-! # H1–H5, H9, H10 og H12

Alle setningene gjelder med reglene i `fasit`, for alle forløp uansett lengde. -/

namespace HeleBrev

variable (ar : Arv)

@[simp] theorem hent_lag {α : Type} (f : Slag → α) (s : Slag) : (Begge.lag f).hent s = f s := by cases s <;> rfl

theorem steg_brev (s : Sak) (b : Brev) : steg fasit s (.brev b) =
    if gyldig fasit s.kjerne b then ⟨virkning fasit s.kjerne b, s.brevene ++ [b], s.dokumentene⟩ else s := rfl

theorem steg_ordre (s : Sak) (o : Ordre) : steg fasit s (.ordre o) =
    if ordrenKanGis fasit s.kjerne o then { s with kjerne := medOrdre fasit s.kjerne o } else s := rfl

/-- Holder `P` for saken og etter hver hendelse, holder den etter hele forløpet. -/
theorem alltid_etter {P : Sak → Prop} (hP : ∀ s h, P s → P (steg fasit s h)) (h : List Hendelse) (s : Sak) (hs : P s) :
    P (kjoerFra fasit s h) := by
  induction h generalizing s with
  | nil => exact hs
  | cons x xs ih => exact ih _ (hP s x hs)

/-! ## H1 -/

def Hendelse.erDokument : Hendelse → Bool
  | .dokument _ => true
  | _ => false

/-- Følger av definisjonen. -/
theorem H1_dokument (s : Sak) (d : Brev) : (steg fasit s (.dokument d)).kjerne = s.kjerne := rfl

theorem steg_kjerne (s s' : Sak) (h : Hendelse) (hk : s.kjerne = s'.kjerne) :
    (steg fasit s h).kjerne = (steg fasit s' h).kjerne := by
  cases h with
  | brev b => rw [steg_brev, steg_brev, hk]; split <;> simp [hk]
  | dokument d => exact hk
  | ordre o => rw [steg_ordre, steg_ordre, hk]; split <;> simp [hk]

/-- Utfallet er det samme uten dokumentene. -/
theorem H1 (h : List Hendelse) (s s' : Sak) (hk : s.kjerne = s'.kjerne) :
    (kjoerFra fasit s h).kjerne = (kjoerFra fasit s' (h.filter (!·.erDokument))).kjerne := by
  induction h generalizing s s' with
  | nil => exact hk
  | cons x xs ih =>
    cases x with
    | dokument d => exact ih _ _ hk
    | brev b => exact ih _ _ (steg_kjerne _ _ _ hk)
    | ordre o => exact ih _ _ (steg_kjerne _ _ _ hk)

/-- Når og i hvilken rekkefølge dokumentene legges til, betyr ikke noe. -/
theorem H1_rekkefoelgen (h h' : List Hendelse) (hh : h.filter (!·.erDokument) = h'.filter (!·.erDokument)) :
    (kjoer fasit h ar).kjerne = (kjoer fasit h' ar).kjerne := by
  unfold kjoer; rw [H1 h _ _ rfl, H1 h' _ _ rfl, hh]

/-- Unntaket: Endringsordren på papir gir den samme fristen som en fra løsningen. -/
theorem H1_papir (s : Sak) (d : List (Navn × Nat)) :
    fristen fasit (steg fasit s (.ordre ⟨true, d⟩)).kjerne = fristen fasit (steg fasit s (.ordre ⟨false, d⟩)).kjerne := by
  have h : ordrenKanGis fasit s.kjerne ⟨true, d⟩ = ordrenKanGis fasit s.kjerne ⟨false, d⟩ := by simp [ordrenKanGis, fasit]
  rw [steg_ordre, steg_ordre, h]; split <;> rfl

/-- Den er ikke et svar i saken: Forholdet, kravene og svarene er som før (P7). Følger av definisjonen. -/
theorem papirordren_er_ikke_svar (s : Sak) (d : List (Navn × Nat)) :
    (steg fasit s (.ordre ⟨true, d⟩)).kjerne.forhold = s.kjerne.forhold ∧
    ∀ x, (steg fasit s (.ordre ⟨true, d⟩)).kjerne.utfall fasit x = s.kjerne.utfall fasit x := by
  rw [steg_ordre]; split
  · exact ⟨by simp [medOrdre, fasit], fun x => by simp [medOrdre, fasit, Kjerne.utfall, Kjerne.avklart]⟩
  · exact ⟨rfl, fun _ => rfl⟩

/-- Et brev som avvises, endrer ingenting. Følger av definisjonen. -/
theorem ugyldig_endrer_ingenting (s : Sak) (b : Brev) (h : gyldig fasit s.kjerne b = false) : steg fasit s (.brev b) = s := by
  rw [steg_brev]; simp [h]

/-! ## Hvert brev virker på sporet for seg -/

/-- Sporet etter brevet, lest av sporet og det brevet sier om det. -/
def Spor.etter (x : Spor) (b : Brev) (s : Slag) : Spor :=
  match b.innhold with
  | .te o om _ _ => (if fallerBort o then {} else x).etterTe fasit (om.hent s)
  | .bh _ om _ _ => x.etterBh fasit s (om.hent s)

theorem virkning_spor (K : Kjerne) (b : Brev) (s : Slag) :
    (virkning fasit K b).spor.hent s = (K.spor.hent s).etter b s := by
  unfold virkning Spor.etter
  cases b.innhold <;> simp [sporEtterForholdet, fasit]

theorem ordre_spor (K : Kjerne) (o : Option Ordre) : ({ K with ordre := o } : Kjerne).spor = K.spor := rfl

/-! ## H4 -/

/-- Sier to brev det samme om forholdet og om `s`, virker de likt på `s`, uansett hva de sier om det andre. -/
theorem H4_te (K : Kjerne) (b b' : Brev) (s : Slag) (o om om' vs vs' g g')
    (h : b.innhold = .te o om vs g) (h' : b'.innhold = .te o om' vs' g') (hs : om.hent s = om'.hent s) :
    (virkning fasit K b).utfall fasit s = (virkning fasit K b').utfall fasit s := by
  have e : (virkning fasit K b).spor.hent s = (virkning fasit K b').spor.hent s := by
    simp [virkning_spor, Spor.etter, h, h', hs]
  have f : (virkning fasit K b).forhold = (virkning fasit K b').forhold := by simp [virkning, h, h']
  simp [Kjerne.utfall, Kjerne.avklart, e, f]

theorem H4_bh (K : Kjerne) (b b' : Brev) (s : Slag) (t om om' vs vs' g g')
    (h : b.innhold = .bh t om vs g) (h' : b'.innhold = .bh t om' vs' g') (hs : om.hent s = om'.hent s) :
    (virkning fasit K b).utfall fasit s = (virkning fasit K b').utfall fasit s := by
  have e : (virkning fasit K b).spor.hent s = (virkning fasit K b').spor.hent s := by
    simp [virkning_spor, Spor.etter, h, h', hs]
  have f : (virkning fasit K b).forhold = (virkning fasit K b').forhold := by simp [virkning, h, h']
  simp [Kjerne.utfall, Kjerne.avklart, e, f]

/-- Et svar som ikke nevner `s` eller forholdet, endrer ikke utfallet for `s`. -/
theorem H4_uendret (K : Kjerne) (b : Brev) (s : Slag) (om vs g) (h : b.innhold = .bh none om vs g) (hs : om.hent s = none) :
    (virkning fasit K b).utfall fasit s = K.utfall fasit s := by
  have e : (virkning fasit K b).spor.hent s = K.spor.hent s := by simp [virkning_spor, Spor.etter, h, hs, Spor.etterBh]
  have f : (virkning fasit K b).forhold = K.forhold := by simp [virkning, h, Forhold.etterBh]
  simp [Kjerne.utfall, Kjerne.avklart, e, f]

/-- Svaret på forholdet endrer bare om sammenfallet er betinget. -/
theorem H4_forholdet (K : Kjerne) (b : Brev) (s : Slag) (t om vs g) (h : b.innhold = .bh t om vs g) (hs : om.hent s = none) :
    (virkning fasit K b).spor.hent s = K.spor.hent s := by simp [virkning_spor, Spor.etter, h, hs, Spor.etterBh]

/-! ## H5 -/

/-- Et brev fra BH endrer ikke kravet, og gjør det ikke godtatt. -/
theorem H5_byggherren (K : Kjerne) (b : Brev) (s : Slag) (t om vs g) (h : b.innhold = .bh t om vs g) :
    ((virkning fasit K b).spor.hent s).krav = (K.spor.hent s).krav ∧
    (((virkning fasit K b).spor.hent s).godtatt = true → (K.spor.hent s).godtatt = true) := by
  simp only [virkning_spor, Spor.etter, h]
  cases om.hent s <;> simp [Spor.etterBh, fasit]

/-- Etter et brev fra TE er svaret det samme, eller borte fordi kravet er nytt, trukket eller falt bort. -/
theorem H5_totalentreprenoeren (K : Kjerne) (b : Brev) (s : Slag) (o om vs g) (h : b.innhold = .te o om vs g) :
    ((virkning fasit K b).spor.hent s).svar = (K.spor.hent s).svar ∨
    (((virkning fasit K b).spor.hent s).svar = none ∧
      (fallerBort o = true ∨ om.hent s = some .trekker ∨ ∃ k tr hv, om.hent s = some (.krever k tr hv))) := by
  simp only [virkning_spor, Spor.etter, h]
  cases hf : fallerBort o <;> cases ho : om.hent s with
  | none => simp [Spor.etterTe]
  | some x => cases x <;> simp [Spor.etterTe, fasit]

/-- Et brev som er sendt, blir stående. -/
theorem H5_brevene (h : List Hendelse) (s : Sak) : ∃ l, (kjoerFra fasit s h).brevene = s.brevene ++ l := by
  refine alltid_etter (P := fun x => ∃ l, x.brevene = s.brevene ++ l) ?_ h s ⟨[], by simp⟩
  rintro x y ⟨l, hl⟩
  cases y with
  | brev b => rw [steg_brev]; split
              · exact ⟨l ++ [b], by simp [hl]⟩
              · exact ⟨l, hl⟩
  | dokument d => exact ⟨l, hl⟩
  | ordre o => rw [steg_ordre]; split <;> exact ⟨l, hl⟩

/-! ## H3 -/

/-- Et nytt krav er ubesvart, også når det er uendret eller stemmer med det BH alt har svart (KA-U90). -/
theorem H3 (K : Kjerne) (b : Brev) (s : Slag) (o om vs g k tr hv) (h : b.innhold = .te o om vs g)
    (hs : om.hent s = some (.krever k tr hv)) :
    (virkning fasit K b).spor.hent s = { krav := some k } ∧ ((virkning fasit K b).utfall fasit s).sammenfall = none := by
  have e : (virkning fasit K b).spor.hent s = { krav := some k } := by
    rw [virkning_spor]; simp [Spor.etter, h, hs, Spor.etterTe, fasit]
  exact ⟨e, by simp [Kjerne.utfall, e, Spor.sammenfall]⟩

/-- Hendelsen er et brev fra BH med et svar på `s`. -/
def Hendelse.svarerPaa (s : Slag) : Hendelse → Bool
  | .brev ⟨_, _, .bh _ om _ _, _⟩ => (om.hent s).isSome
  | _ => false

/-- Det er ubesvart til BH svarer på det i et brev, uansett hva som ellers skjer. -/
theorem H3_til_svar (h : List Hendelse) (sak : Sak) (s : Slag) (h0 : (sak.kjerne.spor.hent s).svar = none)
    (hh : ∀ x ∈ h, x.svarerPaa s = false) :
    ((kjoerFra fasit sak h).kjerne.spor.hent s).svar = none ∧ ((kjoerFra fasit sak h).kjerne.utfall fasit s).sammenfall = none := by
  have : ((kjoerFra fasit sak h).kjerne.spor.hent s).svar = none := by
    induction h generalizing sak with
    | nil => exact h0
    | cons x xs ih =>
      refine ih (steg fasit sak x) ?_ (fun y hy => hh y (List.mem_cons_of_mem _ hy))
      have hx := hh x (List.mem_cons_self _ _)
      cases x with
      | dokument d => exact h0
      | ordre o => rw [steg_ordre]; split <;> exact h0
      | brev b =>
        rw [steg_brev]; split
        · obtain ⟨nr, dato, i, fg⟩ := b
          cases i with
          | te o om vs g =>
            rcases H5_totalentreprenoeren sak.kjerne ⟨nr, dato, .te o om vs g, fg⟩ s o om vs g rfl with h1 | h1
            · exact h1.trans h0
            · exact h1.1
          | bh t om vs g =>
            have hn : om.hent s = none := by simpa [Hendelse.svarerPaa] using hx
            simp [virkning_spor, Spor.etter, hn, Spor.etterBh, h0]
        · exact h0
  exact ⟨this, by simp only [Kjerne.utfall, Spor.sammenfall, this]; split <;> simp_all⟩

/-! ## H9 -/

def navnene (x : Spor) : List Navn := (x.krav.getD []).map (·.navn)

/-- Hendelsen er et brev der TE krever kravposten `n`. -/
def Hendelse.krever (s : Slag) (n : Navn) : Hendelse → Bool
  | .brev ⟨_, _, .te _ om _ _, _⟩ => match om.hent s with
    | some (.krever k _ _) => decide (n ∈ k.map (·.navn))
    | _ => false
  | _ => false

theorem byttVarsel_likt (vs : List (Navn × Varsel × Varsel)) (p : Kravpost) :
    (byttVarsel vs p).navn = p.navn ∧ (byttVarsel vs p).oppgjoer = p.oppgjoer := by
  exact ⟨rfl, rfl⟩

theorem navnene_bytt (vs : List (Navn × Varsel × Varsel)) (k : Krav) : (k.map (byttVarsel vs)).map (·.navn) = k.map (·.navn) := by
  simp [List.map_map, Function.comp_def, (byttVarsel_likt vs _).1]

/-- En kravpost som ikke står, kommer ikke tilbake uten at TE krever den i et brev. Det gjelder også når hele kravet er
trukket eller falt bort. -/
theorem H9 (h : List Hendelse) (sak : Sak) (s : Slag) (n : Navn) (h0 : n ∉ navnene (sak.kjerne.spor.hent s))
    (hh : ∀ x ∈ h, x.krever s n = false) : n ∉ navnene ((kjoerFra fasit sak h).kjerne.spor.hent s) := by
  induction h generalizing sak with
  | nil => exact h0
  | cons x xs ih =>
    refine ih (steg fasit sak x) ?_ (fun y hy => hh y (List.mem_cons_of_mem _ hy))
    have hx := hh x (List.mem_cons_self _ _)
    cases x with
    | dokument d => exact h0
    | ordre o => rw [steg_ordre]; split <;> exact h0
    | brev b =>
      rw [steg_brev]; split
      · obtain ⟨nr, dato, i, fg⟩ := b
        cases i with
        | bh t om vs g =>
          have := (H5_byggherren sak.kjerne ⟨nr, dato, .bh t om vs g, fg⟩ s t om vs g rfl).1
          simpa [navnene, this] using h0
        | te o om vs g =>
          simp only [virkning_spor, Spor.etter]
          have h1 : n ∉ navnene (if fallerBort o then {} else sak.kjerne.spor.hent s) := by
            split
            · simp [navnene]
            · exact h0
          generalize (if fallerBort o then {} else sak.kjerne.spor.hent s) = y at h1 ⊢
          cases ho : om.hent s with
          | none => simpa [Spor.etterTe] using h1
          | some a =>
            cases a with
            | krever k tr hv => simpa [Hendelse.krever, ho, Spor.etterTe, fasit, navnene] using hx
            | trekker => simp [Spor.etterTe, navnene]
            | godtar => simpa [Spor.etterTe, navnene] using h1
            | viserTil ws og =>
              have : navnene (y.etterTe fasit (some (.viserTil ws og))) = navnene y := by
                cases hk : y.krav <;> simp [Spor.etterTe, fasit, navnene, hk]
                exact fun a _ => (byttVarsel_likt ws a).1
              rw [this]; exact h1
      · exact h0

/-- En kravpost forsvinner bare når TE sier at den trekkes, eller når hele kravet trekkes eller faller bort. -/
theorem kravposten_forsvinner_ikke (K : Kjerne) (s : Slag) (k tr hv) (h : kravetKanSendes fasit K s k tr hv = true)
    (n : Navn) (hn : n ∈ navnene (K.spor.hent s)) : n ∈ tr ∨ n ∈ k.map (·.navn) := by
  simp only [kravetKanSendes, fasit, Bool.and_eq_true, List.all_eq_true, Bool.or_eq_true, Bool.not_true, Bool.false_or] at h
  obtain ⟨p, hp, rfl⟩ := List.mem_map.1 hn
  rcases h.1.1.1.2 p hp with h | h
  · exact .inl (by simpa using h)
  · obtain ⟨q, hq, he⟩ := List.any_eq_true.1 h
    exact .inr (List.mem_map.2 ⟨q, hq, by simpa using he⟩)

/-! ## H10 -/

def lest (k : Krav) : List (Navn × Oppgjoer) := k.map fun p => (p.navn, p.oppgjoer)

/-- Svaret på kravposten uten hvilke innsigelser det er: tallet når alle fører fram, om det er ingen, og om BH ber om tilbud. -/
def Ledd.lest (l : Ledd) : Oppgjoer × Bool × Bool := (l.svar.foerst, l.svar.innsigelser.isEmpty, l.berOmTilbud)

def lestSvar (sv : Svar) : List (Oppgjoer × Bool × Bool) := sv.map Ledd.lest

theorem godkjenner_lest (p : Kravpost) (l : Ledd) : l.godkjenner fasit p = decide (l.lest = (p.oppgjoer, true, false)) := by
  rw [Bool.eq_iff_iff]
  simp only [Ledd.godkjenner, Ledd.lest, fasit, Bool.true_or, Bool.and_true, Bool.and_eq_true, decide_eq_true_eq, Bool.not_eq_true', Prod.mk.injEq]
  cases l.svar <;> simp [Tilfeller.foerst, Tilfeller.innsigelser]

theorem stemmer_lest : ∀ (k : Krav) (sv : Svar), stemmer fasit k sv = decide (lestSvar sv = (HeleBrev.lest k).map fun x => (x.2, true, false))
  | [], [] => rfl
  | [], _ :: _ => by simp [stemmer, alleLedd, lestSvar, HeleBrev.lest]
  | _ :: _, [] => by simp [stemmer, alleLedd, lestSvar, HeleBrev.lest]
  | p :: k, t :: sv => by
    have ih := stemmer_lest k sv
    simp only [stemmer] at ih
    simp only [stemmer, alleLedd, ih, godkjenner_lest, lestSvar, HeleBrev.lest, List.map_cons, List.cons.injEq, Bool.decide_and]

theorem zip_lest : ∀ (k : Krav) (sv : Svar), (List.zipWith (Ledd.sammenfall fasit) k sv).filterMap id =
    (List.zipWith (fun (y : Navn × Oppgjoer) (t : Oppgjoer × Bool × Bool) => if t.2.2 then none else some (y.1, t.1))
      (HeleBrev.lest k) (lestSvar sv)).filterMap id
  | [], _ => by simp [HeleBrev.lest]
  | _ :: _, [] => by simp [lestSvar]
  | p :: k, t :: sv => by
    have ih := zip_lest k sv
    simp only [HeleBrev.lest, lestSvar] at ih
    simp only [HeleBrev.lest, lestSvar, List.map_cons, List.zipWith_cons_cons, List.filterMap_cons, ih]
    simp only [Ledd.sammenfall, Ledd.lest, fasit, Bool.true_and, if_true]

/-- Sporet uten varslene og hvilke innsigelser det er. -/
def Spor.lest (x : Spor) := (x.krav.map HeleBrev.lest, x.svar.map lestSvar, x.godtatt, x.harGodtatt)

theorem sammenfall_lest (x : Spor) : x.sammenfall fasit = match x.lest with
    | (some k, some sv, g, hg) =>
      if g || (decide (sv = k.map fun y => (y.2, true, false)) && !hg) then
        some ((List.zipWith (fun (y : Navn × Oppgjoer) (t : Oppgjoer × Bool × Bool) => if t.2.2 then none else some (y.1, t.1)) k sv).filterMap id)
      else none
    | _ => none := by
  obtain ⟨krav, svar, g, hg⟩ := x
  cases krav with
  | none => rfl
  | some k =>
    cases svar with
    | none => rfl
    | some sv =>
      simp only [Spor.sammenfall, Spor.fulltSamsvar, Spor.lest, Option.map_some', stemmer_lest, zip_lest]
      simp only [fasit, Bool.true_and]

/-- Utfallet leser ikke varslene: To krav med de samme navnene og beløpene gir det samme. -/
theorem sammenfall_uten_varsler (k k' : Krav) (sv : Option Svar) (g hg : Bool) (h : lest k = lest k') :
    (⟨some k, sv, g, hg⟩ : Spor).sammenfall fasit = (⟨some k', sv, g, hg⟩ : Spor).sammenfall fasit := by
  simp only [sammenfall_lest, Spor.lest, Option.map_some', h]

/-- TE påberoper, trekker eller godtar. Et kort brev om varselet eller datoen er ikke noe nytt om forholdet. -/
def nyttOmForholdet : Option OmForholdet → Bool
  | none | some (.viserTil _) | some (.korrigererDatoen _) => false
  | _ => true

/-- Et kort brev om varselet eller datoen påberopelsen bygger på, endrer ikke om forholdet er avklart, besvart, står eller er åpent. -/
theorem forholdet_uendret (f : Forhold) (o : Option OmForholdet) (h : nyttOmForholdet o = false) :
    (f.etterTe o).avklart fasit = f.avklart fasit ∧ (f.etterTe o).besvart = f.besvart ∧ (f.etterTe o).staar = f.staar ∧
    (f.etterTe o).aapent fasit = f.aapent fasit := by
  cases o with
  | none => exact ⟨rfl, rfl, rfl, rfl⟩
  | some a => cases a <;> simp [nyttOmForholdet] at h <;>
      cases hp : f.paaberopt <;> simp [Forhold.etterTe, Forhold.avklart, Forhold.staar, Forhold.aapent, hp]

/-- Et kort brev om et annet varsel endrer ikke utfallet, heller ikke når det også gjelder påberopelsen. -/
theorem H10 (K : Kjerne) (b : Brev) (s : Slag) (o om vs g ws og) (h : b.innhold = .te o om vs g)
    (ho : nyttOmForholdet o = false) (hs : om.hent s = some (.viserTil ws og)) : (virkning fasit K b).utfall fasit s = K.utfall fasit s := by
  have f : (virkning fasit K b).forhold.avklart fasit = K.forhold.avklart fasit := by
    simpa [virkning, h] using (forholdet_uendret K.forhold o ho).1
  have hf : fallerBort o = false := by
    cases o with
    | none => rfl
    | some a => cases a <;> simp [nyttOmForholdet] at ho <;> rfl
  have e : (virkning fasit K b).spor.hent s =
      { K.spor.hent s with krav := (K.spor.hent s).krav.map (·.map (byttVarsel ws)) } := by
    rw [virkning_spor]; simp [Spor.etter, h, hs, Spor.etterTe, fasit, hf]
  have l : ∀ k : Krav, lest (k.map (byttVarsel ws)) = lest k := by
    intro k; simp [lest, List.map_map, Function.comp_def, (byttVarsel_likt ws _).1, (byttVarsel_likt ws _).2]
  simp only [Kjerne.utfall, Kjerne.avklart, e, f]
  obtain ⟨krav, svar, godtatt, harGodtatt⟩ := K.spor.hent s
  cases krav with
  | none => rfl
  | some k =>
    have := sammenfall_uten_varsler _ _ svar godtatt harGodtatt (l k)
    have l' := l k
    simp only [lest] at l'
    simp only [Option.map_some'] 
    rw [this, l']

/-- Et kort brev om varselet påberopelsen bygger på, eller om datoen i den, endrer det heller ikke. Er påberopelsen besvart, er den det fortsatt (P11). -/
theorem H10_forholdet (K : Kjerne) (b : Brev) (s : Slag) (o om vs g) (h : b.innhold = .te o om vs g) (ho : nyttOmForholdet o = false)
    (hs : om.hent s = none) : (virkning fasit K b).utfall fasit s = K.utfall fasit s ∧
      (virkning fasit K b).forhold.avklart fasit = K.forhold.avklart fasit ∧ (virkning fasit K b).forhold.besvart = K.forhold.besvart := by
  have f : (virkning fasit K b).forhold.avklart fasit = K.forhold.avklart fasit := by
    simpa [virkning, h] using (forholdet_uendret K.forhold o ho).1
  have hf : fallerBort o = false := by
    cases o with
    | none => rfl
    | some a => cases a <;> simp [nyttOmForholdet] at ho <;> rfl
  have e : (virkning fasit K b).spor.hent s = K.spor.hent s := by
    rw [virkning_spor]; simp [Spor.etter, h, hs, Spor.etterTe, hf]
  exact ⟨by simp [Kjerne.utfall, Kjerne.avklart, e, f], f, by simpa [virkning, h] using (forholdet_uendret K.forhold o ho).2.1⟩

/-! ## H12 -/

inductive Lest | krever (k : List (Navn × Oppgjoer)) | trekker | godtar | viserTil

/-- Det TE sier, uten varslene. -/
def Handling.lest : Handling → Lest
  | .krever k _ _ => .krever (HeleBrev.lest k)
  | .trekker => .trekker
  | .godtar => .godtar
  | .viserTil _ _ => .viserTil

/-- **Kronene og dagene følger de samme reglene.** Er sporene like når vi ser bort fra varslene og hvilke innsigelser det er, og sier brevet
det samme om begge på samme måte, er de like etterpå også. Da er det krevd, godtatt og sammenfall om det samme. -/
theorem H12 (K : Kjerne) (b : Brev) (h : K.spor.vederlag.lest = K.spor.frist.lest)
    (hb : match b.innhold with
      | .te _ om _ _ => om.vederlag.map Handling.lest = om.frist.map Handling.lest
      | .bh _ om _ _ => om.vederlag.isSome = om.frist.isSome ∧ om.vederlag.map (fun u => (K.spor.hent .vederlag).krav.map (lestSvar ∘ leddene fasit .vederlag u)) =
          om.frist.map (fun u => (K.spor.hent .frist).krav.map (lestSvar ∘ leddene fasit .frist u))) :
    (virkning fasit K b).spor.vederlag.lest = (virkning fasit K b).spor.frist.lest ∧
    (virkning fasit K b).avklart fasit .vederlag = (virkning fasit K b).avklart fasit .frist := by
  have e : ((virkning fasit K b).spor.hent .vederlag).lest = ((virkning fasit K b).spor.hent .frist).lest := by
    rw [virkning_spor, virkning_spor]
    have h : (K.spor.hent .vederlag).lest = (K.spor.hent .frist).lest := h
    generalize K.spor.hent .vederlag = x at h hb ⊢
    generalize K.spor.hent .frist = y at h hb ⊢
    unfold Spor.etter
    cases hi : b.innhold with
    | te o om vs g =>
      simp only [hi] at hb ⊢
      have h' : (if fallerBort o then {} else x : Spor).lest = (if fallerBort o then {} else y : Spor).lest := by split <;> simp [h]
      generalize (if fallerBort o then {} else x : Spor) = x at h' ⊢
      generalize (if fallerBort o then {} else y : Spor) = y at h' ⊢
      obtain ⟨k1, s1, g1, i1⟩ := x
      obtain ⟨k2, s2, g2, i2⟩ := y
      simp only [Begge.hent]
      have l : ∀ ws (k : Krav), HeleBrev.lest (k.map (byttVarsel ws)) = HeleBrev.lest k := by
        intro ws k; simp [HeleBrev.lest, List.map_map, Function.comp_def, (byttVarsel_likt ws _).1, (byttVarsel_likt ws _).2]
      cases ha : om.vederlag <;> cases hc : om.frist <;> simp only [ha, hc, Option.map_some', Option.map_none'] at hb
      · exact h'
      · simp at hb
      · simp at hb
      · rename_i a c
        cases a <;> cases c <;> simp_all [Handling.lest, Spor.lest, Spor.etterTe, fasit, Option.map_map, Function.comp_def]
    | bh t om vs g =>
      simp only [hi] at hb ⊢
      obtain ⟨k1, s1, g1, i1⟩ := x
      obtain ⟨k2, s2, g2, i2⟩ := y
      simp only [Begge.hent]
      cases ha : om.vederlag <;> cases hc : om.frist <;> simp_all [Spor.lest, Spor.etterBh, fasit, Option.map_map]
  refine ⟨e, ?_⟩
  simp only [Kjerne.avklart, sammenfall_lest, e]

end HeleBrev
