<!--
  Kortet på siden for saken om et brev som venter på godkjenning, er returnert eller er tatt tilbake
  (U-10, U-15 og U-23 i BF-56). Alle hos byggherren ser det (GFK-U48).
-->
<script lang="ts">
  import { resolve } from '$app/paths';
  import type { Sakspakke } from '#lib/api/godkjenning.ts';
  import Knapp from '#lib/components/varden/Knapp.svelte';
  import { GODKJENNINGEN as T } from '#lib/components/varden/tekster/index.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { brevvalget } from './brevene.ts';
  import Endretmerke from './Endretmerke.svelte';
  import { endretFra, fullmaktsleddet } from './fullmakten.ts';
  import { brevlenken } from './lenken.ts';
  import { brevnavnet } from './pakkene.ts';
  import type { SvaretNaa } from './svaretnaa.ts';

  let {
    pakke,
    u,
    svaret,
    lenken,
    kontraktAktiv,
    tarTilbake = false,
    ontatilbake,
    onutkastet = null,
    onnygodkjenner,
  }: {
    pakke: Sakspakke;
    u: Utledning;
    /** Svaret mot saken slik den er nå (`svaretISaken`). */
    svaret: SvaretNaa;
    lenken: Parameters<typeof brevlenken>[0];
    kontraktAktiv: boolean;
    tarTilbake?: boolean;
    ontatilbake: () => void;
    /** Åpner utkastet, eller `null` når det ikke er i denne nettleseren. */
    onutkastet?: (() => void) | null;
    /** Til brevkontrollen med det samme brevet. */
    onnygodkjenner: () => void;
  } = $props();
  const uid = $props.id();

  const navn = $derived(brevnavnet(pakke));
  const h = $derived(pakke.handling);
  const { hindring, bortfalt, tekstendring } = $derived(svaret);
  const venter = $derived(!h);
  const uendret = $derived(!h && !hindring);
  const utenFullmakt = $derived(h?.handling === 'returnert' && h.grunn === 'fullmakt');
  /** Svaret bygger på en dato som er endret, så det må vurderes på nytt før det legges fram for en annen. */
  const vurderesPaaNytt = $derived(utenFullmakt && !!pakke.kravendring);
  const erUtkast = $derived(h?.handling === 'trukket' && !!onutkastet);

  const DOEGN = 24 * 60 * 60 * 1000;
  const dagen = (d: string | Date) =>
    Date.parse(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo' }).format(new Date(d)));
  const ventet = $derived(Math.round((dagen(new Date()) - dagen(pakke.lagt_fram)) / DOEGN));
  const svarerPaa = $derived(venter ? brevvalget(u, pakke.kommando).svarerPaa[0] : undefined);

  const tittel = $derived.by(() => {
    if (!h) {
      if (hindring) return T.kanIkkeSendes(navn);
      return pakke.venter_paa_deg ? T.hosDeg(navn) : T.hos(navn, pakke.godkjenner);
    }
    if (h.handling === 'returnert')
      return utenFullmakt ? T.manglerFullmakt(h.av) : T.erReturnert(navn, h.av);
    return (erUtkast ? T.erUtkast : T.erTattTilbake)(navn);
  });
  const { beloep } = $derived(pakke.verdi);
  const foer = $derived(uendret && kontraktAktiv ? endretFra(pakke) : null);
  const linjer = $derived.by((): string[] => {
    if (!h)
      return [
        [
          T.lagtFramAvDa(pakke.saksbehandler, pakke.lagt_fram),
          ...(ventet > 0 ? [T.harVentet(ventet)] : []),
          ...(svarerPaa
            ? [T.kravetBleSendt(svarerPaa.hva, svarerPaa.brev.sendt ?? svarerPaa.brev.registrert)]
            : []),
        ].join(' '),
        hindring ? `${hindring} ${T.ingentingErSendt}` : T.ingentingErSendt,
        ...(hindring && !pakke.kan_trekkes
          ? [(bortfalt ? T.endretSakBortfalt : T.endretSakMaa)(pakke.saksbehandler)]
          : []),
        ...(pakke.kan_trekkes && kontraktAktiv
          ? [!hindring ? T.alleKanTaTilbake : bortfalt ? T.taTilbakeBortfalt : T.taTilbakeOgSeOver]
          : []),
      ];
    if (h.handling === 'trukket') return [T.tokTilbakeFra(h.av, pakke.godkjenner, h.tidspunkt)];
    if (vurderesPaaNytt)
      return [
        T.kravendring(pakke.kravendring!, pakke.saksbehandler),
        T.ingentingErSendt,
        ...(onutkastet ? [T.seOverEndringen] : []),
      ];
    return [...(utenFullmakt ? [T.velgEnMed(fullmaktsleddet(beloep))] : []), T.ingentingErSendt];
  });
</script>

<section class:utkast={erUtkast} aria-labelledby={`${uid}-tittel`}>
  <h2 id={`${uid}-tittel`}>{tittel}</h2>
  {#if h?.kommentar}<blockquote>{T.sitat(h.kommentar)}</blockquote>{/if}
  {#if foer}
    <p class="endret">
      <Endretmerke />
      {T.kreverNaa(fullmaktsleddet(beloep), foer)}
      {T.maaBekrefte(pakke.venter_paa_deg ? null : pakke.godkjenner)}
    </p>
  {/if}
  {#if tekstendring && kontraktAktiv}
    <p class="endret">
      <Endretmerke />
      {T.endretIBrevetGrunn(pakke.saksbehandler)}
      {T.godkjennerenSerEndringen(pakke.venter_paa_deg ? null : pakke.godkjenner)}
    </p>
  {/if}
  {#each linjer as linje, i (i)}<p>{linje}</p>{/each}
  {#if h && (!utenFullmakt || vurderesPaaNytt) && !onutkastet}<p>
      {T.ikkeUtkastHer(pakke.saksbehandler)}
    </p>{/if}
  <div class="knapper">
    {#if venter}
      <Knapp
        variant={uendret && kontraktAktiv && pakke.venter_paa_deg ? 'primaer' : 'sekundaer'}
        href={resolve(...brevlenken(lenken))}>{T.tilBrevet}</Knapp
      >
    {/if}
    {#if kontraktAktiv}
      {#if pakke.kan_trekkes}
        <Knapp
          variant={uendret ? 'sekundaer' : 'primaer'}
          opptatt={tarTilbake}
          aria-describedby={`${uid}-tittel`}
          onclick={ontatilbake}>{tarTilbake ? T.tarTilbake : T.taTilbake}</Knapp
        >
      {:else if utenFullmakt && !vurderesPaaNytt}
        <Knapp variant="primaer" aria-describedby={`${uid}-tittel`} onclick={onnygodkjenner}
          >{T.velgAnnen}</Knapp
        >
      {:else if h && onutkastet}
        <Knapp variant="primaer" aria-describedby={`${uid}-tittel`} onclick={onutkastet}
          >{h.handling === 'returnert' ? T.rett : T.fortsettUtkastet}</Knapp
        >
      {/if}
    {/if}
  </div>
</section>

<style>
  section {
    display: grid;
    gap: var(--spacing-1);
    margin-bottom: var(--spacing-5);
    padding: var(--spacing-4) var(--spacing-5) var(--spacing-5);
    border: 1px solid var(--rule-strong-color);
    border-radius: var(--r-kort);
    background: var(--surface);
    color: var(--ink-2);
    font-size: 14px;
  }
  .utkast {
    border: 1px dashed var(--draft);
    background: var(--draft-bg);
  }
  h2 {
    color: var(--ink);
    font-size: 16px;
    font-weight: 600;
    overflow-wrap: anywhere;
    text-wrap: balance;
  }
  blockquote {
    color: var(--ink);
    overflow-wrap: anywhere;
    white-space: pre-line;
  }
  .endret {
    color: var(--ink);
  }
  .knapper {
    font-size: 16px;
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-3);
    margin-top: var(--spacing-3);
  }
  .knapper:empty {
    display: none;
  }
</style>
