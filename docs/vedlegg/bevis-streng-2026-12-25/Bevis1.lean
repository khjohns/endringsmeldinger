import Modell

/-! # Dokumentene, endringsordren, varslene og partene (E1, E2, E3, E4, E6, E11) -/

namespace Streng

variable {V : Type}

/-! ## Hjelpesetninger -/

theorem foldl_uendret {α β : Type} {f : β → α → β} {x : β} :
    ∀ {l : List α}, (∀ u ∈ l, f x u = x) → l.foldl f x = x
  | [], _ => rfl
  | u :: l, h => by
    rw [List.foldl_cons, h u (List.mem_cons_self ..)]
    exact foldl_uendret fun w hw => h w (List.mem_cons_of_mem _ hw)

/-- Holder `P` før det første steget, og bevarer hvert steg `P`, holder `P` til slutt. -/
theorem foldl_bevarer {α β : Type} {f : β → α → β} (P : β → Prop) :
    ∀ {l : List α} {x : β}, P x → (∀ y, ∀ u ∈ l, P y → P (f y u)) → P (l.foldl f x)
  | [], _, h, _ => h
  | u :: l, x, h, hs => by
    rw [List.foldl_cons]
    exact foldl_bevarer P (hs x u (List.mem_cons_self ..) h)
      fun y w hw hy => hs y w (List.mem_cons_of_mem _ hw) hy

theorem steg_aapen {s : Sak V} (hs : s.stengt = none) (h : Hendelse V) :
    steg fasit s h = match h with
      | .brev b => stegBrev fasit s b
      | .dokument d => { s with dokumentene := s.dokumentene ++ [⟨d, s.brevene.length⟩] }
      | .ordre _ dager => { s with stengt := some dager } := by
  unfold steg; rw [hs]; cases h <;> simp [fasit]

theorem steg_stengt {s : Sak V} (hs : s.stengt ≠ none) (h : Hendelse V) :
    steg fasit s h = { s with etterOrdren := s.etterOrdren ++ [h] } := by
  unfold steg
  have : s.stengt.isSome = true := by cases hd : s.stengt <;> simp_all
  simp [this, fasit]

theorem mem_egne {b : Brev V} {u : Utsagn V} :
    u ∈ b.egne fasit ↔ u ∈ b.utsagn ∧ (u.part = none ∨ u.part = some b.avsender) := by
  simp [Brev.egne, fasit]

/-! ## E1: Et registrert dokument endrer aldri utfallet -/

/-- Unntaket fra den gamle modellen finnes ikke: Setningen gjelder i enhver tilstand, for ethvert dokument. -/
theorem E1 (s : Sak V) (d : Brev V) :
    (steg fasit s (.dokument d)).kjerne = s.kjerne ∧ (steg fasit s (.dokument d)).stengt = s.stengt := by
  by_cases hs : s.stengt = none
  · rw [steg_aapen hs]; exact ⟨rfl, rfl⟩
  · rw [steg_stengt hs]; exact ⟨rfl, rfl⟩

theorem E1_utfall [DecidableEq V] (s : Sak V) (d : Brev V) (p : Post) :
    utfall fasit (steg fasit s (.dokument d)).kjerne p = utfall fasit s.kjerne p ∧
      fristen (steg fasit s (.dokument d)) p = fristen s p := by
  simp [E1 s d, fristen]

/-- Er ingen brev sendt fra løsningen, er utfallet tomt, uansett hvor mange dokumenter som er registrert. -/
theorem bare_dokumenter (ds : List (Brev V)) :
    (kjoer fasit (ds.map .dokument)).kjerne = tomKjerne ∧ (kjoer fasit (ds.map .dokument)).stengt = none := by
  unfold kjoer kjoerFra
  rw [List.foldl_map]
  exact foldl_bevarer (fun s : Sak V => s.kjerne = tomKjerne ∧ s.stengt = none) ⟨rfl, rfl⟩
    fun s d _ h => ⟨(E1 s d).1.trans h.1, (E1 s d).2.trans h.2⟩

/-! ## E11: Etter endringsordren endrer ingenting utfallet, merkene eller fristen -/

theorem E11 (s : Sak V) (hs : s.stengt ≠ none) (h : Hendelse V) :
    let s' := steg fasit s h
    s'.kjerne = s.kjerne ∧ s'.stengt = s.stengt ∧ s'.dokumentene = s.dokumentene ∧ s'.brevene = s.brevene ∧
      s'.etterOrdren = s.etterOrdren ++ [h] := by
  rw [steg_stengt hs]; exact ⟨rfl, rfl, rfl, rfl, rfl⟩

