<!--
  BH skriver svar på krav om fristforlengelse (G-4 i BF-20, prototypene `fristsvar.html` og
  `fristkrav-te.html#svar`), i samme oppbygning som svaret på vederlaget: skjemaet vurderer,
  panelet viser hovedlinjene slik kjernen forhåndsviser svaret, og brevet viser alt. Ingenting er
  forhåndsvalgt (U-14), unntatt innsigelsen mot varselet som står (VS-U96 punkt 34). Varselet,
  forespørselen, hindringen og spesifiseringen besvares én gang for hele kravet, og dagene for
  hver frist (KA-U74, KA-U80). Kommandoen bygges i `fristsvar.ts`, og
  kjernen regner resultatet og lagene, lager brevet og avviser det den ikke godtar. Et svar lagt
  til (OV-U80, OV-U98) gjelder kravversjonen og påberopelsen på dagen det ble sendt (D-7 i BF-49).
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { UgyldigVurdering } from '#kjerne/regler/feil.ts';
  import { kontrollerSpesifiseringen } from '#kjerne/regler/svarkontroll.ts';
  import { dager, FORHOLDET } from '#kjerne/frosset/tekst.ts';
  import { betegnelsen, hindringenEtter, innholdIFristen } from '#kjerne/spor/frist/format.ts';
  import { svarpunkteneIFristen, svarpunktetIFristen } from '#kjerne/spor/frist/tekst.ts';
  import {
    begrunnelsenKanAvvisesSomSvar,
    foresporselenISvaret,
    fristpunktForSpoersmaal,
    fristspoersmaalForPunkt,
  } from '#lib/kjernesak/fristsvar.ts';
  import type { Forutsetning } from '#kjerne/spor/frist/kommando.ts';
  import type { Standpunkt } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import {
    sakenPaaDagen,
    varseletFoerBrevet,
    type Kjernesakkontekst,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Forholdsgrunn from './Forholdsgrunn.svelte';
  import Gjelderhvis from './Gjelderhvis.svelte';
  import Subsidiaersetning from './Subsidiaersetning.svelte';
  import Knapp from './Knapp.svelte';
  import Knapperad from './Knapperad.svelte';
  import Kortsvar, { IKKE_OMTALT } from './Kortsvar.svelte';
  import TidligereInnsigelse from './TidligereInnsigelse.svelte';
  import {
    gjentarInnsigelsen,
    innsigelseneISkjemaet,
    innsigelseneVed,
    innsigelsenSomGisOpp,
    medInnsigelsen,
    varselspoersmaalet,
  } from './innsigelser';
  import Postliste from './Postliste.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Svarskjema from './Svarskjema.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Valg from './Valg.svelte';
  import Varseldatoer from './Varseldatoer.svelte';
  import {
    fristsvaret,
    godkjenteDager,
    dageneMaatteForstaa,
    heleDager,
    fristvalget,
    iBrevetsRekkefoelge,
    godkjenteDagerIFeltet,
    skrivGodkjenteDager,
    tomFrist,
    tomtFristsvar,
    type Fristsvarvalg,
    velgDagene,
  } from './fristsvar';
  import {
    brevet,
    brevMedElement,
    brevMedUtsagn,
    nyttSvarIUtkastet,
    standpunktene,
  } from './lesing';
  import { foelgVarselspoersmaalet, kravetSvaretGjelder, somNyttSvar } from './kommandoer';
  import { forhaandsvistSvar, type Korrespondansevalg } from './korrespondansen';
  import {
    begrunnelserForTemaene,
    medHenvisningen,
    SVAR_OM_VARSELET,
    temanavn,
    manglene,
    erInnsigelsen,
    rammerSvarUnder,
    stilt,
    ubesvart,
    ugyldig,
    utenforBrevet,
  } from './svarskjema';
  import {
    BREVKONTROLL,
    VIRKNING,
    BREVSTEG,
    FRISTEN,
    FRISTSVAR,
    LEGG_TIL,
    SKJEMA,
    SVARSKJEMA,
    grunntekst,
    innsigelsenOmVarselet,
    oppgivelsestekst,
    standpunkttekst,
  } from './tekster';

  let {
    kjernesak,
    u,
    valg = $bindable(tomtFristsvar()),
    onbrevkontroll,
    onforkast,
    onforholdet,
    lagtTil = null,
    onavbrudd,
    onendre,
    onlagttil,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    /** Valgene står når BH går til brevkontrollen og tilbake. */
    valg?: Fristsvarvalg;
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    /** BH har bekreftet at utkastet skal forkastes. */
    onforkast: () => void;
    /** Åpner siden for forholdet uten å forkaste svarutkastet. */
    onforholdet?: () => void;
    /** Korrespondansen svaret legges til fra (OV-U80, OV-U98), eller `null`. */
    lagtTil?: Korrespondansevalg | null;
    /** U-9 i BF-49: korrespondansen lagt til som dokumentasjon uten skjemaet, og det som hindret. */
    onavbrudd?: () => Promise<string | null>;
    onendre?: () => void;
    onlagttil?: () => void;
  } = $props();
  const uid = $props.id();

  type Fristpost = { id: string; navn: string; dager: number };

  const sendt = $derived(lagtTil?.dato || null);
  const paaDagen = $derived(kravetSvaretGjelder(u, 'frist', sendt));
  const krav = $derived(paaDagen.krav ?? u.spor.frist.gjeldendeKrav!);
  const frister = $derived(
    innholdIFristen(krav).frister.map(
      (f): Fristpost => ({ id: f.id, navn: betegnelsen(f), dager: f.dager })
    )
  );
  const flere = $derived(frister.length > 1);
  // VS-U17, VS-U29: svaret tar stilling til forespørselen når kjernen leser en.
  const foresporselen = $derived(foresporselenISvaret(u) !== null);
  // VS-U95: bare i svaret på det første kravet etter begrunnelsen etter § 33.6.2 annet ledd b.
  const ikkeSvarKanVelges = $derived(begrunnelsenKanAvvisesSomSvar(u, krav));
  const begrunnelsesbrevet = $derived.by(() => {
    const f = foresporselenISvaret(u);
    return ikkeSvarKanVelges && f ? brevMedUtsagn(u, f.gjelder) : null;
  });
  $effect.pre(() => {
    if (!ikkeSvarKanVelges) valg.begrunnelseIkkeSvar = false;
  });
  type Foresporselsvalg = boolean | 'ikke_svar';
  const foresporselsvalget = (): Foresporselsvalg | 'taus' | null =>
    valg.begrunnelseIkkeSvar ? 'ikke_svar' : medTaus(foresporselITide, valg.taus.foresporsel);
  function velgForesporselen(v: Foresporselsvalg | 'taus' | null) {
    valg.begrunnelseIkkeSvar = v === 'ikke_svar';
    [valg.foresporselITide, valg.taus.foresporsel] = utenTaus(v === 'ikke_svar' ? null : v);
  }
  // VS-U119: et svar lagt til kan la være å si noe om varselet, forespørselen og spesifiseringen.
  const tausValget = $derived(lagtTil ? [IKKE_OMTALT] : []);
  const foresporselsvarene = [
    { verdi: true, tekst: FRISTSVAR.foresporselITide },
    { verdi: false, tekst: FRISTSVAR.foresporselForSent },
  ];
  // Vilkåret i spørsmålet og virkningen i nei-svaret (#3018).
  const svarOmHindringen = [
    { verdi: true, tekst: SKJEMA.ja },
    { verdi: false, tekst: SKJEMA.nei },
  ];
  const svarOmSpesifiseringen = [
    { verdi: true, tekst: SKJEMA.ja },
    { verdi: false, tekst: FRISTSVAR.neiDageneBegrenses },
  ];
  const dagvalgene = [
    { verdi: 'alle' as const, tekst: FRISTSVAR.alle },
    { verdi: 'deler' as const, tekst: FRISTSVAR.noen },
    { verdi: 'avslaatt' as const, tekst: FRISTSVAR.ingen },
  ];
  const medTaus = (iTide: boolean | null, taus: boolean): boolean | 'taus' | null =>
    taus ? 'taus' : iTide;
  const utenTaus = (x: boolean | 'taus' | null): [boolean | null, boolean] =>
    x === 'taus' ? [null, true] : [x, false];
  // Kjernen krever ikke standpunktet i et svar lagt til, men skjemaet krever et av de tre valgene.
  const utenValg = (stilles: boolean, iTide: boolean | null, taus: boolean) =>
    !!lagtTil && stilles && iTide === null && !taus;
  const innsigelsene = $derived(innsigelseneISkjemaet(u, 'frist', sendt));
  const motVarselet = $derived(innsigelseneVed(innsigelsene, '33.4'));
  const motForesporselssvaret = $derived(innsigelseneVed(innsigelsene, '33.6.2'));
  const motDagene = $derived(innsigelseneVed(innsigelsene, '33.6.1'));
  $effect.pre(() => {
    foelgVarselspoersmaalet(
      valg,
      varselspoersmaalet(varseletFoerBrevet(sakenPaaDagen(u, sendt), '33.4'), motVarselet),
      { varselITide: null, taus: { ...valg.taus, varsel: false } }
    );
    foelgVarselspoersmaalet(
      valg,
      varselspoersmaalet(foresporselenISvaret(u)?.gjelder ?? undefined, motForesporselssvaret),
      { foresporselITide: null, taus: { ...valg.taus, foresporsel: false } },
      'foresporselspoersmaal'
    );
    foelgVarselspoersmaalet(
      valg,
      varselspoersmaalet(krav.id, motDagene),
      { spesifisertITide: null, taus: { ...valg.taus, spesifisering: false } },
      'spesifiseringsspoersmaal'
    );
  });
  // VS-U96 punkt 34. Utgangspunktet står ikke i `valg`, så det faller bort med innsigelsen.
  const varselITide = $derived(medInnsigelsen(valg.varselITide, motVarselet, !!lagtTil));
  const foresporselITide = $derived(
    valg.begrunnelseIkkeSvar
      ? null
      : medInnsigelsen(valg.foresporselITide, motForesporselssvaret, !!lagtTil)
  );
  const spesifisertITide = $derived(medInnsigelsen(valg.spesifisertITide, motDagene, !!lagtTil));
  /** Teksten når svaret gir opp innsigelsen etter `hjemmel`, ellers `null`. */
  const oppgivelsen = (hjemmel: '33.4' | '33.6.2' | '33.6.1', iTide: boolean | null) => {
    const x = innsigelsenSomGisOpp(iTide, innsigelseneVed(innsigelsene, hjemmel));
    return x && oppgivelsestekst(hjemmel, x.brev, true);
  };
  const hindringPunkt = $derived(hindringenEtter(paaDagen.paaberopelse));

  /** Lenken til spørsmålet, eller til innsigelsen når svaret gjentar den og spørsmålet ikke står. */
  const ankeret = (navn: string, ved: Parameters<typeof gjentarInnsigelsen>[0]) =>
    `#${uid}-${navn}${gjentarInnsigelsen(ved, !!lagtTil) ? '-standpunkt' : ''}`;

  let valgtFrist = $state<string | null>(null);
  let postliste = $state<Postliste<Fristpost> | null>(null);
  const fristerMedFeltfeil = new SvelteSet<string>();
  // Feilen fra «Ferdig» gjelder spesifiseringen byggherren valgte da.
  $effect(() => {
    if (spesifisertITide !== false) untrack(() => fristerMedFeltfeil.clear());
  });
  // Valgene for hver frist i gjeldende krav finnes før skjemaet tegnes, også når kravet er nytt.
  $effect.pre(() => {
    for (const f of frister) valg.frister[f.id] ??= tomFrist();
  });
  function godkjennAlle() {
    for (const f of frister) (valg.frister[f.id] ??= tomFrist()).dager = 'alle';
  }

  // Svaret uten begrunnelsene og forbeholdet, så det ikke regnes på nytt for hvert tegn i et
  // tekstfelt (#1925).
  const brevutkast = $derived(
    fristsvaret(
      {
        varselITide,
        foresporselITide,
        begrunnelseIkkeSvar: valg.begrunnelseIkkeSvar,
        hindret: valg.hindret,
        spesifisertITide,
        taus: valg.taus,
        frister: valg.frister,
        begrunnelser: {},
        forbehold: '',
      },
      u,
      kjernesak.regler,
      [],
      sendt
    )!
  );
  // Revisjonen av det gjeldende svaret når skjemaet er et nytt svar (HF-U29, G-8 i BF-46).
  const utkast = $derived(somNyttSvar(brevutkast, valg.erstatter));
  // Et svar lagt til forhåndsvises med datoen, så kjernen regner det mot saken slik den var da.
  const etter = $derived(forhaandsvistSvar(kjernesak, utkast, lagtTil));
  // OV-U33: lagene står også før spørsmålene er besvart (`lagIFristen`).
  const lagene = $derived(kjernesak.lagForUtkastet(brevutkast.svar[0], 'frist', sendt));
  const foersteSporsmaal = $derived(lagene?.ubesvart[0]?.spoersmaal);
  const foerstePunkt = $derived(
    lagene?.ubesvart[0]?.gjelder ?? fristpunktForSpoersmaal(foersteSporsmaal)
  );
  const temaene = $derived(svarpunkteneIFristen(krav));
  const begrunnelserISkjemaet = $derived(
    begrunnelserForTemaene(
      temaene.filter((tema) => tema.punkt !== FORHOLDET),
      (punkt) => {
        if (!lagene || utenforBrevet(lagene, punkt)) return false;
        const spoersmaal = fristspoersmaalForPunkt(punkt);
        if (spoersmaal)
          return (
            stilt(lagene, spoersmaal) &&
            !ubesvart(lagene, spoersmaal) &&
            !ugyldig(lagene, spoersmaal)
          );
        return (
          stilt(lagene, 'dager', punkt) &&
          !lagene.ubesvart.some((p) => p.gjelder === punkt) &&
          !lagene.ugyldig.some((p) => p.gjelder === punkt)
        );
      }
    )
  );
  type Lagene = NonNullable<typeof lagene>['standpunkter'][number];
  const forutsetninger = (passer: (x: Lagene) => boolean): Forutsetning[] =>
    lagene?.standpunkter.find(passer)?.forutsetninger ?? [];
  const forDagene = (id: string) => forutsetninger((x) => x.art === 'dager' && x.gjelder === id);
  const grunnene = $derived(frister[0] ? forDagene(frister[0].id).filter((f) => 'grunn' in f) : []);
  // Spørsmålet står bare når kjernen stiller det (`stilt`), og et svar som står fra før, sendes
  // ikke (#2158).
  const spesifiseringen = $derived(stilt(lagene, 'spesifisert_krav_ok'));
  $effect.pre(() => {
    if (!spesifiseringen) valg.spesifisertITide = null;
  });
  /** Seksjonene for hele kravet i skjemaets rekkefølge, før brevet gir dem nummer. */
  const skjemaetsRekkefoelge = ['33.4', '33.6.2', 'hindring', 'spesifisering'] as const;
  // Når et valg flytter seksjonen sin, blir fokuset på valget og valget på samme sted på
  // skjermen (WCAG 2.4.3 og 3.2.2, arbeidsvalg 2 i #2507). Valget huskes bare til
  // oppdateringen etter det, så en endring andre steder flytter ikke siden.
  let sistBrukt: { felt: HTMLElement; topp: number } | null = null;
  const huskValget = (e: Event) => {
    if (!(e.target instanceof HTMLElement)) return;
    const valget = { felt: e.target, topp: e.target.getBoundingClientRect().top };
    sistBrukt = valget;
    setTimeout(() => {
      if (sistBrukt === valget) sistBrukt = null;
    });
  };
  // Ikke reaktiv: rekkefølgen leses når brevet endrer seg, og skrives etter oppdateringen.
  const forrige: { rekkefoelge: (typeof skjemaetsRekkefoelge)[number][] } = { rekkefoelge: [] };
  const tilbakeTilValget = (rekkefoelgen: (typeof skjemaetsRekkefoelge)[number][]) => () => {
    if (rekkefoelgen.join() === forrige.rekkefoelge.join()) return;
    forrige.rekkefoelge = rekkefoelgen;
    const s = sistBrukt;
    sistBrukt = null;
    if (!s?.felt.isConnected) return;
    const aktivt = document.activeElement;
    if (aktivt === null || aktivt === document.body) s.felt.focus({ preventScroll: true });
    else if (aktivt !== s.felt) return;
    const flyttet = s.felt.getBoundingClientRect().top - s.topp;
    if (flyttet) window.scrollBy(0, flyttet);
  };
  const hindringslagene = $derived(forutsetninger((x) => x.art === 'hindring'));
  const spesifiseringslagene = $derived(forutsetninger((x) => x.art === 'spesifisering'));
  const foresporselslagene = $derived(
    forutsetninger(
      (x) => x.art === 'ikke_svar' || (x.art === 'rettidighet' && x.hjemmel === '33.6.2')
    )
  );
  // Innsigelsene i fristen gjelder hele kravet (KA-U78), så setningen nevner ingen frist.
  const svareneUnderErSubsidiaere = (
    innsigelse: Exclude<Forutsetning, { grunn: unknown }>['innsigelse']
  ) => rammerSvarUnder(lagene, erInnsigelsen(innsigelse));
  const grunnlagsbrev = $derived.by(() => {
    const g = u.spor.forhold.gjeldendeSvar;
    return g ? brevet(u, g.dokument) : null;
  });
  const nyttSvar = $derived(nyttSvarIUtkastet(u, etter, 'frist'));
  const fristen = (id: string) => frister.find((f) => f.id === id);
  // Standpunktene i svaret slik kjernen forhåndsviser det, med laget brevet gir dem.
  const nyeStandpunkter = $derived(nyttSvar ? standpunktene(nyttSvar, etter!) : []);
  const oppgittI = (s: Standpunkt) =>
    s.art === 'spesifisering'
      ? oppgivelsen('33.6.1', s.iTide)
      : s.art === 'rettidighet' && (s.hjemmel === '33.4' || s.hjemmel === '33.6.2')
        ? oppgivelsen(s.hjemmel, s.iTide)
        : null;
  const linjer = $derived(
    nyeStandpunkter.map((l) => {
      const f =
        'standpunkt' in l && l.standpunkt.art === 'dager'
          ? fristen(l.standpunkt.gjelder)
          : undefined;
      return {
        punkt:
          'grunn' in l
            ? FORHOLDET
            : (svarpunktetIFristen(l.standpunkt) ??
              (l.standpunkt.art === 'rettidighet' ? l.standpunkt.hjemmel : l.standpunkt.art)),
        tekst:
          'grunn' in l
            ? grunntekst(l.grunn, true, l.brev)
            : (oppgittI(l.standpunkt) ??
              standpunkttekst(l.standpunkt, true, f?.dager, f && flere ? f.navn : undefined) +
                (l.standpunkt.art === 'spesifisering' && l.standpunkt.maatteForstaa
                  ? l.standpunkt.maatteForstaa.every((m) => m.dager === undefined)
                    ? FRISTSVAR.maatteForstaaIkkeOppgitt
                    : FRISTSVAR.maatteForstaaPerFrist(
                        l.standpunkt.maatteForstaa.map((m) =>
                          FRISTSVAR.maatteForstaaIFristen(
                            m.dager,
                            fristen(m.frist)?.navn ?? m.frist
                          )
                        )
                      )
                  : '')),
        lag: l.lag,
        vilkaar: l.vilkaar,
        heller: l.heller,
      };
    })
  );
  // Leselinjen for en lukket frist: dagene slik kjernen leser dem, eller valget til svaret er
  // fullstendig.
  const leselinje = (f: Fristpost): string[] => {
    // Det første vilkåret for fristen sier ikke «heller ikke» (#2280).
    let vist = false;
    const medVilkaar = (
      t: string,
      vilkaar: Parameters<typeof FRISTEN.vilkaar>[0] = [],
      heller?: boolean
    ) => {
      if (!vilkaar.length) return [t];
      const linje = FRISTEN.vilkaar(vilkaar, vist && heller);
      vist = true;
      return [linje, t];
    };
    // D-5: dagene byggherren måtte forstå står i laget sitt før dagene byggherren godkjenner.
    const fra = nyeStandpunkter.flatMap((l) => {
      if (!('standpunkt' in l)) return [];
      const s = l.standpunkt;
      if (s.art === 'spesifisering') {
        const m = s.maatteForstaa?.find((x) => x.frist === f.id);
        return m ? medVilkaar(FRISTSVAR.maatteForstaaLinje(m.dager), l.vilkaar, l.heller) : [];
      }
      if (s.art !== 'dager' || s.gjelder !== f.id) return [];
      return medVilkaar(FRISTSVAR.leselinjeDager(s.vurdert, f.dager), l.vilkaar, l.heller);
    });
    if (fra.length) return fra;
    const d = visteDager(f);
    return d === undefined ? [] : [FRISTSVAR.leselinjeDager(d, f.dager)];
  };
  const punktstatus = (punkt: string): string[] => {
    switch (punkt) {
      case '33.4':
        if (oppgivelsen('33.4', varselITide)) return [oppgivelsen('33.4', varselITide)!];
        if (valg.taus.varsel) return [LEGG_TIL.tausOmVarselet];
        return varselITide === null ? [] : [varselITide ? SKJEMA.komITide : SKJEMA.komForSent];
      case '33.6.2':
        if (oppgivelsen('33.6.2', foresporselITide))
          return [oppgivelsen('33.6.2', foresporselITide)!];
        if (valg.taus.foresporsel) return [LEGG_TIL.tausOmForesporselen];
        return valg.begrunnelseIkkeSvar
          ? [FRISTSVAR.begrunnelseIkkeSvar]
          : foresporselITide === null
            ? []
            : [foresporselITide ? FRISTSVAR.foresporselITide : FRISTSVAR.foresporselForSent];
      case 'hindring':
        return valg.hindret === null
          ? []
          : [valg.hindret ? FRISTSVAR.hindret : FRISTSVAR.ikkeHindret];
      case 'spesifisering':
        if (valg.taus.spesifisering) return [LEGG_TIL.tausOmSpesifiseringen];
        if (oppgivelsen('33.6.1', spesifisertITide))
          return [oppgivelsen('33.6.1', spesifisertITide)!];
        return spesifisertITide === null
          ? []
          : [spesifisertITide ? FRISTSVAR.spesifisertITide : FRISTSVAR.spesifisertForSent];
      default: {
        const f = fristen(punkt);
        return f ? leselinje(f) : [];
      }
    }
  };
  const skjemapunkter = $derived([
    ...(grunnlagsbrev && grunnene.length
      ? [
          {
            punkt: FORHOLDET,
            navn: SKJEMA.forholdspunktet,
            linjer: nyttSvar
              ? linjer.filter((l) => l.punkt === FORHOLDET)
              : grunnene.flatMap((f) =>
                  'grunn' in f
                    ? [{ tekst: grunntekst(f.grunn, true, grunnlagsbrev), lag: null }]
                    : []
                ),
          },
        ]
      : []),
    ...begrunnelserISkjemaet
      .filter((p) => {
        const felt = fristspoersmaalForPunkt(p.punkt);
        return !felt || stilt(lagene, felt);
      })
      .map((p) => {
        const fraBrevet = linjer.filter((l) => l.punkt === p.punkt);
        const status = punktstatus(p.punkt);
        return {
          ...p,
          aktiv: foerstePunkt === p.punkt,
          anker: fristspoersmaalForPunkt(p.punkt)
            ? `${uid}-sp-${p.punkt === '33.4' ? 'varsel' : p.punkt === '33.6.2' ? 'foresporsel' : p.punkt}`
            : frister.some((f) => f.id === p.punkt)
              ? flere
                ? `${uid}-post-${p.punkt}`
                : `${uid}-sp-dager`
              : undefined,
          linjer: fraBrevet.length
            ? fraBrevet
            : (status.length ? status : [SKJEMA.ikkeBesvart]).map((tekst) => ({
                tekst,
                lag: null,
              })),
        };
      }),
  ]);
  // Det som mangler, med skjemaets ord: det kjernen sier er påkrevd og ubesvart (#2025), og et
  // tall som er skrevet, men ikke kan godtas.
  const deldagerFeil = (f: Fristpost): string | null => {
    const v = valg.frister[f.id];
    if (v?.dager !== 'deler') return null;
    if (ubesvart(lagene, 'dager', f.id)) return FRISTSVAR.manglerDeldager;
    // «0,0» og «20,0» er tall kjernen godtar, men ikke et helt antall dager under «Delvis».
    if (heleDager(v.deldager) === undefined) return FRISTSVAR.ugyldigeDeldager;
    return ugyldig(lagene, 'dager', f.id) ? FRISTSVAR.deldagerUtenfor(f.dager) : null;
  };
  /** Dagene byggherren godkjenner, når det er et helt antall dager panelet kan vise. */
  const visteDager = (f: Fristpost) => {
    const d = godkjenteDager(fristvalget(valg, f.id), f.dager);
    return d !== undefined && Number.isInteger(d) && d >= 0 ? d : undefined;
  };
  const grenseForMaatteForstaa = (f: Fristpost) => {
    const godkjent = visteDager(f);
    return godkjent !== undefined && godkjent <= f.dager ? godkjent : undefined;
  };

  // Kjernen avgjør om tallet er ubesvart eller ikke kan godtas (`ugyldig` i lagene, #2156). Før
  // byggherren har oppgitt dagene, prøver kjernen ikke tallet, og kravet er grensen.
  const avvistMotKravet = (f: Fristpost) => {
    try {
      kontrollerSpesifiseringen(
        {
          spesifisert_krav_ok: false,
          dager_maatte_forstaa: dageneMaatteForstaa(fristvalget(valg, f.id), !!lagtTil),
          dager: f.dager,
        },
        !!lagtTil
      );
      return false;
    } catch (feil) {
      if (feil instanceof UgyldigVurdering && feil.feil.dager_maatte_forstaa) return true;
      throw feil;
    }
  };
  const maatteForstaaFeil = (f: Fristpost): string | null => {
    if (spesifisertITide !== false) return null;
    if (
      ubesvart(lagene, 'dager_maatte_forstaa', f.id) ||
      Number.isNaN(dageneMaatteForstaa(fristvalget(valg, f.id), !!lagtTil))
    )
      return FRISTSVAR.manglerMaatteForstaa;
    const grense = grenseForMaatteForstaa(f);
    const avvist =
      grense === undefined ? avvistMotKravet(f) : ugyldig(lagene, 'dager_maatte_forstaa', f.id);
    return avvist ? FRISTSVAR.maatteForstaaHoeyst(grense ?? f.dager) : null;
  };
  const maatteForstaaId = (f: Fristpost) => `${uid}-maatte-${f.id}`;
  const deldagerId = (f: Fristpost) => `${uid}-deldager-${f.id}`;
  const fristerMedDeldagerfeil = new SvelteSet<string>();
  // Feilen fra «Ferdig» gjelder «Delvis»; velger byggherren et annet svar, gjelder den ikke lenger.
  $effect(() => {
    for (const id of fristerMedDeldagerfeil)
      if (valg.frister[id]?.dager !== 'deler') untrack(() => fristerMedDeldagerfeil.delete(id));
  });
  function kontrollerVedFerdig(f: Fristpost) {
    if (maatteForstaaFeil(f)) {
      fristerMedFeltfeil.add(f.id);
      return maatteForstaaId(f);
    }
    fristerMedFeltfeil.delete(f.id);
    if (deldagerFeil(f)) {
      fristerMedDeldagerfeil.add(f.id);
      return deldagerId(f);
    }
    fristerMedDeldagerfeil.delete(f.id);
    return null;
  }
  const mangler = $derived(
    manglene(uid, [
      // Spørsmålene som gjelder hele kravet.
      {
        felt: 'varsel',
        post: null,
        tekst:
          ubesvart(lagene, 'frist_varsel_ok') ||
          utenValg(stilt(lagene, 'frist_varsel_ok'), valg.varselITide, valg.taus.varsel)
            ? lagtTil
              ? LEGG_TIL.svaretOmVarseletMangler
              : SKJEMA.manglerUtenOpphold
            : null,
      },
      {
        felt: 'foresporsel',
        post: null,
        tekst:
          ubesvart(lagene, 'foresporsel_svar_ok') ||
          utenValg(
            stilt(lagene, 'foresporsel_svar_ok') && !valg.begrunnelseIkkeSvar,
            valg.foresporselITide,
            valg.taus.foresporsel
          )
            ? FRISTSVAR.manglerForesporsel
            : null,
      },
      {
        felt: 'hindret',
        post: null,
        tekst: ubesvart(lagene, 'vilkar_oppfylt') ? FRISTSVAR.manglerHindring : null,
      },
      {
        felt: 'spesifisert',
        post: null,
        tekst:
          ubesvart(lagene, 'spesifisert_krav_ok') ||
          utenValg(spesifiseringen, valg.spesifisertITide, valg.taus.spesifisering)
            ? FRISTSVAR.manglerSpesifisering
            : null,
      },
      ...frister.flatMap((f) => {
        const i = (tekst: string | null) =>
          tekst ? SKJEMA.iPosten(flere ? f.navn : null, tekst) : null;
        return [
          { felt: `maatte-${f.id}`, post: f.id, tekst: i(maatteForstaaFeil(f)) },
          {
            felt: `dager-${f.id}`,
            post: f.id,
            // Ved «Noen» står mangelen ved feltet for dagene som godkjennes (`deldagerFeil`).
            tekst: i(
              ubesvart(lagene, 'dager', f.id) && valg.frister[f.id]?.dager !== 'deler'
                ? FRISTSVAR.manglerDager
                : null
            ),
          },
          { felt: `deldager-${f.id}`, post: f.id, tekst: i(deldagerFeil(f)) },
        ];
      }),
    ])
  );

  const virkninger = $derived([
    BREVSTEG.enigheten,
    ...(nyttSvar?.beslutningsgrunnlag.sammenfall ? [VIRKNING.sammenfall('fristforlengelse')] : []),
    ...(kjernesak.forbehold ? [VIRKNING.forbehold] : []),
    ...(nyttSvar?.standpunkter.some(
      (s) => s.art === 'rettidighet' && s.hjemmel === '33.4' && !s.iTide
    )
      ? [BREVKONTROLL.akseptOmfatter]
      : []),
  ]);
</script>

{#snippet forutsetning(f: Forutsetning)}
  {#if 'grunn' in f}
    <Forholdsgrunn grunn={f.grunn} brev={grunnlagsbrev!} {onforholdet} />
  {:else if f.innsigelse === '33.4'}
    <a href={ankeret('varsel', motVarselet)}>{innsigelsenOmVarselet('33.4')}</a>
  {:else if f.innsigelse === '33.6.2'}
    <a href={ankeret('foresporsel', motForesporselssvaret)}>{FRISTSVAR.innsigelsenForesporsel}</a>
  {:else if f.innsigelse === 'hindring'}
    <a href={`#${uid}-hindret`}>{FRISTSVAR.standpunktetHindring}</a>
  {:else if spesifiseringen}
    <a href={ankeret('spesifisert', motDagene)}>{FRISTSVAR.innsigelsenSpesifisering}</a>
  {:else}
    {FRISTSVAR.innsigelsenSpesifisering}
  {/if}
{/snippet}

<Svarskjema
  forbeholdFoldet
  {onforholdet}
  lagfeil={lagene === null}
  {kjernesak}
  {u}
  spor="frist"
  {utkast}
  medTekstene={(punktene) =>
    somNyttSvar(
      fristsvaret(
        { ...valg, varselITide, foresporselITide, spesifisertITide },
        u,
        kjernesak.regler,
        punktene,
        sendt
      )!,
      valg.erstatter
    )}
  {lagtTil}
  {onavbrudd}
  svarerPaa={lagtTil ? brevMedElement(u, krav.id) : null}
  {onendre}
  {onlagttil}
  bind:tekster={valg}
  {virkninger}
  {mangler}
  {postliste}
  {begrunnelserISkjemaet}
  {skjemapunkter}
  skjemanavn
  {onbrevkontroll}
  {onforkast}
>
  {#snippet spoersmaal(feil, begrunnelse, overskrift, plassIBrevet)}
    <!-- Dagene byggherren måtte forstå står først i fristen når kravet er spesifisert for sent
         (D-5), så dagene byggherren godkjenner om kravet kom i tide (U-14, D-5, prototypen
         `fristkrav-te.html#svar`). -->
    {#snippet fristvalgene(f: Fristpost)}
      {@const v = valg.frister[f.id]}
      {#if v}
        {#if spesifisertITide === false}
          {@const id = maatteForstaaId(f)}
          {@const mFeil =
            feil(id) ??
            (fristerMedFeltfeil.has(f.id)
              ? (mangler.find((m) => m.felt === id)?.tekst ?? null)
              : null)}
          <div class="betinget">
            <Gjelderhvis
              id={`${id}-forutsetninger`}
              liste={spesifiseringslagene}
              punkt={forutsetning}
            />
            <Linjefelt
              {id}
              etikett={FRISTSVAR.maatteForstaaEtikett}
              hjelp={FRISTSVAR.maatteForstaaHjelp(grenseForMaatteForstaa(f), !!lagtTil)}
              enhet="dager"
              bredde="tall"
              inputmode="numeric"
              paakrevd={!lagtTil}
              valgfri={!!lagtTil}
              bind:verdi={v.maatteForstaa}
              feil={mFeil}
              foran={spesifiseringslagene.length ? [`${id}-forutsetninger`] : []}
            />
          </div>
        {/if}
        {@const dagforutsetninger = forDagene(f.id)}
        <div class="betinget">
          <Gjelderhvis
            id={`${uid}-dager-${f.id}-forutsetninger`}
            liste={dagforutsetninger}
            punkt={forutsetning}
          />
          <Knapperad
            navn={`${uid}-dager-${f.id}`}
            spoersmaal={spesifisertITide === false
              ? FRISTSVAR.dagerSpoersmaalITide
              : FRISTSVAR.dagerSpoersmaal}
            beskrevetAv={dagforutsetninger.length
              ? `${uid}-dager-${f.id}-forutsetninger`
              : undefined}
            valg={dagvalgene}
            bind:verdi={() => v.dager, (d) => velgDagene(v, d, f.dager)}
            feil={feil(`${uid}-dager-${f.id}`)}
          />
        </div>
        <!-- U-14: «Godkjente dager» står alltid, tomt til byggherren har valgt, og tallet styrer
             valget. -->
        {@const id = deldagerId(f)}
        {@const dFeil = feil(id) ?? (fristerMedDeldagerfeil.has(f.id) ? deldagerFeil(f) : null)}
        <Linjefelt
          {id}
          etikett={FRISTSVAR.deldagerEtikett}
          enhet="dager"
          bredde="tall"
          inputmode="numeric"
          bind:verdi={
            () => godkjenteDagerIFeltet(v, f.dager),
            (t) => {
              skrivGodkjenteDager(v, t, f.dager);
              if (!deldagerFeil(f)) fristerMedDeldagerfeil.delete(f.id);
            }
          }
          feil={dFeil}
        />
        {@render begrunnelse(f.id)}
      {/if}
    {/snippet}

    {@const tittelFor = (punkt: string) =>
      medHenvisningen(overskrift(punkt) ?? temanavn(temaene, punkt))}
    <!-- Seksjonene for hele kravet står i brevets rekkefølge (LV-U89, arbeidsvalg 2 i #2507). -->
    {#snippet varselseksjonen()}
      {@const h = tittelFor('33.4')}
      <Spoersmaal
        id={`${uid}-sp-varsel`}
        aktiv={foersteSporsmaal === 'frist_varsel_ok'}
        tittel={h.tittel}
        hjemmel={h.hjemmel}
      >
        <Varseldatoer
          {u}
          spor="frist"
          krav={krav.id}
          sendt={FRISTSVAR.kravSendt}
          svaretSendt={sendt}
          rader
        />
        <Gjelderhvis id={`${uid}-varsel-forutsetninger`} liste={grunnene} punkt={forutsetning} />
        <Kortsvar
          navn={`${uid}-varsel`}
          spoersmaal={SKJEMA.varsletUtenOpphold}
          beskrevetAv={grunnene.length ? `${uid}-varsel-forutsetninger` : undefined}
          valg={SVAR_OM_VARSELET}
          bind:verdi={valg.varselITide}
          bind:taus={valg.taus.varsel}
          lagtTil={!!lagtTil}
          innsigelsene={motVarselet}
          overskrift={`${uid}-sp-varsel`}
          feil={feil(`${uid}-varsel`)}
        />
        <Subsidiaersetning
          vis={(varselITide === false || valg.taus.varsel) && svareneUnderErSubsidiaere('33.4')}
        />
        {@render begrunnelse('33.4')}
      </Spoersmaal>
    {/snippet}
    {#snippet foresporselsseksjonen()}
      {#if foresporselen}
        {@const h = tittelFor('33.6.2')}
        <Spoersmaal
          id={`${uid}-sp-foresporsel`}
          aktiv={foersteSporsmaal === 'foresporsel_svar_ok'}
          tittel={h.tittel}
          hjemmel={h.hjemmel}
        >
          <Gjelderhvis
            id={`${uid}-foresporsel-forutsetninger`}
            liste={foresporselslagene}
            punkt={forutsetning}
          />
          {@const foresporselBeskrevetAv = foresporselslagene.length
            ? `${uid}-foresporsel-forutsetninger`
            : undefined}
          <!-- Med «Ikke et svar» er det fire svar, og ett er langt, så de står under hverandre. -->
          {#if ikkeSvarKanVelges}
            <TidligereInnsigelse
              id={`${uid}-foresporsel-standpunkt`}
              innsigelsene={motForesporselssvaret}
              overskrift={`${uid}-sp-foresporsel`}
              iTide={foresporselITide}
              lagtTil={!!lagtTil}
              medLenken={false}
            />
            <Valg
              navn={`${uid}-foresporsel`}
              spoersmaal={FRISTSVAR.begrunnelseSpoersmaal}
              beskrevetAv={[
                motForesporselssvaret.length ? `${uid}-foresporsel-standpunkt` : undefined,
                foresporselBeskrevetAv,
              ]
                .filter(Boolean)
                .join(' ') || undefined}
              valg={[
                ...foresporselsvarene,
                {
                  verdi: 'ikke_svar' as const,
                  tekst: FRISTSVAR.begrunnelseIkkeSvar,
                  forklaring: FRISTSVAR.begrunnelseIkkeSvarForklaring(begrunnelsesbrevet),
                },
                ...tausValget,
              ]}
              bind:verdi={foresporselsvalget, velgForesporselen}
              feil={feil(`${uid}-foresporsel`)}
              stablet
            />
          {:else}
            <Kortsvar
              navn={`${uid}-foresporsel`}
              spoersmaal={FRISTSVAR.foresporselSpoersmaal}
              beskrevetAv={foresporselBeskrevetAv}
              valg={foresporselsvarene}
              bind:verdi={valg.foresporselITide}
              bind:taus={valg.taus.foresporsel}
              lagtTil={!!lagtTil}
              innsigelsene={motForesporselssvaret}
              overskrift={`${uid}-sp-foresporsel`}
              feil={feil(`${uid}-foresporsel`)}
            />
          {/if}
          <Subsidiaersetning
            vis={(foresporselITide === false || valg.taus.foresporsel) &&
              svareneUnderErSubsidiaere('33.6.2')}
          />
          {@render begrunnelse('33.6.2')}
        </Spoersmaal>
      {/if}
    {/snippet}
    {#snippet hindringsseksjonen()}
      <Spoersmaal
        id={`${uid}-sp-hindring`}
        aktiv={foersteSporsmaal === 'vilkar_oppfylt'}
        tittel={overskrift('hindring') ?? FRISTSVAR.hindringTittel}
        hjemmel={[hindringPunkt]}
      >
        <p class="dempet" id={`${uid}-hindret-hjelp`}>{FRISTSVAR.hindringHjelp}</p>
        <Gjelderhvis
          id={`${uid}-hindret-forutsetninger`}
          liste={hindringslagene}
          punkt={forutsetning}
        />
        <Knapperad
          navn={`${uid}-hindret`}
          spoersmaal={FRISTSVAR.hindringSpoersmaal}
          beskrevetAv={hindringslagene.length
            ? `${uid}-hindret-forutsetninger ${uid}-hindret-hjelp`
            : `${uid}-hindret-hjelp`}
          valg={svarOmHindringen}
          bind:verdi={valg.hindret}
          feil={feil(`${uid}-hindret`)}
        />
        <Subsidiaersetning vis={valg.hindret === false && svareneUnderErSubsidiaere('hindring')} />
        {@render begrunnelse('hindring')}
      </Spoersmaal>
    {/snippet}
    {#snippet spesifiseringsseksjonen()}
      {#if spesifiseringen}
        {@const h = tittelFor('spesifisering')}
        <Spoersmaal
          id={`${uid}-sp-spesifisering`}
          aktiv={foersteSporsmaal === 'spesifisert_krav_ok'}
          tittel={h.tittel}
          hjemmel={h.hjemmel}
        >
          <Gjelderhvis
            id={`${uid}-spesifisert-forutsetninger`}
            liste={spesifiseringslagene}
            punkt={forutsetning}
          />
          <Kortsvar
            navn={`${uid}-spesifisert`}
            spoersmaal={FRISTSVAR.spesifiseringSpoersmaal}
            beskrevetAv={spesifiseringslagene.length
              ? `${uid}-spesifisert-forutsetninger`
              : undefined}
            valg={svarOmSpesifiseringen}
            bind:verdi={valg.spesifisertITide}
            bind:taus={valg.taus.spesifisering}
            lagtTil={!!lagtTil}
            innsigelsene={motDagene}
            overskrift={`${uid}-sp-spesifisering`}
            feil={feil(`${uid}-spesifisert`)}
          />
          <Subsidiaersetning
            vis={(spesifisertITide === false || valg.taus.spesifisering) &&
              svareneUnderErSubsidiaere('33.6.1')}
          />
          {@render begrunnelse('spesifisering')}
        </Spoersmaal>
      {/if}
    {/snippet}
    {@const seksjonene = {
      '33.4': varselseksjonen,
      '33.6.2': foresporselsseksjonen,
      hindring: hindringsseksjonen,
      spesifisering: spesifiseringsseksjonen,
    }}
    {@const rekkefoelgen = iBrevetsRekkefoelge(
      skjemaetsRekkefoelge,
      plassIBrevet,
      forrige.rekkefoelge
    )}
    <div
      class="seksjonene"
      onchangecapture={huskValget}
      onclickcapture={huskValget}
      {@attach tilbakeTilValget(rekkefoelgen)}
    >
      {#each rekkefoelgen as punkt (punkt)}
        {@render seksjonene[punkt]()}
      {/each}
    </div>

    {#snippet alleFristene()}
      <Knapp variant="lenke" kompakt dempet onclick={godkjennAlle}>{FRISTSVAR.godkjennAlle}</Knapp>
    {/snippet}
    <Spoersmaal
      id={`${uid}-sp-dager`}
      aktiv={foersteSporsmaal === 'dager' || foersteSporsmaal === 'dager_maatte_forstaa'}
      tittel={FRISTSVAR.dagerTittel}
      hjemmel={['33.5', '33.7']}
      handling={flere ? alleFristene : undefined}
    >
      {#if flere}<p class="dempet">{FRISTSVAR.ettSvarPerFrist}</p>{/if}
      <Postliste
        bind:this={postliste}
        bind:valgt={valgtFrist}
        poster={frister}
        prefiks={uid}
        kolonne={SVARSKJEMA.fristKolonne}
        navn={(f) => f.navn}
        brevoverskrift={(f) => overskrift(f.id) ?? temanavn(temaene, f.id)}
        krever={(f) => FRISTSVAR.teKrever(f.dager)}
        kravet={(f) => dager(f.dager)}
        {leselinje}
        {kontrollerVedFerdig}
        foersteFelt={(f) =>
          spesifisertITide === false ? maatteForstaaId(f) : `${uid}-dager-${f.id}`}
        valgene={fristvalgene}
      />
    </Spoersmaal>
  {/snippet}
</Svarskjema>

<style>
  .seksjonene {
    display: contents;
  }
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
  /* «Gjelder hvis» hører til spørsmålet under seg, ikke til det over (U-8). */
  .betinget {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
    margin-top: var(--spacing-2);
  }
</style>
