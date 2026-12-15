<!-- Lenken «Saker» over sakstittelen, til sakslisten i prosjektet (#2987 valg 3). -->
<script lang="ts">
  import { ChevronLeft } from 'lucide-svelte';
  import { SAKEN, SAKSLISTE } from './tekster';

  let { href }: { href: string } = $props();
</script>

<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
<a class="tilsakslisten" {href}
  ><ChevronLeft size={16} aria-hidden="true" />{SAKSLISTE.saker}<span class="visually-hidden"
    >{SAKEN.sakerForSkjermleseren}</span
  ></a
>

<style>
  .tilsakslisten {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--spacing-1);
    min-height: 44px;
    /* Pila har luft i ikonet, så streken står på aksen med teksten under. */
    margin-left: -4px;
    color: var(--ink-2);
    font-size: 14px;
    font-weight: 500;
    text-decoration: none;
  }
  .tilsakslisten:hover {
    color: var(--ink);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .tilsakslisten:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
    border-radius: var(--r-felt);
  }
</style>
