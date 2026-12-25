import Korte

/-! # Én regel av om gangen, og det saken må huske

Hver prøve har et forløp der egenskapen holder med alle reglene og faller når én er av. Egenskapen står i kommentaren. -/

namespace HeleBrev.Proever
open Eksempler

/-- Egenskapen `e` holder med fasiten og faller med reglene `R`. -/
def faller (R : Regler) (e : Regler → Bool) : Bool := e fasit && !e R
def kj (R : Regler) (h : List H) : Kjerne := (kjoer R h).kjerne
def ut (R : Regler) (h : List H) (s : Slag := .vederlag) : SporUtfall := (kj R h).utfall R s
def su (R : Regler) (h : List H) : Nat := summen R (kj R h)
/-- Hendelse nummer `i` avvises. -/
def avv (R : Regler) (h : List H) (i : Nat) : Bool := decide (kj R (h.take i) = kj R (h.take (i + 1)))

-- H1
#guard faller { bareBrevVirker := false } fun R => ut R (e38 ++ [somDokument (bh 3 12 none (tall [400]))]) == ut R e38
-- H1_papir
#guard faller { papirordrenVirker := false } fun R => fristen R (kj R (e38 ++ [eo true [(1, 8)]])) == [(1, 8)]
-- ordren_stenger
#guard faller { ordrenStenger := false } fun R => ut R (e38 ++ [eo true [], bh 4 9 none (tall [400])]) == ut R e38
-- H8_sammenfallet: BH godkjenner 600 av 500
#guard faller { ugyldigAvvises := false } fun R => su R (e38 ++ [bh 3 9 none (tall [600]), te 4 10 none godta]) == 0
-- S44 A: saken begynner med påberopelsen
#guard faller { begynnerMedPaaberopelsen := false } fun R => avv R [te 1 1 none none none [.p33_4]] 0
-- krav_forutsetter_forholdet
#guard faller { kravKreverForholdet := false } fun R => (ut R (godtattInnsigelse ++ [te 4 8 none (krev [(1, 90)])])).krav == none
-- H3
#guard faller { nyttKravErUbesvart := false } fun R => (ut R (e39 ++ [te 3 14 none (krev [(1, 500)])])).svar == none
-- kravposten_forsvinner_ikke
#guard faller { alleKravposterMed := false } fun R => ut R (e36 ++ [te 3 7 none (krev [(2, 250)])]) == ut R e36
-- S53 a
#guard faller { beloepetErOverNull := false } fun R => avv R [te 1 1 paab (krev [(1, 0)])] 0
-- nytt_svar_maa_godtas
#guard faller { nyttSvarMaaGodtas := false } fun R => su R (e38 ++ [bh 3 9 none (tall [400]), te 4 10 none godta, bh 5 12 none (tall [300])]) == 0
-- H6: summen bruker tallene som gjelder når innsigelsene fører fram
#guard faller { innsigelsenGodtasMed := false } fun R => su R (e39 ++ [te 3 12 none godta]) == 0
-- H7_byggherren: BH kan alene gi sammenfall
#guard faller { fullGodkjenningErSammenfall := false } fun R => su R (e38 ++ [bh 3 9 none (tall [500])]) == 500
-- H6: forholdet er avklart
#guard faller { forholdetMaaAvklares := false } fun R => su R avslaatt == 0
-- kravene_faller_bort
#guard faller { kraveneFallerBort := false } fun R => (ut R godtattAvslag).krav == none
-- KA-U92
#guard faller { sisteAvslagKanGodtas := false } fun R => avsluttet R (kj R godtattAvslag)
-- frafallet_staar
#guard faller { frafalletStaar := false } fun R => su R (e32 ++ [bh 4 9 frafall, te 5 11 paal]) == 100
-- bare_avslaget_fra_foer
#guard faller { bareAvslagetFraFoer := false } fun R => avv R (foerNyVersjon (forSent322 .godkjent)) 3
-- stengt_er_endelig
#guard faller { avslutningenStenger := false } fun R => avsluttet R (kj R (godtattAvslag ++ [te 5 10 paab]))
#guard faller { avslutningenStenger := false } fun R => avsluttet R (kj R (trukket ++ [te 4 8 paab]))
-- datoen_endres_ikke
#guard faller { datoenKorrigeresForSeg := false } fun R => avv R (e11.take 1 ++ [te 2 8 (paal 3)]) 1
-- OV-U150 punkt 7: en stengt sak tar imot en rettet dato
#guard faller { stengtTarDatoer := false } fun R => !avv R (stengt ++ [retter13 5 8 3]) 4
-- MM-U59 punkt 10: brevet som korrigerer dagen, sier ikke noe annet
#guard faller { korrigeringenErEgetBrev := false } fun R => su R (godkjent300 ++ [te 4 7 (some (.korrigererDatoen 2)) (krev [(1, 350)])]) == 300
-- en_for_hvert_varsel
#guard faller { enForHvertVarsel := false } fun R => avv R (sak58 ++ [spoer 5 65 stein]) 4
#guard faller { spoerFoerKravet := false } fun R => avv R (sak58.take 2 ++ [bareStein 3 20, spoer 4 25 stein]) 3
-- innsigelsen_gjelder_forespoerselen: Innsigelsen etter 33.6.2 gjelder ikke en frist som aldri har bygd på varselet om stein
#guard faller { forespoerselenGjelderVarselet := false } fun R => avv R (toFrister58 ++ [bh 6 85 godkj none forFrist2]) 5
-- svaret_sier_dagene: TE sier hvor mange av de 14 dagene som er for stein
#guard faller { svarteDager := false } fun R => avv R (sak58 ++ [begge334 5 81 14]) 4
-- andre_dager_staar: Innsigelsen om stein tar ikke dagene for vinterarbeidet
#guard faller { delerForHvertVarsel := false } fun R => avv R (krav58 ++ [bh 6 85 godkj none (steinForSent (deler 0 0) (.alltid (deler 6 8)))]) 5
-- innsigelsen_varer, ubesvart_kan_sies og byttet_endrer_ikke_vernet: TE bytter varselet etter at BH har spurt (V24)
#guard faller { byttetEndrerIkke := false } fun R => !avv R (byttetIKravet ++ [bh 7 85 none none (steinForSent (.sum 0) (.alltid (.sum 6)))]) 6
#guard faller { byttetEndrerIkke := false } fun R => !avv R (aldriSvart ++ [bh 6 85 none none (steinForSent (.sum 0) (.alltid (.sum 6)))]) 5
#guard faller { byttetEndrerIkke := false } fun R => avv R (byttetKort ++ [bh 7 85 none none (some [.hvis (.forSent .p33_6_1) (.sum 2) (.alltid (.sum 6))])]) 6
-- tilbud_gir_ikke_sammenfall
#guard faller { tilbudGirIkkeSammenfall := false } fun R =>
  (ut R (medRegning ++ [bh 2 3 godkj (tilbud (.sum 0) 300), te 3 4 none godta])).avklart == some [(2, .sum 300)]
