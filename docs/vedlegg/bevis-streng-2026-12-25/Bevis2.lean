import Bevis1

/-! # Merket, sammenfallet, summen og veien ut (E2, E5, E7, E8) -/

namespace Streng

variable {V : Type}

/-! ## E2: Ingenting forsvinner i stillhet -/

/-- Et registrert dokument står alltid på lista i saken. -/
theorem E2_dokumentene (s : Sak V) (h : Hendelse V) :
    ∃ l, (steg fasit s h).dokumentene = s.dokumentene ++ l := by
  by_cases hs : s.stengt = none
  · rw [steg_aapen hs]
    cases h with
    | brev b => exact ⟨[], by simp [stegBrev]⟩
    | dokument d => exact ⟨_, rfl⟩
    | ordre a dager => exact ⟨[], by simp⟩
  · rw [steg_stengt hs]; exact ⟨[], by simp⟩

/-- Det dokumentet sier om `e`, har merket fra det registreres. Unntakene er at avsenderen har sagt noe nyere
om det samme i et brev og det ikke er en innsigelse, har frafalt det, eller at innsigelsen alt er med i utfallet. -/
theorem E2_ved_registrering (s : Sak V) (hs : s.stengt = none) (d : Brev V) (u : Utsagn V) (e : Emne) (hu : u.omhandler e) :
    let d' : Dokument V := ⟨d, s.brevene.length⟩
    harMerket fasit s d' u e = true ∨ (u.erInnsigelse = false ∧ sagtNyere .senereDag s.brevene d e) ∨
      frafaltI s.brevene d e ∨ besvartAvMotparten fasit s.brevene d' e ∨ alleredeMed s.kjerne u e := by
  have h1 : fasit.merket = true := rfl
  have h2 : fasit.frafalletVirker = true := rfl
  have h3 : fasit.innsigelseAlltidMerket = true := rfl
  simp only [harMerket, fulgtOpp, hu, h1, h2, h3, hs, Option.isNone_none, List.drop_length, List.any_nil]
  generalize sagtNyere .senereDag s.brevene d _ = a
  generalize frafaltI s.brevene d _ = b
  generalize besvartAvMotparten fasit s.brevene _ e = c
  generalize alleredeMed s.kjerne u e = f
  generalize u.erInnsigelse = i
  revert a b c f i; decide

/-- Dokumentene et utsagn svarer på eller godtar. -/
def Utsagn.viserTilDok : Utsagn V → List BrevNr
  | .svarer _ (some nr) _ | .svarerForholdet (some nr) _ | .godtarRegistrert _ nr _ _ | .godtarOmForholdet (some nr)
  | .godtarOmVarselet _ _ (some nr) | .godtarTrekket nr _ => [nr]
  | _ => []

/-- Brevet fra avsenderen av dokumentet følger opp det som står om `e`. -/
def foelgerOpp (b : Brev V) (d : Brev V) (e : Emne) : Prop :=
  b.avsender = d.avsender ∧ ∃ u ∈ b.utsagn, u.omhandler e ∨ ∃ g, u = .frafaller d.nr g ∧ e.i g

/-- Brevet fra den andre parten svarer på det dokumentet sier om `e`, eller godtar det. -/
def svarerPaaDokumentet (b : Brev V) (d : Brev V) (e : Emne) : Prop :=
  b.avsender ≠ d.avsender ∧ ∃ u ∈ b.utsagn, u.omhandler e ∧ d.nr ∈ u.viserTilDok

theorem sagtNyere_legg_til (c : Foran) (l : List (Brev V)) (b d : Brev V) (e : Emne) :
    sagtNyere c (l ++ [b]) d e = (sagtNyere c l d e ||
      (decide (b.avsender = d.avsender) && c.holder d.tid b.tid && b.utsagn.any (·.omhandler e))) := by
  simp [sagtNyere, List.any_append]

theorem frafaltI_mono {l : List (Brev V)} {b d : Brev V} {e : Emne} (h : frafaltI l d e) : frafaltI (l ++ [b]) d e := by
  simp only [frafaltI, List.any_append, Bool.or_eq_true] at *; exact .inl h

