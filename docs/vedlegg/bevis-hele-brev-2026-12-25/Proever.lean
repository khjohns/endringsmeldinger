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
#guard faller { papirordrenVirker := false } fun R => fristen R (kj R (e38 ++ [.ordre ⟨true, [(1, 8)]⟩])) == [(1, 8)]
-- ordren_stenger
#guard faller { ordrenStenger := false } fun R => ut R (e38 ++ [.ordre ⟨false, []⟩, bh 4 9 none (tall [400])]) == ut R e38
-- H8_enigheten: BH godkjenner 600 av 500
#guard faller { ugyldigAvvises := false } fun R => su R (e38 ++ [bh 3 9 none (tall [600]), te 4 10 none godta]) == 0
-- S44 A: saken begynner med påberopelsen
#guard faller { begynnerMedPaaberopelsen := false } fun R => avv R [te 1 1 none none none [.p33_4]] 0
-- krav_forutsetter_forholdet
#guard faller { kravKreverForholdet := false } fun R => (ut R (trukket ++ [te 4 8 none (krev [(1, 90)] [vs2])])).krav == none
-- H3
#guard faller { nyttKravErUbesvart := false } fun R => (ut R (e39 ++ [te 3 14 none (krev [(1, 500)])])).svar == none
-- kravposten_forsvinner_ikke
#guard faller { alleKravposterMed := false } fun R => ut R (e36 ++ [te 3 7 none (krev [(2, 250)])]) == ut R e36
-- nytt_svar_maa_godtas
#guard faller { nyttSvarMaaGodtas := false } fun R => su R (e38 ++ [bh 3 9 none (tall [400]), te 4 10 none godta, bh 5 12 none (tall [300])]) == 0
-- H6: summen bruker tallene som gjelder når innsigelsene fører fram
#guard faller { innsigelsenGodtasMed := false } fun R => su R (e39 ++ [te 3 12 none godta]) == 0
-- H7_byggherren: BH kan alene gjøre partene enige
#guard faller { fullGodkjenningErEnighet := false } fun R => su R (e38 ++ [bh 3 9 none (tall [500])]) == 500
-- H6: forholdet er avklart
#guard faller { forholdetMaaAvklares := false } fun R => su R avslaatt == 0
-- kravene_faller_bort
#guard faller { kraveneFallerBort := false } fun R => (ut R godtattAvslag).krav == none
-- KA-U92
#guard faller { sisteAvslagKanGodtas := false } fun R => avsluttet (kj R godtattAvslag)
-- frafallet_staar
#guard faller { frafalletStaar := false } fun R => su R (e32 ++ [bh 4 9 frafall, te 5 11 paal]) == 100
-- KA-U93, også etter et nytt svar
def godkjentPaalegg : List H := [te 1 1 paal, bh 2 3 godkj, bh 3 5 avslag, te 4 7 (some .trekker)]
#guard faller { ordrenSperrerTrekket := false } fun R => avv R godkjentPaalegg 3
-- H8: 0 hvis bare det ene varselet kom for sent, men 30 hvis begge gjorde det
def motsier : Option Svar := some [.hvis (.forSent .p34_1_3) (.hvis (.forSent .p34_3_3) (.alltid (.sum 30)) (.alltid (.sum 20))) (.alltid (.sum 50))]
#guard faller { talleneFaller := false } fun R => avv R (e38 ++ [bh 3 9 none motsier]) 2
-- H8 og H8_enigheten: aldri mer enn kravet
#guard faller { ikkeMerEnnKravet := false } fun R => su R (e38 ++ [bh 3 9 none (tall [600]), te 4 10 none godta]) == 0
-- H8: en innsigelse som gir tap, gir 0
def ikkeNull : Option Svar := some [.hvis (.forSent .p34_1_2) (.alltid (.sum 100)) (.alltid (.sum 400))]
#guard faller { tapGirNull := false } fun R => su R (e38 ++ [bh 3 9 none ikkeNull, te 4 10 none godta]) == 0
-- VS-U88 punkt 6
#guard faller { sperrenEtterForespoersel := false } fun R => avv R (spurt ++ [te 3 9 none none (krev [(1, 14)]), bh 4 11 none none (sent .p33_6_1 6 14)]) 3
-- H10
#guard faller { henvisningenVenter := false } fun R => ut R e9 == ut R e39
-- L5
#guard faller { varseletMaaVelges := false } fun R => avv R (varslet ++ [te 3 20 none (krev [(1, 500)])]) 2
-- varselet_besvares_med_kravet
#guard faller { varseletBesvaresMedKravet := false } fun R => gyldig R (kj R e47) ⟨4, 21, .bh none ⟨none, none⟩ [vs2] false, []⟩ == false
-- VS-U86 punkt 12a: varselet er datert dagen etter brevet
#guard faller { ingenDatoErSenere := false } fun R => avv R [te 1 6 (paab 5 .paaleggFraByggherren [v .p32_2 7])] 0
-- VS-U58
#guard faller { varseletEtterKunnskapen := false } fun R => avv R [te 1 22 (paab 20) none (krev [(1, 20)] [⟨.p33_4, .annenSak 7, 3⟩])] 0
-- H11 og S46 A
#guard faller { varselFoerPaalegget := false } fun R => !avv R [te 1 6 (paab 5 .paaleggFraByggherren [v .p32_2 2])] 0
-- bare_ordren_endrer_fristen
#guard faller { bareOrdrenEndrerFristen := false } fun R => fristen R (kj R (e45 ++ [te 3 12 none none godta])) == []

