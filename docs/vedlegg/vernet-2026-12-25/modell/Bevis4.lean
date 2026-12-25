import Bevis3

/-! # Datoene (P10, P11 og P17), forespørselen (T4, 58, 59 B og VS-U156) og innsigelsene mot fristen (67 B, 68 A og 71 B) -/

namespace HeleBrev

variable (ar : Arv)

theorem mem_unike {β : Type} [DecidableEq β] (x : β) : ∀ l : List β, x ∈ unike l ↔ x ∈ l
  | [] => Iff.rfl
  | y :: l => by
    have ih := mem_unike x l
    simp only [unike]
    split
    · rename_i h
      rw [ih, List.mem_cons]
      exact ⟨.inr, fun h' => h'.elim (fun e => e ▸ h) id⟩
    · simp [ih]

theorem bytt_mem (vs : List (Varsel × Varsel)) (l : List Varsel) (v : Varsel) (h : v ∈ bytt vs l) : v ∈ l ∨ ∃ y ∈ vs, y.2 = v := by
  obtain ⟨w, hw, h⟩ := List.mem_flatMap.1 h
  split at h
  · obtain ⟨y, hy, e⟩ := List.mem_map.1 h
    exact .inr ⟨y, (List.mem_filter.1 hy).1, e⟩
  · exact .inl (by rwa [List.mem_singleton.1 h])

/-- Hvert varsel i brevet kommer med når det det skal erstatte, står. Rekkefølgen betyr ikke noe. -/
theorem alle_byttes (vs : List (Varsel × Varsel)) (l : List Varsel) (y : Varsel × Varsel) (hy : y ∈ vs) (hl : y.1 ∈ l) : y.2 ∈ bytt vs l := by
  refine List.mem_flatMap.2 ⟨y.1, hl, ?_⟩
  rw [if_pos (List.any_eq_true.2 ⟨y, hy, by simp⟩)]
  exact List.mem_map.2 ⟨y, List.mem_filter.2 ⟨hy, by simp⟩, rfl⟩

/-- Holder `P` når et brev tas imot, holder den etter hele forløpet. `P` leser ikke endringsordren. -/
theorem etter_brevene {P : Kjerne → Prop} (hP : ∀ K b, P K → gyldig fasit K b = true → P (virkning fasit K b))
    (ho : ∀ K o, P K → P (medOrdre fasit K o)) (h : List Hendelse) (s : Sak) (hs : P s.kjerne) : P (kjoerFra fasit s h).kjerne := by
  refine alltid_etter (P := fun x => P x.kjerne) ?_ h s hs
  intro x y hx
  cases y with
  | dokument d => exact hx
  | ordre o =>
    rw [steg_ordre]; split
    · exact ho _ _ hx
    · exact hx
  | brev b =>
    rw [steg_brev]; split
    · rename_i hg; exact hP _ _ hx hg
    · exact hx

/-! ## Datoene -/

/-- Stedet har datoen `d`: Brevet ble sendt den dagen, eller det er datoen TE sist oppga for dokumentet. -/
def Kjerne.harDato (K : Kjerne) : Sted → Dato → Prop
  | .brev n, d => (n, d) ∈ K.sendt
  | .dokument n, d => K.datoen (.dokument n) = some d

/-- Hvert varsel et krav eller en påberopelse har bygd på, har en dato som ikke er senere, og det gjelder dem som står. -/
structure DatoeneStemmer (K : Kjerne) : Prop where
  bygd : ∀ x ∈ K.bygdPaa, ∃ d, K.harDato x.1.sted d ∧ d ≤ x.2
  kravene : ∀ s k, (K.spor.hent s).krav = some k → ∀ p ∈ k, ∀ v ∈ p.varsler, (v, K.kravdato.hent s) ∈ K.bygdPaa
  forholdet : ∀ p, K.forhold.paaberopt = some p → ∀ v ∈ p.varsler, (v, K.paaberoptDato) ∈ K.bygdPaa

theorem datoen_etter_te {K : Kjerne} {b : Brev} {o om vs g} (hi : b.innhold = .te o om vs g) (s : Sted) :
    (virkning fasit K b).datoen s = K.datoenEtter b s := by cases s <;> simp only [virkning, hi, Kjerne.datoenEtter, Kjerne.datoen]

/-- Datokontrollen, regel for regel. -/
theorem datoene_kan_stemme {K : Kjerne} {p o om} {b : Brev} (h : datoeneKanStemme fasit K p o om b = true) :
    (∀ s ∈ b.steder, ∃ d, K.datoenEtter b s = some d) ∧ (∀ x ∈ byggerEtter K b.dato o om, ∀ d, K.datoenEtter b x.1.sted = some d → d ≤ x.2) ∧
    (∀ y ∈ b.om.datoer, ∀ x ∈ K.bygdPaa, x.1.sted = .dokument y.1 → y.2 ≤ x.2) ∧
    ∀ y ∈ b.om.datoer, ∀ d, K.datoen (.dokument y.1) = some d → b.innhold.erKort = true ∧ y.2 ≠ d := by
  simp only [datoeneKanStemme, fasit, Bool.not_true, Bool.false_or, Bool.and_eq_true, List.all_eq_true, Option.isSome_iff_exists] at h
  obtain ⟨⟨⟨⟨-, h1⟩, h2, h3⟩, -⟩, h4⟩ := h
  refine ⟨h1, fun x hx d e => by simpa [e] using h2 x hx, fun y hy x hx e => ?_, fun y hy d e => ?_⟩
  · exact (of_decide_eq_true (h3 y hy x hx)).resolve_left (absurd e)
  · simpa [e] using h4 y hy

theorem find_datoer (l m : List (Nat × Dato)) (n : Nat) (d : Dato) (h : ((l ++ m).find? fun x => decide (x.1 = n)).map (·.2) = some d) :
    (n, d) ∈ l ∨ (m.find? fun x => decide (x.1 = n)).map (·.2) = some d := by
  rw [List.find?_append] at h
  cases hl : l.find? (fun x => decide (x.1 = n)) with
  | none => exact .inr (by simpa [hl] using h)
  | some x =>
    have h1 : x.1 = n := by simpa using List.find?_some hl
    have h2 : x.2 = d := by simpa [hl] using h
    exact .inl (by rw [← h1, ← h2]; exact List.mem_of_find?_eq_some hl)

theorem harDato_av_datoen {K : Kjerne} {s : Sted} {d : Dato} (h : K.datoen s = some d) : K.harDato s d := by
  cases s with
  | dokument n => exact h
  | brev n =>
    obtain ⟨x, hx, rfl⟩ := Option.map_eq_some'.1 h
    have : x.1 = n := by simpa using List.find?_some hx
    exact this ▸ List.mem_of_find?_eq_some hx

