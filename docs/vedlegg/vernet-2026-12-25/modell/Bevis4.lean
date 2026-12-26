import Bevis3

/-! # Datoene (P10, P11 og P17) -/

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

/-- Hvert brev og dokument et krav, en påberopelse eller et svar på en forespørsel har bygd på, har en dato som ikke er senere, og det gjelder varslene til kravpostene og
påberopelsen som står. -/
structure DatoeneStemmer (K : Kjerne) : Prop where
  bygd : ∀ x ∈ K.bygdPaa, ∃ d, K.harDato x.1 d ∧ d ≤ x.2
  kravene : ∀ s k, (K.spor.hent s).krav = some k → ∀ p ∈ k, ∀ v ∈ p.varsler, (v.sted, K.kravdato.hent s) ∈ K.bygdPaa
  forholdet : ∀ p, K.forhold.paaberopt = some p → ∀ v ∈ p.varsler, (v.sted, K.paaberoptDato) ∈ K.bygdPaa

theorem datoen_etter_te {K : Kjerne} {b : Brev} {o om vs g} (hi : b.innhold = .te o om vs g) (s : Sted) :
    (virkning fasit K b).datoen s = K.datoenEtter b s := by cases s <;> simp only [virkning, hi, Kjerne.datoenEtter, Kjerne.datoen]