-- tilbud_uten_godtakelse
#guard faller { tilbudUtenGodtakelse := false } fun R => avv R (medRegning ++ [bh 2 3 godkj (tilbud (.form .regning) 300)]) 1
#guard faller { tilbudUtenGodtakelse := false } fun R => avv R (justert ++ [bh 2 3 godkj (regningOgTilbud (.alltid (.form .justerteEnhetspriser)))]) 1
-- merknaden_hindrer_ikke
#guard faller { merknadenHindrerIkke := false } fun R => (ut R (regning ++ [bh 3 5 none (medMerknad (.form .regning))])).avklart == some [(1, .form .regning)]
-- H8: 6 dager hvis varselet kom for sent, men 0 hvis bare fremdriften ikke ble hindret
def motsier : Option Svar := some [.hvis (.forSent .p33_4 [⟨.p33_4, .brev 1, 1, 0⟩]) (.sum 6) (.hvis .ikkeHindret (.sum 0) (.alltid (.sum 14)))]
#guard faller { talleneFaller := false } fun R => avv R [te 1 1 paab none (krev [(1, 14)] [⟨.p33_4, .dokument 1, 1, 0⟩, ⟨.p33_4, .brev 1, 1, 0⟩]), bh 2 9 godkj none motsier] 1
-- H8 og H8_sammenfallet: aldri mer enn kravet
#guard faller { ikkeMerEnnKravet := false } fun R => su R (e38 ++ [bh 3 9 none (tall [600]), te 4 10 none godta]) == 0
-- H8: en innsigelse som gir tap, gir 0
def ikkeNull : Option Svar := some [.hvis (.forSent .p34_1_2) (.sum 100) (.alltid (.sum 400))]
#guard faller { tapGirNull := false } fun R => su R (e38 ++ [bh 3 9 none ikkeNull, te 4 10 none godta]) == 0
-- vernet_sperrer og vernet_foelger_dagene
#guard faller { vernetFoelgerDagene := false } fun R => avv R (svarte ++ [bh 4 11 none none (sent .p33_6_1 6 14)]) 3
#guard faller { vernetFoelgerDagene := false } fun R => avv R (svarte ++ [te 4 20 none none (krev4 [(1, 20)] viser3), bh 5 22 none none (sent .p33_6_1 6 20)]) 4
-- R2
#guard faller { formenHarIkkeBeloep := false } fun R => avv R (regning ++ [bh 3 5 none (tall [50])]) 2
-- H10
#guard faller { henvisningenVenter := false } fun R => ut R e9 == ut R e39
-- L5
#guard faller { varseletMaaVelges := false } fun R => avv R (varslet ++ [utenValg]) 2
-- varselet_besvares_med_kravet
#guard faller { varseletBesvaresMedKravet := false } fun R => gyldig R (kj R e47) ⟨4, 21, .bh none ⟨none, none⟩ [(vs2, true)] none, []⟩ == false
-- VS-U86 punkt 12a: varselet er datert dagen etter brevet
#guard faller { ingenDatoErSenere := false } fun R => avv R [te 1 6 (paab 5 .paaleggFraByggherren [v .p32_2 7])] 0
-- H11: brevet TE viser til, finnes ikke
#guard faller { brevetMaaFinnes := false } fun R => avv R [te 1 6 (paab 5 .paaleggFraByggherren [⟨.p32_2, .brev 9, 4, 0⟩])] 0
-- oppgitt_krav_kommer_ikke_tilbake
#guard faller { oppgittKravKommerIkkeTilbake := false } fun R => su R oppgitt == 0
-- fristen_er_dager
#guard faller { fristenHarDager := false } fun R => avv R [te 1 1 paab none (some (.krever [⟨1, .form .regning, [], false, [], []⟩] []))] 0
-- VS-U88 punkt 17
#guard faller { hindringenGjelderHele := false } fun R => avv R [te 1 1 paab none (krev [(1, 12), (2, 7)]),
  bh 2 2 godkj none (some [.hvis .ikkeHindret (.sum 0) (.alltid (.sum 12)), .alltid (.sum 7)])] 1
