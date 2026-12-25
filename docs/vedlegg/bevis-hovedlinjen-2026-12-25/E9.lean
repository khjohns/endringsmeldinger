import Kilder

/-! # E9: Rekkefølgen er entydig -/

namespace Hovedlinjen
variable {V : Type}

theorem tid_eldre_trans {a b c : Tid} (h1 : a.eldre b = true) (h2 : b.eldre c = true) :
    a.eldre c = true := by
  rw [eldre_iff] at *
  rcases h1 with h1 | ⟨d1, x, y, hx, hy, l1⟩ <;> rcases h2 with h2 | ⟨d2, y', z, hy', hz, l2⟩
  · left; omega
  · left; omega
  · left; omega
  · rw [hy] at hy'; cases hy'
    exact .inr ⟨by omega, x, z, hx, hz, by omega⟩

theorem tidspunkt_iff (a b : Tidspunkt) : a.eldre b = true ↔
    a.tid.eldre b.tid = true ∨ (a.tid = b.tid ∧ a.tid.klokke.isSome = true ∧ a.rang < b.rang) := by
  simp only [Tidspunkt.eldre, Bool.or_eq_true, Bool.and_eq_true, decide_eq_true_eq, and_assoc]

theorem ikke_eldre_enn_seg (a : Tidspunkt) : a.eldre a = false := by
  simp [Tidspunkt.eldre, tid_ikke_eldre_enn_seg]

theorem eldre_trans {a b c : Tidspunkt} (h1 : a.eldre b = true) (h2 : b.eldre c = true) :
    a.eldre c = true := by
  rw [tidspunkt_iff] at *
  rcases h1 with h1 | ⟨e1, k1, r1⟩ <;> rcases h2 with h2 | ⟨e2, k2, r2⟩
  · exact .inl (tid_eldre_trans h1 h2)
  · exact .inl (e2 ▸ h1)
  · exact .inl (e1 ▸ h2)
  · exact .inr ⟨e1.trans e2, k1, by omega⟩

theorem ikke_begge {a b : Tidspunkt} (h : a.eldre b = true) : b.eldre a = false := by
  cases h2 : b.eldre a with
  | false => rfl
  | true => have := eldre_trans h h2; rw [ikke_eldre_enn_seg] at this; exact this.symm

/-- **E9, klokkeslettene er oppgitt.** Er klokkeslettene oppgitt, er nøyaktig ett av utsagnene det eldste,
unntatt når de er fra samme minutt og av samme rang. Et svar er etter kravet i det samme dokumentet, og en
godtakelse er etter svaret (S13). -/
theorem E9 (a b : Tidspunkt) (ha : a.tid.klokke.isSome) (hb : b.tid.klokke.isSome) (h : a ≠ b) :
    (a.eldre b = true ∧ b.eldre a = false) ∨ (b.eldre a = true ∧ a.eldre b = false) := by
  obtain ⟨⟨da, ka⟩, ra⟩ := a
  obtain ⟨⟨db, kb⟩, rb⟩ := b
  obtain ⟨x, rfl⟩ := Option.isSome_iff_exists.1 ha
  obtain ⟨y, rfl⟩ := Option.isSome_iff_exists.1 hb
  suffices Tidspunkt.eldre ⟨⟨da, some x⟩, ra⟩ ⟨⟨db, some y⟩, rb⟩ = true ∨
      Tidspunkt.eldre ⟨⟨db, some y⟩, rb⟩ ⟨⟨da, some x⟩, ra⟩ = true from
    this.imp (fun h => ⟨h, ikke_begge h⟩) (fun h => ⟨h, ikke_begge h⟩)
  simp only [tidspunkt_iff, eldre_iff]
  by_cases h1 : da = db
  · subst h1
    by_cases h2 : x = y
    · subst h2
      have : ra ≠ rb := fun hr => h (by rw [hr])
      rcases Nat.lt_or_gt_of_ne this with h3 | h3
      · exact .inl (.inr ⟨rfl, rfl, h3⟩)
      · exact .inr (.inr ⟨rfl, rfl, h3⟩)
    · rcases Nat.lt_or_gt_of_ne h2 with h3 | h3
      · exact .inl (.inl (.inr ⟨rfl, x, y, rfl, rfl, h3⟩))
      · exact .inr (.inl (.inr ⟨rfl, y, x, rfl, rfl, h3⟩))
  · rcases Nat.lt_or_gt_of_ne h1 with h2 | h2
    · exact .inl (.inl (.inl h2))
    · exact .inr (.inl (.inl h2))

