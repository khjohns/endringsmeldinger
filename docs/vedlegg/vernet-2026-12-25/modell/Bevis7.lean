import Bevis6

/-! # Den generelle regelen (81 A, 82 B og 83 A), og det subsidiære frafallet

**Kan BH sende et svar, kan de også sende det med hver av innsigelsene, uten å ta bort et annet valg.** `den_generelle_regelen` sier det om hele brevet, etter hvert forløp.

Vilkåret er hva kravet gjelder, og ikke et valg BH gjør i svaret: Innsigelsen etter 34.3.3 gjelder en kravpost TE krever etter enhetspriser, og merknaden etter 34.4 en TE krever som regningsarbeid (VS-U167). -/

namespace HeleBrev

variable (ar : Arv)

/-- Innsigelsene om at et varsel eller et svar mangler eller kom for sent. `n` er navnet på kravposten eller fristen, og `mot` er varslene den gjelder. Er det ingen, mangler varselet. -/
inductive Varselinnsigelse
  | etter32_2
  /-- 33.4 for fristen og 34.1.2 for vederlaget -/
  | etterHovedvarselet (s : Slag)
  /-- forespørselen i et brev fra BH, eller i et dokument med datoen `d` som BH oppgir -/
  | etter33_6_2 (st : Sted) (d : Dato)
  | etter33_6_1 (n : Navn)
  | etter34_1_3 (n : Navn) (mot : List Varsel)
  | etter34_3_3 (n : Navn) (mot : List Varsel)
  | etter34_4 (n : Navn) (mot : List Varsel)

/-- Innsigelsen gjelder vederlaget eller fristen, og ellers forholdet. -/
def Varselinnsigelse.slag : Varselinnsigelse → Option Slag
  | .etter32_2 => none
  | .etterHovedvarselet s => some s
  | .etter33_6_2 .. | .etter33_6_1 _ => some .frist
  | .etter34_1_3 .. | .etter34_3_3 .. | .etter34_4 .. => some .vederlag

/-- Svaret på forholdet med innsigelsen etter 32.2. -/
def medInnsigelsen : Tilfeller Standpunkt → Tilfeller Standpunkt
  | .alltid a => .hvis (.forSent .p32_2) .avslaatt (.alltid a)
  | t => t

/-- Endringen `g` av det BH skriver for kravposten eller fristen med navnet `n`. -/
def iPosten (n : Navn) (g : Kravpost → Utfylt → Utfylt) (p : Kravpost) (x : Utfylt) : Utfylt := if p.navn = n then g p x else x

/-- Svaret på kravet `k` med innsigelsen. -/
def Utfylling.med (k : Krav) (u : Utfylling) : Varselinnsigelse → Utfylling
  | .etter32_2 => u
  | .etterHovedvarselet _ => { u with forSent := true }
  | .etter33_6_2 st _ => u.medSvaretForSent st
  | .etter33_6_1 n => u.endre k (iPosten n fun _ => Utfylt.med33_6_1)
  | .etter34_1_3 n mot => u.endre k (iPosten n fun _ => Utfylt.med34_1_3 mot)
  | .etter34_3_3 n mot => u.endre k (iPosten n (Utfylt.med34_3_3 mot))
  | .etter34_4 n mot => u.endre k (iPosten n fun _ => Utfylt.med34_4 mot)

def Kjerne.kravet (K : Kjerne) (s : Slag) : Krav := (K.spor.hent s).krav.getD []

/-- Svarene på vederlaget og fristen med innsigelsen. -/
def svareneMed (K : Kjerne) (i : Varselinnsigelse) (om : Begge (Option Utfylling)) : Begge (Option Utfylling) :=
  .lag fun s => if i.slag = some s then (om.hent s).map fun u => u.med (K.kravet s) i else om.hent s
def forholdetMed (i : Varselinnsigelse) (t : Option (Tilfeller Standpunkt)) : Option (Tilfeller Standpunkt) := if i.slag = none then t.map medInnsigelsen else t

/-- Datoene BH oppgir i brevet med innsigelsen. Viser de til et dokument for første gang i brevet, oppgir de datoen for det. -/
def datoeneMed (i : Varselinnsigelse) (om : Begge (Option Utfylling)) (datoer : List (Nat × Dato)) : List (Nat × Dato) := match i, om.frist with
  | .etter33_6_2 (.dokument n) d, some u => if .dokument n ∈ u.svaretForSent then datoer else (n, d) :: datoer
  | _, _ => datoer

/-- Det innsigelsen må handle om: Varslene er blant dem kravposten viser til, og forespørselen står i et brev der BH har spurt, eller i et dokument som ikke er senere enn dagen `idag`. -/
def Varselinnsigelse.finnes (K : Kjerne) (idag : Dato) : Varselinnsigelse → Prop
  | .etter32_2 | .etterHovedvarselet _ | .etter33_6_1 _ => True
  | .etter33_6_2 (.brev nr) _ => K.harSpurt nr = true
  | .etter33_6_2 (.dokument _) d => d ≤ idag
  | .etter34_1_3 n mot => ∀ p ∈ K.kravet .vederlag, p.navn = n → p.har .p34_1_3 mot = true
  | .etter34_3_3 n mot => ∀ p ∈ K.kravet .vederlag, p.navn = n → p.har .p34_3_3 mot = true
  | .etter34_4 n mot => ∀ p ∈ K.kravet .vederlag, p.navn = n → p.har .p34_4 mot = true