/-! ## Det saken må huske i tillegg (H2)

I hvert par er alt dette likt: det siste kravet, det siste svaret på det og godtakelsen for begge sporene, den siste påberopelsen,
det siste svaret på den og godtakelsen av det. Likevel gir den samme neste hendelsen ulikt utfall. -/

def synlig (K : Kjerne) : Begge Spor × Option Paaberopelse × Option (Tilfeller Standpunkt) × Bool × Option Ordre :=
  (K.spor, K.forhold.paaberopt, if K.forhold.besvart then K.forhold.svar else none, K.forhold.enigeOmAvslaget, K.ordre)

/-- Utfallet for saken er det samme. -/
def likt (K K' : Kjerne) : Bool :=
  decide (synlig K = synlig K') && decide (K.utfall fasit .vederlag = K'.utfall fasit .vederlag) &&
  decide (K.utfall fasit .frist = K'.utfall fasit .frist) && decide (fristen fasit K = fristen fasit K') && avsluttet K == avsluttet K'

def maaHuskes (h h' : List H) (neste : List H) : Bool :=
  decide (synlig (kj fasit h) = synlig (kj fasit h')) && !likt (kj fasit (h ++ neste)) (kj fasit (h' ++ neste))

-- `Forhold.frafalt`: Pålegget er frafalt før det nye svaret og den nye påberopelsen. Dette er det eneste som virker rett inn på
-- utfallet. De andre avgjør bare hvilke brev og endringsordrer som er gyldige, og om saken er avsluttet.
#guard maaHuskes (e32 ++ [bh 4 9 frafall, bh 5 10 godkj, te 6 11 paal]) (e32 ++ [bh 4 10 godkj, te 6 11 paal]) []
-- `Forhold.svar`: avslaget på den forrige påberopelsen, som TE kan godta (KA-U92)
#guard maaHuskes [te 1 1 paab, bh 2 3 avslag, te 3 5 paab] [te 1 1 paab, te 3 5 paab] [te 4 7 (some .godtarAvslaget)]
-- `Forhold.godkjentEndring`: Pålegget er godkjent før det ble avslått (KA-U93)
#guard maaHuskes [te 1 1 paal, bh 2 3 godkj, bh 3 5 avslag] [te 1 1 paal, bh 3 5 avslag] [te 4 7 (some .trekker)]
-- `Kjerne.forespoersel`: BH har spurt (VS-U88)
#guard maaHuskes [te 1 1 paab, bh 2 3 none none none [] true, te 3 5 none none (krev [(1, 14)])]
  [te 1 1 paab, te 3 5 none none (krev [(1, 14)])] [bh 4 7 none none (sent .p33_6_1 6 14)]
-- `Kjerne.varslet`: Saken har et varsel, og TE må velge (L5)
#guard maaHuskes varslet [te 1 1 paab] [te 3 9 none (krev [(1, 500)])]
-- `Kjerne.varsletSiden`: Et varsel holder saken åpen (OV-U147)
#guard maaHuskes (trukket ++ [te 4 8 none none none [.p33_4]]) trukket []
-- `Kjerne.begynt`: En trukket sak er avsluttet, og en ny sak er ikke begynt (S44 A)
#guard maaHuskes [te 1 1 paab, te 2 3 (some .trekker)] [] []

/-! ## De uavhengige kontrollene i `Korte.lean` finner feil når en regel er av -/

def finnerFeil (R : Regler) (n : Nat := 3) : Bool := Korte.settene.any fun S => (List.range n).any fun k => (Korte.alle S k R).any fun f => !(Korte.feil f R).isEmpty
#guard !finnerFeil fasit
#guard finnerFeil { bareBrevVirker := false }
#guard finnerFeil { nyttKravErUbesvart := false }
#guard finnerFeil { nyttSvarMaaGodtas := false } 4
#guard finnerFeil { kraveneFallerBort := false }
#guard finnerFeil { ikkeMerEnnKravet := false }
#guard finnerFeil { fullGodkjenningErEnighet := false }

end HeleBrev.Proever
