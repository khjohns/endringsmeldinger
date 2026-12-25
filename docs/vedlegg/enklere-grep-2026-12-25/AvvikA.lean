import Modell
open Standpunkt
/-! Forløp for «Ordene» og punkt 1–14, og (a)–(e). Dagen er datoen i oktober. Beløpene er i tusen kroner.
Et brev og et dokument har nummeret som første argument. -/
abbrev R := fasit
abbrev U := Utsagn Nat
def P1 : Post := ⟨.vederlag, 1⟩
def P2 : Post := ⟨.vederlag, 2⟩
def F1 : Post := ⟨.frist, 1⟩
def v : Varsel := ⟨50, .p34_1_2, true⟩
def w : Varsel := ⟨51, .p34_1_2, true⟩
def te (n t : Nat) (u : List U) : Hendelse Nat := .brev ⟨n, .te, t, u⟩
def bh (n t : Nat) (u : List U) : Hendelse Nat := .brev ⟨n, .bh, t, u⟩
def teD (n t : Nat) (u : List U) : Hendelse Nat := .dokument ⟨n, .te, t, u⟩
def bhD (n t : Nat) (u : List U) : Hendelse Nat := .dokument ⟨n, .bh, t, u⟩
def kr (n : Nat) (vs : List Varsel := [v]) : Krav Nat := ⟨.sum n, vs⟩
def sv (n : Nat) : Svar Nat := ⟨[([], .sum n)]⟩
def ok : U := .svarerForholdet none .godkjent

/-- Det visningen ville sagt, brevene som ble godtatt, og merkene (dokumentet og emnet). -/
def vis (navn : String) (h : List (Hendelse Nat)) (ps : List Post := [P1]) (eo : Bool := false) : IO Unit := do
  let s := kjoer R h eo
  IO.println s!"## {navn}: gyldige brev {s.brevene.map (·.nr)}, sum {summen R s.kjerne ps}, avsluttet {avsluttet s}, forhold {repr s.kjerne.forhold.stilling}"
  for p in ps do
    let u := utfall R s.kjerne p
    IO.println s!"  post {p.nr}: {repr u.stilling}, versjon {u.krav.map (·.1)}, sammenfall {repr u.sammenfall}, enighet {repr u.enighet}, forutsetninger {repr u.forutsetninger}"
    let em : List Emne := [.forholdet, .post p, .varsel v p]
    IO.println s!"  merker {repr (s.dokumentene.flatMap fun d => (em.filter (harMerket R s d)).map (d.brev.nr, ·))}"

/-! ### (a)–(e) -/
def start (k : Nat := 500) := te 1 1 [.paaberoper [], .krever P1 (kr k)]
def aFelles := [start, bh 2 2 [ok], teD 3 5 [.trekkerPaaberopelsen]]
#eval vis "a brev 7.10" (aFelles ++ [te 4 7 [.krever P1 (kr 600)], bh 5 9 [.godtarTrekket 3 none]])
#eval vis "a brev 7.10, paaberopt igjen 10.10, svar paa kravet 7.10" (aFelles ++ [te 4 7 [.krever P1 (kr 600)], bh 5 9 [.godtarTrekket 3 none], te 6 10 [.paaberoper []], bh 7 11 [ok, .svarer P1 4 (sv 600)]])
#eval vis "a e-post 7.10, paaberopt igjen 10.10, svar paa kravet 7.10" (aFelles ++ [teD 4 7 [.krever P1 (kr 600)], bh 5 9 [.godtarTrekket 3 none], te 6 10 [.paaberoper []], bh 7 11 [ok, .svarer P1 4 (sv 600)]])
#eval vis "a variant: bare kravposten trukket paa e-post, brev 7.10" [start, bh 2 2 [ok], teD 3 5 [.trekker P1], te 4 7 [.krever P1 (kr 600)], bh 5 9 [.godtarTrekket 3 (some P1)]]

