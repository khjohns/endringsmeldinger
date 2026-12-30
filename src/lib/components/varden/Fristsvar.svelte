<!--
  BH skriver svar på krav om fristforlengelse (G-4 i BF-20, prototypene `fristsvar.html` og
  `fristkrav-te.html#svar`), i samme oppbygning som svaret på vederlaget: skjemaet vurderer,
  panelet viser hovedlinjene slik kjernen forhåndsviser svaret, og brevet viser alt. Ingenting er
  forhåndsvalgt (U-14), unntatt innsigelsen mot varselet som står (VS-U96 punkt 34). Varselet,
  forespørselen, hindringen og spesifiseringen besvares én gang for hele kravet, og dagene for
  hver frist (KA-U74, KA-U80). Kommandoen bygges i `fristsvar.ts`, og
  kjernen regner resultatet og vilkårene, lager brevet og avviser det den ikke godtar. Et svar lagt
  til (OV-U80, OV-U98) gjelder kravversjonen og påberopelsen på dagen det ble sendt (D-7 i BF-49).
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { UgyldigVurdering } from '#kjerne/regler/feil.ts';
  import { kontrollerSpesifiseringen } from '#kjerne/regler/svarkontroll.ts';
  import { dager, FORHOLDET } from '#kjerne/frosset/tekst.ts';
  import {
    betegnelsen,
    hindringenEtter,
    innholdIFristen,
    utregningIFristen,
  } from '#kjerne/spor/frist/format.ts';
  import { svarpunkteneIFristen, svarpunktetIFristen } from '#kjerne/spor/frist/tekst.ts';
  import {
    svareneTil,
    foresporselenISvaret,
    foresporselsvalg,
    fristpunktForSpoersmaal,
    fristspoersmaalForPunkt,
  } from '#lib/kjernesak/fristsvar.ts';
  import type { Forutsetning } from '#kjerne/spor/frist/kommando.ts';
  import { MENER_OM_VARSELET, type Standpunkt } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import {
    sisteDatoopplysning,
    svaretPaaForholdet,
    varsleneForFristkravet,
    type Kjernesakkontekst,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Forholdsgrunn from './Forholdsgrunn.svelte';
  import Gjelderhvis from './Gjelderhvis.svelte';
  import Subsidiaersetning from './Subsidiaersetning.svelte';
  import Knapp from './Knapp.svelte';
  import Endretkrav from './Endretkrav.svelte';
  import { endretSidenSvaret } from './oppdatertsvar';
  import Knapperad from './Knapperad.svelte';
  import Kortsvar from './Kortsvar.svelte';
  import TidligereInnsigelse from './TidligereInnsigelse.svelte';
  import {
    gjentarInnsigelsen,
    innsigelseneISkjemaet,
    innsigelseneVed,
    innsigelsespoersmaalet,
    varselsvalget,
  } from './innsigelser';
  import { innsigelsenSomHindrer } from '#lib/kjernesak/innsigelser.ts';
  import { fokuser } from './mangler';
  import Postliste from './Postliste.svelte';
  import Spoersmaal from './Spoersmaal.svelte';
  import Svarskjema from './Svarskjema.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import { endreValg, ugyldigValg, valgliste, veiledning } from './foresporsler';
  import { FORESPORSELEN } from './tekster';
  import Avkrysninger from './Avkrysninger.svelte';
  import Valg from './Valg.svelte';
  import Varseldatoer from './Varseldatoer.svelte';
  import {
    fristsvaret,
    valgteInnsigelser,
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
  import { brevet, brevMedUtsagn, nyttSvarIUtkastet, standpunktene } from './lesing';
  import { foelgVarselspoersmaalet, somNyttSvar } from './kommandoer';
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
    valgfri,
  } from './svarskjema';
  import {
    BREVKONTROLL,
    VIRKNING,
    BREVSTEG,
    FRISTSVAR,
    SKJEMA,
    SVARSKJEMA,
    grunntekst,
    innsigelsenOmVarselet,
    standpunkttekst,
    type Leselinje,
  } from './tekster';

  let {
    kjernesak,
    u,
    valg = $bindable(tomtFristsvar()),
    onbrevkontroll,
    onforkast,
    onforholdet,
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
  } = $props();
  const uid = $props.id();

  type Fristpost = { id: string; navn: string; dager: number };

  const krav = $derived(u.spor.frist.gjeldendeKrav!);
  const endret = $derived(endretSidenSvaret(u, 'frist', valg, krav));
  const frister = $derived(
    innholdIFristen(krav).frister.map(
      (f): Fristpost => ({ id: f.id, navn: betegnelsen(f), dager: f.dager })
    )
  );
  const flere = $derived(frister.length > 1);
  const kilder = $derived(foresporselsvalg(u, 'BH', valg.foresporsler));
  const endretValg = $derived(ugyldigValg(u, kilder, valg.foresporsler, true));
  const valgte = $derived(endretValg ? [] : (valg.foresporsler ?? []));
  const relasjon = $derived(foresporselenISvaret(u, valgte.length ? valgte : undefined));
  const ikkeSvarKanVelges = $derived(relasjon?.art === 'begrunnelse');
  const begrunnelsesbrevene = $derived(
    relasjon?.art === 'begrunnelse'
      ? [...svareneTil(u.spor.frist.foresporsler, relasjon.foresporsler)].flatMap((id) => {
          const b = id && brevMedUtsagn(u, id);
          return b ? [b] : [];
        })
      : []
  );
  $effect.pre(() => {
    if (!ikkeSvarKanVelges) valg.begrunnelseIkkeSvar = false;
  });
  type Foresporselsvalg = boolean | 'ikke_svar' | 'mangler' | 'for_sent_og_mangler';
  const foresporselsvalget = (): Foresporselsvalg | null =>
    valg.begrunnelseIkkeSvar
      ? 'ikke_svar'
      : foresporselITide === false && menerOmSvaret && menerOmSvaret !== 'for_sent'
        ? menerOmSvaret
        : foresporselITide;
  function velgForesporselen(v: Foresporselsvalg | null) {
    valg.begrunnelseIkkeSvar = v === 'ikke_svar';
    valg.menerOmSvaret =
      v === 'mangler' || v === 'for_sent_og_mangler' ? v : v === false ? 'for_sent' : undefined;
    valg.foresporselITide = v === 'ikke_svar' ? null : typeof v === 'string' ? false : v;
  }
  let endreInnsigelsen = $state(false);
  const foresporselsvarene = [
    { verdi: true, tekst: FRISTSVAR.foresporselITide },
    { verdi: false, tekst: FRISTSVAR.foresporselForSent },
    { verdi: 'mangler' as const, tekst: FRISTSVAR.svarMangler },
    { verdi: 'for_sent_og_mangler' as const, tekst: FRISTSVAR.svarBegge },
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
  // En innsigelse mot én forespørsel skal ikke fylle ut svaret på en annen.
  const tidligere = $derived(innsigelseneISkjemaet(u, 'frist'));
  const innsigelsene = $derived(
    tidligere.filter(
      (i) => i.hjemmel !== '33.6.2' || !valgte.length || valgte.some((h) => h.element === i.gjelder)
    )
  );
  $effect.pre(() => {
    // VS-U163 punkt 2 og 3. Ett svar gjelder alle varslene kravet viser til, uansett rekkefølge.
    // GFK-U51. De vurderes mot kunnskapsdatoen. Grunnen kan være endret i et eget svar.
    const motVarselet = innsigelseneVed(innsigelsene, '33.4');
    const grunnlaget = JSON.stringify([
      varsleneForFristkravet(u, krav)
        .map((v) => v.id + ' ' + v.henvisning.dato)
        .sort(),
      sisteDatoopplysning(u, 'klar_over_forholdet')?.dato,
      innsigelsenSomHindrer(motVarselet)?.omtale?.mener,
    ]);
    foelgVarselspoersmaalet(valg, innsigelsespoersmaalet(grunnlaget, motVarselet), {
      varselITide: null,
      menerOmVarselet: undefined,
    });
    foelgVarselspoersmaalet(
      valg,
      innsigelsespoersmaalet(
        JSON.stringify([krav.id, relasjon?.gjelder, valgte]),
        innsigelseneVed(innsigelsene, '33.6.2')
      ),
      { foresporselITide: null, begrunnelseIkkeSvar: false, menerOmSvaret: undefined },
      'foresporselspoersmaal'
    );
    foelgVarselspoersmaalet(
      valg,
      innsigelsespoersmaalet(krav.id, innsigelseneVed(innsigelsene, '33.6.1')),
      { spesifisertITide: null },
      'spesifiseringsspoersmaal'
    );
  });
  // VS-U96 punkt 34. Utgangspunktet står ikke i `valg`, så det faller bort med innsigelsen.
  const varslene = $derived({
    '33.4': varselsvalget(innsigelsene, '33.4', valg.varselITide),
    '33.6.2': varselsvalget(innsigelsene, '33.6.2', valg.foresporselITide),
    '33.6.1': varselsvalget(innsigelsene, '33.6.1', valg.spesifisertITide),
  });
  const varselITide = $derived(varslene['33.4'].iTide);
  const menerOmVarselet = $derived(
    valg.menerOmVarselet ??
      varslene['33.4'].innsigelsene.find((i) => i.utfall === 'staar')?.omtale?.mener
  );
  const foresporselITide = $derived(valg.begrunnelseIkkeSvar ? null : varslene['33.6.2'].iTide);
  const tidligereMening = $derived(
    varslene['33.6.2'].innsigelsene.find((i) => i.utfall === 'staar')?.omtale?.mener
  );
  const menerOmSvaret = $derived(
    valg.menerOmSvaret ?? (valg.foresporselITide === null ? tidligereMening : undefined)
  );
  const spesifisertITide = $derived(varslene['33.6.1'].iTide);
  const svarvalg = $derived({
    varselITide,
    menerOmVarselet: varselITide === false ? (menerOmVarselet ?? 'for_sent') : undefined,
    foresporselITide,
    menerOmSvaret,
    spesifisertITide,
    foresporsler: valgte,
    begrunnelseIkkeSvar: valg.begrunnelseIkkeSvar,
    hindret: valg.hindret,
    frister: valg.frister,
  });
  const unntaksvalg = $derived(
    valgteInnsigelser({
      ...svarvalg,
      foresporselITide: relasjon ? foresporselITide : null,
    }).map((verdi) => ({ verdi, tekst: FRISTSVAR.gjelderIkke(verdi) }))
  );
  /** Det svaret gjør med innsigelsen etter § 33.6.2 der spørsmålet også har svaret «Ikke et svar». */
  const svaretPaaInnsigelsen = $derived.by(() => {
    if (!gjentarInnsigelsen(varslene['33.6.2'].innsigelsene)) return undefined;
    if (foresporselITide === null) return '';
    if (!foresporselITide && (menerOmSvaret ?? 'for_sent') !== (tidligereMening ?? 'for_sent'))
      return '';
    return foresporselITide ? SKJEMA.girOppInnsigelsen : SKJEMA.gjentarInnsigelsen;
  });
  const hindringPunkt = $derived(hindringenEtter(u.spor.forhold.gjeldendeKrav));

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
        ...svarvalg,
        begrunnelser: {},
        forbehold: '',
      },
      u,
      kjernesak.regler,
      []
    )!
  );
  // Revisjonen av det gjeldende svaret når skjemaet er et nytt svar (HF-U29, G-8 i BF-46).
  const utkast = $derived(somNyttSvar(brevutkast, valg.erstatter));
  const etter = $derived(kjernesak.forhaandsvist(utkast));
  // OV-U33: vilkårene står også før spørsmålene er besvart (`fristskjema`).
  const skjemaet = $derived(kjernesak.skjemaForUtkastet(brevutkast.svar[0], 'frist'));
  const foersteSporsmaal = $derived(skjemaet?.ubesvart[0]?.spoersmaal);
  const foerstePunkt = $derived(
    skjemaet?.ubesvart[0]?.gjelder ?? fristpunktForSpoersmaal(foersteSporsmaal)
  );
  const temaene = $derived(svarpunkteneIFristen(krav));
  const begrunnelserISkjemaet = $derived(
    begrunnelserForTemaene(
      temaene.filter((tema) => tema.punkt !== FORHOLDET),
      (punkt) => {
        if (!skjemaet || utenforBrevet(skjemaet, punkt)) return false;
        const spoersmaal = fristspoersmaalForPunkt(punkt);
        if (spoersmaal)
          return (
            stilt(skjemaet, spoersmaal) &&
            !ubesvart(skjemaet, spoersmaal) &&
            !ugyldig(skjemaet, spoersmaal)
          );
        return (
          stilt(skjemaet, 'dager', punkt) &&
          !skjemaet.ubesvart.some((p) => p.gjelder === punkt) &&
          !skjemaet.ugyldig.some((p) => p.gjelder === punkt)
        );
      }
    )
  );
  type Skjemastandpunkt = NonNullable<typeof skjemaet>['standpunkter'][number];
  const forutsetninger = (passer: (x: Skjemastandpunkt) => boolean): Forutsetning[] =>
    skjemaet?.standpunkter.find(passer)?.forutsetninger ?? [];
  const forDagene = (id: string) => forutsetninger((x) => x.art === 'dager' && x.gjelder === id);
  const grunnene = $derived(frister[0] ? forDagene(frister[0].id).filter((f) => 'grunn' in f) : []);
  // Spørsmålet står bare når kjernen stiller det (`stilt`), og et svar som står fra før, sendes
  // ikke (#2158).
  const spesifiseringen = $derived(stilt(skjemaet, 'spesifisert_krav_ok'));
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
  const forHindringen = $derived(forutsetninger((x) => x.art === 'hindring'));
  const forSpesifiseringen = $derived(forutsetninger((x) => x.art === 'spesifisering'));
  const forForesporselen = $derived(
    forutsetninger(
      (x) => x.art === 'ikke_svar' || (x.art === 'rettidighet' && x.hjemmel === '33.6.2')
    )
  );
  const svareneUnderErSubsidiaere = (
    innsigelse: Exclude<Forutsetning, { grunn: unknown }>['innsigelse']
  ) => rammerSvarUnder(skjemaet, erInnsigelsen(innsigelse));
  const grunnlagsbrev = $derived.by(() => {
    const g = svaretPaaForholdet(u);
    return g ? brevet(u, g.dokument) : null;
  });
  const nyttSvar = $derived(nyttSvarIUtkastet(u, etter, 'frist'));
  const fristen = (id: string) => frister.find((f) => f.id === id);
  // Standpunktene i svaret slik kjernen forhåndsviser det, med vilkårene i brevet.
  const nyeStandpunkter = $derived(nyttSvar ? standpunktene(nyttSvar, etter!) : []);
  const oppgittI = (s: Standpunkt) =>
    s.art === 'spesifisering'
      ? varslene['33.6.1'].oppgivelse
      : s.art === 'rettidighet' && (s.hjemmel === '33.4' || s.hjemmel === '33.6.2')
        ? varslene[s.hjemmel].oppgivelse
        : null;
  const rader = $derived(nyttSvar ? utregningIFristen(nyttSvar.utregning).frister : []);
  const raden = (id: string) => rader.find((r) => r.gjelder === id);
  const vedTap = (id: string) => valgfri(skjemaet, 'hvis_tapt', id);
  const begrenset = (id: string) => !!skjemaet && stilt(skjemaet, 'dager_maatte_forstaa', id);
  const aapneTall = new SvelteSet<string>();
  const begrensningene = $derived(
    rader.flatMap((rad) =>
      rad.alternativer.flatMap((a) =>
        a.ved === 'begrensning'
          ? [FRISTSVAR.maatteForstaaIFristen(a.dager, fristen(rad.gjelder)?.navn ?? rad.gjelder)]
          : []
      )
    )
  );
  const tapspunktene = (id: string) =>
    raden(id)?.innsigelser.flatMap((s) => (s.art === 'rettidighet' ? [s.hjemmel] : [])) ?? [];
  const tilleggsopplysninger = (id: string) => {
    const rad = raden(id);
    const v = fristvalget(valg, id);
    const tap = v.hvisTapt?.trim();
    const maatte = v.maatteForstaa.trim();
    return [
      ...(rad?.alternativer.flatMap((a) => {
        if (a.ved === 'tap') return [FRISTSVAR.vedTap(a.dager, tapspunktene(id))];
        if (a.ved === 'manglende_hindring') return [FRISTSVAR.utenHindringLinje(a.dager)];
        return [];
      }) ?? []),
      ...unntaksvalg.filter((x) => v.gjelderIkke?.includes(x.verdi)).map((x) => x.tekst),
      ...(!vedTap(id) && tap ? [FRISTSVAR.ikkeMed(tap, true)] : []),
      ...(!begrenset(id) && maatte ? [FRISTSVAR.ikkeMed(maatte, false)] : []),
    ];
  };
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
              standpunkttekst(
                l.standpunkt,
                true,
                f?.dager,
                f && flere ? f.navn : undefined,
                false,
                f && raden(f.id)
              ) +
                (l.standpunkt.art === 'spesifisering' && begrensningene.length
                  ? FRISTSVAR.maatteForstaaPerFrist(begrensningene)
                  : '') +
                (f ? FRISTSVAR.tillegg(tilleggsopplysninger(f.id)) : '')),
        vilkaar: f ? l.vilkaar?.filter((x) => x.art === 'grunn') : l.vilkaar,
        heller: l.heller,
      };
    })
  );
  // Leselinjen for en lukket frist: dagene slik kjernen leser dem, eller valget til svaret er
  // fullstendig.
  const leselinje = (f: Fristpost): Leselinje[] => {
    const ekstra = tilleggsopplysninger(f.id).map((tekst) => ({ tekst }));
    const rad = raden(f.id);
    if (rad)
      return [
        ...ekstra,
        ...rad.alternativer.flatMap((a) => {
          if (a.ved === 'begrensning') return [{ tekst: FRISTSVAR.maatteForstaaLinje(a.dager) }];
          if (a.ved !== 'ellers') return [];
          const tekst = FRISTSVAR.leselinjeDager(a.dager, f.dager);
          return [{ tekst: rad.innsigelser.length ? FRISTSVAR.ellers(tekst) : tekst }];
        }),
      ];
    const d = visteDager(f);
    if (d === undefined) return [];
    const v = fristvalget(valg, f.id);
    const tap = heleDager(v.hvisTapt ?? '');
    const maatte = dageneMaatteForstaa(v);
    return [
      ...ekstra,
      ...(vedTap(f.id) && tap !== undefined ? [{ tekst: FRISTSVAR.vedTap(tap) }] : []),
      ...(begrenset(f.id) && maatte !== undefined
        ? [{ tekst: FRISTSVAR.maatteForstaaLinje(maatte) }]
        : []),
      { tekst: FRISTSVAR.leselinjeDager(d, f.dager) },
    ];
  };
  const punktstatus = (punkt: string): string[] => {
    switch (punkt) {
      case '33.4':
        if (varslene['33.4'].oppgivelse) return [varslene['33.4'].oppgivelse];
        return varselITide === null
          ? []
          : [varselITide ? SKJEMA.komITide : SKJEMA.korteVarselsvar[menerOmVarselet ?? 'for_sent']];
      case '33.6.2':
        if (varslene['33.6.2'].oppgivelse) return [varslene['33.6.2'].oppgivelse];
        return valg.begrunnelseIkkeSvar
          ? [FRISTSVAR.begrunnelseIkkeSvar]
          : foresporselITide === null
            ? []
            : [
                foresporselITide
                  ? FRISTSVAR.foresporselITide
                  : menerOmSvaret === 'mangler'
                    ? FRISTSVAR.svarMangler
                    : menerOmSvaret === 'for_sent_og_mangler'
                      ? FRISTSVAR.svarBegge
                      : FRISTSVAR.foresporselForSent,
              ];
      case 'hindring':
        return valg.hindret === null
          ? []
          : [valg.hindret ? FRISTSVAR.hindret : FRISTSVAR.ikkeHindret];
      case 'spesifisering':
        if (varslene['33.6.1'].oppgivelse) return [varslene['33.6.1'].oppgivelse];
        return spesifisertITide === null
          ? []
          : [spesifisertITide ? FRISTSVAR.spesifisertITide : FRISTSVAR.spesifisertForSent];
      default: {
        const f = fristen(punkt);
        return f ? leselinje(f).map((l) => l.tekst) : [];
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
                  'grunn' in f ? [{ tekst: grunntekst(f.grunn, true, grunnlagsbrev) }] : []
                ),
          },
        ]
      : []),
    ...begrunnelserISkjemaet
      .filter((p) => {
        const felt = fristspoersmaalForPunkt(p.punkt);
        return !felt || stilt(skjemaet, felt);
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
              })),
        };
      }),
  ]);
  // Det som mangler, med skjemaets ord: det kjernen sier er påkrevd og ubesvart (#2025), og et
  // tall som er skrevet, men ikke kan godtas.
  const deldagerFeil = (f: Fristpost): string | null => {
    const v = valg.frister[f.id];
    if (v?.dager !== 'deler') return null;
    if (ubesvart(skjemaet, 'dager', f.id)) return FRISTSVAR.manglerDeldager;
    // «0,0» og «20,0» er tall kjernen godtar, men ikke et helt antall dager under «Delvis».
    if (heleDager(v.deldager) === undefined) return FRISTSVAR.ugyldigeDeldager;
    return ugyldig(skjemaet, 'dager', f.id) ? FRISTSVAR.deldagerUtenfor(f.dager) : null;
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

  // Kjernen avgjør om tallet er ubesvart eller ikke kan godtas (`ugyldig` i skjemaet, #2156). Før
  // byggherren har oppgitt dagene, prøver kjernen ikke tallet, og kravet er grensen.
  const avvistMotKravet = (f: Fristpost) => {
    try {
      kontrollerSpesifiseringen({
        spesifisert_krav_ok: false,
        dager_maatte_forstaa: dageneMaatteForstaa(fristvalget(valg, f.id)),
        dager: f.dager,
      });
      return false;
    } catch (feil) {
      if (feil instanceof UgyldigVurdering && feil.feil.dager_maatte_forstaa) return true;
      throw feil;
    }
  };
  const maatteForstaaFeil = (f: Fristpost): string | null => {
    if (!begrenset(f.id)) return null;
    if (ubesvart(skjemaet, 'dager_maatte_forstaa', f.id)) return FRISTSVAR.manglerMaatteForstaa;
    const grense = grenseForMaatteForstaa(f);
    const avvist =
      grense === undefined ? avvistMotKravet(f) : ugyldig(skjemaet, 'dager_maatte_forstaa', f.id);
    return avvist ? FRISTSVAR.maatteForstaaHoeyst(grense ?? f.dager) : null;
  };
  const tapId = (f: Fristpost) => `${uid}-tap-${f.id}`;
  const tapFeil = (f: Fristpost) => {
    const tall = valg.frister[f.id]?.hvisTapt?.trim();
    if (!vedTap(f.id) || !tall) return null;
    if (heleDager(tall) === undefined) return FRISTSVAR.ugyldigTap;
    return ugyldig(skjemaet, 'hvis_tapt', f.id) ? FRISTSVAR.forMangeVedTap : null;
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
    if (tapFeil(f)) {
      aapneTall.add(f.id);
      fristerMedFeltfeil.add(f.id);
      return tapId(f);
    }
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
        tekst: ubesvart(skjemaet, 'frist_varsel_ok') ? SKJEMA.manglerUtenOpphold : null,
      },
      {
        felt: 'foresporsler',
        post: null,
        tekst: endretValg
          ? FORESPORSELEN.endret
          : !valgte.length && (relasjon || foresporselITide !== null || valg.begrunnelseIkkeSvar)
            ? FORESPORSELEN.manglerValg
            : null,
      },
      {
        felt: 'foresporsel',
        post: null,
        tekst: ubesvart(skjemaet, 'foresporsel_svar_ok') ? FRISTSVAR.manglerForesporsel : null,
      },
      {
        felt: 'hindret',
        post: null,
        tekst: ubesvart(skjemaet, 'vilkar_oppfylt') ? FRISTSVAR.manglerHindring : null,
      },
      {
        felt: 'spesifisert',
        post: null,
        tekst: ubesvart(skjemaet, 'spesifisert_krav_ok') ? FRISTSVAR.manglerSpesifisering : null,
      },
      ...frister.flatMap((f) => {
        const i = (tekst: string | null) =>
          tekst ? SKJEMA.iPosten(flere ? f.navn : null, tekst) : null;
        return [
          { felt: `tap-${f.id}`, post: f.id, tekst: i(tapFeil(f)) },
          { felt: `maatte-${f.id}`, post: f.id, tekst: i(maatteForstaaFeil(f)) },
          {
            felt: `dager-${f.id}`,
            post: f.id,
            // Ved «Noen» står mangelen ved feltet for dagene som godkjennes (`deldagerFeil`).
            tekst: i(
              ubesvart(skjemaet, 'dager', f.id) && valg.frister[f.id]?.dager !== 'deler'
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
    <a href={`#${uid}-varsel`}>{innsigelsenOmVarselet('33.4', menerOmVarselet)}</a>
  {:else if f.innsigelse === '33.6.2'}
    <a href={`#${uid}-foresporsel`}>{FRISTSVAR.innsigelsenForesporsel(menerOmSvaret)}</a>
  {:else if f.innsigelse === 'hindring'}
    <a href={`#${uid}-hindret`}>{FRISTSVAR.standpunktetHindring}</a>
  {:else if spesifiseringen}
    <a href={`#${uid}-spesifisert`}>{FRISTSVAR.innsigelsenSpesifisering}</a>
  {:else}
    {FRISTSVAR.innsigelsenSpesifisering}
  {/if}
{/snippet}

<Svarskjema
  forbeholdFoldet
  {onforholdet}
  skjemafeil={skjemaet === null}
  {kjernesak}
  {u}
  spor="frist"
  {utkast}
  medTekstene={(punktene) =>
    somNyttSvar(
      fristsvaret(
        {
          ...valg,
          ...svarvalg,
        },
        u,
        kjernesak.regler,
        punktene
      )!,
      valg.erstatter
    )}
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
    {#snippet fristvalgene(f: Fristpost)}
      {@const v = valg.frister[f.id]}
      {#if v}
        {#if unntaksvalg.length}
          <Avkrysninger
            id={`${uid}-unntak-${f.id}`}
            spoersmaal={FRISTSVAR.unntak}
            valg={unntaksvalg}
            stablet
            erValgt={(h) => v.gjelderIkke?.includes(h) ?? false}
            onendre={(h, paa) =>
              (v.gjelderIkke = paa
                ? [...(v.gjelderIkke ?? []), h]
                : v.gjelderIkke?.filter((x) => x !== h))}
          />
        {/if}
        {#if vedTap(f.id)}
          {@const id = tapId(f)}
          {@const tFeil = feil(id) ?? (fristerMedFeltfeil.has(f.id) ? tapFeil(f) : null)}
          {@const tall = heleDager(v.hvisTapt ?? '')}
          {@const tap = raden(f.id)?.alternativer.find((a) => a.ved === 'tap')}
          {#if aapneTall.has(f.id) || tFeil}
            <Linjefelt
              {id}
              etikett={FRISTSVAR.vedTapEtikett}
              hjelp={FRISTSVAR.vedTapHjelp}
              bredde="tall"
              inputmode="numeric"
              enhet="dager"
              feil={tFeil}
              bind:verdi={() => v.hvisTapt ?? '', (t) => (v.hvisTapt = t)}
            />
          {:else}
            <p>
              <span {id}
                >{tall === undefined && v.hvisTapt?.trim()
                  ? FRISTSVAR.uleseligTap(v.hvisTapt)
                  : FRISTSVAR.vedTap(tap?.dager ?? tall ?? 0, tapspunktene(f.id))}</span
              >
              <Knapp
                variant="lenke"
                iFlukt
                aria-describedby={id}
                onclick={() => {
                  aapneTall.add(f.id);
                  void fokuser(() => document.getElementById(id));
                }}>{SKJEMA.endre}</Knapp
              >
            </p>
          {/if}
        {:else if v.hvisTapt?.trim()}
          <p class="dempet">{FRISTSVAR.ikkeMed(v.hvisTapt.trim(), true)}</p>
        {/if}
        {#if begrenset(f.id)}
          {@const id = maatteForstaaId(f)}
          {@const forBegrensningen = forDagene(f.id).filter(
            (x) => !('innsigelse' in x && x.innsigelse === '33.6.1')
          )}
          {@const mFeil =
            feil(id) ??
            (fristerMedFeltfeil.has(f.id)
              ? (mangler.find((m) => m.felt === id)?.tekst ?? null)
              : null)}
          <div class="betinget">
            <Gjelderhvis
              id={`${id}-forutsetninger`}
              liste={forBegrensningen}
              punkt={forutsetning}
            />
            <Linjefelt
              {id}
              etikett={FRISTSVAR.maatteForstaaEtikett}
              hjelp={FRISTSVAR.maatteForstaaHjelp(grenseForMaatteForstaa(f))}
              enhet="dager"
              bredde="tall"
              inputmode="numeric"
              paakrevd
              bind:verdi={v.maatteForstaa}
              feil={mFeil}
              foran={forBegrensningen.length ? [`${id}-forutsetninger`] : []}
            />
          </div>
        {:else if v.maatteForstaa.trim()}
          <p class="dempet">{FRISTSVAR.ikkeMed(v.maatteForstaa.trim(), false)}</p>
        {/if}
        {@const dagforutsetninger = forDagene(f.id)}
        <div class="betinget">
          <Endretkrav endringene={endret} post={f.id} />
          <Gjelderhvis
            id={`${uid}-dager-${f.id}-forutsetninger`}
            liste={dagforutsetninger}
            punkt={forutsetning}
          />
          <Knapperad
            navn={`${uid}-dager-${f.id}`}
            spoersmaal={begrenset(f.id)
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
        <Varseldatoer {u} spor="frist" krav={krav.id} />
        <Gjelderhvis id={`${uid}-varsel-forutsetninger`} liste={grunnene} punkt={forutsetning} />
        <Kortsvar
          navn={`${uid}-varsel`}
          spoersmaal={SKJEMA.varsletUtenOpphold}
          beskrevetAv={grunnene.length ? `${uid}-varsel-forutsetninger` : undefined}
          valg={SVAR_OM_VARSELET}
          bind:verdi={valg.varselITide}
          innsigelsene={varslene['33.4'].innsigelsene}
          overskrift={`${uid}-sp-varsel`}
          feil={feil(`${uid}-varsel`)}
        />
        {#if varselITide === false}
          <Knapperad
            navn={`${uid}-mener-om-varselet`}
            spoersmaal={FRISTSVAR.hvaGjelder}
            valg={MENER_OM_VARSELET.map((verdi) => ({
              verdi,
              tekst: SKJEMA.korteVarselsvar[verdi],
            }))}
            bind:verdi={
              () => menerOmVarselet ?? 'for_sent', (v) => (valg.menerOmVarselet = v ?? undefined)
            }
          />
        {/if}
        <Subsidiaersetning vis={varselITide === false && svareneUnderErSubsidiaere('33.4')} />
        {@render begrunnelse('33.4')}
      </Spoersmaal>
    {/snippet}
    {#snippet foresporselsseksjonen()}
      {#if kilder.length || endretValg}
        {@const h = tittelFor('33.6.2')}
        <Spoersmaal
          id={`${uid}-sp-foresporsel`}
          aktiv={foersteSporsmaal === 'foresporsel_svar_ok'}
          tittel={h.tittel}
          hjemmel={h.hjemmel}
        >
          <Avkrysninger
            id={`${uid}-foresporsler`}
            spoersmaal={FORESPORSELEN.velg}
            valg={valgliste(u, kjernesak, kilder)}
            stablet
            erValgt={(id) => valgte.some((h) => h.element === id)}
            onendre={(id, paa) => (valg.foresporsler = endreValg(kilder, valgte, id, paa))}
            feil={endretValg ? FORESPORSELEN.endret : feil(`${uid}-foresporsler`)}
          />
          {#if endretValg}<Knapp
              variant="lenke"
              onclick={() => {
                valg.foresporsler = [];
                velgForesporselen(null);
              }}>{FORESPORSELEN.fjernValget}</Knapp
            >{/if}
          {#each veiledning(kilder.some((k) => k.kilde === 'dokument')) as linje (linje)}
            <p class="dempet">{linje}</p>
          {/each}
          <Gjelderhvis
            id={`${uid}-foresporsel-forutsetninger`}
            liste={forForesporselen}
            punkt={forutsetning}
          />
          {@const foresporselBeskrevetAv = forForesporselen.length
            ? `${uid}-foresporsel-forutsetninger`
            : undefined}
          <TidligereInnsigelse
            id={`${uid}-foresporsel-standpunkt`}
            innsigelsene={varslene['33.6.2'].innsigelsene}
            svaret={svaretPaaInnsigelsen}
          />
          {@const beskrivelse =
            [
              varslene['33.6.2'].innsigelsene.length ? `${uid}-foresporsel-standpunkt` : undefined,
              foresporselBeskrevetAv,
            ]
              .filter(Boolean)
              .join(' ') || undefined}
          {#if ikkeSvarKanVelges}
            <Valg
              navn={`${uid}-foresporsel`}
              spoersmaal={FRISTSVAR.begrunnelseSpoersmaal}
              beskrevetAv={beskrivelse}
              valg={[
                ...foresporselsvarene,
                {
                  verdi: 'ikke_svar' as const,
                  tekst: FRISTSVAR.begrunnelseIkkeSvar,
                  forklaring: FRISTSVAR.begrunnelseIkkeSvarForklaring(begrunnelsesbrevene),
                },
              ]}
              bind:verdi={foresporselsvalget, velgForesporselen}
              feil={feil(`${uid}-foresporsel`)}
              stablet
            />
          {:else if gjentarInnsigelsen(varslene['33.6.2'].innsigelsene) && !endreInnsigelsen}
            <div id={`${uid}-foresporsel`}>
              <Knapp
                variant="lenke"
                aria-describedby={beskrivelse}
                onclick={() => {
                  valg.foresporselITide = foresporselITide ? null : true;
                }}
              >
                {foresporselITide ? SKJEMA.gjentaInnsigelsenKnapp : SKJEMA.girOppInnsigelsenKnapp}
              </Knapp>
              <Knapp
                variant="lenke"
                aria-describedby={beskrivelse}
                onclick={() => (endreInnsigelsen = true)}>{FRISTSVAR.endreInnsigelsen}</Knapp
              >
            </div>
          {:else}
            <Knapperad
              navn={`${uid}-foresporsel`}
              spoersmaal={FRISTSVAR.foresporselSpoersmaal}
              beskrevetAv={beskrivelse}
              valg={foresporselsvarene}
              bind:verdi={foresporselsvalget, velgForesporselen}
              feil={feil(`${uid}-foresporsel`)}
            />
          {/if}
          <Subsidiaersetning
            vis={foresporselITide === false && svareneUnderErSubsidiaere('33.6.2')}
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
          liste={forHindringen}
          punkt={forutsetning}
        />
        <Knapperad
          navn={`${uid}-hindret`}
          spoersmaal={FRISTSVAR.hindringSpoersmaal}
          beskrevetAv={forHindringen.length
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
            liste={forSpesifiseringen}
            punkt={forutsetning}
          />
          <Kortsvar
            navn={`${uid}-spesifisert`}
            spoersmaal={FRISTSVAR.spesifiseringSpoersmaal}
            beskrevetAv={forSpesifiseringen.length
              ? `${uid}-spesifisert-forutsetninger`
              : undefined}
            valg={svarOmSpesifiseringen}
            bind:verdi={valg.spesifisertITide}
            innsigelsene={varslene['33.6.1'].innsigelsene}
            overskrift={`${uid}-sp-spesifisering`}
            feil={feil(`${uid}-spesifisert`)}
          />
          <Subsidiaersetning
            vis={spesifisertITide === false && svareneUnderErSubsidiaere('33.6.1')}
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
        foersteFelt={(f) => (begrenset(f.id) ? maatteForstaaId(f) : `${uid}-dager-${f.id}`)}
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
