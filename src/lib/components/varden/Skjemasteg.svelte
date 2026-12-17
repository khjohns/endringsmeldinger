<!--
  Stegviseren i et skjema som blir et brev: i panelet, eller over arket under 1181 px (#2696). I
  hodet på panelet står den uten egen ramme, ved stempelet (`Panelramme`). Over arket står
  stempelet ved den, så det synes uten at panelet åpnes (#3020).
-->
<script lang="ts">
  import Brevsteg from './Brevsteg.svelte';
  import Utkaststempel from './Utkaststempel.svelte';

  let {
    iHodet = false,
    stegene = true,
    merke,
    onkontroll,
  }: {
    iHodet?: boolean;
    /** `false` når brevet ikke sendes herfra: da står bare stempelet. */
    stegene?: boolean;
    /** Stempelet når brevet ikke sendes herfra (`Utkaststempel`). */
    merke?: string;
    onkontroll?: () => void;
  } = $props();
</script>

{#if iHodet}
  <div class="steg i-hodet"><Brevsteg {onkontroll} /></div>
{:else}
  <div class="steg" class:uten-stegene={!stegene}>
    {#if stegene}<Brevsteg {onkontroll} />{/if}
    <span class="stempel"><Utkaststempel tekst={merke} /></span>
  </div>
{/if}

<style>
  .steg {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
    margin-bottom: var(--spacing-2);
  }
  .steg.uten-stegene {
    justify-content: flex-end;
    padding: var(--spacing-2) var(--spacing-5);
  }
  /* Brytes stempelet under stegene, står det med samme luft under som stegene har over. */
  .stempel {
    padding: 0 var(--spacing-5) var(--spacing-3);
  }
  @media (min-width: 641px) {
    .stempel {
      padding-bottom: 0;
    }
  }
  .uten-stegene .stempel {
    padding: 0;
  }
  .steg.i-hodet {
    border: 0;
    margin: 0;
  }
  .steg.i-hodet :global(ol) {
    padding: 0;
    gap: var(--spacing-3);
    font-size: 12px;
  }
</style>
