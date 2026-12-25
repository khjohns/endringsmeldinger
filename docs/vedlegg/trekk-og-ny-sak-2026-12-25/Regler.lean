import Korte
/-! Hvilke regler som virker i A, B, C og D: Slås regelen av, blir et brev tatt imot i stedet for avvist (eller omvendt), eller utfallet et
annet, i minst ett kort forløp. «ingen forskjell» i A betyr at de korte forløpene ikke prøver regelen, og da sier de ikke noe om B.
Bruk: `lean --run Regler.lean <A|B|C|D> <lengde> [regler …]`. -/
open HeleBrev HeleBrev.Eksempler HeleBrev.Korte
/-- Det partene ser: utfallet, summen, fristen, og om forholdet står, er avklart og saken er avsluttet. -/
structure Ser where
  v : SporUtfall
  f : SporUtfall
  sum : Nat
  fr : List (Navn × Nat)
  andre : List Bool
deriving DecidableEq
def ser (R : Regler) (K : Kjerne) : Ser := ⟨K.utfall R .vederlag, K.utfall R .frist, summen R K, fristen R K, [K.forhold.staar, K.forhold.avklart R, avsluttet R K, K.ordre.isSome]⟩
partial def ulikt (S : Sett) (R R' : Regler) (k i : Nat) (s s' : Sak) : Bool :=
  if k = 0 then false else (S.meny (3 + i) (30 + 2 * i)).any fun h =>
    let (a, t) := proev R s h
    let (a', t') := proev R' s' h
    if a != a' then true else if !a then false
    else if !decide (ser R t.kjerne = ser R' t'.kjerne) then true
    else ulikt S R R' (k - 1) (i + 1) t t'
def regler : List (String × (Regler → Regler)) := [
  ("bareBrevVirker", fun R => { R with bareBrevVirker := false }),
  ("papirordrenVirker", fun R => { R with papirordrenVirker := false }),
  ("ordrenStenger", fun R => { R with ordrenStenger := false }),
  ("ugyldigAvvises", fun R => { R with ugyldigAvvises := false }),
  ("begynnerMedPaaberopelsen", fun R => { R with begynnerMedPaaberopelsen := false }),
  ("kravKreverForholdet", fun R => { R with kravKreverForholdet := false }),
  ("nyttKravErUbesvart", fun R => { R with nyttKravErUbesvart := false }),
  ("alleKravposterMed", fun R => { R with alleKravposterMed := false }),
  ("beloepetErOverNull", fun R => { R with beloepetErOverNull := false }),
  ("nyttSvarMaaGodtas", fun R => { R with nyttSvarMaaGodtas := false }),
  ("innsigelsenGodtasMed", fun R => { R with innsigelsenGodtasMed := false }),
  ("oppgittKravKommerIkkeTilbake", fun R => { R with oppgittKravKommerIkkeTilbake := false }),
  ("fullGodkjenningErSammenfall", fun R => { R with fullGodkjenningErSammenfall := false }),
  ("forholdetMaaAvklares", fun R => { R with forholdetMaaAvklares := false }),
  ("kraveneFallerBort", fun R => { R with kraveneFallerBort := false }),
  ("sisteAvslagKanGodtas", fun R => { R with sisteAvslagKanGodtas := false }),
  ("bareAvslagetFraFoer", fun R => { R with bareAvslagetFraFoer := false }),
  ("avsluttetKanTrekkes", fun R => { R with avsluttetKanTrekkes := false }),
  ("datoenKorrigeresForSeg", fun R => { R with datoenKorrigeresForSeg := false }),
  ("stengtTarDatoer", fun R => { R with stengtTarDatoer := false }),
  ("kanSpoerrePaaNytt", fun R => { R with kanSpoerrePaaNytt := false }),
  ("tilbudGirIkkeSammenfall", fun R => { R with tilbudGirIkkeSammenfall := false }),
  ("tilbudUtenGodtakelse", fun R => { R with tilbudUtenGodtakelse := false }),
  ("merknadenHindrerIkke", fun R => { R with merknadenHindrerIkke := false }),
  ("nyttAvslagAapnerIkke", fun R => { R with nyttAvslagAapnerIkke := false }),
  ("subsidiaerGodkjenningHolderAapen", fun R => { R with subsidiaerGodkjenningHolderAapen := false }),
  ("frafalletStaar", fun R => { R with frafalletStaar := false }),
  ("iRekkefoelge", fun R => { R with iRekkefoelge := false }),
  ("talleneFaller", fun R => { R with talleneFaller := false }),
  ("ikkeMerEnnKravet", fun R => { R with ikkeMerEnnKravet := false }),
  ("tapGirNull", fun R => { R with tapGirNull := false }),
  ("vernetFoelgerDagene", fun R => { R with vernetFoelgerDagene := false }),
  ("vernetKreverForespoerselFoerst", fun R => { R with vernetKreverForespoerselFoerst := false }),
  ("opplysningenStaar", fun R => { R with opplysningenStaar := false }),
  ("formenHarIkkeBeloep", fun R => { R with formenHarIkkeBeloep := false }),
  ("begrensningenSies", fun R => { R with begrensningenSies := false }),
  ("annenFormErEnAnnen", fun R => { R with annenFormErEnAnnen := false }),
  ("fristenHarDager", fun R => { R with fristenHarDager := false }),
  ("hindringenGjelderHele", fun R => { R with hindringenGjelderHele := false }),
  ("sammeForhold", fun R => { R with sammeForhold := false }),
  ("ordrenGodkjennerForholdet", fun R => { R with ordrenGodkjennerForholdet := false }),
  ("papirordrenErIkkeSvar", fun R => { R with papirordrenErIkkeSvar := false }),
  ("henvisningenVenter", fun R => { R with henvisningenVenter := false }),
  ("varseletMaaVelges", fun R => { R with varseletMaaVelges := false }),
  ("saerskiltVarselMaaVelges", fun R => { R with saerskiltVarselMaaVelges := false }),
  ("varseletBesvaresMedKravet", fun R => { R with varseletBesvaresMedKravet := false }),
  ("svarBarePaaVarselTrengerGrunn", fun R => { R with svarBarePaaVarselTrengerGrunn := false }),
  ("brevetMaaFinnes", fun R => { R with brevetMaaFinnes := false }),
  ("ingenDatoErSenere", fun R => { R with ingenDatoErSenere := false }),
  ("varselFoerKravet", fun R => { R with varselFoerKravet := false }),
  ("bareOrdrenEndrerFristen", fun R => { R with bareOrdrenEndrerFristen := false })]
def main (a : List String) : IO Unit := do
  let k := (a.get! 1).toNat!
  let grunnlag : Regler := match a.get! 0 with
    | "A" => {} | "B" => { trekketStenger := true, avslagetStenger := true }
    | "C" => { trekketStenger := true } | _ => { nyRunde := true }
  let velg := a.drop 2
  for (n, f) in regler do
    if velg.isEmpty || velg.contains n then
      let R' := f grunnlag
      let u := settene.any fun S => ulikt S grunnlag R' k 0 (kjoer grunnlag S.start) (kjoer R' S.start)
      IO.println s!"{a.get! 0} {n} {if u then "virker" else "ingen forskjell"}"
      (← IO.getStdout).flush