-- VS-U45
#guard faller { sammeForhold := false } fun R => avv R [te 1 1 paab, te 2 3 paal] 1
-- papirordren_er_ikke_svar
#guard faller { papirordrenErIkkeSvar := false } fun R => su R (avslaattMedTall ++ [eo true [(1, 4)]]) == 0
-- svaret_i_rekkefoelge
#guard faller { iRekkefoelge := false } fun R => avv R (svarte ++ [bh 4 11 none none (some [.hvis (ettFor .p33_6_2) (.sum 0)
  (.hvis (.forSent .p33_4) (.sum 0) (.alltid (.sum 14)))])]) 3
-- uten_vern
#guard faller { vernetKreverForespoerselFoerst := false } fun R => !avv R (krevdFoer ++ [bh 4 7 none none (sent .p33_6_1 6 10)]) 3
-- opplysningen_staar: Kravet 20.3 nevner ikke e-posten
#guard faller { opplysningenStaar := false } fun R => !avv R (tolv ++ [bh 6 22 none none (sent .p33_6_1 4 12)]) 5
-- andre_dager_fjerner_ikke_vernet (60 A): De 5 dagene for vinterarbeid ble krevd 1.3, og de 6 for stein er vernet
#guard faller { bareDeSammeDagene := false } fun R => avv R (seksOgFem ++ [bh 90 90 godkj none (bare 5 11)]) 4
-- svaret_sier_grunnen: TE sier hva dagene krevd 1.3 bygde på
#guard faller { sierHvaDeBygdePaa := false } fun R => avv R (sak60 ++ [krav60 4 15 11 (some 6) []]) 3
-- 60 A: Kravet 20.3 sier ikke igjen hva dagene krevd 1.3 bygde på
#guard faller { grunnenStaar := false } fun R => avv R (tolvDager ++ [bh 90 90 godkj none (bare 5 12)]) 5
-- vernet_registreres_ikke
#guard faller { vernetFoelgerDagene := false } fun R => !(kj R (utenAvgrensning.take 5)).innsagt.contains svaret10
-- godtatt_innsigelse_lukker_ikke
#guard faller { subsidiaerGodkjenningHolderAapen := false } fun R => !avsluttet R (kj R godtattInnsigelse)
-- aldri_et_beloep, innsigelsen_begrenser
#guard faller { formenHarIkkeBeloep := false, begrensningenSies := false } fun R =>
  avv R (justert ++ [bh 2 3 godkj (some [.hvis (.forSent .p34_3_3) (.sum 20) (.alltid (.form .justerteEnhetspriser))])]) 1