/-- Varslene innsigelsen etter `q` gjelder, når BH har den mot kravposten. -/
def Utfylt.mot (x : Utfylt) (q : Punkt) : Option (List Varsel) := match x.resten, q with
  | .beloep b _, .p34_1_3 => b.map (·.1)
  | .form m _ _ _, .p34_1_3 => m
  | .form _ m _ _, .p34_3_3 => m
  | .dager b _, .p33_6_1 => b.map fun _ => []
  | _, .p34_4 => x.merknad
  | _, _ => none

/-- BH har innsigelsen etter `q` mot kravposten, og den gjelder alle varslene i `mot`. -/
def harMot (q : Punkt) (mot : List Varsel) (x : Utfylt) : Prop := ∃ m, x.mot q = some m ∧ ∀ v ∈ mot, v ∈ m

/-- Innsigelsen står i svaret på kravet `k`. -/
def Utfylling.har (k : Krav) (u : Utfylling) : Varselinnsigelse → Prop
  | .etter32_2 => True
  | .etterHovedvarselet _ => u.forSent = true
  | .etter33_6_2 st _ => st ∈ u.svaretForSent
  | .etter33_6_1 n => ∀ y ∈ List.zip k u.poster, y.1.navn = n → harMot .p33_6_1 [] y.2
  | .etter34_1_3 n mot => ∀ y ∈ List.zip k u.poster, y.1.navn = n → harMot .p34_1_3 mot y.2
  | .etter34_3_3 n mot => ∀ y ∈ List.zip k u.poster, y.1.navn = n → harMot .p34_3_3 mot y.2
  | .etter34_4 n mot => ∀ y ∈ List.zip k u.poster, y.1.navn = n → harMot .p34_4 mot y.2

/-! ## Valgene som står -/

/-- Valget er det samme, eller BH hadde ikke sagt noe. -/
def staarValget {β : Type} (foer naa : Option β) : Prop := foer = none ∨ naa = foer
/-- Det samme for varslene en innsigelse gjelder: De som sto der, står fortsatt. -/
def staarVarslene (foer naa : Option (List Varsel)) : Prop := ∀ m, foer = some m → ∃ m', naa = some m' ∧ ∀ v ∈ m, v ∈ m'
def staarResten : Rest → Rest → Prop
  | .dager b e, .dager b' e' => staarValget b b' ∧ e' = e
  | .beloep b e, .beloep b' e' => staarVarslene (b.map (·.1)) (b'.map (·.1)) ∧ staarValget (b.map (·.2)) (b'.map (·.2)) ∧ e' = e
  | .form m n g h, .form m' n' g' h' => staarVarslene m m' ∧ staarVarslene n n' ∧ g' = g ∧ staarValget h h'
  | _, _ => False
/-- Det BH skrev for kravposten, står. `ny` er at innsigelsen etter 33.6.2 er ny. Da sa BH ikke noe om den for kravposten. -/
def Utfylt.staar (ny : Prop) (x x' : Utfylt) : Prop :=
  x'.forSent = x.forSent ∧ (x'.svaretForSent = x.svaretForSent ∨ (ny ∧ x.svaretForSent = .ingenting)) ∧ staarResten x.resten x'.resten ∧ x'.berOmTilbud = x.berOmTilbud ∧ staarVarslene x.merknad x'.merknad
def parvis (r : Utfylt → Utfylt → Prop) : List Utfylt → List Utfylt → Prop
  | [], [] => True
  | x :: l, x' :: l' => r x x' ∧ parvis r l l'
  | _, _ => False
