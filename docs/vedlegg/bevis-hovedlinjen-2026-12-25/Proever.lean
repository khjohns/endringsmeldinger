import Eksempler
import E1
import E8
import E12
import E6

/-! # Bevisene er ikke tomme

Hver egenskap skrives som en påstand om et sett regler. Først vises at den gjelder for `fasit`. Så slås
én regel av, og Lean beviser at påstanden da er feil. -/

namespace Hovedlinjen.Proever
open Eksempler

/-! ## E1 -/

def E1P (R : Regler) : Prop := ∀ (s : Sak Kr) (b : Brev Kr) (p : Post),
  b.kanal = .registrert → s.startet = true → NyttNummer s b p → NoeNyere s (.post p) b →
  (∀ u, Del.sier u ∈ b.deler → u.emne ≠ .forholdet) → utfall R (steg R s b) p = utfall R s p

theorem E1_holder : E1P fasit := fun s b p h1 h2 h3 h4 h5 => E1 s b p h1 h2 h3 h4 (.inl h5)

theorem motsagt_E1 (R : Regler) (h : List (Brev Kr)) (b : Brev Kr) (p : Post) (hr : b.kanal = .registrert)
    (hst : (kjoer R h).startet = true) (x : Innslag Kr)
    (hnr : ∀ x ∈ (kjoer R h).linje (.post p), (match x.utsagn with | .svarer _ sv => decide (sv.paa ≠ b.nr) | _ => true) = true)
    (hx : ((kjoer R h).linje (.post p)).getLast? = some x) (ht : x.tid.eldre ⟨b.tid, 2⟩ = false)
    (hf : ∀ d ∈ b.deler, (match d with | .sier u => decide (u.emne ≠ .forholdet) | _ => true) = true)
    (hu : utfall R (steg R (kjoer R h) b) p ≠ utfall R (kjoer R h) p) : ¬ E1P R := by
  intro e
  refine hu (e _ b p hr hst ?_ ⟨x, hx, ht⟩ ?_)
  · intro y hy q sv hyu
    have := hnr y hy
    rw [hyu] at this
    simpa using this
  · intro u hu'
    simpa using hf _ hu'

/-- Går et eldre dokument rett inn, blir 400 000 av 500 000 kr til 600 000 kr, ubesvart. -/
theorem uten_ved_siden_av : ¬ E1P { fasit with eldreVedSidenAv := false } :=
  motsagt_E1 _ [fraTe 1 (d 1003) [krev P1 500000], fraBh 2 (d 1012) [svar P1 1 400000]]
    (ePostTe 3 (d 1004) [krev P1 600000]) P1 rfl rfl _ (by decide) rfl (by decide) (by decide) (by decide)

/-- Vurderes en innsigelse bare mot det siste om varselet, faller 500 000 kr ut av summen når en eldre
e-post legges til. -/
theorem uten_vurdering_per_post : ¬ E1P { fasit with varseletPerPost := false } :=
  motsagt_E1 _ [fraTe 1 (d 1003) [krev P1 500000 [v1]], fraBh 2 (d 1012) [svar P1 1 500000]]
    (ePostBh 3 (d 1006) [forSent v1]) P1 rfl rfl _ (by decide) rfl (by decide) (by decide) (by decide)

/-! ## E2 -/

def E2P (R : Regler) : Prop := ∀ (h : List (Brev Kr)), ∀ b ∈ h, ∀ u, Del.sier u ∈ b.deler →
  u.part = b.avsender → Regnskap R h b u

theorem E2_holder : E2P fasit := fun h => E2 h

theorem motsagt_E2 (R : Regler) (h : List (Brev Kr)) (b : Brev Kr) (hb : b ∈ h) (v : Varsel) (g : Gjelder)
    (hd : Del.sier (.innsigelse v g) ∈ b.deler) (ha : b.avsender = .bh)
    (h1 : ((kjoer R h).linje (.varsel v)).all (fun x => decide (x.brev ≠ b.nr)) = true)
    (h2 : (kjoer R h).merker.all (fun m => decide (m.brev ≠ b.nr)) = true) (h3 : (kjoer R h).etterEndringsordren = [])
    (h4 : h.all (fun b' => decide (Del.avklarer b.nr ∉ b'.deler)) = true)
    (h5 : (kjoer R h).medDatoen = []) : ¬ E2P R := by
  intro e
  cases e h b hb _ hd ha.symm with
  | iRekken x hx nr hu =>
    have := List.all_eq_true.1 h1 x hx
    simp [nr] at this
  | merket m hm nr =>
    have := List.all_eq_true.1 h2 m hm
    simp [nr] at this
  | etterEndringsordren hb => rw [h3] at hb; simp at hb
  | medDatoen m hm => rw [h5] at hm; simp at hm
  | erstattet hi => simp [Utsagn.erInnsigelse] at hi
  | avklart b' hb' ha hd =>
    have := List.all_eq_true.1 h4 b' hb'.mem
    simp [hd] at this
  | besvart p k sv hu => simp at hu

