import Eksempler

/-! # Én regel slått av om gangen

Hver prøve har et forløp der egenskapen holder med fasiten og faller når regelen er av. Setningen som faller, står i
kommentaren. -/

namespace Standpunkt.Proever
open Eksempler

/-- Egenskapen `e` holder med fasiten og faller med reglene `R`. -/
def faller (R : Regler) (e : Regler → Bool) : Bool := e fasit && !e R
def utf (R : Regler) (h : List H) (p : Post := P) : Utfall Nat := utfall R (kjoer R h).kjerne p
def summ (R : Regler) (h : List H) : Nat := summen R (kjoer R h).kjerne [P, Q, P3]
def avv (R : Regler) (h : List H) : List Nr := avvistI R false h

def dok3 : H := teD 9 4 [kr P 600]
-- E1
#guard faller { bareBrevVirker := false } fun R => utf R (m3 ++ [dok3]) == utf R m3
-- E11_papir
#guard faller { papirordrenVirker := false } fun R => fristen (kjoer R [.ordre true [(F, 6)]]) F == fristen (kjoer R [.ordre false [(F, 6)]]) F
-- E11
#guard faller { ordrenStenger := false } fun R => utf R (m3 ++ [.ordre false [], bh 9 9 [sv P 1 1]]) == utf R m3
-- trukket_paaberopelse_stenger
#guard faller { ugyldigAvvises := false } fun R => (utf R (trukketPaab ++ [te 5 8 [kr P 100]])).stilling == .trukket
-- E6_byggherren: byggherren «trekker» kravet til totalentreprenøren
#guard faller { bareEgneUtsagn := false } fun R => (utf R (start 500 ++ [bh 2 5 [.trekker P]])).stilling == .ubesvart
-- rekkefoelgen_i_brevet
#guard faller { motstridAvvises := false } fun R => utf R (start 500 ++ [bh 2 5 [sv P 1 400, sv P 1 350]]) == utf R (start 500 ++ [bh 2 5 [sv P 1 350, sv P 1 400]])
def rekke (us : List U) := m5.take 3 ++ [te 4 8 us]
def x1 : U := godtaInns vG .alle (some 3)
def x2 : U := godta P 3 [[.forSent vG]]
#guard faller { samtidig := false } fun R => utf R (rekke [x1, x2]) == utf R (rekke [x2, x1])
-- gaatt_fra: Byggherren har sagt «i tide» etter e-posten, og totalentreprenøren kan ikke godta innsigelsen i den.
def gaattFra := start 100 [vA] ++ [bh 2 12 [godkj, sv P 1 100, .iTide vA .alle], bhD 3 5 [.forSent vA .alle], te 4 14 [godtaInns vA .alle (some 3)]]
#guard faller { bareDetSomGjelder := false } fun R => (utf R gaattFra).sammenfall == gir 100
-- svaret_staar_paa_versjonen
#guard faller { svaretGjelderVersjonen := false } fun R => (utf R u2).stilling == .ubesvart
-- nyeste_krav_staar
#guard faller { nyesteKravStaar := false } fun R => (utf R toKrav).krav.map (·.1) == some 3
-- nytt_svar_maa_godtas (21 B)
#guard faller { nyttSvarMaaGodtas := false } fun R => summ R (m3 ++ [bh 4 9 [sv P 1 350]]) == 0
-- samme_utfall_uansett_vei
def somBrev := start 100 [vG] ++ [bh 2 3 [godkj], bh 3 5 [.svarer P 1 (to vG 30 80), .forSent vG .alle], te 4 8 [godta P 3]]
#guard faller { innsigelsenFoelgerBeloepet := false } fun R => (utf R m5).forutsetninger == (utf R somBrev).forutsetninger
-- E7, forutsetningene
#guard faller { innsigelsenErForutsetning := false } fun R => summ R u17 == 0
#guard faller { hindringenErForutsetning := false } fun R => (utf R m7 F).sammenfall == none
#guard faller { forholdetErForutsetning := false } fun R => summ R f9 == 0
-- E4_per_post og E3
#guard faller { andreErUendret := false } fun R => utf R m2 Q == utf R (m2.take 2) Q
-- nye_maa_avklares
#guard faller { nyeMaaAvklares := false } fun R => summ R (bareP ++ [bh 5 10 [sv P3 4 50]]) == 200
-- kort_brev_venter
#guard faller { henvisningenVenter := false } fun R => utf R (u9.take 3) == utf R (u9.take 2)
-- bytte_krever_grunn
#guard faller { grunnenMaaSies := false } fun R => (utf R u11).aapne == [vA]
-- innsigelsen_staar_med_svar
#guard faller { innsigelseMedSvar := false } fun R => avv R (besv ++ [bh 3 8 [.forSent vG .alle]]) == [3]
-- Spørsmål 30: Med B er det korte brevet ikke gyldig, og de 400 er ikke i summen (`frafall_alene_avvises_i_B`).
#guard faller { frafallAlene := false } fun R => summ R (m1 ++ [bh 4 9 [.iTide vG .alle]]) == 400
-- E5_tapt
#guard faller { taptKreverSvar := false } fun R => (utf R u12 Q).sammenfall == none
-- tapt_uten_annet_varsel
#guard faller { annetVarselKanBrukes := false } fun R => (utf R u25).sammenfall == none
-- formen_gjelder_uansett
#guard faller { formenGjelderUansett := false } fun R => (utf R f17).sammenfall == some (.gir (.form 1))
-- hver_versjon_er_et_varsel
def eldreInns := [te 1 3 [paab, kr F 10 [v361 1]], bh 2 5 [godkj, .forSent (v361 1) .alle], te 3 7 [kr F 14 [v361 1]]]
#guard faller { hverVersjonErEtVarsel := false } fun R => (utf R eldreInns F).aapne == []
-- sperren_holder
#guard faller { sperren := false } fun R => avv R (u24 true) == [4]
-- paaberopelsen_trekker_alt
#guard faller { paaberopelsenTrekkerKravene := false } fun R => summ R (start 100 [vA] ++ [bh 2 4 [godkj, sv P 1 100], te 3 5 [.trekkerPaaberopelsen], te 4 6 [paab], bh 5 7 [godkj]]) == 0
-- trukket_staar
#guard faller { trukketStaar := false } fun R => (utf R svarEtterTrekk).stilling == .trukket
-- E2 og E8: merket
#guard faller { merket := false } fun R => (merkerI R ePost).length == 5
#guard faller { medErMed := false } fun R => merkerI R u5 == []
#guard faller { ordrenTarBortMerkene := false } fun R => merkerI R ordre == []
#guard faller { frafalletVirker := false } fun R => (merkerI R u6).length == 5

end Standpunkt.Proever
