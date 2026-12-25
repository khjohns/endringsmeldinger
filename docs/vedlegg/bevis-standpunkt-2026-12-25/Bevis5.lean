import Bevis1

/-! # E9 og E10: bare rekkefølgen av datoene leses, og beløpene leses bare for å se om de er like -/

namespace Standpunkt
variable {V W : Type}

/-! ## Å bytte ut datoene og beløpene -/

section
variable (f : Tid → Tid) (g : V → W)

def Oppgjoer.kart : Oppgjoer V → Oppgjoer W
  | .sum v => .sum (g v)
  | .form n => .form n
def Krav.kart (k : Krav V) : Krav W := ⟨k.oppgjoer.kart g, k.varsler⟩
def Svar.kart (s : Svar V) : Svar W := ⟨s.beloep.map fun b => (b.1, b.2.kart g)⟩
def Utsagn.kart : Utsagn V → Utsagn W
  | .krever p k => .krever p (k.kart g)
  | .trekker p => .trekker p
  | .godtar p n ts m => .godtar p n ts m
  | .godtarOmVarselet v h q => .godtarOmVarselet v h q
  | .viserTil p vs => .viserTil p vs
  | .varsler v => .varsler v
  | .paaberoper vs => .paaberoper vs
  | .trekkerPaaberopelsen => .trekkerPaaberopelsen
  | .godtarOmForholdet q => .godtarOmForholdet q
  | .begrunner => .begrunner
  | .svarer p n sv => .svarer p n (sv.kart g)
  | .forSent v h => .forSent v h
  | .iTide v h => .iTide v h
  | .svarerForholdet q sv => .svarerForholdet q sv
  | .godtarTrekket d q => .godtarTrekket d q
  | .sporOmDager => .sporOmDager
  | .frafaller n om => .frafaller n om
def Brev.kart (b : Brev V) : Brev W := ⟨b.nr, b.avsender, f b.tid, b.utsagn.map (·.kart g)⟩
def Hendelse.kart : Hendelse V → Hendelse W
  | .brev b => .brev (b.kart f g)
  | .dokument d => .dokument (d.kart f g)
  | .ordre q dg => .ordre q (dg.map fun x => (x.1, g x.2))
def Versjon.kart (w : Versjon V) : Versjon W := ⟨w.nr, f w.tid, w.krav.kart g, w.vernet, w.svar.map fun x => (x.1, x.2.kart g)⟩
def SisteSvar.kart (s : SisteSvar V) : SisteSvar W := ⟨s.versjon, s.nr, s.sv.kart g⟩
def PostTilstand.kart (x : PostTilstand V) : PostTilstand W :=
  ⟨x.versjoner.map (·.kart f g), x.siste.map (·.kart g), x.godtatt, x.trukket.map f, x.henvist⟩
def ForholdTilstand.kart (x : ForholdTilstand) : ForholdTilstand := { x with trukket := x.trukket.map f }
def Kjerne.kart (K : Kjerne V) : Kjerne W := ⟨fun p => (K.post p).kart f g, K.forhold.kart f, K.varsel, K.forespoersel⟩
def Dokument.kart (d : Dokument V) : Dokument W := ⟨d.brev.kart f g, d.foer⟩
def Sak.kart (s : Sak V) : Sak W :=
  ⟨s.kjerne.kart f g, s.brevene.map (·.kart f g), s.dokumentene.map (·.kart f g), s.stengt.map (·.map fun x => (x.1, g x.2)),
    s.etterOrdren.map (·.kart f g)⟩
def Resultat.kart : Resultat V → Resultat W
  | .gir o => .gir (o.kart g)
  | .tapt => .tapt
end

section
variable {f : Tid → Tid} {g : V → W}

theorem kart_gjelder (u : Utsagn V) : (u.kart g).gjelder = u.gjelder := by
  funext e; cases u with
  | godtarTrekket d q => cases q <;> cases e <;> rfl
  | _ => cases e <;> rfl
theorem kart_part (u : Utsagn V) : (u.kart g).part = u.part := by cases u <;> rfl
theorem kart_poster (u : Utsagn V) : (u.kart g).poster = u.poster := by
  cases u with
  | godtarTrekket d q => cases q <;> rfl
  | _ => rfl
theorem kart_proeves (u : Utsagn V) : (u.kart g).proeves = u.proeves := by
  cases u with
  | godtarTrekket d q => cases q <;> rfl
  | godtarOmVarselet v h q => cases h <;> rfl
  | forSent v h => cases h <;> rfl
  | iTide v h => cases h <;> rfl
  | _ => rfl
theorem kart_moeter (u w : Utsagn V) : (u.kart g).moeter (w.kart g) = u.moeter w := by
  simp only [Utsagn.moeter, kart_gjelder, kart_proeves]

theorem kart_utenMotstrid (us : List (Utsagn V)) : utenMotstrid (us.map (·.kart g)) = utenMotstrid us := by
  induction us with
  | nil => rfl
  | cons u us ih => simp only [List.map_cons, utenMotstrid, ih, List.all_map, Function.comp_def, kart_moeter]

theorem kart_velformet (R : Regler) (b : Brev V) : (b.kart f g).velformet R = b.velformet R := by
  simp only [Brev.velformet, Brev.kart, kart_utenMotstrid, List.all_map, Function.comp_def, kart_part]

theorem find_kart {α β : Type} (l : List α) (h : α → β) (q : β → Bool) : (l.map h).find? q = (l.find? fun x => q (h x)).map h := by
  induction l with
  | nil => rfl
  | cons x l ih => simp only [List.map_cons, List.find?_cons]; split <;> simp_all

theorem kart_sier (b : Brev V) (e : Emne) : (b.kart f g).sier e = (b.sier e).map (·.kart g) := by
  simp only [Brev.sier, Brev.kart, find_kart, kart_gjelder]

theorem kart_finnDok (docs : List (Brev V)) (n : Nr) : finnDok (docs.map (·.kart f g)) n = (finnDok docs n).map (·.kart f g) := by
  simp only [finnDok, find_kart]; rfl

theorem kart_frafaltI (br : List (Brev V)) (d : Brev V) (e : Emne) :
    frafaltI (br.map (·.kart f g)) (d.kart f g) e = frafaltI br d e := by
  simp only [frafaltI, List.any_map, Function.comp_def, Brev.kart]
  congr 1; funext b; congr 2; funext u; cases u <;> rfl

theorem kart_kjente (br : List (Brev V)) : kjente (br.map (·.kart f g)) = kjente br := by
  simp only [kjente, List.flatMap_map, Brev.kart, kart_poster]

variable (hf : ∀ x y, f x < f y ↔ x < y)
include hf

