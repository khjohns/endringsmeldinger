import E3
import E7

/-! # E8: Det finnes alltid en vei ut -/

namespace Hovedlinjen
variable {V : Type}

theorem siste_ny {f : Innslag V → Bool} {l m : List (Innslag V)} {x : Innslag V}
    (hm : ∀ y ∈ m, y = x) (h0 : m ≠ []) (hf : f x = true) : siste f (l ++ m) = some x := by
  obtain ⟨ys, z, rfl⟩ : ∃ ys z, m = ys ++ [z] := by
    cases h : m.getLast? with
    | none => exact absurd (List.getLast?_eq_none_iff.1 h) h0
    | some z => obtain ⟨ys, h⟩ := List.getLast?_eq_some_iff.1 h; exact ⟨ys, z, h⟩
  obtain rfl := hm z (by simp)
  simp [siste, List.filter_append, hf, ← List.append_assoc]

theorem siste_uendret {f : Innslag V → Bool} {l m : List (Innslag V)} (hm : ∀ y ∈ m, f y = false) :
    siste f (l ++ m) = siste f l := by
  have : m.filter f = [] := List.filter_eq_nil_iff.2 (by simpa using hm)
  simp [siste, List.filter_append, this]

theorem siste_sann (l : List (Innslag V)) : l.getLast? = siste (fun _ => true) l := by
  unfold siste; rw [List.filter_eq_self.2 (fun _ _ => rfl)]

theorem ordreI_ingen {b : Brev V} (h : ∀ n, Del.endringsordre n ∉ b.deler) : ordreI b = none := by
  unfold ordreI
  split
  · rw [List.findSome?_eq_none_iff]
    intro d hd
    split
    · exact absurd hd (h _)
    · rfl
  · rfl

/-! ## Et kort brev som bare viser til de eldre -/