/-- **E9, alltid sikkert (S13).** To utsagn om det samme har alltid en sikker rekkefølge når de er fra ulike
dager, eller når klokkeslettene er oppgitt og de ikke er av samme rang fra samme minutt. Da trengs verken
merket for manglende klokkeslett eller forutsetningen i `E12_foer`. -/
theorem E9_alltid_sikkert (a b : Tidspunkt)
    (h : a.tid.dag ≠ b.tid.dag ∨ (a.tid.klokke.isSome ∧ b.tid.klokke.isSome ∧ a ≠ b)) :
    sammenlignbar a b = true := by
  simp only [sammenlignbar, Bool.or_eq_true]
  rcases h with h | ⟨ha, hb, h⟩
  · rcases Nat.lt_or_gt_of_ne h with h | h
    · exact .inl (eldre_av_tid ((eldre_iff ..).2 (.inl h)))
    · exact .inr (eldre_av_tid ((eldre_iff ..).2 (.inl h)))
  · exact (E9 a b ha hb h).imp (·.1) (·.1)

theorem ukjent_ikke_eldre {a b : Tidspunkt} (hd : a.tid.dag = b.tid.dag)
    (hk : a.tid.klokke = none ∨ b.tid.klokke = none) : a.eldre b = false := by
  cases h : a.eldre b with
  | false => rfl
  | true =>
    rcases (tidspunkt_iff ..).1 h with h | ⟨he, hs, _⟩
    · rcases (eldre_iff ..).1 h with h | ⟨_, x, y, h1, h2, _⟩
      · omega
      · rcases hk with hk | hk <;> simp_all
    · rcases hk with hk | hk
      · rw [hk] at hs; simp at hs
      · rw [he, hk] at hs; simp at hs

/-- **E9, klokkeslettet mangler.** Er et dokument registrert med samme dag som det siste om emnet, og
mangler et av klokkeslettene, går utsagnet ikke inn. Det får merket, eller så har avsenderen alt sagt noe
sikkert nyere om det samme (da er det erstattet eller vises med datoen, E2). Før det første brevet fra
løsningen gjelder det samme for hvert utsagn i rekken fra den dagen. -/
theorem E9_ukjent (s : Sak V) (b : Brev V) (u : Utsagn V) (x : Innslag V) (hs : s.stengt = none)
    (hr : b.kanal = .registrert) (hu : Del.sier u ∈ b.deler) (hp : u.part = b.avsender)
    (hx : (s.startet = true ∧ (s.linje u.emne).getLast? = some x) ∨
      (s.startet = false ∧ x ∈ s.linje u.emne))
    (hd : x.tid.tid.dag = b.tid.dag) (hk : x.tid.tid.klokke = none ∨ b.tid.klokke = none) :
    gaarInn fasit s b u = false ∧
      (⟨b.nr, b.tid, u, []⟩ ∈ (steg fasit s b).merker ∨
        (u.erInnsigelse = false ∧ harSagtNyere s b u = true)) := by
  have h1 : x.tid.eldre (b.paa u) = false := ukjent_ikke_eldre hd hk
  have h2 : (b.paa u).eldre x.tid = false := ukjent_ikke_eldre hd.symm hk.symm
  have hg : gaarInn fasit s b u = false := by
    rcases hx with ⟨hst, hx⟩ | ⟨hst, hx⟩
    · simp [gaarInn, Brev.sendt, hr, hst, nyereEnnSiste, hx, h1]
    · have : (s.linje u.emne).all (fun x => sammenlignbar x.tid (b.paa u)) = false := by
        rw [List.all_eq_false]
        exact ⟨x, hx, by simp [sammenlignbar, h1, h2]⟩
      simp [gaarInn, Brev.sendt, hr, hst, this]
  refine ⟨hg, ?_⟩
  have heg : egetUtsagn fasit b u = true := by simp [egetUtsagn, hp]
  by_cases hn : u.erInnsigelse = false ∧ harSagtNyere s b u = true
  · exact .inr hn
  · left
    rw [steg_aapen _ _ _ hs]
    simp only [nyeMerker, List.mem_append]
    refine .inr (List.mem_filterMap.2 ⟨_, hu, ?_⟩)
    simp only [merkeFor, heg, hg]
    cases h1 : harSagtNyere s b u <;> cases h2 : u.erInnsigelse <;> simp_all