-- OV-U115 punkt 23
#guard faller { begrensningenSies := false } fun R => avv R (saerskiltRegning ++ [bh 3 5 none (for3413 (.form .regning) (.form .regning))]) 2
#guard faller { annenFormErEnAnnen := false } fun R => avv R (justert ++ [bh 2 3 godkj (some [.hvis .annenForm (.form .justerteEnhetspriser) (.alltid (.form .justerteEnhetspriser))])]) 1
-- P9 og T6
#guard faller { saerskiltVarselMaaVelges := false } fun R => avv R [te 1 1 paab, raattKrav [⟨.p34_1_2, .brev 1, 1, 0⟩]] 1
-- svar_bare_paa_varselet
#guard faller { svarBarePaaVarselTrengerGrunn := false } fun R => gyldig R (kj R varslet) ⟨3, 5, .bh none ⟨none, none⟩ [(vs2, false)] none, []⟩ == false
-- H11_varselet_foer_kravet
#guard faller { varselFoerKravet := false } fun R => avv R [te 1 1 paab, te 2 5 none (krev [(1, 80)]), bytter 7] 2
-- ordren_avklarer_forholdet
#guard faller { ordrenGodkjennerForholdet := false } fun R => (kj R (beggeKrav ++ [eo false [(1, 14)]])).forhold.avklart R
-- bare_ordren_endrer_fristen
#guard faller { bareOrdrenEndrerFristen := false } fun R => fristen R (kj R (e45 ++ [te 3 12 none none godta])) == []

/-! ## Det saken må huske i tillegg (H2)

I hvert par er alt dette likt: det siste kravet, det siste svaret på det og godtakelsen for begge sporene, den siste påberopelsen,
det siste svaret på den og godtakelsen av det. Likevel gir den samme neste hendelsen ulikt utfall. -/

def synlig (K : Kjerne) : Begge Spor × Option Paaberopelse × Option (Tilfeller Standpunkt) × Bool × Option Ordre :=
  (K.spor, K.forhold.paaberopt, if K.forhold.besvart then K.forhold.svar else none, K.forhold.avslagetGodtatt, K.ordre)

/-- Utfallet for saken er det samme. -/
def likt (K K' : Kjerne) : Bool :=
  decide (synlig K = synlig K') && decide (K.utfall fasit .vederlag = K'.utfall fasit .vederlag) &&
  decide (K.utfall fasit .frist = K'.utfall fasit .frist) && decide (fristen fasit K = fristen fasit K') && avsluttet fasit K == avsluttet fasit K'

def maaHuskes (h h' : List H) (neste : List H) : Bool :=
  decide (synlig (kj fasit h) = synlig (kj fasit h')) && !likt (kj fasit (h ++ neste)) (kj fasit (h' ++ neste))

-- `Forhold.svar`: Et frafall står etter en ny påberopelse, og en godkjenning gjør det ikke. Dette er det eneste som virker rett inn på
-- utfallet. Resten avgjør bare hvilke brev og endringsordrer som er gyldige, og om saken er avsluttet.
#guard maaHuskes (e32 ++ [bh 4 9 frafall, te 5 11 paal]) (e32 ++ [bh 4 9 godkj, te 5 11 paal]) []
-- `Forhold.svar`: avslaget på den forrige påberopelsen, som TE kan godta (KA-U92)
#guard maaHuskes [te 1 1 paab, bh 2 3 avslag, te 3 5 paab] [te 1 1 paab, te 3 5 paab] [te 4 7 (some .godtarAvslaget)]
-- `Kjerne.forespoersler`: BH har spurt om varselet (58)
#guard maaHuskes [te 1 1 paab none none [.p33_4], bh 2 3 none none none [] v334, te 3 5 none none (krev4 [(1, 14)])]
  [te 1 1 paab none none [.p33_4], te 3 5 none none (krev4 [(1, 14)])] [bh 4 7 none none (sent .p33_6_1 6 14)]
-- `Kjerne.sagt`: TE har sagt at dagene ble krevd før BH spurte, og det siste kravet nevner det ikke (S57 A)
#guard maaHuskes (krevdFoer ++ [te 4 20 none none (krev4 [(1, 12)] viser5)]) (krevdFoer.take 2 ++ [te 3 5 none none (krev4 [(1, 10)]),
  te 4 20 none none (krev4 [(1, 12)] viser5)]) [bh 5 22 none none (sent .p33_6_1 4 12)]
