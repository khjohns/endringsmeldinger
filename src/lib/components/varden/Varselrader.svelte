<!--
  Varslene i ett brev som rader (`varselrader.ts`), felles for varselskjemaet i vederlaget (BF-37,
  prototypen `varsler-i-ett-brev.html#varsler`) og korrespondansen lagt til (U-5 i BF-49, #3137).
  Varslene står som leselinjer, og én rad er åpen om gangen (`system.md`, «Én leselinje til du
  åpner»): varselet som synlige alternativer, arbeidet etter punkt 34.3.3 og 34.4 (U-3 i BF-37) og
  datoen etter punkt 34.1.3 (U-1 i BF-48). Kjernen tilbyr bestemmelsene og avviser det den ikke
  godtar.
-->
<script lang="ts" generics="H extends Varselhjemmel | null">
  import type { Snippet } from 'svelte';
  import { Plus } from 'lucide-svelte';
  import type { Varselhjemmel } from '#kjerne/typer.ts';
  import Datofelt from './Datofelt.svelte';
  import Knapp from './Knapp.svelte';
  import Linjefelt from './Linjefelt.svelte';
  import Valg from './Valg.svelte';
  import { fokuser, type Mangel } from './mangler';
  import {
    harArbeid,
    hjemlerForRaden,
    nyVarselrad,
    underlinjen,
    type Varselrad,
    type Varselradene,
  } from './varselrader';
  import { dagensDato, hjemmelsmerke, KUNNSKAPSDATO, VARSELNAVN, VEDERLAGSVARSEL } from './tekster';

  let {
    id,
    valg = $bindable(),
    aapen = $bindable(null),
    tilbudt,
    rekkefoelge,
    registreres,
    sendes,
    datoenStaarFast = false,
    sisteKunnskapsdato = false,
    fastDato,
    klarOverHjelp,
    feil,
    ikkeValgt,
    overskrift = 'h4',
  }: {
    /** ID-en for et felt, som `manglerIRadene` bygger med samme prefiks. */
    id: (felt: string) => string;
    valg: Varselradene<H>;
    /** Nøkkelen til den åpne raden, eller `null`. En ny rad åpnes. */
    aapen?: string | null;
    /** Bestemmelsene kjernen tilbyr nå. */
    tilbudt: readonly H[];
    /** Rekkefølgen bestemmelsene står i. */
    rekkefoelge: readonly H[];
    /** Varslene er sendt utenfor løsningen og legges til (U-5 i BF-37, U-5 i BF-49). */
    registreres: boolean;
    /** Datoen brevet sendes eller ble sendt, så datoen etter § 34.1.3 ikke kan være senere. */
    sendes: string | null;
    /** U-10 og D-7 i BF-48: datoen etter § 34.1.3 står fast i et varsel fra løsningen. */
    datoenStaarFast?: boolean;
    /** U-11 i BF-48: parten har oppgitt datoen før, og den står ved feltet. */
    sisteKunnskapsdato?: boolean;
    /** Datoen parten sist oppga, og veien til å endre den. */
    fastDato?: Snippet;
    klarOverHjelp: string;
    feil: (felt: string) => string | null;
    /**
     * Navnet på en ny rad uten bestemmelse. Med det har en ny rad ingen bestemmelse før parten
     * velger den (#3137); uten det får den den første kjernen tilbyr.
     */
    ikkeValgt?: string;
    /** Nivået på overskriften i raden, under overskriften i skjemaet. */
    overskrift?: 'h3' | 'h4';
  } = $props();

  const iDag = dagensDato();
  const navnet = (r: Varselrad<H>) =>
    r.hjemmel === null ? (ikkeValgt ?? '') : VARSELNAVN[r.hjemmel as Varselhjemmel];
  const hjemlene = (r: Varselrad<H>) =>
    hjemlerForRaden(valg, r, tilbudt, rekkefoelge).filter((h): h is NonNullable<H> => h !== null);
  const nummeret = (r: Varselrad<H>) => valg.rader.indexOf(r) + 1;
  const ledige = $derived(hjemlerForRaden(valg, null, tilbudt, rekkefoelge));

  async function leggTil() {
    const r = nyVarselrad(valg, ikkeValgt === undefined ? ledige[0]! : (null as H));
    valg.rader.push(r);
    await endre(r.noekkel);
  }
  async function fjern(r: Varselrad<H>) {
    valg.rader = valg.rader.filter((x) => x !== r);
    if (aapen === r.noekkel) aapen = null;
    await fokuser(() => document.getElementById(id('legg-til')));
  }
  /** Åpner raden og flytter fokus til det første feltet, eller til `felt`. */
  export async function endre(noekkel: string, felt?: string) {
    aapen = noekkel;
    await fokuser(() =>
      felt
        ? document.getElementById(felt)
        : document.querySelector<HTMLElement>(`#${CSS.escape(id(`rad-${noekkel}`))} input`)
    );
  }
  // Fokus går tilbake til «Endre» på raden, som i kravskjemaene.
  async function lukk(r: Varselrad<H>) {
    aapen = null;
    await fokuser(() => document.getElementById(id(`endre-${r.noekkel}`)));
  }
  /** En mangel i en lukket rad åpner raden før fokus flyttes dit. `false` når den ikke gjelder en rad. */
  export async function gaaTil(m: Mangel, e: Event): Promise<boolean> {
    if (m.post === null || !valg.rader.some((r) => r.noekkel === m.post)) return false;
    e.preventDefault();
    await endre(m.post, m.felt);
    return true;
  }
</script>

{#snippet raden(r: Varselrad<H>)}
  {@const n = r.noekkel}
  {@const linje = underlinjen(r, registreres)}
  <div class="linje">
    <span class="nr" aria-hidden="true">{nummeret(r)}</span>
    <svelte:element this={overskrift} class="navn">
      <span class="visually-hidden">{nummeret(r)}.</span>{navnet(r)}
      {#if r.hjemmel !== null}<span class="merke">{hjemmelsmerke(r.hjemmel)}</span>{/if}
    </svelte:element>
    {#if aapen !== n}
      <span class="handlinger">
        <Knapp
          variant="lenke"
          kompakt
          dempet
          id={id(`endre-${n}`)}
          aria-label={VEDERLAGSVARSEL.endreRaden(navnet(r))}
          onclick={() => endre(n)}>{VEDERLAGSVARSEL.endre}</Knapp
        >
      </span>
      {#if linje}<p
          class="under"
          class:mangler={!!(feil(`arbeid-${n}`) || feil(`hjemmel-${n}`) || feil(`klar-over-${n}`))}
        >
          {linje}
        </p>{/if}
    {/if}
  </div>
  {#if aapen === n}
    <div class="aapen">
      <Valg
        navn={id(`hjemmel-${n}`)}
        spoersmaal={registreres ? VEDERLAGSVARSEL.hvaVarslet : VEDERLAGSVARSEL.hvaVarsler}
        stablet
        lett
        valg={hjemlene(r).map((h) => ({
          verdi: h,
          tekst: `${VARSELNAVN[h as Varselhjemmel]} (${hjemmelsmerke(h as Varselhjemmel)})`,
        }))}
        bind:verdi={
          () => r.hjemmel,
          (x) => {
            if (x === null) return;
            r.hjemmel = x;
            if (!harArbeid(x)) r.arbeid = '';
            if (x !== '34.1.3') r.klarOver = '';
          }
        }
        feil={feil(`hjemmel-${n}`)}
      />
      {#if harArbeid(r.hjemmel)}
        <Linjefelt
          id={id(`arbeid-${n}`)}
          etikett={VEDERLAGSVARSEL.beskrivelse[r.hjemmel].etikett}
          hjelp={VEDERLAGSVARSEL.beskrivelse[r.hjemmel][registreres ? 'hjelpRegistrert' : 'hjelp']}
          bredde="tekst"
          paakrevd={!registreres}
          valgfri={registreres}
          bind:verdi={r.arbeid}
          feil={feil(`arbeid-${n}`)}
        />
      {:else if r.hjemmel === '34.1.3'}
        {#if datoenStaarFast}
          {@render fastDato?.()}
        {:else}
          <Datofelt
            id={id(`klar-over-${n}`)}
            etikett={KUNNSKAPSDATO.etikett}
            hjelp={klarOverHjelp}
            maks={sendes ?? iDag}
            valgfri
            bind:verdi={r.klarOver}
            feil={feil(`klar-over-${n}`)}
          />
          {#if sisteKunnskapsdato}{@render fastDato?.()}{/if}
        {/if}
      {/if}
      <div class="postfot">
        <Knapp variant="primaer" onclick={() => lukk(r)}>{VEDERLAGSVARSEL.ferdig}</Knapp>
        <Knapp
          variant="lenke"
          iFlukt
          aria-label={VEDERLAGSVARSEL.fjernRaden(navnet(r))}
          onclick={() => fjern(r)}>{VEDERLAGSVARSEL.fjern}</Knapp
        >
      </div>
    </div>
  {/if}
{/snippet}

{#if valg.rader.length}
  <ol class="rader innfelte-poster">
    {#each valg.rader as r (r.noekkel)}
      <li class="rad" id={id(`rad-${r.noekkel}`)} class:aapen-post={aapen === r.noekkel}>
        {@render raden(r)}
      </li>
    {/each}
  </ol>
{/if}
<div class="leggtil">
  {#if ledige.length}
    <Knapp
      variant="lenke"
      iFlukt
      id={id('legg-til')}
      aria-describedby={feil('legg-til') ? id('legg-til-feil') : undefined}
      onclick={leggTil}><Plus size={16} aria-hidden="true" />{VEDERLAGSVARSEL.leggTil}</Knapp
    >
  {:else}
    <p class="dempet" id={id('legg-til')} tabindex="-1">{VEDERLAGSVARSEL.ingenFlere}</p>
  {/if}
</div>
{#if feil('legg-til')}<p class="feilmelding" id={id('legg-til-feil')}>{feil('legg-til')}</p>{/if}

<style>
  .dempet {
    font-size: 14px;
    color: var(--ink-2);
  }
  .rader {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
    border-top: var(--rule-subtle);
  }
  .rad {
    border-bottom: var(--rule-subtle);
  }
  .linje {
    display: grid;
    grid-template-columns: 2ch 1fr auto;
    column-gap: var(--spacing-3);
    row-gap: var(--spacing-1);
    align-items: baseline;
    padding: var(--spacing-3) 0;
  }
  .nr {
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
  }
  .navn {
    font-size: 16px;
    font-weight: 600;
  }
  .merke {
    margin-left: var(--spacing-2);
    font-size: 14px;
    font-weight: 400;
    color: var(--ink-3);
    white-space: nowrap;
  }
  .handlinger {
    display: flex;
    gap: var(--spacing-3);
  }
  /* På smal skjerm står «Endre» og «Fjern» under arbeidet, så navnet får bredden. */
  @media (max-width: 480px) {
    .linje {
      grid-template-columns: 2ch 1fr;
    }
    .handlinger {
      grid-column: 2;
      order: 1;
    }
  }
  .under {
    grid-column: 2 / -1;
    font-size: 14px;
    color: var(--ink-2);
  }
  .under.mangler {
    color: var(--danger);
    font-weight: 500;
  }
  .aapen {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-4);
    padding: 0 0 var(--spacing-4) calc(2ch + var(--spacing-3));
  }
  /* Flaten for den åpne raden har luften (`skjemaelementer.css`). */
  .aapen-post .linje {
    padding-top: 0;
  }
  .aapen-post .aapen {
    padding-bottom: 0;
  }
  .leggtil {
    display: flex;
  }
  .feilmelding {
    font-size: 14px;
    color: var(--danger);
  }
</style>
