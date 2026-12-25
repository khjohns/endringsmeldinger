import Bevis1

/-! # E2, E5, E6, E7, den nye kravposten, og at forutsetningene følger beløpet -/

namespace Standpunkt
variable {V : Type}

/-! ## E2: merket -/

/-- E2: Et registrert dokument blir stående på lista. -/
theorem E2_dokumentene (a : Bool) (s : Sak V) (h : Hendelse V) (d : Dokument V) (hd : d ∈ s.dokumentene) :
    d ∈ (steg (fasit a) s h).dokumentene := by
  cases h with
  | brev b => simp only [steg, stegBrev]; split
              · exact hd
              · split <;> exact hd
  | dokument e => simp only [steg]; split
                  · exact hd
                  · split
                    · exact hd
                    · simp [hd]
  | ordre q dg => simp only [steg]; split <;> exact hd

/-- Dokumentet er registrert etter brevene som var sendt da. -/
def FoerErSendt (s : Sak V) : Prop := ∀ d ∈ s.dokumentene, d.foer ≤ s.brevene.length

theorem foerErSendt_steg (a : Bool) (s : Sak V) (h : Hendelse V) (hs : FoerErSendt s) : FoerErSendt (steg (fasit a) s h) := by
  cases h with
  | brev b =>
    simp only [steg, stegBrev]; split
    · exact hs
    · split
      · intro d hd; have := hs d hd; simp; omega
      · exact hs
  | dokument e =>
    simp only [steg]; split
    · exact hs
    · split
      · exact hs
      · simp only [f01, if_true]
        intro d hd
        simp only [List.mem_append, List.mem_singleton] at hd
        rcases hd with hd | rfl
        · exact hs d hd
        · exact Nat.le_refl _
  | ordre q dg => simp only [steg]; split <;> exact hs

theorem frafaltI_ny (br : List (Brev V)) (b d : Brev V) (e : Emne) :
    frafaltI (br ++ [b]) d e = (frafaltI br d e || frafaltI [b] d e) := by
  simp only [frafaltI, List.any_append]

theorem fulgtOpp_ny {a : Bool} {br : List (Brev V)} {b : Brev V} {d : Dokument V} {e : Emne} (hl : d.foer ≤ br.length)
    (hf : fulgtOpp (fasit a) br d e = false) (h1 : b.avsender = d.brev.avsender → b.utsagn.any (·.gjelder e) = false)
    (h2 : frafaltI [b] d.brev e = false) : fulgtOpp (fasit a) (br ++ [b]) d e = false := by
  simp only [fulgtOpp, Bool.or_eq_false_iff] at hf
  have h3 : (decide (b.avsender = d.brev.avsender) && b.utsagn.any (·.gjelder e)) = false := by
    by_cases x : b.avsender = d.brev.avsender
    · simp only [h1 x, Bool.and_false]
    · simp [x]
  have h4 : (decide (b.avsender = d.brev.avsender) && decide (d.brev.tid < b.tid) && b.utsagn.any (·.gjelder e)) = false := by
    by_cases x : b.avsender = d.brev.avsender
    · simp only [h1 x, Bool.and_false]
    · simp [x]
  simp only [fulgtOpp, List.drop_append_of_le_length hl, List.any_append, List.any_cons, List.any_nil, Bool.or_false, hf.1.1,
    hf.1.2, h3, h4, frafaltI_ny, h2]
  simpa using hf.2

