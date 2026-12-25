// Forsøket med Dafny (#3498). En liten del av modellen med hele brev: kravet, svaret med innsigelser og godtakelsen
// for vederlaget. Navnene er de samme som i Modell.lean. TE er totalentreprenøren, BH er byggherren.

module Modell {
  datatype Valg<+T> = Ingen | Noen(verdi: T)

  /** Antall dager etter 1.1.1970. */
  type Dato = int
  type Navn = string
  type Oere = nat

  datatype Punkt = P34_1_2 | P34_1_3 | P34_3_3 | P34_4
  datatype Innsigelse = ForSent(punkt: Punkt)

  datatype Tilfeller<+T> = Alltid(verdi: T) | Hvis(innsigelse: Innsigelse, ja: Tilfeller<T>, nei: Tilfeller<T>) {
    /** Svaret når innsigelsene i `foererFram` fører fram, og de andre ikke. */
    function Naar(foererFram: set<Innsigelse>): T {
      match this
      case Alltid(v) => v
      case Hvis(i, j, n) => if i in foererFram then j.Naar(foererFram) else n.Naar(foererFram)
    }
    /** Svaret når alle innsigelsene fører fram. */
    function Foerst(): T {
      match this
      case Alltid(v) => v
      case Hvis(_, j, _) => j.Foerst()
    }
    function Innsigelser(): set<Innsigelse> {
      match this
      case Alltid(_) => {}
      case Hvis(i, j, n) => {i} + j.Innsigelser() + n.Innsigelser()
    }
  }

  datatype Form = Enhetspriser | Regning
  datatype Oppgjoer = Sum(oere: Oere) | BareForm(form: Form)
  datatype Kravpost = Kravpost(navn: Navn, oppgjoer: Oppgjoer)
  type Krav = seq<Kravpost>
  type Svar = seq<Tilfeller<Oppgjoer>>

  datatype Handling = Krever(krav: Krav, trekkerKravposter: seq<Navn>) | Trekker | Godtar
  /** Typen avgjør hva hver part kan si: bare TE krever og godtar, og bare BH svarer. */
  datatype Innhold = TE(handling: Handling) | BH(svar: Svar)
  datatype Brev = Brev(nr: nat, dato: Dato, innhold: Innhold, foerstGitt: seq<Dato>)
  datatype Hendelse = Brevet(brev: Brev) | Dokumentet(brev: Brev)

  datatype Spor = Spor(krav: Valg<Krav>, svar: Valg<Svar>, godtatt: bool) {
    /** Svaret har ett ledd for hver kravpost i kravet det gjelder. */
    ghost predicate HengerSammen() {
      svar.Noen? ==> krav.Noen? && |svar.verdi| == |krav.verdi|
    }
  }
  const tomt := Spor(Ingen, Ingen, false)

  datatype Sak = Sak(erEndring: bool, spor: Spor, brevene: seq<Brev>, dokumentene: seq<Brev>)

  // Når et brev er gyldig

  datatype Avvisning =
    | DATOEN_ER_SENERE_ENN_BREVET
    | KRAVET_ER_TOMT
    | TO_KRAVPOSTER_HAR_SAMME_NAVN
    | KRAVPOSTEN_ER_UTELATT(navn: Navn)
    | KRAVPOSTEN_KREVES_OG_TREKKES(navn: Navn)
    | INTET_KRAV_STAAR
    | INTET_AA_GODTA
    | SVARET_GJELDER_IKKE_KRAVET
    | LEDDET_KAN_IKKE_SENDES(navn: Navn)

  function Navnene(k: Krav): seq<Navn> { seq(|k|, i requires 0 <= i < |k| => k[i].navn) }

  predicate UlikeNavn(k: Krav) {
    forall i, j | 0 <= i < j < |k| :: k[i].navn != k[j].navn
  }

  function FoersteUtelatte(forrige: Krav, navn: seq<Navn>): Valg<Navn> {
    if forrige == [] then Ingen
    else if forrige[0].navn in navn then FoersteUtelatte(forrige[1..], navn)
    else Noen(forrige[0].navn)
  }

  function FoersteFelles(a: seq<Navn>, b: seq<Navn>): Valg<Navn> {
    if a == [] then Ingen else if a[0] in b then Noen(a[0]) else FoersteFelles(a[1..], b)
  }

  predicate KanGjoeres(erEndring: bool, i: Innsigelse) { i.punkt.P34_1_2? ==> !erEndring }
  predicate Tap(i: Innsigelse) { i.punkt.P34_1_2? }

  /** `a` er ikke bedre for TE enn `b`. En oppgjørsform uten beløp kan ikke sammenlignes. */
  predicate IkkeMer(a: Oppgjoer, b: Oppgjoer) { a.Sum? && b.Sum? ==> a.oere <= b.oere }

  predicate LeddetKanSendes(erEndring: bool, p: Kravpost, t: Tilfeller<Oppgjoer>) {
    var alle := t.Innsigelser();
    && (forall i | i in alle :: KanGjoeres(erEndring, i))
    && (forall T | T <= alle ::
          && IkkeMer(t.Naar(T), p.oppgjoer)
          && ((exists i | i in T :: Tap(i)) ==> t.Naar(T) == Sum(0))
          && (forall S | S <= T :: IkkeMer(t.Naar(T), t.Naar(S))))
  }

