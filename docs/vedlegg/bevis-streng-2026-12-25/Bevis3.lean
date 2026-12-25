import Bevis2

/-! # Veien ut, og hvor mange brev den koster (E8) -/

namespace Streng

variable {V : Type}

/-! ## Å frafalle dokumentene -/

def dokumenteneTil (s : Sak V) (a : Part) : List (Brev V) := s.dok.filter fun d => d.avsender = a

/-- Utsagnene der `a` frafaller alt de har registrert. -/
def frafallAlle (s : Sak V) (a : Part) : List (Utsagn V) := (dokumenteneTil s a).map (.frafaller ·.nr .alle)

theorem Emne.i_alle (e : Emne) : e.i .alle = true := by cases e <;> rfl

/-- Et brev som frafaller dokumentet, tar bort merket for alt som står der. -/
theorem frafalt_uten_merke {s : Sak V} {b : Brev V} {d : Dokument V} (hb : b ∈ s.brevene)
    (ha : b.avsender = d.brev.avsender) (hu : .frafaller d.brev.nr .alle ∈ b.utsagn) (u : Utsagn V) (e : Emne) :
    harMerket fasit s d u e = false := by
  have : frafaltI s.brevene d.brev e = true := by
    simp only [frafaltI, List.any_eq_true, Bool.and_eq_true, decide_eq_true_eq]
    exact ⟨b, hb, ha, _, hu, by simp [Emne.i_alle]⟩
  have h2 : fasit.frafalletVirker = true := rfl
  simp [harMerket, fulgtOpp, this, h2]

/-- En part kan alene, med ett brev, fjerne alle sine egne merker uten å endre utfallet. -/
theorem E8_alene (s : Sak V) (hs : s.stengt = none) (a : Part) (nr : BrevNr) (t : Tid) :
    let s' := steg fasit s (.brev ⟨nr, a, t, frafallAlle s a⟩)
    s'.kjerne = s.kjerne ∧ ∀ d ∈ s'.dokumentene, d.brev.avsender = a → ∀ u e, harMerket fasit s' d u e = false := by
  simp only [steg_aapen hs]
  have hf : ∀ u ∈ Brev.egne fasit ⟨nr, a, t, frafallAlle s a⟩, ∃ n, u = .frafaller n .alle := by
    intro u hu
    have := (mem_egne.1 hu).1
    simp only [frafallAlle, List.mem_map] at this
    obtain ⟨d, _, rfl⟩ := this; exact ⟨_, rfl⟩
  refine ⟨?_, fun d hd ha u e => ?_⟩
  · have h1 : ∀ p, (stegBrev fasit s ⟨nr, a, t, frafallAlle s a⟩).kjerne.post p = s.kjerne.post p := fun p =>
      foldl_uendret fun u hu => by obtain ⟨n, rfl⟩ := hf u hu; rfl
    have h2 : (stegBrev fasit s ⟨nr, a, t, frafallAlle s a⟩).kjerne.forhold = s.kjerne.forhold :=
      foldl_uendret fun u hu => by obtain ⟨n, rfl⟩ := hf u hu; rfl
    have h3 : ∀ v p, (stegBrev fasit s ⟨nr, a, t, frafallAlle s a⟩).kjerne.varsel v p = s.kjerne.varsel v p :=
      fun v p => foldl_uendret fun u hu => by obtain ⟨n, rfl⟩ := hf u hu; rfl
    generalize (stegBrev fasit s ⟨nr, a, t, frafallAlle s a⟩).kjerne = K at *
    cases K; cases hk : s.kjerne
    simp only [Kjerne.mk.injEq]
    rw [hk] at h1 h2 h3
    exact ⟨funext h1, h2, funext fun v => funext (h3 v)⟩
  · refine frafalt_uten_merke (b := ⟨nr, a, t, frafallAlle s a⟩) (by simp [stegBrev]) ha.symm ?_ u e
    simp only [frafallAlle, dokumenteneTil, List.mem_map, List.mem_filter, decide_eq_true_eq]
    exact ⟨d.brev, ⟨List.mem_map_of_mem _ hd, ha⟩, rfl⟩

/-! ## Ett brev som svarer på alt -/