/-- Alt BH valgte i svaret, står. -/
def Utfylling.staar (u u' : Utfylling) : Prop :=
  (u.forSent = true → u'.forSent = true) ∧ (∀ n ∈ u.svaretForSent, n ∈ u'.svaretForSent) ∧ u'.ikkeHindret = u.ikkeHindret ∧ parvis (Utfylt.staar (u.svaretForSent = [])) u.poster u'.poster
/-- Det BH ellers mener om forholdet, står, og en innsigelse de hadde, også. -/
def staarForholdet (t t' : Tilfeller Standpunkt) : Prop := t'.ellers = t.ellers ∧ ∀ i ∈ t.innsigelser, i ∈ t'.innsigelser

theorem staarVarslene_self (m : Option (List Varsel)) : staarVarslene m m := fun l h => ⟨l, h, fun _ h => h⟩
theorem staarVarslene_og (m : Option (List Varsel)) (mot : List Varsel) : staarVarslene m (some (ogMot m mot)) := by
  rintro l rfl; exact ⟨_, rfl, fun v hv => List.mem_append.2 (.inl hv)⟩
theorem staarResten_self (r : Rest) : staarResten r r := by
  cases r <;> simp [staarResten, staarValget, staarVarslene_self]
theorem Utfylt.staar_self (ny : Prop) (x : Utfylt) : x.staar ny x := ⟨rfl, .inl rfl, staarResten_self _, rfl, staarVarslene_self _⟩
theorem parvis_self {r : Utfylt → Utfylt → Prop} (h : ∀ x, r x x) : ∀ l, parvis r l l
  | [] => trivial
  | x :: l => ⟨h x, parvis_self h l⟩
theorem Utfylling.staar_self (u : Utfylling) : u.staar u := ⟨id, fun _ h => h, rfl, parvis_self (Utfylt.staar_self _) _⟩
theorem parvis_endre {r : Utfylt → Utfylt → Prop} {g : Kravpost → Utfylt → Bool} {f : Kravpost → Utfylt → Utfylt} : ∀ (k : Krav) (l : List Utfylt),
    (∀ p ∈ k, ∀ x, g p x = true → r x (f p x)) → alleLedd g k l = true → parvis r l (List.zipWith f k l)
  | [], [], _, _ => trivial
  | p :: k, x :: l, h, hl => by
    simp only [alleLedd, Bool.and_eq_true] at hl
    exact ⟨h p (List.mem_cons_self _ _) x hl.1, parvis_endre k l (fun q hq => h q (List.mem_cons_of_mem _ hq)) hl.2⟩
  | [], _ :: _, _, hl => by simp [alleLedd] at hl
  | _ :: _, [], _, hl => by simp [alleLedd] at hl
theorem parvis_map {r : Utfylt → Utfylt → Prop} {f : Utfylt → Utfylt} : ∀ l : List Utfylt, (∀ x ∈ l, r x (f x)) → parvis r l (l.map f)
  | [], _ => trivial
  | x :: l, h => ⟨h x (List.mem_cons_self _ _), parvis_map l fun y hy => h y (List.mem_cons_of_mem _ hy)⟩
/-- Hver kravpost i det endrede svaret er endringen av den BH fylte ut. -/
theorem endret_post {g : Kravpost → Utfylt → Bool} {f : Kravpost → Utfylt → Utfylt} : ∀ (k : Krav) (l : List Utfylt), alleLedd g k l = true →
    ∀ y ∈ List.zip k (List.zipWith f k l), y.1 ∈ k ∧ ∃ x, g y.1 x = true ∧ y.2 = f y.1 x
  | [], [], _, y, hy => by simp at hy
  | p :: k, x :: l, hl, y, hy => by
    simp only [alleLedd, Bool.and_eq_true] at hl
    simp only [List.zipWith_cons_cons, List.zip_cons_cons, List.mem_cons] at hy
    rcases hy with rfl | hy
    · exact ⟨List.mem_cons_self _ _, x, hl.1, rfl⟩
    · have := endret_post k l hl.2 y hy
      exact ⟨List.mem_cons_of_mem _ this.1, this.2⟩
  | [], _ :: _, hl, _, _ => by simp [alleLedd] at hl
  | _ :: _, [], hl, _, _ => by simp [alleLedd] at hl

/-! ## Én innsigelse mot én kravpost eller frist -/

/-- Kan innsigelsen legges til for kravposten, kan hele svaret sendes med den. Alt BH valgte, står, og innsigelsen er med. -/
theorem i_posten {K : Kjerne} {s : Slag} {u : Utfylling} {k : Krav} (hk : (K.spor.hent s).krav = some k) (h : svaretKanSendes fasit K s u = true) (n : Navn) (g : Kravpost → Utfylt → Utfylt) (q : Punkt) (mot : List Varsel)
    (hg : ∀ p ∈ k, p.navn = n → ∀ x, x.kanSendes fasit s u p = true → (g p x).kanSendes fasit s u p = true ∧ harMot q mot (g p x) ∧ x.staar (u.svaretForSent = []) (g p x))
    (h1 : ∀ p x, (g p x).forSent = x.forSent ∧ (g p x).svaretForSent = x.svaretForSent) :
    svaretKanSendes fasit K s (u.endre k (iPosten n g)) = true ∧ (∀ y ∈ List.zip k (u.endre k (iPosten n g)).poster, y.1.navn = n → harMot q mot y.2) ∧ u.staar (u.endre k (iPosten n g)) := by
  have gy := (svar_gyldig_iff hk).1 h
  refine ⟨endre_kan_sendes hk h _ (fun p hp x hx => ?_) (fun p x => ?_), fun y hy hn => ?_, ⟨id, fun _ h => h, rfl, parvis_endre k u.poster (fun p hp x hx => ?_) gy.postene⟩⟩
  · unfold iPosten; split
    · exact (hg p hp ‹_› x hx).1
    · exact hx
  · unfold iPosten; split
    · exact h1 p x
    · exact ⟨rfl, rfl⟩
  · obtain ⟨hp, x, hx, e⟩ := endret_post k u.poster gy.postene y hy
    rw [e, iPosten, if_pos hn]
    exact (hg y.1 hp hn x hx).2.1
  · unfold iPosten; split
    · exact (hg p hp ‹_› x hx).2.2
    · exact x.staar_self _

theorem med33_6_1_staar (ny : Prop) (x : Utfylt) : x.staar ny x.med33_6_1 := by
  refine ⟨rfl, .inl rfl, ?_, rfl, staarVarslene_self _⟩
  unfold Utfylt.med33_6_1
  cases x.resten with
  | dager b e => cases b <;> simp [staarResten, staarValget]
  | _ => exact staarResten_self _

theorem med34_1_3_staar (ny : Prop) (x : Utfylt) (mot : List Varsel) : x.staar ny (x.med34_1_3 mot) := by
  refine ⟨rfl, .inl rfl, ?_, rfl, staarVarslene_self _⟩
  unfold Utfylt.med34_1_3
  cases x.resten with
  | dager => exact staarResten_self _
  | beloep b e => exact ⟨staarVarslene_og _ _, by cases b <;> simp [staarValget], rfl⟩
  | form m n g h => exact ⟨staarVarslene_og _ _, staarVarslene_self _, rfl, .inr rfl⟩

/-- Sier BH noe om enhetsprisene hvis kravets oppgjørsform gjelder, er det aldri regningsarbeid. -/
theorem hvis_kravets_form {s : Slag} {u : Utfylling} {p : Kravpost} {x : Utfylt} {m n : Option (List Varsel)} {g h : Option Form} (hr : x.resten = .form m n g h) (hx : x.kanSendes fasit s u p = true) : h ≠ some .regning := by
  rintro rfl
  simp [Utfylt.kanSendes, hr, Rest.stemmer] at hx

theorem med34_3_3_staar (ny : Prop) {s : Slag} {u : Utfylling} {p : Kravpost} (x : Utfylt) (mot : List Varsel) (hx : x.kanSendes fasit s u p = true) : x.staar ny (x.med34_3_3 mot p) := by
  refine ⟨rfl, .inl rfl, ?_, rfl, staarVarslene_self _⟩
  unfold Utfylt.med34_3_3
  cases hr : x.resten with
  | dager => exact staarResten_self _
  | beloep => exact staarResten_self _
  | form m n g h =>
    refine ⟨staarVarslene_self _, staarVarslene_og _ _, rfl, ?_⟩
    have := hvis_kravets_form hr hx
    rcases h with _ | h
    · exact .inl rfl
    · refine .inr (if_neg fun e => ?_)
      have := e.2
      simp_all

theorem med34_4_staar (ny : Prop) (x : Utfylt) (mot : List Varsel) : x.staar ny (x.med34_4 mot) := ⟨rfl, .inl rfl, staarResten_self _, rfl, staarVarslene_og _ _⟩

/-! ## Den generelle regelen -/

/-- **Den generelle regelen for svaret på et krav:** Kan svaret sendes, kan det også sendes med innsigelsen. Innsigelsen er med, og alt BH valgte, står. -/
theorem svaret_med_innsigelsen (h : List Hendelse) (idag : Dato) (s : Slag) (u : Utfylling) (i : Varselinnsigelse) (hs : i.slag = some s) (hu : svaretKanSendes fasit (kjoer fasit h ar).kjerne s u = true)
    (hi : i.finnes (kjoer fasit h ar).kjerne idag)
    (h33 : ∀ n mot, i = .etter34_3_3 n mot → ∀ p ∈ (kjoer fasit h ar).kjerne.kravet .vederlag, p.navn = n → p.oppgjoer.erEnhetspriser = true)
    (h44 : ∀ n mot, i = .etter34_4 n mot → ∀ p ∈ (kjoer fasit h ar).kjerne.kravet .vederlag, p.navn = n → p.oppgjoer = .form .regning) :
    let K := (kjoer fasit h ar).kjerne
    svaretKanSendes fasit K s (u.med (K.kravet s) i) = true ∧ (u.med (K.kravet s) i).har (K.kravet s) i ∧ u.staar (u.med (K.kravet s) i) := by
  intro K
  obtain ⟨k, hk, -⟩ := svar_gyldig hu
  have g := (svar_gyldig_iff hk).1 hu
  have e : K.kravet s = k := by simp [Kjerne.kravet, K, hk]
  have ved : s = .vederlag → u.svaretForSent = [] ∧ u.ikkeHindret = false := by
    rintro rfl; exact ⟨by simpa using g.svaret, by simpa using g.hindret⟩
  cases i <;> simp only [Varselinnsigelse.slag, Option.some.injEq, reduceCtorEq] at hs <;> subst hs <;> rw [e] <;> simp only [Utfylling.med, Utfylling.har]
  case etterHovedvarselet =>
    exact ⟨varselet_kan_alltid_angripes ar h _ u hu, trivial, fun _ => rfl, fun _ h => h, rfl, parvis_self (Utfylt.staar_self _) _⟩
  case etter33_6_2 st d =>
    have := svaret_kan_alltid_angripes ar h u st hu (by cases st with | dokument _ => rfl | brev _ => exact hi)
    refine ⟨this.2, this.1, ?_⟩
    unfold Utfylling.medSvaretForSent
    split
    · exact u.staar_self
    split
    · rename_i h0
      have h0 := List.isEmpty_iff.1 h0
      refine ⟨id, by simp [h0], rfl, parvis_map _ fun x hx => ⟨rfl, .inr ⟨h0, ?_⟩, staarResten_self _, rfl, staarVarslene_self _⟩⟩
      have : ∀ (k : Krav) (l : List Utfylt), alleLedd (Utfylt.kanSendes fasit .frist u) k l = true → ∀ x ∈ l, ∃ p, x.kanSendes fasit .frist u p = true := by
        intro k; induction k with
        | nil => intro l hl; cases l <;> simp_all [alleLedd]
        | cons p k ih =>
          intro l hl; cases l with
          | nil => simp
          | cons y l =>
            simp only [alleLedd, Bool.and_eq_true] at hl
            intro x hx; rcases List.mem_cons.1 hx with rfl | hx
            · exact ⟨p, hl.1⟩
            · exact ih l hl.2 x hx
      obtain ⟨p, hp⟩ := this k u.poster g.postene x hx
      exact uten_svarinnsigelsen h0 hp
    · exact ⟨id, fun _ h => List.mem_cons_of_mem _ h, rfl, parvis_self (Utfylt.staar_self _) _⟩
  case etter33_6_1 n =>
    refine i_posten hk hu n _ .p33_6_1 [] (fun p hp _ x hx => ?_) fun _ _ => ⟨rfl, rfl⟩
    have := dagene_kan_alltid_angripes u p x hx (fristen_er_dager ar h k hk p hp)
    refine ⟨this.2, ?_, med33_6_1_staar _ x⟩
    obtain ⟨b, e, he⟩ := this.1
    exact ⟨[], by simp [Utfylt.mot, he], by simp⟩
  case etter34_1_3 n mot =>
    have hi : ∀ p ∈ K.kravet .vederlag, p.navn = n → p.har .p34_1_3 mot = true := hi
    rw [e] at hi
    refine i_posten hk hu n _ .p34_1_3 mot (fun p hp hn x hx => ?_) fun _ _ => ⟨rfl, rfl⟩
    refine ⟨saerskilt_varsel_kan_alltid_angripes u p x mot hx (ved rfl).1 (ved rfl).2 (hi p hp hn), ?_, med34_1_3_staar _ x mot⟩
    cases hr : x.resten with
    | dager => simp [Utfylt.kanSendes, hr, Rest.stemmer] at hx
    | beloep b e => exact ⟨_, by simp [Utfylt.mot, Utfylt.med34_1_3, hr]; rfl, mot_ogMot _ _⟩
    | form m m' g h => exact ⟨_, by simp [Utfylt.mot, Utfylt.med34_1_3, hr]; rfl, mot_ogMot _ _⟩
  case etter34_3_3 n mot =>
    have hi : ∀ p ∈ K.kravet .vederlag, p.navn = n → p.har .p34_3_3 mot = true := hi
    have h33 : ∀ p ∈ K.kravet .vederlag, p.navn = n → p.oppgjoer.erEnhetspriser = true := h33 n mot rfl
    rw [e] at hi h33
    refine i_posten hk hu n _ .p34_3_3 mot (fun p hp hn x hx => ?_) fun _ _ => ⟨rfl, rfl⟩
    refine ⟨justeringsvarselet_kan_alltid_angripes u p x mot hx (ved rfl).1 (ved rfl).2 (h33 p hp hn) (hi p hp hn), ?_, med34_3_3_staar _ x mot hx⟩
    cases hr : x.resten with
    | dager => simp [Utfylt.kanSendes, hr, Rest.stemmer] at hx
    | beloep b c =>
      have := h33 p hp hn
      simp only [Utfylt.kanSendes, hr, Rest.stemmer, Bool.and_eq_true] at hx
      have := hx.1.1.1.1.1.1.1.2
      cases ho : p.oppgjoer <;> simp_all [Oppgjoer.erSum, Oppgjoer.erEnhetspriser]
    | form m m' g h => exact ⟨_, by simp [Utfylt.mot, Utfylt.med34_3_3, hr]; rfl, mot_ogMot _ _⟩
  case etter34_4 n mot =>
    have hi : ∀ p ∈ K.kravet .vederlag, p.navn = n → p.har .p34_4 mot = true := hi
    have h44 : ∀ p ∈ K.kravet .vederlag, p.navn = n → p.oppgjoer = .form .regning := h44 n mot rfl
    rw [e] at hi h44
    refine i_posten hk hu n _ .p34_4 mot (fun p hp hn x hx => ?_) fun _ _ => ⟨rfl, rfl⟩
    exact ⟨merknaden_kan_alltid_legges_til u p x mot hx (h44 p hp hn) (hi p hp hn), ⟨_, by simp [Utfylt.mot, Utfylt.med34_4]; rfl, mot_ogMot _ _⟩, med34_4_staar _ x mot⟩

/-- **Innsigelsen etter 32.2 kan alltid legges til** svaret på forholdet, også når BH frafaller pålegget (82 B), og når TE ikke påberoper en endring (83 A). -/
theorem varselet_etter_32_2_kan_angripes (K : Kjerne) (t : Tilfeller Standpunkt) (h : svaretOmForholdetKanSendes fasit K t = true) :
    svaretOmForholdetKanSendes fasit K (medInnsigelsen t) = true ∧ (medInnsigelsen t).innsigelser = [.forSent .p32_2] ∧ staarForholdet t (medInnsigelsen t) := by
  cases hp : K.forhold.paaberopt with
  | none => simp [svaretOmForholdetKanSendes, hp] at h
  | some p =>
    simp only [svaretOmForholdetKanSendes, hp, Option.any_some] at h ⊢
    cases t with
    | alltid a => cases a <;> simp_all [medInnsigelsen, staarForholdet, Tilfeller.ellers, Tilfeller.foerst, Tilfeller.innsigelser, fasit]
    | hvis i a nei =>
      refine ⟨h, ?_, rfl, fun _ h => h⟩
      split at h <;> simp_all [medInnsigelsen, Tilfeller.innsigelser]

theorem har_datoer_iff {om : Begge (Option Utfylling)} {b : Brev} : datoeneFraBhKanStemme fasit om b = true ↔
    ulike (·.1) b.datoer = true ∧ (∀ x ∈ b.datoer, .dokument x.1 ∈ spurtIDokument om ∧ x.2 ≤ b.dato) ∧ ∀ s ∈ spurtIDokument om, ∃ x ∈ b.datoer, .dokument x.1 = s := by
  simp [datoeneFraBhKanStemme, fasit, and_assoc]

/-- Datoene stemmer også når innsigelsen er lagt til. -/
theorem datoene_med (K : Kjerne) (i : Varselinnsigelse) (om : Begge (Option Utfylling)) (b : Brev) {t vs g} (h : datoeneFraBhKanStemme fasit om b = true) (hi : i.finnes K b.dato) :
    datoeneFraBhKanStemme fasit (svareneMed K i om) { b with innhold := .bh t (svareneMed K i om) vs g, datoer := datoeneMed i om b.datoer } = true := by
  obtain ⟨h1, h2, h3⟩ := har_datoer_iff.1 h
  have same : (∀ x, x ∈ spurtIDokument (svareneMed K i om) ↔ x ∈ spurtIDokument om) → datoeneMed i om b.datoer = b.datoer →
      datoeneFraBhKanStemme fasit (svareneMed K i om) { b with innhold := .bh t (svareneMed K i om) vs g, datoer := datoeneMed i om b.datoer } = true := by
    intro e1 e2
    rw [har_datoer_iff]; simp only [e1, e2]; exact ⟨h1, h2, h3⟩
  cases hf : om.frist with
  | none =>
    refine same (fun x => ?_) (by unfold datoeneMed; simp [hf])
    simp only [spurtIDokument, svareneMed, Begge.lag, Begge.hent, hf]; split <;> simp
  | some u =>
    have spurt : ∀ x, x ∈ spurtIDokument om ↔ x ∈ u.svaretForSent ∧ x.erDokument = true := by intro x; simp [spurtIDokument, hf]
    -- Alle andre innsigelser lar forespørslene stå.
    have andre : (∀ k, (u.med k i).svaretForSent = u.svaretForSent) → datoeneMed i om b.datoer = b.datoer → _ := fun e1 e2 => same (fun x => by
      simp only [spurtIDokument, svareneMed, Begge.lag, Begge.hent, hf]; split <;> simp [e1]) e2
    cases i with
    | etter33_6_2 st d =>
      have med : ∀ x, x ∈ spurtIDokument (svareneMed K (.etter33_6_2 st d) om) ↔ (x = st ∨ x ∈ u.svaretForSent) ∧ x.erDokument = true := by
        intro x
        simp only [spurtIDokument, svareneMed, Begge.lag, Begge.hent, hf, Varselinnsigelse.slag, if_true, Option.map_some', Option.getD_some, List.mem_filter, Utfylling.med, Utfylling.medSvaretForSent]
        split
        · rename_i hm; exact and_congr_left fun _ => ⟨.inr, fun h => h.elim (fun e => e ▸ hm) id⟩
        split
        · rename_i he; simp [List.isEmpty_iff.1 he]
        · simp
      cases st with
      | brev n =>
        refine same (fun x => ?_) (by simp [datoeneMed])
        rw [med, spurt]
        constructor
        · rintro ⟨rfl | h, hd⟩
          · simp [Sted.erDokument] at hd
          · exact ⟨h, hd⟩
        · exact fun ⟨h, hd⟩ => ⟨.inr h, hd⟩
      | dokument n =>
        by_cases hm : .dokument n ∈ u.svaretForSent
        · refine same (fun x => ?_) (by simp [datoeneMed, hf, hm])
          rw [med, spurt]
          exact and_congr_left fun _ => ⟨fun h => h.elim (fun e => e ▸ hm) id, .inr⟩
        · rw [har_datoer_iff]
          have e : datoeneMed (.etter33_6_2 (.dokument n) d) om b.datoer = (n, d) :: b.datoer := by simp [datoeneMed, hf, hm]
          simp only [e, med]
          refine ⟨?_, fun x hx => ?_, fun s hs => ?_⟩
          · simp only [ulike, Bool.and_eq_true, List.all_eq_true, decide_eq_true_eq]
            exact ⟨fun y hy e => hm (e ▸ ((spurt _).1 (h2 y hy).1).1), h1⟩
          · rcases List.mem_cons.1 hx with rfl | hx
            · exact ⟨⟨.inl rfl, rfl⟩, hi⟩
            · exact ⟨⟨.inr ((spurt _).1 (h2 x hx).1).1, rfl⟩, (h2 x hx).2⟩
          · rcases hs with ⟨rfl | h, hd⟩
            · exact ⟨_, List.mem_cons_self _ _, rfl⟩
            · obtain ⟨x, hx, e⟩ := h3 s ((spurt s).2 ⟨h, hd⟩)
              exact ⟨x, List.mem_cons_of_mem _ hx, e⟩
    | _ => exact andre (fun _ => rfl) (by simp [datoeneMed])

/-- **Den generelle regelen:** Kan BH sende et brev, kan de også sende det med hver av innsigelsene mot det de svarer på. Innsigelsen er med, og alt annet de valgte, står. Setningen kan brukes på nytt på
brevet den gir, så BH kan også legge til flere. `h33` og `h44` er hva kravet gjelder: Innsigelsen etter 34.3.3 krever at kravposten er krevd etter enhetspriser, og merknaden etter 34.4 at den er krevd som regningsarbeid (VS-U167). TE avgjør det, og ikke BH i svaret.
`finnes` sier at innsigelsen etter 33.6.2 viser til en forespørsel, og at varslene BH viser til, er blant dem kravposten viser til. -/
theorem den_generelle_regelen (h : List Hendelse) (b : Brev) (t : Option (Tilfeller Standpunkt)) (om : Begge (Option Utfylling)) (vs : List (Varsel × Bool)) (g : Bool) (hb : b.innhold = .bh t om vs g)
    (hg : gyldig fasit (kjoer fasit h ar).kjerne b = true) (i : Varselinnsigelse) (hi : i.finnes (kjoer fasit h ar).kjerne b.dato)
    (h33 : ∀ n mot, i = .etter34_3_3 n mot → ∀ p ∈ (kjoer fasit h ar).kjerne.kravet .vederlag, p.navn = n → p.oppgjoer.erEnhetspriser = true)
    (h44 : ∀ n mot, i = .etter34_4 n mot → ∀ p ∈ (kjoer fasit h ar).kjerne.kravet .vederlag, p.navn = n → p.oppgjoer = .form .regning) :
    let K := (kjoer fasit h ar).kjerne
    gyldig fasit K { b with innhold := .bh (forholdetMed i t) (svareneMed K i om) vs g, datoer := datoeneMed i om b.datoer } = true ∧ (∀ x ∈ b.datoer, x ∈ datoeneMed i om b.datoer) ∧
    (∀ a, t = some a → ∃ a', forholdetMed i t = some a' ∧ staarForholdet a a' ∧ (i.slag = none → a'.innsigelser = [.forSent .p32_2])) ∧
    (∀ s u, om.hent s = some u → ∃ u', (svareneMed K i om).hent s = some u' ∧ u.staar u' ∧ (i.slag = some s → u'.har (K.kravet s) i)) := by
  intro K
  have gy := (gyldig_bh_iff hb).1 hg
  have hF : ∀ a, t = some a → ∃ a', forholdetMed i t = some a' ∧ staarForholdet a a' ∧ (i.slag = none → a'.innsigelser = [.forSent .p32_2]) ∧ svaretOmForholdetKanSendes fasit K a' = true := by
    rintro a rfl
    have ha : svaretOmForholdetKanSendes fasit K a = true := gy.forholdet
    unfold forholdetMed
    split
    · have := varselet_etter_32_2_kan_angripes K a ha
      exact ⟨_, rfl, this.2.2, fun _ => this.2.1, this.1⟩
    · exact ⟨a, rfl, ⟨rfl, fun _ h => h⟩, fun h => absurd h ‹_›, ha⟩
  have hS : ∀ s u, om.hent s = some u → ∃ u', (svareneMed K i om).hent s = some u' ∧ u.staar u' ∧ (i.slag = some s → u'.har (K.kravet s) i) ∧ svaretKanSendes fasit K s u' = true := by
    intro s u hu
    have ha : svaretKanSendes fasit K s u = true := by simpa [hu] using gy.svarene s
    simp only [svareneMed, hent_lag, hu]
    split
    · rename_i he
      have := svaret_med_innsigelsen ar h b.dato s u i he ha hi h33 h44
      exact ⟨_, rfl, this.2.2, fun _ => this.2.1, this.1⟩
    · exact ⟨u, rfl, u.staar_self, fun h => absurd h ‹_›, ha⟩
  have hN : ∀ s, (om.hent s).isSome = ((svareneMed K i om).hent s).isSome := by
    intro s; simp only [svareneMed, hent_lag]; split <;> simp
  refine ⟨(gyldig_bh_iff rfl).2 ⟨gy.aapen, ?_, gy.begynt, ?_, fun s => ?_, gy.varslene, gy.ettSvar, datoene_med K i om b gy.datoene hi⟩, ?_, fun a ha => ?_, fun s u hu => ?_⟩
  · have := gy.sierNoe
    have hv := hN .vederlag
    have hf := hN .frist
    have ht : t.isSome = (forholdetMed i t).isSome := by unfold forholdetMed; split <;> simp
    simp only [Begge.hent] at hv hf
    simpa only [Brev.sierNoe, hb, ← hv, ← hf, ← ht] using this
  · cases ht : t with
    | none => simp [forholdetMed]
    | some a =>
      obtain ⟨a', h1, -, -, h2⟩ := hF a ht
      rw [ht] at h1; rw [h1]; exact h2
  · cases hu : om.hent s with
    | none => have := hN s; rw [hu] at this; cases h1 : (svareneMed K i om).hent s <;> simp_all
    | some u =>
      obtain ⟨u', h1, -, -, h2⟩ := hS s u hu
      rw [h1]; exact h2
  · intro x hx; unfold datoeneMed; split
    · split
      · exact hx
      · exact List.mem_cons_of_mem _ hx
    · exact hx
  · obtain ⟨a', h1, h2, h3, -⟩ := hF a ha; exact ⟨a', h1, h2, h3⟩
  · obtain ⟨u', h1, h2, h3, -⟩ := hS s u hu; exact ⟨u', h1, h2, h3⟩

