<!--
  Byggherrens svar på påberopelsen av forholdet og på et krav om vederlag eller frist, i skallet
  for brevskjemaene (`Brevskjema`, #1925, #2009, #2119): skjemaet vurderer,
  panelet viser hovedlinjene slik kjernen forhåndsviser svaret, og brevet viser alt (prinsipp 3).
  Spørsmålene er sporets egne. Svarskjemaet har brevet svaret gjelder, begrunnelsene, forbeholdet og
  veien til brevkontrollen, og skallet resten av rammen.

  Mens påberopelsen av forholdet ikke er besvart, spør skjemaet om byggherren alt har svart
  utenfor løsningen (`SvaretUtenforLoesningen`, OV-U45), og svaret står i kommandoen.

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
  import Knapp from './Knapp.svelte';
  import type { Mangel } from './mangler';
  import { sendeflyt } from './sendeflyt.svelte';
  import Tidslinje from './Tidslinje.svelte';
  import Tekstomraade from './Tekstomraade.svelte';
  import { brevene, datoerISporet } from './lesing';
  import {
    begrunnelsespunktene,
    kravbrevetI,
    panelpunktene,
    punktoverskriftene,
    utenNumrene,
    type Begrunnelsespunkt,
    type BegrunnelseISkjemaet,
    type Postvelger,
    type Skjemapunkt,
  } from './svarskjema';
  import { HOVEDLINJER, LEGG_TIL, SKJEMA, SVARSKJEMA, TIDLIGERE_SVAR } from './tekster';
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
    stillesFor,
    tomtSvar,
    verdien,
    type SvaretUtenfor,
  } from './svaretutenfor';
  import { dagensDato } from './tekster';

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
    skjemapunkter,
    onbrevkontroll,
    onforkast,
    onvedsiden,
    spoersmaal,
    stoettekort,
    lagtTil = null,
    onavbrudd,
    svarerPaa = null,
    onendre = () => {},
    onlagttil = () => {},
    tittel = SVARTITTEL[spor],
    forrigeSvar = null,
    forrigeMedEndringsordre = false,
    forbeholdene,
    egnePunkter = false,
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
      /** OV-U45: svaret på spørsmålet om svaret utenfor løsningen, som står med utkastet. */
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
        /** Overskriften i brevet, med nummeret, som gir brevets rekkefølge. */
        brevetsOverskrift: (punkt: string) => string | undefined,
      ]
    >;
    /** Et kort i høyre kolonne under panelet (`Brevskjema`). */
    stoettekort?: Snippet;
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
    /** Brevet med byggherrens forrige svar, når svaret er et nytt svar på kravet (HF-U29). */
    forrigeSvar?: Brevet | null;
    /** Det forrige svaret er en endringsordre, som også står som den ble sendt (T-4 i BF-08). */
    forrigeMedEndringsordre?: boolean;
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
  } = $props();
  const uid = $props.id();

  const alleBrev = $derived(brevene(u));
  const kravbrevet = $derived(svarerPaa ?? kravbrevetI(u, spor));
  // Svaret på gjeldende krav i sporet (system.md, «Det samme utenfor tråden»). Et svar på et varsel
  // og et svar lagt til oppgir brevet selv (`svarerPaa`), og står uten «gjeldende».
  const svarPaaGjeldendeKrav = $derived(
    !svarerPaa && u.spor[spor].gjeldendeKrav?.dokument === kravbrevet.id
  );
  const sporbrev = $derived(alleBrev.filter((b) => b.spor.includes(spor)));
  const datoer = $derived(datoerISporet(u, spor));

  // Nummeret og tittelen står i raden kjernen ville skrevet (LV-U44, LV-U27), og punktene i
  // brevet kjernen lager uten tekstene.
  // OV-U45: svaret på spørsmålet om svaret utenfor løsningen står i kommandoen, også i forhåndsvisningen.
  // Svaret står i utkastet, som tekstene, når BH går til brevkontrollen og tilbake.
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
  const spoersmaaletStilles = $derived(!lagtTil && stillesFor(u, utkast));
  const dokumenter = $derived(dokumentene(u));
  const verdiUtenfor = $derived(
    spoersmaaletStilles ? verdien(svaretUtenfor, dokumenter) : undefined
  );
  const manglerUtenfor = $derived(
    spoersmaaletStilles ? manglerI(svaretUtenfor, uid, dokumenter) : []
  );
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
  const overskrifteneIBrevet = $derived(
    punktoverskriftene((harTekst(medForbehold) ? medForbehold : brevMedTekst)?.avsnitt)
  );
  const overskriftene = $derived(utenNumrene(overskrifteneIBrevet));
  const overskrift = (punkt: string) => overskriftene.get(punkt);
  const brevetsOverskrift = (punkt: string) => overskrifteneIBrevet.get(punkt);
  const feltpunktene = $derived(
    panelpunktene(
      lagtTil || stopp !== null
        ? skjemapunkter
        : [
            ...skjemapunkter,
            {
              punkt: FORBEHOLDET,
              navn: SKJEMA.forbehold,
              linjer: [
                {
                  tekst: tekster.forbehold.trim()
                    ? SKJEMA.skrevet
                    : overskriftene.get(FORBEHOLDET)
                      ? SKJEMA.staarIBrevet
                      : SKJEMA.ikkeSkrevet,
                  lag: null,
                },
              ],
            },
          ],
      egnePunkter ? new Map() : overskriftene
    )
  );
  const tidligereForhold = $derived(skjemapunkter.find((p) => p.punkt === FORHOLDET));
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
        tittel: p.navn,
        status: [],
        linjer: p.linjer ?? [],
        venter: !!p.aktiv,
      };
    })
  );
  const aktivt = punktetISyne(() => panelet.filter((p) => p.lenke).map((p) => p.id));
  const feltene = $derived(
    brevMedTekst ? punktene : begrunnelserISkjemaet.filter((punkt) => punkt.besvart)
  );
  const vedSpoersmaalene = $derived(new Set(begrunnelserISkjemaet.map((p) => p.punkt)));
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
    // Ringen vises når fokus kommer fra lista, ikke ved et klikk i gruppen (review av #2205).
    gruppe.dataset.fraLista = '';
    gruppe.addEventListener('blur', () => delete gruppe.dataset.fraLista, { once: true });
    const seksjon = gruppe.closest('section[aria-labelledby]');
    if (!seksjon) return;
    const foersteValg = gruppe.querySelector('label') ?? gruppe;
    const avstand =
      foersteValg.getBoundingClientRect().bottom - seksjon.getBoundingClientRect().top;
    // Linja med sendeknappen ligger fast nederst på smal skjerm og dekker det som står under den.
    const linja = document.querySelector('.kompakt')?.getBoundingClientRect().height ?? 0;
    if (avstand < document.documentElement.clientHeight - linja) {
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
    bred: true,
  });
