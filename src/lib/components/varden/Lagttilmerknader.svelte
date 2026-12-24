<!--
  Det kjernen sier om et krav, et svar eller en aksept lagt til, før det legges til: kravet eller
  svaret blir ikke gjeldende fordi det er sendt før det siste (OV-U102, OV-U103), svaret gjelder noe
  som er falt bort (OV-U143), og brevene det er sendt samme dag som (OV-U104). Lest av kjernens
  forhåndsvisning med kommandoen, ikke av en egen regel i visningen.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Spor } from '#kjerne/typer.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { beggeDelene, type Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
  import Melding from './Melding.svelte';
  import { nyttSvarIUtkastet, sendtSammeDagSom } from './lesing';
  import type { vedleggskart } from './nysak';
  import { LEGG_TIL } from './tekster';

  let {
    kjernesak,
    u,
    spor,
    kommando,
    vedlegg,
    innfelt = false,
  }: {
    kjernesak: Kjernesakkontekst;
    u: Utledning;
    spor: Spor;
    /** Kommandoen med datoen det ble sendt; uten datoen sier kjernen ingenting ennå. */
    kommando: Record<string, unknown> & { sendt?: string };
    vedlegg: ReturnType<typeof vedleggskart>;
    /** Med marg som seksjonene i krav- og svarskjemaet. */
    innfelt?: boolean;
  } = $props();

  // Beskrivelsen endrer ikke merknadene, så kjernen forhåndsviser ikke på nytt for hvert tegn i den.
  const noekkel = $derived(
    kommando.sendt ? JSON.stringify({ ...kommando, beskrivelse: undefined }) : null
  );
  const etter = $derived.by(() => {
    if (!noekkel) return null;
    void u;
    void vedlegg;
    return untrack(() => kjernesak.forhaandsvist(kommando, vedlegg));
  });
  // `u` kan være saken slik den sto før, så kravet i kommandoen er det som ikke finnes i journalen.
  const kravUtenfor = $derived(
    !!etter && etter.spor[spor].kravUtenforRekken.some((k) => !(k.id in u.elementer))
  );
  const nyttSvar = $derived(nyttSvarIUtkastet(u, etter, spor));
  const svarUtenfor = $derived(
    !!etter &&
      !!nyttSvar &&
      beggeDelene(etter, spor).some((s) => s.svarUtenforRekken.includes(nyttSvar))
  );
  const svarPaaBortfalt = $derived(!!nyttSvar && !!etter?.bortfall[nyttSvar.gjelder]);
  const sammeDag = $derived(etter ? sendtSammeDagSom(u, etter) : []);
  const merknadene = $derived([
    ...(kravUtenfor ? [LEGG_TIL.kravUtenforRekken(spor)] : []),
    ...(svarUtenfor ? [LEGG_TIL.svarUtenforRekken] : []),
    ...(svarPaaBortfalt ? [LEGG_TIL.svarPaaBortfalt(spor)] : []),
    ...(sammeDag.length ? [LEGG_TIL.sammeDag(sammeDag)] : []),
  ]);
</script>

<!-- Merknadene kommer når datoen er oppgitt, så de leses opp (uu-sjekk, `role="status"`). -->
<div class="merknader" class:innfelt class:tom={!merknadene.length} role="status">
  {#if merknadene.length}
    <Melding art="info" levende={false}>
      {#each merknadene as m (m)}<p>{m}</p>{/each}
    </Melding>
  {/if}
</div>

<style>
  /* I skjemaene med kanter på seksjonene står merknadene inne i kortet. */
  .innfelt {
    padding: var(--spacing-4) 0 0;
  }
  .tom {
    display: none;
  }
</style>
