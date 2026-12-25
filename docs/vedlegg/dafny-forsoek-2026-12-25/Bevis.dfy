// Bevisene for H1, H3 og H5 i forsøket med Dafny (#3498). Setningene følger Bevis1.lean og Bevis2.lean.

include "Modell.dfy"

module Bevis {
  import opened Modell

  function UtenDokumentene(h: seq<Hendelse>): seq<Hendelse> {
    if h == [] then [] else (if h[0].Dokumentet? then [] else [h[0]]) + UtenDokumentene(h[1..])
  }

  // H1: bare et brev endrer utfallet

  lemma H1_steg(s: Sak, h: Hendelse)
    requires Steg(s, h).spor != s.spor
    ensures h.Brevet? && Avvises(s.erEndring, s.spor, h.brev).Ingen?
  {}

  lemma SammeSteg(s: Sak, t: Sak, h: Hendelse)
    requires s.spor == t.spor && s.erEndring == t.erEndring
    ensures Steg(s, h).spor == Steg(t, h).spor && Steg(s, h).erEndring == Steg(t, h).erEndring
  {}

  lemma {:induction false} H1(s: Sak, t: Sak, h: seq<Hendelse>)
    requires s.spor == t.spor && s.erEndring == t.erEndring
    ensures KjoerFra(s, h).spor == KjoerFra(t, UtenDokumentene(h)).spor
    decreases |h|
  {
    if h != [] {
      if h[0].Dokumentet? {
        H1(Steg(s, h[0]), t, h[1..]);
        assert UtenDokumentene(h) == UtenDokumentene(h[1..]);
      } else {
        SammeSteg(s, t, h[0]);
        H1(Steg(s, h[0]), Steg(t, h[0]), h[1..]);
        assert UtenDokumentene(h) == [h[0]] + UtenDokumentene(h[1..]);
      }
    }
  }

  /** Når og i hvilken rekkefølge dokumentene legges til, betyr ikke noe. */
  lemma H1_rekkefoelgen(s: Sak, h: seq<Hendelse>, g: seq<Hendelse>)
    requires UtenDokumentene(h) == UtenDokumentene(g)
    ensures KjoerFra(s, h).spor == KjoerFra(s, g).spor
  {
    H1(s, s, h);
    H1(s, s, g);
  }

  // H3: et nytt krav er ubesvart, også når det er uendret, og er det til BH svarer på det i et brev

  lemma H3(s: Sak, b: Brev, k: Krav, trekker: seq<Navn>)
    requires b.innhold == TE(Krever(k, trekker)) && Avvises(s.erEndring, s.spor, b).Ingen?
    ensures Steg(s, Brevet(b)).spor == Spor(Noen(k), Ingen, false)
    ensures Enighet(Steg(s, Brevet(b)).spor).Ingen?
  {}

  predicate Svarer(h: Hendelse) { h.Brevet? && h.brev.innhold.BH? }

  lemma H3_til_svar(s: Sak, h: seq<Hendelse>)
    requires s.spor.svar.Ingen? && forall x | x in h :: !Svarer(x)
    ensures KjoerFra(s, h).spor.svar.Ingen? && Enighet(KjoerFra(s, h).spor).Ingen?
    decreases |h|
  {
    if h != [] {
      assert !Svarer(h[0]);
      H3_til_svar(Steg(s, h[0]), h[1..]);
    }
  }

  // H5: ingen kan endre det den andre har sagt

  lemma H5_byggherren(s: Sak, b: Brev)
    requires b.innhold.BH?
    ensures Steg(s, Brevet(b)).spor.krav == s.spor.krav
    ensures Steg(s, Brevet(b)).spor.godtatt ==> s.spor.godtatt
  {}

  lemma H5_totalentreprenoeren(s: Sak, b: Brev)
    requires b.innhold.TE?
    ensures var etter := Steg(s, Brevet(b)).spor.svar;
            etter == s.spor.svar || (etter.Ingen? && !b.innhold.handling.Godtar?)
  {}

  lemma H5_brevene(s: Sak, h: seq<Hendelse>)
    ensures s.brevene <= KjoerFra(s, h).brevene
    ensures s.dokumentene <= KjoerFra(s, h).dokumentene
    decreases |h|
  {
    if h != [] { H5_brevene(Steg(s, h[0]), h[1..]); }
  }

  /** Forutsetningene i H3 kan oppfylles, også når kravet er uendret og godtatt. */
  lemma H3_eksempel()
    ensures var k := [Kravpost("1", Sum(500))];
            var s := Sak(false, Spor(Noen(k), Noen([Alltid(Sum(400))]), true), [], []);
            Avvises(false, s.spor, Brev(4, 9, TE(Krever(k, [])), [])).Ingen? && Enighet(s.spor).Noen?
  {
    var k := [Kravpost("1", Sum(500))];
    assert Navnene(k) == ["1"];
    assert FoersteUtelatte(k, Navnene(k) + []).Ingen? by { assert k[0].navn in Navnene(k) + []; assert k[1..] == []; }
  }
}