/-- S27 A: Etter endringsordren har ingen dokumenter merket. -/
theorem E11_merkene (s : Sak V) (hs : s.stengt ≠ none) (d : Dokument V) (u : Utsagn V) (e : Emne) :
    harMerket fasit s d u e = false := by
  have : s.stengt.isNone = false := by cases hh : s.stengt <;> simp_all
  simp [harMerket, this, fasit]

/-- S17 A: En endringsordre på papir virker som en utsendt. Den endrer ikke det partene har sagt. -/
theorem E11_papir (s : Sak V) (dager : List (Post × V)) (hs : s.stengt = none) :
    steg fasit s (.ordre true dager) = steg fasit s (.ordre false dager) ∧
      (steg fasit s (.ordre true dager)).kjerne = s.kjerne := by
  rw [steg_aapen hs, steg_aapen hs]; exact ⟨rfl, rfl⟩

/-- Bare en endringsordre endrer fristen. -/
theorem E11_fristen (s : Sak V) (h : Hendelse V) (hh : ∀ a dager, h ≠ .ordre a dager) (p : Post) :
    fristen (steg fasit s h) p = fristen s p := by
  by_cases hs : s.stengt = none
  · rw [steg_aapen hs]
    cases h with
    | brev b => rfl
    | dokument d => rfl
    | ordre a dager => exact absurd rfl (hh a dager)
  · rw [steg_stengt hs]; rfl

/-! ## E3 og E4: Hva et brev kan endre for en post -/

/-- Kan utsagnet endre noe for posten `p`? Det nevner posten, det gjelder forholdet, eller det gjelder et varsel
posten bygger på, eller som et ubesvart kort brev viser til for posten. -/
def beroerer (K : Kjerne V) (p : Post) : Utsagn V → Prop
  | .krever q _ | .trekker q | .godtar q _ | .godtarRegistrert q _ _ _ | .viserTil q _ | .svarer q _ _
  | .godtarTrekket _ (some q) => q = p
  | .trekkerPaaberopelsen | .paaberoper _ | .godtarOmForholdet _ | .svarerForholdet _ _ | .godtarTrekket _ none => True
  | .forSent v _ | .iTide v _ | .godtarOmVarselet v _ _ =>
    v ∈ bygger K p ∨ ∃ vs, (K.post p).henvist = some vs ∧ v ∈ vs
  | .varsler _ | .frafaller .. => False

theorem svarPaaHenvisningen_uendret {v : Varsel} {g : Gjelder} {p : Post} {x : PostTilstand V}
    (h : ¬∃ vs, x.henvist = some vs ∧ v ∈ vs) : svarPaaHenvisningen v g p x = x := by
  unfold svarPaaHenvisningen
  split
  · rename_i vs _ hh
    have : v ∉ vs := fun hv => h ⟨_, hh, hv⟩
    simp [this]
  · rfl

theorem siPost_uendret {A : Oppslag V} {nr : BrevNr} {K : Kjerne V} {p : Post} {u : Utsagn V}
    (h : ¬beroerer K p u) : siPost fasit A nr p (K.post p) u = K.post p := by
  cases u with
  | forSent v g => exact svarPaaHenvisningen_uendret fun hh => h (.inr hh)
  | iTide v g => exact svarPaaHenvisningen_uendret fun hh => h (.inr hh)
  | godtarTrekket d q =>
    cases q with
    | none => exact absurd trivial h
    | some q => simp [siPost, show q ≠ p from h]
  | trekkerPaaberopelsen => exact absurd trivial h
  | varsler | godtarOmVarselet | paaberoper | godtarOmForholdet | svarerForholdet | frafaller => rfl
  | krever q | trekker q | godtar q | godtarRegistrert q | viserTil q | svarer q => simp [siPost, show q ≠ p from h]

theorem siForhold_uendret {A : Oppslag V} {K : Kjerne V} {p : Post} {u : Utsagn V} (h : ¬beroerer K p u)
    (f : ForholdTilstand) : siForhold A f u = f := by
  cases u <;> try rfl
  all_goals first
    | exact absurd trivial h
    | (rename_i d q; cases q <;> first | rfl | exact absurd trivial h)

theorem siVarsel_uendret {K : Kjerne V} {p : Post} {v : Varsel} (hv : v ∈ bygger K p) {u : Utsagn V}
    (h : ¬beroerer K p u) {A : Oppslag V} (st : Varselstilling) : siVarsel fasit A v p st u = st := by
  cases u with
  | forSent w g => have : w ≠ v := fun e => h (.inl (e ▸ hv)); simp [siVarsel, this]
  | iTide w g => have : w ≠ v := fun e => h (.inl (e ▸ hv)); simp [siVarsel, this]
  | godtarOmVarselet w g paa => have : w ≠ v := fun e => h (.inl (e ▸ hv)); cases paa <;> simp [siVarsel, this]
  | _ => rfl

