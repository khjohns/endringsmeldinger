import E3
import E9

/-! # E12: Når rekkefølgen dokumentene registreres i, betyr noe -/

namespace Hovedlinjen
variable {V : Type}

/-! ## Før det første brevet fra løsningen -/

/-- To brev som sier noe om det samme, har en sikker rekkefølge, og hvert brev har sitt nummer. -/
def SikkerRekkefoelge (a b : Brev V) : Prop :=
  a.nr ≠ b.nr ∧ ∀ u u', Del.sier u ∈ a.deler → Del.sier u' ∈ b.deler → u.emne = u'.emne →
    sammenlignbar (a.paa u) (b.paa u') = true

theorem SikkerRekkefoelge.motsatt {a b : Brev V} (h : SikkerRekkefoelge a b) : SikkerRekkefoelge b a :=
  ⟨h.1.symm, fun u u' hu hu' he => by
    have := h.2 u' u hu' hu he.symm
    simp only [sammenlignbar, Bool.or_eq_true] at this ⊢
    exact this.symm⟩

/-- Det som er i saken når alt er registrert og ingenting er sendt fra løsningen. -/
theorem bare_registrert (D : List (Brev V)) (h1 : ∀ b ∈ D, b.kanal = .registrert)
    (h2 : ∀ b ∈ D, EttOmHvert b) (h3 : D.Pairwise SikkerRekkefoelge) :
    (kjoer fasit D).startet = false ∧ (kjoer fasit D).stengt = none ∧ (kjoer fasit D).merker = [] ∧
    (∀ e, Sortert ((kjoer fasit D).linje e)) ∧
    (∀ e x, x ∈ (kjoer fasit D).linje e ↔ ∃ b ∈ D, ∃ u, Del.sier u ∈ b.deler ∧ u.emne = e ∧
      u.part = b.avsender ∧ x = ⟨b.nr, b.paa u, u, fun _ => false⟩) ∧
    (∀ nr p kt, (kjoer fasit D).krav nr p = some kt ↔ ∃ b ∈ D, b.nr = nr ∧ kravI fasit b p = some kt) := by
  induction D using fra_slutten with
  | tom => simp [kjoer, kjoerFra, tom, Sortert]
  | steg D c ih =>
    obtain ⟨h3', _, h3c⟩ := List.pairwise_append.1 h3
    have hc : ∀ a ∈ D, SikkerRekkefoelge a c := fun a ha => h3c a ha c (by simp)
    obtain ⟨hst, hs, hme, hso, hli, hkr⟩ :=
      ih (fun b hb => h1 b (by simp [hb])) (fun b hb => h2 b (by simp [hb])) h3'
    have hcr := h1 c (by simp)
    have hsn : c.sendt = false := by simp [Brev.sendt, hcr]
    have hgy : ∀ b ∈ D ++ [c], b.sendt = false := fun b hb => by simp [Brev.sendt, h1 b hb]
    -- alt går inn
    have hinn : ∀ u, Del.sier u ∈ c.deler → gaarInn fasit (kjoer fasit D) c u = true := by
      intro u hu
      simp only [gaarInn, hsn, hst, fasit_eldreVedSidenAv, Bool.not_true, Bool.or_false, Bool.false_or,
        Bool.false_eq_true, if_false, List.all_eq_true]
      intro x hx
      obtain ⟨a, ha, u', hu', he, _, rfl⟩ := (hli _ x).1 hx
      exact (hc a ha).2 u' u hu' hu he
    have hun : ∀ u, unntattFor fasit (kjoer fasit D) c u = fun _ => false := by
      intro u; funext p; unfold unntattFor; split <;> simp [hst]
    have hsort := E9_rekken (D ++ [c]) h2 (by
      intro a b d hd hb
      have : b ∈ D ++ [c] := by rw [hd]; simp
      rw [hgy b this] at hb; simp at hb)
    rw [kjoer_sist] at hsort ⊢
    refine ⟨by simp [steg_aapen _ _ _ hs, hst, hsn], ?_, ?_, hsort, ?_, ?_⟩
    · simp only [steg_aapen _ _ _ hs, ordreI, hsn, hs]; simp; rfl
    · simp only [steg_aapen _ _ _ hs, nyeMerker, hme, List.filter_nil, List.nil_append]
      rw [List.filterMap_eq_nil_iff]
      intro d hd
      unfold merkeFor
      split
      · rename_i u
        simp only [hinn u hd, hun u, if_true]
        have : (kjoer fasit D).poster.filter (fun _ => false) = [] := by simp
        rw [this]
        split <;> rfl
      · rfl
    · intro e x
      rw [steg_aapen _ _ _ hs]
      rw [mem_nyLinje, hli]
      constructor
      · rintro (⟨d, hd, hx⟩ | ⟨b, hb, r⟩)
        · obtain ⟨u, rfl, he, hu, _, rfl⟩ := innslagFor_some hx
          exact ⟨c, by simp, u, hd, he, eget hu, by rw [hun]⟩
        · exact ⟨b, by simp [hb], r⟩
      · rintro ⟨b, hb, u, hu, he, hp, rfl⟩
        rcases List.mem_append.1 hb with hb | hb
        · exact .inr ⟨b, hb, u, hu, he, hp, rfl⟩
        · obtain rfl : b = c := by simpa using hb
          refine .inl ⟨_, hu, ?_⟩
          simp [innslagFor, he, egetUtsagn, hp, hinn u hu, hun]
    · intro nr p kt
      rw [steg_aapen _ _ _ hs]
      dsimp only
      constructor
      · intro h
        split at h
        · rename_i hn
          cases hk : kravI fasit c p with
          | none =>
            rw [hk] at h
            obtain ⟨b, hb, r⟩ := (hkr nr p kt).1 h
            exact ⟨b, by simp [hb], r⟩
          | some kt' =>
            rw [hk] at h
            have h : some kt' = some kt := h
            exact ⟨c, by simp, hn.symm, by rw [hk, h]⟩
        · obtain ⟨b, hb, r⟩ := (hkr nr p kt).1 h
          exact ⟨b, by simp [hb], r⟩
      · rintro ⟨b, hb, rfl, hk⟩
        rcases List.mem_append.1 hb with hb | hb
        · rw [if_neg (hc b hb).1]
          exact (hkr _ _ _).2 ⟨b, hb, rfl, hk⟩
        · obtain rfl : b = c := by simpa using hb
          rw [if_pos rfl, hk]; rfl

theorem samme_utfall [DecidableEq V] {s s' : Sak V} (hl : ∀ e, s'.linje e = s.linje e)
    (hk : ∀ nr p, s'.krav nr p = s.krav nr p) (p : Post) : utfall fasit s' p = utfall fasit s p :=
  utfall_kongr _ _ _ (stilling_kongr _ _ _ _ (hl _) fun _ _ _ _ _ => hk _ _) (hl _) (hl _)
    fun v _ => by rw [hl]

/-- **E12, før det første brevet fra løsningen.** Er alt registrert, og er rekkefølgen sikker for brev om
det samme, betyr rekkefølgen de registreres i, ingenting for noen post. Ingenting får heller merket. -/
theorem E12_foer [DecidableEq V] (D D' : List (Brev V)) (hp : D.Perm D')
    (h1 : ∀ b ∈ D, b.kanal = .registrert) (h2 : ∀ b ∈ D, EttOmHvert b)
    (h3 : D.Pairwise SikkerRekkefoelge) (p : Post) :
    utfall fasit (kjoer fasit D') p = utfall fasit (kjoer fasit D) p ∧
      (kjoer fasit D).merker = [] ∧ (kjoer fasit D').merker = [] := by
  obtain ⟨_, _, m, so, li, kr⟩ := bare_registrert D h1 h2 h3
  obtain ⟨_, _, m', so', li', kr'⟩ := bare_registrert D' (fun b hb => h1 b (hp.mem_iff.2 hb))
    (fun b hb => h2 b (hp.mem_iff.2 hb)) (hp.pairwise h3 SikkerRekkefoelge.motsatt)
  refine ⟨samme_utfall (fun e => ?_) (fun nr q => ?_) p, m, m'⟩
  · apply E9_entydig _ _ (so' e) (so e)
    intro x
    rw [li, li']
    simp only [hp.mem_iff]
  · apply Option.ext
    intro kt
    have a := kr' nr q kt
    have b := kr nr q kt
    simp only [Option.mem_def]
    rw [a, b]
    simp only [hp.mem_iff]

/-! ## Etterpå: to dokumenter om den samme posten -/

/-- Rekken når et dokument med ett utsagn registreres etter det første brevet fra løsningen. -/
def etter (l : List (Innslag V)) (x : Innslag V) : List (Innslag V) :=
  if nyereEnnSiste fasit l x.tid then l ++ [x] else l

/-- Et dokument med bare ett utsagn, som ikke er et krav fra før en avslutning, virker slik på rekken. -/
theorem linje_etter (s : Sak V) (b : Brev V) (u : Utsagn V) (p : Post) (hs : s.stengt = none)
    (hst : s.startet = true) (hr : b.kanal = .registrert) (hd : b.deler = [.sier u])
    (he : u.emne = .post p) (hu : u.part = b.avsender) (ha : foerAvslutningen s (b.paa u) u = false) :
    (steg fasit s b).linje (.post p) = etter (s.linje (.post p)) ⟨b.nr, b.paa u, u, fun _ => false⟩ := by
  have hun : unntattFor fasit s b u = fun _ => false := by funext q; simp [unntattFor, he]
  rw [steg_aapen _ _ _ hs]
  dsimp only
  rw [nyLinje_sist _ _ _ (.inl hst), hd]
  simp only [etter, List.filterMap_cons, List.filterMap_nil, innslagFor, he, decide_true, egetUtsagn, hu,
    Bool.true_or, Bool.true_and, gaarInn, nyereOmPosten, Brev.sendt, hr, hst, if_true, ha, Bool.not_false, Bool.and_true,
    fasit_eldreVedSidenAv, Bool.not_true, Bool.or_false, hun, reduceCtorEq, decide_false, Bool.false_or]
  cases nyereEnnSiste fasit (s.linje (.post p)) (b.paa u) <;> simp

theorem nyere_enn_ny (l : List (Innslag V)) (x : Innslag V) (t : Tidspunkt) :
    nyereEnnSiste fasit (l ++ [x]) t = x.tid.eldre t := by simp [nyereEnnSiste]

/-- **E12, etterpå, for rekken.** To dokumenter om den samme posten gir den samme rekken i begge
rekkefølger, nøyaktig når ikke begge er sikkert nyere enn det siste. -/
theorem E12_rekken (l : List (Innslag V)) (a b : Innslag V) (hn : a.brev ≠ b.brev) :
    etter (etter l a) b = etter (etter l b) a ↔
      ¬ (nyereEnnSiste fasit l a.tid = true ∧ nyereEnnSiste fasit l b.tid = true) := by
  have ny := nyere_enn_ny l
  -- er x nyere enn det siste, men ikke y, er y heller ikke nyere enn x
  have trans : ∀ x y : Innslag V, nyereEnnSiste fasit l x.tid = true →
      nyereEnnSiste fasit l y.tid = false → x.tid.eldre y.tid = false := by
    intro x y hx hy
    cases h : x.tid.eldre y.tid with
    | false => rfl
    | true =>
      unfold nyereEnnSiste at hx hy
      split at hy
      · simp at hy
      · rename_i z hz
        rw [hz] at hx
        simp only [fasit_ukjentVedSidenAv, Bool.not_true, Bool.false_and, Bool.or_false] at hx hy
        rw [eldre_trans hx h] at hy
        exact hy
  cases ha : nyereEnnSiste fasit l a.tid <;> cases hb : nyereEnnSiste fasit l b.tid
  · simp [etter, ha, hb]
  · simp [etter, ha, hb, ny, trans b a hb ha]
  · simp [etter, ha, hb, ny, trans a b ha hb]
  · simp only [and_self, not_true_eq_false, iff_false]
    intro h
    have h1 : ∀ x y : Innslag V, nyereEnnSiste fasit l x.tid = true →
        ∃ r, etter (etter l x) y = l ++ x :: r := by
      intro x y hx
      simp only [etter, hx, if_true, ny]
      split
      · exact ⟨[y], by simp⟩
      · exact ⟨[], rfl⟩
    obtain ⟨r, hr⟩ := h1 a b ha
    obtain ⟨r', hr'⟩ := h1 b a hb
    rw [hr, hr'] at h
    have := List.append_cancel_left h
    simp only [List.cons.injEq] at this
    exact hn (by rw [this.1])

/-- **E12, etterpå, for det saken viser.** Er begge nyere enn det siste, og `a` sikkert eldre enn `b`,
viser saken det samme i begge rekkefølger nøyaktig når `b` er av samme art som `a`, altså når den samme
parten har erstattet det. Ellers mangler `a` i utfallet når `b` registreres først, og får merket. -/
theorem E12_vises (l : List (Innslag V)) (a b : Innslag V) (hab : a.tid.eldre b.tid = true)
    (ha : nyereEnnSiste fasit l a.tid = true) (hb : nyereEnnSiste fasit l b.tid = true)
    (hny : ∀ x ∈ l, x.brev ≠ a.brev) :
    (∀ art, vises (etter (etter l a) b) art = vises (etter (etter l b) a) art) ↔
      a.utsagn.art = b.utsagn.art := by
  have e1 : etter (etter l a) b = l ++ [a, b] := by
    simp [etter, ha, nyere_enn_ny, hab]
  have e2 : etter (etter l b) a = l ++ [b] := by
    simp [etter, hb, nyere_enn_ny, ikke_begge hab]
  rw [e1, e2]
  constructor
  · intro h
    by_cases hc : a.utsagn.art = b.utsagn.art
    · exact hc
    · have := h a.utsagn.art
      simp only [vises, siste, List.filter_append, List.filter_cons, List.filter_nil, decide_true,
        if_true, Ne.symm hc, decide_false, Bool.false_eq_true, if_false, List.append_nil] at this
      rw [List.getLast?_append] at this
      simp only [List.getLast?_singleton, Option.some_or] at this
      exact absurd rfl (hny a (List.mem_filter.1 (mem_av_siste this.symm)).1)
  · intro hc art
    simp only [vises, siste, List.filter_append, List.filter_cons, List.filter_nil, hc]
    by_cases h : b.utsagn.art = art <;> simp [h]

/-! ## Dokumenter om noe annet -/

/-- Innslaget slik det ser ut for én post. -/
def forPosten (p : Post) (x : Innslag V) : Innslag V := { x with unntatt := fun _ => x.unntatt p }

/-- To saker som er like sett fra én post. -/
structure Like (p : Post) (s s' : Sak V) : Prop where
  post : s'.linje (.post p) = s.linje (.post p)
  forhold : s'.linje .forholdet = s.linje .forholdet
  grunnlag : s'.linje (.grunnlag p) = s.linje (.grunnlag p)
  varsel : ∀ v, (s'.linje (.varsel v)).map (forPosten p) = (s.linje (.varsel v)).map (forPosten p)
  krav : ∀ nr, s'.krav nr p = s.krav nr p
  startet : s'.startet = s.startet
  stengt : s'.stengt = s.stengt

theorem varselstilling_forPosten (l : List (Innslag V)) (v : Varsel) (p : Post) :
    varselstilling (l.map (forPosten p)) v p = varselstilling l v p := by
  have hf : (l.map (forPosten p)).filter (fun x => !x.unntatt p) =
      (l.filter (fun x => !x.unntatt p)).map (forPosten p) := by
    rw [List.filter_map]; rfl
  have hb : ∀ m : List (Innslag V), siste (fra .bh) (m.map (forPosten p)) =
      (siste (fra .bh) m).map (forPosten p) := by
    intro m; simp only [siste, List.filter_map, List.getLast?_map]; rfl
  simp only [varselstilling, hf, hb, List.getLast?_map]
  split
  · rfl
  · cases siste (fra .bh) (l.filter (fun x => !x.unntatt p)) with
    | none => rfl
    | some x =>
      obtain ⟨nr, t, u, f⟩ := x
      cases u <;> try rfl
      rename_i g
      simp only [Option.map_some', forPosten]
      cases g.rammer p with
      | none => rfl
      | some r =>
        cases r
        · rfl
        · cases (l.filter (fun x => !x.unntatt p)).getLast? with
          | none => rfl
          | some y => obtain ⟨nr, t, u, f⟩ := y; cases u <;> rfl

theorem Like.stilling {p : Post} {s s' : Sak V} (h : Like p s s') :
    stilling fasit s' p = stilling fasit s p :=
  stilling_kongr _ _ _ _ h.post fun _ _ _ _ _ => h.krav _

theorem Like.bygger {p : Post} {s s' : Sak V} (h : Like p s s') :
    bygger fasit s' p = bygger fasit s p := bygger_kongr _ _ _ h.stilling h.forhold h.grunnlag

theorem Like.utfall [DecidableEq V] {p : Post} {s s' : Sak V} (h : Like p s s') :
    utfall fasit s' p = utfall fasit s p :=
  utfall_kongr _ _ _ h.stilling h.forhold h.grunnlag fun v _ => by
    rw [← varselstilling_forPosten (s'.linje _), h.varsel v, varselstilling_forPosten]

theorem nyere_forPosten (l : List (Innslag V)) (p : Post) (t : Tidspunkt) :
    nyereEnnSiste fasit (l.map (forPosten p)) t = nyereEnnSiste fasit l t := by
  simp only [nyereEnnSiste, List.getLast?_map]
  cases l.getLast? <;> rfl

theorem all_forPosten (l : List (Innslag V)) (p : Post) (t : Tidspunkt) :
    (l.map (forPosten p)).all (fun x => sammenlignbar x.tid t) = l.all (fun x => sammenlignbar x.tid t) := by
  rw [List.all_map]; rfl

theorem settInn_forPosten (p : Post) (b : Bool) (x : Innslag V) (l : List (Innslag V)) :
    (settInn fasit b l x).map (forPosten p) = settInn fasit b (l.map (forPosten p)) (forPosten p x) := by
  unfold settInn
  split
  · induction l with
    | nil => rfl
    | cons y l ih =>
      simp only [settInnSortert, List.map_cons]
      have : (forPosten p x).tid.eldre (forPosten p y).tid = x.tid.eldre y.tid := rfl
      rw [this]
      split
      · rfl
      · simp only [List.map_cons, ih]
  · simp

theorem foldl_forPosten (p : Post) (b : Bool) (m l : List (Innslag V)) :
    (m.foldl (settInn fasit b) l).map (forPosten p) =
      (m.map (forPosten p)).foldl (settInn fasit b) (l.map (forPosten p)) := by
  induction m generalizing l with
  | nil => rfl
  | cons x m ih => simp only [List.foldl_cons, List.map_cons, ih, settInn_forPosten]

/-- Like saker går like inn, for emnene posten avhenger av. -/
theorem Like.gaarInn {p : Post} {s s' : Sak V} (h : Like p s s') (b : Brev V) (u : Utsagn V)
    (he : u.emne = .post p ∨ u.emne = .forholdet ∨ (∃ v, u.emne = .varsel v) ∨ u.emne = .grunnlag p) :
    gaarInn fasit s' b u = gaarInn fasit s b u := by
  have hn : nyereEnnSiste fasit (s'.linje u.emne) (b.paa u) =
      nyereEnnSiste fasit (s.linje u.emne) (b.paa u) := by
    rcases he with he | he | ⟨v, he⟩ | he
    · rw [he, h.post]
    · rw [he, h.forhold]
    · rw [he, ← nyere_forPosten _ p, h.varsel v, nyere_forPosten]
    · rw [he, h.grunnlag]
  have ha : (s'.linje u.emne).all (fun x => sammenlignbar x.tid (b.paa u)) =
      (s.linje u.emne).all (fun x => sammenlignbar x.tid (b.paa u)) := by
    rcases he with he | he | ⟨v, he⟩ | he
    · rw [he, h.post]
    · rw [he, h.forhold]
    · rw [he, ← all_forPosten _ p, h.varsel v, all_forPosten]
    · rw [he, h.grunnlag]
  have hf : foerAvslutningen s' (b.paa u) u = foerAvslutningen s (b.paa u) u := by
    simp only [foerAvslutningen, h.forhold]
  have hp : nyereOmPosten fasit s' b u = nyereOmPosten fasit s b u := by
    rcases he with he | he | ⟨v, he⟩ | he <;> simp only [nyereOmPosten, he, h.post]
  simp only [Hovedlinjen.gaarInn, h.startet, hn, ha, hf, hp]

theorem Like.unntatt {p : Post} {s s' : Sak V} (h : Like p s s') (b : Brev V) (u : Utsagn V) :
    unntattFor fasit s' b u p = unntattFor fasit s b u p := by
  simp only [unntattFor, h.startet, h.bygger, h.post]

theorem Like.nyLinje {p : Post} {s s' : Sak V} (h : Like p s s') (b : Brev V) (e : Emne)
    (he : e = .post p ∨ e = .forholdet ∨ (∃ v, e = .varsel v) ∨ e = .grunnlag p)
    (hl : (s'.linje e).map (forPosten p) = (s.linje e).map (forPosten p)) :
    (nyLinje fasit s' b e).map (forPosten p) = (nyLinje fasit s b e).map (forPosten p) := by
  have : (b.deler.filterMap (innslagFor fasit s' b e)).map (forPosten p) =
      (b.deler.filterMap (innslagFor fasit s b e)).map (forPosten p) := by
    rw [List.map_filterMap, List.map_filterMap]
    congr 1
    funext d
    unfold innslagFor
    split
    · rename_i u
      by_cases hu : u.emne = e
      · rw [h.gaarInn b u (by rw [hu]; exact he)]
        split
        · simp only [Option.map_some', forPosten, h.unntatt b u]
        · rfl
      · simp [hu]
    · rfl
  simp only [Hovedlinjen.nyLinje, foldl_forPosten, this, hl, h.startet]

theorem uten_unntak {s : Sak V} {b : Brev V} {e : Emne} (he : ∀ v, e ≠ .varsel v)
    (hl : ∀ x ∈ s.linje e, x.unntatt = fun _ => false) : ∀ x ∈ nyLinje fasit s b e,
    x.unntatt = fun _ => false := by
  intro x hx
  rcases (mem_nyLinje ..).1 hx with ⟨d, _, hd⟩ | hx
  · obtain ⟨u, _, hu, _, _, rfl⟩ := innslagFor_some hd
    funext q
    simp only [unntattFor]
    split
    · rename_i v hv; exact absurd (hu ▸ hv) (he v)
    · rfl
  · exact hl x hx

/-- Bare utsagn om et varsel kan stå ved siden av for noen av postene. -/
theorem unntak_bare_varsel (h : List (Brev V)) (e : Emne) (he : ∀ v, e ≠ .varsel v) :
    ∀ x ∈ (kjoer fasit h).linje e, x.unntatt = fun _ => false := by
  induction h using fra_slutten with
  | tom => intro x hx; simp [kjoer, kjoerFra, tom] at hx
  | steg h c ih =>
    rw [kjoer_sist]
    cases hs : (kjoer fasit h).stengt with
    | some d => simpa [steg, hs] using ih
    | none => rw [steg_aapen _ _ _ hs]; exact uten_unntak he ih

theorem map_forPosten_lik {p : Post} {l l' : List (Innslag V)} (h : ∀ x ∈ l, x.unntatt = fun _ => false)
    (h' : ∀ x ∈ l', x.unntatt = fun _ => false) (hm : l'.map (forPosten p) = l.map (forPosten p)) :
    l' = l := by
  have : ∀ m : List (Innslag V), (∀ x ∈ m, x.unntatt = fun _ => false) → m.map (forPosten p) = m := by
    intro m hm
    conv => rhs; rw [← List.map_id m]
    apply List.map_congr_left
    intro x hx
    obtain ⟨nr, t, u, f⟩ := x
    have : f = fun _ => false := hm _ hx
    subst this; rfl
  rw [this _ h, this _ h'] at hm
  exact hm

/-- Dokumentet sier bare noe om andre poster enn `p`. -/
def BareAndrePoster (p : Post) (b : Brev V) : Prop :=
  b.kanal = .registrert ∧ ∀ u, Del.sier u ∈ b.deler → ∃ q, q ≠ p ∧ (u.emne = .post q ∨ u.emne = .grunnlag q)

/-- **E12, dokumenter om andre poster.** To forløp som er like når dokumentene som bare gjelder andre
poster er tatt ut, gir det samme utfallet for posten. Det betyr altså ingenting når slike dokumenter
registreres, om de registreres, eller i hvilken rekkefølge. -/
theorem E12_andre_poster [DecidableEq V] (p : Post) (angaar : Brev V → Bool)
    (ha : ∀ b, angaar b = false → BareAndrePoster p b) (h : List (Brev V)) :
    utfall fasit (kjoer fasit h) p = utfall fasit (kjoer fasit (h.filter angaar)) p := by
  suffices H : Like p (kjoer fasit (h.filter angaar)) (kjoer fasit h) from H.utfall
  induction h using fra_slutten with
  | tom => exact ⟨rfl, rfl, rfl, fun _ => rfl, fun _ => rfl, rfl, rfl⟩
  | steg h c ih =>
    rw [List.filter_append, kjoer_sist]
    cases hc : angaar c with
    | false =>
      -- dokumentet rører ikke noe posten avhenger av
      obtain ⟨hr, hu⟩ := ha c hc
      simp only [List.filter_cons, hc, Bool.false_eq_true, if_false, List.filter_nil, List.append_nil]
      cases hs : (kjoer fasit h).stengt with
      | some d =>
        have : steg fasit (kjoer fasit h) c = { kjoer fasit h with
            etterEndringsordren := (kjoer fasit h).etterEndringsordren ++ [c] } := by simp [steg, hs]
        rw [this]
        exact ⟨ih.post, ih.forhold, ih.grunnlag, ih.varsel, ih.krav, ih.startet, ih.stengt⟩
      | none =>
        have hsn : c.sendt = false := by simp [Brev.sendt, hr]
        have linje : ∀ e, (∀ q, q ≠ p → e ≠ .post q ∧ e ≠ .grunnlag q) →
            (steg fasit (kjoer fasit h) c).linje e = (kjoer fasit h).linje e := by
          intro e he
          rw [steg_aapen _ _ _ hs]
          refine nyLinje_uroert _ _ _ _ fun u hd h => ?_
          obtain ⟨q, hq, hqe⟩ := hu u hd
          exact hqe.elim (fun hqe => absurd (h ▸ hqe) (he q hq).1) (fun hqe => absurd (h ▸ hqe) (he q hq).2)
        refine ⟨?_, ?_, ?_, fun v => ?_, fun nr => ?_, ?_, ?_⟩
        · rw [linje _ (by intro q hq; exact ⟨fun h => by cases h; exact hq rfl, by simp⟩)]; exact ih.post
        · rw [linje _ (by simp)]; exact ih.forhold
        · rw [linje _ (by intro q hq; exact ⟨by simp, fun h => by cases h; exact hq rfl⟩)]
          exact ih.grunnlag
        · rw [linje _ (by simp)]; exact ih.varsel v
        · rw [krav_uroert hs]
          · exact ih.krav nr
          · intro u hd h
            obtain ⟨q, hq, hqe⟩ := hu u hd
            rw [h] at hqe; rcases hqe with hqe | hqe <;> cases hqe; exact hq rfl
        · simp [steg_aapen _ _ _ hs, hsn, ih.startet]
        · simp only [steg_aapen _ _ _ hs, ordreI, hsn]
          rw [← ih.stengt, hs]; simp; rfl
    | true =>
      simp only [List.filter_cons, hc, if_true, List.filter_nil]
      rw [kjoer_sist]
      cases hs : (kjoer fasit h).stengt with
      | some d =>
        have hs' : (kjoer fasit (h.filter angaar)).stengt = some d := by rw [← ih.stengt, hs]
        simp only [steg, hs, hs', Option.isSome_some, fasit_endringsordrenStenger, Bool.and_self, if_true]
        exact ⟨ih.post, ih.forhold, ih.grunnlag, ih.varsel, ih.krav, ih.startet, by simp [hs, hs']⟩
      | none =>
        have hs' : (kjoer fasit (h.filter angaar)).stengt = none := by rw [← ih.stengt, hs]
        rw [steg_aapen _ _ _ hs, steg_aapen _ _ _ hs']
        refine ⟨?_, ?_, ?_, fun v => ?_, fun nr => ?_, ?_, ?_⟩
        · refine map_forPosten_lik (p := p) ?_ ?_ (ih.nyLinje c _ (.inl rfl) (by rw [ih.post]))
          · exact uten_unntak (by simp) (unntak_bare_varsel _ _ (by simp))
          · exact uten_unntak (by simp) (unntak_bare_varsel _ _ (by simp))
        · refine map_forPosten_lik (p := p) ?_ ?_ (ih.nyLinje c _ (.inr (.inl rfl)) (by rw [ih.forhold]))
          · exact uten_unntak (by simp) (unntak_bare_varsel _ _ (by simp))
          · exact uten_unntak (by simp) (unntak_bare_varsel _ _ (by simp))
        · refine map_forPosten_lik (p := p) ?_ ?_
            (ih.nyLinje c _ (.inr (.inr (.inr rfl))) (by rw [ih.grunnlag]))
          · exact uten_unntak (by simp) (unntak_bare_varsel _ _ (by simp))
          · exact uten_unntak (by simp) (unntak_bare_varsel _ _ (by simp))
        · exact ih.nyLinje c _ (.inr (.inr (.inl ⟨v, rfl⟩))) (ih.varsel v)
        · simp only [ih.krav nr]
        · simp only [ih.startet]
        · simp only [hs, hs']

end Hovedlinjen
