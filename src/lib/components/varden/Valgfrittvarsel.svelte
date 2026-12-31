<!--
  Valget om å vise til et varsel når forholdet ikke krever et etter punkt 32.2 (VS-U167). Kalleren viser
  varslene under når totalentreprenøren vil vise til et.
-->
<script lang="ts">
  import Knapp from './Knapp.svelte';
  import { fokuser } from './mangler';
  import { VARSELVALGET } from './tekster';

  let {
    id,
    valgt,
    onvelg,
    onangre,
  }: {
    id: string;
    valgt: boolean;
    onvelg: () => void;
    onangre: () => void;
  } = $props();

  // Knappen bytter tekst og virkning, og beholder fokus.
  async function bytt() {
    if (valgt) onangre();
    else onvelg();
    await fokuser(() => document.getElementById(id));
  }
</script>

<div role="group" aria-labelledby={`${id}-tittel`}>
  <span class="etikett" id={`${id}-tittel`}>{VARSELVALGET.tittel}</span>
  <p>
    {VARSELVALGET.valgfritt}
    <Knapp variant="lenke" kompakt iFlukt {id} onclick={bytt}
      >{valgt ? VARSELVALGET.angreValgfritt : VARSELVALGET.visTil}</Knapp
    >
  </p>
</div>

<style>
  div {
    display: grid;
    gap: var(--spacing-2);
  }
  .etikett {
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
  }
</style>