theorem utfall_lik [DecidableEq V] {K K' : Kjerne V} {p : Post} (hp : K'.post p = K.post p)
    (hf : K'.forhold = K.forhold) (hv : ∀ v ∈ bygger K p, K'.varsel v p = K.varsel v p) :
    utfall fasit K' p = utfall fasit K p := by
  have hb : bygger K' p = bygger K p := by unfold bygger; rw [hp, hf]
  have hm : ∀ st, medStilling fasit K' p [] st = medStilling fasit K p [] st := by
    intro st; unfold medStilling
    simp only [fasit, if_true, hb]
    exact List.filter_congr fun v hv' => by rw [hv v hv']
  unfold utfall
  simp [hp, hf, hb, hm]

/-- E3: Et brev som ikke berører posten, endrer ikke utfallet for den. Det er ingen unntak. -/
theorem E3 [DecidableEq V] (s : Sak V) (b : Brev V) (p : Post)
    (h : ∀ u ∈ b.egne fasit, ¬beroerer s.kjerne p u) :
    utfall fasit (steg fasit s (.brev b)).kjerne p = utfall fasit s.kjerne p := by
  by_cases hs : s.stengt = none
  · rw [steg_aapen hs]
    exact utfall_lik (foldl_uendret fun u hu => siPost_uendret (h u hu))
      (foldl_uendret fun u hu => siForhold_uendret (h u hu) _)
      fun v hv => foldl_uendret fun u hu => siVarsel_uendret hv (h u hu) _
  · rw [steg_stengt hs]

/-- Et utsagn om et varsel, og ikke noe annet. -/
def Utsagn.omVarsel : Utsagn V → Prop
  | .forSent .. | .iTide .. | .godtarOmVarselet .. => True
  | _ => False

/-- Det partene har sagt om posten, uten hvilke varsler kravet bygger på. -/
def Stilling.utenVarsler : Stilling V → Stilling V
  | .krevd n k sv => .krevd n { k with varsler := [] } sv
  | .godtatt n k sv t => .godtatt n { k with varsler := [] } sv t
  | .trukket n k => .trukket n { k with varsler := [] }
  | .ikkeKrevd => .ikkeKrevd

theorem svarPaaHenvisningen_utenVarsler (v : Varsel) (g : Gjelder) (p : Post) (x : PostTilstand V) :
    (svarPaaHenvisningen v g p x).stilling.utenVarsler = x.stilling.utenVarsler ∧
      (svarPaaHenvisningen v g p x).sisteSvar = x.sisteSvar := by
  unfold svarPaaHenvisningen
  split
  · rename_i h _; split <;> simp [h, Stilling.utenVarsler]
  · simp

