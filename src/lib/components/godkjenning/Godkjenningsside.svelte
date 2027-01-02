<!--
  Siden der godkjenneren leser svaret slik det blir sendt, bekrefter fullmakten og godkjenner eller
  returnerer det (BF-56). De andre på byggherrens side leser det samme her, uten å kunne godkjenne
  eller returnere (GFK-U48). Godkjenneren ser brevet kjernen lager for svaret nå, med begge
  underskriverne, og serveren avviser et annet enn det hen har sett (LV-U2). De andre ser brevet som ble
  lagt fram, og det gjør også godkjenneren når svaret ikke kan sendes.
-->
<script lang="ts">
  import { ChevronLeft, ChevronRight, Send } from 'lucide-svelte';
  import { untrack } from 'svelte';
  import { resolve } from '$app/paths';
  import {
    erRegelavvisning,
    feilkoden,
    godkjennBrevet,
    hentPakken,
    returnerBrevet,
    type Fullmakt,
    type Pakkesvar,
    type Returgrunn,
  } from '#lib/api/godkjenning.ts';
  import { ApiError, teamhindring } from '#lib/api/client.ts';
  import { erUsikkertUtfall, nyKommandoId } from '#lib/api/kjerne.ts';
  import Topplinje from '#lib/components/toppen/Topplinje.svelte';
  import {
    hentTilGodkjenning,
    tilGodkjenning,
  } from '#lib/components/toppen/tilgodkjenning.svelte.ts';
  import Brev from '#lib/components/varden/Brev.svelte';
  import Brevpanel from '#lib/components/varden/Brevpanel.svelte';
  import Knapp from '#lib/components/varden/Knapp.svelte';
  import Lastefeil from '#lib/components/varden/Lastefeil.svelte';
  import Linjefelt from '#lib/components/varden/Linjefelt.svelte';
  import Melding from '#lib/components/varden/Melding.svelte';
  import Tilbakelenke from '#lib/components/varden/Tilbakelenke.svelte';
  import { fokuser } from '#lib/components/varden/mangler.ts';
  import { bliMensDetSendes } from '#lib/components/varden/sendingigang.svelte.ts';
  import { svarvirkninger } from '#lib/components/varden/svarvirkninger.ts';
  import {
    brevene,
    sendtBrevhode,
    underOverskriften,
    type Brevet,
  } from '#lib/components/varden/lesing.ts';
  import {
    BREVKONTROLL,
    brevrefStor,
    brevtittel,
    dato,
    GODKJENNINGEN as T,
    MOTTATT,
    SAKEN,
  } from '#lib/components/varden/tekster/index.ts';
  import { brevAvFeltene, brevfeltene, harTekst } from '#lib/kjernesak/brevtekst.ts';
  import { sakensKode } from '#lib/kjernesak/endringsordre.ts';
  import { sendefrist } from '#lib/kjernesak/forsoek.ts';
  import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import Brevlisten from './Brevlisten.svelte';
  import Fullmaktsdel from './Fullmaktsdel.svelte';
  import Returskjema from './Returskjema.svelte';
  import Stans from './Stans.svelte';
  import { brevvalget, type Besvart } from './brevene.ts';
  import { endretFra, fullmaktsord, fullmaktsvisning } from './fullmakten.ts';
  import { svaretNaa, type Brevdel, type Tekstendring } from './svaretnaa.ts';
  import { brevlenken } from './lenken.ts';

  let {
    kjernesak,
    prosjektId,
    pakkeId,
    prosjekt = null,
    bruker = null,
  }: {
    kjernesak: Kjernesakkontekst;
    prosjektId: string;
    pakkeId: string;
    prosjekt?: { navn: string; href?: string | null } | null;
    bruker?: { name?: string } | null;
  } = $props();
  const uid = $props.id();
  const sakId = $derived(kjernesak.sakId);

  let pakken = $state.raw<Pakkesvar | null>(null);
  let lastefeil = $state<unknown>(null);
  /** Det godkjenneren gjorde her, også når pakken ikke kan leses på nytt etterpå. */
  let gjort = $state.raw<
    | { art: 'sendt'; fullmakt: Fullmakt; brevId: string }
    | { art: 'returnert'; grunn: Returgrunn }
    | null
  >(null);
  let ukjentUtfall = $state(false);
  let sender = $state(false);
  /** Det godkjente brevet sendes. Godkjenneren blir der til serveren har svart (8 A i #3670). */
  let brevetSendes = $state(false);
  bliMensDetSendes(() => brevetSendes);
  let kontrollerer = $state(false);
  /** Meldingen ved knappen etter et forsøk som ikke ble lagret. */
  let feil = $state<string | null>(null);
  /** Det som ble endret mens godkjenneren leste, over brevet. */
  let beskjed = $state<string | null>(null);
  let foer = $state<string | null>(null);

  let her = $state.raw<'brevet' | 'alle' | Brevet>('brevet');
  let returnerer = $state(false);
  let grunn = $state<Returgrunn | null>(null);
  let kommentar = $state('');
  let returfeil = $state<string | null>(null);

  let stilling = $state('');
  let bekreftet = $state(false);
  let manglerBekreftelse = $state(false);

  let avkrysning = $state<HTMLInputElement | null>(null);
  let overskrift = $state<HTMLElement | null>(null);
  let fullmaktsdelen = $state<HTMLElement | null>(null);
  let resten = $state(0);

  const godkjenning = $derived(pakken?.godkjenning ?? null);
  const saksbehandler = $derived(godkjenning?.saksbehandler ?? '');
  const u = $derived(kjernesak.utledning);
  /** En annen enn godkjenneren leser brevet. Serveren avviser at hen godkjenner eller returnerer. */
  const leser = $derived(!!godkjenning && !godkjenning.handling && !godkjenning.venter_paa_deg);
  /** Brevet som blir sendt, laget av kjernen i saken slik den er nå. */
  const naa = $derived(
    godkjenning && !godkjenning.handling
      ? kjernesak.tilGodkjenning(godkjenning.kommando, {
          utarbeidetAv: godkjenning.utarbeidet_av,
          stilling: stilling.trim() || null,
          ...(leser ? { godkjenner: godkjenning.godkjenner } : {}),
        })
      : null
  );
  const lagtFram = $derived(godkjenning?.brev ? brevAvFeltene(godkjenning.brev) : null);
  const svaret = $derived(godkjenning ? svaretNaa(godkjenning, naa) : null);
  const hindring = $derived(svaret?.hindring ?? null);
  /** Hvorfor brevet ikke kan sendes, og hva brukeren kan gjøre. Brevet står på siden likevel (GFK-U48). */
  const sperre = $derived.by((): { tittel: string; tekst: string[] } | null => {
    if (!godkjenning || godkjenning.handling) return null;
    if (!leser && !kjernesak.kontraktAktiv) return { tittel: T.inaktiv, tekst: [T.inaktivGrunn] };
    if (hindring)
      return {
        tittel: T.endretSak,
        tekst: [
          `${hindring} ${T.brevetErIkkeSendt}`,
          svaret?.bortfalt
            ? leser
              ? T.taTilbakeBortfalt
              : T.endretSakBortfalt(saksbehandler)
            : leser
              ? T.taTilbakeOgSeOver
              : T.endretSakMaa(saksbehandler),
        ],
      };
    return null;
  });
  const brevet = $derived(leser || sperre ? lagtFram : naa);
  const tekstendring = $derived(sperre ? null : (svaret?.tekstendring ?? null));
  /** Et annet brev er sendt siden brevet ble lagt fram (GFK-U40). */
  const nyttNummer = $derived(
    !sperre && harTekst(naa) && !!lagtFram && naa.merking !== lagtFram.merking
      ? `${T.nyttNummer(naa.brevnummer)}${tekstendring ? '' : ` ${T.sammeTekst}${leser ? ` ${T.somLagtFram}` : ''}`}`
      : null
  );
  const valget = $derived(u && godkjenning ? brevvalget(u, godkjenning.kommando) : null);
  function besvart({ brev, hva }: Besvart): string {
    if (brev.nummer === null) return brevrefStor(brev);
    if (hva === 'kravet') return T.kravetIBrev(brev.nummer);
    return (hva === 'varselet' ? T.varseletIBrev : T.paaberopelsenIBrev)(brev.nummer);
  }
  const alleBrevene = $derived(u ? brevene(u) : []);
  const fristnavn = (id: number | null) =>
    kjernesak.kontraktsfrister?.find((f) => f.fristId === id)?.navn ?? null;
  const fullmakten = $derived(
    godkjenning
      ? fullmaktsvisning(
          godkjenning.verdi,
          godkjenning.kommando,
          fristnavn,
          leser || sperre ? 'saksbehandleren' : 'godkjenneren'
        )
      : null
  );
  /** Fullmakten godkjenneren bekreftet, når godkjenningen ble avvist og brevet krever en annen nå. */
  const avvistMed = $derived(
    foer && fullmakten && foer !== fullmaktsord(fullmakten.fullmakt) ? foer : null
  );
  /** Fullmakten før endringen. Den godkjenneren bekreftet, går foran den fra da brevet ble lagt fram. */
  const endret = $derived(avvistMed ?? (godkjenning ? endretFra(godkjenning) : null));
  /** ID-en til overskriften i den første delen av panelet. */
  const foersteOverskrift = $derived(
    `${uid}-${sperre ? 'sperre' : tekstendring ? 'tekst' : endret ? 'fullmakt' : 'om'}`
  );
  /** Det første standpunktet i brevet, med brevets egne ord. */
  const standpunktet = $derived(
    harTekst(brevet)
      ? brevet.avsnitt
          .flatMap(underOverskriften)
          .map((t) => /(?:^|\. )(Byggherren .*)$/s.exec(t)?.[1])
          .find((t) => t !== undefined)
      : undefined
  );
  const virkninger = $derived(
    godkjenning && !godkjenning.handling ? svarvirkninger(kjernesak, godkjenning.kommando) : []
  );
  const mottaker = $derived(
    kjernesak.sak?.merking?.brevhode?.mottaker.organisasjon ?? 'totalentreprenøren'
  );
  const tittel = $derived(kjernesak.saksbilde?.tittel ?? null);
  const sakskode = $derived(kjernesak.sak?.sakskode ? sakensKode(kjernesak.sak.sakskode) : null);

  const koen = $derived(tilGodkjenning.koen?.godkjenninger ?? []);
  const plassen = $derived(koen.findIndex((b) => b.pakke_id === pakkeId));
  const nesteBrev = $derived(koen.find((b) => b.pakke_id !== pakkeId));
  const saken = $derived(resolve('/[prosjektId]/[sakId]', { prosjektId, sakId }));

  async function last(): Promise<boolean> {
    lastefeil = null;
    try {
      const [lest] = await Promise.all([hentPakken(prosjektId, sakId, pakkeId), kjernesak.last()]);
      const foerste = pakken === null;
      pakken = lest;
      if (foerste) stilling = lest.godkjenning.stilling ?? '';
      return true;
    } catch (e) {
      lastefeil = e;
      return false;
    }
  }
  $effect(() => {
    untrack(() => void last());
  });

  /** Det som står på siden, er erstattet, så fokus går til den nye overskriften. */
  const visNytt = () => fokuser(() => overskrift);

  const visBeskjeden = () => fokuser(() => document.getElementById(`${uid}-beskjed`));

  async function godkjenn() {
    if (!godkjenning || !fullmakten || !harTekst(brevet) || sender) return;
    if (!bekreftet) {
      manglerBekreftelse = true;
      await fokuser(() => avkrysning);
      return;
    }
    const bekreftetFullmakt = fullmakten.fullmakt;
    sender = brevetSendes = true;
    const avbrudd = new AbortController();
    feil = beskjed = null;
    try {
      const { event_id, fullmakt } = await sendefrist(avbrudd)(
        godkjennBrevet(
          prosjektId,
          sakId,
          pakkeId,
          {
            kommando_id: nyKommandoId(),
            brev: $state.snapshot(brevfeltene(brevet)) as ReturnType<typeof brevfeltene>,
            fullmakt: bekreftetFullmakt,
            stilling: stilling.trim() || null,
          },
          avbrudd.signal
        )
      ).finally(() => (brevetSendes = false));
      gjort = { art: 'sendt', fullmakt, brevId: event_id };
      ukjentUtfall = false;
      void hentTilGodkjenning();
      await kjernesak.last();
      await visNytt();
    } catch (e) {
      await etterAvvisningen(e, bekreftetFullmakt);
    } finally {
      sender = false;
    }
  }

  async function etterAvvisningen(e: unknown, bekreftetFullmakt: Fullmakt) {
    if (erUsikkertUtfall(e)) {
      ukjentUtfall = true;
      return visNytt();
    }
    const kode = feilkoden(e);
    if (kode === 'FULLMAKTEN_ER_ENDRET') {
      // Før lesingen, så den gamle bekreftelsen ikke står når lesingen feiler og prøves på nytt.
      bekreftet = false;
      foer = fullmaktsord(bekreftetFullmakt);
      if (await last()) {
        // Er verdien tilbake på den bekreftede, står avvisningen ved knappen i stedet for ved beløpet.
        if (!avvistMed) feil = (e as ApiError).message;
        await fokuser(() => fullmaktsdelen);
      }
      return;
    }
    if (kode === 'ANNEN_BREVTEKST' || kode === 'LOEPENUMMER_TATT') {
      bekreftet = false;
      beskjed = T.lagetPaaNytt;
      if (await last()) await visBeskjeden();
      return;
    }
    if (e instanceof ApiError && [403, 404, 409].includes(e.status)) {
      stanset = e;
      void hentTilGodkjenning();
      if (await last()) await visNytt();
      return;
    }
    // Kjernen avviste svaret, fordi saken er endret mens godkjenneren leste.
    if (erRegelavvisning(e) && (await last())) {
      bekreftet = false;
      if (sperre || stansen) return visNytt();
    }
    feil = teamhindring(e) ?? (e instanceof ApiError ? e.message : null) ?? SAKEN.lastefeilBeklager;
  }
  /** Avvisningen som gjør at brevet ikke kan godkjennes, når pakken ikke selv sier det. */
  let stanset = $state.raw<unknown>(null);
  let stansetRetur = $state(false);

  async function kontroller() {
    kontrollerer = true;
    feil = null;
    const lest = await last();
    kontrollerer = false;
    if (!lest) {
      lastefeil = null;
      feil = T.kunneIkkeKontrollere;
      return;
    }
    ukjentUtfall = false;
    bekreftet = false;
    void hentTilGodkjenning();
    if (godkjenning?.handling === null && !sperre) beskjed = T.kontrollertIkkeSendt;
    await (beskjed && tilBehandling ? visBeskjeden() : visNytt());
  }

  async function returner(valgt: Returgrunn, tekst: string | null) {
    if (sender) return;
    sender = true;
    returfeil = null;
    try {
      await returnerBrevet(prosjektId, sakId, pakkeId, { grunn: valgt, kommentar: tekst });
      gjort = { art: 'returnert', grunn: valgt };
      void hentTilGodkjenning();
      await visNytt();
    } catch (e) {
      if (erUsikkertUtfall(e)) returfeil = T.returUkjent;
      else if (e instanceof ApiError && [403, 404, 409].includes(e.status)) {
        stanset = e;
        stansetRetur = true;
        void hentTilGodkjenning();
        returnerer = false;
        if (await last()) await visNytt();
      } else returfeil = `${T.ikkeReturnert} ${e instanceof ApiError ? e.message : ''}`.trim();
    } finally {
      sender = false;
    }
  }

  async function aapneReturen(utenFullmakt = false) {
    if (brevetSendes) return;
    if (utenFullmakt) grunn = 'fullmakt';
    returfeil = null;
    her = 'brevet';
    returnerer = true;
    await fokuser(() => document.querySelector<HTMLElement>(`#${CSS.escape(uid)}-panel h2`));
  }
  async function avbrytReturen() {
    returnerer = false;
    grunn = null;
    await fokuser(() => document.getElementById(foersteOverskrift));
  }

  async function vis(hva: typeof her) {
    if (brevetSendes) return;
    her = hva;
    await fokuser(() =>
      hva === 'brevet'
        ? (document.getElementById(foersteOverskrift) ??
          document.querySelector<HTMLElement>(`#${CSS.escape(uid)}-panel h2`))
        : document.getElementById(`${uid}-ikke-dette`)
    );
  }

  /** Teksten når brevet ikke kan vises til godkjenning. */
  const stansen = $derived.by((): { tittel: string; tekst: string[]; saken?: boolean } | null => {
    if (!godkjenning) return null;
    const h = godkjenning.handling;
    if (h?.handling === 'godkjent')
      return {
        tittel: T.brevetErSendt,
        tekst: [T.godkjenteDa(h.av, h.tidspunkt)],
        saken: true,
      };
    if (h?.handling === 'returnert')
      return {
        tittel: T.returnertTil(saksbehandler),
        tekst: [
          T.returnerteDa(h.av, h.tidspunkt),
          T.ingentingErSendt,
          ...(h.kommentar ? [T.skrev(h.av, h.kommentar)] : []),
        ],
        saken: true,
      };
    if (h?.handling === 'trukket')
      return {
        tittel: T.ikkeLenger,
        tekst: [T.tokTilbake(h.av, h.tidspunkt), T.trengerIkke],
        saken: true,
      };
    if (feilkoden(stanset) === 'IKKE_LENGER_GODKJENNER') return UTEN_TILGANG;
    if (stanset && !sperre)
      return {
        tittel: stansetRetur ? T.ikkeReturnertTittel : T.ikkeSendtTittel,
        tekst: [(stanset as ApiError).message],
        saken: true,
      };
    return null;
  });
  const UTEN_TILGANG = {
    tittel: T.kanIkkeAapne,
    tekst: [T.kanIkkeAapneGrunn, T.kanIkkeAapneFeil],
  };
  const lastestans = $derived.by(() => {
    if (!(lastefeil instanceof ApiError)) return null;
    if (lastefeil.status === 404) return { tittel: T.ikkeHosDeg, tekst: [T.finnesIkke] };
    return lastefeil.status === 403 ? UTEN_TILGANG : null;
  });
  /** Brevet og knappene står på siden. Kortene har selv lenken til saken. */
  const tilBehandling = $derived(
    !gjort && !ukjentUtfall && !lastefeil && !stansen && harTekst(brevet)
  );
  const sendtBrev = $derived.by(() => {
    const g = gjort;
    return g?.art === 'sendt' ? alleBrevene.find((b) => b.id === g.brevId) : undefined;
  });