/-- Utsagnene endrer posten etter hverandre: `A` holder til utsagnet `u` kommer, og `B` holder etterpå. -/
theorem foldl_til {α β : Type} {f : β → α → β} (A B : β → Prop) (good : α → Prop) (u : α)
    (hA : ∀ y w, good w → A y → A (f y w)) (hAB : ∀ y, A y → B (f y u)) (hB : ∀ y w, good w → B y → B (f y w)) :
    ∀ {l : List α} {x : β}, A x → u ∈ l → (∀ w ∈ l, good w) → B (l.foldl f x)
  | [], _, _, hu, _ => absurd hu (by simp)
  | w :: l, x, hx, hu, hg => by
    rw [List.foldl_cons]
    rcases List.mem_cons.1 hu with rfl | hu
    · exact foldl_bevarer B (hAB x hx) fun y w hw => hB y w (hg w (List.mem_cons_of_mem _ hw))
    · exact foldl_til A B good u hA hAB hB (hA x w (hg w (List.mem_cons_self ..)) hx) hu
        fun w hw => hg w (List.mem_cons_of_mem _ hw)

def Stilling.erKrevd : Stilling V → Prop | .krevd .. | .godtatt .. => True | _ => False

/-- Et svar som er likt kravet. -/
def likt (o : Oppgjoer V) : Svar V := ⟨[([], o)]⟩

/-- Det byggherren sier om en post når de godkjenner kravet slik det er. -/
def godkjenn (K : Kjerne V) (p : Post) : List (Utsagn V) :=
  match (K.post p).stilling with
  | .krevd _ k _ | .godtatt _ k _ _ => [.svarer p none (likt k.oppgjoer)]
  | _ => []

def varslerFor (x : PostTilstand V) : List Varsel :=
  (match x.stilling with | .krevd _ k _ | .godtatt _ k _ _ => k.varsler | _ => []) ++ x.henvist.getD []

/-- Alle varslene postene kan bygge på. -/
def alleVarsler (K : Kjerne V) (ps : List Post) : List Varsel :=
  K.forhold.varsler ++ ps.flatMap fun p => varslerFor (K.post p)

/-- Totalentreprenørens brev: påberopelsen på nytt, og dokumentene er frafalt. -/
def brevTe (s : Sak V) (nr : BrevNr) (t : Tid) : Brev V :=
  ⟨nr, .te, t, .paaberoper s.kjerne.forhold.varsler :: frafallAlle s .te⟩

/-- Byggherrens brev: forholdet og kravene er godkjent, varslene kom i tide, og dokumentene er frafalt. -/
def brevBh (s : Sak V) (ps : List Post) (nr : BrevNr) (t : Tid) : Brev V :=
  ⟨nr, .bh, t, .svarerForholdet none .godkjent ::
    ((alleVarsler s.kjerne ps).map (.iTide · .alle) ++ ps.flatMap (godkjenn s.kjerne) ++ frafallAlle s .bh)⟩

/-- Det brevet fra byggherren kan inneholde, sett fra posten `p` med kravet `o`. -/
def godt (p : Post) (o : Oppgjoer V) : Utsagn V → Prop
  | .svarerForholdet none .godkjent | .iTide _ .alle | .frafaller .. => True
  | .svarer q none sv => q = p → sv = likt o
  | _ => False

/-- Posten er krevd med oppgjøret `o`, og bygger bare på varsler i `W`. -/
def Krevd (o : Oppgjoer V) (W : List Varsel) (x : PostTilstand V) : Prop :=
  ∃ n k, ((∃ sv, x.stilling = .krevd n k sv) ∨ ∃ sv t, x.stilling = .godtatt n k sv t) ∧ k.oppgjoer = o ∧
    (∀ v ∈ k.varsler, v ∈ W) ∧ ∀ vs, x.henvist = some vs → ∀ v ∈ vs, v ∈ W

/-- Posten er besvart med det samme som er krevd. -/
def Besvart (o : Oppgjoer V) (W : List Varsel) (x : PostTilstand V) : Prop :=
  ∃ n k, x.stilling = .krevd n k (some (likt o)) ∧ k.oppgjoer = o ∧
    (∀ v ∈ k.varsler, v ∈ W) ∧ ∀ vs, x.henvist = some vs → ∀ v ∈ vs, v ∈ W

theorem Besvart.krevd {o : Oppgjoer V} {W : List Varsel} {x : PostTilstand V} (h : Besvart o W x) : Krevd o W x :=
  let ⟨n, k, h1, h2⟩ := h; ⟨n, k, .inl ⟨_, h1⟩, h2⟩

theorem svar_besvarer {A : Oppslag V} {nr : BrevNr} {p : Post} {o : Oppgjoer V} {W : List Varsel} {x : PostTilstand V}
    (h : Krevd o W x) : Besvart o W (siPost fasit A nr p x (.svarer p none (likt o))) := by
  obtain ⟨n, k, hst, ho, hv, hh⟩ := h
  have : siPost fasit A nr p x (.svarer p none (likt o)) = besvart n (medHenvisningen x k) (likt o) := by
    rcases hst with ⟨sv, hst⟩ | ⟨sv, t, hst⟩ <;> simp [siPost, besvarDetSomStaar, hst, fasit]
  rw [this]
  refine ⟨n, medHenvisningen x k, rfl, by rw [medHenvisningen_oppgjoer, ho], ?_, by simp [besvart]⟩
  unfold medHenvisningen
  split
  · rename_i vs hvs; exact hh vs hvs
  · exact hv

