import E2

/-! # E10: Bevisene gjelder kroner og dager

Alle egenskapene er bevist for en vilkårlig type `V` og en vilkårlig post, og gjelder derfor begge. Her
bevises noe sterkere: Ingen regel før summene leser hvor stort et tall er. -/

namespace Hovedlinjen
variable {V W : Type}

def Oppgjoer.map (f : V → W) : Oppgjoer V → Oppgjoer W
  | .sum v => .sum (f v)
  | .form n => .form n

def Krav.map (f : V → W) (k : Krav V) : Krav W := ⟨k.oppgjoer.map f, k.varsler⟩
def Svar.map (f : V → W) (s : Svar V) : Svar W := ⟨s.paa, s.beloep.map fun b => (b.1, b.2.map f)⟩

def Utsagn.map (f : V → W) : Utsagn V → Utsagn W
  | .krever p k => .krever p (k.map f)
  | .trekker p => .trekker p
  | .godtar p t => .godtar p t
  | .godtarInnsigelsen v => .godtarInnsigelsen v
  | .paaberoper vs => .paaberoper vs
  | .viserTil p nr vs => .viserTil p nr vs
  | .svarerPaaHenvisningen p => .svarerPaaHenvisningen p
  | .trekkerPaaberopelsen => .trekkerPaaberopelsen
  | .godtarAvslaget => .godtarAvslaget
  | .svarer p sv => .svarer p (sv.map f)
  | .innsigelse v g => .innsigelse v g
  | .iTide v => .iTide v
  | .frafallerInnsigelsen v => .frafallerInnsigelsen v
  | .godkjennerForholdet => .godkjennerForholdet
  | .avslaarForholdet => .avslaarForholdet
  | .frafallerPaalegget => .frafallerPaalegget

def Del.map (f : V → W) : Del V → Del W
  | .sier u => .sier (u.map f)
  | .varsler v => .varsler v
  | .avklarer n => .avklarer n
  | .endringsordre d => .endringsordre d

def Brev.map (f : V → W) (b : Brev V) : Brev W := ⟨b.nr, b.avsender, b.kanal, b.tid, b.deler.map (·.map f)⟩
def Innslag.map (f : V → W) (x : Innslag V) : Innslag W := ⟨x.brev, x.tid, x.utsagn.map f, x.unntatt⟩

def Stilling.map (f : V → W) : Stilling V → Stilling W
  | .ikkeKrevd => .ikkeKrevd
  | .trukket => .trukket
  | .ubesvart n k => .ubesvart n (k.map f)
  | .svarUtenKrav sv => .svarUtenKrav (sv.map f)
  | .besvart n k sv => .besvart n (k.map f) (sv.map f)
  | .godtatt n k sv t => .godtatt n (k.map f) (sv.map f) t

def Resultat.map (f : V → W) : Resultat V → Resultat W
  | .gir o => .gir (o.map f)
  | .tapt => .tapt

def Utfall.map (f : V → W) (u : Utfall V) : Utfall W :=
  ⟨u.stilling.map f, u.forhold, u.aapne, u.uavklarte, u.godtatte, u.sammenfall.map (·.map f)⟩

variable (f : V → W)

@[simp] theorem map_part (u : Utsagn V) : (u.map f).part = u.part := by cases u <;> rfl
@[simp] theorem map_paa (b : Brev V) (u : Utsagn V) : (b.map f).paa (u.map f) = b.paa u := by
  cases u <;> rfl
@[simp] theorem map_emne (u : Utsagn V) : (u.map f).emne = u.emne := by cases u <;> rfl

