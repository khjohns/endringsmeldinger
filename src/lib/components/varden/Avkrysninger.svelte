<!--
  Flere avkrysninger i én gruppe, som kort med samme høyde og flate som valgkortene i `Valg`:
  konsekvensene og kravene en post i endringsordren gjelder (#3000). Kortene står på én rad, eller
  under hverandre med `stablet` når teksten er lang (`Valg`, `system.md`).
-->
<script lang="ts" generics="T extends string">
  let {
    id,
    spoersmaal,
    hjelp,
    valg,
    erValgt,
    onendre,
    feil = null,
    stablet = false,
  }: {
    /** ID-en til gruppen, som oppsummeringen over feilene lenker til. */
    id: string;
    spoersmaal: string;
    hjelp?: string;
    /** `forklaring` står dempet etter teksten. Et `laast` valg kan ikke krysses av eller ut. */
    valg: readonly {
      verdi: T;
      tekst: string;
      /** Hver linje står for seg. */
      forklaring?: string | readonly string[];
      laast?: boolean;
    }[];
    erValgt: (verdi: T) => boolean;
    onendre: (verdi: T, valgt: boolean) => void;
    feil?: string | null;
    stablet?: boolean;
  } = $props();

  const beskrivelse = $derived(
    [hjelp ? `${id}-hjelp` : undefined, feil ? `${id}-feil` : undefined]
      .filter(Boolean)
      .join(' ') || undefined
  );
  const linjene = (f: string | readonly string[] | undefined): readonly string[] =>
    typeof f === 'string' ? [f] : (f ?? []);
</script>

<fieldset class="gruppe" {id} tabindex="-1" aria-describedby={beskrivelse}>
  <legend>{spoersmaal}</legend>
  {#if hjelp}<p class="hjelp" id={`${id}-hjelp`}>{hjelp}</p>{/if}
  {#if feil}<p class="feil" id={`${id}-feil`}>{feil}</p>{/if}
  <div class="avkrysningene" class:stablet>
    {#each valg as v (v.verdi)}
      <label class:valgt={erValgt(v.verdi)} class:laast={v.laast}>
        <input
          type="checkbox"
          checked={erValgt(v.verdi)}
          disabled={v.laast}
          onchange={(e) => onendre(v.verdi, e.currentTarget.checked)}
        />
        <span
          >{v.tekst}{#each linjene(v.forklaring) as linje, i (i)}
            <span class="forklaring">{linje}</span>{/each}</span
        >
      </label>
    {/each}
  </div>
</fieldset>

<style>
  .gruppe {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-2);
    border: 0;
    padding: 0;
    margin: 0;
    min-width: 0;
  }
  .gruppe:focus {
    outline: none;
  }
  .gruppe legend {
    font-weight: 600;
    color: var(--ink);
    margin-bottom: var(--spacing-1);
  }
  .hjelp {
    margin: 0;
    color: var(--ink-3);
    font-size: 14px;
  }
  .feil {
    margin: 0;
    color: var(--danger);
    font-size: 14px;
    font-weight: 500;
  }
  /* Kortene på én rad, som «Ja» og «Nei» i `Knapperad` (`Valg`, prototypen). */
  .avkrysningene {
    display: flex;
    flex-wrap: wrap;
    gap: var(--spacing-2);
  }
  .avkrysningene.stablet {
    flex-direction: column;
    align-items: stretch;
  }
  /* Samme høyde og flate som valgkortene i `Valg`, så målet er stort nok (WCAG 2.5.5). */
  label {
    display: flex;
    align-items: center;
    gap: var(--spacing-3);
    min-height: 48px;
    padding: var(--spacing-2) var(--spacing-4);
    border: 1px solid var(--rule-strong-color);
    border-radius: var(--r-felt);
    background: var(--surface);
    color: var(--ink);
    font-weight: 500;
    cursor: pointer;
  }
  label:hover {
    background: var(--surface-inset);
  }
  label.valgt {
    background: var(--surface-selected);
    border-color: var(--ink);
  }
  /* Som et valg som ikke kan endres i `Valg`: dempet, med pekeren for det. */
  label.laast {
    border-color: var(--rule-strong-color);
    background: var(--surface-inset);
    color: var(--ink-3);
    cursor: not-allowed;
  }
  label:has(input:focus-visible) {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  input {
    flex: none;
  }
  .forklaring {
    display: block;
    color: var(--ink-3);
    font-size: 14px;
    font-weight: 400;
  }
</style>