</script>

{#snippet kompaktLinje(knappen: Snippet, tilPanelet: () => void)}
  {@render knappen()}
  <Knapp onclick={tilPanelet}>{HOVEDLINJER.seHovedlinjene}</Knapp>
{/snippet}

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
  formdrakt
  id={`${uid}-tittel`}
  {tittel}
  {kjernesak}
  {u}
  avsender="BH"
  oppfolging={{
    tekst: SKJEMA.svarerPaa(kravbrevet, svarPaaGjeldendeKrav ? spor : undefined),
    brev: kravbrevet,
    forrige: forrigeSvar ? SKJEMA.forrigeSvar(forrigeSvar, forrigeMedEndringsordre) : undefined,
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
  skilt
  knapp={stopp === null ? knapp : null}
  kompakt={{ etikett: SVARSKJEMA.kompaktLinje, innhold: kompaktLinje }}
  {stoettekort}
>
  {#snippet panel(sendeknapp)}
    <Kravpunkter
      punkter={panelet}
      merknad={!panelet.length
        ? HOVEDLINJER.tom
        : alternativer
          ? HOVEDLINJER.alternativer
          : undefined}
      aktiv={aktivt.punkt}
      venter={panelet.find((p) => p.venter)?.id ?? null}
      handling={sendeknapp}
      levende
    />
  {/snippet}
  {#snippet tidslinje()}<Tidslinje brev={sporbrev} {datoer} />{/snippet}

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
    {#if spoersmaaletStilles}
      <SvaretUtenforLoesningen {u} {uid} {dokumenter} bind:svaret={svaretUtenfor} {feil} {idag} />
    {/if}
    {@render spoersmaal(feil, begrunnelse, overskrift, brevetsOverskrift)}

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
          bind:verdi={tekster.forbehold}
        />
      {/if}
    {/if}
  {/if}
</Brevskjema>

<style>
  .fast-punkt {
    padding: var(--spacing-3) var(--seksjon-kant, var(--spacing-6));
    border-bottom: var(--rule);
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-1) var(--spacing-2);
    color: var(--ink-3);
    font-size: 14px;
  }
  .begrunnelser {
    padding: var(--seksjon-luft, var(--spacing-5) var(--spacing-6));
    display: flex;
    flex-direction: column;
    gap: var(--spacing-3);
  }
  h3 {
    font-size: var(--seksjon-tittel, 16px);
    font-weight: var(--seksjon-vekt, 600);
    color: var(--ink);
  }
  /* En melding om prøven, ikke en feil og ikke et utkast: blekk i kanten, ingen farge (#1391). */
  .ikke-stoettet {
    margin: var(--spacing-5) var(--seksjon-kant, var(--spacing-6));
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