/-- E4: Et brev som bare gjelder varsler, endrer ikke kravene, svarene eller forholdet. Hvilke varsler kravet bygger på,
kan bare endres når byggherren svarer på et kort brev (S15 A). -/
theorem E4 (s : Sak V) (b : Brev V) (hb : ∀ u ∈ b.egne fasit, u.omVarsel) (p : Post) :
    let s' := steg fasit s (.brev b)
    s'.kjerne.forhold = s.kjerne.forhold ∧
      (s'.kjerne.post p).stilling.utenVarsler = (s.kjerne.post p).stilling.utenVarsler ∧
      (s'.kjerne.post p).sisteSvar = (s.kjerne.post p).sisteSvar ∧
      ((s.kjerne.post p).henvist = none → s'.kjerne.post p = s.kjerne.post p) := by
  by_cases hs : s.stengt = none
  · rw [steg_aapen hs]
    have hp := foldl_bevarer (f := siPost fasit (oppslag fasit s.dok s.brevene) b.nr p) (l := b.egne fasit)
      (x := s.kjerne.post p) (fun y => y.stilling.utenVarsler = (s.kjerne.post p).stilling.utenVarsler ∧
        y.sisteSvar = (s.kjerne.post p).sisteSvar) ⟨rfl, rfl⟩ fun y u hu hy => by
      have := hb u hu
      cases u with
      | forSent v g => obtain ⟨h1, h2⟩ := svarPaaHenvisningen_utenVarsler v g p y; exact ⟨h1.trans hy.1, h2.trans hy.2⟩
      | iTide v g => obtain ⟨h1, h2⟩ := svarPaaHenvisningen_utenVarsler v g p y; exact ⟨h1.trans hy.1, h2.trans hy.2⟩
      | godtarOmVarselet v g paa => exact hy
      | _ => exact this.elim
    refine ⟨foldl_uendret fun u hu => ?_, hp.1, hp.2, fun hh => foldl_uendret fun u hu => ?_⟩
    · have := hb u hu; cases u <;> simp [Utsagn.omVarsel] at this <;> rfl
    · have := hb u hu
      cases u with
      | forSent v g => exact svarPaaHenvisningen_uendret (by simp [hh])
      | iTide v g => exact svarPaaHenvisningen_uendret (by simp [hh])
      | godtarOmVarselet v g paa => rfl
      | _ => exact this.elim
  · rw [steg_stengt hs]; exact ⟨rfl, rfl, rfl, fun _ => rfl⟩

/-- E4, F2: Et utsagn om varselet for én post endrer ikke det byggherren har sagt om varselet for en annen. En
post de ikke har svart for ennå, kan bare bli uavklart. -/
theorem E4_per_post (A : Oppslag V) (v : Varsel) (p : Post) (st : Varselstilling) (us : List (Utsagn V))
    (h : ∀ u ∈ us, ∀ g, (u = .forSent v g ∨ u = .iTide v g ∨ ∃ paa, u = .godtarOmVarselet v g paa) → g.omfatter p = false) :
    us.foldl (siVarsel fasit A v p) st = st ∨
      (st = .ikkeNevnt ∧ us.foldl (siVarsel fasit A v p) st = .uavklart) := by
  refine foldl_bevarer (fun st' => st' = st ∨ (st = .ikkeNevnt ∧ st' = .uavklart)) (.inl rfl) fun y u hu hy => ?_
  cases u with
  | forSent w g =>
    by_cases hw : w = v
    · subst hw
      have := h _ hu g (.inl rfl)
      simp only [siVarsel, if_true, rammer, this, Bool.false_and]
      rcases hy with rfl | ⟨rfl, rfl⟩
      · cases y <;> simp [fasit]
      · simp [fasit]
    · simpa [siVarsel, hw] using hy
  | iTide w g =>
    by_cases hw : w = v
    · subst hw; have := h _ hu g (.inr (.inl rfl)); simpa [siVarsel, this] using hy
    · simpa [siVarsel, hw] using hy
  | godtarOmVarselet w g paa =>
    by_cases hw : w = v
    · subst hw; have := h _ hu g (.inr (.inr ⟨paa, rfl⟩)); cases paa <;> simpa [siVarsel, this] using hy
    · cases paa <;> simpa [siVarsel, hw] using hy
  | _ => exact hy

/-! ## E6: En part endrer ikke det den andre har sagt -/

/-- Nummeret og beløpet i kravet. Varslene kan totalentreprenøren og byggherren endre sammen (S15 A). -/
def Stilling.versjon : Stilling V → Option (BrevNr × Oppgjoer V)
  | .krevd n k _ | .godtatt n k _ _ | .trukket n k => some (n, k.oppgjoer)
  | .ikkeKrevd => none

def Stilling.erTrukket : Stilling V → Prop | .trukket .. => True | _ => False

/-- `p` er krevd i et registrert dokument totalentreprenøren ikke har sagt noe nyere om. -/
def gjeldendeRegistrert (s : Sak V) (p : Post) (n : BrevNr) (o : Oppgjoer V) : Prop :=
  ∃ k, (oppslag fasit s.dok s.brevene).krav n p = some k ∧ k.oppgjoer = o

def registrertTrekk (s : Sak V) (p : Post) : Prop := ∃ d, ((oppslag fasit s.dok s.brevene).trekk d p).isSome

theorem trekk_erTrukket {x : Stilling V} (h : x.erTrukket) : x.trekk.erTrukket := by
  cases x <;> simp_all [Stilling.trekk, Stilling.erTrukket]

theorem trekk_versjon (x : Stilling V) : x.trekk.versjon = x.versjon := by cases x <;> rfl

theorem medHenvisningen_oppgjoer (x : PostTilstand V) (k : Krav V) :
    (medHenvisningen x k).oppgjoer = k.oppgjoer := by unfold medHenvisningen; split <;> rfl

theorem svarPaaHenvisningen_versjon (v : Varsel) (g : Gjelder) (p : Post) (x : PostTilstand V) :
    (svarPaaHenvisningen v g p x).stilling.versjon = x.stilling.versjon ∧
      ((svarPaaHenvisningen v g p x).stilling.erTrukket ↔ x.stilling.erTrukket) ∧
      (svarPaaHenvisningen v g p x).sisteSvar = x.sisteSvar := by
  unfold svarPaaHenvisningen
  split
  · rename_i h _; split <;> simp [h, Stilling.versjon, Stilling.erTrukket]
  · simp

/-- E6: Etter et brev fra byggherren er kravet det samme som før, og et trukket krav er trukket. Unntakene er
at de svarer på et krav, eller godtar et trekk, totalentreprenøren selv har registrert og ikke gått fra. -/
theorem E6_byggherren (s : Sak V) (b : Brev V) (hb : b.avsender = .bh) (p : Post) :
    let x := (s.kjerne.post p).stilling
    let x' := ((steg fasit s (.brev b)).kjerne.post p).stilling
    (x'.versjon = x.versjon ∧ (x.erTrukket → x'.erTrukket) ∧ (x'.erTrukket → x.erTrukket ∨ registrertTrekk s p)) ∨
      ∃ n o, x'.versjon = some (n, o) ∧ gjeldendeRegistrert s p n o := by
  by_cases hs : s.stengt = none
  · rw [steg_aapen hs]
    refine foldl_bevarer (fun y : PostTilstand V =>
      (y.stilling.versjon = (s.kjerne.post p).stilling.versjon ∧
        ((s.kjerne.post p).stilling.erTrukket → y.stilling.erTrukket) ∧
        (y.stilling.erTrukket → (s.kjerne.post p).stilling.erTrukket ∨ registrertTrekk s p)) ∨
      ∃ n o, y.stilling.versjon = some (n, o) ∧ gjeldendeRegistrert s p n o) (.inl ⟨rfl, id, .inl⟩) fun y u hu hy => ?_
    have hpart := (mem_egne.1 hu).2
    rw [hb] at hpart
    cases u with
    | svarer q paa sv =>
      simp only [siPost]
      split
      · cases paa with
        | some n =>
          simp only
          split
          · rename_i k hk
            exact .inr ⟨n, k.oppgjoer, rfl, k, hk, rfl⟩
          · exact hy
        | none =>
          simp only
          cases hst : y.stilling with
          | ikkeKrevd => simpa [besvarDetSomStaar, hst] using hy
          | krevd n k o =>
            simp only [besvarDetSomStaar, hst, besvart, Stilling.versjon, medHenvisningen_oppgjoer]
            simpa [hst, Stilling.versjon, Stilling.erTrukket] using hy
          | godtatt n k o t =>
            simp only [besvarDetSomStaar, hst, besvart, Stilling.versjon, medHenvisningen_oppgjoer, fasit, if_true]
            simpa [hst, Stilling.versjon, Stilling.erTrukket] using hy
          | trukket n k => simpa [besvarDetSomStaar, hst, fasit] using hy
      · exact hy
    | forSent v g => obtain ⟨h1, h2, _⟩ := svarPaaHenvisningen_versjon v g p y; simpa only [siPost, h1, h2] using hy
    | iTide v g => obtain ⟨h1, h2, _⟩ := svarPaaHenvisningen_versjon v g p y; simpa only [siPost, h1, h2] using hy
    | svarerForholdet _ _ => exact hy
    | frafaller _ _ => exact hy
    | godtarTrekket d q =>
      simp only [siPost]
      split
      · rename_i h
        rcases hy with ⟨h1, h2, _⟩ | ⟨n, o, h1, h2⟩
        · exact .inl ⟨(trekk_versjon _).trans h1, fun hh => trekk_erTrukket (h2 hh), fun _ => .inr ⟨d, h.2⟩⟩
        · exact .inr ⟨n, o, (trekk_versjon _).trans h1, h2⟩
      · exact hy
    | _ => simp [Utsagn.part] at hpart
  · rw [steg_stengt hs]; exact .inl ⟨rfl, id, .inl⟩

/-- E6: Etter et brev fra totalentreprenøren er det siste svaret fra byggherren og det de har sagt om varselet, det samme
som før. Unntakene er at de godtar en åpen innsigelse, og at de godtar noe byggherren selv har registrert og ikke gått
fra. -/
theorem E6_totalentreprenoeren (s : Sak V) (b : Brev V) (hb : b.avsender = .te) (p : Post) (v : Varsel) :
    let K := s.kjerne
    let K' := (steg fasit s (.brev b)).kjerne
    let A := oppslag fasit s.dok s.brevene
    ((K'.post p).sisteSvar = (K.post p).sisteSvar ∨ ∃ d n k sv, (K'.post p).sisteSvar = some (n, k, sv) ∧ A.svar d p = some sv) ∧
      (K'.varsel v p = K.varsel v p ∨ (K.varsel v p = .aapen ∧ K'.varsel v p = .godtatt) ∨
        ∃ d t, A.omVarselet d v p = some t ∧ K'.varsel v p = if t then .godtatt else .iTide) := by
  by_cases hs : s.stengt = none
  · simp only [steg_aapen hs]
    constructor
    · refine foldl_bevarer (fun y : PostTilstand V => y.sisteSvar = (s.kjerne.post p).sisteSvar ∨
        ∃ d n k sv, y.sisteSvar = some (n, k, sv) ∧ (oppslag fasit s.dok s.brevene).svar d p = some sv) (.inl rfl)
        fun y u hu hy => ?_
      have hpart := (mem_egne.1 hu).2
      rw [hb] at hpart
      cases u with
      | godtar q t =>
        simp only [siPost]
        split
        · split <;> simpa [fasit] using hy
        · exact hy
      | godtarRegistrert q d k t =>
        simp only [siPost]
        split
        · split
          · rename_i sv hsv; exact .inr ⟨d, b.nr, k, sv, rfl, hsv⟩
          · exact hy
        · exact hy
      | viserTil q vs =>
        simp only [siPost]
        split
        · split <;> simpa [fasit] using hy
        · exact hy
      | krever => simp only [siPost]; split <;> exact hy
      | trekker => simp only [siPost]; split <;> exact hy
      | trekkerPaaberopelsen => exact hy
      | godtarTrekket => simp [Utsagn.part] at hpart
      | svarer => simp [Utsagn.part] at hpart
      | forSent => simp [Utsagn.part] at hpart
      | iTide => simp [Utsagn.part] at hpart
      | _ => exact hy
    · refine foldl_bevarer (fun y => y = s.kjerne.varsel v p ∨ (s.kjerne.varsel v p = .aapen ∧ y = .godtatt) ∨
        ∃ d t, (oppslag fasit s.dok s.brevene).omVarselet d v p = some t ∧ y = if t then .godtatt else .iTide)
        (.inl rfl) fun y u hu hy => ?_
      have hpart := (mem_egne.1 hu).2
      rw [hb] at hpart
      cases u with
      | godtarOmVarselet w g paa =>
        cases paa with
        | none =>
          simp only [siVarsel]
          split
          · rename_i h; rcases hy with hy | ⟨_, hy⟩ | ⟨d, t, _, hy⟩
            · exact .inr (.inl ⟨hy ▸ h.2.2, rfl⟩)
            · rw [hy] at h; simp at h
            · rw [hy] at h; cases t <;> simp at h
          · exact hy
        | some d =>
          simp only [siVarsel]
          split
          · split
            · rename_i h; exact .inr (.inr ⟨d, true, h, rfl⟩)
            · rename_i h; exact .inr (.inr ⟨d, false, h, rfl⟩)
            · exact hy
          · exact hy
      | forSent => simp [Utsagn.part] at hpart
      | iTide => simp [Utsagn.part] at hpart
      | _ => exact hy
  · rw [steg_stengt hs]; exact ⟨.inl rfl, .inl rfl⟩

/-! ## B: Begge parter kan svare på det den andre har registrert -/

/-- Dokumentet `d` med nummeret `nr` er registrert, og avsenderen har ikke gått fra det de sier om `e`. -/
theorem registrert_gjelder {α : Type} {dok brevene : List (Brev V)} {a : Part} {nr : BrevNr} {e : Emne}
    {velg : Utsagn V → Option α} {d : Brev V} (hd : dok.find? (fun d => decide (d.nr = nr)) = some d) (ha : d.avsender = a) :
    registrert fasit dok brevene a nr e velg = if gjelder fasit brevene d e then d.utsagn.findSome? velg else none := by
  simp only [registrert, hd, ha, true_and]
  rw [show fasit.svaretTarInnDokumentet = true from rfl]
  simp

/-- R7: Byggherren svarer på et registrert krav. Kravet og svaret går inn. -/
theorem B_byggherren (s : Sak V) (hs : s.stengt = none) (p : Post) (d nr : BrevNr) (t : Tid) (sv : Svar V)
    (k : Krav V) (hk : (oppslag fasit s.dok s.brevene).krav d p = some k) :
    ((steg fasit s (.brev ⟨nr, .bh, t, [.svarer p (some d) sv]⟩)).kjerne.post p).stilling = .krevd d k (some sv) := by
  simp [steg_aapen hs, stegBrev, siAlt, Brev.egne, Utsagn.part, siPost, hk, besvart]

/-- Totalentreprenøren godtar et registrert svar. Svaret og godtakelsen går inn. -/
theorem B_totalentreprenoeren (s : Sak V) (hs : s.stengt = none) (p : Post) (d nr : BrevNr) (t : Tid) (sv : Svar V)
    (k : Krav V) (f : List (List Varsel)) (hk : (oppslag fasit s.dok s.brevene).svar d p = some sv) :
    ((steg fasit s (.brev ⟨nr, .te, t, [.godtarRegistrert p d k f]⟩)).kjerne.post p).stilling = .godtatt nr k sv f := by
  simp [steg_aapen hs, stegBrev, siAlt, Brev.egne, Utsagn.part, siPost, hk]

/-- Det som har merket, kan den andre parten svare på eller godta. Unntakene er en innsigelse byggherren har gått fra i et
nyere brev, og et dokument der avsenderen har sendt et brev om det samme den samme dagen. De har merket, men gjelder ikke
(V1). -/
theorem merket_kan_besvares {s : Sak V} {d : Dokument V} {u : Utsagn V} {e : Emne} (h : harMerket fasit s d u e = true)
    (hu : u.erInnsigelse = false)
    (hd : ∀ b ∈ s.brevene, b.avsender = d.brev.avsender → b.utsagn.any (·.omhandler e) = true → b.tid ≠ d.brev.tid) :
    gjelder fasit s.brevene d.brev e = true := by
  simp only [harMerket, fulgtOpp, hu, Bool.false_and, Bool.not_false, Bool.true_and, Bool.and_eq_true, Bool.not_eq_true',
    Bool.or_eq_false_iff, show fasit.frafalletVirker = true from rfl] at h
  have h1 := h.1.1.2.2
  have h2 : sagtNyere .sammeDagEllerSenere s.brevene d.brev e = false := by
    unfold sagtNyere at h1 ⊢
    rw [List.any_eq_false] at h1 ⊢
    intro b hb hc
    apply h1 b hb
    simp only [Foran.holder, Bool.and_eq_true, decide_eq_true_eq] at hc ⊢
    exact ⟨⟨hc.1.1, Nat.lt_of_le_of_ne hc.1.2 (fun he => hd b hb hc.1.1 hc.2 he.symm)⟩, hc.2⟩
  simp [gjelder, fasit, h.1.1.2.1.2, h2]

/-- S15 A: Et kort brev der totalentreprenøren viser til andre varsler, endrer ikke utfallet for noen post. Det gjør
først svaret fra byggherren. -/
theorem kort_brev_venter [DecidableEq V] (s : Sak V) (b : Brev V)
    (hb : ∀ u ∈ b.egne fasit, (∃ v, u = .varsler v) ∨ ∃ q vs, u = .viserTil q vs) (p : Post) :
    utfall fasit (steg fasit s (.brev b)).kjerne p = utfall fasit s.kjerne p := by
  by_cases hs : s.stengt = none
  · simp only [steg_aapen hs]
    have h1 : ((stegBrev fasit s b).kjerne.post p).stilling = (s.kjerne.post p).stilling := by
      refine foldl_bevarer (fun y : PostTilstand V => y.stilling = (s.kjerne.post p).stilling) rfl fun y u hu hy => ?_
      rcases hb u hu with ⟨v, rfl⟩ | ⟨q, vs, rfl⟩
      · exact hy
      · simp only [siPost]
        split
        · split <;> simpa [fasit] using hy
        · exact hy
    have h2 : (stegBrev fasit s b).kjerne.forhold = s.kjerne.forhold :=
      foldl_uendret fun u hu => by rcases hb u hu with ⟨v, rfl⟩ | ⟨q, vs, rfl⟩ <;> rfl
    have h3 : (stegBrev fasit s b).kjerne.varsel = s.kjerne.varsel := funext fun v => funext fun q =>
      foldl_uendret fun u hu => by rcases hb u hu with ⟨v, rfl⟩ | ⟨q, vs, rfl⟩ <;> rfl
    have h4 : bygger (stegBrev fasit s b).kjerne p = bygger s.kjerne p := by unfold bygger; rw [h1, h2]
    simp only [utfall, medStilling, h1, h2, h3, h4]
  · rw [steg_stengt hs]

/-! ## Et trukket krav kommer aldri tilbake av seg selv -/

/-- Totalentreprenøren tar opp igjen posten i et brev: krever den eller godtar et svar. -/
def tarOpp (p : Post) : Utsagn V → Prop
  | .krever q _ | .godtar q _ | .godtarRegistrert q _ _ _ => q = p
  | _ => False

/-- Hendelsen er totalentreprenørens brev som tar opp igjen posten, eller byggherrens svar på et nytt krav
totalentreprenøren selv har registrert, datert etter alt de har sagt om posten i brevene. -/
def tarOppIgjen (s : Sak V) (p : Post) : Hendelse V → Prop
  | .brev b => (∃ u ∈ b.egne fasit, tarOpp p u) ∨
      ∃ nr sv k, .svarer p (some nr) sv ∈ b.egne fasit ∧ (oppslag fasit s.dok s.brevene).krav nr p = some k
  | _ => False

theorem trukket_steg (s : Sak V) (h : Hendelse V) (p : Post) (ht : (s.kjerne.post p).stilling.erTrukket)
    (hh : ¬tarOppIgjen s p h) : ((steg fasit s h).kjerne.post p).stilling.erTrukket := by
  by_cases hs : s.stengt = none
  · rw [steg_aapen hs]
    cases h with
    | dokument d => exact ht
    | ordre a dager => exact ht
    | brev b =>
      simp only [tarOppIgjen, not_or, not_exists, not_and] at hh
      refine foldl_bevarer (fun y : PostTilstand V => y.stilling.erTrukket) ht fun y u hu hy => ?_
      have h1 := hh.1 u hu
      cases u with
      | krever q k => simpa [siPost, show q ≠ p from h1] using hy
      | godtar q t => simpa [siPost, show q ≠ p from h1] using hy
      | godtarRegistrert q d k t => simpa [siPost, show q ≠ p from h1] using hy
      | trekker q =>
        simp only [siPost]
        split
        · exact trekk_erTrukket hy
        · exact hy
      | trekkerPaaberopelsen => exact trekk_erTrukket hy
      | viserTil q vs =>
        simp only [siPost]
        split
        · cases hst : y.stilling <;> simp_all [Stilling.erTrukket]
        · exact hy
      | svarer q paa sv =>
        simp only [siPost]
        split
        · rename_i hq; subst hq
          cases paa with
          | some nr =>
            simp only
            split
            · rename_i k hk; exact absurd hk (hh.2 nr sv k hu)
            · exact hy
          | none =>
            simp only
            cases hst : y.stilling <;> simp_all [Stilling.erTrukket, besvarDetSomStaar, fasit]
        · exact hy
      | godtarTrekket d q =>
        simp only [siPost]
        split
        · exact trekk_erTrukket hy
        · exact hy
      | forSent v g => exact (svarPaaHenvisningen_versjon v g p y).2.1.2 hy
      | iTide v g => exact (svarPaaHenvisningen_versjon v g p y).2.1.2 hy
      | _ => exact hy
  · rw [steg_stengt hs]; exact ht

/-- Er kravet trukket, er det trukket gjennom hele forløpet `h`, så lenge ingen hendelse tar det opp igjen. -/
theorem trukket_staar (p : Post) : ∀ (h : List (Hendelse V)) (s : Sak V),
    (s.kjerne.post p).stilling.erTrukket →
    (∀ h₁ e h₂, h = h₁ ++ e :: h₂ → ¬tarOppIgjen (kjoerFra fasit s h₁) p e) →
    ((kjoerFra fasit s h).kjerne.post p).stilling.erTrukket
  | [], _, ht, _ => ht
  | e :: h, s, ht, hh => trukket_staar p h (steg fasit s e) (trukket_steg s e p ht (hh [] e h rfl))
      fun h₁ e' h₂ he => hh (e :: h₁) e' h₂ (by rw [he]; rfl)

/-- Et krav fra før trekket, eller fra den samme dagen, kan aldri besvares, heller ikke når det registreres etterpå. -/
theorem eldre_enn_trekket (s : Sak V) (p : Post) (b d : Brev V) (nr : BrevNr) (hb : b ∈ s.brevene)
    (hte : b.avsender = .te) (hu : ∃ u ∈ b.utsagn, u = .trekker p ∨ u = .trekkerPaaberopelsen)
    (hd : s.dok.find? (fun d => decide (d.nr = nr)) = some d) (ha : d.avsender = .te) (ht : d.tid ≤ b.tid) :
    (oppslag fasit s.dok s.brevene).krav nr p = none := by
  have : sagtNyere .sammeDagEllerSenere s.brevene d (.post p) = true := by
    unfold sagtNyere
    rw [List.any_eq_true]
    obtain ⟨u, hu, hu'⟩ := hu
    refine ⟨b, hb, ?_⟩
    simp only [Foran.holder, Bool.and_eq_true, decide_eq_true_eq, List.any_eq_true]
    exact ⟨⟨hte.trans ha.symm, ht⟩, u, hu, by rcases hu' with rfl | rfl <;> simp [Utsagn.omhandler]⟩
  have h2 : gjelder fasit s.brevene d (.post p) = false := by simp [gjelder, fasit, this]
  simp only [oppslag, registrert_gjelder hd ha, h2]; rfl

end Streng