theorem datoene_stemmer_etter (K : Kjerne) (b : Brev) (hx : DatoeneStemmer K) (hg : gyldig fasit K b = true) : DatoeneStemmer (virkning fasit K b) := by
  cases hi : b.innhold with
  | bh t om vs g =>
    refine ⟨?_, fun s k hk => ?_, fun p hp => ?_⟩
    · have e : ∀ s d, (virkning fasit K b).harDato s d ↔ K.harDato s d := by intro s d; cases s <;> simp [Kjerne.harDato, Kjerne.datoen, virkning, hi]
      simpa only [e, virkning, hi] using hx.bygd
    · rw [(H5_byggherren K b s t om vs g hi).1] at hk
      simpa only [virkning, hi] using hx.kravene s k hk
    · simpa only [virkning, hi] using hx.forholdet p (by cases t <;> simpa [virkning, hi, Forhold.etterBh] using hp)
  | te o om vs g =>
    have hv := (gyldig_te_iff hi).1 hg
    obtain ⟨h1, h2, h3, -⟩ := datoene_kan_stemme hv.datoene
    have hb : (virkning fasit K b).bygdPaa = unike (K.bygdPaa ++ byggerEtter K b.dato o om) := by simp [virkning, hi]
    have hm : ∀ x, x ∈ (virkning fasit K b).bygdPaa ↔ x ∈ K.bygdPaa ∨ x ∈ byggerEtter K b.dato o om := by intro x; rw [hb, mem_unike, List.mem_append]
    refine ⟨fun x hxm => ?_, fun s k hk p hp v hpv => ?_, fun p hp v hpv => ?_⟩
    · rcases (hm x).1 hxm with hxm | hxm
      · obtain ⟨d, hd, hle⟩ := hx.bygd x hxm
        cases hs : x.1.sted with
        | brev n => rw [hs] at hd; exact ⟨d, by simp only [Kjerne.harDato, virkning, hi]; exact List.mem_cons_of_mem _ hd, hle⟩
        | dokument n =>
          rw [hs] at hd
          obtain ⟨d', hd'⟩ : ∃ d', (virkning fasit K b).datoen (.dokument n) = some d' := by
            simp only [Kjerne.harDato, Kjerne.datoen] at hd
            simp only [virkning, hi, Kjerne.datoen, List.find?_append]
            cases b.om.datoer.find? (fun x => decide (x.1 = n)) with
            | none => exact ⟨d, by simpa using hd⟩
            | some y => exact ⟨y.2, rfl⟩
          refine ⟨d', hd', ?_⟩
          rcases find_datoer _ _ n d' (by simpa only [virkning, hi, Kjerne.datoen] using hd') with h | h
          · exact h3 _ h x hxm hs
          · have : some d' = some d := h.symm.trans hd
            rw [Option.some.inj this]; exact hle
      · have hs : x.1.sted ∈ b.steder := List.mem_append.2 (.inl (List.mem_map.2 ⟨x.1, hi ▸ byggerEtter_varsler K b.dato o om vs g x hxm, rfl⟩))
        obtain ⟨d, hd⟩ := h1 _ hs
        exact ⟨d, harDato_av_datoen (by rw [datoen_etter_te hi]; exact hd), h2 x hxm d hd⟩
    · rw [hm]
      have hd : (virkning fasit K b).kravdato.hent s = if (kravetI (om.hent s)).isSome then b.dato else K.kravdato.hent s := by simp [virkning, hi]
      have hny : ∀ x, (∃ a, om.hent s = some a ∧ x ∈ (match some a with
          | some (.krever k _) => k.flatMap fun p => p.varsler.map (·, b.dato) | some (.viserTil vs) => vs.map fun (y : Navn × Varsel × Varsel) => (y.2.2, K.kravdato.hent s) | _ => [])) →
          x ∈ byggerEtter K b.dato o om := by
        rintro x ⟨a, ha, hx⟩
        exact List.mem_append.2 (.inr (List.mem_flatMap.2 ⟨s, by cases s <;> simp, by rw [ha]; exact hx⟩))
      rw [hd]
      rw [virkning_spor] at hk
      simp only [Spor.etter, hi] at hk
      have hy : ∀ k, (if fallerBort o then {} else K.spor.hent s : Spor).krav = some k → ∀ p ∈ k, ∀ v ∈ p.varsler, (v, K.kravdato.hent s) ∈ K.bygdPaa := by
        split
        · simp
        · exact hx.kravene s
      generalize (if fallerBort o then {} else K.spor.hent s : Spor) = z at hy hk
      cases ho : om.hent s with
      | none => simp only [ho, Spor.etterTe] at hk; exact .inl (hy k hk p hp v hpv)
      | some a =>
        cases a with
        | krever k0 tr =>
          have : k0 = k := by simpa [ho, Spor.etterTe, fasit] using hk
          subst this
          exact .inr (hny _ ⟨_, ho, List.mem_flatMap.2 ⟨p, hp, List.mem_map.2 ⟨v, hpv, rfl⟩⟩⟩)
        | trekker => simp [ho, Spor.etterTe] at hk
        | godtar => simp only [ho, Spor.etterTe] at hk; exact .inl (hy k hk p hp v hpv)
        | viserTil ws =>
          obtain ⟨k0, hk0, rfl⟩ : ∃ k0, z.krav = some k0 ∧ k0.map (byttVarsel ws) = k := by simpa [ho, Spor.etterTe, fasit] using hk
          obtain ⟨q, hq, rfl⟩ := List.mem_map.1 hp
          rcases bytt_mem _ _ _ hpv with hpv | ⟨y, hw, rfl⟩
          · exact .inl (hy k0 hk0 q hq v hpv)
          · obtain ⟨z, hz, rfl⟩ := List.mem_map.1 hw
            exact .inr (hny _ ⟨_, ho, List.mem_map.2 ⟨z, (List.mem_filter.1 hz).1, rfl⟩⟩)
    · rw [hm]
      simp only [virkning, hi] at hp ⊢
      cases o with
      | none => exact .inl (hx.forholdet p hp v hpv)
      | some a =>
        cases a with
        | paaberoper q =>
          have : q = p := by simpa [Forhold.etterTe] using hp
          subst this
          exact .inr (List.mem_append.2 (.inl (List.mem_map.2 ⟨v, hpv, rfl⟩)))
        | trekker => simp [Forhold.etterTe] at hp
        | godtarAvslaget => exact .inl (hx.forholdet p (by simpa [Forhold.etterTe] using hp) v hpv)
        | korrigererDatoen d =>
          obtain ⟨q, hq, rfl⟩ : ∃ q, K.forhold.paaberopt = some q ∧ { q with dato := d } = p := by simpa [Forhold.etterTe] using hp
          exact .inl (hx.forholdet q hq v hpv)
        | viserTil ws =>
          obtain ⟨q, hq, rfl⟩ : ∃ q, K.forhold.paaberopt = some q ∧ { q with varsler := bytt ws q.varsler } = p := by simpa [Forhold.etterTe] using hp
          rcases bytt_mem _ _ _ hpv with hpv | ⟨y, hy, rfl⟩
          · exact .inl (hx.forholdet q hq v hpv)
          · exact .inr (List.mem_append.2 (.inl (List.mem_map.2 ⟨y, hy, rfl⟩)))

/-- **Intet varsel er datert etter et krav eller en påberopelse som har bygd på det** (P17): verken dem som står, de tidligere eller dem i den avsluttede saken, og
uansett hvilke rettinger og bytter TE gjør. -/
theorem varslene_er_foer_kravene (h : List Hendelse) (s : Sak) (hs : DatoeneStemmer s.kjerne) : DatoeneStemmer (kjoerFra fasit s h).kjerne :=
  etter_brevene (P := DatoeneStemmer) datoene_stemmer_etter
    (fun K o hx => ⟨hx.bygd, hx.kravene, fun p hp => hx.forholdet p (by simp only [medOrdre] at hp; split at hp <;> simpa [Forhold.etterBh] using hp)⟩) h s hs

/-- Det holder fra starten av den første saken, og i en ny sak når det holdt i den gamle. -/
theorem datoene_stemmer_i_en_ny_sak (K : Kjerne) (h : DatoeneStemmer K) : DatoeneStemmer (nySak K.arv).kjerne :=
  ⟨h.bygd, fun s k hk => by cases s <;> simp [nySak, Begge.hent] at hk, fun p hp => by simp [nySak] at hp⟩
theorem datoene_stemmer_fra_starten : DatoeneStemmer (nySak {}).kjerne :=
  ⟨by simp [nySak], fun s k hk => by cases s <;> simp [nySak, Begge.hent] at hk, fun p hp => by simp [nySak] at hp⟩

