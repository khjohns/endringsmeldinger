import Forloep

/-! # Én regel slått av om gangen

Hver prøve viser et forløp der en egenskap ikke lenger holder. -/

namespace Streng.Proever
open Eksempler Forloep

def K' (R : Regler) (h : List H) : Kjerne Nat := (kjoer R h).kjerne
def U' (R : Regler) (h : List H) (p : Post) : Utfall Nat := utfall R (K' R h) p
def st' (R : Regler) (h : List H) (p : Post) : Stilling Nat := (U' R h p).stilling
def avklart' (R : Regler) (h : List H) (p : Post) : Option Nat := (U' R h p).avklart R

-- E1: Dokumentet endrer utfallet, også det eldre kravet på 600 000 kr.
def utenBareBrev : Regler := { bareBrevVirker := false }
example : st' utenBareBrev ePostSvar P1 ≠ st' utenBareBrev (ePostSvar.take 1) P1 ∧
    st' utenBareBrev eldreKrav P1 = .krevd 3 ⟨.sum 600000, []⟩ none := by decide
-- E12: Og da betyr rekkefølgen dokumentene registreres i, noe.
example : avklart' utenBareBrev [tre[0], tre[1], tre[2]] P1 = some 400000 ∧
    avklart' utenBareBrev [tre[0], tre[2], tre[1]] P1 = none := by decide

-- E11_papir: Endringsordren på papir virker ikke.
example : fristen (kjoer { papirordrenVirker := false } (papirordre true)) D1 = none ∧
    fristen (kjoer { papirordrenVirker := false } (papirordre false)) D1 = some 14 := by decide
-- E11: Et brev etter endringsordren endrer utfallet.
def etterOrdren := dager ++ [.ordre false [(D1, 14)], bhBrev 4 (d 1101) [svar D1 7]]
example : avklart' { ordrenStenger := false } etterOrdren D1 = none ∧ avklart' fasit etterOrdren D1 = some 14 := by decide

-- B: Ingen av partene kan svare på det den andre har registrert.
example : st' { svaretTarInnDokumentet := false } svarPaaEldre P1 = st' fasit eldreKrav P1 ∧
    avklart' { svaretTarInnDokumentet := false } ePostGodtatt P1 = none := by decide

-- eldre_enn_trekket og trukket_staar: Et krav fra før trekket kommer tilbake når BH svarer på det.
def utenGjeldende : Regler := { bareDetSomGjelder := false }
example : st' utenGjeldende (avsluttet ++ [bhBrev 7 (d 305) [svarPaa P1 6 350000]]) P1 = .krevd 6 ⟨.sum 350000, []⟩ (some (sv 350000)) := by
  decide
-- E6: TE godtar en innsigelse BH har gått fra i et nyere brev, og kravet på 500 000 kr er tapt.
example : (U' utenGjeldende (gaattFra false) P1).sammenfall = some .tapt := by decide
-- trukket_staar: Et trukket krav kommer tilbake når BH svarer.
example : (st' { trukketStaar := false } frafalt P1).kravet.isSome ∧ (st' fasit frafalt P1).kravet = none := by decide
-- trukket_staar, F1: Kravet på 100 000 kr kommer tilbake i summen når påberopelsen sendes på nytt.
example : avklart' { paaberopelsenTrekkerKravene := false } F1 P1 = some 100000 := by decide

-- kort_brev_venter: Innsigelsen forsvinner når TE viser til e-posten, før BH har svart.
example : (U' { henvisningenVenter := false } henvist P1).aapne = [] ∧ avklart' { henvisningenVenter := false } henvist P1 = some 60000 := by
  decide
-- E4_per_post, F2: «For sent for P2» gjør P1 uavklart.
example : (U' { varseletPerPost := false } F2 P1).aapne = [] ∧ (U' { varseletPerPost := false } F2 P1).uavklarte = [stein] := by decide
-- N2: P2 er med i summen uten at BH har sagt noe om varselet for P2.
example : avklart' { resterendeUavklart := false } bareP1 P2 = some 40000 := by decide
-- E3 og E4: Innsigelsen mot stein rammer vinterarbeidet.
example : (utfall { bareDetSomBygger := false } (K' fasit toGrunner) P2 [stein, vinter]).aapne = [stein] := by decide

-- E5: 500 000 kr blir sammenfall uten at BH har svart.
def godtattUtenSvar := [teBrev 1 (d 1003) [krev P1 500000], teBrev 2 (d 1004) [godta P1]]
example : (U' { godtaKreverSvar := false } godtattUtenSvar P1).sammenfall = kr 500000 := by decide
-- godtatt_er_siste_svar: 400 000 kr står som godtatt etter at BH har svart 350 000 kr.
def nyttSvar := fire ++ [bhBrev 5 (d 410) [svar P1 350000]]
example : avklart' { nyttSvarMaaGodtas := false } nyttSvar P1 = some 400000 ∧ avklart' fasit nyttSvar P1 = none := by decide
-- E7: 100 000 kr er med mens innsigelsen er åpen.
example : avklart' { summenUtenForutsetninger := false } senere P1 = some 100000 ∧ (U' { summenUtenForutsetninger := false } senere P1).aapne = [v1] := by
  decide
-- F17: Sammenfallet om oppgjørsformen forsvinner.
example : (U' { formenGjelderUansett := false } F17 P1).sammenfall = none := by decide

-- E6: BH trekker kravet til TE.
def feilPart := [teBrev 1 (d 1003) [krev P1 500000], bhBrev 2 (d 1004) [.trekker P1]]
example : st' { bareEgneUtsagn := false } feilPart P1 = .trukket 1 ⟨.sum 500000, []⟩ ∧
    st' fasit feilPart P1 = .krevd 1 ⟨.sum 500000, []⟩ none := by decide

-- E2: Dokumentet vises uten merke.
example : merkerI { merket := false } ePostSvar = [] := by decide
-- E2, 8049937908 punkt 3: Innsigelsen fra 6.10 får ikke merket når BH sa «i tide» 12.10.
example : merkerI { innsigelseAlltidMerket := false } eksempel2 = [] := by decide
-- N5: En e-post som ikke sier hva grunnen er, flytter datoen.
example : (U' { grunnenMaaSies := false } henvistUtenGrunn P1).aapne = [] := by decide
-- E11_merkene: Merket står etter endringsordren.
example : merkerI { ordrenTarBortMerkene := false } merketEtterOrdren = [(3, .varsel v1 P1)] := by decide
-- E8_alene: BH kan ikke ta bort merket ved å frafalle innsigelsen.
example : merkerI { frafalletVirker := false } frafaller = [(3, .varsel v1 P1)] := by decide

end Streng.Proever