/-- Vilkårene i den generelle regelen er nødvendige: BH kan ikke gjøre innsigelsen etter 34.3.3 mot en fast sum eller regningsarbeid, eller ha merknaden etter 34.4 mot noe annet enn regningsarbeid (VS-U167). -/
theorem hva_kravet_gjelder (s : Slag) (u : Utfylling) (p : Kravpost) (x : Utfylt) (h : x.kanSendes fasit s u p = true) :
    ((x.mot .p34_3_3).isSome = true → p.oppgjoer.erEnhetspriser = true) ∧ (x.merknad.isSome = true → p.oppgjoer = .form .regning) := by
  simp only [Utfylt.kanSendes, Bool.and_eq_true] at h
  refine ⟨fun hm => ?_, fun hm => ?_⟩
  · have h1 := h.1.1.1.1.1.1
    cases hr : x.resten with
    | dager => simp [Utfylt.mot, hr] at hm
    | beloep => simp [Utfylt.mot, hr] at hm
    | form m m' g i =>
      cases m' with
      | none => simp [Utfylt.mot, hr] at hm
      | some vs =>
        simp only [hr, Rest.stemmer, Bool.and_eq_true, Option.all_some] at h1
        exact h1.1.1.2.1
  · cases hk : x.merknad with
    | none => simp [hk] at hm
    | some vs => have := h.2; simp only [hk, Option.all_some, Bool.and_eq_true, decide_eq_true_eq] at this; exact this.1

