<!--
  Gjeldende frist for én frist i fristtabellen (D-9, EO-U77): datoen i kontrakten med dagene i de
  sendte endringsordrene, og dagene som ikke er med i den, med lenker til sakene, eller hvorfor den
  ikke kan regnes (MM-U2, KA-U79). Brukes i kortet «Kravet og svaret» (BF-45 U-5) og i
  kravskjemaet (BF-20 U-2).
-->
<script lang="ts">
  import { sakensNavn, type Forlengelsen, type GjeldendeFrist } from './fristoversikt';
  import { FRISTEN } from './tekster';

  let {
    g,
    registrert,
    sakslenke,
    tillegg = null,
    id,
  }: {
    g: GjeldendeFrist;
    /** Fristen står i fristtabellen. En frist som ikke er registrert, har ingen gjeldende frist. */
    registrert: boolean;
    /** Lenken til en annen sak i prosjektet. */
    sakslenke?: (sakId: string) => string;
    /** En setning etter forlengelsene, når det finnes noen. */
    tillegg?: string | null;
    id?: string;
  } = $props();
</script>

{#snippet sak(f: Pick<Forlengelsen, 'sakId' | 'sakskode'>)}
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- kalleren gir lenken løst -->
  {#if sakslenke}<a href={sakslenke(f.sakId)}>{sakensNavn(f)}</a>{:else}{sakensNavn(f)}{/if}
{/snippet}

{#if g || !registrert}
  <div class="gjeldende" {id}>
    {#if g?.art === 'kjent' && g.forlengelser.length}
      <p>
        {FRISTEN.forlenget(g.dato, g.iKontrakten, g.forlengelser.length)}
        {#each g.forlengelser as f, i (i)}
          {FRISTEN.endringsordre}
          {@render sak(f)}
          {`${FRISTEN.forlengelsen(f.dager)} `}
        {/each}{tillegg ?? ''}
      </p>
    {:else if g?.art === 'kjent'}
      <p>{FRISTEN.somIKontrakten(g.dato)}</p>
    {:else if g?.art === 'ukjent'}
      <p>{FRISTEN.ukjent(g.iKontrakten)}</p>
    {:else}
      <p>{FRISTEN.ikkeRegistrert}</p>
    {/if}
    {#if g?.utenfor.length}
      <p>
        {#each g.utenfor as f, i (i)}
          {FRISTEN.utenfor(f.dager, f.grunnlag)}
          {@render sak(f)}{`${FRISTEN.utenforGrunn(f.grunnlag)} `}
        {/each}{FRISTEN.ikkeMedIDatoen}
      </p>
    {/if}
  </div>
{/if}

<style>
  .gjeldende {
    white-space: pre-line;
    margin-top: var(--spacing-1);
    font-size: 14px;
    color: var(--ink-2);
  }
  .gjeldende p + p {
    margin-top: var(--spacing-1);
  }
  .gjeldende a {
    color: var(--brand);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .gjeldende a:hover {
    text-decoration-thickness: 2px;
  }
</style>