/-! ## Rekken er sortert -/

def Del.emne? : Del V → Option Emne
  | .sier u => some u.emne
  | _ => none

/-- Brevet sier høyst én ting om hvert emne. -/
def EttOmHvert (b : Brev V) : Prop := (b.deler.filterMap Del.emne?).Nodup

theorem hoeyst_ett {b : Brev V} (hb : EttOmHvert b) (R : Regler) (s : Sak V) (e : Emne) :
    b.deler.filterMap (innslagFor R s b e) = [] ∨ ∃ x, b.deler.filterMap (innslagFor R s b e) = [x] := by
  have : (b.deler.filterMap (innslagFor R s b e)).Pairwise (fun _ _ => False) := by
    rw [List.pairwise_filterMap]
    unfold EttOmHvert List.Nodup at hb
    rw [List.pairwise_filterMap] at hb
    refine hb.imp ?_
    intro d d' h x hx y hy
    obtain ⟨u, rfl, he, _⟩ := innslagFor_some hx
    obtain ⟨u', rfl, he', _⟩ := innslagFor_some hy
    exact h e (by simp [Del.emne?, he]) e (by simp [Del.emne?, he']) rfl
  match h : b.deler.filterMap (innslagFor R s b e) with
  | [] => exact .inl rfl
  | [x] => exact .inr ⟨x, rfl⟩
  | x :: y :: l => rw [h] at this; simp at this; exact absurd rfl (this.1 y).1

def Sortert (l : List (Innslag V)) : Prop := l.Pairwise (fun x y => x.tid.eldre y.tid = true)

theorem sortert_settInn {l : List (Innslag V)} {x : Innslag V} (hl : Sortert l)
    (hx : ∀ y ∈ l, sammenlignbar y.tid x.tid = true) : Sortert (settInnSortert x l) := by
  induction l with
  | nil => simp [settInnSortert, Sortert]
  | cons y l ih =>
    obtain ⟨h1, h2⟩ := List.pairwise_cons.1 hl
    simp only [settInnSortert]
    split
    · rename_i h
      refine List.pairwise_cons.2 ⟨?_, hl⟩
      intro z hz
      rcases List.mem_cons.1 hz with rfl | hz
      · exact h
      · exact eldre_trans h (h1 z hz)
    · rename_i h
      refine List.pairwise_cons.2 ⟨?_, ih h2 fun z hz => hx z (by simp [hz])⟩
      intro z hz
      rcases (mem_settInnSortert ..).1 hz with rfl | hz
      · have := hx y (by simp)
        simp only [sammenlignbar, Bool.or_eq_true] at this
        exact this.resolve_right h
      · exact h1 z hz

theorem sortert_sist {l : List (Innslag V)} {x : Innslag V} (hl : Sortert l)
    (hx : ∀ y ∈ l, y.tid.eldre x.tid = true) : Sortert (l ++ [x]) :=
  List.pairwise_append.2 ⟨hl, by simp, by simpa using hx⟩

theorem eldre_enn_siste {l : List (Innslag V)} (hl : Sortert l) {x : Innslag V}
    (hx : l.getLast? = some x) : ∀ y ∈ l, y = x ∨ y.tid.eldre x.tid = true := by
  obtain ⟨ys, rfl⟩ := List.getLast?_eq_some_iff.1 hx
  intro y hy
  rcases List.mem_append.1 hy with hy | hy
  · exact .inr ((List.pairwise_append.1 hl).2.2 y hy x (by simp))
  · exact .inl (by simpa using hy)

/-- Et brev fra løsningen er sikkert nyere enn alt som var sendt eller registrert før det. -/
def GyldigTid (h : List (Brev V)) : Prop :=
  ∀ h₁ b h₂, h = h₁ ++ b :: h₂ → b.sendt = true → ∀ a ∈ h₁, a.tid.eldre b.tid = true

/-- **E9, rekken.** I et forløp der hvert brev fra løsningen er sikkert nyere enn det som var der, er hver
rekke sortert etter når brevene ble sendt. Det siste i rekken er det nyeste, også samme dag. -/
theorem E9_rekken (h : List (Brev V)) (h1 : ∀ b ∈ h, EttOmHvert b) (h2 : GyldigTid h) :
    ∀ e, Sortert ((kjoer fasit h).linje e) := by
  induction h using fra_slutten with
  | tom => intro e; simp [kjoer, kjoerFra, tom, Sortert]
  | steg h c ih =>
    intro e
    have ih := ih (fun b hb => h1 b (by simp [hb]))
      (fun a b d hd => h2 a b (d ++ [c]) (by simp [hd]))
    rw [kjoer_sist]
    cases hs : (kjoer fasit h).stengt with
    | some d => simpa [steg, hs] using ih e
    | none =>
      rw [steg_aapen _ _ _ hs]
      dsimp only
      unfold nyLinje
      rcases hoeyst_ett (h1 c (by simp)) fasit (kjoer fasit h) e with h0 | ⟨x, h0⟩
      · rw [h0]; exact ih e
      · rw [h0]
        have hx : x ∈ c.deler.filterMap (innslagFor fasit (kjoer fasit h) c e) := by simp [h0]
        obtain ⟨d, _, hd⟩ := List.mem_filterMap.1 hx
        obtain ⟨u, _, he, _, hg, rfl⟩ := innslagFor_some hd
        simp only [List.foldl_cons, List.foldl_nil, settInn, fasit_sorteresFoerStart, Bool.and_true]
        cases hsn : c.sendt with
        | true =>
          simp only [Bool.not_true, Bool.and_false]
          apply sortert_sist (ih e)
          intro y hy
          obtain ⟨a, ha, _, ht, _⟩ := linje_kilde h e y hy
          rw [ht]
          exact eldre_av_tid (h2 h c [] rfl hsn a ha)
        | false =>
          simp only [gaarInn, hsn, fasit_eldreVedSidenAv, Bool.not_true, Bool.or_false,
            Bool.false_or] at hg
          cases hst : (kjoer fasit h).startet with
          | true =>
            simp only [hst, if_true, Bool.and_eq_true, he] at hg
            apply sortert_sist (ih e)
            intro y hy
            cases hl : ((kjoer fasit h).linje e).getLast? with
            | none => rw [List.getLast?_eq_none_iff] at hl; rw [hl] at hy; simp at hy
            | some z =>
              have hz : z.tid.eldre (c.paa u) = true := by
                simpa [nyereEnnSiste, hl] using hg.1.1
              rcases eldre_enn_siste (ih e) hl y hy with rfl | h3
              · exact hz
              · exact eldre_trans h3 hz
          | false =>
            simp only [hst, he, List.all_eq_true] at hg
            exact sortert_settInn (ih e) (by simpa using hg)

/-- **E9, entydig.** To sorterte rekker med de samme utsagnene er like. -/
theorem E9_entydig (l l' : List (Innslag V)) (h : Sortert l) (h' : Sortert l')
    (hm : ∀ x, x ∈ l ↔ x ∈ l') : l = l' := by
  induction l generalizing l' with
  | nil =>
    cases l' with
    | nil => rfl
    | cons y l' => have := (hm y).2 (by simp); simp at this
  | cons x l ih =>
    cases l' with
    | nil => have := (hm x).1 (by simp); simp at this
    | cons y l' =>
      obtain ⟨h1, h2⟩ := List.pairwise_cons.1 h
      obtain ⟨h1', h2'⟩ := List.pairwise_cons.1 h'
      have hxy : x = y := by
        rcases List.mem_cons.1 ((hm x).1 (by simp)) with hx | hx
        · exact hx
        · rcases List.mem_cons.1 ((hm y).2 (by simp)) with hy | hy
          · exact hy.symm
          · have a := h1 y hy
            rw [ikke_begge (h1' x hx)] at a
            simp at a
      subst hxy
      congr 1
      apply ih _ h2 h2'
      intro z
      constructor
      · intro hz
        rcases List.mem_cons.1 ((hm z).1 (by simp [hz])) with rfl | hz'
        · have := h1 z hz; rw [ikke_eldre_enn_seg] at this; simp at this
        · exact hz'
      · intro hz
        rcases List.mem_cons.1 ((hm z).2 (by simp [hz])) with rfl | hz'
        · have := h1' z hz; rw [ikke_eldre_enn_seg] at this; simp at this
        · exact hz'

end Hovedlinjen
