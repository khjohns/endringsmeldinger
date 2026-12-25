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
-- S53 a og HF-U35 punkt 5
#guard faller { kravetErOverNull := false } fun R => avv R [te 1 1 paab (krev [(1, 0)])] 0
#guard faller { kravetErOverNull := false } fun R => avv R [te 1 1 paab none (krev [(1, 6), (2, 0)])] 0
-- Punkt 15: TE kan ikke kreve oppgjørsformen begrenset
#guard faller { begrensningenErBareISvaret := false } fun R => avv R [te 1 1 paab (some (.krever [⟨1, bareForstaatt, [⟨.p34_3_3, .brev 1, 0⟩], false⟩] []))] 0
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
-- innsigelsen_krever_bare_forespoerselen: BH har ikke bedt om dagene for stein (71 B)
#guard faller { forespoerselenMaaVaereSendt := false } fun R => avv R (ikkeSpurtKrav ++ [bh 6 85 godkj none (steinForSent (deler 0 8) (.alltid (deler 2 8)))]) ikkeSpurtKrav.length
-- P8 og V4: BH spør om et varsel ingen har sendt
#guard faller { varseletMaaFinnes := false } fun R => avv R [te 1 1 paab, spoer 2 3 ⟨.p33_4, .brev 77, 0⟩] 1
-- andre_dager_staar: Innsigelsen om stein tar ikke dagene for vinterarbeidet
#guard faller { andreDagerStaar := false } fun R => avv R (krav58 ++ [bh 6 85 godkj none (steinForSent (deler 0 0) (.alltid (deler 6 8)))]) 5
-- hvert_varsel_har_sitt_tall: BH fordeler ikke de 14 dagene (68 A)
#guard faller { hvertVarselHarSittTall := false } fun R =>
  avv R (krav58 ++ [bh 6 85 godkj none (steinForSent (deler 0 8) (.hvis (.forSent .p33_6_1) (deler 6 3) (.alltid (.sum 14))))]) 5
-- tilbud_gir_ikke_sammenfall
#guard faller { tilbudGirIkkeSammenfall := false } fun R =>
  (ut R (medRegning ++ [bh 2 3 godkj (tilbud (.sum 0) 300), te 3 4 none godta])).avklart == some [(2, .sum 300)]
