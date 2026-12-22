<!--
  Saken i en rad i rapporten: koden som lenke til saken, tittelen og linja under (U-5, U-8 og U-16 i
  BF-53). En kode i linja fører til raden for den saken i rapporten.
-->
<script lang="ts">
  import { RAPPORTEN } from './tekster';
  import type { Rapportrad } from './rapporten';

  // Som verdier, fordi mellomrommet i malen forsvinner ved starten og slutten av et element.
  const SKILLE = ' · ';
  const MELLOMROM = ' ';

  let {
    rad,
    sakslenke,
    gaaTil,
    info = true,
  }: {
    rad: Rapportrad;
    /** Kalleren gir lenken løst. */
    sakslenke: (sakId: string) => string;
    gaaTil: (sakId: string) => void;
    info?: boolean;
  } = $props();
</script>

{#if rad.under}<span class="visually-hidden">{RAPPORTEN.inngaarI(rad.under)}: </span>{/if}
<!-- eslint-disable svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
<a class="saken" id="rad-{rad.sakId}" href={sakslenke(rad.sakId)}
  >{#if rad.kode}<span class="kode">{rad.kode}</span>{MELLOMROM}{/if}<span class="tittel"
    >{rad.tittel}</span
  ></a
>
{#if info && (rad.info.length || rad.merker.length)}
  <span class="info">
    {#each rad.info as ledd, i (i)}
      {#if i}<span aria-hidden="true">{SKILLE}</span>{/if}<span class="ledd"
        >{#each ledd as del, j (j)}{#if typeof del === 'string'}{del}{:else}<a
              href="#rad-{del.sakId}"
              onclick={(e) => {
                e.preventDefault();
                gaaTil(del.sakId);
              }}>{del.kode}</a
            >{/if}{/each}</span
      >{/each}
    {#each rad.merker as m (m)}{MELLOMROM}<span class="merke">{m}</span>{/each}
  </span>
{/if}

<style>
  .saken {
    color: var(--ink);
    text-decoration: none;
  }
  .kode {
    margin-right: 6px;
    font-weight: 600;
    text-decoration: underline;
    text-decoration-color: var(--rule-strong-color);
    text-underline-offset: 3px;
    white-space: nowrap;
  }
  .saken:not(:has(.kode)) .tittel,
  .saken:hover :is(.kode, .tittel) {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  a:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  .info {
    display: block;
    margin-top: 2px;
    color: var(--ink-3);
    font-size: 12px;
    text-wrap: pretty;
  }
  .info a {
    color: var(--ink-2);
    text-decoration: underline;
    text-underline-offset: 2px;
    white-space: nowrap;
  }
  .merke {
    display: inline-block;
    padding: 0 4px;
    border: var(--rule-strong);
    border-radius: var(--r-merke);
    color: var(--ink-2);
    font-weight: 500;
    line-height: 1.4;
  }
</style>