/-- Uten merket forsvinner innsigelsen fra 6.10 når byggherren sa 12.10 at varselet kom i tide. -/
theorem uten_merket : ¬ E2P { fasit with merket := false } :=
  motsagt_E2 _ eksempel2 (ePostBh 3 (d 1006) [forSent v1])
    (by simp [eksempel2]) v1 .alle (by simp [ePostBh, forSent]) rfl (by decide) (by decide) (by decide)
    (by decide) (by decide)

/-- Har byggherren sagt at varselet kom i tide 12.10, forsvinner innsigelsen fra 6.10 hvis den ikke alltid
får merket. -/
theorem uten_alltid_merket : ¬ E2P { fasit with innsigelseAlltidMerket := false } :=
  motsagt_E2 _ eksempel2 (ePostBh 3 (d 1006) [forSent v1])
    (by simp [eksempel2]) v1 .alle (by simp [ePostBh, forSent]) rfl (by decide) (by decide) (by decide)
    (by decide) (by decide)

/-- Vises det ikke med datoen, forsvinner et krav fra før godtakelsen. -/
theorem uten_datoen : ¬ E2P { fasit with visesMedDatoen := false } := by
  intro e
  cases e kravFoerGodtakelsen (ePostTe 4 (d 325) [krev P1 1900000]) (by simp [kravFoerGodtakelsen])
    (.krever P1 ⟨.sum 1900000, []⟩) (by simp [ePostTe, krev]) rfl with
  | iRekken x hx nr hu =>
    have := List.all_eq_true.1 (show ((kjoer { fasit with visesMedDatoen := false } kravFoerGodtakelsen).linje
      (.post P1)).all (fun x => decide (x.brev ≠ 4)) = true by decide) x hx
    have nr : x.brev = 4 := nr
    simp [nr] at this
  | merket m hm =>
    rw [show (kjoer { fasit with visesMedDatoen := false } kravFoerGodtakelsen).merker = [] by decide] at hm
    simp at hm
  | etterEndringsordren hb =>
    rw [show (kjoer { fasit with visesMedDatoen := false } kravFoerGodtakelsen).etterEndringsordren = [] by
      decide] at hb
    simp at hb
  | medDatoen m hm =>
    rw [show (kjoer { fasit with visesMedDatoen := false } kravFoerGodtakelsen).medDatoen = [] by decide] at hm
    simp at hm
  | erstattet hi x hx hp ht =>
    -- det eneste kravet i rekken er eldre, og er ikke sendt etter e-posten
    have h1 := List.all_eq_true.1 (show ((kjoer { fasit with visesMedDatoen := false } kravFoerGodtakelsen).linje
      (.post P1)).all (fun x => decide (x.utsagn.art = .krav → x.brev = 1 ∧ ((⟨d 325, 0⟩ : Tidspunkt).eldre x.tid) = false)) = true by
        decide) x hx
    obtain ⟨hn, hel⟩ := (of_decide_eq_true h1) hp
    rcases ht with ht | ⟨b', ⟨h₁, h₂, hh, hb⟩, _, hnr⟩
    · rw [show (ePostTe 4 (d 325) [krev P1 1900000]).paa (.krever P1 ⟨.sum 1900000, []⟩) = ⟨d 325, 0⟩ from rfl, hel] at ht; simp at ht
    · have hb' : b' ∈ kravFoerGodtakelsen := by rw [hh]; simp
      have h1' : b' = fraTe 1 (d 303) [paaberop, krev P1 1200000] := by
        rw [hn] at hnr
        simp only [kravFoerGodtakelsen, List.mem_cons, List.not_mem_nil, or_false] at hb'
        rcases hb' with rfl | rfl | rfl | rfl <;> first | rfl | simp [fraTe, fraBh, ePostTe] at hnr
      subst h1'
      cases h₁ with
      | nil => simp at hb
      | cons a h₁ =>
        have hh := congrArg List.tail hh
        simp only [kravFoerGodtakelsen, List.tail_cons, List.cons_append] at hh
        have : fraTe 1 (d 303) [paaberop, krev P1 1200000] ∈ h₁ ++ fraTe 1 (d 303) [paaberop, krev P1 1200000] :: h₂ := by
          simp
        rw [← hh] at this
        simp [fraTe, fraBh, ePostTe] at this
  | avklart b' hb' ha hd =>
    have := List.all_eq_true.1 (show kravFoerGodtakelsen.all (fun b' => decide (Del.avklarer 4 ∉ b'.deler)) = true
      by decide) b' hb'.mem
    have hd : Del.avklarer 4 ∈ b'.deler := hd
    simp [hd] at this
  | besvart p k sv hu b' hb' ha hd hv =>
    have hb' := hb'.mem
    have hv : sv.paa = 4 := hv
    simp only [kravFoerGodtakelsen, List.mem_cons, List.not_mem_nil, or_false] at hb'
    rcases hb' with rfl | rfl | rfl | rfl <;> simp [fraTe, fraBh, ePostTe, krev, svar, godta, ja, paaberop] at hd
    simp [hd.2] at hv