theorem leddet_bak {j : Innsigelse} (i : Innsigelse) (t : Tilfeller Oppgjoer) (a : Sagt) (hj : j ∈ t.innsigelser) : j ∈ (a.foran fasit i t).innsigelser := by
  cases a <;> simp [Sagt.foran, fasit, Tilfeller.innsigelser, hj]
theorem leddet_bak_hvisJa {j : Innsigelse} (b : Bool) (i : Innsigelse) (a : Oppgjoer) (t : Tilfeller Oppgjoer) (hj : j ∈ t.innsigelser) : j ∈ (hvisJa b i a t).innsigelser := by
  cases b <;> simp [hvisJa, Tilfeller.innsigelser, hj]

/-- **Har BH en innsigelse mot en kravpost eller en frist, har svaret et ledd for den,** med varslene den gjelder. Merknaden etter 34.4 har ikke noe ledd. -/
theorem innsigelsen_har_et_ledd (s : Slag) (u : Utfylling) (p : Kravpost) (x : Utfylt) (q : Punkt) (m : List Varsel) (hq : q ≠ .p34_4) (h : x.mot q = some m) :
    .forSent q m ∈ (x.ledd fasit s p.oppgjoer u).innsigelser := by
  have key : .forSent q m ∈ (x.resten.tilfeller p.oppgjoer).innsigelser := by
    cases hr : x.resten with
    | dager b e => cases q <;> cases b <;> simp_all [Utfylt.mot, Rest.tilfeller, Tilfeller.innsigelser]
    | beloep b e => cases q <;> cases b <;> simp_all [Utfylt.mot, Rest.tilfeller, Tilfeller.innsigelser]
    | form a c g i =>
      cases q <;> simp_all [Utfylt.mot] <;> subst h <;> unfold Rest.tilfeller formene <;> simp only <;> split
      · exact leddet_bak_hvisJa _ _ _ _ (List.mem_cons_of_mem _ (by simp [hvisJa, Tilfeller.innsigelser]))
      · simp [hvisJa, Tilfeller.innsigelser]
      · exact leddet_bak_hvisJa _ _ _ _ (List.mem_cons_of_mem _ (leddet_bak_hvisJa _ _ _ _ (by simp [hvisJa, Tilfeller.innsigelser])))
      · exact leddet_bak_hvisJa _ _ _ _ (leddet_bak_hvisJa _ _ _ _ (by simp [hvisJa, Tilfeller.innsigelser]))
  unfold Utfylt.ledd
  have k1 := leddet_bak_hvisJa u.ikkeHindret .ikkeHindret (.sum 0) _ key
  simp only
  split <;> split <;> first | exact k1 | exact leddet_bak _ _ _ k1 | exact leddet_bak _ _ _ (leddet_bak _ _ _ k1)