/-- **Datoen TE har oppgitt for et dokument, endres bare i et kort brev,** og aldri av et nytt krav, en ny påberopelse eller et brev fra BH (P11 og punkt 17). -/
theorem datoen_endres_bare_i_et_kort_brev (K : Kjerne) (b : Brev) (n : Nat) (d : Dato) (h : K.datoen (.dokument n) = some d) (hg : gyldig fasit K b = true) :
    (virkning fasit K b).datoen (.dokument n) = some d ∨
      b.innhold.erKort = true ∧ ∃ d', (n, d') ∈ b.om.datoer ∧ d' ≠ d ∧ (virkning fasit K b).datoen (.dokument n) = some d' := by
  cases hi : b.innhold with
  | bh t om vs g => exact .inl (by simpa [virkning, hi, Kjerne.datoen] using h)
  | te o om vs g =>
    obtain ⟨-, -, -, h4⟩ := datoene_kan_stemme ((gyldig_te_iff hi).1 hg).datoene
    cases hf : b.om.datoer.find? (fun x => decide (x.1 = n)) with
    | none => exact .inl (by simpa [virkning, hi, Kjerne.datoen, List.find?_append, hf] using h)
    | some y =>
      have hy := List.mem_of_find?_eq_some hf
      have hn : y.1 = n := by simpa using List.find?_some hf
      obtain ⟨h5, h6⟩ := h4 y hy d (hn ▸ h)
      exact .inr ⟨hi ▸ h5, y.2, hn ▸ hy, h6, by simp [virkning, hi, Kjerne.datoen, List.find?_append, hf]⟩