/-! ## E3 og E4 -/

/-- Varslene posten bygger på, slik kravet og påberopelsen sier det. -/
def varsleneTil (R : Regler) (s : Sak Kr) (p : Post) : List Varsel :=
  match (stilling R s p).kravet with
  | some (nr, k) => kravetsVarsler R s p nr k ++ forholdsvarsler (s.linje .forholdet)
  | none => []

def E3P (R : Regler) : Prop := ∀ (s : Sak Kr) (b : Brev Kr) (p : Post),
  (∀ u, Del.sier u ∈ b.deler → u.emne ≠ .post p ∧ u.emne ≠ .forholdet ∧ u.emne ≠ .grunnlag p ∧
    ∀ v ∈ varsleneTil R s p, u.emne ≠ .varsel v) → utfall R (steg R s b) p = utfall R s p

theorem E3_holder : E3P fasit := by
  intro s b p h
  refine E3 s b p (fun u hu => (h u hu).1) (fun u hu => (h u hu).2.1) (fun u hu => (h u hu).2.2.1) ?_
  intro v hv u hu
  refine (h u hu).2.2.2 v ?_
  unfold bygger at hv
  unfold varsleneTil
  split at hv <;> simp_all

/-- Rammer innsigelsen mot stein hele saken, faller også vinterarbeidet på 40 000 kr ut. -/
theorem innsigelsen_rammer_alt : ¬ E3P { fasit with bareDetSomBygger := false } := by
  intro e
  have := e (kjoer fasit [fraTe 1 (d 1120) [paaberop, .varsler stein, .varsler vinter, krev P1 60000 [stein],
    krev P2 40000 [vinter]]]) (fraBh 2 (d 1125) [forSent stein]) P2 (by
      intro u hu
      have : u = .innsigelse stein .alle := by simpa [fraBh, forSent] using hu
      subst this
      decide)
  exact absurd this (by decide)

def E3hP (R : Regler) : Prop := ∀ (s : Sak Kr) (b : Brev Kr) (p : Post), b.sendt = true →
  (∀ u, Del.sier u ∈ b.deler → ∃ p nr vs, u = .viserTil p nr vs) → utfall R (steg R s b) p = utfall R s p

theorem E3h_holder : E3hP fasit := fun s b p h1 h2 => E3_henvisningen s b h1 h2 p

/-- Venter ikke henvisningen på svaret, faller innsigelsen mot kravet av 26.10 bort når totalentreprenøren
viser til e-posten fra 9.10. -/
theorem henvisningen_med_en_gang : ¬ E3hP { fasit with henvisningenVenter := false } := fun e =>
  absurd (e (kjoer fasit kravetVarselet) (fraTe 4 (d 1210) [.sier (.viserTil P1 1 [eldreVarsel])]) P1 rfl
    (by intro u hu
        have : u = .viserTil P1 1 [eldreVarsel] := by simpa [fraTe] using hu
        exact ⟨_, _, _, this⟩)) (by decide)

/-! ## E5 -/