def toBeloep : Svar Nat := ⟨[([.forSent v], .sum 200), ([], .sum 400)]⟩
def b1 := [start, bh 2 3 [ok, .forSent v .alle, .svarer P1 1 toBeloep], bhD 3 6 [.iTide v .alle, .svarer P1 1 (sv 400)]]
#eval vis "b bare beloepet" (b1 ++ [te 4 8 [.godtar P1 3 [[]] false]])
#eval vis "b begge" (b1 ++ [te 4 8 [.godtar P1 3 [[]] false, .godtarOmVarselet v .alle (some 3)]])
def c1 := [start, bh 2 3 [ok, .forSent v .alle, .svarer P1 1 toBeloep], te 3 5 [.godtar P1 2 [[]] false]]
#eval vis "c foer" c1
#eval vis "c" (c1 ++ [bh 4 7 [.iTide v .alle, .svarer P1 1 (sv 350)]])
#eval vis "c omvendt" (c1 ++ [bh 4 7 [.svarer P1 1 (sv 350), .iTide v .alle]])
def d1 := [te 1 1 [.paaberoper [], .krever P1 (kr 300), .krever P2 (kr 200)], bh 2 3 [ok, .svarer P1 1 (sv 300)]]
#eval vis "d" (d1 ++ [te 3 5 [.krever P2 (kr 250)]]) [P1, P2]
#eval vis "d gjentar P1 uendret" (d1 ++ [te 3 5 [.krever P1 (kr 300), .krever P2 (kr 250)]]) [P1, P2]
def e1 := [start, bh 2 2 [ok], te 3 5 [.krever P1 (kr 600)]]
#eval vis "e helt godkjent eldre versjon" (e1 ++ [bh 4 7 [.svarer P1 1 (sv 500)]])
#eval vis "e saa godtatt" (e1 ++ [bh 4 7 [.svarer P1 1 (sv 500)], te 5 8 [.godtar P1 4 [[]] false]])
#eval vis "e siste versjon godkjent 6.10, svar paa den eldre 7.10" (e1 ++ [bh 4 6 [.svarer P1 3 (sv 600)], bh 5 7 [.svarer P1 1 (sv 300)]])
#eval vis "e som over, og 300 godtatt" (e1 ++ [bh 4 6 [.svarer P1 3 (sv 600)], bh 5 7 [.svarer P1 1 (sv 300)], te 6 8 [.godtar P1 5 [[]] false]])
#eval vis "e siste versjon godtatt med 400, svar paa den eldre" (e1 ++ [bh 4 6 [.svarer P1 3 (sv 400)], te 5 7 [.godtar P1 4 [[]] false], bh 6 8 [.svarer P1 1 (sv 300)]])
#eval vis "e svar paa begge versjonene i ett brev" (e1 ++ [bh 4 7 [.svarer P1 1 (sv 500), .svarer P1 3 (sv 500)]])
def e2 := [start, bh 2 2 [ok], te 3 5 [.krever P1 (kr 600 [w])]]
#eval vis "e innsigelse bare for P1 mot varselet i den eldre versjonen" (e2 ++ [bh 4 7 [.forSent v (.bare [P1]), .svarer P1 1 toBeloep]])
#eval vis "e innsigelse for alle mot varselet i den eldre versjonen" (e2 ++ [bh 4 7 [.forSent v .alle, .svarer P1 1 toBeloep]])

/-! ### Ordene: «fremdriften ble hindret» -/
def f1 := [te 1 1 [.paaberoper [], .krever F1 ⟨.sum 20, []⟩], bh 2 3 [ok, .svarer F1 1 ⟨[([.ikkeHindret], .sum 0), ([], .sum 14)]⟩], te 3 5 [.godtar F1 2 [[]] false]]
#eval vis "ordene foer" f1 [F1]
#eval vis "ordene hindret, eneste maate" (f1 ++ [bh 4 7 [.svarer F1 1 (sv 14)]]) [F1]

/-! ### Punkt 4, 5 -/
#eval vis "4 e-post 4.10 godkjenner foer paaberopelsen 8.10" [bhD 1 4 [ok], te 2 8 [.paaberoper [], .krever P1 (kr 500)], bh 3 9 [.svarer P1 2 (sv 500)], te 4 10 [.godtarOmForholdet (some 1)]]
#eval vis "4 e-post 4.10 gjaldt paaberopelsen 1.10, ny 8.10" [te 1 1 [.paaberoper []], bhD 2 4 [ok], te 3 8 [.paaberoper [], .krever P1 (kr 500)], bh 4 9 [.svarer P1 3 (sv 500)], te 5 10 [.godtarOmForholdet (some 2)]]
def fr := [start, bh 2 3 [.svarerForholdet none .paaleggetFrafalt, .svarer P1 1 (sv 500)]]
#eval vis "5 frafalt" fr
#eval vis "5 frafalt, saa avslag" (fr ++ [bh 3 5 [.svarerForholdet none .avslaatt]])
#eval vis "5 frafalt, saa avslag, ny paaberopelse" (fr ++ [bh 3 5 [.svarerForholdet none .avslaatt], te 4 7 [.paaberoper []]])
#eval vis "5 avslag i e-posten beloepet staar i" [start, bh 2 2 [ok], bhD 3 6 [.svarerForholdet none .avslaatt, .svarer P1 1 (sv 400)], te 4 8 [.godtar P1 3 [[]] false]]
#eval vis "10 innsigelse i e-posten beloepet staar i" [start, bh 2 2 [ok], bhD 3 6 [.forSent v .alle, .svarer P1 1 toBeloep], te 4 8 [.godtar P1 3 [[]] false]]

/-! ### Punkt 6 -/
#eval vis "6 oppgjoersform" [te 1 1 [.paaberoper [], .krever P1 ⟨.form 1, [v]⟩], bh 2 2 [ok, .svarer P1 1 ⟨[([], .form 1)]⟩]]
#eval vis "6 ubesvart" [start, bh 2 2 [ok]]