-- tilbud_uten_godtakelse
#guard faller { tilbudUtenGodtakelse := false } fun R => avv R (medRegning ++ [bh 2 3 godkj (tilbud (.form .regning) 300)]) 1
#guard faller { tilbudUtenGodtakelse := false } fun R => avv R (justert ++ [bh 2 3 godkj (regningOgTilbud (.alltid (.form .justerteEnhetspriser)))]) 1
-- merknaden_hindrer_ikke
#guard faller { merknadenHindrerIkke := false } fun R => (ut R (regning ++ [bh 3 5 none (medMerknad (.form .regning))])).avklart == some [(1, .form .regning)]
-- H8: 6 dager hvis varselet kom for sent, men 0 hvis bare fremdriften ikke ble hindret
def motsier : Option Svar := some [.hvis (.forSent .p33_4 [⟨.p33_4, .brev 1, 0⟩]) (.sum 6) (.hvis .ikkeHindret (.sum 0) (.alltid (.sum 14)))]
#guard faller { talleneFaller := false } fun R => avv R [(te 1 1 paab none (krev [(1, 14)] [⟨.p33_4, .dokument 1, 0⟩, ⟨.p33_4, .brev 1, 0⟩])).med [(1, 1)], bh 2 9 godkj none motsier] 1
-- H8 og H8_sammenfallet: aldri mer enn kravet
#guard faller { ikkeMerEnnKravet := false } fun R => su R (e38 ++ [bh 3 9 none (tall [600]), te 4 10 none godta]) == 0
-- H8: en innsigelse som gir tap, gir 0
def ikkeNull : Option Svar := some [.hvis (.forSent .p34_1_2) (.sum 100) (.alltid (.sum 400))]
#guard faller { tapGirNull := false } fun R => su R (e38 ++ [bh 3 9 none ikkeNull, te 4 10 none godta]) == 0
-- R2
#guard faller { formenHarIkkeBeloep := false } fun R => avv R (regning ++ [bh 3 5 none (tall [50])]) 2
-- H10
#guard faller { henvisningenVenter := false } fun R => ut R e9 == ut R e39
-- L5
#guard faller { varseletMaaVelges := false } fun R => avv R (varslet ++ [utenValg]) 2
-- varselet_besvares_med_kravet
#guard faller { varseletBesvaresMedKravet := false } fun R => gyldig R (kj R e47) ⟨4, 21, .bh none ⟨none, none⟩ [(vs2, true)] none, {}⟩ == false
-- VS-U86 punkt 12a: TE ble klar over forholdet dagen etter brevet, og standpunktet er først gitt dagen etter
#guard faller { ingenDatoErSenere := false } fun R => avv R [te 1 6 (paab 7)] 0
#guard faller { ingenDatoErSenere := false } fun R => avv R [.brev ⟨1, 6, .te (paab 5) ⟨none, none⟩ [] [], { foerstGitt := [(.dokument 1, 7)] }⟩] 0
-- P11 og P17: Et nytt krav retter ikke datoen for et dokument
#guard faller { datoenRettesIKortBrev := false } fun R => avv R [(te 1 5 paab none (krev [(1, 6)] [eposten])).med [(1, 2)], (te 2 9 none none (krev [(1, 6)] [eposten])).med [(1, 1)]] 1
-- MM-U63: en retting til den samme datoen og et bytte til det samme varselet
#guard faller { byttetEndrerNoe := false } fun R => avv R [(te 1 5 paab none (krev [(1, 6)] [eposten])).med [(1, 2)], retterDok 2 9 1 2] 1
#guard faller { byttetEndrerNoe := false } fun R => avv R [te 1 5 paab none (krev [(1, 6)]), te 2 9 none none (some (.viserTil [(1, kravetSelv .p33_4 1, kravetSelv .p33_4 1)]))] 1
-- VS-U126 og VS-U127: kravet er selv varselet, og TE varsler for seg om det samme
#guard faller { ikkeEtEgetVarselITillegg := false } fun R => avv R [te 1 1 paab none (krev [(1, 6)]) [.p33_4]] 0
-- varslene_er_foer_kravene: Kravet 9.10 viser ikke til e-posten, men kravet 5.10 gjorde det
#guard faller { varselFoerKravet := false } fun R => avv R [(te 1 5 paab none (krev [(1, 6)] [eposten])).med [(1, 2)], te 2 9 none none (krev [(1, 6)]), retterDok 3 10 1 7] 2
-- H11: brevet TE viser til, finnes ikke, og dokumentet har ikke en dato
#guard faller { brevetMaaFinnes := false } fun R => avv R [te 1 6 (paab 5 .paaleggFraByggherren [v .p32_2])] 0
#guard faller { brevetMaaFinnes := false } fun R => avv R [te 1 6 (paab 5 .paaleggFraByggherren [⟨.p32_2, .brev 9, 0⟩])] 0
-- oppgitt_krav_kommer_ikke_tilbake
#guard faller { oppgittKravKommerIkkeTilbake := false } fun R => su R oppgitt == 0
-- fristen_er_dager
#guard faller { fristenHarDager := false } fun R => avv R [te 1 1 paab none (some (.krever [⟨1, .form .regning, [], false⟩] []))] 0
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
-- godtatt_innsigelse_lukker_ikke
#guard faller { subsidiaerGodkjenningHolderAapen := false } fun R => !avsluttet R (kj R godtattInnsigelse)
-- aldri_et_beloep, innsigelsen_begrenser
#guard faller { formenHarIkkeBeloep := false, begrensningenSies := false } fun R =>
  avv R (justert ++ [bh 2 3 godkj (some [.hvis (.forSent .p34_3_3) (.sum 20) (.alltid (.form .justerteEnhetspriser))])]) 1
-- OV-U115 punkt 23
#guard faller { begrensningenSies := false } fun R => avv R (saerskiltRegning ++ [bh 3 5 none (for3413 (.form .regning) (.form .regning))]) 2
#guard faller { avslagetErEtAvslag := false } fun R => avv R (justert ++ [bh 2 3 godkj (some [.hvis .annenForm (.form .justerteEnhetspriser) (.alltid (.form .justerteEnhetspriser))])]) 1
#guard faller { avslagetErEtAvslag := false } fun R =>
  avv R (justert ++ [bh 2 3 godkj (some [.hvis .ingenJustering (.form .regning) (.hvis (.forSent .p34_3_3) bareForstaatt (.alltid .ikkeSagt))])]) 1
