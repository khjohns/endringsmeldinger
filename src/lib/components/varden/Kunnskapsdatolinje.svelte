<!--
  Datoen TE ble klar over at utgiftene etter punkt 34.1.3 annet ledd ville påløpe, under et brev i
  tråden på siden for vederlaget (U-7 og U-8 i BF-48): datoen bare når et brev endrer den eller er
  endret (#3108), at datoen ikke er oppgitt ved varselet, og ved byggherrens svar TEs siste
  opplysning da svaret ble sendt, når TE har oppgitt en ny dato etter svaret. Handlingen står i
  verktøylinja over brevet. Meldingen om at datoen mangler, åpner brevet og setter fokus på den (#3087).
-->
<script lang="ts">
  import Knapp from './Knapp.svelte';
  import Melding from './Melding.svelte';
  import { kunnskapsdatobrevet, type Brevet, type Kunnskapsdatoen } from './lesing';
  import { KUNNSKAPSDATO } from './tekster';

  let {
    b,
    traad,
    opplysningene,
    varselbrev,
    vedSvaret,
    lukketVed,
    kanOppgis = false,
    ondatohandling,
  }: {
    b: Brevet;
    /** Brevene i tråden i rekkefølgen i journalen. */
    traad: Brevet[];
    /** TEs opplysninger om datoen (`kunnskapsdatoene`). */
    opplysningene: Kunnskapsdatoen[];
    /** Brevet med det første varselet etter § 34.1.3, eller `null`. */
    varselbrev: string | null;
    /**
     * Ved byggherrens svar: TEs siste opplysning da svaret ble sendt (`Svarberegning.kunnskapsdato`),
     * `null` når TE ikke hadde oppgitt datoen, og `undefined` for et brev uten svar i vederlaget.
     */
    vedSvaret: string | null | undefined;
    /** Saken var lukket da brevet ble sendt (MM-U50, GR-U27). */
    lukketVed: (brev: string) => boolean;
    /** Kjernen tilbyr TE å oppgi eller endre datoen (`oppgi_kunnskapsdato`). */
    kanOppgis?: boolean;
    /** Meldingen åpner brevet og setter fokus på handlingen i verktøylinja (#3087). */
    ondatohandling?: (brev: string) => void;
  } = $props();

  const plass = (id: string) => traad.findIndex((x) => x.id === id);
  const iBrevet = $derived(opplysningene.findLast((o) => o.brev.id === b.id) ?? null);
  const ingen = $derived(!opplysningene.some((o) => o.siste));
  const mangler = $derived(ingen && varselbrev === b.id);
  const tilHandlingen = $derived(
    kanOppgis && ondatohandling && kunnskapsdatobrevet(opplysningene, varselbrev) === b.id
  );
  // Et eget brev med datoen endrer det som sto før, også når datoen ikke var oppgitt (#3108).
  const endret = $derived(!!iBrevet && (iBrevet.egen || !!iBrevet.endretI));
  // U-8: bare når TE har sendt et eget brev med datoen etter svaret.
  const svaretsOpplysning = $derived.by(() => {
    if (vedSvaret === undefined) return undefined;
    const senere = opplysningene.find((o) => o.egen && plass(o.brev.id) > plass(b.id));
    if (!senere) return undefined;
    return { o: opplysningene.find((o) => o.id === vedSvaret) ?? null, senere: senere.brev };
  });
  // Ved det siste egne brevet, så meldingen ikke gjentas ved hvert brev.
  const staar = $derived(
    iBrevet?.egen && iBrevet.siste
      ? KUNNSKAPSDATO.staar(
          lukketVed(b.id),
          traad
            .slice(0, plass(b.id))
            .findLast((x) => x.art === 'svar' && x.spor.includes('vederlag')) ?? null
        )
      : null
  );
</script>

{#if iBrevet && endret}
  <p class="datolinje">
    {KUNNSKAPSDATO.oppgitt(iBrevet.dato)}
    {#if iBrevet.egen}{KUNNSKAPSDATO.endrer(iBrevet.forrige)}{/if}
    {#if iBrevet.endretI}{KUNNSKAPSDATO.endretI(iBrevet.endretI)}{/if}
  </p>
{:else if mangler}
  <p class="datolinje">
    {#if tilHandlingen}<Knapp variant="lenke" kompakt onclick={() => ondatohandling?.(b.id)}
        >{KUNNSKAPSDATO.ikkeOppgitt}</Knapp
      >{:else}{KUNNSKAPSDATO.ikkeOppgitt}{/if}
  </p>
{/if}
{#if staar}<Melding art="info" levende={false}>{staar}</Melding>{/if}
{#if svaretsOpplysning !== undefined}
  <Melding art="info" levende={false}
    >{KUNNSKAPSDATO.vedSvaret(svaretsOpplysning.o, svaretsOpplysning.senere)}</Melding
  >
{/if}

<style>
  .datolinje {
    font-size: 14px;
    color: var(--ink-2);
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: var(--spacing-3);
  }
  /* Lenkene ved datoen og ved brevet står tett, så treffflatene deles der de møtes (#2591). */
  .datolinje :global(.knapp.kompakt::after) {
    inset: -2px -4px;
  }
</style>
