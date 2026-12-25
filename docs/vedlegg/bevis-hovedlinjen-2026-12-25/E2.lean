import Grunnlag

/-! # E2: Ingenting forsvinner i stillhet -/

namespace Hovedlinjen
variable {V : Type}

theorem fra_slutten {α : Type} {P : List α → Prop} (tom : P []) (steg : ∀ h b, P h → P (h ++ [b])) :
    ∀ h, P h := by
  intro h
  have : ∀ l : List α, P l.reverse := by
    intro l
    induction l with
    | nil => exact tom
    | cons b l ih => simpa using steg _ b ih
  simpa using this h.reverse

theorem kjoer_sist (R : Regler) (h : List (Brev V)) (b : Brev V) :
    kjoer R (h ++ [b]) = steg R (kjoer R h) b := by
  simp [kjoer, kjoerFra]

/-- `b'` kom etter `b` i forløpet. -/
def Etter (h : List (Brev V)) (b b' : Brev V) : Prop :=
  ∃ h₁ h₂, h = h₁ ++ b' :: h₂ ∧ b ∈ h₁

theorem Etter.mem {h : List (Brev V)} {b b' : Brev V} (e : Etter h b b') : b' ∈ h := by
  obtain ⟨_, _, rfl, _⟩ := e; simp

theorem Etter.lengre {h : List (Brev V)} {b b' c : Brev V} (e : Etter h b b') : Etter (h ++ [c]) b b' := by
  obtain ⟨h₁, h₂, rfl, hb⟩ := e
  exact ⟨h₁, h₂ ++ [c], by simp, hb⟩

theorem Etter.ny {h : List (Brev V)} {b c : Brev V} (hb : b ∈ h) : Etter (h ++ [c]) b c :=
  ⟨h, [], rfl, hb⟩

theorem linje_vokser (s : Sak V) (b : Brev V) (e : Emne) (x : Innslag V) (h : x ∈ s.linje e) :
    x ∈ (steg fasit s b).linje e := by
  cases hs : s.stengt with
  | some d => simpa [steg, hs] using h
  | none => rw [steg_aapen _ _ _ hs]; exact (mem_nyLinje ..).2 (.inr h)

/-- Det som kan ha skjedd med et standpunkt. -/
inductive Regnskap (R : Regler) (h : List (Brev V)) (b : Brev V) (u : Utsagn V) : Prop
  /-- det er i rekken, og vises der eller er erstattet av det neste av samme art (`E2_i_rekken`) -/
  | iRekken (x) (hx : x ∈ (kjoer R h).linje u.emne) (nr : x.brev = b.nr) (hu : x.utsagn = u)
  /-- det står ved siden av med merket -/
  | merket (m) (hm : m ∈ (kjoer R h).merker) (nr : m.brev = b.nr) (tid : m.tid = b.tid)
      (hu : m.utsagn = u)
  /-- det kom etter endringsordren og vises uten virkning -/
  | etterEndringsordren (hb : b ∈ (kjoer R h).etterEndringsordren)
  /-- det vises med datoen, uten merke, for avsenderen har sagt noe nyere av en annen art (R10) -/
  | medDatoen (m) (hm : m ∈ (kjoer R h).medDatoen) (nr : m.brev = b.nr) (hu : m.utsagn = u)
  /-- avsenderen har selv sagt noe av samme art om det samme, med en senere dato eller i et senere brev fra
  løsningen, og det er i rekken. Det gjelder aldri en innsigelse. -/
  | erstattet (hi : u.erInnsigelse = false) (x) (hx : x ∈ (kjoer R h).linje u.emne)
      (hp : x.utsagn.art = u.art)
      (ht : (b.paa u).eldre x.tid = true ∨ ∃ b', Etter h b b' ∧ b'.sendt = true ∧ x.brev = b'.nr)
  /-- avsenderen har selv vist til brevet i et senere brev, og holdt fast ved det eller frafalt det -/
  | avklart (b') (hb : Etter h b b') (ha : b'.avsender = u.part) (hd : Del.avklarer b.nr ∈ b'.deler)
  /-- det er et krav, og byggherren har svart på det -/
  | besvart (p k sv) (hu : u = .krever p k) (b') (hb : Etter h b b') (ha : b'.avsender = .bh)
      (hd : Del.sier (.svarer p sv) ∈ b'.deler) (hv : sv.paa = b.nr)

theorem eget {b : Brev V} {u : Utsagn V} (h : egetUtsagn fasit b u = true) : u.part = b.avsender := by
  simpa [egetUtsagn] using h

/-- Et merke tas bare bort av en av de tre handlingene. -/
theorem merket_staar {s : Sak V} {b : Brev V} {m : Merke V} (hs : s.stengt = none) (hm : m ∈ s.merker) :
    m ∈ (steg fasit s b).merker ∨ avklarer fasit b m = true ∨ erstatter fasit s b m = true ∨
      besvarer fasit s b m = true := by
  rw [steg_aapen _ _ _ hs]
  simp only [nyeMerker, List.mem_append, List.mem_filter, hm, true_and]
  cases avklarer fasit b m <;> cases erstatter fasit s b m <;> cases besvarer fasit s b m <;> simp

theorem avklarer_av {b : Brev V} {m : Merke V} (h : avklarer fasit b m = true) :
    m.utsagn.part = b.avsender ∧ Del.avklarer m.brev ∈ b.deler := by
  simp only [avklarer, fasit_avklaringVirker, fasit_bareEgneMerker, Bool.true_and, Bool.not_true,
    Bool.or_false, Bool.and_eq_true, decide_eq_true_eq, List.any_eq_true] at h
  obtain ⟨⟨hp, _⟩, d, hd, hx⟩ := h
  refine ⟨hp, ?_⟩
  split at hx
  · simp only [decide_eq_true_eq] at hx; subst hx; exact hd
  · simp at hx

theorem erstatter_av {s : Sak V} {b : Brev V} {m : Merke V} (h : erstatter fasit s b m = true) :
    m.utsagn.erInnsigelse = false ∧ (b.sendt = true ∨ m.tid.eldre b.tid = true) ∧
      ∃ u, Del.sier u ∈ b.deler ∧ u.emne = m.utsagn.emne ∧ egetUtsagn fasit b u = true ∧
        gaarInn fasit s b u = true ∧ u.part = m.utsagn.part := by
  simp only [erstatter, fasit_innsigelseAlltidMerket, fasit_bareEgneMerker, Bool.and_true, Bool.not_true,
    Bool.or_false, Bool.and_eq_true, List.any_eq_true, Bool.not_eq_true', Bool.or_eq_true] at h
  obtain ⟨⟨hi, ht⟩, d, hd, hx⟩ := h
  refine ⟨hi, ht, ?_⟩
  split at hx
  · rename_i u
    simp only [Bool.and_eq_true, decide_eq_true_eq] at hx
    exact ⟨u, hd, hx.1.1.1, hx.1.1.2, hx.1.2, hx.2⟩
  · simp at hx

theorem besvarer_av {s : Sak V} {b : Brev V} {m : Merke V} (h : besvarer fasit s b m = true) :
    ∃ p k sv, m.utsagn = .krever p k ∧ Del.sier (.svarer p sv) ∈ b.deler ∧ sv.paa = m.brev ∧
      b.avsender = .bh := by
  unfold besvarer at h
  split at h
  · rename_i p k hm
    rw [List.any_eq_true] at h
    obtain ⟨d, hd, hx⟩ := h
    split at hx
    · rename_i q sv
      simp only [Bool.and_eq_true, decide_eq_true_eq] at hx
      obtain ⟨⟨⟨rfl, hv⟩, he⟩, _⟩ := hx
      exact ⟨q, k, sv, hm, hd, hv, (eget he).symm⟩
    · simp at hx
  · simp at h

/-- Regnskapet står når et brev til kommer. -/
theorem Regnskap.lengre {h : List (Brev V)} {b c : Brev V} {u : Utsagn V} (hb : b ∈ h)
    (r : Regnskap fasit h b u) : Regnskap fasit (h ++ [c]) b u := by
  cases r with
  | iRekken x hx nr hu => exact .iRekken x (kjoer_sist .. ▸ linje_vokser _ _ _ _ hx) nr hu
  | etterEndringsordren he =>
    refine .etterEndringsordren ?_
    rw [kjoer_sist]
    unfold steg; split <;> simp [he]
  | erstattet hi x hx hp ht =>
    refine .erstattet hi x (kjoer_sist .. ▸ linje_vokser _ _ _ _ hx) hp (ht.imp id ?_)
    rintro ⟨b', e, r⟩; exact ⟨b', e.lengre, r⟩
  | medDatoen m hm nr hu =>
    refine .medDatoen m ?_ nr hu
    rw [kjoer_sist]
    unfold steg; split
    · exact hm
    · simp [nyeMedDatoen, hm]
  | avklart b' e ha hd => exact .avklart b' e.lengre ha hd
  | besvart p k sv hu b' e ha hd hv => exact .besvart p k sv hu b' e.lengre ha hd hv
  | merket m hm nr tid hu =>
    cases hs : (kjoer fasit h).stengt with
    | some d => exact .merket m (by rw [kjoer_sist]; simpa [steg, hs] using hm) nr tid hu
    | none =>
      rcases merket_staar (b := c) hs hm with h1 | h1 | h1 | h1
      · exact .merket m (kjoer_sist .. ▸ h1) nr tid hu
      · obtain ⟨hp, hd⟩ := avklarer_av h1
        exact .avklart c (.ny hb) (by rw [← hp, hu]) (nr ▸ hd)
      · cases h2 : avklarer fasit c m with
        | true =>
          obtain ⟨hp, hd⟩ := avklarer_av h2
          exact .avklart c (.ny hb) (by rw [← hp, hu]) (nr ▸ hd)
        | false =>
        cases h3 : besvarer fasit (kjoer fasit h) c m with
        | true =>
          obtain ⟨p, k, sv, hm', hd, hv, ha⟩ := besvarer_av h3
          exact .besvart p k sv (hu ▸ hm') c (.ny hb) ha hd (nr ▸ hv)
        | false =>
        cases h4 : erstatterMedDetSamme fasit (kjoer fasit h) c m with
        | false =>
          refine .medDatoen m ?_ nr hu
          rw [kjoer_sist, steg_aapen _ _ _ hs]
          simp [nyeMedDatoen, hm, h1, h2, h3, h4]
        | true =>
          obtain ⟨hi, ht, _⟩ := erstatter_av h1
          simp only [erstatterMedDetSamme, List.any_eq_true] at h4
          obtain ⟨d, hd, hx⟩ := h4
          split at hx
          · rename_i u'
            simp only [Bool.and_eq_true, decide_eq_true_eq] at hx
            obtain ⟨⟨⟨he, heg⟩, hg⟩, hart⟩ := hx
            subst hu
            refine .erstattet hi ⟨c.nr, c.paa u', u', unntattFor fasit (kjoer fasit h) c u'⟩ ?_ hart ?_
            · rw [kjoer_sist, steg_aapen _ _ _ hs]
              refine (mem_nyLinje ..).2 (.inl ⟨_, hd, ?_⟩)
              simp [innslagFor, he, heg, hg]
            · rw [show (b.paa m.utsagn).eldre (c.paa u') = Tidspunkt.eldre ⟨b.tid, m.utsagn.rang⟩ ⟨c.tid, u'.rang⟩ from rfl, ← tid]
              exact ht.symm.imp eldre_av_tid fun h => ⟨c, .ny hb, h, rfl⟩
          · simp at hx
      · obtain ⟨p, k, sv, hm', hd, hv, ha⟩ := besvarer_av h1
        exact .besvart p k sv (hu ▸ hm') c (.ny hb) ha hd (nr ▸ hv)

/-- **E2.** Hvert standpunkt i hvert brev er i rekken, står med merket, vises med datoen, er erstattet av
avsenderens eget senere standpunkt av samme art, er avklart av avsenderen selv, er et krav byggherren har
svart på, eller kom etter endringsordren. -/
theorem E2 (h : List (Brev V)) : ∀ b ∈ h, ∀ u, Del.sier u ∈ b.deler → u.part = b.avsender →
    Regnskap fasit h b u := by
  induction h using fra_slutten with
  | tom => simp
  | steg h c ih =>
    intro b hb u hu hp
    by_cases hbh : b ∈ h
    · exact (ih b hbh u hu hp).lengre hbh
    · have : b = c := by simpa [hbh] using hb
      subst this
      have heg : egetUtsagn fasit b u = true := by simp [egetUtsagn, hp]
      cases hs : (kjoer fasit h).stengt with
      | some d => exact .etterEndringsordren (by rw [kjoer_sist]; simp [steg, hs])
      | none =>
        cases hg : gaarInn fasit (kjoer fasit h) b u with
        | true =>
          refine .iRekken ⟨b.nr, b.paa u, u, unntattFor fasit (kjoer fasit h) b u⟩ ?_ rfl rfl
          rw [kjoer_sist, steg_aapen _ _ _ hs]
          refine (mem_nyLinje ..).2 (.inl ⟨_, hu, ?_⟩)
          simp [innslagFor, heg, hg]
        | false =>
          by_cases hn : harSagtNyere (kjoer fasit h) b u = true ∧ u.erInnsigelse = false
          · obtain ⟨hn, hi⟩ := hn
            cases h5 : harSagtDetSammeNyere (kjoer fasit h) b u with
            | true =>
              simp only [harSagtDetSammeNyere, List.any_eq_true, Bool.and_eq_true, decide_eq_true_eq] at h5
              obtain ⟨x, hx, hxp, hxt⟩ := h5
              exact .erstattet hi x (kjoer_sist .. ▸ linje_vokser _ _ _ _ hx) hxp (.inl hxt)
            | false =>
              refine .medDatoen ⟨b.nr, b.tid, u, []⟩ ?_ rfl rfl
              rw [kjoer_sist, steg_aapen _ _ _ hs]
              simp only [nyeMedDatoen, List.mem_append]
              refine .inr (List.mem_filterMap.2 ⟨_, hu, ?_⟩)
              simp [datoFor, heg, hg, hn, hi, h5]
          · refine .merket ⟨b.nr, b.tid, u, []⟩ ?_ rfl rfl rfl
            rw [kjoer_sist, steg_aapen _ _ _ hs]
            simp only [nyeMerker, List.mem_append]
            refine .inr (List.mem_filterMap.2 ⟨_, hu, ?_⟩)
            simp only [merkeFor, heg, hg]
            cases h1 : harSagtNyere (kjoer fasit h) b u <;> cases h2 : u.erInnsigelse <;>
              simp_all

/-- **E2, i rekken.** Et utsagn i rekken er det siste av sin art og vises med datoen, eller så er det
erstattet av et senere utsagn i rekken fra den samme parten, som vises. -/
theorem E2_i_rekken (l : List (Innslag V)) (l₁ l₂) (x : Innslag V) (h : l = l₁ ++ x :: l₂) :
    vises l x.utsagn.art = some x ∨
      ∃ y ∈ l₂, y.utsagn.art = x.utsagn.art ∧ vises l x.utsagn.art = some y := by
  subst h
  simp only [vises, siste, List.filter_append, List.filter_cons, decide_true, if_true]
  cases hy : (l₂.filter fun y => decide (y.utsagn.art = x.utsagn.art)).getLast? with
  | none =>
    left
    have : l₂.filter (fun y => decide (y.utsagn.art = x.utsagn.art)) = [] := by
      simpa using hy
    simp [this]
  | some y =>
    right
    have hm := List.mem_filter.1 (mem_av_siste hy)
    refine ⟨y, hm.1, by simpa using hm.2, ?_⟩
    simp [List.getLast?_append, List.getLast?_cons, hy]

theorem art_part (u u' : Utsagn V) (h : u.art = u'.art) : u.part = u'.part := by
  cases u <;> cases u' <;> simp_all [Utsagn.art, Utsagn.part]

end Hovedlinjen