def E5P (R : Regler) : Prop := ∀ (h : List (Brev Kr)) (p : Post) (o : Oppgjoer Kr),
  (utfall R (kjoer R h) p).sammenfall = some (.gir o) →
  ∃ k sv, (∃ b ∈ h, b.avsender = .te ∧ b.nr = sv.paa ∧ Del.sier (.krever p k) ∈ b.deler) ∧
    (∃ b ∈ h, b.avsender = .bh ∧ Del.sier (.svarer p sv) ∈ b.deler) ∧
    (k.oppgjoer = o ∨ ∃ b ∈ h, b.avsender = .te ∧ ∃ t, Del.sier (.godtar p t) ∈ b.deler)

theorem E5_holder : E5P fasit := by
  intro h p o hs
  rcases E5 h p _ hs with ⟨o', k, sv, he, h1, h2, _, h3⟩ | ⟨he, _⟩
  · cases he
    exact ⟨k, sv, h1, h2, h3.imp id fun ⟨b, hb, ha, t, hd, _⟩ => ⟨b, hb, ha, t, hd⟩⟩
  · simp at he

/-- Godtar totalentreprenøren uten at byggherren har svart, blir 500 000 kr til sammenfall. -/
theorem godta_uten_svar : ¬ E5P { fasit with godtaKreverSvar := false } := by
  intro e
  obtain ⟨k, sv, _, ⟨b, hb, ha, hd⟩, _⟩ :=
    e [fraTe 1 (d 1003) [krev P1 500000], fraTe 2 (d 1012) [godta P1]] P1 (.sum 500000) (by decide)
  simp only [List.mem_cons, List.not_mem_nil, or_false] at hb
  rcases hb with rfl | rfl <;> simp [fraTe] at ha

/-- Leses et svar som et svar på den nyeste versjonen, blir et svar på kravet fra 3.10 til sammenfall om
kravet fra 10.10. -/
theorem svar_paa_feil_versjon : ¬ E5P { fasit with svaretGjelderVersjonen := false } := by
  intro e
  obtain ⟨k, sv, ⟨b, hb, _, hn, hd⟩, ⟨b', hb', _, hd'⟩, h3⟩ :=
    e [fraTe 1 (d 1003) [krev P1 600000], fraTe 2 (d 1010) [krev P1 500000],
      ePostBh 3 (d 1012) [svar P1 1 500000]] P1 (.sum 500000) (by decide)
  simp only [List.mem_cons, List.not_mem_nil, or_false] at hb hb'
  rcases hb' with rfl | rfl | rfl <;> simp [fraTe, ePostBh, svar, krev] at hd'
  subst hd'
  rcases hb with rfl | rfl | rfl <;> simp [fraTe, ePostBh, svar, krev] at hn hd
  subst hd
  rcases h3 with h3 | ⟨b, hb, _, t, hd⟩
  · simp at h3
  · simp only [List.mem_cons, List.not_mem_nil, or_false] at hb
    rcases hb with rfl | rfl | rfl <;> simp [fraTe, ePostBh, svar, krev] at hd

/-! ## E6 -/

def E6P (R : Regler) : Prop := ∀ (s : Sak Kr) (b : Brev Kr) (e : Emne) (q : Part), q ≠ b.avsender →
  ((steg R s b).linje e).length = ((s.linje e).filter (fra q)).length +
    (((steg R s b).linje e).filter (fun x => !fra q x)).length

theorem lengden (f : Innslag Kr → Bool) (l : List (Innslag Kr)) :
    l.length = (l.filter f).length + (l.filter (fun x => !f x)).length := by
  induction l with
  | nil => rfl
  | cons x l ih => cases h : f x <;> simp [h, ih] <;> omega

theorem E6_holder : E6P fasit := by
  intro s b e q hq
  rw [← E6 s b q hq e]
  exact lengden _ _

/-- Kan byggherren registrere et trekk, trekker de totalentreprenørens krav. -/
theorem andres_utsagn : ¬ E6P { fasit with bareEgneUtsagn := false } := fun e =>
  absurd (e (kjoer fasit [fraTe 1 (d 1003) [krev P1 500000]]) (ePostBh 2 (d 1010) [.sier (.trekker P1)])
    (.post P1) .te (by decide)) (by decide)

def E6mP (R : Regler) : Prop := ∀ (s : Sak Kr) (b : Brev Kr), ∀ m ∈ s.merker, m.utsagn.part ≠ b.avsender →
  (∀ u, Del.sier u ∉ b.deler) → m ∈ (steg R s b).merker

