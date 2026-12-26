import Korte
import Funnene

/-! # Én regel av om gangen, og det saken må huske

Hver prøve har et forløp der egenskapen holder med alle reglene og faller når én er av. Egenskapen står i kommentaren. -/

namespace HeleBrev.Proever
open Eksempler Funnene

/-- Egenskapen `e` holder med fasiten og faller med reglene `R`. -/
def faller (R : Regler) (e : Regler → Bool) : Bool := e fasit && !e R
def kj (R : Regler) (h : List H) (a : Arv := {}) : Kjerne := (kjoer R h a).kjerne
def ut (R : Regler) (h : List H) (s : Slag := .vederlag) : SporUtfall := (kj R h).utfall R s
def su (R : Regler) (h : List H) : Nat := summen R (kj R h)
/-- Hendelse nummer `i` avvises. -/
def avv (R : Regler) (h : List H) (i : Nat) : Bool := decide (kj R (h.take i) = kj R (h.take (i + 1)))
/-- Den siste hendelsen avvises. -/
def sist (R : Regler) (h : List H) : Bool := avv R h (h.length - 1)

-- H1
#guard faller { bareBrevVirker := false } fun R => ut R (e38 ++ [somDokument (bh 3 12 none (kroner [400]))]) == ut R e38
#guard faller { papirordrenVirker := false } fun R => fristen R (kj R (e38 ++ [eo true [(1, 8)]])) == [(1, 8)]
-- stengt_er_endelig
#guard faller { ordrenStenger := false } fun R => ut R (e38 ++ [eo true [], bh 4 9 none (kroner [400])]) == ut R e38
#guard faller { avslutningenStenger := false } fun R => avsluttet R (kj R (godtattAvslag ++ [te 5 10 paab]))
#guard faller { stengtTarDatoer := false } fun R => !sist R (stengt ++ [retterDok 5 8 13 3])
#guard faller { subsidiaerGodkjenningHolderAapen := false } fun R => !avsluttet R (kj R godtattInnsigelse)
-- H8: BH godkjenner 600 av 500
#guard faller { ugyldigAvvises := false } fun R => su R (e38 ++ [bh 3 9 none (kroner [600]), te 4 10 none godta]) == 0
#guard faller { ikkeMerEnnKravet := false } fun R => su R (e38 ++ [bh 3 9 none (kroner [600]), te 4 10 none godta]) == 0
#guard faller { ikkeMerEnnKravet := false } fun R => avv R (stein ++ [bh 4 28 godkj none (dager [12])]) 3
-- 78 C: Innsigelsen etter 34.1.2 gjelder ikke betongen, og en som ikke gjelder noe, har BH ikke
#guard faller { gjelderIkkeVirker := false } fun R => su R (betong .gjelderIkke) == 40000
#guard faller { innsigelsenGjelderNoe := false } fun R => sist R (e38 ++ [bh 3 9 none (some { forSent := true, poster := [{ kr 400 with forSent := .gjelderIkke }] })])
-- 82 B og 83 A
#guard faller { subsidiaertFrafall := false } fun R => !avv R frafallGodtatt 1
#guard [ikkeSaerskilt, ikkeEndring, varselVedEndring, sviktEllerEndring, justeringIkkeKrevd, fastSumUtenVarsel, merknadPaaFastSum].all fun h => faller { innsigelsenKanAlltidGjoeres := false } fun R => !avv R h 1
-- Den generelle regelen, prøvd uten setningene i bevisene
def kanLeggesTil (h : List H) (R : Regler) : Bool := Korte.innsigelseneKanLeggesTil R ⟨h, kjoer R h, {}⟩
#guard faller { subsidiaertFrafall := false } (kanLeggesTil [te 1 1 paal, bh 2 5 frafall])
#guard [paab 1 .sviktEllerAnnet, paal].all fun o => faller { innsigelsenKanAlltidGjoeres := false } (kanLeggesTil [te 1 1 o (krev [(1, 300)]), bh 2 5 none (kroner [300])])
#guard faller { innsigelsenKanAlltidGjoeres := false } (kanLeggesTil [te 1 1 paab, bh 2 5 godkj])
-- Arbeidsvalg 2: Regningsarbeid som svar på en fast sum
#guard faller { formPaaFastSum := false } fun R => (ut R (fastSum (.medOrd 1))).avklart == some [(1, .staarIgjen 1 (.form .regning))]
-- 76 D punkt 6: Det første tallet er høyere enn det neste
#guard faller { talleneFaller := false } fun R => avv R (toInnsigelser (some 7) 6 11) 3
-- e, 78 C: Skriver BH ikke noe, er det 0
#guard faller { tomtTallErNull := false } fun R => (kj R (noenAvDagene none)).avklart R .frist == navngitt [(1, 0)]
#guard faller { tomtTallErNull := false } fun R => (ut R (funn3 none)).avklart == some [(1, .tapt)]
-- 79 A: Viser kravet ikke til et annet varsel, er det selv varselet
#guard faller { kravetErVarsel := false } fun R => (kj R [te 1 1 paab, te 2 9 none none (krev [(1, 6)])]).kravetsVarsler.frist == [kravetSelv .p33_4 2]
-- 76 D punkt 4 og 5
#guard faller { forespoerselenMaaFinnes := false } fun R => avv R funn12 1
#guard faller { forespoerselenMaaVaereSendt := false } fun R => sist R [te 1 1 paab none none [.p33_4], te 2 15 none none (krev [(1, 6)]), bh 3 28 godkj none (frist none [9] none none 6)]
-- 80 A: Fører innsigelsen etter 32.2 fram, er retten tapt
#guard faller { forSentErAvslag := false } fun R => avv R funn10a 2
#guard faller { tomtBrevAvvises := false } fun R => (kjoer R funn12).brevene.length == 1
-- S44 A
#guard faller { begynnerMedPaaberopelsen := false } fun R => avv R [te 1 1 none none none [.p33_4]] 0
#guard faller { kravKreverForholdet := false } fun R => (ut R (godtattInnsigelse ++ [te 4 8 none (krev [(1, 90)])])).krav == none
-- H3, H9 og S53 a
#guard faller { nyttKravErUbesvart := false } fun R => (ut R (e39 ++ [te 3 14 none (krev [(1, 500)])])).svar == none
#guard faller { alleKravposterMed := false } fun R => ut R (e36 ++ [te 3 7 none (krev [(2, 250)])]) == ut R e36
#guard faller { kravetErOverNull := false } fun R => avv R [te 1 1 paab (krev [(1, 0)])] 0
-- P12: Godtakelsen
#guard faller { nyttSvarMaaGodtas := false } fun R => su R (e38 ++ [bh 3 9 none (kroner [400]), te 4 10 none godta, bh 5 12 none (kroner [300])]) == 0
#guard faller { innsigelsenGodtasMed := false } fun R => su R (e39 ++ [te 3 12 none godta]) == 0
#guard faller { oppgittKravKommerIkkeTilbake := false } fun R => su R oppgitt == 0
#guard faller { fullGodkjenningErSammenfall := false } fun R => su R (e38 ++ [bh 3 9 none (kroner [500])]) == 500
#guard faller { forholdetMaaAvklares := false } fun R => su R avslaatt == 0
-- KA-U92, GR-U41 og KA-U88
#guard faller { kraveneFallerBort := false } fun R => (ut R godtattAvslag).krav == none
#guard faller { sisteAvslagKanGodtas := false } fun R => avsluttet R (kj R godtattAvslag)
#guard faller { frafalletStaar := false } fun R => su R (e32 ++ [bh 4 9 frafall, te 5 11 paal]) == 100
#guard faller { bareAvslagetFraFoer := false } fun R => sist R [te 1 1 paal, bh 2 5 (forSent322 .godkjent), te 3 7 paal, te 4 8 (some .godtarAvslaget)]
#guard faller { sammeForhold := false } fun R => avv R [te 1 1 paab, te 2 3 paal] 1
#guard faller { ordrenGodkjennerForholdet := false } fun R => (kj R (beggeKrav ++ [eo false [(1, 14)]])).forhold.avklart R
#guard faller { papirordrenErIkkeSvar := false } fun R => su R (avslaattMedTall ++ [eo true [(1, 4)]]) == 0
#guard faller { bareOrdrenEndrerFristen := false } fun R => fristen R (kj R (noenAvDagene (some 11))) == []
-- MM-U59 punkt 10
#guard faller { datoenKorrigeresForSeg := false } fun R => avv R (e11.take 1 ++ [te 2 8 (paal 3)]) 1
#guard faller { korrigeringenErEgetBrev := false } fun R => su R (e11 ++ [te 3 8 (some (.korrigererDatoen 3)) (krev [(1, 350)])]) == 300
-- OV-U115 punkt 5a og T8
#guard faller { tilbudGirIkkeSammenfall := false } fun R => (ut R (justert true ++ [bh 2 3 godkj (formsvar (some .regning) none [] [] false none true), te 3 5 none godta])).avklart == some []
#guard faller { tilbudUtenGodtakelse := false } fun R => avv R (justert ++ [bh 2 3 godkj (formsvar (some .justerteEnhetspriser) none [] [] false none true)]) 1
#guard faller { justeringenBesvares := false } fun R => sist R (rs31 none)
#guard faller { merknadenHindrerIkke := false } fun R => (ut R (regning ++ [bh 3 5 none (formsvar (some .regning) none [] [] false none false [kravetSelv .p34_4 1])])).avklart == some [(1, .form .regning)]
-- H10 og P9: varslene
def e9 : List H := e39 ++ [te 3 12 none (some (.viserTil [] [kravetSelv .p34_1_2 1])), kortBrev34]
where kortBrev34 : H := (te 4 12 none (some (.viserTil [] [dok .p34_1_2 5]))).med [(5, 1)]
#guard faller { henvisningenVenter := false } fun R => ut R e9 == ut R e39
def utenValg (s : Bool) (o : Oppgjoer) : H := .brev ⟨2, 9, .te none ⟨some (.krever [⟨1, o, [], s⟩] []), none⟩ [] [], []⟩
#guard faller { varseletMaaVelges := false } fun R => avv R [te 1 1 paab, utenValg false (.form .regning)] 1
#guard faller { saerskiltVarselMaaVelges := false } fun R => avv R [te 1 1 paab, utenValg true (.sum 80)] 1
#guard faller { byttetEndrerNoe := false } fun R => avv R e9 2
#guard faller { ikkeEtEgetVarselITillegg := false } fun R => sist R (varslet ++ [te 3 9 none none (some (.krever [⟨1, .sum 6, [], false⟩] [] { selv := true })) [.p33_4]])
-- P16
#guard faller { varseletBesvaresMedKravet := false } fun R => sist R (varslet ++ [te 3 20 none (krev [(1, 500)]), bh 4 21 none none none [(vs2, true)]])
#guard faller { svarBarePaaVarselTrengerGrunn := false } fun R => (kjoer R (varslet ++ [bh 3 5 none none none [(vs2, false)]])).brevene.length == 2
-- P10, P11 og P17: datoene
#guard faller { ingenDatoErSenere := false } fun R => avv R [te 1 6 (paab 7)] 0
#guard faller { brevetMaaFinnes := false } fun R => avv R [te 1 6 (paab 5 .paaleggFraByggherren [⟨.p32_2, .brev 9, 0⟩])] 0
#guard faller { varselFoerKravet := false } fun R => avv R funn4 2
#guard faller { datoenRettesIKortBrev := false } fun R => sist R (vederlaget13 ++ [(te 3 9 none (krev [(1, 500)] [] [] [dok13])).med [(13, 1)]])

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
-- `Kjerne.forespoersler`: BH har bedt om dagene i et brev (71 B)
#guard maaHuskes [te 1 1 paab, spoer 2 3, te 3 5 none none (krev [(1, 14)])] [te 1 1 paab, te 3 5 none none (krev [(1, 14)])] [bh 4 7 none none (frist none [2] none none 14)]
-- `Kjerne.sendt`: TE kan bare vise til et brev som er sendt
#guard maaHuskes varslet [te 1 1 paab] [te 3 9 none (krev [(1, 500)] [] [] [vs2])]
-- `Kjerne.kravdato`: TE kan ikke vise til et varsel som er sendt etter kravet (P17). Et varsel i saken er med uansett.
#guard maaHuskes [te 1 1 paab, te 2 5 none (krevForm .regning false [dok .p34_4 1]) |>.med [(1, 1)]] [te 1 1 paab, te 2 8 none (krevForm .regning false [dok .p34_4 1]) |>.med [(1, 1)]]
  [(te 3 9 none (some (.viserTil [(1, dok .p34_4 1, dok .p34_4 2)]))).med [(2, 7)]]
