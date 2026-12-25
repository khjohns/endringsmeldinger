import Modell

/-! Hjelpesetninger. Ingen av dem er en egenskap for seg. -/

namespace Hovedlinjen
variable {V : Type}

@[simp] theorem fasit_eldreVedSidenAv : fasit.eldreVedSidenAv = true := rfl
@[simp] theorem fasit_merket : fasit.merket = true := rfl
@[simp] theorem fasit_innsigelseAlltidMerket : fasit.innsigelseAlltidMerket = true := rfl
@[simp] theorem fasit_varseletPerPost : fasit.varseletPerPost = true := rfl
@[simp] theorem fasit_bareDetSomBygger : fasit.bareDetSomBygger = true := rfl
@[simp] theorem fasit_ukjentVedSidenAv : fasit.ukjentVedSidenAv = true := rfl
@[simp] theorem fasit_summenUtenForutsetninger : fasit.summenUtenForutsetninger = true := rfl
@[simp] theorem fasit_godtaKreverSvar : fasit.godtaKreverSvar = true := rfl
@[simp] theorem fasit_svaretGjelderVersjonen : fasit.svaretGjelderVersjonen = true := rfl
@[simp] theorem fasit_bareEgneUtsagn : fasit.bareEgneUtsagn = true := rfl
@[simp] theorem fasit_bareEgneMerker : fasit.bareEgneMerker = true := rfl
@[simp] theorem fasit_endringsordrenStenger : fasit.endringsordrenStenger = true := rfl
@[simp] theorem fasit_sorteresFoerStart : fasit.sorteresFoerStart = true := rfl
@[simp] theorem fasit_visesMedDatoen : fasit.visesMedDatoen = true := rfl
@[simp] theorem fasit_henvisningenVenter : fasit.henvisningenVenter = true := rfl
@[simp] theorem fasit_avklaringVirker : fasit.avklaringVirker = true := rfl

theorem eldre_iff (a b : Tid) : a.eldre b = true ↔
    a.dag < b.dag ∨ (a.dag = b.dag ∧ ∃ x y, a.klokke = some x ∧ b.klokke = some y ∧ x < y) := by
  simp only [Tid.eldre, Bool.or_eq_true, Bool.and_eq_true, decide_eq_true_eq]
  cases ha : a.klokke <;> cases hb : b.klokke <;> simp

theorem tid_ikke_eldre_enn_seg (a : Tid) : a.eldre a = false := by
  cases h : a.eldre a with
  | false => rfl
  | true =>
    rcases (eldre_iff ..).1 h with h | ⟨_, x, y, h1, h2, h3⟩
    · omega
    · rw [h1] at h2; cases h2; omega

/-- Er tidspunktene ulike, betyr rangen ingenting. -/
theorem eldre_av_tid {a b : Tidspunkt} (h : a.tid.eldre b.tid = true) : a.eldre b = true := by
  simp [Tidspunkt.eldre, h]