theorem E6m_holder : E6mP fasit := by
  intro s b m hm hq hu
  rcases E6_merkene s b m hm hq with h | ⟨p, k, sv, _, h, _⟩
  · exact h
  · exact absurd h (hu _)

/-- Kan byggherren ta bort merket for totalentreprenørens krav, forsvinner kravet på 600 000 kr. -/
theorem andres_merker : ¬ E6mP { fasit with bareEgneMerker := false } := fun e =>
  absurd (e (kjoer fasit eldreKrav) (fraBh 4 (d 1020) [.avklarer 3])
    ⟨3, d 1004, .krever P1 ⟨.sum 600000, []⟩, []⟩ (by decide) (by decide) (by simp [fraBh])) (by decide)

/-! ## E7 -/

def E7P (R : Regler) : Prop := ∀ (s : Sak Kr) (p : Post) (v : Kr), iSummen R s p = some v →
  (utfall R s p).forhold = .godkjent ∧ (utfall R s p).aapne = [] ∧ (utfall R s p).uavklarte = []

theorem E7_holder : E7P fasit := fun s p v h => (E7 s p v h).2

/-- Er forutsetningene uten betydning, er 100 000 kr med i summen mens innsigelsen står. -/
theorem summen_med_forutsetninger : ¬ E7P { fasit with summenUtenForutsetninger := false } := fun e =>
  absurd (e (kjoer fasit (toBeloep [godta P1])) P1 100000 (by decide)).2.1 (by decide)

/-! ## E8 -/

def E8P (R : Regler) : Prop := ∀ (h : List (Brev Kr)), (kjoer R h).stengt = none →
  ∃ h', (kjoer R (h ++ h')).merker = []

/-- Det finnes alltid et nummer som ikke er brukt i en henvisning. -/
theorem ubrukt (h : List (Brev Kr)) : ∃ n, ∀ p nr vs,
    (henvisningene fasit ((kjoer fasit h).linje (.grunnlag p))).2 = some (nr, vs) → nr < n := by
  -- det største nummeret i en henvisning i brevene
  let numrene : List Nat := h.flatMap fun b => b.deler.filterMap fun
    | .sier (.viserTil _ nr _) => some nr
    | _ => none
  have stoerst : ∀ l : List Nat, ∃ n, ∀ x ∈ l, x < n := by
    intro l
    induction l with
    | nil => exact ⟨0, by simp⟩
    | cons x l ih =>
      obtain ⟨n, hn⟩ := ih
      refine ⟨max (x + 1) n, fun y hy => ?_⟩
      rcases List.mem_cons.1 hy with rfl | hy
      · omega
      · have := hn y hy; omega
  obtain ⟨n, hn⟩ := stoerst numrene
  refine ⟨n, fun p nr vs he => hn nr ?_⟩
  have fra : ∀ (l : List (Innslag Kr)) (q : Henvisninger),
      let r := l.foldl (henvisningssteg fasit) q
      ∀ kt, (r.1 = some kt ∨ r.2 = some kt) → (q.1 = some kt ∨ q.2 = some kt) ∨
        ∃ x ∈ l, ∃ p, x.utsagn = .viserTil p kt.1 kt.2 := by
    intro l
    induction l with
    | nil => intro q r kt hr; exact .inl hr
    | cons x l ih =>
      intro q r kt hr
      rcases ih _ kt hr with h1 | ⟨y, hy, r⟩
      · obtain ⟨a, b, u, f⟩ := x
        cases u <;> try exact .inl h1
        · rename_i p nr vs
          simp only [henvisningssteg, fasit_henvisningenVenter, if_true, Option.some.injEq] at h1
          rcases h1 with rfl | h1
          · exact .inr ⟨⟨a, b, .viserTil p nr vs, f⟩, by simp, p, rfl⟩
          · exact .inl (.inr h1)
        · exact .inl (.inl (h1.elim id id))
      · exact .inr ⟨y, by simp [hy], r⟩
  rcases fra _ (none, none) (nr, vs) (.inr he) with h1 | ⟨x, hx, q, hu⟩
  · simp at h1
  · obtain ⟨b, hb, _, _, hd, _⟩ := linje_kilde h _ x hx
    rw [hu] at hd
    exact List.mem_flatMap.2 ⟨b, hb, List.mem_filterMap.2 ⟨_, hd, rfl⟩⟩