theorem krevd_staar {A : Oppslag V} {nr : BrevNr} {p : Post} {o : Oppgjoer V} {W : List Varsel} (x : PostTilstand V)
    (w : Utsagn V) (hg : godt p o w) (h : Krevd o W x) : Krevd o W (siPost fasit A nr p x w) := by
  unfold godt at hg
  split at hg
  · exact h
  · rename_i v
    obtain ⟨n, k, hst, ho, hv, hh⟩ := h
    simp only [siPost, svarPaaHenvisningen]
    split
    · rename_i n' k' vs h1 h2
      split
      · refine ⟨n', _, .inl ⟨none, rfl⟩, ?_, hh vs h2, by simp⟩
        rcases hst with ⟨sv, hst⟩ | ⟨sv, t, hst⟩ <;> rw [h1] at hst <;> simp at hst
        rw [← ho, hst.2.1]
      · exact ⟨n, k, hst, ho, hv, hh⟩
    · exact ⟨n, k, hst, ho, hv, hh⟩
  · exact h
  · rename_i q sv
    by_cases hq : q = p
    · subst hq; rw [hg rfl]; exact (svar_besvarer h).krevd
    · simpa [siPost, hq] using h
  · exact hg.elim

theorem besvart_staar {A : Oppslag V} {nr : BrevNr} {p : Post} {o : Oppgjoer V} {W : List Varsel} (x : PostTilstand V)
    (w : Utsagn V) (hg : godt p o w) (h : Besvart o W x) : Besvart o W (siPost fasit A nr p x w) := by
  have hk := h.krevd
  unfold godt at hg
  split at hg
  · exact h
  · obtain ⟨n, k, hst, _⟩ := h
    have : siPost fasit A nr p x (.iTide ‹_› .alle) = x := by simp [siPost, svarPaaHenvisningen, hst]
    rw [this]; exact ⟨n, k, hst, ‹_›⟩
  · exact h
  · rename_i q sv
    by_cases hq : q = p
    · subst hq; rw [hg rfl]; exact svar_besvarer hk
    · simpa [siPost, hq] using h
  · exact hg.elim

theorem godkjenn_godt {K : Kjerne V} {p q : Post} {o : Oppgjoer V} {W : List Varsel} (h : Krevd o W (K.post p))
    {w : Utsagn V} (hw : w ∈ godkjenn K q) : godt p o w := by
  unfold godkjenn at hw
  obtain ⟨n, k, hst, ho, hr⟩ := h
  clear hr
  split at hw
  · simp only [List.mem_singleton] at hw; subst hw
    intro hq; subst hq
    rename_i h'; rcases hst with ⟨sv, hst⟩ | ⟨sv, t, hst⟩ <;> rw [h'] at hst <;> simp at hst
    rw [← ho, hst.2.1]
  · simp only [List.mem_singleton] at hw; subst hw
    intro hq; subst hq
    rename_i h'; rcases hst with ⟨sv, hst⟩ | ⟨sv, t, hst⟩ <;> rw [h'] at hst <;> simp at hst
    rw [← ho, hst.2.1]
  · simp at hw

theorem brevBh_godt {s : Sak V} {ps : List Post} {nr : BrevNr} {t : Tid} {p : Post} {o : Oppgjoer V} {W : List Varsel}
    (h : Krevd o W (s.kjerne.post p)) : ∀ w ∈ (brevBh s ps nr t).egne fasit, godt p o w := by
  intro w hw
  have := (mem_egne.1 hw).1
  simp only [brevBh, List.mem_cons, List.mem_append, List.mem_map, List.mem_flatMap, frafallAlle] at this
  rcases this with rfl | (⟨v, _, rfl⟩ | ⟨q, _, hq⟩) | ⟨d, _, rfl⟩
  · trivial
  · trivial
  · exact godkjenn_godt h hq
  · trivial