/-- Det som ikke er eldre enn noe med høy rang, er ikke eldre enn noe med lavere rang fra samme tid. -/
theorem ikke_eldre_lavere {a : Tidspunkt} {t : Tid} {r r' : Nat} (hr : r ≤ r')
    (h : a.eldre ⟨t, r'⟩ = false) : a.eldre ⟨t, r⟩ = false := by
  simp only [Tidspunkt.eldre, Bool.or_eq_false_iff, Bool.and_eq_false_iff, decide_eq_false_iff_not] at h ⊢
  refine ⟨h.1, h.2.imp id fun h => ?_⟩
  omega

theorem rang_le (u : Utsagn V) : u.rang ≤ 2 := by cases u <;> simp [Utsagn.rang]

theorem mem_av_siste {l : List (Innslag V)} {x : Innslag V} (h : l.getLast? = some x) : x ∈ l := by
  obtain ⟨ys, rfl⟩ := List.getLast?_eq_some_iff.1 h
  simp

theorem siste_mem {f : Innslag V → Bool} {l : List (Innslag V)} {x : Innslag V}
    (h : siste f l = some x) : x ∈ l ∧ f x = true :=
  List.mem_filter.1 (mem_av_siste h)

/-- Et brev som ikke stenger, og en sak som ikke er stengt -/
theorem steg_aapen (R : Regler) (s : Sak V) (b : Brev V) (h : s.stengt = none) :
    steg R s b =
    { linje := nyLinje R s b
      krav := fun nr p => if nr = b.nr then (kravI R b p).orElse (fun _ => s.krav nr p) else s.krav nr p
      startet := s.startet || b.sendt
      stengt := (ordreI b).orElse (fun _ => s.stengt)
      merker := nyeMerker R s b
      medDatoen := nyeMedDatoen R s b
      varsler := s.varsler ++ varslene b
      poster := leggTil s.poster (postene b)
      etterEndringsordren := s.etterEndringsordren } := by
  simp [steg, h]

theorem foldl_append (l m : List (Innslag V)) :
    m.foldl (settInn fasit false) l = l ++ m := by
  induction m generalizing l with
  | nil => simp
  | cons x m ih => simp only [List.foldl_cons, settInn, Bool.false_and]; simp [ih]

/-- Etter det første brevet fra løsningen, og for et brev fra løsningen, legges alt til sist -/
theorem nyLinje_sist (s : Sak V) (b : Brev V) (e : Emne) (h : s.startet = true ∨ b.sendt = true) :
    nyLinje fasit s b e = s.linje e ++ b.deler.filterMap (innslagFor fasit s b e) := by
  have : (!s.startet && !b.sendt) = false := by cases h <;> simp [*]
  simp [nyLinje, this, foldl_append]

theorem mem_settInnSortert (x y : Innslag V) (l : List (Innslag V)) :
    y ∈ settInnSortert x l ↔ y = x ∨ y ∈ l := by
  induction l with
  | nil => simp [settInnSortert]
  | cons z l ih =>
    simp only [settInnSortert]
    split
    · simp
    · simp only [List.mem_cons, ih]
      constructor
      · rintro (h | h | h) <;> simp [h]
      · rintro (h | h | h) <;> simp [h]

theorem mem_settInn (R : Regler) (b : Bool) (x y : Innslag V) (l : List (Innslag V)) :
    y ∈ settInn R b l x ↔ y = x ∨ y ∈ l := by
  unfold settInn
  split
  · exact mem_settInnSortert ..
  · simp [or_comm]

theorem mem_foldl_settInn (R : Regler) (b : Bool) (y : Innslag V) (m l : List (Innslag V)) :
    y ∈ m.foldl (settInn R b) l ↔ y ∈ m ∨ y ∈ l := by
  induction m generalizing l with
  | nil => simp
  | cons x m ih =>
    simp only [List.foldl_cons, ih, mem_settInn, List.mem_cons]
    constructor
    · rintro (h | h | h) <;> simp [h]
    · rintro ((h | h) | h) <;> simp [h]

/-- Rekken har det den hadde, og utsagnene i brevet som går inn -/
theorem mem_nyLinje (R : Regler) (s : Sak V) (b : Brev V) (e : Emne) (y : Innslag V) :
    y ∈ nyLinje R s b e ↔ (∃ d ∈ b.deler, innslagFor R s b e d = some y) ∨ y ∈ s.linje e := by
  simp [nyLinje, mem_foldl_settInn, List.mem_filterMap]

theorem innslagFor_some {R : Regler} {s : Sak V} {b : Brev V} {e : Emne} {d : Del V} {y : Innslag V}
    (h : innslagFor R s b e d = some y) :
    ∃ u, d = .sier u ∧ u.emne = e ∧ egetUtsagn R b u = true ∧ gaarInn R s b u = true ∧
      y = ⟨b.nr, b.paa u, u, unntattFor R s b u⟩ := by
  unfold innslagFor at h
  split at h
  · rename_i u
    split at h
    · rename_i hc
      simp only [Bool.and_eq_true, decide_eq_true_eq] at hc
      exact ⟨u, rfl, hc.1.1, hc.1.2, hc.2, (Option.some.inj h).symm⟩
    · simp at h
  · simp at h

theorem nyLinje_uroert (R : Regler) (s : Sak V) (b : Brev V) (e : Emne)
    (h : ∀ u, Del.sier u ∈ b.deler → u.emne = e → egetUtsagn R b u = true → gaarInn R s b u = false) :
    nyLinje R s b e = s.linje e := by
  have : b.deler.filterMap (innslagFor R s b e) = [] := by
    rw [List.filterMap_eq_nil_iff]
    intro d hd
    cases hx : innslagFor R s b e d with
    | none => rfl
    | some y =>
      obtain ⟨u, rfl, he, hu, hg, _⟩ := innslagFor_some hx
      simp [h u hd he hu] at hg
  simp [nyLinje, this]

/-! ## Når to saker viser det samme om en post -/

theorem stillingEtterSvar_kongr (R : Regler) (s s' : Sak V) (p : Post) (sv : Svar V)
    (hl : s'.linje (.post p) = s.linje (.post p)) (hk : s'.krav sv.paa p = s.krav sv.paa p) :
    stillingEtterSvar R s' p sv = stillingEtterSvar R s p sv := by
  simp only [stillingEtterSvar, hl, hk]

theorem stilling_kongr (R : Regler) (s s' : Sak V) (p : Post)
    (hl : s'.linje (.post p) = s.linje (.post p))
    (hk : ∀ x ∈ s.linje (.post p), ∀ q sv, x.utsagn = .svarer q sv → s'.krav sv.paa p = s.krav sv.paa p) :
    stilling R s' p = stilling R s p := by
  simp only [stilling, hl]
  split
  · rfl
  · rename_i x hx
    have hxm := mem_av_siste hx
    split
    · rfl
    · split
      · rename_i a b c q sv d hs
        have := hk _ (siste_mem hs).1 q sv rfl
        simp only [this]
      · rfl
    · rename_i q sv hu
      split
      · rfl
      · exact stillingEtterSvar_kongr R s s' p sv hl (hk x hxm q sv hu)
    · rfl

theorem varselstilling_kongr (l l' : List (Innslag V)) (v : Varsel) (p : Post)
    (h : l'.filter (fun x => !x.unntatt p) = l.filter (fun x => !x.unntatt p)) :
    varselstilling l' v p = varselstilling l v p := by
  simp only [varselstilling, h]

theorem bygger_kongr (s s' : Sak V) (p : Post) (hs : stilling fasit s' p = stilling fasit s p)
    (hf : s'.linje .forholdet = s.linje .forholdet)
    (hg : s'.linje (.grunnlag p) = s.linje (.grunnlag p)) : bygger fasit s' p = bygger fasit s p := by
  simp only [bygger, kravetsVarsler, hs, hf, hg, fasit_bareDetSomBygger, if_true]

theorem medStilling_kongr (R : Regler) (s s' : Sak V) (p : Post) (st : Varselstilling)
    (hb : bygger R s' p = bygger R s p)
    (hv : ∀ v ∈ bygger R s p, varselstilling (s'.linje (.varsel v)) v p =
      varselstilling (s.linje (.varsel v)) v p) :
    medStilling R s' p st = medStilling R s p st := by
  simp only [medStilling, hb]
  apply List.filter_congr
  intro v hv'
  rw [hv v hv']

theorem utfall_kongr [DecidableEq V] (s s' : Sak V) (p : Post)
    (hs : stilling fasit s' p = stilling fasit s p) (hf : s'.linje .forholdet = s.linje .forholdet)
    (hg : s'.linje (.grunnlag p) = s.linje (.grunnlag p))
    (hv : ∀ v ∈ bygger fasit s p, varselstilling (s'.linje (.varsel v)) v p =
      varselstilling (s.linje (.varsel v)) v p) :
    utfall fasit s' p = utfall fasit s p := by
  have hb := bygger_kongr s s' p hs hf hg
  simp only [utfall, hs, hf, hb, medStilling_kongr fasit s s' p _ hb hv]

/-! ## Kravene i saken -/

theorem kravI_some {R : Regler} {b : Brev V} {p : Post} {k : Krav V} {t : Tid}
    (h : kravI R b p = some (k, t)) :
    Del.sier (.krever p k) ∈ b.deler ∧ egetUtsagn R b (.krever p k) = true ∧ t = b.tid := by
  unfold kravI at h
  obtain ⟨d, hd, hx⟩ := List.exists_of_findSome?_eq_some h
  split at hx
  · rename_i q k'
    split at hx
    · rename_i hc
      obtain ⟨rfl, hu⟩ := hc
      simp only [Option.some.injEq, Prod.mk.injEq] at hx
      obtain ⟨rfl, rfl⟩ := hx
      exact ⟨hd, hu, rfl⟩
    · simp at hx
  · simp at hx

/-- Nummeret på et nytt brev er ikke brukt: ingen svar på posten viser til det. -/
def NyttNummer (s : Sak V) (b : Brev V) (p : Post) : Prop :=
  ∀ x ∈ s.linje (.post p), ∀ q sv, x.utsagn = .svarer q sv → sv.paa ≠ b.nr

theorem krav_steg (R : Regler) (s : Sak V) (b : Brev V) (nr : BrevNr) (p : Post) (h : s.stengt = none)
    (hn : nr ≠ b.nr) : (steg R s b).krav nr p = s.krav nr p := by
  simp [steg_aapen R s b h, hn]

end Hovedlinjen