theorem E8_holder : E8P fasit := by
  intro h hs
  -- et nummer som ikke er brukt
  obtain ⟨nr, hny⟩ : ∃ nr, UbruktNummer (kjoer fasit h) nr := by
    obtain ⟨n, hn⟩ : ∃ n, ∀ p nr vs, (henvisningene fasit ((kjoer fasit h).linje (.grunnlag p))).2 =
        some (nr, vs) → nr < n := ubrukt h
    exact ⟨n, fun p nr' vs h1 => Nat.ne_of_lt (hn p nr' vs h1)⟩
  obtain ⟨b₁, b₂, _, _, hm, _⟩ := E8 h hs nr 0 (d 0) (d 0) hny
  exact ⟨[b₁, b₂], hm⟩

/-- Virker ikke et nytt brev om det eldre, blir merket for en innsigelse stående uansett hva partene
sender. -/
theorem merket_blir : ¬ E8P { fasit with avklaringVirker := false } := by
  intro e
  obtain ⟨h', hm⟩ := e eldreInnsigelse (by decide)
  have staar : ∀ (m : Merke Kr), m.utsagn = .innsigelse v1 .alle → ∀ (h' : List (Brev Kr)) (s : Sak Kr),
      m ∈ s.merker → m ∈ (kjoerFra { fasit with avklaringVirker := false } s h').merker := by
    intro m hu h'
    induction h' with
    | nil => intro s hm; exact hm
    | cons b h' ih =>
      intro s hm
      refine ih _ ?_
      unfold steg
      split
      · exact hm
      · simp only [nyeMerker, List.mem_append, List.mem_filter]
        exact .inl ⟨hm, by simp [avklarer, erstatter, besvarer, hu, Utsagn.erInnsigelse]⟩
  have := staar ⟨3, d 1006, .innsigelse v1 .alle, [P1]⟩ rfl h'
    (kjoer { fasit with avklaringVirker := false } eldreInnsigelse) (by decide)
  rw [show kjoer { fasit with avklaringVirker := false } (eldreInnsigelse ++ h') =
    kjoerFra { fasit with avklaringVirker := false }
      (kjoer { fasit with avklaringVirker := false } eldreInnsigelse) h' by
        simp [kjoer, kjoerFra, List.foldl_append]] at hm
  rw [hm] at this
  simp at this

/-! ## E9 -/

def E9P (R : Regler) : Prop := ∀ (s : Sak Kr) (b : Brev Kr) (u : Utsagn Kr) (x : Innslag Kr),
  s.startet = true → b.kanal = .registrert → (s.linje u.emne).getLast? = some x → x.tid.tid.dag = b.tid.dag →
  (x.tid.tid.klokke = none ∨ b.tid.klokke = none) → gaarInn R s b u = false

theorem E9_holder : E9P fasit := by
  intro s b u x hst hr hx hd hk
  have : x.tid.eldre (b.paa u) = false := ukjent_ikke_eldre hd hk
  simp [gaarInn, Brev.sendt, hr, hst, nyereEnnSiste, hx, this]

/-- Regnes et ukjent klokkeslett som nyere, endrer e-posten fra 12.10 på 350 000 kr svaret på 400 000 kr. -/
theorem ukjent_som_nyere : ¬ E9P { fasit with ukjentVedSidenAv := false } := fun e =>
  absurd (e (kjoer fasit [fraTe 1 (d 1003) [krev P1 500000], fraBh 2 (kl 1012 1400) [svar P1 1 400000]])
    (ePostBh 3 (d 1012) [svar P1 1 350000]) (.svarer P1 ⟨1, [([], .sum 350000)]⟩) _ rfl rfl rfl rfl
    (.inr rfl)) (by decide)

/-! ## E11 -/

def E11P (R : Regler) : Prop := ∀ (s : Sak Kr) (b : Brev Kr) (p : Post), s.stengt.isSome →
  b.kanal = .registrert → utfall R (steg R s b) p = utfall R s p

theorem E11_holder : E11P fasit := by
  intro s b p hs _
  obtain ⟨n, hn⟩ := Option.isSome_iff_exists.1 hs
  have := E11 s n hn [b]
  simp only [kjoerFra, List.foldl_cons, List.foldl_nil] at this
  rw [this]; rfl

/-- Stenger ikke endringsordren saken, endrer en e-post dagene etterpå. -/
theorem ordren_stenger_ikke : ¬ E11P { fasit with endringsordrenStenger := false } := fun e =>
  absurd (e (kjoer fasit (dager ++ [fraBh 3 (d 1020) [.endringsordre 14]])) (ePostTe 4 (d 1025) [krev F1 21]) F1
    (by decide) rfl) (by decide)

/-! ## E12 -/

def E12P (R : Regler) : Prop := ∀ (a b : Brev Kr) (p : Post), a.kanal = .registrert → b.kanal = .registrert →
  EttOmHvert a → EttOmHvert b → SikkerRekkefoelge a b →
  (utfall R (kjoer R [a, b]) p).stilling = (utfall R (kjoer R [b, a]) p).stilling

theorem E12_holder : E12P fasit := by
  intro a b p ha hb h1 h2 h3
  rw [(E12_foer [a, b] [b, a] (List.Perm.swap ..) (by simp [ha, hb]) (by simp [h1, h2])
    (by simpa using h3) p).1]

/-- Sorteres ikke e-postene, er det siste kravet det som ble registrert sist. -/
theorem uten_sortering : ¬ E12P { fasit with sorteresFoerStart := false } := fun e =>
  absurd (e (ePostTe 1 (d 1003) [krev P1 500000]) (ePostTe 2 (d 1010) [krev P1 600000]) P1 rfl rfl
    (by unfold EttOmHvert; decide) (by unfold EttOmHvert; decide)
    ⟨by decide, fun _ _ _ _ _ => by simp [sammenlignbar, Tidspunkt.eldre, Tid.eldre, Brev.paa, ePostTe, d]⟩) (by decide)

/-! # Moteksempler med reglene slik de er

Dette er tilfeller der en strengere egenskap ikke gjelder, også med alle reglene på. -/

/-- **M1, E1 og forholdet.** Byggherren godkjenner forholdet 4.10 og kravet på 100 000 kr 12.10. En e-post
fra 8.10 som avslår forholdet, registreres. Den er nyere enn det siste om *forholdet*, og de 100 000 kr
faller ut av summen, uten merke og uten et nytt brev. Det siste om posten er fra 12.10. -/
def foerM1 := [fraTe 1 (d 1001) [paaberop, krev P1 100000 [endring]], fraBh 2 (d 1004) [ja],
  fraBh 3 (d 1012) [svar P1 1 100000]]
theorem M1 : kort foerM1 P1 = (kroner 100000, true, some 100000) ∧
    kort (foerM1 ++ [ePostBh 4 (d 1008) [nei]]) P1 = (kroner 100000, false, none) ∧
    merkene fasit (foerM1 ++ [ePostBh 4 (d 1008) [nei]]) = [] := by decide

/-- **M1, sammenligningen.** Er e-posten fra 8.10 i stedet en innsigelse etter 32.2, som også rammer alt i
saken, står den ved siden av med merket, og de 100 000 kr er fortsatt med. -/
theorem M1_innsigelse :
    kort (foerM1 ++ [ePostBh 4 (d 1008) [forSent endring]]) P1 = (kroner 100000, true, some 100000) ∧
    merkene fasit (foerM1 ++ [ePostBh 4 (d 1008) [forSent endring]]) = [4] := by decide

/-- **M2, E1 før det første brevet fra løsningen.** Totalentreprenøren registrerer kravet på 500 000 kr fra
3.10 og godtakelsen fra 14.10. Så registrerer byggherren svaret på 400 000 kr fra 12.10. Kravet går fra
ubesvart til 400 000 kr, godtatt. Det er meningen med sorteringen. -/
def foerM2 := [ePostTe 1 (d 1003) [paaberop, krev P1 500000], ePostTe 2 (d 1014) [godta P1]]
def svaretM2 := ePostBh 3 (d 1012) [ja, svar P1 1 400000]
theorem M2 : (U fasit foerM2 P1).stilling = .ubesvart 1 ⟨.sum 500000, []⟩ ∧
    kort (foerM2 ++ [svaretM2]) P1 = (kroner 400000, true, some 400000) := by decide

/-- **M3, E3 og det første brevet fra løsningen.** Som M2, men et brev bare om P2 er sendt fra løsningen
20.10, før svaret på P1 registreres. Da er sorteringen slutt også for P1: Svaret på 400 000 kr får merket,
og P1 er fortsatt ubesvart. -/
theorem M3 : (U fasit (foerM2 ++ [fraTe 4 (d 1020) [krev P2 80000], svaretM2]) P1).stilling =
      .ubesvart 1 ⟨.sum 500000, []⟩ ∧
    merkene fasit (foerM2 ++ [fraTe 4 (d 1020) [krev P2 80000], svaretM2]) = [3] := by decide

/-- **M4, E12 etter det første brevet fra løsningen.** Kravet på 500 000 kr er sendt 3.10. Byggherrens
e-post med 400 000 kr fra 12.10 og totalentreprenørens godtakelse fra 14.10 registreres. Registreres svaret
først, er 400 000 kr godtatt. Registreres godtakelsen først, er kravet ubesvart, og svaret får merket. -/
def foerM4 := [fraTe 1 (d 1003) [paaberop, krev P1 500000]]
def godtattM4 := ePostTe 2 (d 1014) [godta P1]
theorem M4 : kort (foerM4 ++ [svaretM2, godtattM4]) P1 = (kroner 400000, true, some 400000) ∧
    (U fasit (foerM4 ++ [godtattM4, svaretM2]) P1).stilling = .ubesvart 1 ⟨.sum 500000, []⟩ ∧
    merkene fasit (foerM4 ++ [godtattM4, svaretM2]) = [3] := by decide

/-- **M5, E8 etter endringsordren.** Innsigelsen fra 6.10 har merket når endringsordren sendes. Et brev som
frafaller den, tar ikke bort merket. -/
theorem M5 : merkene fasit (eldreInnsigelse ++ [fraBh 4 (d 1020) [.endringsordre 0],
    fraBh 5 (d 1025) [.avklarer 3]]) = [3] := by decide

/-- **M6, E2 og godtakelsen.** Totalentreprenøren har godtatt 400 000 kr 14.10. Byggherren sender et nytt
brev 20.10 med de samme 400 000 kr. Sammenfallet er da ute av summen til totalentreprenøren godtar på nytt.
Godtakelsen vises med datoen. -/
def gjentatt := [fraTe 1 (d 1003) [paaberop, krev P1 500000], fraBh 2 (d 1012) [ja, svar P1 1 400000],
  fraTe 3 (d 1014) [godta P1], fraBh 4 (d 1020) [svar P1 1 400000]]
theorem M6 : kort (gjentatt.take 3) P1 = (kroner 400000, true, some 400000) ∧
    kort gjentatt P1 = (none, true, none) ∧
    (vises ((kjoer fasit gjentatt).linje (.post P1)) .godtakelse).map (·.tid.tid) = some (d 1014) := by decide

/-- **M7, to poster med det samme varselet.** Byggherren godkjente 100 000 kr for P1 12.10 og har ikke svart
på P2. En e-post fra 6.10 om at varselet kom for sent, registreres. For P1 står den ved siden av med merket.
For P2 går den inn, og den gjelder også en ny P3 som viser til det samme varselet 20.10. -/
def P3 : Post := ⟨.vederlag, 3⟩
def foerM7 := [fraTe 1 (d 1003) [paaberop, krev P1 100000 [v1], krev P2 40000 [v1]],
  fraBh 2 (d 1012) [ja, svar P1 1 100000], ePostBh 3 (d 1006) [forSent v1],
  fraTe 4 (d 1020) [krev P3 20000 [v1]]]
theorem M7 : (U fasit foerM7 P1).aapne = [] ∧ (U fasit foerM7 P2).aapne = [v1] ∧
    (U fasit foerM7 P3).aapne = [v1] ∧ merkene fasit foerM7 = [3] := by decide

/-- **M8, klokkeslettet mangler i det første dokumentet.** Byggherrens e-post fra 12.10 med 400 000 kr er
registrert uten klokkeslett, for da var det ikke noe annet fra samme dag. Så registrerer totalentreprenøren
sin e-post fra 12.10 klokka 15, som godtar. De har oppgitt klokkeslettet, men får likevel merket, for det er
byggherrens klokkeslett som mangler. -/
def foerM8 := [fraTe 1 (d 1003) [paaberop, krev P1 500000], ePostBh 2 (d 1012) [ja, svar P1 1 400000]]
theorem M8 : merkene fasit (foerM8 ++ [ePostTe 3 (kl 1012 1500) [godta P1]]) = [3] ∧
    kort (foerM8 ++ [ePostTe 3 (kl 1012 1500) [godta P1]]) P1 = (none, true, none) := by decide

end Hovedlinjen.Proever