/-- Viser ikke noe krav til varselet ennå, kan BH gjøre innsigelsen mot det for seg (P16 og 76 D punkt 2). Ellers gjør de den i svaret på kravet. -/
theorem varselet_for_seg_kan_angripes (K : Kjerne) (v : Varsel) (h : v ∈ K.varslet) (hb : byggerPaa K v = false) : varseletKanBesvares fasit K v true = true := by
  simp [varseletKanBesvares, h, hb, fasit]

/-! ## 82 B: det subsidiære frafallet -/

/-- **Et svar med innsigelsen etter 32.2 gjør aldri forholdet avklart,** heller ikke når BH frafaller pålegget for det tilfellet at den ikke fører fram. -/
theorem innsigelsen_avklarer_ikke (K : Kjerne) (f : Forhold) (t : Tilfeller Standpunkt) (h : svaretOmForholdetKanSendes fasit K t = true) (hi : t.innsigelser ≠ []) : (f.etterBh (some t)).avklart fasit = false := by
  have e : t.foerst = .avslaatt := by
    cases hp : K.forhold.paaberopt with
    | none => simp [svaretOmForholdetKanSendes, hp] at h
    | some p =>
      simp only [svaretOmForholdetKanSendes, hp, Option.any_some, Bool.and_eq_true] at h
      cases t with
      | alltid a => simp [Tilfeller.innsigelser] at hi
      | hvis i a nei =>
        have h := h.1
        split at h <;> simp_all [fasit, Tilfeller.foerst]
  simp [Forhold.etterBh, Forhold.avklart, e]