</script>

{#snippet veiene(tilSaken: boolean)}
  {#if gjort && nesteBrev}
    <Knapp variant="primaer" href={resolve(...brevlenken(nesteBrev))}>{T.lesNeste}</Knapp>
    <Knapp variant="lenke" href={resolve('/godkjenninger')}
      >{T.seBreveneSomVenter} ({koen.filter((b) => b.pakke_id !== pakkeId).length})</Knapp
    >
  {:else}
    {#if nesteBrev}<Knapp variant="primaer" href={resolve('/godkjenninger')}
        >{T.seBreveneSomVenter}</Knapp
      >{/if}
    {#if tilSaken}<Knapp href={saken}>{T.aapneSaken}</Knapp>{/if}
  {/if}
{/snippet}

{#snippet stansekort(s: { tittel: string; tekst: string[]; saken?: boolean })}
  <Stans tittel={s.tittel} tekst={s.tekst} bind:overskrift>{@render veiene(!!s.saken)}</Stans>
{/snippet}

{#snippet pil(b: (typeof koen)[number] | undefined, navn: string, Ikon: typeof ChevronLeft)}
  {#if b}<a class="pil" href={resolve(...brevlenken(b))} aria-label={navn} title={navn}
      ><Ikon size={18} aria-hidden="true" /></a
    >{:else}<span class="pil av" aria-hidden="true"><Ikon size={18} /></span>{/if}
{/snippet}

{#snippet ikkeDette(tittel: string, tekst: string)}
  <section class="panel ikke-dette">
    <h2 id={`${uid}-ikke-dette`} tabindex="-1">{tittel}</h2>
    <p class="dempet">{tekst}</p>
    <Knapp onclick={() => vis('brevet')}>{T.tilbakeTilBrevet}</Knapp>
  </section>
{/snippet}

{#snippet venterPaa()}
  {#if leser && godkjenning}<p class="venter">{T.venterPaa(godkjenning.godkjenner)}</p>{/if}
{/snippet}

{#snippet omBrevet()}
  {#if godkjenning && valget}
    <h2 id={`${uid}-om`} tabindex="-1">{T.omBrevet}</h2>
    {#if !endret}{@render venterPaa()}{/if}
    {#if standpunktet}<p>{standpunktet}</p>{/if}
    <dl>
      <dt>{T.lagtFramAv}</dt>
      <dd>{T.lagtFram(saksbehandler, godkjenning.lagt_fram)}</dd>
      {#if valget.svarerPaa.length}
        <dt>{T.svarerPaa}</dt>
        {#each valget.svarerPaa as s (s.brev.id)}
          <dd>{besvart(s)}, {dato(s.brev.sendt ?? s.brev.registrert)}</dd>
        {/each}
      {/if}
      <dt>{T.mottaker}</dt>
      <dd>{mottaker}</dd>
    </dl>
  {/if}
{/snippet}

{#snippet brevdelene(tittel: string, deler: Brevdel[], ingen: string)}
  <h3>{tittel}</h3>
  {#each deler as d, i (i)}
    <div class="brevdel">
      {#if d.etikett}<p class="dempet">{d.etikett}</p>{/if}
      {#if d.tekst}<p>{d.tekst}</p>{/if}
    </div>
  {:else}<p class="dempet">{ingen}</p>{/each}
{/snippet}

{#snippet omEndringen(e: Tekstendring)}
  <h2 id={`${uid}-tekst`} tabindex="-1">{T.endretIBrevet}</h2>
  <p>{T.endretIBrevetGrunn(saksbehandler)} {leser ? T.somLagtFram : T.lesFoerDuGodkjenner}</p>
  <div class="endringen">
    {@render brevdelene(T.tekstenFoer, e.foer, T.nyttAvsnitt)}
    {@render brevdelene(T.tekstenNaa, e.naa, T.tattUt)}
  </div>
{/snippet}

{#snippet omFullmakten()}
  {#if fullmakten}
    <Fullmaktsdel
      id={`${uid}-fullmakt`}
      visning={fullmakten}
      foer={endret}
      avvist={!!avvistMed}
      bind:overskrift={fullmaktsdelen}
    />
    {#if endret}{@render venterPaa()}{/if}
    {#if !leser && !sperre}
      <p class="uten">
        <Knapp
          variant="lenke"
          kompakt
          aria-disabled={brevetSendes ? 'true' : undefined}
          onclick={() => aapneReturen(true)}>{T.returnerUtenFullmakt}</Knapp
        >
      </p>
    {/if}
  {/if}
{/snippet}

<svelte:head><title>{[tittel, T.tittel, 'Termino'].filter(Boolean).join(' – ')}</title></svelte:head
>

<div class="termino side">
  <Topplinje {bruker} {prosjekt} />
  <header class="saksrad">
    {#if leser}
      <Tilbakelenke href={saken}>{BREVKONTROLL.tilbake(MOTTATT.saken)}</Tilbakelenke>
    {:else}
      <Tilbakelenke href={resolve('/godkjenninger')}>{T.tittel}</Tilbakelenke>
    {/if}
    {#if tittel}
      <div class="saken">
        {#if sakskode}<span class="kode">{sakskode}</span>{/if}
        <h1>{tittel}</h1>
      </div>
      {#if tilBehandling && !leser && !sperre}<Knapp variant="lenke" dempet iFlukt href={saken}
          >{T.aapneSaken}</Knapp
        >{/if}
    {/if}
    {#if !gjort && koen.length > 1 && plassen >= 0}
      <nav class="bla" aria-label={T.tittel}>
        {@render pil(koen[plassen - 1], T.forrige, ChevronLeft)}
        <span>{T.plass(plassen + 1, koen.length)}</span>
        {@render pil(koen[plassen + 1], T.neste, ChevronRight)}
      </nav>
    {/if}
  </header>

  <main>
    {#if gjort?.art === 'sendt'}
      <div class="to">
        <section class="panel kvittering">
          <h2 tabindex="-1" bind:this={overskrift}>{T.sendtTil(mottaker)}</h2>
          {#if sendtBrev}<p>{brevrefStor(sendtBrev)}</p>{/if}
          <p>
            {T.duGodkjente(
              gjort.fullmakt.art === 'ubegrenset'
                ? T.medUbegrenset
                : gjort.fullmakt.beloep === 0
                  ? ''
                  : T.medFullmakt(fullmaktsord(gjort.fullmakt))
            )}
          </p>
          <div class="knapper">{@render veiene(true)}</div>
        </section>
        <div class="ark">
          {#if sendtBrev?.avsnitt}
            <Brev
              avsender={sendtBrev.avsender}
              brevhode={sendtBrevhode(sendtBrev, kjernesak.journal)}
              merking={sendtBrev.merking}
              deresRef={sendtBrev.deresRef}
              blankettramme={sendtBrev.blankettramme}
              rammetekst={sendtBrev.rammetekst}
              dato={dato(sendtBrev.registrert)}
              tittel={brevtittel(sendtBrev)}
              avsnitt={sendtBrev.avsnitt}
            />
          {/if}
        </div>
      </div>
    {:else if gjort}
      <Stans
        tittel={T.returnertTil(saksbehandler)}
        tekst={[
          T.ingentingErSendt,
          gjort.grunn === 'fullmakt' ? T.maaVelge(saksbehandler) : T.maaRette(saksbehandler),
        ]}
        bind:overskrift>{@render veiene(true)}</Stans
      >
    {:else if ukjentUtfall}
      <Stans tittel={T.vetIkke} tekst={[T.avbrutt, T.kontrollerFoerst]} bind:overskrift>
        <Knapp variant="primaer" opptatt={kontrollerer} onclick={kontroller}
          >{kontrollerer ? T.kontrollerer : T.kontroller}</Knapp
        >
        {#if feil && !kontrollerer}<Melding art="feil"><p>{feil}</p></Melding>{/if}
      </Stans>
    {:else if lastestans}
      {@render stansekort(lastestans)}
    {:else if lastefeil || (pakken && kjernesak.lasteutfall)}
      <Lastefeil
        tittel={SAKEN.lastefeil}
        forklaring={teamhindring(lastefeil) ?? SAKEN.lastefeilBeklager}
        onproevIgjen={last}
      />
    {:else if !pakken || !kjernesak.sak}
      <p class="laster" role="status">{T.laster}</p>
    {:else if stansen}
      {@render stansekort(stansen)}
    {:else if godkjenning && fullmakten && valget && !harTekst(brevet)}
      <Stans tittel={T.kanIkkeVises} tekst={[SAKEN.lastefeilBeklager]}>{@render veiene(true)}</Stans
      >
    {:else if godkjenning && fullmakten && valget && harTekst(brevet)}
      {#if beskjed}<div class="beskjed" id={`${uid}-beskjed`} tabindex="-1">
          <Melding art="info" ikon><p>{beskjed}</p></Melding>
        </div>{/if}
      {#if nyttNummer}<div class="beskjed">
          <Melding art="info" ikon><p>{nyttNummer}</p></Melding>
        </div>{/if}
      {#if alleBrevene.length}
        <nav class="bryter" aria-label={T.brevene}>
          <button
            type="button"
            aria-current={her === 'brevet' ? 'true' : undefined}
            aria-disabled={brevetSendes ? 'true' : undefined}
            onclick={() => vis('brevet')}>{T.brevetTilGodkjenning}</button
          >
          {#each valget.svarerPaa as s (s.brev.id)}
            <button
              type="button"
              aria-current={typeof her === 'object' && her.id === s.brev.id ? 'true' : undefined}
              aria-disabled={brevetSendes ? 'true' : undefined}
              onclick={() => vis(s.brev)}>{besvart(s)}</button
            >
          {/each}
          {#if alleBrevene.length > 1}
            {@const annet =
              typeof her === 'object' && !valget.svarerPaa.some((s) => s.brev === her)}
            <button
              type="button"
              aria-current={her === 'alle' || annet ? 'true' : undefined}
              aria-disabled={brevetSendes ? 'true' : undefined}
              onclick={() => vis('alle')}>{T.alleBrevene(alleBrevene.length)}</button
            >
          {/if}
        </nav>
      {/if}

      <div class="to" style:--panelhoeyde={`${resten}px`}>
        {#if her === 'alle'}
          {@render ikkeDette(T.breveneISaken, leser ? T.breveneErSendtHosAnnen : T.breveneErSendt)}
          <div class="ark">
            <Brevlisten sammeKrav={valget.sammeKrav} andre={valget.andre} onles={vis} />
          </div>
        {:else if typeof her === 'object'}
          {@render ikkeDette(
            T.sendtTidligere(her),
            (leser ? T.sendtAvHosAnnen : T.sendtAv)(her.avsender, her.sendt ?? her.registrert)
          )}
          <div class="ark">
            <Brevpanel
              brev={her}
              journal={kjernesak.journal}
              lesbare={alleBrevene}
              onles={(id) => {
                const valgt = alleBrevene.find((b) => b.id === id);
                if (valgt) her = valgt;
              }}
              hentPdf={kjernesak.hentPdf}
            />
          </div>
        {:else}
          {#if !returnerer}
            <section class="panel om" aria-labelledby={foersteOverskrift}>
              {#if sperre}
                <h2 id={`${uid}-sperre`} tabindex="-1" bind:this={overskrift}>{sperre.tittel}</h2>
                {#each sperre.tekst as t, i (i)}<p>{t}</p>{/each}
                <div class="knapper">{@render veiene(true)}</div>
              {:else if tekstendring}{@render omEndringen(tekstendring)}
              {:else if endret}{@render omFullmakten()}{:else}{@render omBrevet()}{/if}
            </section>
          {/if}
          <div class="ark">
            <Brev
              avsender="BH"
              brevhode={brevet.brevhode}
              merking={brevet.merking}
              deresRef={brevet.deresRef}
              blankettramme={brevet.blankettramme}
              rammetekst={brevet.rammetekst}
              dato=""
              tittel={brevet.brevtittel ?? ''}
              avsnitt={brevet.avsnitt}
              tilGodkjenning
            />
          </div>
          {#if returnerer}
            <div id={`${uid}-panel`} class="returen">
              <Returskjema
                {saksbehandler}
                bind:grunn
                bind:kommentar
                {sender}
                feil={returfeil}
                onreturner={returner}
                onavbryt={avbrytReturen}
              />
            </div>
          {:else}
            <div class="panel resten" bind:offsetHeight={resten}>
              {#if endret || sperre || tekstendring}<section>{@render omBrevet()}</section>{/if}
              {#if godkjenning.kommentar}
                <section>
                  <h2>{T.kommentarFra(saksbehandler)}</h2>
                  <p class="kommentar">{godkjenning.kommentar}</p>
                </section>
              {/if}
              {#if !endret || sperre || tekstendring}<section>
                  {@render omFullmakten()}
                </section>{/if}
              {#if !leser && !sperre}
                <section>
                  <h2>{T.naarDuGodkjenner}</h2>
                  <div class="virkninger">
                    {#each T.virkninger(harTekst(naa) ? naa.brevnummer : null, mottaker, saksbehandler, !!godkjenning.kommentar) as v, i (i)}
                      <p>{v}</p>
                    {/each}
                  </div>
                </section>
                {#if virkninger.length}
                  <section>
                    <h2>{T.naarBrevetErSendt}</h2>
                    <div class="virkninger">
                      {#each virkninger as v, i (i)}<p>{v}</p>{/each}
                    </div>
                  </section>
                {/if}
                <section class="send">
                  <Linjefelt
                    id={`${uid}-stilling`}
                    etikett={T.stilling}
                    hjelp={T.stillingHjelp}
                    bredde="tekst"
                    valgfri
                    inaktiv={sender}
                    bind:verdi={stilling}
                  />
                  <label class="avkryss" class:ugyldig={manglerBekreftelse && !bekreftet}>
                    <input
                      type="checkbox"
                      bind:checked={bekreftet}
                      bind:this={avkrysning}
                      aria-invalid={manglerBekreftelse && !bekreftet ? 'true' : undefined}
                      aria-describedby={manglerBekreftelse && !bekreftet
                        ? `${uid}-bekreft`
                        : undefined}
                    />
                    <span>{fullmakten.bekreftelse}</span>
                  </label>
                  {#if manglerBekreftelse && !bekreftet}
                    <p id={`${uid}-bekreft`} class="feilmelding">{T.manglerBekreftelse}</p>
                  {/if}
                  <p class="visually-hidden" role="status">{sender ? T.sender : ''}</p>
                  <Knapp variant="primaer" opptatt={sender} onclick={godkjenn}>
                    <Send size={16} aria-hidden="true" />
                    {sender ? T.sender : T.godkjenn}
                  </Knapp>
                  {#if feil && !sender}
                    <Melding art="feil"
                      ><strong>{T.ikkeSendt}</strong>
                      <p>{feil}</p></Melding
                    >
                  {/if}
                  {#if !sender}
                    <Knapp variant="lenke" onclick={() => aapneReturen()}
                      >{T.returnerTil(saksbehandler)}</Knapp
                    >
                  {/if}
                </section>
              {/if}
            </div>
          {/if}
        {/if}
      </div>
    {/if}
  </main>
</div>

<style>
  .side {
    --kant: max(
      clamp(16px, 4vw, 72px),
      calc((100% - var(--varden-ark) - var(--varden-sporrom) - var(--varden-panelbredde)) / 2)
    );
    --topplinje-kant: var(--kant);
    min-height: 100dvh;
    background: var(--canvas);
    color: var(--ink);
    font-family: var(--font-sans);
    font-size: 14px;
    line-height: 1.5;
    font-variant-numeric: tabular-nums;
  }
  .saksrad {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 var(--spacing-6);
    min-height: 56px;
    padding: 2px var(--kant);
    border-bottom: var(--rule);
    background: var(--surface);
  }
  .saken {
    display: flex;
    flex: 1;
    align-items: baseline;
    gap: var(--spacing-2);
    min-width: 0;
  }
  .kode {
    flex: none;
    color: var(--ink-3);
    font-weight: 500;
  }
  h1 {
    min-width: 0;
    font-size: 16px;
    font-weight: 600;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }
  .bla {
    display: flex;
    align-items: center;
    color: var(--ink-3);
  }
  .pil {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    color: var(--ink);
  }
  a.pil:hover {
    color: var(--brand);
  }
  .pil.av {
    color: var(--rule-strong-color);
  }
  .pil:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: -4px;
  }
  main {
    padding: var(--spacing-8) var(--kant) 64px;
    --meldingsflate: var(--surface);
  }
  .laster {
    color: var(--ink-3);
  }
  .beskjed {
    max-width: var(--varden-ark);
    margin-bottom: var(--spacing-4);
  }
  .bryter {
    display: inline-flex;
    flex-wrap: wrap;
    max-width: 100%;
    gap: 2px;
    margin-bottom: var(--spacing-4);
    padding: 3px;
    border: 1px solid var(--rule-strong-color);
    border-radius: var(--r-kort);
  }
  .bryter button {
    min-height: 40px;
    padding: 0 18px;
    border: 1px solid transparent;
    border-radius: var(--r-felt);
    background: none;
    color: var(--ink-2);
    font: inherit;
    font-weight: 500;
    cursor: pointer;
  }
  .bryter button:hover {
    color: var(--ink);
  }
  .bryter button[aria-current] {
    border-color: var(--ink);
    background: var(--surface);
    color: var(--ink);
  }
  .bryter button:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  /* Første del av panelet står foran arket i koden, så den også kommer først på smal skjerm (U-33). */
  .to {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--spacing-4);
    align-items: start;
  }
  .panel {
    border: var(--rule);
    border-radius: var(--r-kort);
    background: var(--surface);
  }
  .om,
  .resten > section,
  .ikke-dette,
  .kvittering {
    padding: var(--spacing-5);
  }
  .resten > section + section {
    border-top: var(--rule);
  }
  .panel h2 {
    margin-bottom: var(--spacing-1);
    font-size: 16px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  h2:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .ikke-dette,
  .kvittering {
    display: grid;
    gap: var(--spacing-2);
    justify-items: start;
  }
  .knapper {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-2);
    margin-top: var(--spacing-3);
  }
  .endringen {
    margin-top: var(--spacing-3);
  }
  .endringen h3 {
    margin-top: var(--spacing-3);
    font-weight: 600;
  }
  .brevdel {
    margin-top: var(--spacing-2);
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
  dl {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    gap: var(--spacing-2) var(--spacing-5);
    margin-top: var(--spacing-3);
  }
  dd {
    grid-column: 2;
  }
  .beskjed:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  dt,
  .dempet {
    color: var(--ink-3);
  }
  .kommentar {
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
  .venter {
    margin-block: var(--spacing-2);
  }
  .uten {
    margin-top: var(--spacing-3);
  }
  .virkninger {
    display: grid;
    gap: var(--spacing-2);
    margin-top: var(--spacing-2);
    padding: var(--spacing-3);
    background: var(--surface-inset);
  }
  .send {
    display: grid;
    gap: var(--spacing-3);
  }
  .avkryss {
    display: flex;
    align-items: center;
    gap: var(--spacing-3);
    min-height: 48px;
    padding: var(--spacing-2) var(--spacing-4);
    border: var(--rule-strong);
    border-radius: var(--r-felt);
    font-size: 16px;
    cursor: pointer;
  }
  .avkryss:has(input:focus-visible) {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .avkryss:has(input:focus-visible) input {
    outline: none;
  }
  .avkryss.ugyldig {
    border-color: var(--danger);
    box-shadow: inset 0 0 0 1px var(--danger);
  }
  .feilmelding {
    color: var(--danger);
    font-weight: 500;
  }
  @media (min-width: 1181px) {
    .to {
      grid-template-columns: minmax(0, var(--varden-ark)) var(--varden-panelbredde);
      grid-template-rows: auto 1fr;
      gap: 0 var(--varden-sporrom);
    }
    .ark {
      grid-area: 1 / 1 / span 2 / 2;
    }
    .om {
      grid-area: 1 / 2;
      border-bottom: 0;
      border-radius: var(--r-kort) var(--r-kort) 0 0;
    }
    /* Panelet følger med når bunnen er nådd, så knappene står synlige (U-9). */
    .resten {
      grid-area: 2 / 2;
      position: sticky;
      top: min(var(--spacing-4), calc(100dvh - var(--panelhoeyde) - var(--spacing-4)));
      border-radius: 0 0 var(--r-kort) var(--r-kort);
    }
    .returen,
    .ikke-dette,
    .kvittering {
      grid-area: 1 / 2 / span 2 / 3;
      position: sticky;
      top: var(--spacing-4);
    }
  }
  /* Under hverandre leses brevet i full høyde, uten egen rulling. */
  @media (max-width: 1180px) {
    .to > .ark :global(.brevpanel:not(:fullscreen)) {
      position: static;
      max-height: none;
    }
  }
  @media (max-width: 480px) {
    .send > :global(.knapp svg) {
      display: none;
    }
  }
  @media (max-width: 600px) {
    .bryter {
      display: grid;
    }
    .saken {
      flex-basis: 100%;
      order: 1;
      padding-bottom: var(--spacing-1);
    }
    .bla {
      order: 2;
      margin-left: auto;
      margin-right: -13px;
    }
    .saksrad > :global(.knapp) {
      order: 2;
    }
  }
</style>