  function FoersteUgyldigeLedd(erEndring: bool, k: Krav, s: Svar): Valg<Navn>
    requires |k| == |s|
  {
    if k == [] then Ingen
    else if LeddetKanSendes(erEndring, k[0], s[0]) then FoersteUgyldigeLedd(erEndring, k[1..], s[1..])
    else Noen(k[0].navn)
  }

  function KravetAvvises(x: Spor, k: Krav, trekker: seq<Navn>): Valg<Avvisning> {
    if k == [] then Noen(KRAVET_ER_TOMT)
    else if !UlikeNavn(k) then Noen(TO_KRAVPOSTER_HAR_SAMME_NAVN)
    else
      var utelatt := if x.krav.Noen? then FoersteUtelatte(x.krav.verdi, Navnene(k) + trekker) else Ingen;
      var begge := FoersteFelles(trekker, Navnene(k));
      if utelatt.Noen? then Noen(KRAVPOSTEN_ER_UTELATT(utelatt.verdi))
      else if begge.Noen? then Noen(KRAVPOSTEN_KREVES_OG_TREKKES(begge.verdi))
      else Ingen
  }

  function InnholdetAvvises(erEndring: bool, x: Spor, i: Innhold): Valg<Avvisning> {
    match i
    case TE(Krever(k, trekker)) => KravetAvvises(x, k, trekker)
    case TE(Trekker) => if x.krav.Noen? then Ingen else Noen(INTET_KRAV_STAAR)
    case TE(Godtar) =>
      if x.krav.Noen? && x.svar.Noen? && !x.godtatt && !Stemmer(x.krav.verdi, x.svar.verdi) then Ingen
      else Noen(INTET_AA_GODTA)
    case BH(s) =>
      if x.krav.Ingen? then Noen(INTET_KRAV_STAAR)
      else if |x.krav.verdi| != |s| then Noen(SVARET_GJELDER_IKKE_KRAVET)
      else match FoersteUgyldigeLedd(erEndring, x.krav.verdi, s)
        case Ingen => Ingen
        case Noen(n) => Noen(LEDDET_KAN_IKKE_SENDES(n))
  }

  function Avvises(erEndring: bool, x: Spor, b: Brev): Valg<Avvisning> {
    if exists d | d in b.foerstGitt :: d > b.dato then Noen(DATOEN_ER_SENERE_ENN_BREVET)
    else InnholdetAvvises(erEndring, x, b.innhold)
  }

  // Virkningen

  function Virkning(x: Spor, i: Innhold): Spor {
    match i
    case TE(Krever(k, _)) => Spor(Noen(k), Ingen, false)
    case TE(Trekker) => tomt
    case TE(Godtar) => x.(godtatt := true)
    case BH(s) => x.(svar := Noen(s), godtatt := false)
  }

  function StegBrev(s: Sak, b: Brev): Sak {
    if Avvises(s.erEndring, s.spor, b).Ingen?
    then s.(spor := Virkning(s.spor, b.innhold), brevene := s.brevene + [b])
    else s
  }

  function Steg(s: Sak, h: Hendelse): Sak {
    match h
    case Brevet(b) => StegBrev(s, b)
    case Dokumentet(d) => s.(dokumentene := s.dokumentene + [d])
  }

  function KjoerFra(s: Sak, h: seq<Hendelse>): Sak
    decreases |h|
  {
    if h == [] then s else KjoerFra(Steg(s, h[0]), h[1..])
  }

  function Start(erEndring: bool): Sak { Sak(erEndring, tomt, [], []) }

  // Utfallet

  /** BH godkjenner hver kravpost som krevd og uten innsigelse. */
  predicate Stemmer(k: Krav, s: Svar) {
    |k| == |s| && forall i | 0 <= i < |k| :: s[i] == Alltid(k[i].oppgjoer)
  }

  /** Det partene er enige om, for hver kravpost. */
  function Enighet(x: Spor): Valg<seq<(Navn, Oppgjoer)>>
    requires x.HengerSammen()
  {
    if x.svar.Noen? && (x.godtatt || Stemmer(x.krav.verdi, x.svar.verdi)) then
      var k, s := x.krav.verdi, x.svar.verdi;
      Noen(seq(|k|, i requires 0 <= i < |k| => (k[i].navn, s[i].Foerst())))
    else Ingen
  }

  datatype Utfall = Utfall(spor: Spor, enighet: Valg<seq<(Navn, Oppgjoer)>>, avvist: Valg<Avvisning>)

  /** Utfallet etter hendelsene, og hvorfor den siste eventuelt ble avvist. Dette er det eneste TypeScript kaller. */
  function Utfallet(erEndring: bool, h: seq<Hendelse>): Utfall {
    if h == [] then Utfall(tomt, Ingen, Ingen)
    else
      var foer := KjoerFra(Start(erEndring), h[..|h| - 1]);
      var siste := h[|h| - 1];
      var etter := Steg(foer, siste);
      SporetHengerSammen(Start(erEndring), h[..|h| - 1]);
      Utfall(etter.spor, Enighet(etter.spor), if siste.Brevet? then Avvises(erEndring, foer.spor, siste.brev) else Ingen)
  }

  /** Svaret passer alltid til kravet, så `Enighet` leser aldri utenfor kravet. */
  lemma SporetHengerSammen(s: Sak, h: seq<Hendelse>)
    requires s.spor.HengerSammen()
    ensures KjoerFra(s, h).spor.HengerSammen()
    decreases |h|
  {
    if h != [] { SporetHengerSammen(Steg(s, h[0]), h[1..]); }
  }
}