-- 72 B: Er varselet for sent, justeres prisene slik BH måtte forstå. 0 er et avslag, og det står foran
#guard faller { avslagetStaarFoerst := false } fun R => avv R (justert ++ [bh 2 3 godkj (some [.hvis (.forSent .p34_3_3) (.sum 0) (.alltid (.sum 0))])]) 1
-- resten_er_usagt: Svaret sier ikke hva som gjelder når verken avslaget eller innsigelsen fører fram (VS-U158)
#guard faller { restenErUsagt := false } fun R => avv R (justert ++ [bh 2 3 godkj (avslagOg3433 (.form .justerteEnhetspriser))]) 1
#guard faller { restenErUsagt := false } fun R => avv R (justert ++ [bh 2 3 godkj (some [.alltid .ikkeSagt])]) 1
-- P9 og T6
#guard faller { saerskiltVarselMaaVelges := false } fun R => avv R [te 1 1 paab, raattKrav [⟨.p34_1_2, .brev 1, 0⟩]] 1
-- svar_bare_paa_varselet
#guard faller { svarBarePaaVarselTrengerGrunn := false } fun R => gyldig R (kj R varslet) ⟨3, 5, .bh none ⟨none, none⟩ [(vs2, false)] none, {}⟩ == false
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
  [te 1 1 paab none none [.p33_4], te 3 5 none none (krev4 [(1, 14)])] [bh 4 7 none none (sent .p33_6_2 0 14)]
-- `Kjerne.sendt`: TE kan bare vise til et brev som er sendt. (`Kjerne.varslet` avgjør bare om BH kan svare på varselet alene, og det
-- endrer aldri utfallet.)
#guard maaHuskes varslet [te 1 1 paab] [te 3 9 none (krev [(1, 500)] [vs2])]
-- `Kjerne.kravdato` og `Kjerne.paaberoptDato`: TE kan ikke bytte til et varsel som er sendt etter kravet eller påberopelsen (P17)
def dok1Eller2 (q : Punkt) (n : Nat) : Varsel := ⟨q, .dokument n, 0⟩
def krav80 (d : Nat) : List H := [te 1 1 paab, (te 2 d none (some (.krever [⟨1, .sum 80, [dok1Eller2 .p34_1_2 1], false⟩] []))).med [(1, 1)]]
#guard maaHuskes (krav80 5) (krav80 8) [(te 3 9 none (some (.viserTil [(1, dok1Eller2 .p34_1_2 1, dok1Eller2 .p34_1_2 2)]))).med [(2, 7)]]
def paalegg (d : Nat) : List H := [(te 1 d (paab 1 .paaleggFraByggherren [dok1Eller2 .p32_2 1])).med [(1, 2)]]
#guard maaHuskes (paalegg 5) (paalegg 8) [(te 2 9 (some (.viserTil [(dok1Eller2 .p32_2 1, dok1Eller2 .p32_2 2)]))).med [(2, 7)]]
-- `Kjerne.datoer`: TE har oppgitt datoen for et dokument et tidligere krav bygde på, og viser til det på nytt uten datoen
#guard maaHuskes (krav80 5 ++ [te 3 6 none (krev [(1, 80)])]) [te 1 1 paab, te 2 5 none (krev [(1, 80)]), te 3 6 none (krev [(1, 80)])]
  [te 4 7 none (krev [(1, 90)] [dok1Eller2 .p34_1_2 1])]
-- `Kjerne.innsagt`: Etter at kravet er trukket, kan BH svare bare på varselet når de har hatt en innsigelse mot det (P16). Det endrer
-- aldri utfallet.
#guard gyldig fasit (kj fasit (e47 ++ [bh 4 21 none (forSentEller 400), te 5 22 none (some .trekker)])) ⟨6, 23, .bh none ⟨none, none⟩ [(vs2, false)] none, {}⟩ &&
  !gyldig fasit (kj fasit (e47 ++ [bh 4 21 none (tall [400]), te 5 22 none (some .trekker)])) ⟨6, 23, .bh none ⟨none, none⟩ [(vs2, false)] none, {}⟩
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
#guard finnerFeil { andreDagerStaar := false } 4
#guard finnerFeil { hvertVarselHarSittTall := false }
#guard finnerFeil { forespoerselenMaaVaereSendt := false }
#guard finnerFeil { brevetMaaFinnes := false }
#guard finnerFeil { datoenRettesIKortBrev := false }
#guard finnerFeil { byttetEndrerNoe := false }
#guard finnerFeil { restenErUsagt := false }

end HeleBrev.Proever