/-- Datokontrollen, regel for regel. -/
theorem datoene_kan_stemme {K : Kjerne} {p o om g} {b : Brev} (h : datoeneKanStemme fasit K p o om g b = true) :
    (∀ s ∈ b.steder, ∃ d, K.datoenEtter b s = some d) ∧ (∀ x ∈ byggerEtter K b.dato o om g, ∀ d, K.datoenEtter b x.1 = some d → d ≤ x.2) ∧
    (∀ y ∈ b.datoer, ∀ x ∈ K.bygdPaa, x.1 = .dokument y.1 → y.2 ≤ x.2) ∧
    ∀ y ∈ b.datoer, ∀ d, K.datoen (.dokument y.1) = some d → b.innhold.erKort = true ∧ y.2 ≠ d := by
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
    have hb : (virkning fasit K b).bygdPaa = unike (K.bygdPaa ++ byggerEtter K b.dato o om g) := by simp [virkning, hi]
    have hm : ∀ x, x ∈ (virkning fasit K b).bygdPaa ↔ x ∈ K.bygdPaa ∨ x ∈ byggerEtter K b.dato o om g := by intro x; rw [hb, mem_unike, List.mem_append]
    refine ⟨fun x hxm => ?_, fun s k hk p hp v hpv => ?_, fun p hp v hpv => ?_⟩
    · rcases (hm x).1 hxm with hxm | hxm
      · obtain ⟨d, hd, hle⟩ := hx.bygd x hxm
        cases hs : x.1 with
        | brev n => rw [hs] at hd; exact ⟨d, by simp only [Kjerne.harDato, virkning, hi]; exact List.mem_cons_of_mem _ hd, hle⟩
        | dokument n =>
          rw [hs] at hd
          obtain ⟨d', hd'⟩ : ∃ d', (virkning fasit K b).datoen (.dokument n) = some d' := by
            simp only [Kjerne.harDato, Kjerne.datoen] at hd
            simp only [virkning, hi, Kjerne.datoen, List.find?_append]
            cases b.datoer.find? (fun x => decide (x.1 = n)) with
            | none => exact ⟨d, by simpa using hd⟩
            | some y => exact ⟨y.2, rfl⟩
          refine ⟨d', hd', ?_⟩
          rcases find_datoer _ _ n d' (by simpa only [virkning, hi, Kjerne.datoen] using hd') with h | h
          · exact h3 _ h x hxm hs
          · have : some d' = some d := h.symm.trans hd
            rw [Option.some.inj this]; exact hle
      · have hs : x.1 ∈ b.steder := byggerEtter_steder K b.dato b o om vs g hi x hxm
        obtain ⟨d, hd⟩ := h1 _ hs
        exact ⟨d, harDato_av_datoen (by rw [datoen_etter_te hi]; exact hd), h2 x hxm d hd⟩
    · rw [hm]
      have hd : (virkning fasit K b).kravdato.hent s = if (kravetI (om.hent s)).isSome then b.dato else K.kravdato.hent s := by simp [virkning, hi]
      have hny : ∀ x, (∃ a, om.hent s = some a ∧ x ∈ (match some a with
          | some (.krever k tr v) => (Handling.krever k tr v).varsler.map fun (v : Varsel) => (v.sted, b.dato) | some (.viserTil vs og) => (Handling.viserTil vs og).varsler.map fun (v : Varsel) => (v.sted, K.kravdato.hent s) | _ => [])) →
          x ∈ byggerEtter K b.dato o om g := by
        rintro x ⟨a, ha, hx⟩
        exact List.mem_append.2 (.inl <| List.mem_append.2 <| .inr (List.mem_flatMap.2 ⟨s, by cases s <;> simp, by rw [ha]; exact hx⟩))
      rw [hd]
      rw [virkning_spor] at hk
      simp only [Spor.etter, hi] at hk
      have hy : ∀ k, (if fallerBort o then {} else K.spor.hent s : Spor).krav = some k → ∀ p ∈ k, ∀ v ∈ p.varsler, (v.sted, K.kravdato.hent s) ∈ K.bygdPaa := by
        split
        · simp
        · exact hx.kravene s
      generalize (if fallerBort o then {} else K.spor.hent s : Spor) = z at hy hk
      cases ho : om.hent s with
      | none => simp only [ho, Spor.etterTe] at hk; exact .inl (hy k hk p hp v hpv)
      | some a =>
        cases a with
        | krever k0 tr hv0 =>
          have : k0 = k := by simpa [ho, Spor.etterTe, fasit] using hk
          subst this
          exact .inr (hny _ ⟨_, ho, List.mem_map.2 ⟨v, List.mem_append.2 (.inl (List.mem_flatMap.2 ⟨p, hp, hpv⟩)), rfl⟩⟩)
        | trekker => simp [ho, Spor.etterTe] at hk
        | godtar => simp only [ho, Spor.etterTe] at hk; exact .inl (hy k hk p hp v hpv)
        | viserTil ws og =>
          obtain ⟨k0, hk0, rfl⟩ : ∃ k0, z.krav = some k0 ∧ k0.map (byttVarsel ws) = k := by simpa [ho, Spor.etterTe, fasit] using hk
          obtain ⟨q, hq, rfl⟩ := List.mem_map.1 hp
          rcases bytt_mem _ _ _ hpv with hpv | ⟨y, hw, rfl⟩
          · exact .inl (hy k0 hk0 q hq v hpv)
          · obtain ⟨z, hz, rfl⟩ := List.mem_map.1 hw
            exact .inr (hny _ ⟨_, ho, List.mem_map.2 ⟨z.2.2, List.mem_append.2 (.inl (List.mem_map.2 ⟨z, (List.mem_filter.1 hz).1, rfl⟩)), rfl⟩⟩)
    · rw [hm]
      simp only [virkning, hi] at hp ⊢
      cases o with
      | none => exact .inl (hx.forholdet p hp v hpv)
      | some a =>
        cases a with
        | paaberoper q =>
          have : q = p := by simpa [Forhold.etterTe] using hp
          subst this
          exact .inr (List.mem_append.2 (.inl <| List.mem_append.2 (.inl (List.mem_map.2 ⟨v, hpv, rfl⟩))))
        | trekker => simp [Forhold.etterTe] at hp
        | godtarAvslaget => exact .inl (hx.forholdet p (by simpa [Forhold.etterTe] using hp) v hpv)
        | korrigererDatoen d =>
          obtain ⟨q, hq, rfl⟩ : ∃ q, K.forhold.paaberopt = some q ∧ { q with dato := d } = p := by simpa [Forhold.etterTe] using hp
          exact .inl (hx.forholdet q hq v hpv)
        | viserTil ws =>
          obtain ⟨q, hq, rfl⟩ : ∃ q, K.forhold.paaberopt = some q ∧ { q with varsler := bytt ws q.varsler } = p := by simpa [Forhold.etterTe] using hp
          rcases bytt_mem _ _ _ hpv with hpv | ⟨y, hy, rfl⟩
          · exact .inl (hx.forholdet q hq v hpv)
          · exact .inr (List.mem_append.2 (.inl <| List.mem_append.2 (.inl (List.mem_map.2 ⟨y, hy, rfl⟩))))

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
      b.innhold.erKort = true ∧ ∃ d', (n, d') ∈ b.datoer ∧ d' ≠ d ∧ (virkning fasit K b).datoen (.dokument n) = some d' := by
  cases hi : b.innhold with
  | bh t om vs g => exact .inl (by simpa [virkning, hi, Kjerne.datoen] using h)
  | te o om vs g =>
    obtain ⟨-, -, -, h4⟩ := datoene_kan_stemme ((gyldig_te_iff hi).1 hg).datoene
    cases hf : b.datoer.find? (fun x => decide (x.1 = n)) with
    | none => exact .inl (by simpa [virkning, hi, Kjerne.datoen, List.find?_append, hf] using h)
    | some y =>
      have hy := List.mem_of_find?_eq_some hf
      have hn : y.1 = n := by simpa using List.find?_some hf
      obtain ⟨h5, h6⟩ := h4 y hy d (hn ▸ h)
      exact .inr ⟨hi ▸ h5, y.2, hn ▸ hy, h6, by simp [virkning, hi, Kjerne.datoen, List.find?_append, hf]⟩