theorem krevd_av_erKrevd {K : Kjerne V} {ps : List Post} {p : Post} (hp : p ∈ ps) (h : (K.post p).stilling.erKrevd) :
    ∃ n o, (K.post p).stilling.versjon = some (n, o) ∧ Krevd o (alleVarsler K ps) (K.post p) ∧
      .svarer p none (likt o) ∈ godkjenn K p := by
  have hW : ∀ v ∈ varslerFor (K.post p), v ∈ alleVarsler K ps := fun v hv => by
    simp only [alleVarsler, List.mem_append, List.mem_flatMap]; exact .inr ⟨p, hp, hv⟩
  have hh : ∀ vs, (K.post p).henvist = some vs → ∀ v ∈ vs, v ∈ alleVarsler K ps := fun vs hvs v hv =>
    hW v (by simp [varslerFor, hvs, hv])
  cases hst : (K.post p).stilling with
  | krevd n k sv =>
    exact ⟨n, k.oppgjoer, rfl, ⟨n, k, .inl ⟨sv, hst⟩, rfl, fun v hv => hW v (by simp [varslerFor, hst, hv]), hh⟩,
      by simp [godkjenn, hst]⟩
  | godtatt n k sv t =>
    exact ⟨n, k.oppgjoer, rfl, ⟨n, k, .inr ⟨sv, t, hst⟩, rfl, fun v hv => hW v (by simp [varslerFor, hst, hv]), hh⟩,
      by simp [godkjenn, hst]⟩
  | _ => rw [hst] at h; exact h.elim

/-- Etter totalentreprenørens brev er alt som før, unntatt at påberopelsen er ny. -/
theorem etter_brevTe (s : Sak V) (hs : s.stengt = none) (nr : BrevNr) (t : Tid) :
    let s' := steg fasit s (.brev (brevTe s nr t))
    s'.stengt = none ∧ s'.dokumentene = s.dokumentene ∧ s'.kjerne.post = s.kjerne.post ∧
      s'.kjerne.forhold.stilling ≠ .trukket ∧ s'.kjerne.forhold.varsler = s.kjerne.forhold.varsler := by
  simp only [steg_aapen hs]
  have hf : ∀ u ∈ (brevTe s nr t).egne fasit, u = .paaberoper s.kjerne.forhold.varsler ∨ ∃ n g, u = .frafaller n g := by
    intro u hu
    have := (mem_egne.1 hu).1
    simp only [brevTe, List.mem_cons, frafallAlle, List.mem_map] at this
    rcases this with rfl | ⟨d, _, rfl⟩
    · exact .inl rfl
    · exact .inr ⟨_, _, rfl⟩
  have h1 : (.paaberoper s.kjerne.forhold.varsler : Utsagn V) ∈ (brevTe s nr t).egne fasit :=
    mem_egne.2 ⟨by simp [brevTe], .inr rfl⟩
  have h2 := foldl_til (f := siForhold (oppslag fasit s.dok s.brevene))
    (fun y => y.varsler = s.kjerne.forhold.varsler)
    (fun y => y.stilling ≠ .trukket ∧ y.varsler = s.kjerne.forhold.varsler)
    (fun u => u = .paaberoper s.kjerne.forhold.varsler ∨ ∃ n g, u = .frafaller n g) _
    (by rintro y w (rfl | ⟨n, g, rfl⟩) h
        · rfl
        · exact h)
    (by intro y _; simp only [siForhold]; exact ⟨by split <;> simp, trivial⟩)
    (by rintro y w (rfl | ⟨n, g, rfl⟩) h
        · simp only [siForhold]; exact ⟨by split <;> simp, trivial⟩
        · exact h) (x := s.kjerne.forhold) rfl h1 hf
  refine ⟨hs, rfl, funext fun p => foldl_uendret fun u hu => ?_, h2.1, h2.2⟩
  rcases hf u hu with rfl | ⟨n, g, rfl⟩ <;> rfl