/-- E2: Merket forsvinner bare når avsenderen sender et brev om det samme eller frafaller det, når den andre parten svarer på
dokumentet eller godtar det, når innsigelsen er kommet med i utfallet, eller når endringsordren er sendt. -/
theorem E2 (a : Bool) (s : Sak V) (h : Hendelse V) (d : Dokument V) (e : Emne) (hs : FoerErSendt s) (hd : d ∈ s.dokumentene)
    (h1 : harMerket (fasit a) s d e = true) (h2 : harMerket (fasit a) (steg (fasit a) s h) d e = false) :
    (∃ q dg, h = .ordre q dg) ∨ ∃ b, h = .brev b ∧
      ((b.avsender = d.brev.avsender ∧ (b.utsagn.any (·.gjelder e) = true ∨ frafaltI [b] d.brev e = true)) ∨
        (b.avsender ≠ d.brev.avsender ∧ b.utsagn.any (·.svarerPaaDok d.brev.nr e) = true) ∨
        alleredeMed (fasit a) (steg (fasit a) s h).kjerne d.brev e = true) := by
  cases h with
  | ordre q dg => exact .inl ⟨q, dg, rfl⟩
  | dokument c =>
    exfalso
    have hk := E1 a s c
    have : harMerket (fasit a) (steg (fasit a) s (.dokument c)) d e = harMerket (fasit a) s d e := by
      simp only [harMerket, hk.1, hk.2.1, hk.2.2]
    rw [this, h1] at h2; cases h2
  | brev b =>
    right; refine ⟨b, rfl, ?_⟩
    simp only [harMerket, Bool.and_eq_true, Bool.not_eq_true'] at h1
    obtain ⟨⟨⟨⟨⟨_, hst⟩, hm⟩, hf⟩, hb⟩, hal⟩ := h1
    have hst' : s.stengt = none := by simpa using hst
    by_cases hg : gyldig (fasit a) s.dok s.brevene s.kjerne b = true
    · rw [steg_gyldig a s b hst' hg] at h2 ⊢
      have hl := hs d hd
      by_cases x1 : b.avsender = d.brev.avsender ∧ (b.utsagn.any (·.gjelder e) = true ∨ frafaltI [b] d.brev e = true)
      · exact .inl x1
      by_cases x2 : b.avsender ≠ d.brev.avsender ∧ b.utsagn.any (·.svarerPaaDok d.brev.nr e) = true
      · exact .inr (.inl x2)
      right; right
      have y1 : b.avsender = d.brev.avsender → b.utsagn.any (·.gjelder e) = false := by
        intro x; cases y : b.utsagn.any (·.gjelder e) with
        | false => rfl
        | true => exact absurd ⟨x, .inl y⟩ x1
      have y2 : frafaltI [b] d.brev e = false := by
        cases y : frafaltI [b] d.brev e with
        | false => rfl
        | true =>
          by_cases x : b.avsender = d.brev.avsender
          · exact absurd ⟨x, .inr y⟩ x1
          · simp [frafaltI, x] at y
      have y3 : besvartAvDenAndre (s.brevene ++ [b]) d.brev e = false := by
        simp only [besvartAvDenAndre] at hb
        simp only [besvartAvDenAndre, List.any_append, hb, List.any_cons, List.any_nil, Bool.or_false, Bool.false_or]
        by_cases x : b.avsender = d.brev.avsender
        · simp [x]
        · cases y : b.utsagn.any (·.svarerPaaDok d.brev.nr e) with
          | false => simp
          | true => exact absurd ⟨x, y⟩ x2
      simpa [harMerket, hst', hm, fulgtOpp_ny hl hf y1 y2, y3] using h2
    · exfalso
      have := ugyldig_endrer_ingenting a s b (by simpa using hg)
      rw [this] at h2
      simp [harMerket, hst', hm, hf, hb, hal] at h2

/-! ## Hvor et krav og et svar kommer fra -/

theorem settInn_mem (R : Regler) (v w : Versjon V) (l : List (Versjon V)) : w ∈ settInn R v l ↔ w = v ∨ w ∈ l := by
  induction l with
  | nil => simp [settInn]
  | cons x l ih =>
    simp only [settInn]; split
    · simp
    · simp only [List.mem_cons, ih]; constructor
      · rintro (h | h | h) <;> simp [h]
      · rintro (h | h | h) <;> simp [h]

theorem bytt_versjoner (R : Regler) (p : Post) (vs : List Varsel) (x : PostTilstand V) :
    (byttVarsler R p vs x).versjoner.map (fun w => (w.nr, w.tid, w.krav.oppgjoer, w.svar)) =
      x.versjoner.map (fun w => (w.nr, w.tid, w.krav.oppgjoer, w.svar)) ∧ (byttVarsler R p vs x).siste = x.siste ∧
      (byttVarsler R p vs x).godtatt = x.godtatt ∧ (byttVarsler R p vs x).trukket = x.trukket := by
  simp only [byttVarsler]; split
  · refine ⟨?_, rfl, rfl, rfl⟩
    simp only [List.map_map]
    apply List.map_congr_left
    intro w _; simp only [Function.comp]; split <;> rfl
  · exact ⟨rfl, rfl, rfl, rfl⟩

/-- Et kort brev endrer bare varslene. -/
theorem henvisning_versjoner (a : Bool) (b : Brev V) (p : Post) (x : PostTilstand V) :
    (medHenvisning (fasit a) b p x).versjoner.map (fun w => (w.nr, w.tid, w.krav.oppgjoer, w.svar)) =
      x.versjoner.map (fun w => (w.nr, w.tid, w.krav.oppgjoer, w.svar)) ∧ (medHenvisning (fasit a) b p x).siste = x.siste ∧
      (medHenvisning (fasit a) b p x).godtatt = x.godtatt ∧ (medHenvisning (fasit a) b p x).trukket = x.trukket := by
  simp only [medHenvisning]; split
  · simp
  · split
    · split
      · exact bytt_versjoner _ _ _ _
      · exact ⟨rfl, rfl, rfl, rfl⟩
    · exact ⟨rfl, rfl, rfl, rfl⟩

def HarVersjoner (x : PostTilstand V) : Prop := x.versjoner ≠ []
/-- Byggherren har svart på kravposten. -/
def Svart (x : PostTilstand V) : Prop := x.siste.isSome ∨ ∃ w ∈ x.versjoner, w.svar ≠ []

theorem harVersjoner_av_kart {x y : PostTilstand V} (h : x.versjoner.map (fun w => (w.nr, w.tid, w.krav.oppgjoer, w.svar)) =
    y.versjoner.map (fun w => (w.nr, w.tid, w.krav.oppgjoer, w.svar))) (hx : HarVersjoner x) : HarVersjoner y := by
  intro e; rw [e] at h; simp at h; exact hx h

theorem svart_av_kart {x y : PostTilstand V} (h : x.versjoner.map (fun w => (w.nr, w.tid, w.krav.oppgjoer, w.svar)) =
    y.versjoner.map (fun w => (w.nr, w.tid, w.krav.oppgjoer, w.svar))) (hs : x.siste = y.siste) (hx : Svart x) : Svart y := by
  rcases hx with hx | ⟨w, hw, hn⟩
  · exact .inl (by rw [← hs]; exact hx)
  · right
    have : (w.nr, w.tid, w.krav.oppgjoer, w.svar) ∈ y.versjoner.map (fun w => (w.nr, w.tid, w.krav.oppgjoer, w.svar)) := by
      rw [← h]; exact List.mem_map.mpr ⟨w, hw, rfl⟩
    obtain ⟨w', hw', e⟩ := List.mem_map.mp this
    simp only [Prod.mk.injEq] at e
    exact ⟨w', hw', by rw [e.2.2.2]; exact hn⟩

theorem registrert_av {R : Regler} {docs br : List (Brev V)} {q : Part} {nr : Nr} {e : Emne} {d : Brev V}
    (h : registrert R docs br q nr e = some d) : d ∈ docs ∧ d.nr = nr ∧ d.avsender = q ∧ fortsattSagt R br d e = true := by
  simp only [registrert, Option.filter_eq_some, Bool.and_eq_true, decide_eq_true_eq] at h
  refine ⟨List.mem_of_find?_eq_some h.1, ?_, h.2⟩
  simpa using List.find?_some h.1

theorem post_av_gjelder {b : Brev V} {p : Post} {u : Utsagn V} (h : b.sier (.post p) = some u) :
    u ∈ b.utsagn ∧ ((∃ k, u = .krever p k) ∨ u = .trekker p ∨ (∃ n ts m, u = .godtar p n ts m) ∨ (∃ n sv, u = .svarer p n sv) ∨
      u = .trekkerPaaberopelsen ∨ (∃ d, u = .godtarTrekket d none) ∨ ∃ d, u = .godtarTrekket d (some p)) := by
  have hu := sier_some h
  refine ⟨hu.1, ?_⟩
  have g := hu.2
  have o : ∀ {p q : Post}, decide (p = q) = true → p = q := by simp
  cases u with
  | krever q k => cases o g; exact .inl ⟨k, rfl⟩
  | trekker q => cases o g; exact .inr (.inl rfl)
  | godtar q n ts m => cases o g; exact .inr (.inr (.inl ⟨n, ts, m, rfl⟩))
  | svarer q n sv => cases o g; exact .inr (.inr (.inr (.inl ⟨n, sv, rfl⟩)))
  | trekkerPaaberopelsen => exact .inr (.inr (.inr (.inr (.inl rfl))))
  | godtarTrekket d q => cases q with
    | none => exact .inr (.inr (.inr (.inr (.inr (.inl ⟨d, rfl⟩)))))
    | some q => cases o g; exact .inr (.inr (.inr (.inr (.inr (.inr ⟨d, rfl⟩)))))
  | _ => exact absurd g Bool.false_ne_true

/-- Et krav på `p` står i et av dokumentene, fra totalentreprenøren selv. -/
def KravIDok (docs : List (Brev V)) (p : Post) : Prop := ∃ d ∈ docs, d.avsender = .te ∧ ∃ k, .krever p k ∈ d.utsagn
/-- Et svar på `p` står i dokumentet `n`, fra byggherren selv. -/
def SvarIDok (docs : List (Brev V)) (p : Post) (n : Nr) : Prop :=
  ∃ d ∈ docs, d.nr = n ∧ d.avsender = .bh ∧ ∃ kn sv, .svarer p kn sv ∈ d.utsagn

theorem kravI_av {R : Regler} {f : ForholdTilstand} {p : Post} {d : Brev V} {k : Krav V} (h : kravI R f p d = some k) :
    .krever p k ∈ d.utsagn := by
  simp only [kravI] at h; split at h
  · next q k' hs =>
    rcases post_av_gjelder hs with ⟨hu, ⟨k'', e⟩ | e | ⟨_, _, _, e⟩ | ⟨_, _, e⟩ | e | ⟨_, e⟩ | ⟨_, e⟩⟩ <;> cases e
    split at h
    · cases h; exact hu
    · cases h
  · cases h

theorem registrertSvar_av {R : Regler} {docs br : List (Brev V)} {K : Kjerne V} {p : Post} {n : Nr} {w : Versjon V} {sv : Svar V}
    (h : registrertSvar R docs br K p n = some (w, sv)) :
    SvarIDok docs p n ∧ (w ∈ (K.post p).versjoner ∨ KravIDok docs p) := by
  simp only [registrertSvar, Option.bind_eq_some] at h
  obtain ⟨d, hd, h⟩ := h
  have hd := registrert_av hd
  split at h
  · next q kn sv' hs =>
    rcases post_av_gjelder hs with ⟨hu, ⟨_, e⟩ | e | ⟨_, _, _, e⟩ | ⟨_, _, e⟩ | e | ⟨_, e⟩ | ⟨_, e⟩⟩ <;> cases e
    refine ⟨⟨d, hd.1, hd.2.1, hd.2.2.1, kn, sv', hu⟩, ?_⟩
    simp only [Option.bind_eq_some] at h
    obtain ⟨w', h1, h2⟩ := h
    split at h2
    · cases h2
      split at h1
      · next x hx => cases h1; exact .inl (List.mem_of_find?_eq_some hx)
      · simp only [Option.bind_eq_some] at h1
        obtain ⟨kd, h3, h4⟩ := h1
        split at h4
        · next ha =>
          simp only [Option.map_eq_some'] at h4
          obtain ⟨k, h5, _⟩ := h4
          exact .inr ⟨kd, List.mem_of_find?_eq_some h3, ha, k, kravI_av h5⟩
        · cases h4
    · cases h2
  · cases h

theorem registrertKrav_av {R : Regler} {docs br : List (Brev V)} {K : Kjerne V} {p : Post} {n : Nr} {x : Tid × Krav V}
    (h : registrertKrav R docs br K p n = some x) : KravIDok docs p := by
  simp only [registrertKrav, Option.bind_eq_some] at h
  obtain ⟨d, hd, h⟩ := h
  have hd := registrert_av hd
  split at h
  · simp only [Option.map_eq_some'] at h
    obtain ⟨k, hk, _⟩ := h
    exact ⟨d, hd.1, hd.2.2.1, k, kravI_av hk⟩
  · cases h

/-- Kravet på kravposten etter brevet: Det sto fra før, eller totalentreprenøren sender det eller har registrert det. -/
theorem nyPost_krav (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post)
    (h : HarVersjoner ((nyKjerne (fasit a) docs br K b).post p)) :
    HarVersjoner (K.post p) ∨ (∃ k, .krever p k ∈ b.utsagn) ∨ KravIDok docs p := by
  have h := harVersjoner_av_kart (henvisning_versjoner a b p _).1 h
  simp only [nyPost] at h
  cases hs : b.sier (.post p) with
  | none => rw [hs] at h; exact .inl h
  | some u =>
    rw [hs] at h
    rcases post_av_gjelder hs with ⟨hu, ⟨k, rfl⟩ | rfl | ⟨n, ts, m, rfl⟩ | ⟨n, sv, rfl⟩ | rfl | ⟨d, rfl⟩ | ⟨d, rfl⟩⟩
    · exact .inr (.inl ⟨k, hu⟩)
    · exact .inl h
    · simp only at h; split at h
      · exact .inl h
      · split at h
        · next w sv hr =>
          rcases (registrertSvar_av hr).2 with hw | hk
          · exact .inl (by intro e; rw [e] at hw; cases hw)
          · exact .inr (.inr hk)
        · exact .inl h
    · simp only at h; split at h
      · next hv => exact .inl (by intro e; simp [harVersjon, e] at hv)
      · split at h
        · next hr => exact .inr (.inr (registrertKrav_av hr))
        · exact .inl h
    · simp only [trekkAlt, f28, if_true] at h; split at h
      · exact .inl h
      · exact absurd rfl h
    · simp only at h; split at h
      · simp only [trekkAlt, f28, if_true] at h; split at h
        · exact .inl h
        · exact absurd rfl h
      · exact .inl h
    · simp only at h; split at h
      · exact .inl h
      · exact .inl h

/-- Svaret på kravposten etter brevet: Det sto fra før, eller byggherren svarer i brevet, eller totalentreprenøren godtar et
svar byggherren har registrert. -/
theorem nyPost_svar (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post)
    (h : Svart ((nyKjerne (fasit a) docs br K b).post p)) :
    Svart (K.post p) ∨ (∃ n sv, .svarer p n sv ∈ b.utsagn) ∨ (∃ n ts m, .godtar p n ts m ∈ b.utsagn ∧ SvarIDok docs p n) := by
  have h := svart_av_kart (henvisning_versjoner a b p _).1 (henvisning_versjoner a b p _).2.1 h
  simp only [nyPost] at h
  cases hs : b.sier (.post p) with
  | none => rw [hs] at h; exact .inl h
  | some u =>
    rw [hs] at h
    rcases post_av_gjelder hs with ⟨hu, ⟨k, rfl⟩ | rfl | ⟨n, ts, m, rfl⟩ | ⟨n, sv, rfl⟩ | rfl | ⟨d, rfl⟩ | ⟨d, rfl⟩⟩
    · left; rcases h with h | ⟨w, hw, hn⟩
      · exact .inl h
      · rcases List.mem_cons.mp hw with rfl | hw
        · exact absurd rfl hn
        · exact .inr ⟨w, hw, hn⟩
    · exact .inl h
    · simp only at h; split at h
      · exact .inl h
      · split at h
        · next w sv hr => exact .inr (.inr ⟨n, ts, m, hu, (registrertSvar_av hr).1⟩)
        · exact .inl h
    · exact .inr (.inl ⟨n, sv, hu⟩)
    · simp only [trekkAlt, f28, if_true] at h; split at h
      · exact .inl h
      · rcases h with h | ⟨w, hw, _⟩
        · cases h
        · cases hw
    · simp only at h; split at h
      · simp only [trekkAlt, f28, if_true] at h; split at h
        · exact .inl h
        · rcases h with h | ⟨w, hw, _⟩
          · cases h
          · cases hw
      · exact .inl h
    · simp only at h; split at h
      · exact .inl h
      · exact .inl h

/-- Totalentreprenøren har sendt kravet, eller registrert det. -/
def HarKrav (s : Sak V) (p : Post) : Prop :=
  (∃ b ∈ s.brevene, b.avsender = .te ∧ ∃ k, .krever p k ∈ b.utsagn) ∨ KravIDok s.dok p
/-- Byggherren har svart på kravposten i et brev, eller totalentreprenøren har godtatt et svar byggherren har registrert. -/
def HarSvar (s : Sak V) (p : Post) : Prop :=
  (∃ b ∈ s.brevene, b.avsender = .bh ∧ ∃ n sv, .svarer p n sv ∈ b.utsagn) ∨
  (∃ b ∈ s.brevene, b.avsender = .te ∧ ∃ n ts m, .godtar p n ts m ∈ b.utsagn ∧ SvarIDok s.dok p n)

theorem egen_part {a : Bool} {b : Brev V} (hv : b.velformet (fasit a) = true) {u : Utsagn V} (hu : u ∈ b.utsagn) :
    u.part = none ∨ u.part = some b.avsender := by
  simp only [Brev.velformet, f05, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_eq_true] at hv
  have := hv.1 u hu
  simpa using this

theorem gyldig_velformet {a : Bool} {docs br : List (Brev V)} {K : Kjerne V} {b : Brev V}
    (h : gyldig (fasit a) docs br K b = true) : b.velformet (fasit a) = true := by
  simp only [gyldig, f04, Bool.not_true, Bool.false_or, Bool.and_eq_true] at h; exact h.1

/-- Brevene og dokumentene blir stående. -/
theorem steg_vokser (a : Bool) (s : Sak V) (h : Hendelse V) :
    (∀ b ∈ s.brevene, b ∈ (steg (fasit a) s h).brevene) ∧ (∀ d ∈ s.dok, d ∈ (steg (fasit a) s h).dok) := by
  constructor
  · cases h with
    | brev b => simp only [steg, stegBrev]; split
                · exact fun _ h => h
                · split
                  · intro c hc; simp [hc]
                  · exact fun _ h => h
    | dokument d => rw [(E1 a s d).2.1]; exact fun _ h => h
    | ordre q dg => simp only [steg]; split <;> exact fun _ h => h
  · intro d hd
    simp only [Sak.dok, List.mem_map] at hd ⊢
    obtain ⟨d', h', e⟩ := hd
    exact ⟨d', E2_dokumentene a s h d' h', e⟩

/-- Hvert krav og hvert svar i utfallet kommer fra partene selv. -/
structure Kilder (s : Sak V) : Prop where
  krav : ∀ p, HarVersjoner (s.kjerne.post p) → HarKrav s p
  svar : ∀ p, Svart (s.kjerne.post p) → HarSvar s p

theorem harKrav_vokser (a : Bool) (s : Sak V) (h : Hendelse V) {p : Post} (hk : HarKrav s p) : HarKrav (steg (fasit a) s h) p := by
  have hv := steg_vokser a s h
  rcases hk with ⟨b, hb, x⟩ | ⟨d, hd, x⟩
  · exact .inl ⟨b, hv.1 b hb, x⟩
  · exact .inr ⟨d, hv.2 d hd, x⟩

theorem harSvar_vokser (a : Bool) (s : Sak V) (h : Hendelse V) {p : Post} (hk : HarSvar s p) : HarSvar (steg (fasit a) s h) p := by
  have hv := steg_vokser a s h
  rcases hk with ⟨b, hb, x⟩ | ⟨b, hb, y, n, ts, m, z, d, hd, x⟩
  · exact .inl ⟨b, hv.1 b hb, x⟩
  · exact .inr ⟨b, hv.1 b hb, y, n, ts, m, z, d, hv.2 d hd, x⟩

theorem kilder_steg (a : Bool) (s : Sak V) (h : Hendelse V) (hs : Kilder s) : Kilder (steg (fasit a) s h) := by
  have hold : (steg (fasit a) s h).kjerne = s.kjerne → Kilder (steg (fasit a) s h) := by
    intro e; exact ⟨fun p hp => harKrav_vokser a s h (hs.krav p (by rw [← e]; exact hp)),
      fun p hp => harSvar_vokser a s h (hs.svar p (by rw [← e]; exact hp))⟩
  cases h with
  | dokument d => exact hold (E1 a s d).1
  | ordre q dg => apply hold; simp only [steg]; split <;> rfl
  | brev b =>
    by_cases hst : s.stengt.isSome
    · apply hold; simp [steg, hst]
    have hst : s.stengt = none := by simpa using hst
    by_cases hg : gyldig (fasit a) s.dok s.brevene s.kjerne b = true
    · have hv := gyldig_velformet hg
      have hin : b ∈ (steg (fasit a) s (.brev b)).brevene := by rw [steg_gyldig a s b hst hg]; simp
      have hvok := steg_vokser a s (.brev b)
      constructor
      · intro p hp
        rw [steg_gyldig a s b hst hg] at hp
        rcases nyPost_krav a s.dok s.brevene s.kjerne b p hp with h | ⟨k, hk⟩ | ⟨d, hd, x⟩
        · exact harKrav_vokser a s _ (hs.krav p h)
        · have := egen_part hv hk; simp only [Utsagn.part, Option.some.injEq, reduceCtorEq, false_or] at this
          exact .inl ⟨b, hin, this.symm, k, hk⟩
        · exact .inr ⟨d, hvok.2 d hd, x⟩
      · intro p hp
        rw [steg_gyldig a s b hst hg] at hp
        rcases nyPost_svar a s.dok s.brevene s.kjerne b p hp with h | ⟨n, sv, hk⟩ | ⟨n, ts, m, hk, d, hd, x⟩
        · exact harSvar_vokser a s _ (hs.svar p h)
        · have := egen_part hv hk; simp only [Utsagn.part, Option.some.injEq, reduceCtorEq, false_or] at this
          exact .inl ⟨b, hin, this.symm, n, sv, hk⟩
        · have := egen_part hv hk; simp only [Utsagn.part, Option.some.injEq, reduceCtorEq, false_or] at this
          exact .inr ⟨b, hin, this.symm, n, ts, m, hk, d, hvok.2 d hd, x⟩
    · apply hold; rw [ugyldig_endrer_ingenting a s b (by simpa using hg)]

theorem kilder (a : Bool) (h : List (Hendelse V)) (o : Bool) : Kilder (kjoer (fasit a) h o) := by
  have : ∀ (h : List (Hendelse V)) (s : Sak V), Kilder s → Kilder (kjoerFra (fasit a) s h) := by
    intro h; induction h with
    | nil => exact fun _ hs => hs
    | cons x h ih => exact fun s hs => ih _ (kilder_steg a s x hs)
  refine this h _ ⟨fun p hp => absurd rfl hp, fun p hp => ?_⟩
  rcases hp with hp | ⟨w, hw, _⟩
  · cases hp
  · cases hw

theorem svaret_svart {x : PostTilstand V} {sv : Svar V} (h : x.svaret = some sv) : Svart x := by
  simp only [PostTilstand.svaret] at h
  split at h
  · cases hs : x.siste with
    | none => rw [hs] at h; cases h
    | some y => exact .inl (by simp [hs])
  · next hg =>
    simp only [PostTilstand.staar, hg, if_false, Option.bind_eq_some] at h
    obtain ⟨w, hw, h⟩ := h
    split at hw
    · cases hw
    · right
      refine ⟨w, List.mem_of_mem_head? hw, ?_⟩
      intro e; rw [e] at h; simp at h

theorem staar_harVersjoner {x : PostTilstand V} {w : Versjon V} (h : x.staar = some w) : HarVersjoner x := by
  intro e; simp only [PostTilstand.staar, e] at h
  split at h
  · cases h
  · split at h
    · simp only [Option.bind_eq_some] at h; obtain ⟨_, _, h⟩ := h; simp at h
    · cases h

theorem enighet_gir [DecidableEq V] {R : Regler} {K : Kjerne V} {p : Post} {o : Oppgjoer V} (h : enighet R K p = some (.gir o)) :
    (∃ w, (K.post p).staar = some w) ∧ ∃ sv, (K.post p).svaret = some sv := by
  simp only [enighet] at h
  split at h
  · cases h
  · next w hw =>
    refine ⟨⟨w, hw⟩, ?_⟩
    cases hs : (K.post p).svaret with
    | some sv => exact ⟨sv, rfl⟩
    | none =>
      exfalso
      simp only [godtattBeloep, hs] at h
      cases hg : (K.post p).godtatt <;> simp only [hg] at h <;> split at h <;> cases h

/-- E5 og bestillingen: En kravpost er aldri i sammenfall om et beløp, dager eller en oppgjørsform før totalentreprenøren har
krevd det, og byggherren har svart på den i et brev, eller totalentreprenøren har godtatt et svar byggherren har registrert på den. -/
theorem ny_kravpost [DecidableEq V] (a : Bool) (h : List (Hendelse V)) (o : Bool) (p : Post) (x : Oppgjoer V)
    (hs : sammenfall (fasit a) (kjoer (fasit a) h o).kjerne p = some (.gir x)) :
    HarKrav (kjoer (fasit a) h o) p ∧ HarSvar (kjoer (fasit a) h o) p := by
  have he : enighet (fasit a) (kjoer (fasit a) h o).kjerne p = some (.gir x) := by
    simp only [sammenfall] at hs; split at hs
    · cases hs
    · next e => split at hs
                · cases hs; exact e
                · cases hs
    · cases hs
  obtain ⟨⟨w, hw⟩, sv, hsv⟩ := enighet_gir he
  exact ⟨(kilder a h o).krav p (staar_harVersjoner hw), (kilder a h o).svar p (svaret_svart hsv)⟩

/-- E5: Et ubesvart krav er aldri 0 kr eller 0 dager av seg selv. 0 fordi kravet er tapt, krever at en innsigelse er godtatt,
og at byggherren har svart på den versjonen av kravet eller gjorde innsigelsen mens den sto. -/
theorem E5_tapt [DecidableEq V] (a : Bool) (K : Kjerne V) (p : Post) (h : sammenfall (fasit a) K p = some .tapt) :
    ∃ w v mot, (K.post p).staar = some w ∧ v ∈ bygger K.forhold (K.post p) ∧ v.punkt.foelge = .tapt ∧
      K.varsel v p = .godtatt mot ∧ (w.svar ≠ [] ∨ mot = some w.nr) := by
  have he : enighet (fasit a) K p = some .tapt := by
    simp only [sammenfall] at h; split at h
    · assumption
    · split at h <;> cases h
    · cases h
  simp only [enighet] at he
  split at he
  · cases he
  · next w hw =>
    split at he
    · cases he
    · split at he
      · next ht =>
        simp only [erTapt, List.any_eq_true, Bool.and_eq_true, decide_eq_true_eq, f23, Bool.not_true, Bool.false_or] at ht
        obtain ⟨v, hv, ⟨⟨h1, _⟩, h2⟩, _⟩ := ht
        cases hm : K.varsel v p with
        | godtatt mot =>
          refine ⟨w, v, mot, hw, hv, h1, hm, ?_⟩
          simpa [hm, Varselstilling.gjelderVersjonen] using h2
        | _ => simp [hm, Varselstilling.gjelderVersjonen] at h2
      · split at he
        · cases he
        · split at he
          · cases he
          · split at he <;> cases he

/-- E7: Det som er med i summen, er partene enige om. Forholdet er godkjent eller er en endringsordre, ingen innsigelse er åpen
eller uavklart, og byggherren holder ikke fast ved at fremdriften ikke ble hindret. -/
theorem E7 [DecidableEq V] (a : Bool) (K : Kjerne V) (p : Post) (x : V) (h : avklart (fasit a) K p = some x) :
    enighet (fasit a) K p = some (.gir (.sum x)) ∧ (K.forhold.stilling = .godkjent ∨ K.forhold.stilling = .endringsordre) ∧
      (∀ v ∈ bygger K.forhold (K.post p), v.punkt.foelge ≠ .merknad → (K.varsel v p).erAapen = false ∧ K.varsel v p ≠ .uavklart) ∧
      ((K.post p).svaret.any (·.nevner .ikkeHindret) = true → (K.post p).godtatt.any (·.medgir) = true) := by
  simp only [avklart] at h
  split at h
  · next v hs =>
    cases h
    simp only [sammenfall] at hs
    split at hs
    · cases hs
    · next o he =>
      split at hs
      · next hf =>
        cases hs
        simp only [forutsetninger, f14, f15, f16, List.append_eq_nil, if_true, List.map_eq_nil_iff, varslerMed,
          List.filter_eq_nil_iff, Bool.true_and] at hf
        obtain ⟨⟨⟨h1, h2⟩, h3⟩, h4⟩ := hf
        refine ⟨he, ?_, ?_, ?_⟩
        · by_cases x1 : K.forhold.stilling = .godkjent
          · exact .inl x1
          · by_cases x2 : K.forhold.stilling = .endringsordre
            · exact .inr x2
            · simp [x1, x2] at h1
        · intro u hu hm
          have a1 := h2 u hu
          have a2 := h3 u hu
          simp only [hm, ne_eq, not_false_iff, decide_true, Bool.true_and, Bool.not_eq_true] at a1 a2
          exact ⟨a1, by intro e; rw [e] at a2; cases a2⟩
        · intro hi
          rw [hi] at h4
          cases hg : (K.post p).godtatt.any (·.medgir) with
          | true => rfl
          | false => rw [hg] at h4; simp at h4
      · cases hs
    · cases hs
  · cases h

/-! ## E6: et brev endrer ikke det den andre parten har sagt -/

/-- E6: Et brev fra byggherren endrer ikke totalentreprenørens krav. Hver versjon står med det samme beløpet, så lenge
byggherren ikke godtar et trekk av påberopelsen totalentreprenøren selv har registrert. Det som kommer til, er et krav
totalentreprenøren selv har registrert. -/
theorem E6_byggherren (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post) (hb : b.avsender = .bh)
    (hv : b.velformet (fasit a) = true) :
    let y := (nyKjerne (fasit a) docs br K b).post p
    (∀ w ∈ (K.post p).versjoner, ∃ w' ∈ y.versjoner, w'.nr = w.nr ∧ w'.tid = w.tid ∧ w'.krav.oppgjoer = w.krav.oppgjoer) ∧
        (∀ w' ∈ y.versjoner, (∃ w ∈ (K.post p).versjoner, w'.nr = w.nr ∧ w'.krav.oppgjoer = w.krav.oppgjoer) ∨ KravIDok docs p) ∧
        (y.trukket = (K.post p).trukket ∨ KravIDok docs p ∨ ∃ d t, registrertTrekk (fasit a) docs br d (some p) = some t) ∨
      ∃ d t, registrertTrekk (fasit a) docs br d none = some t := by
  have hk := henvisning_versjoner a b p (nyPost (fasit a) docs br K b p)
  -- det korte brevet endrer bare varslene, så det er nok å se på kravposten før det
  have red : ∀ x : PostTilstand V, nyPost (fasit a) docs br K b p = x →
      ((∀ w ∈ (K.post p).versjoner, ∃ w' ∈ x.versjoner, w'.nr = w.nr ∧ w'.tid = w.tid ∧ w'.krav.oppgjoer = w.krav.oppgjoer) ∧
        (∀ w' ∈ x.versjoner, (∃ w ∈ (K.post p).versjoner, w'.nr = w.nr ∧ w'.krav.oppgjoer = w.krav.oppgjoer) ∨ KravIDok docs p) ∧
        (x.trukket = (K.post p).trukket ∨ KravIDok docs p ∨ ∃ d t, registrertTrekk (fasit a) docs br d (some p) = some t)) →
      let y := (nyKjerne (fasit a) docs br K b).post p
      (∀ w ∈ (K.post p).versjoner, ∃ w' ∈ y.versjoner, w'.nr = w.nr ∧ w'.tid = w.tid ∧ w'.krav.oppgjoer = w.krav.oppgjoer) ∧
        (∀ w' ∈ y.versjoner, (∃ w ∈ (K.post p).versjoner, w'.nr = w.nr ∧ w'.krav.oppgjoer = w.krav.oppgjoer) ∨ KravIDok docs p) ∧
        (y.trukket = (K.post p).trukket ∨ KravIDok docs p ∨ ∃ d t, registrertTrekk (fasit a) docs br d (some p) = some t) := by
    intro x e ⟨h1, h2, h3⟩
    rw [e] at hk
    have hy : (nyKjerne (fasit a) docs br K b).post p = medHenvisning (fasit a) b p x := by simp only [nyKjerne, e]
    simp only [hy]
    refine ⟨?_, ?_, by rw [hk.2.2.2]; exact h3⟩
    · intro w hw
      obtain ⟨w', hw', e1, e2, e3⟩ := h1 w hw
      have : (w'.nr, w'.tid, w'.krav.oppgjoer, w'.svar) ∈ (medHenvisning (fasit a) b p x).versjoner.map (fun w => (w.nr, w.tid, w.krav.oppgjoer, w.svar)) := by
        rw [hk.1]; exact List.mem_map.mpr ⟨w', hw', rfl⟩
      obtain ⟨z, hz, e⟩ := List.mem_map.mp this
      simp only [Prod.mk.injEq] at e
      exact ⟨z, hz, e.1.trans e1, e.2.1.trans e2, e.2.2.1.trans e3⟩
    · intro z hz
      have : (z.nr, z.tid, z.krav.oppgjoer, z.svar) ∈ x.versjoner.map (fun w => (w.nr, w.tid, w.krav.oppgjoer, w.svar)) := by
        rw [← hk.1]; exact List.mem_map.mpr ⟨z, hz, rfl⟩
      obtain ⟨w', hw', e⟩ := List.mem_map.mp this
      simp only [Prod.mk.injEq] at e
      rcases h2 w' hw' with ⟨w, hw, e1, e2⟩ | h
      · exact .inl ⟨w, hw, e.1.symm.trans e1, e.2.2.1.symm.trans e2⟩
      · exact .inr h
  have same : ∀ x : PostTilstand V, x.versjoner = (K.post p).versjoner →
      (∀ w ∈ (K.post p).versjoner, ∃ w' ∈ x.versjoner, w'.nr = w.nr ∧ w'.tid = w.tid ∧ w'.krav.oppgjoer = w.krav.oppgjoer) ∧
        (∀ w' ∈ x.versjoner, (∃ w ∈ (K.post p).versjoner, w'.nr = w.nr ∧ w'.krav.oppgjoer = w.krav.oppgjoer) ∨ KravIDok docs p) := by
    intro x e; rw [e]; exact ⟨fun w hw => ⟨w, hw, rfl, rfl, rfl⟩, fun w hw => .inl ⟨w, hw, rfl, rfl⟩⟩
  have ms : ∀ (n : Nr) (z : Nr × Svar V) (l : List (Versjon V)), (∀ w ∈ l, ∃ w' ∈ medSvar n z l, w'.nr = w.nr ∧ w'.tid = w.tid ∧ w'.krav.oppgjoer = w.krav.oppgjoer) ∧
      (∀ w' ∈ medSvar n z l, ∃ w ∈ l, w'.nr = w.nr ∧ w'.krav.oppgjoer = w.krav.oppgjoer) := by
    intro n z l
    constructor
    · intro w hw; refine ⟨_, List.mem_map.mpr ⟨w, hw, rfl⟩, ?_⟩; split <;> exact ⟨rfl, rfl, rfl⟩
    · intro w' hw'; obtain ⟨w, hw, rfl⟩ := List.mem_map.mp hw'; refine ⟨w, hw, ?_⟩; split <;> exact ⟨rfl, rfl⟩
  cases hs : b.sier (.post p) with
  | none =>
    left; apply red (K.post p) (by simp only [nyPost, hs])
    exact ⟨(same _ rfl).1, (same _ rfl).2, .inl rfl⟩
  | some u =>
    rcases post_av_gjelder hs with ⟨hu, ⟨k, rfl⟩ | rfl | ⟨n, ts, m, rfl⟩ | ⟨n, sv, rfl⟩ | rfl | ⟨d, rfl⟩ | ⟨d, rfl⟩⟩
    · have := egen_part hv hu; simp [Utsagn.part, hb] at this
    · have := egen_part hv hu; simp [Utsagn.part, hb] at this
    · have := egen_part hv hu; simp [Utsagn.part, hb] at this
    · left
      by_cases hh : harVersjon (K.post p) n = true
      · refine red _ rfl ?_
        simp only [nyPost, hs, hh, if_true, f09, f29, faarSvar]
        exact ⟨(ms n _ _).1, fun w hw => .inl ((ms n _ _).2 w hw), .inl trivial⟩
      · cases hr : registrertKrav (fasit a) docs br K p n with
        | none =>
          apply red (K.post p) (by simp only [nyPost, hs, hh, hr, if_false, Bool.false_eq_true])
          exact ⟨(same _ rfl).1, (same _ rfl).2, .inl rfl⟩
        | some x =>
          have hkd := registrertKrav_av hr
          refine red _ rfl ?_
          simp only [nyPost, hs, hh, hr, if_false, Bool.false_eq_true, faarSvar]
          refine ⟨?_, fun _ _ => .inr hkd, .inr (.inl hkd)⟩
          intro w hw
          exact (ms n _ _).1 w ((settInn_mem _ _ _ _).mpr (.inr hw))
    · have := egen_part hv hu; simp [Utsagn.part, hb] at this
    · cases hr : registrertTrekk (fasit a) docs br d none with
      | none =>
        left; apply red (K.post p) (by simp only [nyPost, hs, hr])
        exact ⟨(same _ rfl).1, (same _ rfl).2, .inl rfl⟩
      | some t => exact .inr ⟨d, t, hr⟩
    · left
      cases hr : registrertTrekk (fasit a) docs br d (some p) with
      | none =>
        apply red (K.post p) (by simp only [nyPost, hs, hr])
        exact ⟨(same _ rfl).1, (same _ rfl).2, .inl rfl⟩
      | some t =>
        refine red _ rfl ?_
        simp only [nyPost, hs, hr, trekk]
        exact ⟨(same _ rfl).1, (same _ rfl).2, .inr (.inr ⟨d, t, hr⟩)⟩

/-- E6: Et brev fra totalentreprenøren tar ikke bort byggherrens innsigelse. Den er åpen eller godtatt etterpå, så lenge
byggherren ikke selv har registrert at varselet kom i tide og ikke har gått fra det. -/
theorem E6_totalentreprenoeren (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (v : Varsel) (p : Post)
    (hb : b.avsender = .te) (hv : b.velformet (fasit a) = true) (h : (K.varsel v p).erInnsigelse = true) :
    ((nyKjerne (fasit a) docs br K b).varsel v p).erInnsigelse = true ∨
      ∃ d t, registrertOmVarselet (fasit a) docs br d v p = some (t, false) := by
  have hn : K.varsel v p ≠ .ikkeNevnt := by intro e; rw [e] at h; cases h
  simp only [nyKjerne, nyVarselstilling]
  cases hs : b.sier (.varsel v p) with
  | none =>
    left; simp only [hn, false_and, if_false]
    split
    · rfl
    · split <;> exact h
  | some u =>
    have hu := sier_some hs
    have hp := egen_part hv hu.1
    rw [hb] at hp
    cases u with
    | forSent w g => simp [Utsagn.part] at hp
    | iTide w g => simp [Utsagn.part] at hp
    | godtarOmVarselet w g q => cases q with
      | none =>
        left; simp only
        cases hm : K.varsel v p <;> simp_all [Varselstilling.erInnsigelse]
      | some d =>
        simp only
        cases hr : registrertOmVarselet (fasit a) docs br d v p with
        | none => exact .inl h
        | some x =>
          obtain ⟨t, z⟩ := x
          cases z with
          | true => exact .inl rfl
          | false => exact .inr ⟨d, t, hr⟩
    | krever q k => exact absurd hu.2 Bool.false_ne_true
    | trekker q => exact absurd hu.2 Bool.false_ne_true
    | godtar q n ts m => exact absurd hu.2 Bool.false_ne_true
    | viserTil q vs => exact absurd hu.2 Bool.false_ne_true
    | varsler w => exact absurd hu.2 Bool.false_ne_true
    | paaberoper vs => exact absurd hu.2 Bool.false_ne_true
    | trekkerPaaberopelsen => exact absurd hu.2 Bool.false_ne_true
    | godtarOmForholdet q => exact absurd hu.2 Bool.false_ne_true
    | begrunner => exact absurd hu.2 Bool.false_ne_true
    | svarer q n sv => exact absurd hu.2 Bool.false_ne_true
    | svarerForholdet q sv => exact absurd hu.2 Bool.false_ne_true
    | godtarTrekket d q => cases q <;> exact absurd hu.2 Bool.false_ne_true
    | sporOmDager => exact absurd hu.2 Bool.false_ne_true
    | frafaller n om => exact absurd hu.2 Bool.false_ne_true

/-! ## Forutsetningene følger beløpet (Q3) -/

/-- Godtar totalentreprenøren svaret i et dokument, er hver innsigelse byggherren gjør der, og fortsatt mener, en forutsetning
for beløpet: Innsigelsen er åpen når den gjelder et varsel kravposten bygger på, om de ikke alt har godtatt den. -/
theorem innsigelsen_foelger_beloepet (a : Bool) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (v : Varsel) (p : Post)
    (n : Nr) (ts : List Tilfelle) (m : Bool) (t : Tid) (x : Versjon V × Svar V)
    (hs : b.sier (.post p) = some (.godtar p n ts m)) (hv : b.sier (.varsel v p) = none)
    (hn : (K.post p).siste.any (fun s => decide (s.nr = n)) = false)
    (hr : registrertSvar (fasit a) docs br K p n = some x)
    (hi : registrertOmVarselet (fasit a) docs br n v p = some (t, true)) :
    ((nyKjerne (fasit a) docs br K b).varsel v p).erInnsigelse = true ∧
      ((K.varsel v p).erGodtatt = false → ((nyKjerne (fasit a) docs br K b).varsel v p).erAapen = true) := by
  have hf : foelgerMed (fasit a) docs br K b v p = true := by simp [foelgerMed, hs, hn, hr, hi]
  simp only [nyKjerne, nyVarselstilling, hv, hf, Bool.true_and]
  split
  · exact ⟨rfl, fun _ => rfl⟩
  · next h =>
    simp only [Bool.or_eq_true, not_or, Bool.not_eq_true, Bool.not_eq_false'] at h
    have hne : K.varsel v p ≠ .ikkeNevnt := by intro e; rw [e] at h; exact absurd h.2 (by decide)
    simp only [hne, false_and, if_false, ite_self]
    refine ⟨h.2, fun hg => ?_⟩
    cases e : K.varsel v p <;> simp_all [Varselstilling.erInnsigelse, Varselstilling.erGodtatt, Varselstilling.erAapen]

/-- Et svar er i sammenfall bare når forholdet gir rett. Uansett hvordan beløpet kom inn, er det en forutsetning til
forholdet er godkjent. -/
theorem forholdet_er_forutsetning (a : Bool) (K : Kjerne V) (p : Post) (h1 : K.forhold.stilling ≠ .godkjent)
    (h2 : K.forhold.stilling ≠ .endringsordre) : .forholdetGirRett ∈ forutsetninger (fasit a) K p := by
  simp [forutsetninger, h1, h2]

/-- «Fremdriften ble ikke hindret» er en forutsetning for dagene til totalentreprenøren er enig, uansett hvordan svaret kom inn. -/
theorem hindringen_er_forutsetning (a : Bool) (K : Kjerne V) (p : Post) (sv : Svar V) (h : (K.post p).svaret = some sv)
    (hi : sv.nevner .ikkeHindret = true) (hg : (K.post p).godtatt.any (·.medgir) = false) :
    .hindret ∈ forutsetninger (fasit a) K p := by
  simp [forutsetninger, h, hi, hg]

theorem aapen_er_forutsetning (a : Bool) (K : Kjerne V) (p : Post) (v : Varsel) (hv : v ∈ bygger K.forhold (K.post p))
    (hm : v.punkt.foelge ≠ .merknad) (h : (K.varsel v p).erAapen = true) : .iTide v ∈ forutsetninger (fasit a) K p := by
  simp only [forutsetninger, f14, if_true, List.mem_append, List.mem_map]
  exact .inl (.inl (.inr ⟨v, by simp [varslerMed, hv, hm, h], rfl⟩))

/-- Som `utfall_kongruens`, når stillingene bare er av samme slag. -/
theorem utfall_samme_slag [DecidableEq V] (R : Regler) (K K' : Kjerne V) (p : Post) (h1 : K'.post p = K.post p)
    (h2 : K'.forhold = K.forhold)
    (h3 : ∀ v ∈ bygger K.forhold (K.post p), (K'.varsel v p).erAapen = (K.varsel v p).erAapen ∧
      (K'.varsel v p).erGodtatt = (K.varsel v p).erGodtatt ∧ (K'.varsel v p).erUavklart = (K.varsel v p).erUavklart ∧
      ∀ w, (K.post p).staar = some w → (K'.varsel v p).gjelderVersjonen w = (K.varsel v p).gjelderVersjonen w) :
    utfall R K' p = utfall R K p := by
  have f1 : varslerMed K' p (·.erAapen) = varslerMed K p (·.erAapen) := by
    simp only [varslerMed, h1, h2]; exact List.filter_congr fun v hv => by rw [(h3 v hv).1]
  have f2 : varslerMed K' p (·.erGodtatt) = varslerMed K p (·.erGodtatt) := by
    simp only [varslerMed, h1, h2]; exact List.filter_congr fun v hv => by rw [(h3 v hv).2.1]
  have f3 : varslerMed K' p (·.erUavklart) = varslerMed K p (·.erUavklart) := by
    simp only [varslerMed, h1, h2]; exact List.filter_congr fun v hv => by rw [(h3 v hv).2.2.1]
  have ht : ∀ w, (K.post p).staar = some w → erTapt R K' p w = erTapt R K p w := by
    intro w hw; simp only [erTapt, h1, h2]
    apply Bool.eq_iff_iff.mpr
    simp only [List.any_eq_true, List.all_eq_true, Bool.and_eq_true]
    constructor
    · rintro ⟨v, hv, ⟨⟨x, y⟩, z⟩, w'⟩
      rw [(h3 v hv).2.1] at y; rw [(h3 v hv).2.2.2 w hw] at z
      exact ⟨v, hv, ⟨⟨x, y⟩, z⟩, fun u hu => by have := w' u hu; rwa [(h3 u hu).2.1] at this⟩
    · rintro ⟨v, hv, ⟨⟨x, y⟩, z⟩, w'⟩
      refine ⟨v, hv, ⟨⟨x, ?_⟩, ?_⟩, fun u hu => ?_⟩
      · rwa [(h3 v hv).2.1]
      · rwa [(h3 v hv).2.2.2 w hw]
      · rw [(h3 u hu).2.1]; exact w' u hu
  have hc : tilfellet K' p = tilfellet K p := by simp [tilfellet, f2, h1]
  have he : enighet R K' p = enighet R K p := by
    simp only [enighet, godtattBeloep, h1, hc]
    cases hw : (K.post p).staar with
    | none => rfl
    | some w => simp only [ht w hw]
  have hg : forutsetninger R K' p = forutsetninger R K p := by simp only [forutsetninger, h1, h2, f1, f3]
  simp only [utfall, h1, h2, f1, f2, f3, he, hg, sammenfall]

/-- Q3: Det er det samme om byggherren sender svaret `d` i et brev og totalentreprenøren godtar det, eller om byggherren
bare registrerer `d` og totalentreprenøren godtar det i sitt brev `b`. Beløpet, forutsetningene og sammenfallet er like.
`d` er et svar på den nyeste versjonen, med eller uten innsigelser, og er gyldig som brev (`hg`). -/
theorem samme_utfall_uansett_vei [DecidableEq V] (a : Bool) (docs docs' br br' : List (Brev V)) (K : Kjerne V) (d b : Brev V)
    (p : Post) (kn : Nr) (sv : Svar V) (ts : List Tilfelle) (m : Bool) (w : Versjon V)
    (hd : d.avsender = .bh) (hv : d.velformet (fasit a) = true) (h1 : d.sier (.post p) = some (.svarer p kn sv))
    (h2 : d.sier .forholdet = none) (h3 : d.sier (.varslene p) = none) (h4 : ∀ v g, d.sier (.varsel v p) ≠ some (.iTide v g))
    (hb : b.utsagn = [.godtar p d.nr ts m]) (k1 : (K.post p).versjoner.head? = some w) (k2 : w.nr = kn) (k3 : w.tid ≤ d.tid)
    (k4 : (K.post p).henvist = none) (k5 : (K.post p).trukket = none)
    (k6 : (K.post p).siste.any (fun s => decide (s.nr = d.nr)) = false)
    (hf : finnDok docs' d.nr = some d) (hs : ∀ e, fortsattSagt (fasit a) br' d e = true)
    (hg : ∀ v ∈ bygger K.forhold (K.post p) ++ w.krav.varsler ++ K.forhold.varsler, sv.nevner (.forSent v) = true →
      ((nyKjerne (fasit a) docs br K d).varsel v p).erInnsigelse = true) :
    utfall (fasit a) (nyKjerne (fasit a) docs (br ++ [d]) (nyKjerne (fasit a) docs br K d) b) p =
      utfall (fasit a) (nyKjerne (fasit a) docs' br' K b) p := by
  -- det brevet `b` sier
  have b1 : b.sier (.post p) = some (.godtar p d.nr ts m) := by simp [Brev.sier, hb, Utsagn.gjelder]
  have b2 : b.sier .forholdet = none := by simp [Brev.sier, hb, Utsagn.gjelder]
  have b3 : b.sier (.varslene p) = none := by simp [Brev.sier, hb, Utsagn.gjelder]
  have b4 : ∀ v, b.sier (.varsel v p) = none := by intro v; simp [Brev.sier, hb, Utsagn.gjelder]
  have b5 : ∀ v, bareForAndre b v p = false := by intro v; simp [bareForAndre, hb]
  -- versjonene
  obtain ⟨ws, hws⟩ : ∃ ws, (K.post p).versjoner = w :: ws := by
    cases hx : (K.post p).versjoner with
    | nil => rw [hx] at k1; cases k1
    | cons x ws => rw [hx] at k1; cases k1; exact ⟨ws, rfl⟩
  have hv1 : harVersjon (K.post p) kn = true := by simp [harVersjon, hws, k2]
  have hfv : (K.post p).versjoner.find? (fun x => decide (x.nr = kn)) = some w := by simp [hws, k2]
  have hh : ∀ (c : Brev V) (y : PostTilstand V), c.sier (.varslene p) = none → y.henvist = none →
      medHenvisning (fasit a) c p y = y := by intro c y e1 e2; simp only [medHenvisning, e1, e2]
  -- etter at `d` er sendt
  generalize hK1 : nyKjerne (fasit a) docs br K d = K1 at *
  have p1 : K1.post p = faarSvar (fasit a) kn d.nr sv (K.post p) := by
    rw [← hK1]
    have : nyPost (fasit a) docs br K d p = faarSvar (fasit a) kn d.nr sv (K.post p) := by
      simp only [nyPost, h1, hv1, if_true, f09, f29]
    simp only [nyKjerne, this]
    exact hh _ _ h3 (by simp only [faarSvar, k4])
  have f1 : K1.forhold = K.forhold := by rw [← hK1]; exact forholdet_uendret a docs br K d h2
  -- kravposten er den samme etter `b`
  have q1 : (nyKjerne (fasit a) docs (br ++ [d]) K1 b).post p =
      { faarSvar (fasit a) kn d.nr sv (K.post p) with godtatt := some ⟨ts, m⟩, trukket := none } := by
    have : nyPost (fasit a) docs (br ++ [d]) K1 b p =
        { faarSvar (fasit a) kn d.nr sv (K.post p) with godtatt := some ⟨ts, m⟩, trukket := none } := by
      simp only [nyPost, b1, p1]; simp [faarSvar]
    simp only [nyKjerne, this]
    exact hh _ _ b3 (by simp only [faarSvar, k4])
  have hr : registrertSvar (fasit a) docs' br' K p d.nr = some (w, sv) := by
    have : registrert (fasit a) docs' br' .bh d.nr (.post p) = some d := by
      simp [registrert, hf, Option.filter, hd, hs]
    simp only [registrertSvar, this, Option.some_bind, h1, hfv, k3, if_true]
  have q2 : (nyKjerne (fasit a) docs' br' K b).post p =
      { faarSvar (fasit a) kn d.nr sv (K.post p) with godtatt := some ⟨ts, m⟩, trukket := none } := by
    have : nyPost (fasit a) docs' br' K b p =
        { faarSvar (fasit a) kn d.nr sv (K.post p) with godtatt := some ⟨ts, m⟩, trukket := none } := by
      simp only [nyPost, b1, k6, hr, k2, hv1, if_true, Bool.false_eq_true, if_false]
    simp only [nyKjerne, this]
    exact hh _ _ b3 (by simp only [faarSvar, k4])
  have g1 := forholdet_uendret a docs (br ++ [d]) K1 b b2
  have g2 := forholdet_uendret a docs' br' K b b2
  -- det som står, er versjonen `w` med svaret
  have st2 : ({ faarSvar (fasit a) kn d.nr sv (K.post p) with godtatt := some ⟨ts, m⟩, trukket := none } : PostTilstand V).staar =
      some { w with svar := (d.nr, sv) :: w.svar } := by
    simp [PostTilstand.staar, faarSvar, hws, medSvar, k2]
  have by2 : bygger K.forhold ({ faarSvar (fasit a) kn d.nr sv (K.post p) with godtatt := some ⟨ts, m⟩, trukket := none } : PostTilstand V) =
      w.krav.varsler ++ K.forhold.varsler := by simp only [bygger, st2]
  have by1 : bygger K.forhold (faarSvar (fasit a) kn d.nr sv (K.post p)) = w.krav.varsler ++ K.forhold.varsler := by
    have : (faarSvar (fasit a) kn d.nr sv (K.post p)).staar = some { w with svar := (d.nr, sv) :: w.svar } := by
      simp [PostTilstand.staar, faarSvar, hws, medSvar, k2, k5]
    simp only [bygger, this]
  apply utfall_samme_slag
  · rw [q1, q2]
  · rw [g1, g2, f1]
  · intro v hv'
    rw [g2, q2, by2] at hv'
    -- stillingen etter `d`, som ikke endres av `b`
    have s1 : (nyKjerne (fasit a) docs (br ++ [d]) K1 b).varsel v p = K1.varsel v p := by
      rcases varselet_uendret a docs (br ++ [d]) K1 b v p (b4 v) with h | h | h
      · exact h
      · rw [b5] at h; exact absurd h.2.2.1 (by simp)
      · exfalso; simp [foelgerMed, b1, p1, faarSvar] at h
    have hro : registrertOmVarselet (fasit a) docs' br' d.nr v p = (omVarseletI d v p).map (d.tid, ·) := by
      have : registrert (fasit a) docs' br' .bh d.nr (.varsel v p) = some d := by
        simp [registrert, hf, Option.filter, hd, hs]
      simp only [registrertOmVarselet, this, Option.some_bind]
    have hfo : foelgerMed (fasit a) docs' br' K b v p = (omVarseletI d v p == some true) := by
      simp only [foelgerMed, b1, f13, k6, hr, hro, Bool.not_false, Option.isSome_some, Bool.true_and]
      cases omVarseletI d v p <;> rfl
    have hgj : gjentarInnsigelsen docs' b v p = (d.sier (.varsel v p)).isSome := by
      simp only [gjentarInnsigelsen, b1, hf, Option.any]
    have w2 : ∀ x, ({ faarSvar (fasit a) kn d.nr sv (K.post p) with godtatt := some ⟨ts, m⟩, trukket := none } : PostTilstand V).staar = some x →
        x.svar.isEmpty = false := by intro x hx; rw [st2] at hx; cases hx; rfl
    have hin : v ∈ bygger K.forhold (K.post p) ++ w.krav.varsler ++ K.forhold.varsler := by
      rw [List.append_assoc]; exact List.mem_append_right _ hv'
    cases hsv : d.sier (.varsel v p) with
    | some u =>
      have hu := sier_some hsv
      have hp := egen_part hv hu.1
      rw [hd] at hp
      have : ∃ g, u = .forSent v g := by
        have o : ∀ {w' : Varsel} {g : Gjelder}, (decide (w' = v) && g.omfatter p) = true → w' = v := by
          intro w' g h; simp only [Bool.and_eq_true, decide_eq_true_eq] at h; exact h.1
        cases u with
        | forSent w' g => cases o hu.2; exact ⟨g, rfl⟩
        | iTide w' g => cases o hu.2; exact absurd hsv (h4 _ g)
        | godtarOmVarselet w' g q => simp [Utsagn.part] at hp
        | godtarTrekket d q => cases q <;> exact absurd hu.2 Bool.false_ne_true
        | _ => exact absurd hu.2 Bool.false_ne_true
      obtain ⟨g, rfl⟩ := this
      have x1 : ∃ mot, K1.varsel v p = .aapen mot := by
        rw [← hK1]
        have hpp : (nyKjerne (fasit a) docs br K d).post p = faarSvar (fasit a) kn d.nr sv (K.post p) := by rw [hK1]; exact p1
        have hff : nyttForhold (fasit a) docs br K.forhold d = K.forhold := forholdet_uendret a docs br K d h2
        simp only [nyKjerne] at hpp
        simp only [nyKjerne, nyVarselstilling, hsv, hpp, hff, by1, hv', or_true, if_true]
        exact ⟨_, rfl⟩
      have x2 : ∃ mot, (nyKjerne (fasit a) docs' br' K b).varsel v p = .aapen mot := by
        have : (omVarseletI d v p == some true) = true := by simp [omVarseletI, hsv]
        simp only [nyKjerne, nyVarselstilling, b4, hfo, hgj, hsv, this, Option.isSome_some, Bool.true_or, Bool.and_self, if_true]
        exact ⟨_, rfl⟩
      obtain ⟨m1, x1⟩ := x1; obtain ⟨m2, x2⟩ := x2
      rw [s1, x1, x2]
      exact ⟨rfl, rfl, rfl, fun _ _ => rfl⟩
    | none =>
      have x1 : K1.varsel v p = K.varsel v p := by
        have := varselet_uendret a docs br K d v p hsv
        simp only [hK1] at this
        rcases this with h | h | h
        · exact h
        · rw [f1, p1, by1] at h; exact absurd hv' h.2.2.2
        · simp [foelgerMed, h1] at h
      have x2 : (nyKjerne (fasit a) docs' br' K b).varsel v p = K.varsel v p := by
        have : (foelgerMed (fasit a) docs' br' K b v p && (gjentarInnsigelsen docs' b v p || !(K.varsel v p).erInnsigelse)) = false := by
          rw [hfo, hgj, hsv]
          cases hn : sv.nevner (.forSent v) with
          | false => simp [omVarseletI, hsv, h1, hn]
          | true => have := hg v hin hn; rw [x1] at this; simp [this]
        simp only [nyKjerne, nyVarselstilling, b4, this, b5, Bool.false_eq_true, if_false]
      rw [s1, x1, x2]
      exact ⟨rfl, rfl, rfl, fun _ _ => rfl⟩

end Standpunkt