/-! ### Punkt 9, 10 -/
def g1 := [start, bh 2 4 [ok, .svarer P1 1 (sv 400)], bhD 3 6 [.forSent v .alle]]
#eval vis "9 holder fast i et kort brev, besvart" (g1 ++ [bh 4 8 [.forSent v .alle]])
#eval vis "9 frafaller i et kort brev" (g1 ++ [bh 4 8 [.frafaller 3 (.varsel v .alle)]])
#eval vis "10 registrert svar paa et krav som ikke er registrert" [te 1 1 [.paaberoper []], bh 2 2 [ok], bhD 3 6 [.svarer P1 99 (sv 400)], te 4 8 [.godtar P1 3 [[]] false]]
#eval vis "10 to registrerte svar, det eldste godtatt" [start, bh 2 2 [ok], bhD 3 12 [.svarer P1 1 (sv 400)], bhD 4 16 [.svarer P1 1 (sv 350)], te 5 18 [.godtar P1 3 [[]] false]]
#eval vis "10 samme dag" [start, bh 2 2 [ok], teD 3 7 [.krever P1 (kr 600)], te 4 7 [.krever P1 (kr 550)], bh 5 9 [.svarer P1 3 (sv 600)]]

/-! ### Punkt 12 -/
#eval vis "12 godtar 400 etter nytt krav" [start 1200, bh 2 2 [ok, .svarer P1 1 (sv 400)], te 3 5 [.krever P1 (kr 1900)], te 4 7 [.godtar P1 2 [[]] false]]
#eval vis "12 gjentatt svar" [start, bh 2 2 [ok, .svarer P1 1 (sv 400)], te 3 5 [.godtar P1 2 [[]] false], bh 4 7 [.svarer P1 1 (sv 400)]]
#eval vis "12 godtar svaret og krever nytt i ett brev" [start, bh 2 2 [ok, .svarer P1 1 (sv 400)], te 3 5 [.godtar P1 2 [[]] false, .krever P1 (kr 600)]]

/-! ### Punkt 13 -/
def tr := [start, bh 2 2 [ok], teD 3 3 [.krever P1 (kr 550)], teD 4 5 [.trekker P1]]
#eval vis "13 registrert krav 3.10, registrert trekk 5.10 godtatt 9.10" (tr ++ [bh 5 9 [.godtarTrekket 4 (some P1)]])
#eval vis "13 og svar paa kravet 3.10" (tr ++ [bh 5 9 [.godtarTrekket 4 (some P1)], bh 6 10 [.svarer P1 3 (sv 550)]])
#eval vis "13 det samme, trekket i brev" [start, bh 2 2 [ok], teD 3 3 [.krever P1 (kr 550)], te 4 5 [.trekker P1]]
#eval vis "13 bare registrert krav og trekk, BH godtar trekket" [te 1 1 [.paaberoper []], teD 2 3 [.krever P1 (kr 500)], teD 3 5 [.trekker P1], bh 4 9 [.godtarTrekket 3 (some P1)]]
#eval vis "13 bare registrert krav, TE trekker i brev" [te 1 1 [.paaberoper []], teD 2 3 [.krever P1 (kr 500)], te 3 5 [.trekker P1]]
#eval vis "13 svar paa trukket krav" [start, bh 2 2 [ok], te 3 5 [.trekker P1], bh 4 7 [.svarer P1 1 (sv 500)]]
#eval vis "13 svar paa trukket krav, godtatt" [start, bh 2 2 [ok], te 3 5 [.trekker P1], bh 4 7 [.svarer P1 1 (sv 500)], te 5 9 [.godtar P1 4 [[]] false]]

/-! ### Punkt 14 -/
def av := [start, bh 2 3 [.svarerForholdet none .avslaatt], te 3 5 [.godtarOmForholdet none, .trekker P1]]
#eval vis "14 avsluttet" av
#eval vis "14 ny paaberopelse" (av ++ [te 4 7 [.paaberoper []]])
#eval vis "14 gjentatt avslag" (av ++ [bh 4 7 [.svarerForholdet none .avslaatt]])
#eval vis "14 frafaller paalegget" (av ++ [bh 4 7 [.svarerForholdet none .paaleggetFrafalt]])
#eval vis "14 trukket, godtar gammelt svar" [start, bh 2 3 [ok, .svarer P1 1 (sv 400)], te 3 5 [.trekkerPaaberopelsen], te 4 7 [.godtar P1 2 [[]] false]]
#eval vis "14 endringsordre, kravposten trukket" [te 1 1 [.krever P1 (kr 500)], te 2 5 [.trekker P1]] [P1] true
#eval vis "14 endringsordre, paaberopelsen trukket" [te 1 1 [.krever P1 (kr 500)], te 2 5 [.trekkerPaaberopelsen]] [P1] true