/-- **TE kan rette datoen for et dokument når som helst, også når kravet er trukket og saken stengt, men bare til en annen dato** som ikke er senere enn brevet eller et
krav eller en påberopelse som har bygd på dokumentet (P11, P17, MM-U63 og OV-U150 punkt 7). -/
theorem datoen_kan_rettes (K : Kjerne) (nr : Nat) (dag : Dato) (n : Nat) (d d' : Dato) (hb : K.begynt = true) (h : K.datoen (.dokument n) = some d) :
    gyldig fasit K ⟨nr, dag, .te none ⟨none, none⟩ [] [], [(n, d')]⟩ = true ↔
      d' ≠ d ∧ d' ≤ dag ∧ (∀ p, K.forhold.paaberopt = some p → p.dato ≤ dag) ∧ ∀ x ∈ K.bygdPaa, x.1 = .dokument n → d' ≤ x.2 := by
  rw [gyldig_te_iff rfl]
  constructor
  · intro hg
    have h1 := hg.datoene
    obtain ⟨-, -, h3, h4⟩ := datoene_kan_stemme h1
    simp only [datoeneKanStemme, Bool.and_eq_true, fasit, Bool.not_true, Bool.false_or, List.all_cons, List.all_nil, decide_eq_true_eq] at h1
    refine ⟨(h4 (n, d') (by simp) d h).2, h1.1.1.1.1.2.1, fun p hp => ?_, fun x hx e => h3 (n, d') (by simp) x hx e⟩
    have := h1.1.1.1.1.1
    simpa [Forhold.etterTe, hp] using this
  · rintro ⟨h1, h2, h3, h4⟩
    refine ⟨.inr rfl, rfl, .inl hb, rfl, fun s => by cases s <;> rfl, rfl, rfl, ?_, rfl⟩
    have h5 : K.forhold.paaberopt.all (fun p => decide (p.dato ≤ dag)) = true := by
      cases hq : K.forhold.paaberopt with
      | none => rfl
      | some p => simpa using h3 p hq
    have h6 : (K.bygdPaa.all fun x => decide (x.1 ≠ .dokument n ∨ d' ≤ x.2)) = true :=
      List.all_eq_true.2 fun x hx => decide_eq_true (Decidable.or_iff_not_imp_left.2 fun e => h4 x hx (Decidable.not_not.1 e))
    simp [datoeneKanStemme, Forhold.etterTe, h5, h2, h6, h, h1, Brev.steder, Innhold.varsler, Begge.hent, byggerEtter, ulike, Innhold.erKort, OmForholdet.grunn, kravetI]
    all_goals first | exact .inr fun a b hx => Decidable.or_iff_not_imp_left.2 fun e => h4 (a, b) hx (Decidable.not_not.1 e) | skip

end HeleBrev
