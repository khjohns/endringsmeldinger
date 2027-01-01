<!--
  Kortet «Påberopelsen og svaret» under tråden på siden for forholdet (#3107, skissen
  `paaberopelsen-og-svaret.html`): byggherrens standpunkter i svaret på den gjeldende påberopelsen,
  med vilkårene i brevet (OV-U32), og det tidligere svaret nederst, som i «Kravet og svaret».
  Begrunnelsen og beskrivelsen står bare i brevet. Uten påberopelse vises ingenting.
-->
<script lang="ts">
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { svareneFoer } from './innsigelser';
  import Svarutfelling from './Svarutfelling.svelte';
  import Dokumentsier from './Dokumentsier.svelte';
  import { endringsordrenFor, type EndringsordrenISaken } from './endringsordresvaret';
  import Endringsordrenavn from './Endringsordrenavn.svelte';
  import Kravkort from './Kravkort.svelte';
  import Tidligeresvar from './Tidligeresvar.svelte';
  import Varselendring from './Varselendring.svelte';
  import { svaretPaaGjeldende, type Brevet, type Brevinnholdet, type Sideprops } from './lesing';
  import { ENDRINGSORDREN, FORHOLDET } from './tekster';
  import { tidligereSvarI, standpunktoverskrift } from './tekster/standpunktliste';
  import { avslagetSomErGodtatt } from './tidligeresvar';
  import { varselendringen } from './varselbrevet';

  let {
    u,
    alle,
    innhold,
    sporvisning,
    endringsordren = null,
  }: {
    u: Utledning;
    /** Brevene i saken (`brevene(u)`). */
    alle: Brevet[];
    /** Innholdet i brevene om forholdet (`brevinnholdene(u)`). */
    innhold: Map<string, Brevinnholdet>;
    sporvisning: Sideprops['sporvisning'];
    endringsordren?: EndringsordrenISaken | null;
  } = $props();

  const brev = (id: string | undefined) => alle.find((b) => b.id === id) ?? null;
  const paaberopelse = $derived(brev(u.spor.forhold.gjeldendeKrav?.dokument));
  const svar = $derived(brev(svaretPaaGjeldende(u, 'forhold')?.dokument));
  const tidligere = $derived(svareneFoer(u, 'forhold', svar?.id ?? null));
  // Avslaget kan være godtatt etter en ny versjon, som da står uten et svar (KA-U92).
  const avslaget = $derived(avslagetSomErGodtatt(u));
  const endringen = $derived(varselendringen(u));
  /** Endringsordren er byggherrens nye svar (EO-U80, EO-U86). */
  const erErstattet = $derived(endringsordrenFor(u, 'forhold') === 'svaret');
  /** Standpunkter med samme vilkår, i rekkefølgen i brevet (OV-U32). */
  const grupper = $derived.by(() => {
    const ut: Brevinnholdet['standpunkter'][] = [];
    for (const l of (svar && innhold.get(svar.id)?.standpunkter) || []) {
      const forrige = ut.at(-1)?.[0];
      if (forrige && forrige.vilkaar === l.vilkaar) ut.at(-1)!.push(l);
      else ut.push([l]);
    }
    return ut;
  });
  /** De tidligere svarene står ved standpunktet om varselet når svaret har et. */
  const varseletStaar = $derived(
    grupper.some((g) => g.some((l) => l.standpunkt.art === 'rettidighet'))
  );
</script>

{#if paaberopelse}
  <Kravkort
    tittel={FORHOLDET.kortet}
    kilde={FORHOLDET.kilde(paaberopelse, erErstattet ? null : svar)}
  >
    {#if svar}
      {#if erErstattet}
        <p class="ikke-svart endret">
          <Endringsordrenavn eo={endringsordren} />
          {ENDRINGSORDREN.erSvaret('forhold')}
        </p>
      {/if}
      {#if endringen?.svaret === svar.id}
        <div class="endret"><Varselendring {endringen} /></div>
      {/if}
      {#each grupper as linjer, i (i)}
        <section class="gruppe" class:dempet={!!linjer[0]!.vilkaar?.length}>
          <h3>
            {erErstattet && !linjer[0]!.vilkaar?.length
              ? tidligereSvarI(svar)
              : standpunktoverskrift({
                  vilkaar: linjer[0]!.vilkaar ?? [],
                  heller: !!linjer[0]!.heller,
                })}
          </h3>
          <ul>
            {#each linjer as l (l.standpunkt.id)}
              <li>
                {FORHOLDET.standpunkt(l.standpunkt, l.brev, l.ordene)}
                {#if l.standpunkt.art === 'rettidighet'}
                  <Svarutfelling svar={tidligere} vedStandpunktet />
                {/if}
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    {:else}
      <p class="ikke-svart">
        {#if avslaget}{avslaget}{:else}<Dokumentsier
            {u}
            spor="forhold"
            ikkeBesvart={FORHOLDET.ikkeBesvart}
            {endringsordren}
          />{/if}
      </p>
    {/if}
    {#if !varseletStaar}<Svarutfelling svar={tidligere} />{/if}
    <!-- Det tidligere svaret leses mot byggherrens gjeldende svar, også når det gjelder en eldre
         påberopelse (OV-U110). -->
    <Tidligeresvar
      {u}
      spor="forhold"
      {sporvisning}
      svarbrev={brev(u.spor.forhold.gjeldendeSvar?.dokument)}
    />
  </Kravkort>
{/if}

<style>
  .endret {
    margin-bottom: var(--spacing-4);
  }
  .gruppe + .gruppe {
    margin-top: var(--spacing-5);
  }
  /* Som laget i «Kravet og svaret» (`Standpunktliste`). */
  h3 {
    margin-bottom: var(--spacing-2);
    font-size: 14px;
    font-weight: 600;
    color: var(--ink-3);
  }
  li {
    padding-block: var(--spacing-2);
    border-top: var(--rule-subtle);
    font-size: 14px;
    color: var(--ink);
    text-wrap: pretty;
  }
  .dempet li {
    color: var(--ink-2);
  }
  .ikke-svart {
    font-size: 14px;
    color: var(--ink-2);
  }
</style>