/-- **E8, egne merker.** En part kan alene ta bort alle sine egne merker med ett brev, uten at utfallet
endres for noen post. Det er å frafalle standpunktene (R5). -/
theorem E8_egne [DecidableEq V] (s : Sak V) (q : Part) (nr : BrevNr) (t : Tid) (hs : s.stengt = none) :
    ∃ b : Brev V, b.avsender = q ∧ b.nr = nr ∧ b.tid = t ∧
      (∀ m ∈ (steg fasit s b).merker, m ∈ s.merker ∧ m.utsagn.part ≠ q) ∧
      ∀ p, utfall fasit (steg fasit s b) p = utfall fasit s p := by
  refine ⟨⟨nr, q, .sendt, t, s.merker.map fun m => .avklarer m.brev⟩, rfl, rfl, rfl, ?_, ?_⟩
  · intro m hm
    rw [steg_aapen _ _ _ hs] at hm
    simp only [nyeMerker, List.mem_append, List.mem_filter, Bool.and_eq_true, Bool.not_eq_true'] at hm
    rcases hm with ⟨hm, ⟨ha, _⟩, _⟩ | hm
    · refine ⟨hm, fun hq => ?_⟩
      have : avklarer fasit (⟨nr, q, .sendt, t, s.merker.map fun m => .avklarer m.brev⟩ : Brev V) m = true := by
        simp only [avklarer, fasit_avklaringVirker, hq, decide_true, Brev.sendt, Bool.true_or,
          Bool.true_and, List.any_eq_true]
        exact ⟨_, List.mem_map.2 ⟨m, hm, rfl⟩, by simp⟩
      rw [this] at ha; simp at ha
    · obtain ⟨d, hd, hx⟩ := List.mem_filterMap.1 hm
      obtain ⟨m', _, rfl⟩ := List.mem_map.1 hd
      simp [merkeFor] at hx
  · intro p
    apply E3 <;> intros <;> simp_all

/-! ## Begge partene -/

/-- Kravet som står for posten, med varslene det bygger på nå. -/
def kravetI (s : Sak V) (p : Post) : Option (Krav V) :=
  (stilling fasit s p).kravet.map fun (nr, k) => ⟨k.oppgjoer, kravetsVarsler fasit s p nr k⟩

theorem kravetI_med {s : Sak V} {p : Post} {k : Krav V} (h : kravetI s p = some k) :
    ∃ x, x ∈ s.linje (.post p) := by
  unfold kravetI at h
  obtain ⟨nk, h1, _⟩ := Option.map_eq_some'.1 h
  exact stilling_kravet_med h1

/-- Totalentreprenøren påberoper forholdet, krever det samme som før for hver post, med de samme
varslene, og viser til de eldre brevene. -/
def brev1 (s : Sak V) (nr : BrevNr) (t : Tid) : Brev V where
  nr := nr
  avsender := .te
  kanal := .sendt
  tid := t
  deler := .sier (.paaberoper (forholdsvarsler (s.linje .forholdet))) ::
    s.poster.filterMap (fun p => (kravetI s p).map fun k => .sier (.krever p k)) ++
    s.merker.map fun m => .avklarer m.brev

/-- Byggherren godkjenner forholdet og det som er krevd, frafaller innsigelsene mot varslene kravene
bygger på, og viser til de eldre brevene. -/
def brev2 (s : Sak V) (nr₁ nr : BrevNr) (t : Tid) : Brev V where
  nr := nr
  avsender := .bh
  kanal := .sendt
  tid := t
  deler := .sier .godkjennerForholdet ::
    s.poster.filterMap (fun p => (kravetI s p).map fun k =>
      .sier (.svarer p ⟨nr₁, [([], k.oppgjoer)]⟩)) ++
    (s.poster.flatMap (bygger fasit s)).map (fun v => .sier (.frafallerInnsigelsen v)) ++
    s.merker.map fun m => .avklarer m.brev

theorem sier_brev1 {s : Sak V} {nr t} {u : Utsagn V} : Del.sier u ∈ (brev1 s nr t).deler ↔
    u = .paaberoper (forholdsvarsler (s.linje .forholdet)) ∨
      ∃ p ∈ s.poster, ∃ k, kravetI s p = some k ∧ u = .krever p k := by
  simp only [brev1, List.cons_append, List.mem_cons, Del.sier.injEq, List.mem_append,
    List.mem_filterMap, Option.map_eq_some', List.mem_map, reduceCtorEq, and_false, exists_false, or_false]
  constructor
  · rintro (h | ⟨p, hp, k, hk, h⟩)
    · exact .inl h
    · exact .inr ⟨p, hp, k, hk, h.symm⟩
  · rintro (h | ⟨p, hp, k, hk, h⟩)
    · exact .inl h
    · exact .inr ⟨p, hp, k, hk, h.symm⟩

theorem sier_brev2 {s : Sak V} {nr₁ nr t} {u : Utsagn V} : Del.sier u ∈ (brev2 s nr₁ nr t).deler ↔
    u = .godkjennerForholdet ∨
      (∃ p ∈ s.poster, ∃ k, kravetI s p = some k ∧ u = .svarer p ⟨nr₁, [([], k.oppgjoer)]⟩) ∨
      ∃ v, (∃ p ∈ s.poster, v ∈ bygger fasit s p) ∧ u = .frafallerInnsigelsen v := by
  simp only [brev2, List.cons_append, List.mem_cons, Del.sier.injEq, List.mem_append,
    List.mem_filterMap, Option.map_eq_some', List.mem_map, reduceCtorEq, and_false, exists_false, or_false,
    List.mem_flatMap]
  constructor
  · rintro (h | (⟨p, hp, k, hk, h⟩ | ⟨v, h, h'⟩))
    · exact .inl h
    · exact .inr (.inl ⟨p, hp, k, hk, h.symm⟩)
    · exact .inr (.inr ⟨v, h, h'.symm⟩)
  · rintro (h | ⟨p, hp, k, hk, h⟩ | ⟨v, h, h'⟩)
    · exact .inl h
    · exact .inr (.inl ⟨p, hp, k, hk, h.symm⟩)
    · exact .inr (.inr ⟨v, h, h'.symm⟩)

/-- Et brev fra løsningen legger bare til det nye, uten unntak. -/
theorem nytt_i_sendt {s : Sak V} {b : Brev V} (hb : b.sendt = true)
    (hp : ∀ u, Del.sier u ∈ b.deler → u.part = b.avsender) (e : Emne) :
    ∃ m, nyLinje fasit s b e = s.linje e ++ m ∧
      ∀ y, y ∈ m ↔ ∃ u, Del.sier u ∈ b.deler ∧ u.emne = e ∧ y = ⟨b.nr, b.paa u, u, fun _ => false⟩ := by
  have hun : ∀ u, unntattFor fasit s b u = fun _ => false := by
    intro u; funext p; unfold unntattFor; split <;> simp [hb]
  refine ⟨_, nyLinje_sist _ _ _ (.inr hb), fun y => ?_⟩
  rw [List.mem_filterMap]
  constructor
  · rintro ⟨d, hd, hx⟩
    obtain ⟨u, rfl, he, _, _, rfl⟩ := innslagFor_some hx
    exact ⟨u, hd, he, by rw [hun]⟩
  · rintro ⟨u, hu, he, rfl⟩
    exact ⟨_, hu, by simp [innslagFor, he, egetUtsagn, hp u hu, gaarInn, hb, hun]⟩

theorem ingen_nye_merker {s : Sak V} {b : Brev V} (hs : s.stengt = none) (hb : b.sendt = true) :
    ∀ m ∈ (steg fasit s b).merker, m ∈ s.merker ∧ avklarer fasit b m = false := by
  intro m hm
  rw [steg_aapen _ _ _ hs] at hm
  simp only [nyeMerker, List.mem_append, List.mem_filter, Bool.and_eq_true, Bool.not_eq_true'] at hm
  rcases hm with ⟨hm, ⟨ha, _⟩, _⟩ | hm
  · exact ⟨hm, ha⟩
  · obtain ⟨d, _, hx⟩ := List.mem_filterMap.1 hm
    unfold merkeFor at hx
    split at hx
    · rename_i u _
      have : s.poster.filter (unntattFor fasit s b u) = [] := by
        rw [List.filter_eq_nil_iff]; intro p _; unfold unntattFor; split <;> simp [hb]
      split at hx
      · simp at hx
      · simp [gaarInn, hb, this] at hx
    · simp at hx

variable [DecidableEq V]

/-- Nummeret er ikke brukt i en henvisning (S15). -/
def UbruktNummer (s : Sak V) (nr : BrevNr) : Prop :=
  ∀ p nr' vs, (henvisningene fasit (s.linje (.grunnlag p))).2 = some (nr', vs) → nr' ≠ nr

/-- **E8.** Fra enhver tilstand i en sak uten utsendt endringsordre kan partene med to brev, ett fra hver,
komme til et utfall uten merker og uten åpne eller uavklarte innsigelser, der det er sammenfall uten
forutsetninger om alt som er krevd. -/
theorem E8 (h : List (Brev V)) (hs : (kjoer fasit h).stengt = none) (nr₁ nr₂ : BrevNr) (t₁ t₂ : Tid)
    (hny : UbruktNummer (kjoer fasit h) nr₁) :
    ∃ b₁ b₂ : Brev V, (b₁.avsender = .te ∧ b₁.kanal = .sendt ∧ b₁.nr = nr₁ ∧ b₁.tid = t₁) ∧
      (b₂.avsender = .bh ∧ b₂.kanal = .sendt ∧ b₂.nr = nr₂ ∧ b₂.tid = t₂) ∧
      let s' := kjoer fasit (h ++ [b₁, b₂])
      s'.merker = [] ∧ s'.stengt = none ∧
      ∀ p, (utfall fasit s' p).aapne = [] ∧ (utfall fasit s' p).uavklarte = [] ∧
        ∀ k, kravetI (kjoer fasit h) p = some k →
          (utfall fasit s' p).sammenfall = some (.gir k.oppgjoer) ∧
          (utfall fasit s' p).utenForutsetninger = true := by
  refine ⟨brev1 (kjoer fasit h) nr₁ t₁, brev2 (kjoer fasit h) nr₁ nr₂ t₂,
    ⟨rfl, rfl, rfl, rfl⟩, ⟨rfl, rfl, rfl, rfl⟩, ?_⟩
  have hmed : ∀ p k, kravetI (kjoer fasit h) p = some k → p ∈ (kjoer fasit h).poster := by
    intro p k hk
    obtain ⟨x, hx⟩ := kravetI_med hk
    exact poster_med h p x hx
  have e0 : kjoer fasit (h ++ [brev1 (kjoer fasit h) nr₁ t₁, brev2 (kjoer fasit h) nr₁ nr₂ t₂]) =
      steg fasit (steg fasit (kjoer fasit h) (brev1 (kjoer fasit h) nr₁ t₁))
        (brev2 (kjoer fasit h) nr₁ nr₂ t₂) := by
    simp [kjoer, kjoerFra]
  rw [e0]
  generalize kjoer fasit h = s at *
  generalize hb1 : brev1 s nr₁ t₁ = b₁
  generalize hb2 : brev2 s nr₁ nr₂ t₂ = b₂
  have sn1 : b₁.sendt = true := by rw [← hb1]; rfl
  have sn2 : b₂.sendt = true := by rw [← hb2]; rfl
  have pa1 : ∀ u, Del.sier u ∈ b₁.deler → u.part = b₁.avsender := by
    rw [← hb1]; intro u hu
    rcases sier_brev1.1 hu with rfl | ⟨_, _, _, _, rfl⟩ <;> rfl
  have pa2 : ∀ u, Del.sier u ∈ b₂.deler → u.part = b₂.avsender := by
    rw [← hb2]; intro u hu
    rcases sier_brev2.1 hu with rfl | ⟨_, _, _, _, rfl⟩ | ⟨_, _, rfl⟩ <;> rfl
  have hs1 : (steg fasit s b₁).stengt = none := by
    simp only [steg_aapen _ _ _ hs, hs]
    rw [ordreI_ingen (by intro n hn; rw [← hb1] at hn; simp [brev1] at hn)]; rfl
  have hs2 : (steg fasit (steg fasit s b₁) b₂).stengt = none := by
    simp only [steg_aapen _ _ _ hs1, hs1]
    rw [ordreI_ingen (by intro n hn; rw [← hb2] at hn; simp [brev2] at hn)]; rfl
  -- merkene
  refine ⟨?_, hs2, ?_⟩
  · apply List.eq_nil_iff_forall_not_mem.2
    intro m hm
    obtain ⟨hm, ha2⟩ := ingen_nye_merker hs1 sn2 m hm
    obtain ⟨hm, ha1⟩ := ingen_nye_merker hs sn1 m hm
    cases hq : m.utsagn.part with
    | te =>
      have : avklarer fasit b₁ m = true := by
        rw [← hb1]
        simp only [avklarer, fasit_avklaringVirker, hq, brev1, decide_true, Brev.sendt, Bool.true_or,
          Bool.true_and, List.any_eq_true]
        exact ⟨.avklarer m.brev, List.mem_append.2 (.inr (List.mem_map.2 ⟨m, hm, rfl⟩)), by simp⟩
      rw [this] at ha1; simp at ha1
    | bh =>
      have : avklarer fasit b₂ m = true := by
        rw [← hb2]
        simp only [avklarer, fasit_avklaringVirker, hq, brev2, decide_true, Brev.sendt, Bool.true_or,
          Bool.true_and, List.any_eq_true]
        exact ⟨.avklarer m.brev, List.mem_append.2 (.inr (List.mem_map.2 ⟨m, hm, rfl⟩)), by simp⟩
      rw [this] at ha2; simp at ha2
  intro p
  -- rekkene
  have L1 : ∀ e, (steg fasit s b₁).linje e = nyLinje fasit s b₁ e := by
    intro e; rw [steg_aapen _ _ _ hs]
  have L2 : ∀ e, (steg fasit (steg fasit s b₁) b₂).linje e = nyLinje fasit (steg fasit s b₁) b₂ e := by
    intro e; rw [steg_aapen _ _ _ hs1]
  -- forholdet
  have hF : forholdet ((steg fasit (steg fasit s b₁) b₂).linje .forholdet) = .godkjent ∧
      forholdsvarsler ((steg fasit (steg fasit s b₁) b₂).linje .forholdet) =
        forholdsvarsler (s.linje .forholdet) := by
    obtain ⟨m₁, e₁, h₁⟩ := nytt_i_sendt (s := s) sn1 pa1 .forholdet
    obtain ⟨m₂, e₂, h₂⟩ := nytt_i_sendt (s := steg fasit s b₁) sn2 pa2 .forholdet
    rw [L2, e₂, L1, e₁]
    have g₁ : ∀ y ∈ m₁, y = ⟨b₁.nr, ⟨b₁.tid, 0⟩, .paaberoper (forholdsvarsler (s.linje .forholdet)), fun _ => false⟩ := by
      intro y hy
      obtain ⟨u, hu, he, rfl⟩ := (h₁ y).1 hy
      rw [← hb1] at hu
      rcases sier_brev1.1 hu with rfl | ⟨_, _, _, _, rfl⟩
      · rfl
      · simp [Utsagn.emne] at he
    have n₁ : m₁ ≠ [] := by
      refine List.ne_nil_of_mem ((h₁ _).2
        ⟨.paaberoper (forholdsvarsler (s.linje .forholdet)), ?_, rfl, rfl⟩)
      · rw [← hb1]; exact sier_brev1.2 (.inl rfl)
    have g₂ : ∀ y ∈ m₂, y = ⟨b₂.nr, ⟨b₂.tid, 1⟩, .godkjennerForholdet, fun _ => false⟩ := by
      intro y hy
      obtain ⟨u, hu, he, rfl⟩ := (h₂ y).1 hy
      rw [← hb2] at hu
      rcases sier_brev2.1 hu with rfl | ⟨_, _, _, _, rfl⟩ | ⟨_, _, rfl⟩
      · rfl
      · simp [Utsagn.emne] at he
      · simp [Utsagn.emne] at he
    have n₂ : m₂ ≠ [] := by
      refine List.ne_nil_of_mem ((h₂ _).2 ⟨.godkjennerForholdet, ?_, rfl, rfl⟩)
      · rw [← hb2]; exact sier_brev2.2 (.inl rfl)
    constructor
    · unfold forholdet
      rw [siste_uendret (f := fra .te) (fun y hy => by rw [g₂ y hy]; rfl), siste_ny g₁ n₁ rfl,
        siste_ny g₂ n₂ rfl, siste_sann, siste_ny g₂ n₂ rfl]
    · conv => lhs; unfold forholdsvarsler
      rw [siste_uendret (f := erPaaberopelse) (fun y hy => by rw [g₂ y hy]; rfl), siste_ny g₁ n₁ rfl]
  cases hk : kravetI s p with
  | none =>
    -- brevene sier ikke noe om posten, og ikke noe krav står
    have u1 : ∀ u, Del.sier u ∈ b₁.deler → u.emne ≠ .post p := by
      intro u hu he
      rw [← hb1] at hu
      rcases sier_brev1.1 hu with rfl | ⟨q, _, k, hq, rfl⟩
      · simp [Utsagn.emne] at he
      · simp only [Utsagn.emne, Emne.post.injEq] at he; subst he; rw [hk] at hq; simp at hq
    have u2 : ∀ u, Del.sier u ∈ b₂.deler → u.emne ≠ .post p := by
      intro u hu he
      rw [← hb2] at hu
      rcases sier_brev2.1 hu with rfl | ⟨q, _, k, hq, rfl⟩ | ⟨_, _, rfl⟩
      · simp [Utsagn.emne] at he
      · simp only [Utsagn.emne, Emne.post.injEq] at he; subst he; rw [hk] at hq; simp at hq
      · simp [Utsagn.emne] at he
    have st : stilling fasit (steg fasit (steg fasit s b₁) b₂) p = stilling fasit s p := by
      apply stilling_kongr
      · rw [L2, nyLinje_uroert _ _ _ _ fun u hu he => absurd he (u2 u hu), L1,
          nyLinje_uroert _ _ _ _ fun u hu he => absurd he (u1 u hu)]
      · intro _ _ _ _ _
        rw [krav_uroert hs1 u2, krav_uroert hs u1]
    have hb : bygger fasit (steg fasit (steg fasit s b₁) b₂) p = [] := by
      unfold bygger; rw [st]
      have : (stilling fasit s p).kravet = none := by simpa [kravetI] using hk
      rw [this]
    simp [utfall, medStilling, hb]
  | some k =>
    have hp := hmed p k hk
    obtain ⟨m₁, e₁, h₁⟩ := nytt_i_sendt (s := s) sn1 pa1 (.post p)
    obtain ⟨m₂, e₂, h₂⟩ := nytt_i_sendt (s := steg fasit s b₁) sn2 pa2 (.post p)
    have g₁ : ∀ y ∈ m₁, y = ⟨b₁.nr, ⟨b₁.tid, 0⟩, .krever p k, fun _ => false⟩ := by
      intro y hy
      obtain ⟨u, hu, he, rfl⟩ := (h₁ y).1 hy
      rw [← hb1] at hu
      rcases sier_brev1.1 hu with rfl | ⟨q, _, k', hq, rfl⟩
      · simp [Utsagn.emne] at he
      · simp only [Utsagn.emne, Emne.post.injEq] at he; subst he; rw [hk] at hq; cases hq; rfl
    have n₁ : m₁ ≠ [] := by
      refine List.ne_nil_of_mem ((h₁ _).2 ⟨.krever p k, ?_, rfl, rfl⟩)
      rw [← hb1]; exact sier_brev1.2 (.inr ⟨p, hp, k, hk, rfl⟩)
    have g₂ : ∀ y ∈ m₂, y = ⟨b₂.nr, ⟨b₂.tid, 1⟩, .svarer p ⟨nr₁, [([], k.oppgjoer)]⟩, fun _ => false⟩ := by
      intro y hy
      obtain ⟨u, hu, he, rfl⟩ := (h₂ y).1 hy
      rw [← hb2] at hu
      rcases sier_brev2.1 hu with rfl | ⟨q, _, k', hq, rfl⟩ | ⟨_, _, rfl⟩
      · simp [Utsagn.emne] at he
      · simp only [Utsagn.emne, Emne.post.injEq] at he; subst he; rw [hk] at hq; cases hq; rfl
      · simp [Utsagn.emne] at he
    have n₂ : m₂ ≠ [] := by
      refine List.ne_nil_of_mem ((h₂ _).2 ⟨.svarer p ⟨nr₁, [([], k.oppgjoer)]⟩, ?_, rfl, rfl⟩)
      rw [← hb2]; exact sier_brev2.2 (.inr (.inl ⟨p, hp, k, hk, rfl⟩))
    have hkr : (steg fasit (steg fasit s b₁) b₂).krav nr₁ p = some (k, b₁.tid) := by
      have k2 : kravI fasit b₂ p = none := by
        cases hx : kravI fasit b₂ p with
        | none => rfl
        | some kt =>
          have := (kravI_some (k := kt.1) (t := kt.2) hx).1
          rw [← hb2] at this
          rcases sier_brev2.1 this with h | ⟨_, _, _, _, h⟩ | ⟨_, _, h⟩ <;> simp at h
      have k1 : kravI fasit b₁ p = some (k, b₁.tid) := by
        cases hx : kravI fasit b₁ p with
        | none =>
          unfold kravI at hx
          rw [List.findSome?_eq_none_iff] at hx
          have : Del.sier (.krever p k) ∈ b₁.deler := by
            rw [← hb1]; exact sier_brev1.2 (.inr ⟨p, hp, k, hk, rfl⟩)
          have := hx _ this
          simp [egetUtsagn, pa1 (.krever p k) (by rw [← hb1]; exact sier_brev1.2 (.inr ⟨p, hp, k, hk, rfl⟩))] at this
        | some kt =>
          obtain ⟨hd, _, ht⟩ := kravI_some (k := kt.1) (t := kt.2) hx
          rw [← hb1] at hd
          rcases sier_brev1.1 hd with h | ⟨q, _, k', hq, h⟩
          · simp at h
          · simp only [Utsagn.krever.injEq] at h
            obtain ⟨rfl, h⟩ := h
            rw [hk] at hq; cases hq
            rw [← h, ← ht]
      have hn1 : nr₁ = b₁.nr := by rw [← hb1]; rfl
      have : (steg fasit s b₁).krav nr₁ p = some (k, b₁.tid) := by
        rw [steg_aapen _ _ _ hs]; dsimp only; rw [if_pos hn1, k1]; rfl
      rw [steg_aapen _ _ _ hs1]; dsimp only; rw [k2]
      split
      · exact this
      · exact this
    have st : stilling fasit (steg fasit (steg fasit s b₁) b₂) p =
        .besvart nr₁ k ⟨nr₁, [([], k.oppgjoer)]⟩ := by
      have hl : (steg fasit (steg fasit s b₁) b₂).linje (.post p) = (s.linje (.post p) ++ m₁) ++ m₂ := by
        rw [L2, e₂, L1, e₁]
      unfold stilling
      dsimp only
      rw [hl, siste_sann, siste_ny g₂ n₂ rfl]
      dsimp only
      rw [siste_uendret (f := fra .te) (fun y hy => by rw [g₂ y hy]; rfl), siste_ny g₁ n₁ rfl]
      dsimp only
      unfold stillingEtterSvar
      dsimp only
      rw [hl, siste_uendret (f := erKrav) (fun y hy => by rw [g₂ y hy]; rfl), siste_ny g₁ n₁ rfl, hkr]
      dsimp only
      rw [ikke_eldre]
      rfl
    have hb : bygger fasit (steg fasit (steg fasit s b₁) b₂) p = bygger fasit s p := by
      obtain ⟨⟨nr, k₀⟩, h1, h2⟩ := Option.map_eq_some'.1 hk
      have hg : (steg fasit (steg fasit s b₁) b₂).linje (.grunnlag p) = s.linje (.grunnlag p) := by
        rw [L2, nyLinje_uroert _ _ _ _ fun u hu he => ?_, L1, nyLinje_uroert _ _ _ _ fun u hu he => ?_]
        · rw [← hb1] at hu
          rcases sier_brev1.1 hu with rfl | ⟨_, _, _, _, rfl⟩ <;> simp [Utsagn.emne] at he
        · rw [← hb2] at hu
          rcases sier_brev2.1 hu with rfl | ⟨_, _, _, _, rfl⟩ | ⟨_, _, rfl⟩ <;> simp [Utsagn.emne] at he
      have hv : kravetsVarsler fasit (steg fasit (steg fasit s b₁) b₂) p nr₁ k =
          kravetsVarsler fasit s p nr k₀ := by
        conv => lhs; unfold kravetsVarsler
        rw [hg]
        split
        · rename_i nr' vs hh
          rw [if_neg (hny p nr' vs hh), ← h2]
        · rw [← h2]
      unfold bygger
      rw [st, h1, hF.2]
      simp only [Stilling.kravet, hv, fasit_bareDetSomBygger, if_true]
    have hv : ∀ v ∈ bygger fasit s p,
        varselstilling ((steg fasit (steg fasit s b₁) b₂).linje (.varsel v)) v p = .ingen := by
      intro v hv
      obtain ⟨m₃, e₃, h₃⟩ := nytt_i_sendt (s := steg fasit s b₁) sn2 pa2 (.varsel v)
      have g₃ : ∀ y ∈ m₃, y = ⟨b₂.nr, ⟨b₂.tid, 1⟩, .frafallerInnsigelsen v, fun _ => false⟩ := by
        intro y hy
        obtain ⟨u, hu, he, rfl⟩ := (h₃ y).1 hy
        rw [← hb2] at hu
        rcases sier_brev2.1 hu with rfl | ⟨q, _, k', hq, rfl⟩ | ⟨_, _, rfl⟩
        · simp [Utsagn.emne] at he
        · simp [Utsagn.emne] at he
        · simp only [Utsagn.emne, Emne.varsel.injEq] at he; subst he; rfl
      have n₃ : m₃ ≠ [] := by
        refine List.ne_nil_of_mem ((h₃ _).2 ⟨.frafallerInnsigelsen v, ?_, rfl, rfl⟩)
        rw [← hb2]; exact sier_brev2.2 (.inr (.inr ⟨v, ⟨p, hp, hv⟩, rfl⟩))
      have hfil : m₃.filter (fun x => !x.unntatt p) = m₃ := by
        rw [List.filter_eq_self]; intro y hy; rw [g₃ y hy]; rfl
      rw [L2, e₃]
      unfold varselstilling
      dsimp only
      rw [List.filter_append, hfil, siste_ny g₃ n₃ rfl]
      split <;> rfl
    have hst : ∀ st, st ≠ .ingen → medStilling fasit (steg fasit (steg fasit s b₁) b₂) p st = [] := by
      intro st hst
      unfold medStilling
      rw [hb, List.filter_eq_nil_iff]
      intro v hv'
      rw [hv v hv']
      simp [hst.symm]
    refine ⟨hst _ (by simp), hst _ (by simp), ?_⟩
    intro k' hk'
    cases hk'
    constructor
    · simp only [utfall, hst .godtatt (by simp), st, sammenfallet, erTapt, List.any_nil]
      simp [Svar.finn, sammeVarsler]
    · simp [Utfall.utenForutsetninger, utfall, hst .aapen (by simp), hst .uavklart (by simp), hF.1]
where
  ikke_eldre {a : Tid} : a.eldre a = false := by
    cases a with
    | mk d k => cases k <;> simp [Tid.eldre]

omit [DecidableEq V] in
/-- **E8, unntaket.** I en sak med utsendt endringsordre er det ingen vei ut. Merkene som sto da den ble
sendt, blir stående. Partene må starte en ny sak. -/
theorem E8_stengt (s : Sak V) (d : Nat) (hs : s.stengt = some d) (h : List (Brev V)) :
    (kjoerFra fasit s h).merker = s.merker := by rw [E11 s d hs h]

end Hovedlinjen