-- `Kjerne.bygde`: Det siste kravet sier ikke hva dagene krevd 1.3 bygde på, stein eller vinterarbeid (60 A)
#guard maaHuskes tolvDager (sak60 ++ [krav60 4 15 11 (some 6) [stein], krav60 5 20 12 none []]) [bh 90 90 none none (bare 5 12)]
-- `Kjerne.sendt`: TE kan bare vise til et brev som er sendt. (`Kjerne.varslet` avgjør bare om BH kan svare på varselet alene, og det
-- endrer aldri utfallet.)
#guard maaHuskes varslet [te 1 1 paab] [te 3 9 none (krev [(1, 500)] [vs2])]
-- `Kjerne.kravdato` og `Kjerne.paaberoptDato`: TE kan ikke bytte til et varsel som er sendt etter kravet eller påberopelsen (P17)
#guard maaHuskes [te 1 1 paab, te 2 5 none (some (.krever [⟨1, .sum 80, [⟨.p34_1_2, .dokument 1, 1, 0⟩], false, [], []⟩] []))]
  [te 1 1 paab, te 2 8 none (some (.krever [⟨1, .sum 80, [⟨.p34_1_2, .dokument 1, 1, 0⟩], false, [], []⟩] []))] [te 3 9 none (some (.viserTil [(1, ⟨.p34_1_2, .dokument 1, 1, 0⟩, ⟨.p34_1_2, .dokument 1, 7, 0⟩)]))]
#guard maaHuskes [te 1 5 (paab 1 .paaleggFraByggherren [v .p32_2 2])] [te 1 8 (paab 1 .paaleggFraByggherren [v .p32_2 2])]
  [te 2 9 (some (.viserTil [(v .p32_2 2, ⟨.p32_2, .dokument 1, 7, 0⟩)]))]
-- `Kjerne.innsagt`: Etter at kravet er trukket, kan BH svare bare på varselet når de har hatt en innsigelse mot det (P16). Det endrer
-- aldri utfallet.
#guard gyldig fasit (kj fasit (e47 ++ [bh 4 21 none (forSentEller 400), te 5 22 none (some .trekker)])) ⟨6, 23, .bh none ⟨none, none⟩ [(vs2, false)] none, []⟩ &&
  !gyldig fasit (kj fasit (e47 ++ [bh 4 21 none (tall [400]), te 5 22 none (some .trekker)])) ⟨6, 23, .bh none ⟨none, none⟩ [(vs2, false)] none, []⟩
-- `Forespoersel.byttet`: Etter et kort brev er dagene vernet, også når det siste kravet bygger på det nye varselet (V24)
#guard maaHuskes ni (sak58 ++ [bareStein 5 81, te 6 82, te 7 83 none none (krev [(1, 9)] [ePost334, ⟨.p33_6_1, .brev 5, 81, 0⟩])])
  [bh 8 85 none none (some [.hvis (.forSent .p33_6_1) (.sum 5) (.alltid (.sum 9))])]
-- `Kjerne.begynt`: En trukket sak er avsluttet, og en ny sak er ikke begynt (S44 A)
#guard maaHuskes [te 1 1 paab, te 2 3 (some .trekker)] [] []

/-! ## De uavhengige kontrollene i `Korte.lean` finner feil når en regel er av -/

def finnerFeil (R : Regler) (n : Nat := 3) : Bool := Korte.settene.any fun S => (List.range n).any fun k => (Korte.alle S k R).any fun f => !(Korte.feil f R).isEmpty
-- Starten i hvert sett er gyldig.
#guard Korte.settene.all fun S => (List.range S.start.length).all fun i => decide (kjoer fasit (S.start.take i) S.arv ≠ kjoer fasit (S.start.take (i + 1)) S.arv)
#guard !finnerFeil fasit
#guard finnerFeil { bareBrevVirker := false }
#guard finnerFeil { nyttKravErUbesvart := false }
#guard finnerFeil { nyttSvarMaaGodtas := false } 4
#guard finnerFeil { kraveneFallerBort := false }
#guard finnerFeil { avslutningenStenger := false }
#guard finnerFeil { subsidiaerGodkjenningHolderAapen := false }
#guard finnerFeil { ikkeMerEnnKravet := false }
#guard finnerFeil { fullGodkjenningErSammenfall := false }
#guard finnerFeil { varselFoerKravet := false }
#guard finnerFeil { frafalletStaar := false }
#guard finnerFeil { tilbudGirIkkeSammenfall := false }
#guard finnerFeil { tilbudUtenGodtakelse := false }
#guard finnerFeil { korrigeringenErEgetBrev := false }
#guard finnerFeil { enForHvertVarsel := false }
#guard finnerFeil { spoerFoerKravet := false }
#guard finnerFeil { delerForHvertVarsel := false } 4
#guard finnerFeil { bareDeSammeDagene := false }
#guard finnerFeil { vernetKreverForespoerselFoerst := false }

end HeleBrev.Proever