-- `Kjerne.datoer`: TE har oppgitt datoen for et dokument, og viser til det på nytt uten datoen
#guard maaHuskes (vederlaget13 ++ [te 3 6 none (krev [(1, 80)] [] [])]) [te 1 1 paab, te 2 5 none (krev [(1, 500)]), te 3 6 none (krev [(1, 80)])] [te 4 7 none (krev [(1, 90)] [] [] [dok13])]
-- `Kjerne.begynt`: En trukket sak er avsluttet, og en ny sak er ikke begynt (S44 A)
#guard maaHuskes [te 1 1 paab, te 2 3 (some .trekker)] [] []

/-! ## De uavhengige kontrollene i `Korte.lean` finner feil når en regel er av

Settet med justerte enhetspriser er for stort til å kjøres her for hver regel. -/

def smaa : List Korte.Sett := Korte.settene.filter (·.navn ≠ "justerte")
def finnerFeil (R : Regler) (n : Nat := 3) : Bool := (List.range n).any fun k => smaa.any fun S => (Korte.alle S k R).any fun f => !(Korte.feil f R).isEmpty
-- Starten i hvert sett er gyldig.
#guard Korte.settene.all fun S => (List.range S.start.length).all fun i => decide (kjoer fasit (S.start.take i) S.arv ≠ kjoer fasit (S.start.take (i + 1)) S.arv)
#guard !finnerFeil fasit
#guard finnerFeil { nyttKravErUbesvart := false }
#guard finnerFeil { nyttSvarMaaGodtas := false } 4
#guard finnerFeil { kraveneFallerBort := false }
#guard finnerFeil { avslutningenStenger := false }
#guard finnerFeil { subsidiaerGodkjenningHolderAapen := false }
#guard finnerFeil { ikkeMerEnnKravet := false }
#guard finnerFeil { talleneFaller := false }
#guard finnerFeil { gjelderIkkeVirker := false }
#guard finnerFeil { tomtTallErNull := false }
#guard finnerFeil { fullGodkjenningErSammenfall := false }
#guard finnerFeil { varselFoerKravet := false }
#guard finnerFeil { frafalletStaar := false }
#guard finnerFeil { tilbudGirIkkeSammenfall := false }
#guard finnerFeil { tilbudUtenGodtakelse := false }
#guard finnerFeil { henvisningenVenter := false }
#guard finnerFeil { korrigeringenErEgetBrev := false }
#guard finnerFeil { forespoerselenMaaVaereSendt := false } 1 == false
#guard finnerFeil { brevetMaaFinnes := false }
#guard finnerFeil { datoenRettesIKortBrev := false }

end HeleBrev.Proever