/-- Frafallet uten innsigelse avklarer forholdet (GR-U41 punkt 3). -/
theorem frafallet_avklarer (f : Forhold) : (f.etterBh (some (.alltid .frafalt))).avklart fasit = true := by simp [Forhold.etterBh, Forhold.avklart, Tilfeller.foerst, fasit]

/-- BH kan alltid gjøre innsigelsen og subsidiært frafalle pålegget når de kan frafalle det (82 B og GR-U41 punkt 1). -/
theorem subsidiaert_frafall_kan_sendes (K : Kjerne) (p : Paaberopelse) (hp : K.forhold.paaberopt = some p) : svaretOmForholdetKanSendes fasit K (.hvis (.forSent .p32_2) .avslaatt (.alltid .frafalt)) = p.grunn.kanFrafalles := by
  simp [svaretOmForholdetKanSendes, hp, Tilfeller.foerst, Tilfeller.ellers, fasit]

/-- **Godtar TE svaret, er retten tapt, og kravene faller bort.** Saken er åpen når BH subsidiært har godkjent eller frafalt, og avsluttet når de subsidiært har avslått (HF-U35 punkt 10 og HF-U37). -/
theorem godtatt_innsigelse (K : Kjerne) (b : Brev) (a : Standpunkt) (p : Paaberopelse) (om vs g) (hb : b.innhold = .te (some .godtarAvslaget) om vs g) (hp : K.forhold.paaberopt = some p)
    (hs : K.forhold.svar = some (.hvis (.forSent .p32_2) .avslaatt (.alltid a))) :
    let K' := virkning fasit K b
    K'.forhold.staar = false ∧ K'.forhold.avklart fasit = false ∧ (∀ s, sporEtterForholdet fasit K (some .godtarAvslaget) s = {}) ∧ (avsluttet fasit K' = decide (a = .avslaatt)) := by
  have hf : (virkning fasit K b).forhold = { K.forhold with avslagetGodtatt := true } := by simp [virkning, hb, Forhold.etterTe]
  have hy : (virkning fasit K b).begynt = true := by simp [virkning, hb]
  refine ⟨by simp [hf, Forhold.staar], by simp [hf, hs, Forhold.avklart, Tilfeller.foerst], fun s => by simp [sporEtterForholdet, fallerBort, fasit], ?_⟩
  simp only [avsluttet, hy, hf, Forhold.aapent, Forhold.staar, hs, hp]
  cases a <;> simp [heltAvslag, Tilfeller.foerst, Tilfeller.ellers, fasit]

end HeleBrev