theorem f_le (x y : Tid) : f x ≤ f y ↔ x ≤ y := by
  rw [← Nat.not_lt, ← Nat.not_lt, hf]

theorem kart_registrert (R : Regler) (docs br : List (Brev V)) (q : Part) (n : Nr) (e : Emne) :
    registrert R (docs.map (·.kart f g)) (br.map (·.kart f g)) q n e = (registrert R docs br q n e).map (·.kart f g) := by
  simp only [registrert, kart_finnDok]
  cases finnDok docs n with
  | none => rfl
  | some d =>
    have h1 : sagtSenere (br.map (·.kart f g)) (d.kart f g) e = sagtSenere br d e := by
      simp only [sagtSenere, List.any_map, Function.comp_def, Brev.kart, f_le hf, kart_gjelder]
    simp only [Option.map_some', Option.filter, fortsattSagt, h1, kart_frafaltI]
    show (if (decide (d.avsender = q) && _) = true then _ else _) = _
    split <;> rfl

theorem kart_etter (t : Option Tid) (x : Tid) : etter (t.map f) (f x) = etter t x := by
  cases t with
  | none => rfl
  | some t => simp only [Option.map_some', etter, hf]

theorem kart_kravI (R : Regler) (F : ForholdTilstand) (p : Post) (d : Brev V) :
    kravI R (F.kart f) p (d.kart f g) = (kravI R F p d).map (·.kart g) := by
  simp only [kravI, kart_sier, ForholdTilstand.kart, show (d.kart f g).tid = f d.tid from rfl, kart_etter hf]
  cases d.sier (.post p) with
  | none => rfl
  | some u => cases u <;> try rfl
              simp only [Option.map_some', Utsagn.kart]; split <;> rfl

theorem kart_registrertKrav (R : Regler) (docs br : List (Brev V)) (K : Kjerne V) (p : Post) (n : Nr) :
    registrertKrav R (docs.map (·.kart f g)) (br.map (·.kart f g)) (K.kart f g) p n =
      (registrertKrav R docs br K p n).map fun x => (f x.1, x.2.kart g) := by
  simp only [registrertKrav, kart_registrert hf]
  cases registrert R docs br .te n (.post p) with
  | none => rfl
  | some d =>
    simp only [Option.map_some', Option.some_bind, Kjerne.kart, PostTilstand.kart, show (d.kart f g).tid = f d.tid from rfl,
      kart_etter hf, kart_kravI hf]
    split
    · cases kravI R K.forhold p d <;> rfl
    · rfl

omit hf in
theorem kart_nyVersjon (R : Regler) (p : Post) (n : Nr) (t : Tid) (v : Bool) (k : Krav V) :
    nyVersjon R p n (f t) v (k.kart g) = (nyVersjon R p n t v k).kart f g := rfl

theorem kart_registrertSvar (R : Regler) (docs br : List (Brev V)) (K : Kjerne V) (p : Post) (n : Nr) :
    registrertSvar R (docs.map (·.kart f g)) (br.map (·.kart f g)) (K.kart f g) p n =
      (registrertSvar R docs br K p n).map fun x => (x.1.kart f g, x.2.kart g) := by
  simp only [registrertSvar, kart_registrert hf]
  cases registrert R docs br .bh n (.post p) with
  | none => rfl
  | some d =>
    simp only [Option.map_some', Option.some_bind, kart_sier]
    cases d.sier (.post p) with
    | none => rfl
    | some u =>
      cases u <;> try rfl
      next q kn sv =>
      simp only [Option.map_some', Utsagn.kart, Kjerne.kart, PostTilstand.kart, find_kart, kart_finnDok]
      have e1 : ((K.post p).versjoner.find? fun x => decide ((x.kart f g).nr = kn)) = (K.post p).versjoner.find? fun x => decide (x.nr = kn) := rfl
      rw [e1]
      cases (K.post p).versjoner.find? fun x => decide (x.nr = kn) with
      | some w =>
        simp only [Option.map_some', Option.some_bind, show (d.kart f g).tid = f d.tid from rfl, show (w.kart f g).tid = f w.tid from rfl, f_le hf]
        split <;> rfl
      | none =>
        simp only [Option.map_none']
        cases finnDok docs kn with
        | none => rfl
        | some kd =>
          simp only [Option.map_some', Option.some_bind, kart_kravI hf]
          show (Option.bind (if kd.avsender = .te then _ else none) _) = _
          split
          · cases kravI R K.forhold p kd with
            | none => rfl
            | some k =>
              simp only [Option.map_some', Option.some_bind]
              show (if f kd.tid ≤ f d.tid then _ else none) = Option.map _ (if kd.tid ≤ d.tid then _ else none)
              simp only [f_le hf]; split <;> rfl
          · rfl

omit hf in
theorem kart_nevner (sv : Svar V) (i : Innsigelse) : (sv.kart g).nevner i = sv.nevner i := by
  simp only [Svar.nevner, Svar.kart, List.any_map, Function.comp_def]

omit hf in
theorem kart_omVarseletI (d : Brev V) (v : Varsel) (p : Post) : omVarseletI (d.kart f g) v p = omVarseletI d v p := by
  simp only [omVarseletI, kart_sier]
  have h : ∀ o : Option (Utsagn V), (match o.map (·.kart g) with
      | some (.svarer _ _ sv) => if sv.nevner (.forSent v) then some true else none
      | _ => none) = (match o with
      | some (.svarer _ _ sv) => if sv.nevner (.forSent v) then some true else none
      | _ => none : Option Bool) := by
    intro o; cases o with
    | none => rfl
    | some u => cases u <;> try rfl
                simp only [Option.map_some', Utsagn.kart, kart_nevner]
  cases d.sier (.varsel v p) with
  | none => exact h _
  | some u => cases u <;> first | rfl | exact h _

theorem kart_registrertOmVarselet (R : Regler) (docs br : List (Brev V)) (n : Nr) (v : Varsel) (p : Post) :
    registrertOmVarselet R (docs.map (·.kart f g)) (br.map (·.kart f g)) n v p =
      (registrertOmVarselet R docs br n v p).map fun x => (f x.1, x.2) := by
  simp only [registrertOmVarselet, kart_registrert hf]
  cases registrert R docs br .bh n (.varsel v p) with
  | none => rfl
  | some d => simp only [Option.map_some', Option.some_bind, kart_omVarseletI]; cases omVarseletI d v p <;> rfl

theorem kart_registrertTrekk (R : Regler) (docs br : List (Brev V)) (n : Nr) (q : Option Post) :
    registrertTrekk R (docs.map (·.kart f g)) (br.map (·.kart f g)) n q = (registrertTrekk R docs br n q).map f := by
  cases q with
  | none =>
    simp only [registrertTrekk, kart_registrert hf]
    cases registrert R docs br .te n .forholdet with
    | none => rfl
    | some d =>
      simp only [Option.map_some', Option.some_bind, kart_sier]
      cases d.sier .forholdet with
      | none => rfl
      | some u => cases u <;> rfl
  | some p =>
    simp only [registrertTrekk, kart_registrert hf]
    cases registrert R docs br .te n (.post p) with
    | none => rfl
    | some d =>
      simp only [Option.map_some', Option.some_bind, kart_sier]
      cases d.sier (.post p) with
      | none => rfl
      | some u => cases u <;> rfl

theorem kart_paaberopelseI (R : Regler) (F : ForholdTilstand) (d : Brev V) :
    paaberopelseI R (F.kart f) (d.kart f g) = paaberopelseI R F d := by
  simp only [paaberopelseI, kart_sier, ForholdTilstand.kart, show (d.kart f g).tid = f d.tid from rfl, kart_etter hf]
  cases d.sier .forholdet with
  | none => rfl
  | some u => cases u <;> rfl

theorem kart_registrertOmForholdet (R : Regler) (docs br : List (Brev V)) (F : ForholdTilstand) (n : Nr) :
    registrertOmForholdet R (docs.map (·.kart f g)) (br.map (·.kart f g)) (F.kart f) n = registrertOmForholdet R docs br F n := by
  simp only [registrertOmForholdet, kart_registrert hf]
  cases registrert R docs br .bh n .forholdet with
  | none => rfl
  | some d =>
    simp only [Option.map_some', Option.some_bind, kart_sier]
    cases d.sier .forholdet with
    | none => rfl
    | some u =>
      cases u <;> try rfl
      next q sv => cases q with
        | none => rfl
        | some pn =>
          simp only [Option.map_some', Utsagn.kart, kart_finnDok]
          cases finnDok docs pn with
          | none => rfl
          | some pd =>
            simp only [Option.map_some', Option.some_bind, kart_paaberopelseI hf]
            show (if pd.avsender = .te ∧ f pd.tid ≤ f d.tid then _ else _) = _
            simp only [f_le hf]

theorem kart_paaberopelsen (R : Regler) (docs br : List (Brev V)) (F : ForholdTilstand) (n : Nr) :
    (registrert R (docs.map (·.kart f g)) (br.map (·.kart f g)) .te n .forholdet).bind (paaberopelseI R (F.kart f)) =
      (registrert R docs br .te n .forholdet).bind (paaberopelseI R F) := by
  rw [kart_registrert hf]
  cases registrert R docs br .te n .forholdet with
  | none => rfl
  | some d => simp only [Option.map_some', Option.some_bind, kart_paaberopelseI hf]

omit hf in
theorem kart_staar (x : PostTilstand V) : (x.kart f g).staar = x.staar.map (·.kart f g) := by
  simp only [PostTilstand.staar, PostTilstand.kart, Option.isSome_map']
  split
  · rfl
  · split
    · cases x.siste with
      | none => rfl
      | some s => simp only [Option.map_some', Option.some_bind, find_kart]; rfl
    · cases x.versjoner <;> rfl

omit hf in
theorem kart_bygger (F : ForholdTilstand) (x : PostTilstand V) : bygger (F.kart f) (x.kart f g) = bygger F x := by
  simp only [bygger, kart_staar]; cases x.staar <;> rfl

omit hf in
theorem kart_harVersjon (x : PostTilstand V) (n : Nr) : harVersjon (x.kart f g) n = harVersjon x n := by
  simp only [harVersjon, PostTilstand.kart, List.any_map, Function.comp_def, Versjon.kart]

theorem kart_settInn (R : Regler) (v : Versjon V) (l : List (Versjon V)) :
    settInn R (v.kart f g) (l.map (·.kart f g)) = (settInn R v l).map (·.kart f g) := by
  induction l with
  | nil => rfl
  | cons w l ih =>
    simp only [List.map_cons, settInn, show (w.kart f g).tid = f w.tid from rfl, show (v.kart f g).tid = f v.tid from rfl, hf]
    split
    · rfl
    · simp only [List.map_cons, ih]

omit hf in
theorem kart_medSvar (n m : Nr) (sv : Svar V) (l : List (Versjon V)) :
    medSvar n (m, sv.kart g) (l.map (·.kart f g)) = (medSvar n (m, sv) l).map (·.kart f g) := by
  simp only [medSvar, List.map_map]
  apply List.map_congr_left; intro w _; simp only [Function.comp]
  show (if w.nr = n then _ else _) = _
  split <;> rfl

omit hf in
theorem kart_faarSvar (R : Regler) (n m : Nr) (sv : Svar V) (x : PostTilstand V) :
    faarSvar R n m (sv.kart g) (x.kart f g) = (faarSvar R n m sv x).kart f g := by
  simp only [faarSvar, PostTilstand.kart, kart_medSvar]; rfl

omit hf in
theorem kart_trekkAlt (R : Regler) (t : Tid) (x : PostTilstand V) :
    trekkAlt R (f t) (x.kart f g) = (trekkAlt R t x).kart f g := by
  have h : ((x.kart f g).versjoner.isEmpty && (x.kart f g).trukket.isNone) = (x.versjoner.isEmpty && x.trukket.isNone) := by
    simp only [PostTilstand.kart]; cases x.versjoner <;> cases x.trukket <;> rfl
  simp only [trekkAlt, h]; split
  · split <;> rfl
  · rfl

omit hf in
theorem kart_siste (x : PostTilstand V) (n : Nr) : ((x.kart f g).siste.any fun s => decide (s.nr = n)) = x.siste.any fun s => decide (s.nr = n) := by
  simp only [PostTilstand.kart]; cases x.siste <;> rfl

theorem kart_nyPost (R : Regler) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (p : Post) :
    nyPost R (docs.map (·.kart f g)) (br.map (·.kart f g)) (K.kart f g) (b.kart f g) p = (nyPost R docs br K b p).kart f g := by
  have hp : (K.kart f g).post p = (K.post p).kart f g := rfl
  simp only [nyPost, kart_sier, hp]
  cases b.sier (.post p) with
  | none => rfl
  | some u =>
    cases u <;> try rfl
    case trekkerPaaberopelsen => exact kart_trekkAlt _ _ _
    case godtarTrekket d q =>
      cases q with
      | none =>
        simp only [Option.map_some', Utsagn.kart, kart_registrertTrekk hf]
        cases registrertTrekk R docs br d none with
        | none => rfl
        | some t => exact kart_trekkAlt _ _ _
      | some q =>
        simp only [Option.map_some', Utsagn.kart, kart_registrertTrekk hf]
        cases registrertTrekk R docs br d (some p) with
        | none => rfl
        | some t => rfl
    case godtar q n ts m =>
      simp only [Option.map_some', Utsagn.kart, kart_siste, kart_registrertSvar hf]
      split
      · rfl
      · cases registrertSvar R docs br K p n with
        | none => rfl
        | some x =>
          obtain ⟨w, sv⟩ := x
          simp only [Option.map_some', kart_harVersjon, show (w.kart f g).nr = w.nr from rfl]
          have : ({ (K.post p).kart f g with
              versjoner := if harVersjon (K.post p) w.nr then ((K.post p).kart f g).versjoner
                else settInn R (w.kart f g) ((K.post p).kart f g).versjoner } : PostTilstand W) =
              ({ K.post p with versjoner := if harVersjon (K.post p) w.nr then (K.post p).versjoner else settInn R w (K.post p).versjoner } :
                PostTilstand V).kart f g := by
            simp only [PostTilstand.kart, kart_settInn hf]; split <;> rfl
          rw [this, kart_faarSvar]; rfl
    case svarer q n sv =>
      simp only [Option.map_some', Utsagn.kart, kart_harVersjon, kart_registrertKrav hf]
      split
      · have e : (((K.post p).kart f g).versjoner.head?.map (·.nr)) = (K.post p).versjoner.head?.map (·.nr) := by
          simp only [PostTilstand.kart]; cases (K.post p).versjoner <;> rfl
        rw [e, show (b.kart f g).nr = b.nr from rfl, kart_faarSvar]
        split <;> rfl
      · cases registrertKrav R docs br K p n with
        | none => rfl
        | some x =>
          obtain ⟨t, k⟩ := x
          simp only [Option.map_some']
          have : ({ (K.post p).kart f g with
              versjoner := settInn R (nyVersjon R p n (f t) false (k.kart g)) ((K.post p).kart f g).versjoner, trukket := none } : PostTilstand W) =
              ({ K.post p with versjoner := settInn R (nyVersjon R p n t false k) (K.post p).versjoner, trukket := none } : PostTilstand V).kart f g := by
            simp only [PostTilstand.kart, kart_nyVersjon, kart_settInn hf]; rfl
          rw [this, show (b.kart f g).nr = b.nr from rfl, kart_faarSvar]

omit hf in
theorem kart_byttVarsler (R : Regler) (p : Post) (vs : List Varsel) (x : PostTilstand V) :
    byttVarsler R p vs (x.kart f g) = (byttVarsler R p vs x).kart f g := by
  simp only [byttVarsler, kart_staar]
  cases x.staar with
  | none => rfl
  | some s =>
    simp only [Option.map_some', PostTilstand.kart, List.map_map, PostTilstand.mk.injEq, and_true, true_and]
    apply List.map_congr_left; intro w _; simp only [Function.comp]
    show (if w.nr = s.nr then _ else _) = _
    split <;> rfl

omit hf in
theorem kart_svarerPaaVarselet (b : Brev V) (p : Post) : svarerPaaVarselet (b.kart f g) p = svarerPaaVarselet b p := by
  funext v; simp only [svarerPaaVarselet, kart_sier, Option.isSome_map']; rfl

omit hf in
theorem kart_medHenvisning (R : Regler) (b : Brev V) (p : Post) (x : PostTilstand V) :
    medHenvisning R (b.kart f g) p (x.kart f g) = (medHenvisning R b p x).kart f g := by
  have h : ∀ y : PostTilstand V, (match (y.kart f g).henvist with
      | some h => if !h.nye.isEmpty && h.nye.all (svarerPaaVarselet b p) then byttVarsler R p h.varsler (y.kart f g) else y.kart f g
      | none => y.kart f g) = (match y.henvist with
      | some h => if !h.nye.isEmpty && h.nye.all (svarerPaaVarselet b p) then byttVarsler R p h.varsler y else y
      | none => y).kart f g := by
    intro y; show (match y.henvist with | some h => _ | none => _) = _
    cases y.henvist with
    | none => rfl
    | some h => simp only [kart_byttVarsler]; split <;> rfl
  simp only [medHenvisning, kart_sier, kart_svarerPaaVarselet]
  cases b.sier (.varslene p) with
  | none => exact h x
  | some u =>
    cases u <;> try exact h x
    next q vs =>
      simp only [Option.map_some', Utsagn.kart, kart_byttVarsler, kart_staar]
      split
      · cases x.staar <;> rfl
      · rfl

theorem kart_nyttForhold (R : Regler) (docs br : List (Brev V)) (F : ForholdTilstand) (b : Brev V) :
    nyttForhold R (docs.map (·.kart f g)) (br.map (·.kart f g)) (F.kart f) (b.kart f g) = (nyttForhold R docs br F b).kart f := by
  have hb : ∀ sv vs, besvarForholdet sv vs (F.kart f) = (besvarForholdet sv vs F).kart f := by intro sv vs; cases sv <;> rfl
  simp only [nyttForhold, kart_sier]
  cases b.sier .forholdet with
  | none => rfl
  | some u =>
    cases u <;> try rfl
    case godtarTrekket d q => cases q with
      | none =>
        simp only [Option.map_some', Utsagn.kart, kart_registrertTrekk hf]
        cases registrertTrekk R docs br d none <;> rfl
      | some q => rfl
    case godtarOmForholdet q => cases q with
      | none => simp only [Option.map_some', Utsagn.kart]; show (if F.stilling = _ then _ else _) = _; split <;> rfl
      | some d =>
        simp only [Option.map_some', Utsagn.kart, kart_registrertOmForholdet hf]
        cases registrertOmForholdet R docs br F d with
        | none => rfl
        | some x => obtain ⟨sv, vs⟩ := x; simp only [hb]; split <;> rfl
    case svarerForholdet q sv => cases q with
      | none => simp only [Option.map_some', Utsagn.kart]; show (if F.stilling.erPaaberopt then _ else _) = _; split
                · exact hb _ _
                · rfl
      | some d =>
        simp only [Option.map_some', Utsagn.kart, kart_paaberopelsen hf]
        cases (registrert R docs br .te d .forholdet).bind (paaberopelseI R F) with
        | none => rfl
        | some vs => exact hb _ _

omit hf in
theorem kart_rettetMot (F : ForholdTilstand) (x : PostTilstand V) (v : Varsel) :
    rettetMot (F.kart f) (x.kart f g) v = rettetMot F x v := by
  simp only [rettetMot, kart_bygger, kart_staar]; split
  · cases x.staar <;> rfl
  · rfl

omit hf in
theorem kart_bareForAndre (b : Brev V) (v : Varsel) (p : Post) : bareForAndre (b.kart f g) v p = bareForAndre b v p := by
  simp only [bareForAndre, Brev.kart, List.any_map, Function.comp_def]
  congr 1; funext u; cases u <;> rfl

theorem kart_nyVarselstilling (R : Regler) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) (F : ForholdTilstand)
    (x : PostTilstand V) (v : Varsel) (p : Post) :
    nyVarselstilling R (docs.map (·.kart f g)) (br.map (·.kart f g)) (K.kart f g) (b.kart f g) (F.kart f) (x.kart f g) v p =
      nyVarselstilling R docs br K b F x v p := by
  have h1 : foelgerMed R (docs.map (·.kart f g)) (br.map (·.kart f g)) (K.kart f g) (b.kart f g) v p = foelgerMed R docs br K b v p := by
    simp only [foelgerMed, kart_sier]
    cases b.sier (.post p) with
    | none => rfl
    | some u =>
      cases u <;> try rfl
      next q n ts m =>
      simp only [Option.map_some', Utsagn.kart, show (K.kart f g).post p = (K.post p).kart f g from rfl, kart_siste,
        kart_registrertSvar hf, kart_registrertOmVarselet hf, Option.isSome_map', Option.map_map, Function.comp_def]
  have h2 : gjentarInnsigelsen (docs.map (·.kart f g)) (b.kart f g) v p = gjentarInnsigelsen docs b v p := by
    simp only [gjentarInnsigelsen, kart_sier]
    cases b.sier (.post p) with
    | none => rfl
    | some u =>
      cases u <;> try rfl
      next q n ts m =>
      simp only [Option.map_some', Utsagn.kart, kart_finnDok]
      cases finnDok docs n with
      | none => rfl
      | some d => simp only [Option.map_some', Option.any, kart_sier, Option.isSome_map']
  simp only [nyVarselstilling, h1, h2, kart_bareForAndre, kart_rettetMot, kart_bygger, kart_sier, show (K.kart f g).varsel = K.varsel from rfl]
  cases b.sier (.varsel v p) with
  | none => rfl
  | some u =>
    cases u <;> try rfl
    next w h q => cases q with
      | none => rfl
      | some d =>
        simp only [Option.map_some', Utsagn.kart, kart_registrertOmVarselet hf]
        cases registrertOmVarselet R docs br d v p with
        | none => rfl
        | some y =>
          obtain ⟨t, z⟩ := y
          cases z with
          | false => rfl
          | true =>
            simp only [Option.map_some', kart_staar]
            cases x.staar with
            | none => rfl
            | some w =>
              simp only [Option.map_some', Option.any, show (w.kart f g).tid = f w.tid from rfl, f_le hf]

omit hf in
theorem kart_nyForespoersel (K : Kjerne V) (b : Brev V) : nyForespoersel (K.kart f g) (b.kart f g) = nyForespoersel K b := by
  have h : (b.kart f g).utsagn.any (·.erFristkrav) = b.utsagn.any (·.erFristkrav) := by
    simp only [Brev.kart, List.any_map, Function.comp_def]; congr 1; funext u; cases u <;> rfl
  simp only [nyForespoersel, kart_sier, h, show (K.kart f g).forespoersel = K.forespoersel from rfl]
  cases b.sier .forespoerselen with
  | none => rfl
  | some u => cases u <;> rfl

theorem kart_nyKjerne (R : Regler) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) :
    nyKjerne R (docs.map (·.kart f g)) (br.map (·.kart f g)) (K.kart f g) (b.kart f g) = (nyKjerne R docs br K b).kart f g := by
  simp only [nyKjerne, Kjerne.kart, Kjerne.mk.injEq]
  have h1 := kart_nyttForhold hf R docs br K.forhold b (g := g)
  have h2 : ∀ p, medHenvisning R (b.kart f g) p (nyPost R (docs.map (·.kart f g)) (br.map (·.kart f g)) (K.kart f g) (b.kart f g) p) =
      (medHenvisning R b p (nyPost R docs br K b p)).kart f g := by intro p; rw [kart_nyPost hf, kart_medHenvisning]
  refine ⟨funext h2, h1, ?_, kart_nyForespoersel K b⟩
  funext v p
  have := kart_nyVarselstilling hf R docs br K b (nyttForhold R docs br K.forhold b) (medHenvisning R b p (nyPost R docs br K b p)) v p (g := g)
  rw [← this, ← h1, ← h2]; rfl

/-! ## Når brevet er gyldig -/

omit hf in
theorem kart_alleredeMed (R : Regler) (K : Kjerne V) (d : Brev V) (e : Emne) :
    alleredeMed R (K.kart f g) (d.kart f g) e = alleredeMed R K d e := by
  cases e <;> try rfl
  simp only [alleredeMed, kart_omVarseletI]; rfl

omit hf in
theorem kart_besvart (x : PostTilstand V) : besvart (x.kart f g) = besvart x := by
  simp only [besvart, kart_staar]; cases x.staar with
  | none => rfl
  | some w => simp only [Option.map_some', Option.any, Versjon.kart]; cases w.svar <;> rfl

omit hf in
theorem kart_harSvarPaa (b : Brev V) (p : Post) : harSvarPaa (b.kart f g) p = harSvarPaa b p := by
  simp only [harSvarPaa, kart_sier]; cases b.sier (.post p) with
  | none => rfl
  | some u => cases u <;> rfl

omit hf in
theorem kart_omVarseletKanSendes (R : Regler) (K K' : Kjerne V) (b : Brev V) (ps : List Post) (i : Bool) (v : Varsel) (h : Gjelder) :
    omVarseletKanSendes R (K.kart f g) (K'.kart f g) (b.kart f g) ps i v h = omVarseletKanSendes R K K' b ps i v h := by
  have h1 : ∀ p, bygger (K'.kart f g).forhold ((K'.kart f g).post p) = bygger K'.forhold (K'.post p) := fun p => kart_bygger _ _
  have h2 : ∀ p, besvart ((K.kart f g).post p) = besvart (K.post p) := fun p => kart_besvart _
  have h3 : ∀ p, besvart ((K'.kart f g).post p) = besvart (K'.post p) := fun p => kart_besvart _
  have h4 : ∀ p, ((K'.kart f g).post p).staar.any (·.vernet) = (K'.post p).staar.any (·.vernet) := by
    intro p; show ((K'.post p).kart f g).staar.any _ = _; rw [kart_staar]; cases (K'.post p).staar <;> rfl
  simp only [omVarseletKanSendes, h1, h2, h3, h4, kart_harSvarPaa, kart_svarerPaaVarselet,
    show ∀ p, ((K.kart f g).post p).henvist = (K.post p).henvist from fun _ => rfl, show (K.kart f g).varsel = K.varsel from rfl]

omit hf in
theorem kart_svaretKanSendes (R : Regler) (K' : Kjerne V) (p : Post) (n : Nr) (sv : Svar V) :
    svaretKanSendes R (K'.kart f g) p n (sv.kart g) = svaretKanSendes R K' p n sv := by
  have h : (((((K'.kart f g).post p).versjoner.find? fun w => decide (w.nr = n)).map (·.krav.varsler)).getD []) =
      ((((K'.post p).versjoner.find? fun w => decide (w.nr = n)).map (·.krav.varsler)).getD []) := by
    show ((((K'.post p).versjoner.map (·.kart f g)).find? _).map _).getD [] = _
    rw [find_kart, Option.map_map]; rfl
  simp only [svaretKanSendes, h, Svar.kart, List.all_map, Function.comp_def, show (K'.kart f g).varsel = K'.varsel from rfl,
    show (K'.kart f g).forhold.varsler = K'.forhold.varsler from rfl]
  congr 2
  cases sv.beloep <;> rfl

theorem kart_lovlig (R : Regler) (docs br : List (Brev V)) (K K' : Kjerne V) (b : Brev V) (u : Utsagn V) :
    lovlig R (docs.map (·.kart f g)) (br.map (·.kart f g)) (K.kart f g) (K'.kart f g) (b.kart f g) (u.kart g) =
      lovlig R docs br K K' b u := by
  have hkj : kjente (br.map (·.kart f g) ++ [b.kart f g]) = kjente (br ++ [b]) := by
    rw [← kart_kjente (f := f) (g := g) (br ++ [b])]; simp only [List.map_append, List.map_cons, List.map_nil]
  have hst : ∀ p, ((K.kart f g).post p).staar = (K.post p).staar.map (·.kart f g) := fun p => kart_staar _
  have hsk : ∀ p, staarKrav ((K.kart f g).post p) = staarKrav (K.post p) := by
    intro p; simp only [staarKrav, hst, Option.isSome_map']
  have hF : (K.kart f g).forhold.stilling = K.forhold.stilling := rfl
  have hF' : (K'.kart f g).forhold.stilling = K'.forhold.stilling := rfl
  cases u with
  | krever p k =>
    simp only [Utsagn.kart, lovlig, hF']
    show (_ && (_ || ((K.post p).versjoner.map (·.kart f g)).isEmpty || _)) = _
    congr 1
    have : ((K.post p).versjoner.map (·.kart f g)).isEmpty = (K.post p).versjoner.isEmpty := by cases (K.post p).versjoner <;> rfl
    rw [this]; congr 2; funext v; congr 1
    show ((K.post p).versjoner.map (·.kart f g)).head?.any _ = _
    cases (K.post p).versjoner <;> rfl
  | trekker p => exact hsk p
  | godtar p n ts m =>
    simp only [Utsagn.kart, lovlig, hF', show (K.kart f g).post p = (K.post p).kart f g from rfl, kart_siste, kart_registrertSvar hf]
    congr 1
    have key : ∀ o : Option (Svar V), (o.map (·.kart g)).any (fun sv => !ts.isEmpty && ts.all (fun t => sv.beloep.any fun x => decide (x.1 = t)) &&
        (!m || sv.nevner .ikkeHindret)) = o.any (fun sv => !ts.isEmpty && ts.all (fun t => sv.beloep.any fun x => decide (x.1 = t)) &&
        (!m || sv.nevner .ikkeHindret)) := by
      intro o; cases o with
      | none => rfl
      | some sv =>
        simp only [Option.map_some', Option.any, kart_nevner]
        congr 3; funext t; simp only [Svar.kart, List.any_map, Function.comp_def]
    rw [← key]; congr 1
    split
    · show ((K.post p).siste.map (·.kart g)).map _ = _; cases (K.post p).siste <;> rfl
    · cases registrertSvar R docs br K p n <;> rfl
  | godtarOmVarselet v h q => cases q with
    | none => cases h with
      | alle =>
        simp only [Utsagn.kart, lovlig, List.any_map, Function.comp_def, kart_kjente]
        congr 1; congr 1; funext c; simp only [Brev.kart, List.any_map, Function.comp_def]
        congr 1; funext u; cases u <;> rfl
      | bare ps => rfl
    | some d => cases h with
      | alle =>
        simp only [Utsagn.kart, lovlig, kart_finnDok]
        cases finnDok docs d with
        | none => rfl
        | some d =>
          simp only [Option.map_some', Option.any, Brev.kart, List.any_map, Function.comp_def]
          congr 2; funext u; cases u <;> rfl
      | bare ps =>
        simp only [Utsagn.kart, lovlig, kart_registrertOmVarselet hf, Option.isSome_map']
  | viserTil p vs =>
    simp only [Utsagn.kart, lovlig, hsk, hst, Option.map_map]; rfl
  | varsler v => rfl
  | paaberoper vs => rfl
  | trekkerPaaberopelsen => rfl
  | godtarOmForholdet q => cases q with
    | none => rfl
    | some d =>
      simp only [Utsagn.kart, lovlig, hF, show (K.kart f g).forhold = K.forhold.kart f from rfl, kart_registrertOmForholdet hf]; rfl
  | begrunner => rfl
  | svarer p n sv =>
    simp only [Utsagn.kart, lovlig, hF', show (K.kart f g).post p = (K.post p).kart f g from rfl, kart_harVersjon,
      kart_registrertKrav hf, Option.isSome_map', kart_svaretKanSendes]
  | forSent v h => simp only [Utsagn.kart, lovlig, hkj, kart_omVarseletKanSendes]
  | iTide v h => simp only [Utsagn.kart, lovlig, hkj, kart_omVarseletKanSendes]
  | svarerForholdet q sv => cases q with
    | none => rfl
    | some d =>
      simp only [Utsagn.kart, lovlig, show (K.kart f g).forhold = K.forhold.kart f from rfl, kart_paaberopelsen hf]; rfl
  | godtarTrekket d q => cases q with
    | none => simp only [Utsagn.kart, lovlig, hF, kart_registrertTrekk hf, Option.isSome_map']
    | some p => simp only [Utsagn.kart, lovlig, hsk, kart_registrertTrekk hf, Option.isSome_map']
  | sporOmDager =>
    simp only [Utsagn.kart, lovlig, kart_kjente]
    congr 1; congr 1; funext p; congr 1
    show ((K.post p).versjoner.map (·.kart f g)).isEmpty = _; cases (K.post p).versjoner <;> rfl
  | frafaller n om =>
    simp only [Utsagn.kart, lovlig, kart_finnDok, hkj]
    cases finnDok docs n with
    | none => rfl
    | some d =>
      cases om <;> simp only [Option.map_some', Option.any, kart_sier, Option.isSome_map', kart_alleredeMed] <;> rfl

theorem kart_gyldig (R : Regler) (docs br : List (Brev V)) (K : Kjerne V) (b : Brev V) :
    gyldig R (docs.map (·.kart f g)) (br.map (·.kart f g)) (K.kart f g) (b.kart f g) = gyldig R docs br K b := by
  simp only [gyldig, kart_velformet, kart_nyKjerne hf]
  congr 2
  show (b.utsagn.map (·.kart g)).all _ = _
  simp only [List.all_map, Function.comp_def, kart_lovlig hf]

/-! ## Hele forløpet -/

theorem kart_steg (a : Bool) (s : Sak V) (h : Hendelse V) :
    steg (fasit a) (s.kart f g) (h.kart f g) = (steg (fasit a) s h).kart f g := by
  have hst : (s.kart f g).stengt.isSome = s.stengt.isSome := by simp only [Sak.kart, Option.isSome_map']
  have hdk : (s.kart f g).dok = s.dok.map (·.kart f g) := by simp only [Sak.dok, Sak.kart, List.map_map]; rfl
  cases h with
  | brev b =>
    simp only [Hendelse.kart, steg, hst]; split
    · rfl
    · simp only [stegBrev, hdk, show (s.kart f g).brevene = s.brevene.map (·.kart f g) from rfl,
        show (s.kart f g).kjerne = s.kjerne.kart f g from rfl, kart_gyldig hf]
      split
      · simp only [kjerneEtter, f07, if_true, kart_nyKjerne hf, Sak.kart, List.map_append, List.map_cons, List.map_nil]
      · rfl
  | dokument d =>
    simp only [Hendelse.kart, steg, hst, kart_velformet]; split
    · rfl
    · split
      · simp only [Sak.kart, List.map_append, List.map_cons, List.map_nil]
      · simp only [f01, if_true, Sak.kart, List.map_append, List.map_cons, List.map_nil, List.length_map]; rfl
  | ordre q dg =>
    simp only [Hendelse.kart, steg, hst]; split <;> rfl

/-- E9 og E10 for tilstanden: Byttes datoene ut med andre i samme rekkefølge, og beløpene med andre, er tilstanden den samme
med de nye. -/
theorem kart_kjoer (a : Bool) (h : List (Hendelse V)) (o : Bool) :
    kjoer (fasit a) (h.map (·.kart f g)) o = (kjoer (fasit a) h o).kart f g := by
  have : ∀ (h : List (Hendelse V)) (s : Sak V),
      kjoerFra (fasit a) (s.kart f g) (h.map (·.kart f g)) = (kjoerFra (fasit a) s h).kart f g := by
    intro h; induction h with
    | nil => exact fun _ => rfl
    | cons x h ih => intro s; simp only [kjoerFra, List.map_cons, List.foldl_cons, kart_steg hf] at ih ⊢; exact ih _
  exact this h (tom o)
end

/-! ## Utfallet -/

section
variable [DecidableEq V] [DecidableEq W] {f : Tid → Tid} {g : V → W} (hg : ∀ x y, g x = g y → x = y)

omit [DecidableEq V] [DecidableEq W] in
theorem kart_finn (sv : Svar V) (t : Tilfelle) : (sv.kart g).finn t = (sv.finn t).map (·.kart g) := by
  simp only [Svar.finn, Svar.kart, find_kart, Option.map_map]; rfl

omit [DecidableEq V] [DecidableEq W] in
theorem kart_form (sv : Svar V) : (sv.kart g).form = sv.form.map (·.kart g) := by
  obtain ⟨l⟩ := sv
  simp only [Svar.form, Svar.kart]
  induction l with
  | nil => rfl
  | cons x l ih =>
    obtain ⟨t, o⟩ := x
    cases o with
    | sum v => simpa only [List.map_cons, List.find?_cons, Oppgjoer.kart] using ih
    | form n => rfl

omit [DecidableEq V] [DecidableEq W] in
theorem kart_varslerMed (K : Kjerne V) (p : Post) : varslerMed (K.kart f g) p = varslerMed K p := by
  funext st; simp only [varslerMed]
  show (bygger (K.forhold.kart f) ((K.post p).kart f g)).filter _ = _
  rw [kart_bygger]; rfl

omit [DecidableEq V] [DecidableEq W] in
theorem kart_erTapt (R : Regler) (K : Kjerne V) (p : Post) (w : Versjon V) : erTapt R (K.kart f g) p (w.kart f g) = erTapt R K p w := by
  have h1 : bygger (K.kart f g).forhold ((K.kart f g).post p) = bygger K.forhold (K.post p) := kart_bygger _ _
  have h2 : ∀ st : Varselstilling, st.gjelderVersjonen (w.kart f g) = st.gjelderVersjonen w := by
    intro st; cases st <;> try rfl
    simp only [Varselstilling.gjelderVersjonen, Versjon.kart]; cases w.svar <;> rfl
  simp only [erTapt, h1, h2]; rfl

omit [DecidableEq V] [DecidableEq W] in
theorem kart_svaret (x : PostTilstand V) : (x.kart f g).svaret = x.svaret.map (·.kart g) := by
  simp only [PostTilstand.svaret, kart_staar]
  show (if x.godtatt.isSome then _ else _) = _
  split
  · show (x.siste.map (·.kart g)).map _ = _; cases x.siste <;> rfl
  · cases x.staar with
    | none => rfl
    | some w => show (w.svar.map _).head?.map _ = (w.svar.head?.map (·.2)).map _; cases w.svar <;> rfl

omit [DecidableEq V] [DecidableEq W] in
include hg in
theorem kart_inj {o o' : Oppgjoer V} (h : o.kart g = o'.kart g) : o = o' := by
  cases o <;> cases o' <;> simp only [Oppgjoer.kart, Oppgjoer.sum.injEq, Oppgjoer.form.injEq, reduceCtorEq] at h
  · rw [hg _ _ h]
  · rw [h]

include hg in
theorem kart_enighet (R : Regler) (K : Kjerne V) (p : Post) : enighet R (K.kart f g) p = (enighet R K p).map (·.kart g) := by
  have h1 : ((K.kart f g).post p).staar = (K.post p).staar.map (·.kart f g) := kart_staar _
  have h2 : ((K.kart f g).post p).svaret = (K.post p).svaret.map (·.kart g) := kart_svaret _
  have h3 : ((K.kart f g).post p).godtatt = (K.post p).godtatt := rfl
  have h4 : tilfellet (K.kart f g) p = tilfellet K p := by simp only [tilfellet, kart_varslerMed, h3]
  simp only [enighet, h1, h2, h3, h4]
  cases (K.post p).staar with
  | none => rfl
  | some w =>
    simp only [Option.map_some', kart_erTapt]
    have hhd : ((K.kart f g).post p).versjoner.head?.any (fun u => decide (u.nr = (w.kart f g).nr)) =
        (K.post p).versjoner.head?.any (fun u => decide (u.nr = w.nr)) := by
      show ((K.post p).versjoner.map (·.kart f g)).head?.any _ = _; cases (K.post p).versjoner <;> rfl
    simp only [hhd]
    have hopp : ∀ (o : Option (Oppgjoer V)) (o' : Oppgjoer V), o.map (Oppgjoer.kart g) = some (o'.kart g) ↔ o = some o' := by
      intro o o'; cases o with
      | none => simp
      | some o => simp only [Option.map_some', Option.some.injEq]; exact ⟨kart_inj hg, fun h => by rw [h]⟩
    have hk : (w.kart f g).krav.oppgjoer = w.krav.oppgjoer.kart g := rfl
    -- det godtatte beløpet
    have hgb : godtattBeloep (K.kart f g) p = (godtattBeloep K p).map (·.kart g) := by
      simp only [godtattBeloep, h2, h3, h4]
      cases (K.post p).godtatt with
      | none => rfl
      | some gd => cases (K.post p).svaret with
        | none => rfl
        | some sv => simp only [Option.map_some', kart_finn]; split <;> rfl
    simp only [hgb]
    cases godtattBeloep K p with
    | some o => rfl
    | none =>
      simp only [Option.map_none']
      split
      · rfl
      · cases (K.post p).svaret with
        | none => rfl
        | some sv =>
          simp only [Option.map_some', kart_form, kart_finn, hk, hopp]
          have hfo : (if R.formenGjelderUansett = true ∧ ((K.post p).godtatt.isSome = true ∨ sv.form = some w.krav.oppgjoer)
              then sv.form.map (·.kart g) else none) =
              (if R.formenGjelderUansett = true ∧ ((K.post p).godtatt.isSome = true ∨ sv.form = some w.krav.oppgjoer)
              then sv.form else none).map (·.kart g) := by split <;> rfl
          rw [hfo]
          cases (if R.formenGjelderUansett = true ∧ ((K.post p).godtatt.isSome = true ∨ sv.form = some w.krav.oppgjoer)
              then sv.form else none) with
          | some o => rfl
          | none => simp only [Option.map_none']; split <;> rfl

omit [DecidableEq V] [DecidableEq W] in
theorem kart_forutsetninger (R : Regler) (K : Kjerne V) (p : Post) : forutsetninger R (K.kart f g) p = forutsetninger R K p := by
  have h : ((K.kart f g).post p).svaret.any (·.nevner .ikkeHindret) = (K.post p).svaret.any (·.nevner .ikkeHindret) := by
    show ((K.post p).kart f g).svaret.any _ = _
    rw [kart_svaret]; cases (K.post p).svaret with
    | none => rfl
    | some sv => exact kart_nevner sv _
  simp only [forutsetninger, kart_varslerMed, h]; rfl

include hg in
theorem kart_sammenfall (R : Regler) (K : Kjerne V) (p : Post) : sammenfall R (K.kart f g) p = (sammenfall R K p).map (·.kart g) := by
  simp only [sammenfall, kart_enighet hg, kart_forutsetninger]
  cases enighet R K p with
  | none => rfl
  | some r => cases r with
    | tapt => rfl
    | gir o => simp only [Option.map_some', Resultat.kart]; split <;> rfl

/-- E9: Byttes alle datoene ut med andre i samme rekkefølge, er utfallene de samme, og de samme brevene er gyldige. Løsningen
leser altså bare hvilken dag som er først, aldri hvor lang tid som er gått. -/
theorem E9 (a : Bool) (h : List (Hendelse V)) (o : Bool) (f : Tid → Tid) (hf : ∀ x y, f x < f y ↔ x < y) (p : Post) :
    let s := kjoer (fasit a) h o
    let s' := kjoer (fasit a) (h.map (·.kart f id)) o
    sammenfall (fasit a) s'.kjerne p = sammenfall (fasit a) s.kjerne p ∧
      forutsetninger (fasit a) s'.kjerne p = forutsetninger (fasit a) s.kjerne p ∧
      stilling (s'.kjerne.post p) = stilling (s.kjerne.post p) ∧
      s'.brevene.map (·.nr) = s.brevene.map (·.nr) := by
  simp only [kart_kjoer hf]
  refine ⟨?_, kart_forutsetninger _ _ _, ?_, by simp only [Sak.kart, List.map_map]; rfl⟩
  · show sammenfall _ ((kjoer (fasit a) h o).kjerne.kart f id) p = _
    rw [kart_sammenfall (g := id) (fun _ _ h => h)]
    have : ∀ r : Resultat V, r.kart id = r := by intro r; cases r with
      | tapt => rfl
      | gir o => cases o <;> rfl
    cases sammenfall (fasit a) (kjoer (fasit a) h o).kjerne p with
    | none => rfl
    | some r => simp only [Option.map_some', this]
  · show stilling (((kjoer (fasit a) h o).kjerne.post p).kart f id) = _
    generalize (kjoer (fasit a) h o).kjerne.post p = x
    simp only [stilling, PostTilstand.kart, Option.isSome_map']
    split
    · rfl
    · split
      · rfl
      · cases x.versjoner with
        | nil => rfl
        | cons w l => simp only [List.map_cons, List.head?_cons, Versjon.kart]; cases w.svar <;> rfl

include hg in
/-- E10: Byttes alle beløpene ut med andre, er utfallene de samme med de nye. Regelen er den samme for kroner og dager, for
`V` er hva som helst der like verdier kan kjennes igjen. -/
theorem E10 (a : Bool) (h : List (Hendelse V)) (o : Bool) (p : Post) :
    let s := kjoer (fasit a) h o
    let s' := kjoer (fasit a) (h.map (·.kart id g)) o
    sammenfall (fasit a) s'.kjerne p = (sammenfall (fasit a) s.kjerne p).map (·.kart g) ∧
      forutsetninger (fasit a) s'.kjerne p = forutsetninger (fasit a) s.kjerne p ∧
      s'.brevene.map (·.nr) = s.brevene.map (·.nr) := by
  have hf : ∀ x y : Tid, id x < id y ↔ x < y := fun _ _ => Iff.rfl
  simp only [kart_kjoer hf]
  exact ⟨kart_sammenfall hg _ _ _, kart_forutsetninger _ _ _, by simp only [Sak.kart, List.map_map]; rfl⟩
end

end Standpunkt
