<!--
  To eller tre korte svar som utelukker hverandre, som vannrette knapper i et spor (`system.md`,
  «Knapperaden», variant A i skissen `vederlagssvar-knapper.html`, #3016). Valgene er ekte
  radioknapper i en `fieldset`, så piltastene og skjermleseren er nettleserens. Det valgte svaret
  er en brikke som toner inn ved første valg og glir til et nytt svar. Ingenting er forhåndsvalgt,
  og mangler svaret, står feilmeldingen under raden og raden står nøytral (MM-U32).
-->
<script lang="ts" generics="T extends string | boolean">
  import type { Snippet } from 'svelte';
  import Hjemmel from './Hjemmel.svelte';
  import Knapp from './Knapp.svelte';
  import Valgfri from './Valgfri.svelte';
  import { fokuser } from './mangler';
  import { VALG } from './tekster';

  let {
    navn,
    spoersmaal,
    skjultSpoersmaal = false,
    valg,
    verdi = $bindable(null),
    feil = null,
    beskrevetAv,
    valgfri = false,
    inaktiv = false,
    hjelp,
    hjemmel,
    children,
  }: {
    navn: string;
    spoersmaal: string;
    /** Spørsmålet står bare for skjermleseren, når en overskrift ved siden av sier det samme. */
    skjultSpoersmaal?: boolean;
    /**
     * `merke` står dempet under teksten, som beløpet totalentreprenøren tilbyr. `lest` er navnet
     * skjermleseren leser i stedet for teksten og merket.
     */
    valg: { verdi: T; tekst: string; merke?: string; lest?: string }[];
    verdi: T | null;
    /** Hva som mangler, når parten har prøvd å gå videre uten svaret. */
    feil?: string | null;
    beskrevetAv?: string;
    /** Spørsmålet kan stå ubesvart, og «Valgfri» står til høyre på linja. */
    valgfri?: boolean;
    inaktiv?: boolean;
    hjelp?: string;
    /** Bestemmelsen dempet til høyre på linja med spørsmålet, uten «pkt.» (`Hjemmel`). */
    hjemmel?: readonly string[];
    /** Det som hører til spørsmålet og står rett under raden, som kravet om spesifisert tilbud. */
    children?: Snippet;
  } = $props();
  const uid = $props.id();
  let gruppe: HTMLFieldSetElement | undefined;

  const plass = $derived(valg.findIndex((v) => v.verdi === verdi));
  // Brikken glir først når raden har hatt et valg i to bilder, så første valg bare toner den inn.
  let glir = $state(false);
  $effect(() => {
    if (plass < 0) {
      glir = false;
      return;
    }
    if (glir) return;
    let bilde = requestAnimationFrame(() => {
      bilde = requestAnimationFrame(() => (glir = true));
    });
    return () => cancelAnimationFrame(bilde);
  });

  // #3041: får ikke svarene plass ved siden av hverandre, også med 200 % tekst, står de under
  // hverandre. Bredden måles i em, så raden prøves vannrett igjen først når den har blitt bredere.
  let spor: HTMLDivElement | undefined;
  let stablet = $state(false);
  let stabletVed = 0;
  function maal() {
    if (!gruppe || !spor) return;
    const em = parseFloat(getComputedStyle(gruppe).fontSize) || 16;
    const bredde = gruppe.clientWidth / em;
    if (stablet) {
      if (bredde > stabletVed + 0.5) stablet = false;
      return;
    }
    // Teksten går inn i luften til sidene før den går utenfor knappen, så den måles mot innholdet.
    const innhold = (l: HTMLElement) => {
      const s = getComputedStyle(l);
      return l.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    };
    const flyter =
      spor.scrollWidth > spor.clientWidth + 1 ||
      [...spor.querySelectorAll('label')].some((l) =>
        [...l.querySelectorAll('span, small')].some(
          (t) => t.getBoundingClientRect().width > innhold(l) + 0.5
        )
      );
    if (flyter) {
      stablet = true;
      stabletVed = bredde;
    }
  }
  $effect(() => {
    if (!gruppe || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => maal());
    observer.observe(gruppe);
    return () => observer.disconnect();
  });
  $effect(() => {
    void stablet;
    void valg;
    maal();
  });

  async function fjern() {
    const valgt = gruppe?.querySelector<HTMLElement>('input:checked');
    verdi = null;
    await fokuser(() => valgt);
  }
  const beskrivelse = $derived(
    [hjelp ? `${uid}-hjelp` : undefined, beskrevetAv, feil ? `${uid}-feil` : undefined]
      .filter(Boolean)
      .join(' ') || undefined
  );
</script>

<fieldset
  disabled={inaktiv}
  class="knapperad"
  id={navn}
  tabindex="-1"
  aria-describedby={beskrivelse}
  bind:this={gruppe}
>
  <!-- prettier-ignore -->
  <legend class:visually-hidden={skjultSpoersmaal}
    >{#if valgfri}<Valgfri>{spoersmaal}</Valgfri>{:else if hjemmel}<span class="linje"
        >{spoersmaal}<span class="visually-hidden">,</span>&#32;<Hjemmel numre={hjemmel} /></span
      >{:else}{spoersmaal}{/if}</legend
  >
  {#if hjelp}<p class="hjelp" id={`${uid}-hjelp`}>{hjelp}</p>{/if}
  <div
    class="spor"
    bind:this={spor}
    class:stablet
    class:har-valg={plass >= 0}
    class:glir
    style:--antall={valg.length}
    style:--plass={Math.max(plass, 0)}
  >
    <span class="brikke" aria-hidden="true"></span>
    {#each valg as v, i (String(v.verdi))}
      <label class:valgt={i === plass} class:etter-valgt={plass >= 0 && i === plass + 1}>
        <!-- svelte-ignore a11y_role_supports_aria_props_implicit -->
        <!-- Som i valgkortene leser skjermleseren svaret som ugyldig når det mangler (`Valg`). -->
        <input
          type="radio"
          name={navn}
          aria-invalid={feil ? 'true' : undefined}
          aria-label={v.lest}
          value={String(v.verdi)}
          checked={i === plass}
          onchange={() => (verdi = v.verdi)}
        />
        <span>{v.tekst}</span>
        {#if v.merke}<small>{v.merke}</small>{/if}
      </label>
    {/each}
  </div>
  {#if valgfri && verdi != null}
    <div class="fjern">
      <Knapp variant="lenke" iFlukt aria-label={VALG.fjernNavn(spoersmaal)} onclick={fjern}
        >{VALG.fjern}</Knapp
      >
    </div>
  {/if}
  {#if feil}<p class="feilmelding" id={`${uid}-feil`}>{feil}</p>{/if}
  {@render children?.()}
</fieldset>

<style>
  .knapperad {
    border: 0;
    padding: 0;
    margin: 0;
    min-width: 0;
  }
  .knapperad:focus {
    outline: none;
  }
  .knapperad:global([data-fra-lista]):focus {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  legend:not(:global(.visually-hidden)) {
    width: 100%;
    padding: 0;
    margin-bottom: var(--spacing-2);
    font-weight: 600;
    color: var(--ink);
  }
  .linje {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 var(--spacing-3);
  }
  .hjelp {
    margin: 0 0 var(--spacing-3);
    color: var(--ink-3);
    font-size: 14px;
    text-wrap: pretty;
  }
  /* Sporet er mørkere enn `--surface-inset`, så raden også synes i en åpen kravpost. Kolonnene
     er like brede, så brikken flyttes med nummeret på svaret ganger bredden. */
  .spor {
    position: relative;
    display: inline-grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    max-width: 100%;
    padding: 3px;
    background: var(--knapperad-spor);
    border: 1px solid var(--control-border-color);
    /* Konsentrisk med brikken: radiusen til brikken pluss avstanden rundt den. */
    border-radius: calc(var(--r-kort) + 3px);
  }
  .brikke {
    position: absolute;
    top: 3px;
    bottom: 3px;
    left: 3px;
    width: calc((100% - 6px) / var(--antall));
    pointer-events: none;
    background: var(--surface);
    border: 1.5px solid var(--ink);
    border-radius: var(--r-kort);
    box-shadow: var(--knapperad-skygge);
    opacity: 0;
    scale: 0.97;
    translate: calc(var(--plass) * 100%) 0;
    transition:
      opacity 120ms cubic-bezier(0.23, 1, 0.32, 1),
      scale 120ms cubic-bezier(0.23, 1, 0.32, 1);
  }
  .har-valg .brikke {
    opacity: 1;
    scale: 1;
  }
  .glir .brikke {
    transition:
      translate 200ms cubic-bezier(0.23, 1, 0.32, 1),
      opacity 120ms cubic-bezier(0.23, 1, 0.32, 1),
      scale 120ms cubic-bezier(0.23, 1, 0.32, 1);
  }
  .knapperad:disabled .brikke {
    border-color: var(--ink-4);
    box-shadow: none;
  }
  label {
    position: relative;
    z-index: 1;
    display: grid;
    place-content: center;
    justify-items: center;
    min-height: 44px;
    min-width: 92px;
    padding: 4px 18px;
    text-align: center;
    font-size: 16px;
    line-height: 1.25;
    color: var(--ink-2);
    cursor: pointer;
    border-radius: var(--r-kort);
    transition: background-color 120ms cubic-bezier(0.23, 1, 0.32, 1);
  }
  /* Skillestreken står mellom to svar som ikke er valgt eller under pekeren. */
  label + label::before {
    content: '';
    position: absolute;
    left: -2px;
    top: 12px;
    bottom: 12px;
    width: 1px;
    background: var(--rule-strong-color);
  }
  label.valgt::before,
  label.etter-valgt::before,
  label:hover::before,
  label:hover + label::before {
    background: transparent;
  }
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  label:hover {
    background: color-mix(in srgb, var(--surface) 65%, transparent);
    color: var(--ink);
  }
  label.valgt {
    color: var(--ink);
  }
  label.valgt:hover {
    background: transparent;
  }
  label:has(input:focus-visible) {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
    z-index: 2;
  }
  .knapperad:disabled label {
    color: var(--ink-4);
    cursor: default;
    background: transparent;
  }
  .knapperad:disabled input {
    cursor: default;
  }
  /* Et langt merke, som brevet en innsigelse sto i, brytes mellom ordene (WCAG 1.4.10). */
  small {
    text-wrap: balance;
    font-size: 12px;
    color: var(--ink-4);
  }
  .fjern {
    margin-top: var(--spacing-2);
  }
  .feilmelding {
    margin-top: var(--spacing-2);
    color: var(--danger);
    font-size: 14px;
    font-weight: 500;
  }
  @media (prefers-reduced-motion: reduce) {
    label,
    .brikke,
    .glir .brikke {
      transition: none;
    }
  }
  /* På smal skjerm fyller raden bredden, og kolonnene deler den likt. Et ord deles ikke; får det
     ikke plass, står svarene under hverandre (#3041). */
  @media (max-width: 480px) {
    .spor {
      display: grid;
    }
    label {
      min-width: 0;
      padding: 4px 8px;
      font-size: 14px;
    }
  }
  .spor.stablet {
    display: grid;
    grid-auto-flow: row;
    grid-auto-rows: 1fr;
    grid-auto-columns: auto;
  }
  .stablet .brikke {
    right: 3px;
    bottom: auto;
    width: auto;
    height: calc((100% - 6px) / var(--antall));
    translate: 0 calc(var(--plass) * 100%);
  }
  .stablet label {
    min-width: 0;
    padding: 6px 12px;
  }
  .stablet label + label::before {
    left: 12px;
    right: 12px;
    top: -2px;
    bottom: auto;
    width: auto;
    height: 1px;
  }
</style>