/-- E8: Fra enhver tilstand kan partene med ett brev hver komme til et utfall uten merker og innsigelser, der alt som
er krevd, er i sammenfall uten forutsetninger. Unntaket er etter endringsordren. `ps` er postene som er krevd. -/
theorem E8 [DecidableEq V] (s : Sak V) (hs : s.stengt = none) (ps : List Post)
    (hps : ∀ p, (s.kjerne.post p).stilling.erKrevd → p ∈ ps) (nr nr' : BrevNr) (t t' : Tid) :
    let s₁ := steg fasit s (.brev (brevTe s nr t))
    let s₂ := steg fasit s₁ (.brev (brevBh s₁ ps nr' t'))
    (∀ p, (s.kjerne.post p).stilling.erKrevd → ∃ n o, (s.kjerne.post p).stilling.versjon = some (n, o) ∧
      let u := utfall fasit s₂.kjerne p
      u.sammenfall = some (.gir o) ∧ u.utenForutsetninger = true ∧ u.godtatte = []) ∧
    ∀ d ∈ s₂.dokumentene, ∀ u e, harMerket fasit s₂ d u e = false := by
  obtain ⟨hs1, hd1, hp1, hf1, hv1⟩ := etter_brevTe s hs nr t
  have hb1 : brevTe s nr t ∈ (steg fasit s (.brev (brevTe s nr t))).brevene := by simp [steg_aapen hs, stegBrev]
  have ht1 : ∀ d ∈ s.dokumentene, d.brev.avsender = .te → .frafaller d.brev.nr .alle ∈ (brevTe s nr t).utsagn := by
    intro d hd ha
    simp only [brevTe, frafallAlle, dokumenteneTil, List.mem_cons, List.mem_map, List.mem_filter, decide_eq_true_eq]
    exact .inr ⟨d.brev, ⟨List.mem_map_of_mem _ hd, ha⟩, rfl⟩
  revert hs1 hd1 hp1 hf1 hv1 hb1
  generalize steg fasit s (.brev (brevTe s nr t)) = s₁
  intro hs1 hd1 hp1 hf1 hv1 hb1
  simp only [steg_aapen hs1]
  constructor
  · intro p hp
    rw [← hp1] at hp ⊢
    have hps' : p ∈ ps := hps p (by rw [← hp1]; exact hp)
    obtain ⟨n, o, hver, hk, hmem⟩ := krevd_av_erKrevd hps' hp
    refine ⟨n, o, hver, ?_⟩
    have hg := brevBh_godt (ps := ps) (nr := nr') (t := t') hk
    have hsv : (.svarer p none (likt o) : Utsagn V) ∈ (brevBh s₁ ps nr' t').egne fasit := by
      refine mem_egne.2 ⟨?_, .inr rfl⟩
      simp only [brevBh, List.mem_cons, List.mem_append, List.mem_flatMap]
      exact .inr (.inl (.inr ⟨p, hps', hmem⟩))
    have hB : Besvart o (alleVarsler s₁.kjerne ps) ((stegBrev fasit s₁ (brevBh s₁ ps nr' t')).kjerne.post p) :=
      foldl_til (Krevd o _) (Besvart o _) (godt p o) _ (fun y w hw h => krevd_staar y w hw h)
        (fun y h => svar_besvarer h) (fun y w hw h => besvart_staar y w hw h) hk hsv hg
    have hF : (stegBrev fasit s₁ (brevBh s₁ ps nr' t')).kjerne.forhold.stilling = .godkjent ∧
        (stegBrev fasit s₁ (brevBh s₁ ps nr' t')).kjerne.forhold.varsler = s₁.kjerne.forhold.varsler := by
      refine foldl_til (f := siForhold (oppslag fasit s₁.dok s₁.brevene))
        (fun y => y.stilling ≠ .trukket ∧ y.varsler = s₁.kjerne.forhold.varsler)
        (fun y => y.stilling = .godkjent ∧ y.varsler = s₁.kjerne.forhold.varsler) (godt p o)
        (.svarerForholdet none .godkjent) ?_ ?_ ?_ ⟨hf1, rfl⟩ (mem_egne.2 ⟨by simp [brevBh], .inr rfl⟩) hg
      · intro y w hw h
        unfold godt at hw
        split at hw
        · exact ⟨by simp [siForhold, h.1], h.2⟩
        · exact h
        · exact h
        · exact h
        · exact hw.elim
      · intro y h; exact ⟨by simp [siForhold, h.1], h.2⟩
      · intro y w hw h
        unfold godt at hw
        split at hw
        · exact ⟨by simp [siForhold, h.1], h.2⟩
        · exact h
        · exact h
        · exact h
        · exact hw.elim
    have hV : ∀ v ∈ alleVarsler s₁.kjerne ps, (stegBrev fasit s₁ (brevBh s₁ ps nr' t')).kjerne.varsel v p = .iTide := by
      intro v hv
      refine foldl_til (f := siVarsel fasit (oppslag fasit s₁.dok s₁.brevene) v p) (fun _ => True) (· = .iTide) (godt p o) (.iTide v .alle)
        (fun _ _ _ _ => trivial) (fun y _ => by simp [siVarsel, Gjelder.omfatter]) ?_ trivial
        (mem_egne.2 ⟨?_, .inr rfl⟩) hg
      · intro y w hw h
        unfold godt at hw
        split at hw
        · exact h
        · simp only [siVarsel]; split <;> simp_all
        · exact h
        · exact h
        · exact hw.elim
      · simp only [brevBh, List.mem_cons, List.mem_append, List.mem_map]
        exact .inr (.inl (.inl ⟨v, hv, rfl⟩))
    generalize (stegBrev fasit s₁ (brevBh s₁ ps nr' t')).kjerne = K at hB hF hV
    obtain ⟨n', k, hst, ho, hvk, _⟩ := hB
    have hby : ∀ v ∈ bygger K p, K.varsel v p = .iTide := by
      intro v hv
      simp only [bygger, hst, Stilling.kravet, List.mem_append] at hv
      rcases hv with hv | hv
      · exact hV v (hvk v hv)
      · rw [hF.2] at hv; exact hV v (by simp only [alleVarsler, List.mem_append]; exact .inl hv)
    have hm : ∀ st, st ≠ .iTide → medStilling fasit K p [] st = [] := by
      intro st hne
      simp only [medStilling, fasit, if_true, List.filter_eq_nil_iff, Bool.and_eq_true, decide_eq_true_eq, not_and]
      intro v hv _ h; rw [hby v hv] at h; exact hne h.symm
    simp only [utfall, Utfall.utenForutsetninger, hF.1, hm _ (show Varselstilling.aapen ≠ .iTide by decide),
      hm _ (show Varselstilling.uavklart ≠ .iTide by decide), hm _ (show Varselstilling.godtatt ≠ .iTide by decide), hst]
    simp [sammenfallet, erTapt, Svar.finn, likt, sammeVarsler, ho]
  · intro d hd u e
    have hd' : d ∈ s₁.dokumentene := hd
    cases ha : d.brev.avsender with
    | te =>
      exact frafalt_uten_merke (b := brevTe s nr t) (List.mem_append_left _ hb1) ha.symm (ht1 d (hd1 ▸ hd') ha) u e
    | bh =>
      refine frafalt_uten_merke (b := brevBh s₁ ps nr' t') (by simp [stegBrev]) ha.symm ?_ u e
      simp only [brevBh, frafallAlle, dokumenteneTil, List.mem_cons, List.mem_append, List.mem_map, List.mem_filter,
        decide_eq_true_eq]
      exact .inr (.inr ⟨d.brev, ⟨List.mem_map_of_mem _ hd', ha⟩, rfl⟩)

/-! ## `ps` finnes alltid -/

def Utsagn.poster : Utsagn V → List Post
  | .krever p _ | .svarer p _ _ | .godtarRegistrert p _ _ _ => [p]
  | _ => []

theorem siPost_ikkeKrevd {A : Oppslag V} {nr : BrevNr} {p : Post}
    {x : PostTilstand V} (hx : x.stilling = .ikkeKrevd ∧ x.sisteSvar = none) {u : Utsagn V} (hu : p ∉ u.poster) :
    let y := siPost fasit A nr p x u
    y.stilling = .ikkeKrevd ∧ y.sisteSvar = none := by
  cases u with
  | krever q k => have : q ≠ p := fun h => hu (by simp [Utsagn.poster, h]); simpa [siPost, this] using hx
  | svarer q paa sv => have : q ≠ p := fun h => hu (by simp [Utsagn.poster, h]); simpa [siPost, this] using hx
  | trekker q => simp only [siPost]; split <;> simp [hx, Stilling.trekk]
  | trekkerPaaberopelsen => simp [siPost, hx, Stilling.trekk, fasit]
  | godtarTrekket d q => simp only [siPost]; split <;> simp [hx, Stilling.trekk]
  | viserTil q vs => simp only [siPost, hx.1]; split <;> exact hx
  | godtar q t => simp only [siPost, hx.1, hx.2]; split <;> exact hx
  | godtarRegistrert q d k t => have : q ≠ p := fun h => hu (by simp [Utsagn.poster, h]); simpa [siPost, this] using hx
  | forSent v g => simpa [siPost, svarPaaHenvisningen, hx.1] using hx.2
  | iTide v g => simpa [siPost, svarPaaHenvisningen, hx.1] using hx.2
  | _ => exact hx

/-- I hver sak er bare endelig mange poster krevd, så E8 gjelder for alle forløp. -/
theorem endelig_mange (h : List (Hendelse V)) :
    ∃ ps : List Post, ∀ p, ((kjoer fasit h).kjerne.post p).stilling.erKrevd → p ∈ ps := by
  have : ∃ ps : List Post, ∀ p, p ∉ ps →
      ((kjoer fasit h).kjerne.post p).stilling = .ikkeKrevd ∧ ((kjoer fasit h).kjerne.post p).sisteSvar = none := by
    refine foldl_bevarer (f := steg fasit) (l := h) (x := tom) (fun s : Sak V => ∃ ps : List Post, ∀ p, p ∉ ps →
      (s.kjerne.post p).stilling = .ikkeKrevd ∧ (s.kjerne.post p).sisteSvar = none)
      ⟨[], fun p _ => ⟨rfl, rfl⟩⟩ fun s e _ ⟨ps, hps⟩ => ?_
    by_cases hs : s.stengt = none
    · rw [steg_aapen hs]
      cases e with
      | brev b =>
        refine ⟨ps ++ b.utsagn.flatMap Utsagn.poster, fun p hp => ?_⟩
        simp only [List.mem_append, not_or, List.mem_flatMap, not_exists, not_and] at hp
        exact foldl_bevarer (fun y : PostTilstand V => y.stilling = .ikkeKrevd ∧ y.sisteSvar = none) (hps p hp.1)
          fun y u hu hy => siPost_ikkeKrevd hy (hp.2 u (mem_egne.1 hu).1)
      | dokument d => exact ⟨ps, hps⟩
      | ordre a dager => exact ⟨ps, hps⟩
    · rw [steg_stengt hs]; exact ⟨ps, hps⟩
  obtain ⟨ps, hps⟩ := this
  refine ⟨ps, fun p hp => Decidable.byContradiction fun hn => ?_⟩
  rw [(hps p hn).1] at hp; exact hp

/-! ## Hvor mange brev det koster å føre en sak inn i løsningen -/

/-- Et brev med `hode` og ett utsagn om hver post i `ps`, sett fra posten `p`. -/
theorem post_etter {A B : PostTilstand V → Prop} {O : Oppslag V} {nr : BrevNr} {p : Post} {ps : List Post} {b : Brev V}
    (hode : List (Utsagn V)) (mk : Post → Utsagn V) (hb : b.utsagn = hode ++ ps.map mk)
    (hpart : (mk p).part = some b.avsender) (hp : p ∈ ps) (hh : ∀ u ∈ hode, ∀ x, siPost fasit O nr p x u = x)
    (hq : ∀ q, q ≠ p → ∀ x, siPost fasit O nr p x (mk q) = x) (h : ∀ x, A x ∨ B x → B (siPost fasit O nr p x (mk p)))
    {x : PostTilstand V} (hx : A x) : B ((b.egne fasit).foldl (siPost fasit O nr p) x) := by
  refine foldl_til (fun x => A x ∨ B x) B (fun w => (∀ x, siPost fasit O nr p x w = x) ∨ w = mk p) (mk p) ?_ h ?_
    (.inl hx) (mem_egne.2 ⟨by rw [hb, List.mem_append, List.mem_map]; exact .inr ⟨p, hp, rfl⟩, .inr hpart⟩) ?_
  · rintro y w (hw | rfl) hy
    · rw [hw]; exact hy
    · exact .inr (h y hy)
  · rintro y w (hw | rfl) hy
    · rw [hw]; exact hy
    · exact h y (.inr hy)
  · intro w hw
    have := (mem_egne.1 hw).1
    rw [hb, List.mem_append, List.mem_map] at this
    rcases this with hw | ⟨q, _, rfl⟩
    · exact .inl (hh w hw)
    · by_cases hqp : q = p
      · exact .inr (by rw [hqp])
      · exact .inl (hq q hqp)

/-- Kravet, svaret og godtakelsen for hver post, slik partene er blitt stående utenfor løsningen. -/
structure Avtalt (V : Type) where
  krav : Post → Krav V
  svar : Post → Svar V
  tilfeller : Post → List (List Varsel)

def kravbrev (a : Avtalt V) (ps : List Post) (vs : List Varsel) (nr : BrevNr) (t : Tid) : Brev V :=
  ⟨nr, .te, t, [.paaberoper vs] ++ ps.map fun p => .krever p (a.krav p)⟩
def svarbrev (a : Avtalt V) (ps : List Post) (nr : BrevNr) (t : Tid) : Brev V :=
  ⟨nr, .bh, t, [.svarerForholdet none .godkjent] ++ ps.map fun p => .svarer p none (a.svar p)⟩
def godtakelsesbrev (a : Avtalt V) (ps : List Post) (nr : BrevNr) (t : Tid) : Brev V :=
  ⟨nr, .te, t, [] ++ ps.map fun p => .godtar p (a.tilfeller p)⟩

/-- Er alt sagt utenfor løsningen, trenger partene høyst tre brev for at løsningen skal vise hva de er blitt stående
ved: kravet, svaret og godtakelsen. Det gjelder uansett hvor mange dokumenter og poster det er. -/
theorem tre_brev (s : Sak V) (hs : s.stengt = none) (hk : s.kjerne = tomKjerne) (ps : List Post) (a : Avtalt V)
    (vs : List Varsel) (n₁ n₂ n₃ : BrevNr) (t₁ t₂ t₃ : Tid) (p : Post) (hp : p ∈ ps) :
    let s' := kjoerFra fasit s [.brev (kravbrev a ps vs n₁ t₁), .brev (svarbrev a ps n₂ t₂),
      .brev (godtakelsesbrev a ps n₃ t₃)]
    (s'.kjerne.post p).stilling = .godtatt n₁ (a.krav p) (a.svar p) (a.tilfeller p) := by
  simp only [kjoerFra, List.foldl_cons, List.foldl_nil, steg_aapen hs]
  rw [steg_aapen (s := stegBrev fasit s _) hs, steg_aapen (s := stegBrev fasit (stegBrev fasit s _) _) hs]
  have h1 : ((stegBrev fasit s (kravbrev a ps vs n₁ t₁)).kjerne.post p) = ⟨.krevd n₁ (a.krav p) none, none, none⟩ :=
    post_etter (A := fun x => x = {}) (B := fun x => x = ⟨.krevd n₁ (a.krav p) none, none, none⟩) _ _ rfl rfl hp
      (by intro u hu x; simp only [List.mem_singleton] at hu; subst hu; rfl)
      (fun q hq x => by simp [siPost, hq]) (by rintro x (rfl | rfl) <;> simp [siPost, kravbrev]) (by rw [hk]; rfl)
  have h2 : ((stegBrev fasit (stegBrev fasit s (kravbrev a ps vs n₁ t₁)) (svarbrev a ps n₂ t₂)).kjerne.post p) =
      ⟨.krevd n₁ (a.krav p) (some (a.svar p)), some (n₁, a.krav p, a.svar p), none⟩ :=
    post_etter (A := fun x => x = ⟨.krevd n₁ (a.krav p) none, none, none⟩)
      (B := fun x => x = ⟨.krevd n₁ (a.krav p) (some (a.svar p)), some (n₁, a.krav p, a.svar p), none⟩) _ _ rfl rfl hp
      (by intro u hu x; simp only [List.mem_singleton] at hu; subst hu; rfl)
      (fun q hq x => by simp [siPost, hq])
      (by rintro x (rfl | rfl) <;> simp [siPost, besvarDetSomStaar, medHenvisningen, besvart]) h1
  exact post_etter (A := fun x => x = ⟨.krevd n₁ (a.krav p) (some (a.svar p)), some (n₁, a.krav p, a.svar p), none⟩)
    (B := fun x => x.sisteSvar = some (n₁, a.krav p, a.svar p) ∧
      x.stilling = .godtatt n₁ (a.krav p) (a.svar p) (a.tilfeller p)) _ _ rfl rfl hp
    (by intro u hu; simp at hu) (fun q hq x => by simp [siPost, hq])
    (by rintro x (rfl | ⟨h, _⟩)
        · simp [siPost]
        · simp [siPost, h]) h2 |>.2

/-- Har byggherren registrert et svar for hver post, trenger totalentreprenøren bare ett brev for å godta dem alle. -/
theorem ett_brev_fra_totalentreprenoeren (s : Sak V) (hs : s.stengt = none) (ps : List Post) (d : Post → BrevNr)
    (a : Avtalt V) (hd : ∀ p ∈ ps, (oppslag fasit s.dok s.brevene).svar (d p) p = some (a.svar p)) (nr : BrevNr) (t : Tid)
    (p : Post) (hp : p ∈ ps) :
    ((steg fasit s (.brev ⟨nr, .te, t, [] ++ ps.map fun p => .godtarRegistrert p (d p) (a.krav p) (a.tilfeller p)⟩)).kjerne.post
      p).stilling = .godtatt nr (a.krav p) (a.svar p) (a.tilfeller p) := by
  rw [steg_aapen hs]
  exact post_etter (A := fun _ => True) (B := fun x => x.stilling = .godtatt nr (a.krav p) (a.svar p) (a.tilfeller p))
    _ _ rfl rfl hp (by intro u hu; simp at hu) (fun q hq x => by simp [siPost, hq])
    (fun x _ => by simp [siPost, hd p hp]) trivial

/-- Har totalentreprenøren registrert et krav for hver post, trenger byggherren bare ett brev for å svare på dem alle. -/
theorem ett_brev_fra_byggherren (s : Sak V) (hs : s.stengt = none) (ps : List Post) (d : Post → BrevNr)
    (a : Avtalt V) (hd : ∀ p ∈ ps, (oppslag fasit s.dok s.brevene).krav (d p) p = some (a.krav p)) (nr : BrevNr) (t : Tid)
    (p : Post) (hp : p ∈ ps) :
    ((steg fasit s (.brev ⟨nr, .bh, t, [] ++ ps.map fun p => .svarer p (some (d p)) (a.svar p)⟩)).kjerne.post p).stilling =
      .krevd (d p) (a.krav p) (some (a.svar p)) := by
  rw [steg_aapen hs]
  exact post_etter (A := fun _ => True) (B := fun x => x.stilling = .krevd (d p) (a.krav p) (some (a.svar p)))
    _ _ rfl rfl hp (by intro u hu; simp at hu) (fun q hq x => by simp [siPost, hq])
    (fun x _ => by simp [siPost, hd p hp, besvart]) trivial

end Streng
