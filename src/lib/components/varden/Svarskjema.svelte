<!--
  Byggherrens svar på påberopelsen av forholdet og på et krav om vederlag eller frist, i skallet
  for brevskjemaene (`Brevskjema`, #1925, #2009, #2119): skjemaet vurderer,
  panelet viser hovedlinjene slik kjernen forhåndsviser svaret, og brevet viser alt (prinsipp 3).
  Spørsmålene er sporets egne. Svarskjemaet har brevet svaret gjelder, begrunnelsene, forbeholdet og
  veien til brevkontrollen, og skallet resten av rammen.

  Mens påberopelsen av forholdet ikke er besvart, sier en informasjonsflate at brevet får
  forbeholdet, og byggherren kan vise til et svar gitt utenfor løsningen
  (`SvaretUtenforLoesningen`, GR-U43, GR-U44). Henvisningen står i kommandoen.

  Handlingene (oppdragsgiver 29.10, #1391): «Se brevet før sending» står bare i panelet og er
  alltid aktiv. Mangler et svar, vises ikke brevet, og det som mangler, står ved feltet og øverst
  i skjemaet (MM-U32, BF-01 S-3 med reserven B, fordi kjernen ikke lager tekst for et
  ufullstendig svar). Brevet leses ved siden av skjemaet, og på smal skjerm i skjemaet.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { SVARTITTEL } from '#kjerne/frosset/brevtittel.ts';
  import { FORHOLDET } from '#kjerne/frosset/tekst.ts';
  import { FORBEHOLDET } from '#kjerne/format/brevet.ts';
  import type { Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { brevaarsak, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import { harTekst } from '#lib/kjernesak/brevtekst.ts';
  import type { TilBrevkontrollen } from './Brevkontroll.svelte';
  import Brevskjema from './Brevskjema.svelte';
  import Kravpunkter from './Kravpunkter.svelte';
  import { punktetISyne } from './punktetisyne.svelte';
  import Melding from './Melding.svelte';
  import { fraLista, type Mangel } from './mangler';
  import { sendeflyt } from './sendeflyt.svelte';
  import Tidslinje from './Tidslinje.svelte';
  import { datolinjene2, fristlinjene } from './datoene';
  import Tekstomraade from './Tekstomraade.svelte';
  import { brevene, datoerISporet } from './lesing';
  import {
    begrunnelsespunktene,
    kravbrevetI,
    medHenvisningen,
    panelpunktene,
    punktoverskriftene,
    utenNavn,
    utenNumrene,
    type Begrunnelsespunkt,
    type BegrunnelseISkjemaet,
    type Postvelger,
    type Skjemapunkt,
  } from './svarskjema';
  import { HODET, HOVEDLINJER, LEGG_TIL, SKJEMA, SVARSKJEMA, TIDLIGERE_SVAR } from './tekster';
  import { lagtTil as kommandoenLagtTil, type Korrespondansevalg } from './korrespondansen';
  import Forbehold from './Forbehold.svelte';
  import Lagttilmerknader from './Lagttilmerknader.svelte';
  import { vedleggskart } from './nysak';
  import type { Brevet } from './lesing';
  import { enighetslinjer, senkningslinjer } from './tidligeresvar';
  import SvaretUtenforLoesningen from './SvaretUtenforLoesningen.svelte';
  import {
    dokumentene,
    manglerI,
    flatenVisesFor,
    tomtSvar,
    verdien,
    type SvaretUtenfor,
  } from './svaretutenfor';
  import { dagensDato, dato } from './tekster';
  import { dager } from '#kjerne/frosset/tekst.ts';
  import { fristtabellen } from './lesing';
  import { gjeldendeFrist, nyFrist } from './fristoversikt';
  import { betegnelsen, innholdIFristen } from '#kjerne/spor/frist/format.ts';

  let {
    kjernesak,
    u,
    spor,
    utkast,
    medTekstene,
    tekster = $bindable(),
    alternativer = false,
    virkninger,
    mangler,
    postliste,
    stopp = null,
    lagfeil = false,
    begrunnelseKreves = null,
    begrunnelserISkjemaet = [],
    begrunnelserUtenTema = [],
    skjemapunkter,
    onbrevkontroll,
    onforkast,
    onvedsiden,
    spoersmaal,
    stoettekort,
    handling,
    lagtTil = null,
    onavbrudd,
    svarerPaa = null,
    onendre = () => {},
    onlagttil = () => {},
    tittel = SVARTITTEL[spor],
    forbeholdene,
    egnePunkter = false,
    skjemanavn = false,
    forbeholdFoldet = false,
    onforholdet,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    spor: Spor;
    /** Svaret uten begrunnelsene og forbeholdet, så det ikke regnes på nytt for hvert tegn. */
    utkast: Record<string, unknown>;
    /** Svaret med tekstene for punktene brevet har, når BH vil se brevet. */
    medTekstene: (punktene: readonly string[]) => Record<string, unknown>;
    /** Tekstene står når BH går til brevkontrollen og tilbake. */
    tekster: {
      begrunnelser: Record<string, string>;
      forbehold: string;
      /** GR-U44: henvisningen til svaret utenfor løsningen, som står med utkastet. */
      svaretUtenfor?: SvaretUtenfor;
    };
    /** Beløp i mer enn ett lag er alternativer, ikke tillegg (Varden, skjerm B). */
    alternativer?: boolean;
    virkninger: string[];
    mangler: Mangel[];
    postliste?: Postvelger | null;
    /** Det som hindrer at svaret kan gis nå; skjemaet viser da bare meldingen. */
    stopp?: string | null;
    lagfeil?: boolean;
    /**
     * Punktene der minst én må ha en begrunnelse før brevet vises, og hvorfor, eller `null` når
     * begrunnelsen er valgfri (D-7 i BF-08).
     */
    begrunnelseKreves?: { punktene: readonly string[]; grunn: string; mangler: string } | null;
    /** Brevpunktene skjemaet har plass til og om de er besvart før kjernen kan lage brevet. */
    begrunnelserISkjemaet?: readonly BegrunnelseISkjemaet[];
    /** Punktene med felt ved spørsmålet som ikke er et tema i skjemaet, som en innsigelse (BL-20). */
    begrunnelserUtenTema?: readonly string[];
    skjemapunkter: readonly Skjemapunkt[];
    onbrevkontroll: (k: TilBrevkontrollen) => void;
    /** BH har bekreftet at utkastet skal forkastes. */
    onforkast: () => void;
    /** Brevet leses i en ramme ved siden av skjemaet, eller ikke lenger. */
    onvedsiden?: (vedSiden: boolean) => void;
    /** Spørsmålene, med beskjeden for feltet med ID-en når BH har prøvd å se brevet. */
    spoersmaal: Snippet<
      [
        feil: (id: string) => string | null,
        begrunnelse: Snippet<[string]>,
        overskrift: (punkt: string) => string | undefined,
        /** Plassen punktet har i brevet, eller `null` når brevet ikke har det eller ikke kan lages. */
        plassIBrevet: (punkt: string) => number | null,
      ]
    >;
    /** Et kort i høyre kolonne under panelet (`Brevskjema`). */
    stoettekort?: Snippet;
    /** En dempet lenkeknapp ved tittelen, som «Registrer tidligere svar» (#3141). */
    handling?: Snippet;
    /**
     * Korrespondansen svaret legges til fra (OV-U80, OV-U98), eller `null` for et svar sendt fra
     * løsningen. Svaret har da ingen begrunnelse og ikke noe forbehold (OV-U80), og løsningen lager
     * ingen brevtekst.
     */
    lagtTil?: Korrespondansevalg | null;
    /** U-9 i BF-49: korrespondansen lagt til som dokumentasjon uten skjemaet, og det som hindret. */
    onavbrudd?: () => Promise<string | null>;
    /** Brevet med kravversjonen svaret gjelder, når det ikke er gjeldende versjon (OV-U98). */
    svarerPaa?: Brevet | null;
    /** Tilbake til korrespondansen. */
    onendre?: () => void;
    /** Svaret er lagt til. */
    onlagttil?: () => void;
    /** Tittelen på brevet, når svaret ikke gjelder kravet i sporet (VS-U79). */
    tittel?: string;
    /**
     * Ett felt for forbeholdet per svar i brevet, i stedet for feltet for hele svaret, når brevet
     * har flere svar (LV-U81, #2451). `tekster.forbehold` sier da bare om et forbehold er skrevet.
     */
    forbeholdene?: Snippet<[hjelpId: string]>;
    /**
     * Panelet viser `skjemapunkter` og forbeholdet, ikke punktene i brevet, når brevet har flere
     * svar med samme punkt (#2451).
     */
    egnePunkter?: boolean;
    /**
     * Punktene har skjemaets navn, og brevet gir bare rekkefølgen: overskriften i en blankett
     * gjelder hele delen (BL-17).
     */
    skjemanavn?: boolean;
    /** Et tomt forbehold er lagt sammen, som i kravskjemaene (#3142). */
    forbeholdFoldet?: boolean;
    /** Åpner forholdet fra informasjonsflaten uten å forkaste utkastet (U-9 i BF-08). */
    onforholdet?: () => void;
  } = $props();
  const uid = $props.id();

  const alleBrev = $derived(brevene(u));
  const kravbrevet = $derived(svarerPaa ?? kravbrevetI(u, spor));
  // Svaret på gjeldende krav i sporet (system.md, «Det samme utenfor tråden»). Et svar på et varsel
  // og et svar lagt til oppgir brevet selv (`svarerPaa`), og står uten «gjeldende».
  const svarPaaGjeldendeKrav = $derived(
    !svarerPaa && u.spor[spor].gjeldendeKrav?.dokument === kravbrevet.id
  );
  // «gjeldende» står bare når kravet eller påberopelsen har flere versjoner (#3020).
  const gjeldende = $derived(
    svarPaaGjeldendeKrav && u.spor[spor].krav.length > 1
      ? spor === 'forhold'
        ? 'påberopelse'
        : 'krav'
      : null
  );
  const kontraktsfristene = $derived.by(() => {
    if (spor !== 'frist' || !u.spor.frist.gjeldendeKrav) return [];
    const tabell = fristtabellen(kjernesak);
    return innholdIFristen(u.spor.frist.gjeldendeKrav).frister.flatMap((f) => {
      const g = f.frist_id === undefined ? null : gjeldendeFrist(f.frist_id, tabell);
      const ny = nyFrist(g, f.dager);
      return ny && g?.art === 'kjent'
        ? [{ noekkel: f.id, naar: g.dato, hva: betegnelsen(f), kilde: `krevd forlenget ${dager(f.dager)}, til ${dato(ny)}`, krevd: false }]
        : [];
    });
  });
  const sporbrev = $derived(alleBrev.filter((b) => b.spor.includes(spor)));
  const datoer = $derived(datoerISporet(u, spor));

  // Nummeret og tittelen står i raden kjernen ville skrevet (LV-U44, LV-U27), og punktene i
  // brevet kjernen lager uten tekstene.
  // GR-U44: henvisningen står i kommandoen, også i forhåndsvisningen, og i utkastet, som
  // tekstene, når BH går til brevkontrollen og tilbake.
  // Et svar på en tidligere versjon av påberopelsen står ikke (GR-U34 punkt 7, U-9 i BF-08).
  const paaberopelsen = $derived(u.spor.forhold.gjeldendeKrav?.id ?? null);
  const lagret = untrack(() => tekster.svaretUtenfor);
  let svaretUtenfor = $state(
    lagret?.paaberopelse === untrack(() => paaberopelsen)
      ? lagret
      : tomtSvar(untrack(() => paaberopelsen))
  );
  untrack(() => (tekster.svaretUtenfor = svaretUtenfor));
  $effect(() => {
    if (svaretUtenfor.paaberopelse === paaberopelsen) return;
    svaretUtenfor = tomtSvar(paaberopelsen);
    untrack(() => (tekster.svaretUtenfor = svaretUtenfor));
  });
  const flatenVises = $derived(!lagtTil && flatenVisesFor(u, utkast));
  const dokumenter = $derived(dokumentene(u));
  const verdiUtenfor = $derived(flatenVises ? verdien(svaretUtenfor, dokumenter) : undefined);
  const manglerUtenfor = $derived(flatenVises ? manglerI(svaretUtenfor, uid, dokumenter) : []);
  const medSvaretUtenfor = (k: Record<string, unknown>): Record<string, unknown> =>
    verdiUtenfor === undefined ? k : { ...k, svart_utenfor_loesningen: verdiUtenfor };
  const idag = dagensDato();
  const utkastbrev = $derived(kjernesak.brev(medSvaretUtenfor(utkast)));
  const brevMedTekst = $derived(harTekst(utkastbrev) ? utkastbrev : null);
  const punktene = $derived(brevMedTekst ? begrunnelsespunktene(brevMedTekst.avsnitt) : []);
  const medForbehold = $derived(
    brevMedTekst && tekster.forbehold.trim()
      ? kjernesak.brev(medSvaretUtenfor(medTekstene(punktene.map((p) => p.punkt))))
      : null
  );
  const overskriftene = $derived.by(() => {
    const iBrevet = punktoverskriftene(
      (harTekst(medForbehold) ? medForbehold : brevMedTekst)?.avsnitt
    );
    return skjemanavn ? utenNavn(iBrevet) : utenNumrene(iBrevet);
  });
  const overskrift = (punkt: string) => overskriftene.get(punkt);
  const plassene = $derived(new Map([...overskriftene.keys()].map((punkt, i) => [punkt, i])));
  const plassIBrevet = (punkt: string) => plassene.get(punkt) ?? null;
  // Uten egen tekst kan brevet likevel ha punktet, med forbeholdet om forholdet (GR-U34).
  const forbeholdUtenTekst = $derived(
    overskriftene.has(FORBEHOLDET) ? SKJEMA.staarIBrevet : SKJEMA.ikkeSkrevet
  );
  const tidligereForhold = $derived(skjemapunkter.find((p) => p.punkt === FORHOLDET));
  const feltpunktene = $derived(
    panelpunktene(
      lagtTil || stopp !== null
        ? skjemapunkter
        : [
            ...skjemapunkter,
            // Forbeholdet om ubesvart forhold står i delen «Forholdet» i blanketten (GR-U34, GR-U45).
            ...(skjemanavn && !tidligereForhold && overskriftene.has(FORHOLDET)
              ? [
                  {
                    punkt: FORHOLDET,
                    navn: SKJEMA.forholdspunktet,
                    linjer: [{ tekst: SKJEMA.staarIBrevet, lag: null }],
                  },
                ]
              : []),
            {
              punkt: FORBEHOLDET,
              navn: SKJEMA.forbehold,
              linjer: [
                {
                  tekst: tekster.forbehold.trim() ? SKJEMA.skrevet : forbeholdUtenTekst,
                  lag: null,
                },
              ],
            },
          ],
      egnePunkter ? new Map() : overskriftene
    )
  );
  // Panelet er det samme som i kravskjemaene (#2709). Et punkt lenker til avsnittet i skjemaet.
  const forholdetId = `${uid}-punkt-forholdet`;
  const forbeholdetId = `${uid}-punkt-forbeholdet`;
  const ankeret = (p: Skjemapunkt): string | undefined => {
    if (stopp !== null) return undefined;
    if (p.punkt === FORHOLDET) return tidligereForhold ? forholdetId : undefined;
    if (p.punkt === FORBEHOLDET) return lagtTil ? undefined : forbeholdetId;
    return p.anker;
  };
  const panelet = $derived(
    feltpunktene.map((p) => {
      const anker = ankeret(p);
      return {
        id: anker ?? `${uid}-punkt-${p.punkt}`,
        lenke: anker !== undefined,
        ...medHenvisningen(p.navn),
        status: [],
        linjer: p.linjer ?? [],
        venter: !!p.aktiv,
      };
    })
  );
  // Åpent når teksten finnes, og når panelet eller en feil viser til det. Teksten står når det lukkes.
  let forbeholdAapent = $state(untrack(() => !!tekster.forbehold.trim()));
  const visPunkt = (id: string) => {
    if (id === forbeholdetId) forbeholdAapent = true;
  };
  const aktivt = punktetISyne(() => panelet.filter((p) => p.lenke).map((p) => p.id));
  const feltene = $derived(
    brevMedTekst ? punktene : begrunnelserISkjemaet.filter((punkt) => punkt.besvart)
  );
  const vedSpoersmaalene = $derived(
    new Set([...begrunnelserISkjemaet.map((p) => p.punkt), ...begrunnelserUtenTema])
  );
  const felteneSist = $derived(feltene.filter((p) => !vedSpoersmaalene.has(p.punkt)));

  const begrunnelseId = (punkt: string) => `${uid}-begrunnelse-${punkt}`;
  // Holder ett av flere felt (D-7), får de én felles forklaring. Kravet kontrolleres mot
  // punktene i brevet når det kan lages.
  const kreverPunktene = $derived(
    begrunnelseKreves?.punktene.filter((p) => punktene.some((x) => x.punkt === p)) ?? []
  );
  const forEtiketten = $derived(
    brevMedTekst ? kreverPunktene : (begrunnelseKreves?.punktene ?? [])
  );
  const kreves = (punkt: string) => forEtiketten.length === 1 && forEtiketten[0] === punkt;
  const kanStaa = (punkt: string) => forEtiketten.length > 1 && forEtiketten.includes(punkt);
  const fellesHjelpVed = $derived(feltene.find((p) => kanStaa(p.punkt))?.punkt);
  // Begrunnelsen som kreves, er besvart når ett av punktene den kan stå i, har tekst.
  const alleMangler = $derived.by((): Mangel[] => {
    const svaret = manglerUtenfor;
    const k = lagtTil ? null : begrunnelseKreves;
    if (!k || kreverPunktene.some((p) => tekster.begrunnelser[p]?.trim()))
      return [...svaret, ...mangler];
    // Feilen står ved det første punktet i kravet, ikke det første i skjemaet.
    const foerste = kreverPunktene[0];
    if (!foerste) return [...svaret, ...mangler];
    return [...svaret, ...mangler, { felt: begrunnelseId(foerste), post: null, tekst: k.mangler }];
  });

  // Beskjedene vises først når BH har prøvd å se brevet (MM-U32), og forsvinner når feltet er besvart.
  const flyt = sendeflyt(() => kjernesak, `${uid}-hindring`);
  const feil = (id: string): string | null => flyt.feil(alleMangler.find((m) => m.felt === id));
  let oppsummering = $state<HTMLElement | null>(null);

  async function gaaTil(m: Mangel, e: MouseEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (document.getElementById(forbeholdetId)?.contains(document.getElementById(m.felt)))
      forbeholdAapent = true;
    if (m.post !== null && postliste && !postliste.erAapen(m.post)) {
      e.preventDefault();
      await postliste.aapne(m.post, m.felt);
    } else {
      const felt = document.getElementById(m.felt);
      if (!(felt instanceof HTMLFieldSetElement)) return;
      e.preventDefault();
      felt.focus();
    }

    const gruppe = document.getElementById(m.felt);
    if (!(gruppe instanceof HTMLFieldSetElement)) return;
    fraLista(gruppe);
    const seksjon = gruppe.closest('section[aria-labelledby]');
    if (!seksjon) return;
    const foersteValg = gruppe.querySelector('label') ?? gruppe;
    const avstand =
      foersteValg.getBoundingClientRect().bottom - seksjon.getBoundingClientRect().top;
    if (avstand < document.documentElement.clientHeight) {
      seksjon.scrollIntoView({ block: 'start' });
    }
  }

  function seBrevet() {
    const foerste = alleMangler.find((m) => m.post !== null);
    if (foerste) postliste?.velg(foerste.post!);
    const kommando = medSvaretUtenfor(medTekstene(punktene.map((p) => p.punkt)));
    // Fra den faste linja står hindringen utenfor syne; fokus viser den.
    return flyt.send({
      mangler: alleMangler.length ? () => oppsummering : null,
      lagtTil: kommandoLagtTil
        ? { kommando: kommandoLagtTil, vedlegg: vedleggLagtTil, ferdig: onlagttil }
        : null,
      kommando,
      kanIkkeLages: HOVEDLINJER.kanIkkeLages,
      aarsak: (b) =>
        b && 'avvisning' in b && b.avvisning.regel === 'UGYLDIG_VURDERING' ? null : brevaarsak(b),
      tilBrevkontrollen: (brevet) =>
        onbrevkontroll({
          kommando,
          ...brevet,
          virkninger: [...virkninger, ...detTidligereSvaret(kommando)],
        }),
    });
  }

  /**
   * Det svaret senker, og enighetene det avviker fra, slik kjernen forhåndsviser svaret (S-1 og
   * S-2 i #2014, HF-U29 punkt 8, OV-U110).
   */
  function detTidligereSvaret(kommando: Record<string, unknown>): string[] {
    // Bare et nytt svar erstatter det gjeldende; et svar på et varsel gjør det ikke (HF-U29 punkt 2).
    const etter = kommando.type === 'revisjon' ? kjernesak.forhaandsvisning(kommando) : null;
    if (!etter) return [];
    const s = etter.visning.spor[spor];
    return [
      ...senkningslinjer(etter.utledning, spor, s.senkning, TIDLIGERE_SVAR.svaret),
      ...enighetslinjer(
        etter.utledning,
        spor,
        s.enigheterOmEldreSvar,
        TIDLIGERE_SVAR.svaret,
        (e) => e.gjeldendeSvar === 'avviker'
      ).map((l) => l.join(' ')),
    ];
  }

  const kommandoLagtTil = $derived(
    lagtTil ? kommandoenLagtTil(medTekstene([]) as { type: 'brev' }, lagtTil) : null
  );
  const vedleggLagtTil = $derived(vedleggskart(lagtTil?.vedlegg ?? []));

  const knapp = $derived({
    tekst: lagtTil ? LEGG_TIL.leggTilSvaret : HOVEDLINJER.seBrevet,
    onclick: seBrevet,
    opptatt: !!lagtTil && kjernesak.sender,
  });
</script>

{#snippet begrunnelsesfelt(p: Begrunnelsespunkt, vedPunktet: boolean)}
  {@const id = begrunnelseId(p.punkt)}
  {#if p.punkt === fellesHjelpVed}
    <p class="dempet" id={`${uid}-begrunnelse-kreves`}>{begrunnelseKreves!.grunn}</p>
  {/if}
  <!-- Ved punktet står navnet i overskriften over, så etiketten sier at feltet er begrunnelsen,
     og navnet sier hvilket punkt den gjelder (WCAG 2.4.6, 2.5.3). -->
  <Tekstomraade
    {id}
    etikett={vedPunktet ? SKJEMA.begrunnelse : p.navn}
    skjultTillegg={vedPunktet ? `, ${p.navn}` : undefined}
    underordnet
    valgfri={!kreves(p.punkt) && !kanStaa(p.punkt)}
    hjelp={kreves(p.punkt) ? begrunnelseKreves!.grunn : null}
    rader={2}
    bind:verdi={tekster.begrunnelser[p.punkt]}
    paakrevd={kreves(p.punkt)}
    feil={feil(id)}
    foran={vedPunktet ? [] : [`${uid}-begrunnelse-hjelp`]}
    etter={kanStaa(p.punkt) ? [`${uid}-begrunnelse-kreves`] : []}
  />
{/snippet}

{#snippet begrunnelse(punkt: string)}
  {@const p = feltene.find((felt) => felt.punkt === punkt)}
  {#if p && !lagtTil}
    {@render begrunnelsesfelt(p, true)}
  {/if}
{/snippet}

<Brevskjema
  id={`${uid}-tittel`}
  {tittel}
  {kjernesak}
  {u}
  avsender="BH"
  spor={[spor]}
  oppfolging={{
    linje: HODET.svar(kravbrevet, gjeldende),
    brev: kravbrevet,
  }}
  {onvedsiden}
  {lagtTil}
  avbrudd={onavbrudd ? { hva: 'svar', leggTil: onavbrudd } : null}
  part={kjernesak.part}
  {onendre}
  {flyt}
  mangler={alleMangler}
  manglerTittel={SKJEMA.mangler}
  ongaa={gaaTil}
  bind:oppsummering
  forkastTekst={SVARSKJEMA.forkastTekst}
  {onforkast}
  knapp={stopp === null ? knapp : null}
  {stoettekort}
  {handling}
>
  {#snippet panel()}
    <Kravpunkter
      punkter={panelet}
      merknad={!panelet.length
        ? HOVEDLINJER.tom
        : alternativer
          ? HOVEDLINJER.alternativer
          : undefined}
      aktiv={aktivt.punkt}
      venter={panelet.find((p) => p.venter)?.id ?? null}
      onpunkt={visPunkt}
      levende
    />
  {/snippet}
  {#snippet tidslinje()}<Tidslinje brev={sporbrev} {datoer} linjer={datolinjene2(u, spor, kjernesak.regler)} frister={[...kontraktsfristene, ...fristlinjene(u, spor)]} utfylt={lagtTil ? [] : [{ naar: dagensDato(), hva: 'Svaret sendes', kilde: 'I dag når du sender' }]} />{/snippet}

  {#if lagfeil}<Melding art="feil">{SKJEMA.lagfeil}</Melding>{/if}
  {#if stopp !== null}
    <div class="ikke-stoettet" role="note">
      <p>{stopp}</p>
    </div>
  {:else}
    {#if tidligereForhold}
      <p class="fast-punkt" id={forholdetId}>
        <strong>{overskrift(FORHOLDET) ?? tidligereForhold.navn}</strong>
        {#each tidligereForhold.linjer ?? [] as l, i (i)}<span>{l.tekst}</span>{/each}
      </p>
    {/if}
    {#if flatenVises}
      <SvaretUtenforLoesningen
        {u}
        {uid}
        {dokumenter}
        bind:svaret={svaretUtenfor}
        {feil}
        {idag}
        {onforholdet}
      />
    {/if}
    {@render spoersmaal(feil, begrunnelse, overskrift, plassIBrevet)}

    {#if kommandoLagtTil}
      <Lagttilmerknader
        {kjernesak}
        {u}
        {spor}
        kommando={kommandoLagtTil}
        vedlegg={vedleggLagtTil}
        innfelt
      />
    {:else}
      {#if felteneSist.length}
        <section class="begrunnelser" aria-labelledby={`${uid}-sp-begrunnelse`}>
          <h3 id={`${uid}-sp-begrunnelse`}>{SKJEMA.begrunnelse}</h3>
          <p class="dempet" id={`${uid}-begrunnelse-hjelp`}>{SKJEMA.begrunnelseHjelp}</p>
          {#each felteneSist as p (p.punkt)}
            {@render begrunnelsesfelt(p, false)}
          {/each}
        </section>
      {/if}
      <!-- Forbeholdet står alltid, så teksten ikke blir borte når brevet ikke kan lages. -->
      {#if forbeholdene}
        <Forbehold
          id={forbeholdetId}
          tittel={overskrift(FORBEHOLDET) ?? SKJEMA.forbehold}
          hjelp={SKJEMA.forbeholdHjelp}
        >
          {#snippet children(hjelpId)}{@render forbeholdene(hjelpId)}{/snippet}
        </Forbehold>
      {:else}
        <Forbehold
          id={forbeholdetId}
          tittel={overskrift(FORBEHOLDET) ?? SKJEMA.forbehold}
          hjelp={SKJEMA.forbeholdHjelp}
          foldet={forbeholdFoldet}
          skrevet={SKJEMA.skrevet}
          ikkeSkrevet={forbeholdUtenTekst}
          bind:aapen={forbeholdAapent}
          bind:verdi={tekster.forbehold}
        />
      {/if}
    {/if}
  {/if}
</Brevskjema>

<style>
  .fast-punkt {
    padding: var(--spacing-3) 0;
    border-bottom: var(--rule);
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-1) var(--spacing-2);
    color: var(--ink-3);
    font-size: 14px;
  }
  .begrunnelser {
    padding: var(--spacing-6) 0;
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
  h3 {
    font-size: 20px;
    font-weight: 700;
    color: var(--ink);
  }
  /* En melding om prøven, ikke en feil og ikke et utkast: blekk i kanten, ingen farge (#1391). */
  .ikke-stoettet {
    margin: var(--spacing-5) 0;
    padding: var(--spacing-4);
    border-left: 3px solid var(--ink);
    background: var(--surface-inset);
    color: var(--ink);
  }
  .dempet {
    color: var(--ink-3);
    font-size: 14px;
  }
</style>
