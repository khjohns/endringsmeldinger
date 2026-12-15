<!-- Lenken «Saker» foran saken, til sakslisten i prosjektet (#2987 valg 3, #2992). -->
<script lang="ts">
  import { SAKEN, SAKSLISTE } from './tekster';
  import Tilbakelenke from './Tilbakelenke.svelte';

  let { href }: { href: string } = $props();
</script>

<span class="tilsakslisten"
  ><Tilbakelenke {href}
    >{SAKSLISTE.saker}<span class="visually-hidden">{SAKEN.sakerForSkjermleseren}</span
    ></Tilbakelenke
  ></span
>

<style>
  .tilsakslisten {
    display: contents;
    font-size: 14px;
  }
</style>