/-- **TE kan rette datoen for et dokument når som helst, også når kravet er trukket og saken stengt, men bare til en annen dato** som ikke er senere enn brevet eller et
krav eller en påberopelse som har bygd på dokumentet (P11, P17, MM-U63 og OV-U150 punkt 7). -/
theorem datoen_kan_rettes (K : Kjerne) (nr : Nat) (dag : Dato) (n : Nat) (d d' : Dato) (hb : K.begynt = true) (h : K.datoen (.dokument n) = some d) :
    gyldig fasit K ⟨nr, dag, .te none ⟨none, none⟩ [] [], { datoer := [(n, d')] }⟩ = true ↔
      d' ≠ d ∧ d' ≤ dag ∧ (∀ p, K.forhold.paaberopt = some p → p.dato ≤ dag) ∧ ∀ x ∈ K.bygdPaa, x.1.sted = .dokument n → d' ≤ x.2 := by
  rw [gyldig_te_iff rfl]
  constructor
  · intro hg
    have h1 := hg.datoene
    obtain ⟨-, -, h3, h4⟩ := datoene_kan_stemme h1
    simp only [datoeneKanStemme, Bool.and_eq_true, fasit, Bool.not_true, Bool.false_or, List.all_cons, List.all_nil, decide_eq_true_eq] at h1
    refine ⟨(h4 (n, d') (by simp) d h).2, h1.1.1.1.1.1.2.1, fun p hp => ?_, fun x hx e => h3 (n, d') (by simp) x hx e⟩
    have := h1.1.1.1.1.1.1
    simpa [Forhold.etterTe, hp] using this
  · rintro ⟨h1, h2, h3, h4⟩
    refine ⟨.inr rfl, .inl hb, rfl, fun s => by cases s <;> rfl, rfl, by simp, ?_, rfl, rfl⟩
    have h5 : K.forhold.paaberopt.all (fun p => decide (p.dato ≤ dag)) = true := by
      cases hq : K.forhold.paaberopt with
      | none => rfl
      | some p => simpa using h3 p hq
    have h6 : (K.bygdPaa.all fun x => decide (x.1.sted ≠ .dokument n ∨ d' ≤ x.2)) = true :=
      List.all_eq_true.2 fun x hx => decide_eq_true (Decidable.or_iff_not_imp_left.2 fun e => h4 x hx (Decidable.not_not.1 e))
    simp [datoeneKanStemme, Forhold.etterTe, h5, h2, h6, h, h1, Brev.steder, Innhold.varsler, Begge.hent, byggerEtter, ulike, Innhold.erKort, OmForholdet.grunn, kravetI]
    all_goals first | exact .inr fun a b hx => Decidable.or_iff_not_imp_left.2 fun e => h4 (a, b) hx (Decidable.not_not.1 e) | skip

/-! ## Forespørselen etter 33.6.2 -/

/-- `f'` er den samme forespørselen senere: Er den besvart, er svaret det samme. -/
structure Forespoersel.staar (f f' : Forespoersel) : Prop where
  nr : f'.nr = f.nr
  spurt : f'.spurt = f.spurt
  varsel : f'.varsel = f.varsel
  svar : f.svar.isSome = true → f'.svar = f.svar

theorem Forespoersel.staar_selv (f : Forespoersel) : f.staar f := ⟨rfl, rfl, rfl, fun _ => rfl⟩
theorem Forespoersel.staar.videre {f g h : Forespoersel} (a : f.staar g) (b : g.staar h) : f.staar h :=
  ⟨b.nr.trans a.nr, b.spurt.trans a.spurt, b.varsel.trans a.varsel, fun e => (b.svar (by rw [a.svar e]; exact e)).trans (a.svar e)⟩
theorem staar_etterTe (f : Forespoersel) (k g b) : f.staar (f.etterTe k g b) := by
  unfold Forespoersel.etterTe
  split
  · exact f.staar_selv
  · rename_i h; split
    · split <;> exact ⟨rfl, rfl, rfl, fun e => absurd e h⟩
    · exact ⟨rfl, rfl, rfl, fun e => absurd e h⟩

theorem staar_etter_brevet (K : Kjerne) (b : Brev) (f : Forespoersel) (hf : f ∈ K.forespoersler) : ∃ f' ∈ (virkning fasit K b).forespoersler, f.staar f' := by
  cases hi : b.innhold with
  | te o om vs g => simp only [virkning, hi]; exact ⟨_, List.mem_map.2 ⟨f, hf, rfl⟩, staar_etterTe ..⟩
  | bh t om vs g => simp only [virkning, hi]; exact ⟨f, List.mem_append.2 (.inl hf), f.staar_selv⟩

/-- **Saken husker hver forespørsel og det første svaret på den gjennom resten av forløpet,** uansett hva som skjer. Den følger også med til den nye saken, for
`(nySak K.arv).kjerne.forespoersler` er `K.forespoersler` (59 B). -/
theorem forespoerselen_varer (h : List Hendelse) (sak : Sak) (f : Forespoersel) (hf : f ∈ sak.kjerne.forespoersler) :
    ∃ f' ∈ (kjoerFra fasit sak h).kjerne.forespoersler, f.staar f' :=
  etter_brevene (P := fun K => ∃ f' ∈ K.forespoersler, f.staar f') (fun K b ⟨f', hx, hs⟩ _ => by
    obtain ⟨g, hg, hs'⟩ := staar_etter_brevet K b f' hx; exact ⟨g, hg, hs.videre hs'⟩) (fun _ _ hx => hx) h sak ⟨f, hf, f.staar_selv⟩

/-- **Løsningen viser alltid hver forespørsel i et brev,** med datoen og det første svaret, uansett hva kravet bygger på (67 B og 71 B). -/
theorem forespoerselen_vises (h : List Hendelse) (sak : Sak) (f : Forespoersel) (hf : f ∈ sak.kjerne.forespoersler) :
    ∃ o ∈ (kjoerFra fasit sak h).kjerne.opplysningene, o.sted = .brev f.nr ∧ o.spurt = some f.spurt ∧ o.varsel = f.varsel ∧
      (f.svar.isSome = true → o.svar = f.svar) := by
  obtain ⟨f', hf', st⟩ := forespoerselen_varer h sak f hf
  exact ⟨_, List.mem_append.2 (.inl (List.mem_map.2 ⟨f', hf', rfl⟩)), by rw [st.nr], by rw [st.spurt], st.varsel, st.svar⟩

/-- Er forespørselen ubesvart, er svaret det første brevet som gjør at en frist bygger på varselet, enten det er et krav eller et kort brev, med dagen det brevet ble sendt. -/
theorem svaret_er_brevet (K : Kjerne) (b : Brev) (o om vs g k) (f : Forespoersel) (hi : b.innhold = .te o om vs g) (hf : f ∈ K.forespoersler) (hn : f.svar = none)
    (hk : (virkning fasit K b).spor.frist.krav = some k) (hp : ∃ p ∈ k, p.bygger f.varsel = true) :
    { f with svar := some ⟨b.nr, b.dato, (k.filter (·.bygger f.varsel)).map fun p => (p.navn, p.oppgjoer.tall)⟩ } ∈ (virkning fasit K b).forespoersler := by
  obtain ⟨p, hp, hb⟩ := hp
  simp only [virkning, hi] at hk ⊢
  refine List.mem_map.2 ⟨f, hf, ?_⟩
  rw [hk]
  simp only [Forespoersel.etterTe, hn, Option.isSome_none, Option.getD_some]
  cases hq : k.filter (·.bygger f.varsel) with
  | nil => exact absurd hb (by simpa using List.filter_eq_nil_iff.1 hq p hp)
  | cons x xs => simp

/-- Hver forespørsel i saken fulgte med fra en annen sak, eller er stilt i et brev fra BH i saken, og er den ikke besvart da, er svaret et senere brev fra TE. -/
def Stilt (s : Sak) (a : Arv) : Prop := ∀ f ∈ s.kjerne.forespoersler,
  (∃ f0 ∈ a.forespoersler, f0.staar f ∧ (f0.svar = none → ∀ sv, f.svar = some sv → ∃ b ∈ s.brevene, (∃ o om vs g, b.innhold = .te o om vs g) ∧ b.nr = sv.nr ∧ b.dato = sv.dato)) ∨
  ∃ l b m, s.brevene = l ++ b :: m ∧ (∃ t om vs, b.innhold = .bh t om vs (some f.varsel)) ∧ b.nr = f.nr ∧ b.dato = f.spurt ∧
    ∀ sv, f.svar = some sv → ∃ b' ∈ m, (∃ o om vs g, b'.innhold = .te o om vs g) ∧ b'.nr = sv.nr ∧ b'.dato = sv.dato

theorem etterTe_svar (f : Forespoersel) (k g b) (hn : f.svar = none) (sv) (h : (f.etterTe k g b).svar = some sv) : sv.nr = b.1 ∧ sv.dato = b.2 := by
  simp only [Forespoersel.etterTe, hn, Option.isSome_none] at h
  revert h
  cases hq : (k.getD []).filter (·.bygger f.varsel) with
  | nil => simp only [hq]; by_cases hm : f.varsel ∈ g <;> simp [hm, hn]; rintro rfl; exact ⟨rfl, rfl⟩
  | cons x xs => simp [hq]; rintro rfl; exact ⟨rfl, rfl⟩

/-- **Svaret løsningen viser, er alltid et brev TE sendte etter at BH spurte** (funn 6). -/
theorem svaret_er_et_senere_brev (h : List Hendelse) : Stilt (kjoer fasit h ar) ar := by
  refine alltid_etter (P := fun s => Stilt s ar) ?_ h (nySak ar) (fun f hf => .inl ⟨f, hf, f.staar_selv, fun hn sv e => by simp [hn] at e⟩)
  intro x y hx
  cases y with
  | dokument d => exact hx
  | ordre o => rw [steg_ordre]; split <;> exact hx
  | brev b =>
    rw [steg_brev]; split
    case isFalse => exact hx
    case isTrue =>
    intro f hf
    show (∃ f0 ∈ ar.forespoersler, _ ∧ (_ → ∀ sv, _ → ∃ b' ∈ x.brevene ++ [b], _)) ∨ ∃ l c m, x.brevene ++ [b] = _ ∧ _
    cases hi : b.innhold with
    | bh t om vs g =>
      simp only [virkning, hi, List.mem_append, List.mem_map] at hf
      rcases hf with hf | ⟨v, hv, rfl⟩
      · rcases hx f hf with ⟨f0, h0, hs, h1⟩ | ⟨l, c, m, e, h1, h2, h3, h4⟩
        · exact .inl ⟨f0, h0, hs, fun hn sv e => by obtain ⟨c, hc, h⟩ := h1 hn sv e; exact ⟨c, List.mem_append.2 (.inl hc), h⟩⟩
        · exact .inr ⟨l, c, m ++ [b], by simp [e], h1, h2, h3, fun sv e => by obtain ⟨c, hc, h⟩ := h4 sv e; exact ⟨c, List.mem_append.2 (.inl hc), h⟩⟩
      · have hv : g = some v := by simpa using hv
        exact .inr ⟨x.brevene, b, [], rfl, ⟨t, om, vs, hv ▸ hi⟩, rfl, rfl, by simp⟩
    | te o om vs g =>
      simp only [virkning, hi] at hf
      obtain ⟨f1, hf1, rfl⟩ := List.mem_map.1 hf
      generalize (Begge.lag fun s => (sporEtterForholdet fasit x.kjerne o s).etterTe fasit (om.hent s)).frist.krav = k'
      have st := staar_etterTe f1 k' g (b.nr, b.dato)
      rcases hx f1 hf1 with ⟨f0, h0, hs, h1⟩ | ⟨l, c, m, e, h1, h2, h3, h4⟩
      · refine .inl ⟨f0, h0, hs.videre st, fun hn sv e => ?_⟩
        cases hq : f1.svar with
        | none => have := etterTe_svar f1 _ g _ hq sv e; exact ⟨b, by simp, ⟨o, om, vs, g, hi⟩, this.1.symm, this.2.symm⟩
        | some sv' =>
          have : f1.svar = some sv := (st.svar (by simp [hq])).symm.trans e
          obtain ⟨c, hc, h⟩ := h1 hn sv this; exact ⟨c, List.mem_append.2 (.inl hc), h⟩
      · refine .inr ⟨l, c, m ++ [b], by simp [e], by rw [st.varsel]; exact h1, by rw [st.nr]; exact h2, by rw [st.spurt]; exact h3, fun sv e => ?_⟩
        cases hq : f1.svar with
        | none => have := etterTe_svar f1 _ g _ hq sv e; exact ⟨b, by simp, ⟨o, om, vs, g, hi⟩, this.1.symm, this.2.symm⟩
        | some sv' =>
          have : f1.svar = some sv := (st.svar (by simp [hq])).symm.trans e
          obtain ⟨c, hc, h⟩ := h4 sv this; exact ⟨c, List.mem_append.2 (.inl hc), h⟩

/-- BH har spurt om varselet, eller TE har krevd dager som bygger på det. -/
def kanIkkeSpoerres (K : Kjerne) (v : Varsel) : Prop := (∃ f ∈ K.forespoersler, f.varsel = v) ∨ ∃ x ∈ K.bygdPaa, x.1 = v

/-- **BH kan sende én forespørsel for hvert varsel, og ingen når TE har krevd dager som bygger på det** (58): Har de spurt, eller har TE krevd dager, avvises hver senere
forespørsel om det samme varselet, uansett hva som skjer imens. Det gjelder også i den nye saken, for begge deler følger med dit (VS-U151). -/
theorem en_for_hvert_varsel (h : List Hendelse) (sak : Sak) (v : Varsel) (hv : kanIkkeSpoerres sak.kjerne v) (c : Brev) (t om vs)
    (hc : c.innhold = .bh t om vs (some v)) : gyldig fasit (kjoerFra fasit sak h).kjerne c = false := by
  have h1 : kanIkkeSpoerres (kjoerFra fasit sak h).kjerne v := by
    refine etter_brevene (P := fun K => kanIkkeSpoerres K v) (fun K b hx _ => ?_) (fun _ _ hx => hx) h sak hv
    rcases hx with ⟨f, hf, e⟩ | ⟨y, hy, e⟩
    · obtain ⟨f', hf', st⟩ := staar_etter_brevet K b f hf
      exact .inl ⟨f', hf', st.varsel.trans e⟩
    · refine .inr ⟨y, ?_, e⟩
      cases hi : b.innhold with
      | te o om vs g => simp only [virkning, hi, mem_unike, List.mem_append]; exact .inl hy
      | bh t om vs g => simpa only [virkning, hi] using hy
  rw [Bool.eq_false_iff]
  intro hg
  have hs : kanSpoerres fasit _ v = true := ((gyldig_bh_iff hc).1 hg).forespoerselen
  simp only [kanSpoerres, fasit, Bool.not_true, Bool.false_or, Bool.and_eq_true, Bool.not_eq_true'] at hs
  rcases h1 with ⟨f, hf, e⟩ | ⟨x, hx, e⟩
  · exact absurd e (by simpa using List.any_eq_false.1 hs.1.2 f hf)
  · exact absurd e (by simpa using List.any_eq_false.1 hs.2 x hx)

/-! ## 71 B: innsigelsen etter 33.6.2 -/

/-- **BH kan gjøre innsigelsen etter 33.6.2 om et varsel når de har bedt om dagene for det i et brev, og bare da.** Hva kravet bygger på, og hva TE har sagt eller byttet
før, betyr ikke noe. Et dokument med en forespørsel er ikke nok (VS-U156). -/
theorem innsigelsen_krever_bare_forespoerselen (K : Kjerne) (p : Kravpost) (v : Varsel) (hv : v.punkt = .p33_4) :
    kanGjoeres fasit K .frist p (.forSent .p33_6_2 [v]) = true ↔ ∃ f ∈ K.forespoersler, f.varsel = v := by
  simp [kanGjoeres, fasit, ulike, hv]

/-- To saker der BH har bedt om dagene for de samme varslene. -/
def likeForespoersler (K K' : Kjerne) : Prop := ∀ v, (∃ f ∈ K.forespoersler, f.varsel = v) ↔ ∃ f ∈ K'.forespoersler, f.varsel = v

theorem kanGjoeres_likt {K K' : Kjerne} (h : likeForespoersler K K') (p : Kravpost) (i : Innsigelse) : kanGjoeres fasit K .frist p i = kanGjoeres fasit K' .frist p i := by
  have h1 : ∀ v, (K.forespoersler.any fun f => decide (f.varsel = v)) = K'.forespoersler.any fun f => decide (f.varsel = v) := by
    intro v; rw [Bool.eq_iff_iff]; simpa using h v
  cases i with
  | ikkeHindret => rfl
  | annenForm => rfl
  | ingenJustering => rfl
  | forSent q bare => cases q <;> simp [kanGjoeres, innsigelsenPasser, h1]

theorem alleLedd_likt {f g : Kravpost → Ledd → Bool} (h : ∀ p l, f p l = g p l) (k : Krav) (sv : Svar) : alleLedd f k sv = alleLedd g k sv := by
  rw [show f = g from funext fun p => funext fun l => h p l]

/-- **Hva BH kan svare om fristen, avhenger bare av kravet som står, og hvilke varsler de har bedt om dagene for.** Er det likt i to saker, tas de samme svarene imot, uansett hva
TE har krevd og byttet før (funn 1–3). -/
theorem historien_er_uten_betydning_for_svaret (K K' : Kjerne) (h : likeForespoersler K K') (hk : K.spor.frist.krav = K'.spor.frist.krav) (sv : Svar) :
    svaretKanSendes fasit K .frist sv = svaretKanSendes fasit K' .frist sv := by
  have h1 : ∀ p l, Ledd.kanSendes fasit K .frist p l = Ledd.kanSendes fasit K' .frist p l := by
    intro p l
    simp only [Ledd.kanSendes, leddetKanSendes, show kanGjoeres fasit K .frist p = kanGjoeres fasit K' .frist p from funext (kanGjoeres_likt h p)]
  simp only [svaretKanSendes, Begge.hent, hk]
  rw [show Ledd.kanSendes fasit K .frist = Ledd.kanSendes fasit K' .frist from funext fun p => funext fun l => h1 p l]

/-- Et brev fra TE endrer aldri hvilke varsler BH har bedt om dagene for. -/
theorem te_endrer_ikke_forespoerslene (K : Kjerne) (b : Brev) (o om vs g) (hi : b.innhold = .te o om vs g) : likeForespoersler K (virkning fasit K b) := by
  intro v
  simp only [virkning, hi, List.mem_map]
  constructor
  · rintro ⟨f, hf, e⟩; exact ⟨_, ⟨f, hf, rfl⟩, (staar_etterTe ..).varsel.trans e⟩
  · rintro ⟨_, ⟨f, hf, rfl⟩, e⟩; exact ⟨f, hf, (staar_etterTe ..).varsel.symm.trans e⟩

/-- Varslene etter 33.4 fristen bygger på, uten `v`. -/
def deAndre (p : Kravpost) (v : Varsel) : List Varsel := unike (p.varsler.filter fun w => decide (w.punkt = .p33_4 ∧ w ≠ v))
/-- `x` dager for varselet BH spurte om, og `g w` for hvert av de andre. -/
def fordelingen (p : Kravpost) (v : Varsel) (x : Nat) (g : Varsel → Nat) : Oppgjoer := .deler ((v, x) :: (deAndre p v).map fun w => (w, g w))

theorem ulike_unike {β : Type} [DecidableEq β] (g : β → Nat) : ∀ l : List β, ulike (·.1) ((unike l).map fun w => (w, g w)) = true
  | [] => rfl
  | x :: l => by
    simp only [unike]
    split
    · exact ulike_unike g l
    · rename_i h
      simp only [List.map_cons, ulike, Bool.and_eq_true, List.all_eq_true]
      refine ⟨fun y hy => ?_, ulike_unike g l⟩
      obtain ⟨w, hw, rfl⟩ := List.mem_map.1 hy
      exact decide_eq_true fun e => h (e ▸ (mem_unike w l).1 hw)

theorem mem_deAndre (p : Kravpost) (v w : Varsel) : w ∈ deAndre p v ↔ w ∈ p.varsler ∧ w.punkt = .p33_4 ∧ w ≠ v := by
  rw [deAndre, mem_unike, List.mem_filter, decide_eq_true_eq]

theorem fordelingen_del (p : Kravpost) (v : Varsel) (x x' : Nat) (g : Varsel → Nat) (w : Varsel) (hw : w ≠ v) :
    (fordelingen p v x g).del w = (fordelingen p v x' g).del w := by
  simp [fordelingen, Oppgjoer.del, delen, List.find?_cons, hw.symm]

theorem fordelingen_ok (p : Kravpost) (v : Varsel) (hv : v.punkt = .p33_4) (x : Nat) (g : Varsel → Nat) : delerKanStemme .frist p [v] (fordelingen p v x g) = true := by
  simp only [fordelingen, delerKanStemme, Bool.and_eq_true, List.all_eq_true]
  have h1 : ∀ y ∈ (v, x) :: (deAndre p v).map (fun w => (w, g w)), (y.1 ∈ p.varsler ∨ y.1 = v) ∧ y.1.punkt = .p33_4 := by
    intro y hy
    rcases List.mem_cons.1 hy with rfl | hy
    · exact ⟨.inr rfl, hv⟩
    · obtain ⟨w, hw, rfl⟩ := List.mem_map.1 hy
      have := (mem_deAndre p v w).1 hw
      exact ⟨.inl this.1, this.2.1⟩
  refine ⟨⟨rfl, ?_⟩, fun y hy => ⟨⟨by simpa using (h1 y hy).1, by simp [(h1 y hy).2]⟩, fun z hz => by simp [(h1 y hy).2, (h1 z hz).2]⟩⟩
  simp only [ulike, Bool.and_eq_true, List.all_eq_true]
  refine ⟨fun y hy => ?_, ulike_unike g _⟩
  obtain ⟨w, hw, rfl⟩ := List.mem_map.1 hy
  exact decide_eq_true ((mem_deAndre p v w).1 hw).2.2

theorem fordelingen_fordelt (p : Kravpost) (v : Varsel) (x : Nat) (g : Varsel → Nat) : (fordelingen p v x g).fordelt ([v] ++ (Innsigelse.forSent .p33_6_2 [v]).andre p) = true := by
  simp only [fordelingen, Oppgjoer.fordelt, List.all_eq_true]
  intro w hw
  rw [List.any_eq_true]
  rcases List.mem_append.1 hw with hw | hw
  · exact ⟨(v, x), List.mem_cons_self _ _, by simp [List.mem_singleton.1 hw]⟩
  · refine ⟨(w, g w), List.mem_cons_of_mem _ (List.mem_map.2 ⟨w, (mem_deAndre p v w).2 ?_, rfl⟩), by simp⟩
    simpa [Innsigelse.andre, Innsigelse.punktet, Innsigelse.rammer] using hw

/-- Svaret der innsigelsen etter 33.6.2 om `v` gir 0 dager for `v` og `g w` for hvert av de andre, og ellers `x` for `v` og det samme for de andre. -/
def svaret3362 (p : Kravpost) (v : Varsel) (x : Nat) (g : Varsel → Nat) : Ledd := .hvis (.forSent .p33_6_2 [v]) (fordelingen p v 0 g) (.alltid (fordelingen p v x g))

theorem svaret3362_kan_sendes (K : Kjerne) (p : Kravpost) (f : Forespoersel) (hf : f ∈ K.forespoersler) (hv : f.varsel.punkt = .p33_4) (x : Nat) (g : Varsel → Nat) (n : Nat)
    (hp : p.oppgjoer = .sum n) (hx : (fordelingen p f.varsel x g).tall ≤ n) : Ledd.kanSendes fasit K .frist p (svaret3362 p f.varsel x g) = true := by
  have hk := (innsigelsen_krever_bare_forespoerselen K p f.varsel hv).2 ⟨f, hf, rfl⟩
  have h0 : (fordelingen p f.varsel 0 g).tall ≤ (fordelingen p f.varsel x g).tall := by simp [fordelingen, Oppgjoer.tall]
  have h1 : tallKanStemme fasit p (.forSent .p33_6_2 [f.varsel]) (fordelingen p f.varsel 0 g) (.alltid (fordelingen p f.varsel x g)) = true := by
    have ht : (Innsigelse.forSent .p33_6_2 [f.varsel]).tap p = true → (fordelingen p f.varsel 0 g).samlet = .sum 0 := by
      intro ht
      have : deAndre p f.varsel = [] := by
        rw [List.eq_nil_iff_forall_not_mem]
        intro w hw
        have hw := (mem_deAndre _ _ _).1 hw
        simp only [Innsigelse.tap, Bool.and_eq_true, List.isEmpty_iff] at ht
        have hm : w ∈ (Innsigelse.forSent .p33_6_2 [f.varsel]).andre p := List.mem_filter.2 ⟨hw.1, by simp [Innsigelse.punktet, Innsigelse.rammer, hw.2]⟩
        rw [ht.2] at hm; simp at hm
      simp [fordelingen, this, Oppgjoer.samlet]
    have hd : delerStaar p (.forSent .p33_6_2 [f.varsel]) (fordelingen p f.varsel 0 g) (fordelingen p f.varsel x g) = true := by
      simp only [delerStaar, Bool.and_eq_true, Bool.or_eq_true, List.all_eq_true]
      refine ⟨List.all_eq_true.2 fun y hy => ?_, .inr fun w hw => ?_⟩
      · rcases List.mem_cons.1 hy with rfl | hy
        · simp
        · obtain ⟨w, hw, rfl⟩ := List.mem_map.1 hy
          simp [Innsigelse.rammer, ((mem_deAndre _ _ _).1 hw).2.2]
      · have : w ≠ f.varsel := by simpa [Innsigelse.andre, Innsigelse.punktet, Innsigelse.rammer] using (List.mem_filter.1 hw).2 |> fun h => (by simpa [Innsigelse.punktet, Innsigelse.rammer] using h : _ ∧ _).2
        exact decide_eq_true (Nat.le_of_eq (fordelingen_del p f.varsel x 0 g w this))
    have hs : ikkeMer (fordelingen p f.varsel 0 g) (fordelingen p f.varsel x g) = true := by simp [ikkeMer, h0]
    simp only [tallKanStemme, hd, Tilfeller.innsigelser, List.all_nil, Tilfeller.alle, hs, Tilfeller.foerst]
    cases hq : (Innsigelse.forSent .p33_6_2 [f.varsel]).tap p with
    | false => simp [Innsigelse.er, hq]
    | true => simp [Innsigelse.er, ht hq]
  have h2 : ∀ y, y = 0 ∨ y = x → ikkeMer (fordelingen p f.varsel y g) p.oppgjoer = true := by
    rintro y (rfl | rfl) <;> rw [hp] <;> simp [ikkeMer] <;> right
    · exact Nat.le_trans h0 hx
    · exact hx
  have hsp : (Tilfeller.hvis (Innsigelse.forSent .p33_6_2 [f.varsel]) (fordelingen p f.varsel 0 g) (.alltid (fordelingen p f.varsel x g))).spurtOm = [f.varsel] := rfl
  have hfo : fordelingenSies p (.hvis (.forSent .p33_6_2 [f.varsel]) (fordelingen p f.varsel 0 g) (.alltid (fordelingen p f.varsel x g))) = true := by
    have h5 := fordelingen_fordelt p f.varsel
    simp only [fordelingenSies, hsp, Tilfeller.alle, h5, Bool.and_self, Bool.or_true]
  have he : ∀ y, (fordelingen p f.varsel y g).erSum = true := fun _ => rfl
  have hb : ∀ y, (fordelingen p f.varsel y g).erBegrenset = false := fun _ => rfl
  simp only [Ledd.kanSendes, svaret3362, Ledd.hvis, leddetKanSendes, Tilfeller.innsigelser, List.all_cons, List.all_nil, hk, Tilfeller.hver, h1, Tilfeller.alle, hsp, he, hb,
    h2 0 (.inl rfl), h2 x (.inr rfl), fordelingen_ok p f.varsel hv, hfo, Tilfeller.ellers]
  simp [hp, Oppgjoer.erSum, Innsigelse.er, begrenserJusteringen, usagtStemmer, Tilfeller.hver, Tilfeller.ellers, Tilfeller.innsigelser, fordelingen]

/-- Svaret som godkjenner de andre fristene, og gjør innsigelsen mot frist `n`. -/
def svaretMot (k : Krav) (n : Navn) (v : Varsel) (x : Nat) (g : Varsel → Nat) : Svar := k.map fun p => if p.navn = n then svaret3362 p v x g else .alltid p.oppgjoer

/-- **Har BH bedt om dagene i et brev, kan de alltid gjøre innsigelsen etter 33.6.2** (71 B), mot hver frist i kravet som står når saken ikke er stengt, og med den fordelingen
de vil, så lenge den til sammen ikke er mer enn kravet. Det gjelder uansett hva fristen bygger på, hva TE har byttet, og om de spurte i denne saken eller i en avsluttet
sak (`ar`). Innsigelsen tar bare dagene BH selv sier bygger på varselet de spurte om. -/
theorem innsigelsen_etter_33_6_2_kan_alltid_gjoeres (h : List Hendelse) (k : Krav) (hk : ((kjoer fasit h ar).kjerne.spor.hent .frist).krav = some k)
    (ho : erStengt fasit (kjoer fasit h ar).kjerne = false) (hb : (kjoer fasit h ar).kjerne.begynt = true) (f : Forespoersel) (hf : f ∈ (kjoer fasit h ar).kjerne.forespoersler)
    (hv : f.varsel.punkt = .p33_4) (n : Navn) (x : Nat) (g : Varsel → Nat) (hx : ∀ p ∈ k, p.navn = n → (fordelingen p f.varsel x g).tall ≤ p.oppgjoer.tall)
    (nr : Nat) (d : Dato) : gyldig fasit (kjoer fasit h ar).kjerne ⟨nr, d, .bh none ⟨none, some (svaretMot k n f.varsel x g)⟩ [] none, {}⟩ = true := by
  have hk' := kravet_er_tall ar h .frist k hk
  have h1 : ∀ k0 : Krav, (∀ p ∈ k0, p ∈ k) → alleLedd (Ledd.kanSendes fasit (kjoer fasit h ar).kjerne .frist) k0 (svaretMot k0 n f.varsel x g) = true := by
    intro k0
    induction k0 with
    | nil => exact fun _ => rfl
    | cons p k0 ih =>
      intro hs
      have hpk := hs p (List.mem_cons_self _ _)
      simp only [svaretMot, List.map_cons, alleLedd, Bool.and_eq_true]
      refine ⟨?_, ih fun q hq => hs q (List.mem_cons_of_mem _ hq)⟩
      split
      · rename_i hn
        have hq : p.oppgjoer = .sum p.oppgjoer.tall := by have := hk' p hpk; cases hq : p.oppgjoer <;> simp_all [Oppgjoer.erSum, Oppgjoer.kanKreves, Oppgjoer.tall]
        exact svaret3362_kan_sendes _ p f hf hv x g _ hq (hx p hpk hn)
      · have := godkjent_ledd (kjoer fasit h ar).kjerne .frist [p] (fun q hq => by rw [List.mem_singleton.1 hq]; exact hk' p hpk)
        simpa [alleLedd] using this
  have h2 : svaretKanSendes fasit (kjoer fasit h ar).kjerne .frist (svaretMot k n f.varsel x g) = true := by
    rw [svaretKanSendes, hk, Option.any_some, h1 k fun _ => id, Bool.true_and, Bool.or_eq_true]
    refine .inr (List.all_eq_true.2 fun l hl => ?_)
    obtain ⟨p, -, rfl⟩ := List.mem_map.1 hl
    split <;> simp [svaret3362, Ledd.hvis, Ledd.alltid, Tilfeller.innsigelser]
  exact (gyldig_bh_iff rfl).2 ⟨ho, hb, rfl, fun s => by cases s <;> first | rfl | exact h2, rfl, rfl, rfl, rfl, by simp⟩

/-! ## 68 A, 58 og 71 B: fordelingen av dagene -/

theorem naar_uten {α : Type} (T T' : List Innsigelse) : ∀ t : Tilfeller α, (∀ i ∈ t.innsigelser, i ∈ T ↔ i ∈ T') → t.naar T = t.naar T'
  | .alltid _, _ => rfl
  | .hvis i a nei, h => by
    simp only [Tilfeller.naar]
    rw [naar_uten T T' nei fun j hj => h j (List.mem_cons_of_mem _ hj)]
    have := h i (List.mem_cons_self _ _)
    by_cases hi : i ∈ T
    · simp [hi, this.1 hi]
    · simp [hi, mt this.2 hi]

/-- Innsigelsene som kommer etter den etter 33.6.2 i rekkefølgen: hindringen og 33.6.1. -/
def etter3362 (t : Tilfeller Oppgjoer) : List Innsigelse := t.innsigelser.filter fun i => decide (1 < i.plass)

/-- **Innsigelsen etter 33.6.2 tar ikke dagene BH godkjenner for et annet varsel** (58). Når den er i svaret, er tallet uten den, eller det er fordelt: Hvert varsel BH spurte om,
har 0, og hvert av de andre varslene fristen bygger på, har minst like mange dager som i tallet etter det, der også hindringen og innsigelsen etter 33.6.1 fører fram. Dagene for de
andre kan altså gå ned når BH også har en av de to innsigelsene (V27). -/
theorem andre_dager_gaar_ikke_under_neste_tall (K : Kjerne) (p : Kravpost) (t : Tilfeller Oppgjoer) (h : leddetKanSendes fasit K .frist p t = true)
    (om : List Varsel) (T : List Innsigelse) :
    t.naar T = t.naar (T.filter fun i => decide (i ≠ .forSent .p33_6_2 om)) ∨
    (∀ d, t.naar T = .deler d → ∀ y ∈ d, y.1 ∈ om → y.2 = 0) ∧
      ∀ v ∈ p.varsler, v.punkt = .p33_4 → v ∉ om → (t.naar (etter3362 t)).del v ≤ (t.naar T).del v := by
  have h3 := (ledd_gyldig h).2.1
  clear h
  induction t with
  | alltid a => exact .inl rfl
  | hvis i a nei ih =>
    simp only [Tilfeller.hver, Bool.and_eq_true] at h3
    have hr := (tall_gyldig h3.1).1
    by_cases hi : i = .forSent .p33_6_2 om
    · subst hi
      have he : etter3362 (.hvis (.forSent .p33_6_2 om) a nei) = nei.innsigelser := by
        have : ∀ j ∈ nei.innsigelser, decide (1 < j.plass) = true := fun j hj => decide_eq_true (hr j hj)
        simpa [etter3362, Tilfeller.innsigelser, Innsigelse.plass] using List.filter_eq_self.2 this
      have hn : (Tilfeller.hvis (.forSent .p33_6_2 om) a nei).naar nei.innsigelser = nei.foerst := by
        have : Innsigelse.forSent .p33_6_2 om ∉ nei.innsigelser := fun hj => Nat.lt_irrefl _ (hr _ hj)
        rw [Tilfeller.naar, if_neg this]; exact (foerst_naar nei).symm
      rw [he, hn]
      by_cases hT : Innsigelse.forSent .p33_6_2 om ∈ T
      · refine .inr ?_
        have hd := (tall_gyldig h3.1).2.2.2
        have ha : (Tilfeller.hvis (.forSent .p33_6_2 om) a nei).naar T = a := by rw [Tilfeller.naar, if_pos hT]
        rw [ha]
        simp only [delerStaar, Bool.and_eq_true] at hd
        refine ⟨fun d e y hy hm => ?_, fun v hv h4 hm => ?_⟩
        · subst e
          have := List.all_eq_true.1 hd.1 y hy
          simpa [Innsigelse.rammer, hm] using this
        · have h5 : (((Innsigelse.forSent .p33_6_2 om).andre p).all fun v => decide (nei.foerst.del v ≤ a.del v)) = true := by simpa [Innsigelse.er] using hd.2
          exact of_decide_eq_true (List.all_eq_true.1 h5 v (List.mem_filter.2 ⟨hv, by simp [Innsigelse.punktet, Innsigelse.rammer, h4, hm]⟩))
      · left
        have : Innsigelse.forSent .p33_6_2 om ∉ T.filter fun i => decide (i ≠ .forSent .p33_6_2 om) := by simp
        rw [Tilfeller.naar, Tilfeller.naar, if_neg hT, if_neg this]
        have e : T.filter (fun i => decide (i ≠ .forSent .p33_6_2 om)) = T :=
          List.filter_eq_self.2 fun j hj => decide_eq_true fun (e : j = _) => hT (e ▸ hj)
        rw [e]
    · have hT : i ∈ T.filter (fun i => decide (i ≠ .forSent .p33_6_2 om)) ↔ i ∈ T := by simp [hi]
      by_cases hiT : i ∈ T
      · exact .inl (by rw [Tilfeller.naar, Tilfeller.naar, if_pos hiT, if_pos (hT.2 hiT)])
      · have e1 : (Tilfeller.hvis i a nei).naar T = nei.naar T := by rw [Tilfeller.naar, if_neg hiT]
        have e2 : (Tilfeller.hvis i a nei).naar (T.filter fun i => decide (i ≠ .forSent .p33_6_2 om)) =
            nei.naar (T.filter fun i => decide (i ≠ .forSent .p33_6_2 om)) := by rw [Tilfeller.naar, if_neg (mt hT.1 hiT)]
        rw [e1, e2]
        by_cases hm : Innsigelse.forSent .p33_6_2 om ∈ nei.innsigelser
        · have hlt : i.plass < 1 := hr _ hm
          have e3 : etter3362 (.hvis i a nei) = etter3362 nei := by
            simp only [etter3362, Tilfeller.innsigelser]
            rw [List.filter_cons_of_neg]; simp; omega
          have e4 : (Tilfeller.hvis i a nei).naar (etter3362 nei) = nei.naar (etter3362 nei) := by
            rw [Tilfeller.naar, if_neg]
            intro hj
            have := of_decide_eq_true (List.mem_filter.1 hj).2
            omega
          rw [e3, e4]; exact ih h3.2
        · exact .inl (naar_uten _ _ nei fun j hj => by simp [show j ≠ .forSent .p33_6_2 om from fun e => hm (e ▸ hj)])

/-- **BH fordeler alle tallene** (68 A og 71 B): Bygger fristen også på et annet varsel enn dem BH gjør innsigelsen etter 33.6.2 om, har hvert tall i svaret en del for hvert
varsel, også for dem BH spurte om, uansett hvilke innsigelser som fører fram. Unntaket er et tall som er 0, og da er det 0 for alle. -/
theorem alle_tallene_er_fordelt (K : Kjerne) (p : Kravpost) (t : Tilfeller Oppgjoer) (h : leddetKanSendes fasit K .frist p t = true)
    (h1 : t.spurtOm ≠ []) (v : Varsel) (hv : v ∈ p.varsler) (h4 : v.punkt = .p33_4) (hm : v ∉ t.spurtOm) (T : List Innsigelse) :
    t.naar T = .sum 0 ∨ ∃ d, t.naar T = .deler d ∧ (∀ w ∈ t.spurtOm, ∃ x ∈ d, x.1 = w) ∧ ∀ w ∈ p.varsler, w.punkt = .p33_4 → ∃ x ∈ d, x.1 = w := by
  have hf : fordelingenSies p t = true := by simp only [leddetKanSendes, Bool.and_eq_true] at h; simpa [fasit] using h.2
  have ha : v ∈ (Innsigelse.forSent .p33_6_2 t.spurtOm).andre p := List.mem_filter.2 ⟨hv, by simp [Innsigelse.punktet, Innsigelse.rammer, h4, hm]⟩
  have h2 : t.alle (·.fordelt (t.spurtOm ++ (Innsigelse.forSent .p33_6_2 t.spurtOm).andre p)) = true := by
    simp only [fordelingenSies, Bool.or_eq_true, List.isEmpty_iff] at hf
    exact hf.resolve_left fun h => h.elim h1 fun h => by rw [h] at ha; simp at ha
  have h3 := alle_naar _ T t h2
  cases hq : t.naar T with
  | deler d =>
    simp only [hq, Oppgjoer.fordelt, List.all_eq_true, List.any_eq_true, decide_eq_true_eq] at h3
    refine .inr ⟨d, rfl, fun w hw => h3 w (List.mem_append.2 (.inl hw)), fun w hw h4 => h3 w (List.mem_append.2 ?_)⟩
    by_cases hw' : w ∈ t.spurtOm
    · exact .inl hw'
    · exact .inr (List.mem_filter.2 ⟨hw, by simp [Innsigelse.punktet, Innsigelse.rammer, h4, hw']⟩)
  | sum n => rw [hq] at h3; exact .inl (of_decide_eq_true h3)
  | form f => rw [hq] at h3; exact .inl (of_decide_eq_true h3)
  | begrenset f q => rw [hq] at h3; exact .inl (of_decide_eq_true h3)
  | ikkeSagt => rw [hq] at h3; exact .inl (of_decide_eq_true h3)

/-- Delene er til sammen aldri mer enn kravet, uansett hvilke innsigelser som fører fram. -/
theorem delene_er_ikke_mer_enn_kravet (h : List Hendelse) (k : Krav) (hk : ((kjoer fasit h ar).kjerne.spor.hent .frist).krav = some k) (p : Kravpost)
    (hp : p ∈ k) (t : Tilfeller Oppgjoer) (hl : leddetKanSendes fasit (kjoer fasit h ar).kjerne .frist p t = true) (T : List Innsigelse) (d)
    (hd : t.naar T = .deler d) : (d.map (·.2)).sum ≤ p.oppgjoer.tall := by
  have h1 := (H8 _ _ _ _ hl T T fun _ => id).2.1
  rw [hd] at h1
  simp only [ikkeMer, fristen_er_dager ar h k hk p hp, Bool.not_true, Bool.false_or, Bool.or_eq_true, decide_eq_true_eq] at h1
  exact h1.resolve_left (by simp [Oppgjoer.erSum])

/-! ## 67 B: innsigelsen etter 33.6.1 -/

/-- Svaret der dagene kom for sent: `f` dager for hver frist hvis innsigelsen fører fram, og ellers `g`. -/
def svaret3361 (k : Krav) (f g : Kravpost → Nat) : Svar := k.map fun p => .hvis (.forSent .p33_6_1) (.sum (f p)) (.alltid (.sum (g p)))

theorem svaret3361_kan_sendes (K : Kjerne) (f g : Kravpost → Nat) : ∀ k : Krav, (∀ p ∈ k, p.oppgjoer = .sum p.oppgjoer.tall ∧ f p ≤ g p ∧ g p ≤ p.oppgjoer.tall) →
    alleLedd (Ledd.kanSendes fasit K .frist) k (svaret3361 k f g) = true
  | [], _ => rfl
  | p :: k, h => by
    simp only [svaret3361, List.map_cons, alleLedd, Bool.and_eq_true]
    refine ⟨?_, svaret3361_kan_sendes K f g k fun q hq => h q (List.mem_cons_of_mem _ hq)⟩
    obtain ⟨h1, h2, h3⟩ := h p (List.mem_cons_self _ _)
    generalize p.oppgjoer.tall = n at h1 h3
    have h4 := Nat.le_trans h2 h3
    simp [Ledd.kanSendes, Ledd.hvis, leddetKanSendes, Tilfeller.innsigelser, Tilfeller.hver, Tilfeller.alle, Tilfeller.ellers, Tilfeller.foerst, Tilfeller.spurtOm,
      kanGjoeres, innsigelsenPasser, tallKanStemme, h1, h2, h3, h4, ikkeMer, Oppgjoer.erSum, Oppgjoer.tall, Innsigelse.tap, Innsigelse.er, delerStaar, delerKanStemme,
      fordelingenSies, Oppgjoer.erBegrenset, begrenserJusteringen, usagtStemmer]

/-- **BH kan alltid si at dagene kom for sent etter 33.6.1** (67 B), mot hver frist i kravet som står når saken ikke er stengt, med de to tallene de vil så lenge det første ikke er
høyere enn det andre, og det ikke er høyere enn kravet. Det gjelder uansett om TE har svart på en forespørsel, hva dagene bygger på og om de var krevd før. Kombinasjonene med andre
innsigelser er ikke med her. -/
theorem innsigelsen_etter_33_6_1_kan_alltid_gjoeres (h : List Hendelse) (k : Krav) (hk : ((kjoer fasit h ar).kjerne.spor.hent .frist).krav = some k)
    (ho : erStengt fasit (kjoer fasit h ar).kjerne = false) (hb : (kjoer fasit h ar).kjerne.begynt = true) (f g : Kravpost → Nat)
    (hf : ∀ p ∈ k, f p ≤ g p ∧ g p ≤ p.oppgjoer.tall) (nr : Nat) (d : Dato) :
    gyldig fasit (kjoer fasit h ar).kjerne ⟨nr, d, .bh none ⟨none, some (svaret3361 k f g)⟩ [] none, {}⟩ = true := by
  have h1 := svaret3361_kan_sendes (kjoer fasit h ar).kjerne f g k fun p hp => ⟨by
    have := kravet_er_tall ar h .frist k hk p hp
    cases hq : p.oppgjoer <;> simp_all [Oppgjoer.erSum, Oppgjoer.kanKreves, Oppgjoer.tall], hf p hp⟩
  have h2 : svaretKanSendes fasit (kjoer fasit h ar).kjerne .frist (svaret3361 k f g) = true := by
    rw [svaretKanSendes, hk, Option.any_some, h1, Bool.true_and, Bool.or_eq_true]
    refine .inr (List.all_eq_true.2 fun l hl => ?_)
    obtain ⟨p, -, rfl⟩ := List.mem_map.1 hl
    simp [Ledd.hvis, Tilfeller.innsigelser]
  exact (gyldig_bh_iff rfl).2 ⟨ho, hb, rfl, fun s => by cases s <;> first | rfl | exact h2, rfl, rfl, rfl, rfl, by simp⟩

/-! ## 59 B: den nye saken -/

/-- Kravene, svarene og forholdet følger ikke med. Forespørslene, varslene og datoene gjør det. Følger av definisjonen. -/
theorem det_som_foelger_med (K : Kjerne) : (nySak K.arv).kjerne.spor = ⟨{}, {}⟩ ∧ (nySak K.arv).kjerne.forhold = {} ∧ (nySak K.arv).kjerne.begynt = false ∧
    (nySak K.arv).kjerne.forespoersler = K.forespoersler ∧ (nySak K.arv).kjerne.bygdPaa = K.bygdPaa ∧ (nySak K.arv).kjerne.datoer = K.datoer ∧
    (nySak K.arv).kjerne.sendt = K.sendt := ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl⟩

end HeleBrev