/-- Det som gjelder etter et brev til, gjaldt også før. -/
theorem gjelder_mono {l : List (Brev V)} {b d : Brev V} {e : Emne} (h : gjelder fasit (l ++ [b]) d e = true) :
    gjelder fasit l d e = true := by
  simp only [gjelder, show fasit.bareDetSomGjelder = true from rfl, Bool.not_true, Bool.false_or, Bool.and_eq_true,
    Bool.not_eq_true', sagtNyere_legg_til, Bool.or_eq_false_iff] at h ⊢
  refine ⟨h.1.1, ?_⟩
  cases hf : frafaltI l d e with
  | false => rfl
  | true => rw [frafaltI_mono hf] at h; simp at h

theorem registrert_mono {α : Type} {dok l : List (Brev V)} {b : Brev V} {a : Part} {nr : BrevNr} {e : Emne}
    {velg : Utsagn V → Option α} (h : (registrert fasit dok (l ++ [b]) a nr e velg).isSome) :
    (registrert fasit dok l a nr e velg).isSome := by
  unfold registrert at *
  split at h
  · split at h
    · rename_i hh; rw [if_pos ⟨hh.1, gjelder_mono hh.2.1, hh.2.2⟩]; exact h
    · simp at h
  · simp at h

theorem fulgtOpp_ny {l : List (Brev V)} {b : Brev V} {d : Dokument V} {u : Utsagn V} {e : Emne}
    (h0 : fulgtOpp fasit l d u e = false) (h : fulgtOpp fasit (l ++ [b]) d u e = true) :
    foelgerOpp b d.brev e := by
  simp only [fulgtOpp, Bool.or_eq_false_iff, Bool.or_eq_true, sagtNyere_legg_til] at h0 h
  obtain ⟨⟨h1, h2⟩, h3⟩ := h0
  rcases h with (h | h) | h
  · rw [List.any_eq_true] at h
    obtain ⟨x, hx, hx'⟩ := h
    rw [List.drop_append_eq_append_drop, List.mem_append] at hx
    rcases hx with hx | hx
    · rw [List.any_eq_false] at h1; exact absurd hx' (h1 x hx)
    · have : x = b := by simpa using List.mem_of_mem_drop hx
      subst this
      simp only [Bool.and_eq_true, decide_eq_true_eq, List.any_eq_true] at hx'
      obtain ⟨ha, u', hu', ho⟩ := hx'
      exact ⟨ha, u', hu', .inl ho⟩
  · simp only [fasit, Bool.true_and, frafaltI, List.any_append, Bool.or_eq_true] at h h2
    rcases h with h | h
    · rw [h2] at h; simp at h
    · simp only [List.any_cons, List.any_nil, Bool.or_false, Bool.and_eq_true, decide_eq_true_eq,
        List.any_eq_true] at h
      obtain ⟨ha, u', hu', ho⟩ := h
      cases u' with
      | frafaller nr g =>
        simp only [Bool.and_eq_true, decide_eq_true_eq] at ho
        exact ⟨ha, _, hu', .inr ⟨g, by rw [ho.1], ho.2⟩⟩
      | _ => simp at ho
  · rw [Bool.and_eq_true] at h
    rw [h.1, Bool.true_and] at h3
    rw [h3] at h
    simp only [Bool.false_or, Bool.and_eq_true, decide_eq_true_eq, List.any_eq_true] at h
    exact ⟨h.2.1.1, h.2.2.elim fun x hx => ⟨x, hx.1, .inl hx.2⟩⟩

theorem besvart_ny {l : List (Brev V)} {b : Brev V} {d : Dokument V} {e : Emne}
    (h0 : besvartAvMotparten fasit l d e = false) (h : besvartAvMotparten fasit (l ++ [b]) d e = true) :
    svarerPaaDokumentet b d.brev e := by
  simp only [besvartAvMotparten, List.any_append, Bool.or_eq_true] at h
  simp only [besvartAvMotparten, List.any_eq_false] at h0
  rcases h with h | h
  · exfalso
    rw [List.any_eq_true] at h
    obtain ⟨x, hx, hx'⟩ := h
    apply h0 x hx
    simp only [Bool.and_eq_true, List.any_eq_true] at hx' ⊢
    obtain ⟨ha, u, hu, ho, hu'⟩ := hx'
    refine ⟨ha, u, hu, ho, ?_⟩
    split at hu' <;> first
      | (simp at hu'; done)
      | (simp only [oppslag, Bool.and_eq_true] at hu' ⊢; exact ⟨hu'.1, registrert_mono hu'.2⟩)
  · simp only [List.any_cons, List.any_nil, Bool.or_false, Bool.and_eq_true, decide_eq_true_eq,
      List.any_eq_true] at h
    obtain ⟨ha, u, hu, ho, hu'⟩ := h
    refine ⟨ha, u, hu, ho, ?_⟩
    split at hu' <;> first
      | (simp at hu'; done)
      | (simp only [Bool.and_eq_true, decide_eq_true_eq] at hu'; simp [Utsagn.viserTilDok, hu'.1])

/-- En innsigelse kommer bare med i utfallet når byggherren sender den i et brev, eller totalentreprenøren godtar den. -/
theorem alleredeMed_ny {s : Sak V} {b : Brev V} {u : Utsagn V} {e : Emne}
    (h0 : alleredeMed s.kjerne u e = false) (h : alleredeMed (stegBrev fasit s b).kjerne u e = true) :
    u.part = some .bh ∧ ∃ u' ∈ b.utsagn, u'.omhandler e ∧ (b.avsender = .bh ∨ ∃ v g n, u' = .godtarOmVarselet v g (some n)) := by
  cases e with
  | varsel v p =>
    simp only [alleredeMed, Bool.and_eq_true, Bool.or_eq_true, decide_eq_true_eq] at h
    obtain ⟨hi, h⟩ := h
    have hst : ¬(s.kjerne.varsel v p = .aapen ∨ s.kjerne.varsel v p = .godtatt) := by
      simpa [alleredeMed, hi] using h0
    have hpart : u.part = some .bh := by cases u <;> simp_all [Utsagn.erInnsigelse, Utsagn.part]
    refine ⟨hpart, ?_⟩
    refine foldl_bevarer (f := siVarsel fasit (oppslag fasit s.dok s.brevene) v p) (l := b.egne fasit) (x := s.kjerne.varsel v p)
      (fun y => (y = .aapen ∨ y = .godtatt) → ∃ u' ∈ b.utsagn, u'.omhandler (.varsel v p) ∧
        (b.avsender = .bh ∨ ∃ v g n, u' = .godtarOmVarselet v g (some n)))
      (fun hc => absurd hc hst) (fun y u' hu' hy hc => ?_) h
    have hm := mem_egne.1 hu'
    cases u' with
    | forSent w g =>
      have ha : b.avsender = .bh := by simpa [Utsagn.part, eq_comm] using hm.2
      by_cases hw : w = v ∧ g.omfatter p
      · exact ⟨_, hm.1, by simp [Utsagn.omhandler, hw], .inl ha⟩
      · apply hy
        simp only [siVarsel, fasit] at hc
        by_cases hwv : w = v
        · have : g.omfatter p = false := by simpa [hwv] using hw
          simp only [hwv, if_true, rammer, this] at hc
          cases y <;> simp_all
        · simpa [hwv] using hc
    | iTide w g => apply hy; simp only [siVarsel] at hc; split at hc <;> simp_all
    | godtarOmVarselet w g paa =>
      cases paa with
      | none =>
        apply hy; simp only [siVarsel] at hc
        split at hc
        · rename_i hh; exact .inl hh.2.2
        · exact hc
      | some n =>
        by_cases hw : w = v ∧ g.omfatter p
        · exact ⟨_, hm.1, by simp [Utsagn.omhandler, hw], .inr ⟨_, _, _, rfl⟩⟩
        · apply hy; simpa [siVarsel, hw] using hc
    | _ => exact hy hc
  | _ => simp [alleredeMed] at h

/-- E2: Merket forsvinner bare når avsenderen selv følger opp dokumentet i et brev, når den andre parten svarer på det
eller godtar det, når totalentreprenøren godtar den samme innsigelsen fra et annet dokument, eller når endringsordren er
sendt (S27 A). -/
theorem E2 (s : Sak V) (h : Hendelse V) (d : Dokument V) (u : Utsagn V) (hu : u ∈ d.brev.egne fasit) (e : Emne)
    (h0 : harMerket fasit s d u e = true) (h1 : harMerket fasit (steg fasit s h) d u e = false) :
    (∃ a dager, h = .ordre a dager) ∨ ∃ b, h = .brev b ∧ (foelgerOpp b d.brev e ∨ svarerPaaDokumentet b d.brev e ∨
      (u.erInnsigelse ∧ ∃ u' ∈ b.utsagn, u'.omhandler e ∧ ∃ v g n, u' = .godtarOmVarselet v g (some n))) := by
  by_cases hs : s.stengt = none
  · rw [steg_aapen hs] at h1
    cases h with
    | brev b =>
      refine .inr ⟨b, rfl, ?_⟩
      simp only [harMerket, Bool.and_eq_true, Bool.not_eq_true'] at h0
      obtain ⟨⟨⟨⟨⟨hm, hst⟩, ho⟩, hf⟩, hb⟩, ha⟩ := h0
      by_cases hf' : fulgtOpp fasit (s.brevene ++ [b]) d u e = true
      · exact .inl (fulgtOpp_ny hf hf')
      by_cases hb' : besvartAvMotparten fasit (s.brevene ++ [b]) d e = true
      · exact .inr (.inl (besvart_ny hb hb'))
      by_cases ha' : alleredeMed (stegBrev fasit s b).kjerne u e = true
      · obtain ⟨hp, x, hx, hxe, hav⟩ := alleredeMed_ny ha ha'
        rcases hav with hav | hg
        · have := (mem_egne.1 hu).2
          rw [hp] at this
          exact .inl ⟨by simpa [hav] using this, x, hx, .inl hxe⟩
        · refine .inr (.inr ⟨?_, x, hx, hxe, hg⟩)
          cases e <;> simp only [alleredeMed, Bool.and_eq_true] at ha' <;> first | exact ha'.1 | simp at ha'
      · exfalso
        have : harMerket fasit (stegBrev fasit s b) d u e = true := by
          simp only [harMerket, Bool.and_eq_true, Bool.not_eq_true']
          simp only [Bool.not_eq_true] at hf' hb' ha'
          exact ⟨⟨⟨⟨⟨hm, hst⟩, ho⟩, hf'⟩, hb'⟩, ha'⟩
        rw [this] at h1; simp at h1
    | dokument d' => exact absurd (h0.symm.trans h1) (by simp)
    | ordre a dager => exact .inl ⟨a, dager, rfl⟩
  · rw [steg_stengt hs] at h1; exact absurd (h0.symm.trans h1) (by simp)

/-! ## E5: Sammenfall krever at begge har sagt det -/

def iBrev (s : Sak V) (a : Part) (u : Utsagn V) : Prop := ∃ b ∈ s.brevene, b.avsender = a ∧ u ∈ b.utsagn

/-- Totalentreprenøren har krevd `o` for posten i brevet eller dokumentet `n`. -/
def krevdAvTe (s : Sak V) (p : Post) (n : BrevNr) (o : Oppgjoer V) : Prop :=
  ∃ b, (b ∈ s.brevene ∨ b ∈ s.dok) ∧ b.avsender = .te ∧ b.nr = n ∧ ∃ k, (.krever p k ∈ b.utsagn ∨ ∃ d t, .godtarRegistrert p d k t ∈ b.utsagn) ∧ k.oppgjoer = o

/-- Byggherren har sagt `u` i et brev eller et registrert dokument. -/
def sagtAvBh (s : Sak V) (u : Utsagn V) : Prop := ∃ b, (b ∈ s.brevene ∨ b ∈ s.dok) ∧ b.avsender = .bh ∧ u ∈ b.utsagn

/-- Totalentreprenøren har godtatt et svar for posten i et brev. -/
def godtattAvTe (s : Sak V) (p : Post) (t : List (List Varsel)) : Prop :=
  iBrev s .te (.godtar p t) ∨ ∃ d k, iBrev s .te (.godtarRegistrert p d k t)

structure PostOk (s : Sak V) (p : Post) (x : PostTilstand V) : Prop where
  versjon : ∀ n o, x.stilling.versjon = some (n, o) → krevdAvTe s p n o
  sisteSvar : ∀ n k sv, x.sisteSvar = some (n, k, sv) → krevdAvTe s p n k.oppgjoer ∧ ∃ paa, sagtAvBh s (.svarer p paa sv)
  svaret : ∀ n k sv, x.stilling = .krevd n k (some sv) → ∃ paa, iBrev s .bh (.svarer p paa sv)
  godtatt : ∀ n k sv t, x.stilling = .godtatt n k sv t → (∃ paa, sagtAvBh s (.svarer p paa sv)) ∧ godtattAvTe s p t

structure VarselOk (s : Sak V) (v : Varsel) (p : Post) (st : Varselstilling) : Prop where
  innsigelsen : st = .aapen ∨ st = .godtatt → ∃ g, sagtAvBh s (.forSent v g) ∧ g.omfatter p
  godtatt : st = .godtatt → ∃ g paa, iBrev s .te (.godtarOmVarselet v g paa) ∧ g.omfatter p

def SakOk (s : Sak V) : Prop := (∀ p, PostOk s p (s.kjerne.post p)) ∧ ∀ v p, VarselOk s v p (s.kjerne.varsel v p)

section
variable {s s' : Sak V} (hb : ∀ b ∈ s.brevene, b ∈ s'.brevene) (hd : ∀ d ∈ s.dok, d ∈ s'.dok)
include hb

theorem iBrev_mono {a : Part} {u : Utsagn V} : iBrev s a u → iBrev s' a u := fun ⟨b, h, r⟩ => ⟨b, hb b h, r⟩

include hd
theorem sagtAvBh_mono {u : Utsagn V} : sagtAvBh s u → sagtAvBh s' u := fun ⟨b, h, r⟩ => ⟨b, h.imp (hb b) (hd b), r⟩

theorem VarselOk.mono {v : Varsel} {p : Post} {st : Varselstilling} (h : VarselOk s v p st) : VarselOk s' v p st :=
  ⟨fun a => (h.1 a).elim fun g r => ⟨g, sagtAvBh_mono hb hd r.1, r.2⟩,
    fun a => (h.2 a).elim fun g r => r.elim fun paa r => ⟨g, paa, iBrev_mono hb r.1, r.2⟩⟩

theorem PostOk.mono {p : Post} {x : PostTilstand V} (h : PostOk s p x) : PostOk s' p x := by
  have k : ∀ {n o}, krevdAvTe s p n o → krevdAvTe s' p n o := fun ⟨b, hm, r⟩ => ⟨b, hm.imp (hb b) (hd b), r⟩
  have v : ∀ {sv}, (∃ paa, sagtAvBh s (.svarer p paa sv)) → ∃ paa, sagtAvBh s' (.svarer p paa sv) :=
    fun ⟨paa, r⟩ => ⟨paa, sagtAvBh_mono hb hd r⟩
  exact ⟨fun n o a => k (h.1 n o a), fun n q sv a => ⟨k (h.2 n q sv a).1, v (h.2 n q sv a).2⟩,
    fun n q sv a => (h.3 n q sv a).elim fun paa r => ⟨paa, iBrev_mono hb r⟩, fun n q sv t a => ⟨v (h.4 n q sv t a).1,
      (h.4 n q sv t a).2.imp (iBrev_mono hb) fun ⟨d, k, r⟩ => ⟨d, k, iBrev_mono hb r⟩⟩⟩
end

/-- Det et oppslag finner, står i et registrert dokument fra parten. -/
theorem registrert_finnes {α : Type} {dok l : List (Brev V)} {a : Part} {nr : BrevNr} {e : Emne} {velg : Utsagn V → Option α}
    {x : α} (h : registrert fasit dok l a nr e velg = some x) :
    ∃ b ∈ dok, b.avsender = a ∧ b.nr = nr ∧ ∃ u ∈ b.utsagn, velg u = some x := by
  unfold registrert at h
  split at h
  · rename_i d hf
    split at h
    · rename_i hh
      exact ⟨d, List.mem_of_find?_eq_some hf, hh.1, by simpa using List.find?_some hf, List.exists_of_findSome?_eq_some h⟩
    · simp at h
  · simp at h

theorem krav_registrert {s : Sak V} {n : BrevNr} {p : Post} {k : Krav V}
    (h : (oppslag fasit s.dok s.brevene).krav n p = some k) :
    ∃ b ∈ s.dok, b.avsender = .te ∧ b.nr = n ∧ .krever p k ∈ b.utsagn := by
  obtain ⟨b, hb, h1, h2, u, hu, hk⟩ := registrert_finnes h
  cases u <;> simp [velgKrav] at hk
  obtain ⟨rfl, rfl⟩ := hk; exact ⟨b, hb, h1, h2, hu⟩

theorem svar_registrert {s : Sak V} {n : BrevNr} {p : Post} {sv : Svar V}
    (h : (oppslag fasit s.dok s.brevene).svar n p = some sv) : ∃ b ∈ s.dok, b.avsender = .bh ∧ ∃ paa, .svarer p paa sv ∈ b.utsagn := by
  obtain ⟨b, hb, h1, _, u, hu, hk⟩ := registrert_finnes h
  cases u <;> simp [velgSvar] at hk
  obtain ⟨rfl, rfl⟩ := hk; exact ⟨b, hb, h1, _, hu⟩

theorem forSent_registrert {s : Sak V} {n : BrevNr} {v : Varsel} {p : Post}
    (h : (oppslag fasit s.dok s.brevene).omVarselet n v p = some true) :
    ∃ b ∈ s.dok, b.avsender = .bh ∧ ∃ g, .forSent v g ∈ b.utsagn ∧ g.omfatter p := by
  obtain ⟨b, hb, h1, _, u, hu, hk⟩ := registrert_finnes h
  cases u with
  | forSent w g =>
    simp only [velgOmVarselet] at hk
    split at hk
    · rename_i hh; obtain ⟨rfl, hr⟩ := hh
      exact ⟨b, hb, h1, g, hu, by simp only [rammer, Bool.and_eq_true] at hr; exact hr.1⟩
    · simp at hk
  | _ => simp [velgOmVarselet] at hk

theorem postOk_si (s s' : Sak V) (b : Brev V) (hb : b ∈ s'.brevene) (hd : ∀ d ∈ s.dok, d ∈ s'.dok) (p : Post)
    (x : PostTilstand V) (hx : PostOk s' p x) (u : Utsagn V) (hu : u ∈ b.egne fasit) :
    PostOk s' p (siPost fasit (oppslag fasit s.dok s.brevene) b.nr p x u) := by
  have hm := mem_egne.1 hu
  have trekk : PostOk s' p { x with stilling := x.stilling.trekk, henvist := none } := by
    refine ⟨?_, hx.2, ?_, ?_⟩
    · intro n o h; apply hx.1; cases hst : x.stilling <;> simp_all [Stilling.trekk, Stilling.versjon]
    · intro n k sv h; cases hst : x.stilling <;> simp_all [Stilling.trekk]
    · intro n k sv t h; cases hst : x.stilling <;> simp_all [Stilling.trekk]
  have henv : ∀ v g, PostOk s' p (svarPaaHenvisningen v g p x) := by
    intro v g
    obtain ⟨h1, _, h3⟩ := svarPaaHenvisningen_versjon v g p x
    refine ⟨fun n o h => hx.1 n o (h1 ▸ h), fun n k sv h => hx.2 n k sv (h3 ▸ h), ?_, ?_⟩
    · intro n k sv; unfold svarPaaHenvisningen; split
      · split
        · simp
        · exact hx.3 n k sv
      · exact hx.3 n k sv
    · intro n k sv t; unfold svarPaaHenvisningen; split
      · split
        · simp
        · exact hx.4 n k sv t
      · exact hx.4 n k sv t
  cases u with
  | krever q k =>
    simp only [siPost]
    split
    · rename_i h; subst h
      have ha : b.avsender = .te := by simpa [Utsagn.part, eq_comm] using hm.2
      refine ⟨?_, hx.2, by simp, by simp⟩
      intro n o h
      simp only [Stilling.versjon, Option.some.injEq, Prod.mk.injEq] at h
      exact ⟨b, .inl hb, ha, h.1, k, .inl hm.1, h.2⟩
    · exact hx
  | trekker q =>
    simp only [siPost]
    split
    · exact trekk
    · exact hx
  | trekkerPaaberopelsen => exact trekk
  | godtarTrekket d q =>
    simp only [siPost]
    split
    · exact trekk
    · exact hx
  | godtar q t =>
    simp only [siPost]
    split
    · rename_i h; subst h
      have ha : b.avsender = .te := by simpa [Utsagn.part, eq_comm] using hm.2
      split
      · rename_i n k sv h
        obtain ⟨h1, h2⟩ := hx.2 n k sv h
        refine ⟨?_, hx.2, by simp, ?_⟩
        · intro n' o h'
          simp only [Stilling.versjon, Option.some.injEq, Prod.mk.injEq] at h'
          rw [← h'.1, ← h'.2]; exact h1
        · intro n' k' sv' t' h'
          simp only [Stilling.godtatt.injEq] at h'
          obtain ⟨_, _, rfl, rfl⟩ := h'
          exact ⟨h2, .inl ⟨b, hb, ha, hm.1⟩⟩
      · simpa [fasit] using hx
      · exact hx
    · exact hx
  | godtarRegistrert q d k t =>
    simp only [siPost]
    split
    · rename_i h; subst h
      have ha : b.avsender = .te := by simpa [Utsagn.part, eq_comm] using hm.2
      split
      · rename_i sv hsv
        obtain ⟨b', hb', h1, paa, h2⟩ := svar_registrert hsv
        have h3 : ∃ paa, sagtAvBh s' (.svarer q paa sv) := ⟨paa, b', .inr (hd b' hb'), h1, h2⟩
        have h4 : godtattAvTe s' q t := .inr ⟨d, k, b, hb, ha, hm.1⟩
        have h5 : krevdAvTe s' q b.nr k.oppgjoer := ⟨b, .inl hb, ha, rfl, k, .inr ⟨d, t, hm.1⟩, rfl⟩
        refine ⟨?_, ?_, by simp, ?_⟩
        · intro n' o h'
          simp only [Stilling.versjon, Option.some.injEq, Prod.mk.injEq] at h'
          rw [← h'.1, ← h'.2]; exact h5
        · intro n' k' sv' h'
          simp only [Option.some.injEq, Prod.mk.injEq] at h'
          obtain ⟨rfl, rfl, rfl⟩ := h'; exact ⟨h5, h3⟩
        · intro n' k' sv' t' h'
          simp only [Stilling.godtatt.injEq] at h'
          obtain ⟨_, _, rfl, rfl⟩ := h'; exact ⟨h3, h4⟩
      · exact hx
    · exact hx
  | viserTil q vs =>
    simp only [siPost]
    split
    · split
      · rename_i h; simp only [fasit, if_true]; exact ⟨hx.1, hx.2, hx.3, hx.4⟩
      · rename_i h; simp only [fasit, if_true]; exact ⟨hx.1, hx.2, hx.3, hx.4⟩
      · exact hx
    · exact hx
  | svarer q paa sv =>
    simp only [siPost]
    split
    · rename_i h; subst h
      have ha : b.avsender = .bh := by simpa [Utsagn.part, eq_comm] using hm.2
      have hsv : ∃ paa, iBrev s' .bh (.svarer q paa sv) := ⟨paa, b, hb, ha, hm.1⟩
      have hsv' : ∃ paa, sagtAvBh s' (.svarer q paa sv) := ⟨paa, b, .inl hb, ha, hm.1⟩
      have ny : ∀ n (k : Krav V), krevdAvTe s' q n k.oppgjoer → PostOk s' q (besvart n k sv) := by
        intro n k hk
        refine ⟨?_, ?_, ?_, by simp [besvart]⟩
        · intro n' o h'
          simp only [besvart, Stilling.versjon, Option.some.injEq, Prod.mk.injEq] at h'
          rw [← h'.1, ← h'.2]; exact hk
        · intro n' k' sv' h'
          simp only [besvart, Option.some.injEq, Prod.mk.injEq] at h'
          obtain ⟨rfl, rfl, rfl⟩ := h'; exact ⟨hk, hsv'⟩
        · intro n' k' sv' h'
          simp only [besvart, Stilling.krevd.injEq, Option.some.injEq] at h'
          rw [← h'.2.2]; exact hsv
      cases paa with
      | some d =>
        simp only
        split
        · rename_i k hk
          obtain ⟨b', hb', h1, h2, h3⟩ := krav_registrert hk
          exact ny d k ⟨b', .inr (hd b' hb'), h1, h2, k, .inl h3, rfl⟩
        · exact hx
      | none =>
        simp only [besvarDetSomStaar]
        split
        · exact hx
        · rename_i n k _ hst
          exact ny n _ (by rw [medHenvisningen_oppgjoer]; exact hx.1 _ _ (by rw [hst]; rfl))
        · rename_i n k _ _ hst
          simp only [fasit, if_true]
          exact ny n _ (by rw [medHenvisningen_oppgjoer]; exact hx.1 _ _ (by rw [hst]; rfl))
        · rename_i n k hst
          simp only [fasit, if_true]
          refine ⟨hx.1, ?_, hx.3, hx.4⟩
          intro n' k' sv' h'
          simp only [Option.some.injEq, Prod.mk.injEq] at h'
          obtain ⟨rfl, rfl, rfl⟩ := h'
          exact ⟨hx.1 _ _ (by rw [hst]; rfl), hsv'⟩
    · exact hx
  | forSent v g => exact henv v g
  | iTide v g => exact henv v g
  | _ => exact hx

theorem varselOk_si (s s' : Sak V) (b : Brev V) (hb : b ∈ s'.brevene) (hd : ∀ d ∈ s.dok, d ∈ s'.dok) (v : Varsel)
    (p : Post) (st : Varselstilling) (hx : VarselOk s' v p st) (u : Utsagn V) (hu : u ∈ b.egne fasit) :
    VarselOk s' v p (siVarsel fasit (oppslag fasit s.dok s.brevene) v p st u) := by
  have hm := mem_egne.1 hu
  cases u with
  | forSent w g =>
    have ha : b.avsender = .bh := by simpa [Utsagn.part, eq_comm] using hm.2
    simp only [siVarsel]
    split
    · rename_i hw; subst hw
      split
      · rename_i hg; simp only [rammer, Bool.and_eq_true] at hg
        exact ⟨fun _ => ⟨g, ⟨b, .inl hb, ha, hm.1⟩, hg.1⟩, by simp⟩
      · split
        · exact ⟨by simp, by simp⟩
        · exact hx
    · exact hx
  | iTide w g =>
    simp only [siVarsel]
    split
    · exact ⟨by simp, by simp⟩
    · exact hx
  | godtarOmVarselet w g paa =>
    have ha : b.avsender = .te := by simpa [Utsagn.part, eq_comm] using hm.2
    cases paa with
    | none =>
      simp only [siVarsel]
      split
      · rename_i h; obtain ⟨rfl, hg, hst⟩ := h
        exact ⟨fun _ => hx.1 (.inl hst), fun _ => ⟨g, _, ⟨b, hb, ha, hm.1⟩, hg⟩⟩
      · exact hx
    | some d =>
      simp only [siVarsel]
      split
      · rename_i h; obtain ⟨rfl, hg⟩ := h
        split
        · rename_i h'
          obtain ⟨b', hb', h1, g', h2, h3⟩ := forSent_registrert h'
          exact ⟨fun _ => ⟨g', ⟨b', .inr (hd b' hb'), h1, h2⟩, h3⟩, fun _ => ⟨g, _, ⟨b, hb, ha, hm.1⟩, hg⟩⟩
        · exact ⟨by simp, by simp⟩
        · exact hx
      · exact hx
  | _ => exact hx

theorem SakOk.mono {s s' : Sak V} (hs : SakOk s) (hk : s'.kjerne = s.kjerne) (hb : ∀ b ∈ s.brevene, b ∈ s'.brevene)
    (hd : ∀ d ∈ s.dok, d ∈ s'.dok) : SakOk s' :=
  ⟨fun p => by rw [hk]; exact (hs.1 p).mono hb hd, fun v p => by rw [hk]; exact (hs.2 v p).mono hb hd⟩

theorem sakOk_steg (s : Sak V) (h : Hendelse V) (hs : SakOk s) : SakOk (steg fasit s h) := by
  by_cases hst : s.stengt = none
  · rw [steg_aapen hst]
    cases h with
    | brev b =>
      have h1 : ∀ x ∈ s.brevene, x ∈ (stegBrev fasit s b).brevene := fun x hx => List.mem_append_left _ hx
      have h2 : ∀ x ∈ s.dok, x ∈ (stegBrev fasit s b).dok := fun _ hx => hx
      have hb : b ∈ (stegBrev fasit s b).brevene := by simp [stegBrev]
      exact ⟨fun p => foldl_bevarer _ ((hs.1 p).mono h1 h2) fun y u hu hy => postOk_si s _ b hb h2 p y hy u hu,
        fun v p => foldl_bevarer _ ((hs.2 v p).mono h1 h2) fun y u hu hy => varselOk_si s _ b hb h2 v p y hy u hu⟩
    | dokument d =>
      exact hs.mono rfl (fun _ h => h) fun x hx => by
        simp only [Sak.dok, List.map_append, List.mem_append] at hx ⊢; exact .inl hx
    | ordre a dager => exact hs.mono rfl (fun _ h => h) fun _ h => h
  · rw [steg_stengt hst]; exact hs.mono rfl (fun _ h => h) fun _ h => h

theorem sakOk (h : List (Hendelse V)) : SakOk (kjoer fasit h) :=
  foldl_bevarer SakOk ⟨fun _ => ⟨by simp [tom, tomKjerne, Stilling.versjon], by simp [tom, tomKjerne],
    by simp [tom, tomKjerne], by simp [tom, tomKjerne]⟩, fun _ _ => ⟨by simp [tom, tomKjerne], by simp [tom, tomKjerne]⟩⟩
    fun s e _ hs => sakOk_steg s e hs

/-- E5: Et sammenfall om et beløp krever at totalentreprenøren har krevd posten og byggherren har svart på den. Hver av
dem har sagt det i et brev eller et dokument de selv har registrert, og en av dem i et brev: byggherren når de godkjenner
kravet, og ellers totalentreprenøren når de godtar svaret. -/
theorem E5 [DecidableEq V] (h : List (Hendelse V)) (p : Post) (o : Oppgjoer V)
    (hs : (utfall fasit (kjoer fasit h).kjerne p).sammenfall = some (.gir o)) :
    let s := kjoer fasit h
    ∃ n k sv, krevdAvTe s p n k ∧ sv.finn fasit (utfall fasit s.kjerne p).godtatte = some o ∧
      ((k = o ∧ ∃ paa, iBrev s .bh (.svarer p paa sv)) ∨
        ((∃ paa, sagtAvBh s (.svarer p paa sv)) ∧ ∃ t, godtattAvTe s p t)) := by
  have ok := (sakOk h).1 p
  simp only [utfall] at hs ⊢
  generalize medStilling fasit (kjoer fasit h).kjerne p [] .godtatt = g at hs ⊢
  unfold sammenfallet at hs
  split at hs
  · simp at hs
  · split at hs
    · rename_i n k sv hst
      split at hs
      · rename_i hf
        simp only [Option.some.injEq, Resultat.gir.injEq] at hs
        exact ⟨n, k.oppgjoer, sv, ok.1 _ _ (by rw [hst]; rfl), hs ▸ hf, .inl ⟨hs, ok.3 _ _ _ hst⟩⟩
      · simp at hs
    · rename_i n k sv t hst
      obtain ⟨h1, h2⟩ := ok.4 _ _ _ _ hst
      refine ⟨n, k.oppgjoer, sv, ok.1 _ _ (by rw [hst]; rfl), ?_, .inr ⟨h1, t, h2⟩⟩
      split at hs
      · cases hf : sv.finn fasit g <;> simp_all
      · split at hs
        · rename_i hf; simp only [fasit, if_true, Option.some.injEq, Resultat.gir.injEq] at hs; rw [← hs]; exact hf
        · simp at hs
    · simp at hs

/-- E5: 0 kr eller 0 dager fordi kravet er tapt, krever at byggherren har sagt at varselet kom for sent, i et brev eller et
dokument de har registrert, og at totalentreprenøren har godtatt innsigelsen i et brev. -/
theorem E5_tapt [DecidableEq V] (h : List (Hendelse V)) (p : Post)
    (hs : (utfall fasit (kjoer fasit h).kjerne p).sammenfall = some .tapt) :
    let s := kjoer fasit h
    ∃ v g g' paa, v ∈ bygger s.kjerne p ∧ sagtAvBh s (.forSent v g) ∧ iBrev s .te (.godtarOmVarselet v g' paa) := by
  simp only [utfall] at hs ⊢
  have ht : erTapt (bygger (kjoer fasit h).kjerne p) (medStilling fasit (kjoer fasit h).kjerne p [] .godtatt) = true := by
    unfold sammenfallet at hs
    split at hs
    · assumption
    · split at hs
      · split at hs <;> simp at hs
      · split at hs
        · rw [Option.map_eq_some'] at hs; obtain ⟨_, _, ho⟩ := hs; simp at ho
        · split at hs
          · split at hs <;> simp at hs
          · simp at hs
      · simp at hs
  simp only [erTapt, List.any_eq_true] at ht
  obtain ⟨v, hv, _⟩ := ht
  simp only [medStilling, fasit, if_true, List.mem_filter, Bool.and_eq_true, decide_eq_true_eq] at hv
  have ok := (sakOk h).2 v p
  obtain ⟨g, hg, _⟩ := ok.1 (.inr hv.2.2)
  obtain ⟨g', paa, hg', _⟩ := ok.2 hv.2.2
  exact ⟨v, g, g', paa, hv.1, hg, hg'⟩

/-- E5: Et ubesvart krav er ikke 0 kr eller 0 dager når ingen innsigelse er godtatt. -/
theorem E5_ubesvart [DecidableEq V] (K : Kjerne V) (p : Post) (n : BrevNr) (k : Krav V)
    (hst : (K.post p).stilling = .krevd n k none) (hg : (utfall fasit K p).godtatte = []) :
    (utfall fasit K p).sammenfall = none ∧ (utfall fasit K p).avklart fasit = none := by
  have : (utfall fasit K p).sammenfall = none := by
    simp only [utfall] at hg ⊢
    rw [hg, hst]; rfl
  exact ⟨this, by unfold Utfall.avklart; rw [this]; split <;> rfl⟩

/-- S21 B: Det som vises som godtatt, er alltid det siste svaret fra byggherren. Et nytt svar må godtas på nytt. -/
theorem godtatt_er_siste_svar (h : List (Hendelse V)) (p : Post) (n : BrevNr) (k : Krav V) (sv : Svar V)
    (t : List (List Varsel)) (hst : ((kjoer fasit h).kjerne.post p).stilling = .godtatt n k sv t) :
    ((kjoer fasit h).kjerne.post p).sisteSvar = some (n, k, sv) := by
  let P (x : PostTilstand V) : Prop := ∀ n k sv t, x.stilling = .godtatt n k sv t → x.sisteSvar = some (n, k, sv)
  suffices P ((kjoer fasit h).kjerne.post p) from this n k sv t hst
  refine foldl_bevarer (f := steg fasit) (fun s : Sak V => P (s.kjerne.post p)) (by simp [P, tom, tomKjerne]) fun s e _ hs => ?_
  by_cases hst : s.stengt = none
  · rw [steg_aapen hst]
    cases e with
    | dokument d => exact hs
    | ordre a dager => exact hs
    | brev b =>
      refine foldl_bevarer P hs fun x u _ hx => ?_
      have trekk : ∀ n k sv t, x.stilling.trekk ≠ .godtatt n k sv t := by
        intro n k sv t; cases x.stilling <;> simp [Stilling.trekk]
      have henv : ∀ v g, P (svarPaaHenvisningen v g p x) := by
        intro v g; unfold svarPaaHenvisningen
        split
        · split
          · intro n k sv t h; simp at h
          · exact hx
        · exact hx
      cases u with
      | krever q k => simp only [siPost]; split <;> first | exact hx | (intro n k sv t h; simp at h)
      | trekker q => simp only [siPost]; split <;> first | exact hx | (intro n k sv t h; exact absurd h (trekk _ _ _ _))
      | trekkerPaaberopelsen => intro n k sv t h; exact absurd h (trekk _ _ _ _)
      | godtarTrekket d q => simp only [siPost]; split <;> first | exact hx | (intro n k sv t h; exact absurd h (trekk _ _ _ _))
      | godtar q t =>
        simp only [siPost]
        split
        · split
          · rename_i hsv; intro n' k' sv' t' h; simp only [Stilling.godtatt.injEq] at h
            obtain ⟨rfl, rfl, rfl, _⟩ := h; exact hsv
          · simpa [fasit] using hx
          · exact hx
        · exact hx
      | godtarRegistrert q d k t =>
        simp only [siPost]
        split
        · split
          · intro n' k' sv' t' h; simp only [Stilling.godtatt.injEq] at h
            obtain ⟨rfl, rfl, rfl, _⟩ := h; rfl
          · exact hx
        · exact hx
      | viserTil q vs =>
        simp only [siPost]
        split
        · split
          · simp only [fasit, if_true]; exact hx
          · simp only [fasit, if_true]; exact hx
          · exact hx
        · exact hx
      | svarer q paa sv =>
        have ny : ∀ n (k : Krav V), P (besvart n k sv) := by intro n k n' k' sv' t' h; simp [besvart] at h
        simp only [siPost]
        split
        · cases paa with
          | some d => simp only; split <;> first | exact ny _ _ | exact hx
          | none =>
            simp only [besvarDetSomStaar]
            split
            · exact hx
            · exact ny _ _
            · simp only [fasit, if_true]; exact ny _ _
            · rename_i h; simp only [fasit, if_true]; intro n' k' sv' t' h'; simp [h] at h'
        · exact hx
      | forSent v g => exact henv v g
      | iTide v g => exact henv v g
      | _ => exact hx
  · rw [steg_stengt hst]; exact hs

/-- Har byggherren verken sendt eller registrert noe, er ingenting i sammenfall, uansett hva totalentreprenøren sender. -/
theorem uten_byggherren [DecidableEq V] (h : List (Hendelse V))
    (hb : ∀ b, (b ∈ (kjoer fasit h).brevene ∨ b ∈ (kjoer fasit h).dok) → b.avsender = .te) (p : Post) :
    (utfall fasit (kjoer fasit h).kjerne p).sammenfall = none := by
  have h0 : ∀ u, ¬sagtAvBh (kjoer fasit h) u := by
    rintro u ⟨b, hm, ha, _⟩; rw [hb b hm] at ha; simp at ha
  cases hs : (utfall fasit (kjoer fasit h).kjerne p).sammenfall with
  | none => rfl
  | some r =>
    cases r with
    | tapt => obtain ⟨_, _, _, _, _, h1, _⟩ := E5_tapt h p hs; exact absurd h1 (h0 _)
    | gir o =>
      obtain ⟨_, _, _, _, _, ⟨_, _, b, hm, ha, _⟩ | ⟨⟨_, h1⟩, _⟩⟩ := E5 h p o hs
      · rw [hb b (.inl hm)] at ha; simp at ha
      · exact absurd h1 (h0 _)

/-! ## E7: Summen har bare sammenfall uten forutsetninger -/

theorem E7 (u : Utfall V) (x : V) (h : u.avklart fasit = some x) :
    u.forhold = .godkjent ∧ u.aapne = [] ∧ u.uavklarte = [] ∧ u.sammenfall = some (.gir (.sum x)) := by
  unfold Utfall.avklart at h
  split at h
  · rename_i hu
    simp only [fasit, Utfall.utenForutsetninger, Bool.not_true, Bool.or_false, Bool.and_eq_true, decide_eq_true_eq,
      List.isEmpty_iff] at hu
    refine ⟨hu.1.1, hu.1.2, hu.2, ?_⟩
    split at h
    · rename_i hs; simp only [Option.some.injEq] at h; rw [hs, h]
    · simp at h
  · simp at h

end Streng