/-- Sakene er like når tallene er byttet ut. -/
structure Byttet (s : Sak V) (s' : Sak W) : Prop where
  linje : ∀ e, s'.linje e = (s.linje e).map (Innslag.map f)
  krav : ∀ nr p, s'.krav nr p = (s.krav nr p).map fun kt => (kt.1.map f, kt.2)
  startet : s'.startet = s.startet
  stengt : s'.stengt = s.stengt

theorem siste_map (g : Innslag V → Bool) (g' : Innslag W → Bool) (hg : ∀ x, g' (x.map f) = g x)
    (l : List (Innslag V)) : siste g' (l.map (Innslag.map f)) = (siste g l).map (Innslag.map f) := by
  have : (l.map (Innslag.map f)).filter g' = (l.filter g).map (Innslag.map f) := by
    rw [List.filter_map]
    congr 1
    exact List.filter_congr fun x _ => hg x
  simp only [siste, this, List.getLast?_map]

theorem erKrav_map (x : Innslag V) : erKrav (x.map f) = erKrav x := by
  obtain ⟨a, b, u, d⟩ := x; cases u <;> rfl
theorem erSvar_map (x : Innslag V) : erSvar (x.map f) = erSvar x := by
  obtain ⟨a, b, u, d⟩ := x; cases u <;> rfl
theorem erPaaberopelse_map (x : Innslag V) : erPaaberopelse (x.map f) = erPaaberopelse x := by
  obtain ⟨a, b, u, d⟩ := x; cases u <;> rfl
theorem fra_map (q : Part) (x : Innslag V) : fra q (x.map f) = fra q x := by
  simp [fra, Innslag.map]

theorem ubesvartKrav_map (l : List (Innslag V)) :
    ubesvartKrav (l.map (Innslag.map f)) = (ubesvartKrav l).map f := by
  have : ∀ x : Innslag V, decide ((x.map f).utsagn.art = Art.krav) = decide (x.utsagn.art = Art.krav) := by
    intro x; obtain ⟨a, b, u, d⟩ := x; cases u <;> rfl
  simp only [ubesvartKrav, vises, siste_map f (fun x => decide (x.utsagn.art = Art.krav))
    (fun x => decide (x.utsagn.art = Art.krav)) this]
  cases siste (fun x => decide (x.utsagn.art = Art.krav)) l with
  | none => rfl
  | some x => obtain ⟨a, b, u, d⟩ := x; cases u <;> rfl

theorem stilling_map {s : Sak V} {s' : Sak W} (h : Byttet f s s') (p : Post) :
    stilling fasit s' p = (stilling fasit s p).map f := by
  simp only [stilling, h.linje, List.getLast?_map, siste_map f _ _ (erSvar_map f),
    siste_map f _ _ (fra_map f .te), ubesvartKrav_map]
  cases hl : (s.linje (.post p)).getLast? with
  | none => rfl
  | some x =>
    obtain ⟨a, b, u, d⟩ := x
    cases u <;> try rfl
    · -- godtar
      simp only [Option.map_some', Innslag.map, Utsagn.map]
      cases siste erSvar (s.linje (.post p)) with
      | none => rfl
      | some y =>
        obtain ⟨a, b, u, d⟩ := y
        cases u <;> try rfl
        rename_i sv
        simp only [Option.map_some', Innslag.map, Utsagn.map, h.krav]
        have : (sv.map f).paa = sv.paa := rfl
        rw [this]
        cases s.krav sv.paa p <;> rfl
    · -- svarer
      rename_i sv
      have hs : stillingEtterSvar fasit s' p (sv.map f) = (stillingEtterSvar fasit s p sv).map f := by
        simp only [stillingEtterSvar, h.linje, siste_map f _ _ (erKrav_map f), ubesvartKrav_map, h.krav]
        have : (sv.map f).paa = sv.paa := rfl
        rw [this]
        cases siste erKrav (s.linje (.post p)) with
        | none => cases s.krav sv.paa p <;> rfl
        | some y =>
          cases s.krav sv.paa p with
          | none => rfl
          | some kt =>
            simp only [Option.map_some', Innslag.map, fasit_svaretGjelderVersjonen, if_true]
            split <;> rfl
      simp only [Option.map_some', Innslag.map, Utsagn.map]
      cases siste (fra .te) (s.linje (.post p)) with
      | none => exact hs
      | some y =>
        obtain ⟨a, b, u, d⟩ := y
        cases u <;> first | exact hs | rfl

theorem forholdet_map (l : List (Innslag V)) : forholdet (l.map (Innslag.map f)) = forholdet l := by
  simp only [forholdet, siste_map f _ _ (fra_map f .te), siste_map f _ _ (fra_map f .bh), List.getLast?_map]
  cases siste (fra .te) l with
  | none =>
    cases siste (fra .bh) l with
    | none => cases l.getLast? with
      | none => rfl
      | some x => obtain ⟨_, _, u, _⟩ := x; cases u <;> rfl
    | some y =>
      obtain ⟨_, _, u, _⟩ := y
      cases l.getLast? with
      | none => cases u <;> rfl
      | some x => obtain ⟨_, _, u', _⟩ := x; cases u <;> cases u' <;> rfl
  | some z =>
    obtain ⟨_, _, w, _⟩ := z
    cases siste (fra .bh) l with
    | none => cases l.getLast? with
      | none => cases w <;> rfl
      | some x => obtain ⟨_, _, u, _⟩ := x; cases w <;> cases u <;> rfl
    | some y =>
      obtain ⟨_, _, u, _⟩ := y
      cases l.getLast? with
      | none => cases w <;> cases u <;> rfl
      | some x =>
        obtain ⟨_, _, u', _⟩ := x
        cases w <;> first | rfl | (cases u <;> first | rfl | (cases u' <;> rfl))

theorem forholdsvarsler_map (l : List (Innslag V)) :
    forholdsvarsler (l.map (Innslag.map f)) = forholdsvarsler l := by
  simp only [forholdsvarsler, siste_map f _ _ (erPaaberopelse_map f)]
  cases siste erPaaberopelse l with
  | none => rfl
  | some x => obtain ⟨_, _, u, _⟩ := x; cases u <;> rfl

theorem varselstilling_map (l : List (Innslag V)) (v : Varsel) (p : Post) :
    varselstilling (l.map (Innslag.map f)) v p = varselstilling l v p := by
  have hf : (l.map (Innslag.map f)).filter (fun x => !x.unntatt p) =
      (l.filter (fun x => !x.unntatt p)).map (Innslag.map f) := by rw [List.filter_map]; rfl
  simp only [varselstilling, hf, siste_map f _ _ (fra_map f .bh), List.getLast?_map]
  split
  · rfl
  · cases siste (fra .bh) (l.filter (fun x => !x.unntatt p)) with
    | none => rfl
    | some x =>
      obtain ⟨_, _, u, _⟩ := x
      cases u <;> try rfl
      rename_i g
      simp only [Option.map_some', Innslag.map, Utsagn.map]
      cases g.rammer p with
      | none => rfl
      | some r => cases r with
        | false => rfl
        | true => cases (l.filter (fun x => !x.unntatt p)).getLast? with
          | none => rfl
          | some y => obtain ⟨_, _, u, _⟩ := y; cases u <;> rfl

theorem henvisningene_map (l : List (Innslag V)) :
    henvisningene fasit (l.map (Innslag.map f)) = henvisningene fasit l := by
  unfold henvisningene
  generalize ((none, none) : Henvisninger) = q
  induction l generalizing q with
  | nil => rfl
  | cons x l ih =>
    have : henvisningssteg fasit q (x.map f) = henvisningssteg fasit q x := by
      obtain ⟨a, b, u, d⟩ := x; cases u <;> rfl
    simp only [List.map_cons, List.foldl_cons, this, ih]

theorem bygger_map {s : Sak V} {s' : Sak W} (h : Byttet f s s') (p : Post) :
    bygger fasit s' p = bygger fasit s p := by
  simp only [bygger, kravetsVarsler, henvisningene_map, stilling_map f h, h.linje, forholdsvarsler_map,
    fasit_bareDetSomBygger, if_true]
  cases stilling fasit s p <;> rfl

theorem finn_map (sv : Svar V) (g : List Varsel) :
    (sv.map f).finn g = (sv.finn g).map (·.map f) := by
  obtain ⟨nr, l⟩ := sv
  simp only [Svar.finn, Svar.map]
  induction l with
  | nil => rfl
  | cons b l ih =>
    simp only [List.map_cons, List.find?_cons]
    split
    · rfl
    · exact ih

theorem oppgjoer_injektiv (hf : ∀ a b, f a = f b → a = b) (a b : Oppgjoer V) (h : a.map f = b.map f) :
    a = b := by
  cases a <;> cases b <;> simp_all [Oppgjoer.map]
  exact hf _ _ h

theorem utfall_map [DecidableEq V] [DecidableEq W] (hf : ∀ a b, f a = f b → a = b) {s : Sak V}
    {s' : Sak W} (h : Byttet f s s') (p : Post) :
    utfall fasit s' p = (utfall fasit s p).map f := by
  have hm : ∀ st, medStilling fasit s' p st = medStilling fasit s p st := by
    intro st; simp only [medStilling, bygger_map f h, h.linje, varselstilling_map]
  simp only [utfall, hm, bygger_map f h, h.linje, forholdet_map, stilling_map f h, Utfall.map]
  congr 1
  unfold sammenfallet
  split
  · rfl
  · cases stilling fasit s p <;> try rfl
    · rename_i nr k sv
      simp only [Stilling.map, finn_map]
      have : (sv.finn (medStilling fasit s p .godtatt)).map (·.map f) = some (k.map f).oppgjoer ↔
          sv.finn (medStilling fasit s p .godtatt) = some k.oppgjoer := by
        cases sv.finn (medStilling fasit s p .godtatt) with
        | none => simp
        | some o =>
          simp only [Option.map_some', Option.some.injEq]
          exact ⟨oppgjoer_injektiv f hf _ _, fun h => by rw [h]; rfl⟩
      simp only [this]
      split <;> rfl
    · simp only [Stilling.map, finn_map]
      split
      · cases Svar.finn _ _ <;> rfl
      · rfl

/-! ## Stegene -/

theorem nyere_map (l : List (Innslag V)) (t : Tidspunkt) :
    nyereEnnSiste fasit (l.map (Innslag.map f)) t = nyereEnnSiste fasit l t := by
  simp only [nyereEnnSiste, List.getLast?_map]; cases l.getLast? <;> rfl

theorem foerAvslutningen_map {s : Sak V} {s' : Sak W} (h : Byttet f s s') (t : Tidspunkt) (u : Utsagn V) :
    foerAvslutningen s' t (u.map f) = foerAvslutningen s t u := by
  cases u <;> try rfl
  simp only [foerAvslutningen, Utsagn.map, h.linje, List.getLast?_map]
  cases (s.linje .forholdet).getLast? with
  | none => rfl
  | some x => obtain ⟨_, _, u, _⟩ := x; cases u <;> rfl

theorem gaarInn_map {s : Sak V} {s' : Sak W} (h : Byttet f s s') (b : Brev V) (u : Utsagn V) :
    gaarInn fasit s' (b.map f) (u.map f) = gaarInn fasit s b u := by
  have : ((s.linje u.emne).map (Innslag.map f)).all (fun x => sammenlignbar x.tid (b.paa u)) =
      (s.linje u.emne).all (fun x => sammenlignbar x.tid (b.paa u)) := by rw [List.all_map]; rfl
  have hp : nyereOmPosten fasit s' (b.map f) (u.map f) = nyereOmPosten fasit s b u := by
    simp only [nyereOmPosten, map_emne, map_paa, h.linje, nyere_map]
  simp only [gaarInn, hp, map_emne, h.linje, h.startet, nyere_map]
  rw [map_paa, show (b.map f).sendt = b.sendt from rfl, this, foerAvslutningen_map f h]

theorem unntattFor_map {s : Sak V} {s' : Sak W} (h : Byttet f s s') (b : Brev V) (u : Utsagn V) :
    unntattFor fasit s' (b.map f) (u.map f) = unntattFor fasit s b u := by
  funext p
  simp only [unntattFor, map_emne, map_paa, h.linje, h.startet, nyere_map, bygger_map f h]
  rfl

theorem innslagFor_map {s : Sak V} {s' : Sak W} (h : Byttet f s s') (b : Brev V) (e : Emne) (d : Del V) :
    innslagFor fasit s' (b.map f) e (d.map f) = (innslagFor fasit s b e d).map (Innslag.map f) := by
  cases d <;> try rfl
  rename_i u
  simp only [innslagFor, Del.map, map_emne, egetUtsagn, map_part, map_paa, gaarInn_map f h, unntattFor_map f h]
  rw [show (b.map f).avsender = b.avsender from rfl]
  split <;> rfl

theorem settInn_map (so : Bool) (x : Innslag V) (l : List (Innslag V)) :
    settInn fasit so (l.map (Innslag.map f)) (x.map f) = (settInn fasit so l x).map (Innslag.map f) := by
  unfold settInn
  split
  · induction l with
    | nil => rfl
    | cons y l ih =>
      simp only [settInnSortert, List.map_cons]
      rw [show (x.map f).tid = x.tid from rfl, show (y.map f).tid = y.tid from rfl]
      split
      · rfl
      · simp only [List.map_cons, ih]
  · simp

theorem nyLinje_map {s : Sak V} {s' : Sak W} (h : Byttet f s s') (b : Brev V) (e : Emne) :
    nyLinje fasit s' (b.map f) e = (nyLinje fasit s b e).map (Innslag.map f) := by
  have h1 : (b.map f).deler.filterMap (innslagFor fasit s' (b.map f) e) =
      (b.deler.filterMap (innslagFor fasit s b e)).map (Innslag.map f) := by
    rw [show (b.map f).deler = b.deler.map (·.map f) from rfl, List.filterMap_map, List.map_filterMap]
    congr 1; funext d; exact innslagFor_map f h b e d
  have h2 : ∀ so (m l : List (Innslag V)), (m.map (Innslag.map f)).foldl (settInn fasit so) (l.map (Innslag.map f)) =
      (m.foldl (settInn fasit so) l).map (Innslag.map f) := by
    intro so m
    induction m with
    | nil => intro l; rfl
    | cons x m ih => intro l; simp only [List.map_cons, List.foldl_cons, settInn_map, ih]
  simp only [nyLinje, h1, h.linje, h.startet]
  exact h2 _ _ _

theorem kravI_map (b : Brev V) (p : Post) :
    kravI fasit (b.map f) p = (kravI fasit b p).map fun kt => (kt.1.map f, kt.2) := by
  obtain ⟨nr, q, ka, t, l⟩ := b
  simp only [kravI, Brev.map]
  induction l with
  | nil => rfl
  | cons d l ih =>
    simp only [List.map_cons, List.findSome?_cons]
    cases d with
    | sier u =>
      cases u with
      | krever q' k =>
        simp only [Del.map, Utsagn.map, egetUtsagn, Utsagn.part]
        split
        · rename_i x hx
          split at hx
          · rename_i hc
            rw [if_pos (by simpa using hc)]
            cases hx; rfl
          · simp at hx
        · rename_i hx
          split at hx
          · simp at hx
          · rename_i hc
            rw [if_neg (by simpa using hc)]
            exact ih
      | _ => exact ih
    | _ => exact ih

theorem ordreI_map (b : Brev V) : ordreI (b.map f) = ordreI b := by
  obtain ⟨nr, q, ka, t, l⟩ := b
  have : (l.map (·.map f)).findSome? (fun | (.endringsordre d : Del W) => some d | _ => none) =
      l.findSome? (fun | .endringsordre d => some d | _ => none) := by
    induction l with
    | nil => rfl
    | cons d l ih => cases d <;> simp only [List.map_cons, List.findSome?_cons, Del.map] <;> exact ih
  simp only [ordreI, Brev.map, Brev.sendt]
  split
  · exact this
  · rfl

theorem steg_map {s : Sak V} {s' : Sak W} (h : Byttet f s s') (b : Brev V) :
    Byttet f (steg fasit s b) (steg fasit s' (b.map f)) := by
  cases hs : s.stengt with
  | some d =>
    have hs' : s'.stengt = some d := by rw [h.stengt, hs]
    simp only [steg, hs, hs', Option.isSome_some, fasit_endringsordrenStenger, Bool.and_self, if_true]
    exact ⟨h.linje, h.krav, h.startet, by simp [hs, hs']⟩
  | none =>
    have hs' : s'.stengt = none := by rw [h.stengt, hs]
    rw [steg_aapen _ _ _ hs, steg_aapen _ _ _ hs']
    refine ⟨nyLinje_map f h b, fun nr p => ?_, ?_, ?_⟩
    · simp only [kravI_map, h.krav]
      rw [show (b.map f).nr = b.nr from rfl]
      split
      · cases kravI fasit b p <;> rfl
      · rfl
    · simp only [h.startet]; rfl
    · simp only [ordreI_map, hs, hs']

/-- **E10.** Byttes alle tallene i et forløp ut med andre, slik at like tall fortsatt er like og ulike er
ulike, er utfallet det samme med de nye tallene. Ingen regel leser altså hvor stort et beløp er, eller om
det er kroner eller dager. -/
theorem E10 [DecidableEq V] [DecidableEq W] (hf : ∀ a b, f a = f b → a = b) (h : List (Brev V)) (p : Post) :
    utfall fasit (kjoer fasit (h.map (Brev.map f))) p = (utfall fasit (kjoer fasit h) p).map f := by
  suffices H : Byttet f (kjoer fasit h) (kjoer fasit (h.map (Brev.map f))) from utfall_map f hf H p
  induction h using fra_slutten with
  | tom => exact ⟨fun _ => rfl, fun _ _ => rfl, rfl, rfl⟩
  | steg h b ih =>
    rw [List.map_append, List.map_cons, List.map_nil, kjoer_sist, kjoer_sist]
    exact steg_map f ih b

end Hovedlinjen
