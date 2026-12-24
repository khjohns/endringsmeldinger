<!--
  Tidslinja i sporet (Varden, valget 27.10 i #1331): datoene partene har oppgitt (ring), brev
  som er sendt (fylt prikk) og brev som er registrert (firkant), med kilden for hver. Brevet står
  med hva det gjør og nummeret i kilden, som i prototypen `grunnlagsoversikt.html`. Ingen
  dager mellom oppføringene: avstanden mellom to tilfeldige oppføringer kan se ut som et
  varslingsintervall. Står åpen fra starten og kan legges sammen (oppdragsgiver 29.10, #1391).
  På sidene for sporene heter den «Varsler og datoer» og har varslene som er gitt, med lenke til
  brevet i tråden, i stedet for brevene (U-3, U-8 og U-9 i BF-52).
-->
<script lang="ts">
  import { ChevronRight } from 'lucide-svelte';
  import type { Brevet, OppgittDato } from './lesing';
  import type { Datolinje } from './tidslinjelinjene';
  import type { Innsigelseslinje, Varsellinje } from './varsellinjene';
  import { OPPGITT, TIDSLINJE, VARSLENE, dato, kl, type Lenketekst } from './tekster';

  let {
    linjer = [],
    brev = [],
    datoer = [],
    utfylt = [],
    frister = [],
    varsler = [],
    innsigelser = [],
    onles,
    tittel = TIDSLINJE.tittel,
    aapen = true,
    fasteFrister = false,
  }: {
    /** Datoene i sakens brev ved siden av et skjema, som kortes ned når de er mange (U-10 i BF-52). */
    linjer?: readonly Datolinje[];
    brev?: Brevet[];
    datoer?: OppgittDato[];
    /** Datoene i et brev som ennå ikke er sendt, med teksten skjemaet gir dem. */
    utfylt?: { naar: string; hva: string; kilde: string }[];
    /** Fristene i kontrakten i en egen gruppe (BF-20 U-5). */
    frister?: { noekkel: string; naar: string; hva: string; kilde: string; krevd: boolean }[];
    /** Varslene som er gitt, med brevet (U-3 i BF-52). */
    varsler?: Varsellinje[];
    /** Innsigelsene som ikke står mot noen kravpost, med brevet. */
    innsigelser?: Innsigelseslinje[];
    /**
     * Åpner brevet i tråden fra lenken ved et varsel, som lenken i datolinja i tråden: brevet
     * vises og lukkes ikke om det alt vises (`beholdFokus`).
     */
    onles?: (id: string, beholdFokus?: boolean) => void;
    tittel?: string;
    aapen?: boolean;
    fasteFrister?: boolean;
  } = $props();

  type Oppfoering = {
    noekkel: string;
    naar: string;
    merke: 'oppgitt' | 'sendt' | 'registrert';
    /** Hva som skjedde, med brevet i setningen for en innsigelse. */
    hva: string | (Lenketekst & { brev: Brevet });
    kilde?: string;
    /** Arbeidet et varsel gjelder, under navnet. */
    arbeid?: string | null;
    /** Det en innsigelse gjaldt da den ble fremsatt. */
    gjaldt?: { etikett: string; navn: string } | null;
    /** Hvorfor innsigelsen ikke står mot noen kravpost, med brevet det følger av. */
    aarsaker?: (Lenketekst & { brev: Brevet })[];
    /** Kravpostene byggherren ikke har tatt stilling til innsigelsen for (VS-U132). */
    uavklart?: string | null;
    /** Brevet kilden lenker til. */
    brev?: Brevet;
    /** Linjene under navnet i et skjema (U-11). */
    tillegg?: readonly string[];
    /** Står ikke når tidslinja er kortet ned (U-13). */
    kanSkjules?: boolean;
  };

  const oppfoeringer = $derived<Oppfoering[]>(
    [
      // To parter kan oppgi samme dato i samme brev, så datoene skilles på plassen (#1393).
      // Datoen avsenderen oppgir for registrert korrespondanse står én gang, på brevet (OV-U85).
      ...datoer
        .filter(
          (d) =>
            !(
              d.hva === 'sendt' &&
              brev.some((b) => b.id === d.brev.id && b.art === 'registrert' && b.sendt === d.dato)
            )
        )
        .map(
          (d, i): Oppfoering => ({
            noekkel: `oppgitt-${i}`,
            naar: d.dato,
            merke: 'oppgitt',
            hva: OPPGITT[d.hva],
            kilde: TIDSLINJE.oppgitt(d.oppgittAv, d.brev),
          })
        ),
      ...linjer.map(({ hoved, ...l }): Oppfoering => ({ ...l, kanSkjules: !hoved })),
      ...utfylt.map((d, i): Oppfoering => ({ noekkel: `utfylt-${i}`, merke: 'oppgitt', ...d })),
      ...varsler.map(
        (v): Oppfoering => ({
          noekkel: v.noekkel,
          naar: v.naar,
          merke: v.gitt === 'lagt_til' ? 'registrert' : 'sendt',
          hva: VARSLENE.navn(v.hjemmel),
          arbeid: v.arbeid,
          kilde: VARSLENE.gittI(v.hjemmel, v.gitt),
          brev: v.brev,
        })
      ),
      ...innsigelser.map(
        (i): Oppfoering => ({
          noekkel: i.noekkel,
          naar: i.naar,
          merke: i.brev.art === 'registrert' ? 'registrert' : 'sendt',
          hva: { ...VARSLENE.innsigelse(i.hjemmel), brev: i.brev },
          gjaldt: VARSLENE.innsigelsenGjaldt(i.kravposter, i.arbeid),
          aarsaker: i.aarsaker.map((a) => ({
            ...VARSLENE.aarsaken(a.art, a.post),
            brev: a.brev,
          })),
          uavklart: i.uavklartFor && VARSLENE.uavklartInnsigelse(i.uavklartFor),
        })
      ),
      ...brev.map(
        (b): Oppfoering => ({
          noekkel: b.id,
          // Registrert korrespondanse står på datoen avsenderen oppgir (OV-U85, #1596).
          naar: b.sendt ?? b.registrert,
          merke: b.art === 'registrert' ? 'registrert' : 'sendt',
          hva: TIDSLINJE.hva(b),
          kilde:
            b.art === 'registrert'
              ? TIDSLINJE.registrert(b.lagtTilAv, b.registrert)
              : `${TIDSLINJE.sendt(b.avsender, b)} ${kl(b.registrert)}`,
        })
      ),
    ].sort((a, b) => a.naar.localeCompare(b.naar))
  );
  /** U-13: flest oppføringer tidslinja viser før den kortes ned. */
  const FLEST = 10;
  let visAlle = $state(false);
  const noen = $derived(oppfoeringer.filter((o) => !o.kanSkjules));
  const kanKortes = $derived(oppfoeringer.length > FLEST && noen.length < oppfoeringer.length);
  const viste = $derived(kanKortes && !visAlle ? noen : oppfoeringer);
  const uid = $props.id();
  const fristene = $derived([...frister].sort((a, b) => a.naar.localeCompare(b.naar)));
</script>

{#snippet medBrevet({ foer, brev: b, etter }: Lenketekst & { brev: Brevet })}
  {foer}
  {#if onles && b.avsnitt}<button type="button" class="brevlenke" onclick={() => onles(b.id, true)}
      >{VARSLENE.brev(b)}</button
    >{:else}{VARSLENE.brev(b)}{/if}{etter}
{/snippet}

{#snippet fristliste()}
  {#if fristene.length}
    <p class="gruppe" id={`${uid}-fristene`}>{TIDSLINJE.fristene}</p>
    <ol class="liste" aria-labelledby={`${uid}-fristene`}>
      {#each fristene as f (f.noekkel)}
        <li class="rad">
          <span class="merke {f.krevd ? 'merke-sendt' : 'merke-oppgitt'}" aria-hidden="true"></span>
          <div>
            <p class="naar">{dato(f.naar)}</p>
            <p class="hva">{f.hva}</p>
            {#if f.kilde}<p class="kilde">{f.kilde}</p>{/if}
          </div>
        </li>
      {/each}
    </ol>
  {/if}
{/snippet}
<section class="kort" aria-label={tittel}>
  {#if oppfoeringer.length || (fristene.length && !fasteFrister)}
    <details open={aapen}>
      <summary class="hode">
        <span class="tittel">{tittel}</span>
        {#if oppfoeringer.length}
          <span class="antall"
            >{viste.length < oppfoeringer.length
              ? TIDSLINJE.noenAv(viste.length, oppfoeringer.length)
              : TIDSLINJE.oppfoeringer(oppfoeringer.length)}</span
          >
        {/if}
        <ChevronRight size={16} aria-hidden="true" />
      </summary>
      {#if oppfoeringer.length}
        <ol class="liste" id={`${uid}-liste`}>
          {#each viste as o (o.noekkel)}
            <li class="rad">
              <span class="merke merke-{o.merke}" aria-hidden="true"></span>
              <div>
                <p class="naar">{dato(o.naar)}</p>
                <p class="hva">
                  {#if typeof o.hva === 'string'}{o.hva}{:else}{@render medBrevet(o.hva)}{/if}
                </p>
                {#if o.arbeid}<p class="arbeid">{o.arbeid}</p>{/if}
                {#each o.tillegg ?? [] as t (t)}<p class="arbeid">{t}</p>{/each}
                {#if o.gjaldt}<p class="arbeid">{o.gjaldt.etikett} <em>{o.gjaldt.navn}</em></p>{/if}
                {#each o.aarsaker ?? [] as a, nr (nr)}<p class="kilde">
                    {@render medBrevet(a)}
                  </p>{/each}
                {#if o.uavklart}<p class="kilde">{o.uavklart}</p>{/if}
                {#if o.brev}
                  <p class="kilde">
                    {@render medBrevet({ foer: o.kilde ?? '', etter: '', brev: o.brev })}
                  </p>
                {:else if o.kilde}
                  <p class="kilde">{o.kilde}</p>
                {/if}
              </div>
            </li>
          {/each}
        </ol>
        {#if kanKortes}
          <button
            type="button"
            class="brevlenke alle"
            aria-expanded={visAlle}
            aria-controls={`${uid}-liste`}
            onclick={() => (visAlle = !visAlle)}
            >{visAlle ? TIDSLINJE.visFaerre : TIDSLINJE.visAlle(oppfoeringer.length)}</button
          >
        {/if}
      {/if}
      {#if !fasteFrister}{@render fristliste()}{/if}
    </details>
    {#if fasteFrister}{@render fristliste()}{/if}
  {:else}
    <!-- Uten oppføringer er det ingenting å åpne, så hodet er ingen knapp (#1391). -->
    <div class="hode">
      <span class="tittel">{tittel}</span>
      {#if !fristene.length}<span class="antall">{TIDSLINJE.tom}</span>{/if}
    </div>
    {@render fristliste()}
  {/if}
</section>

<style>
  .kort {
    background: var(--surface);
    border: var(--rule);
    border-radius: var(--r-kort);
  }
  .hode {
    display: flex;
    align-items: center;
    gap: var(--spacing-2);
    min-height: 48px;
    padding: var(--spacing-3) var(--spacing-5);
  }
  /* Fyller kortet, så hjørnene følger kortets innerkant. Åpen fortsetter lista under. */
  summary {
    border-radius: calc(var(--r-kort) - 1px);
    cursor: pointer;
    list-style: none;
  }
  details[open] summary {
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
  }
  summary:hover {
    background: var(--surface-inset);
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  summary :global(svg) {
    color: var(--ink-3);
    transition: transform 150ms cubic-bezier(0.23, 1, 0.32, 1);
  }
  details[open] summary :global(svg) {
    transform: rotate(90deg);
  }
  @media (prefers-reduced-motion: reduce) {
    summary :global(svg) {
      transition: none;
    }
  }
  .tittel {
    font-size: 16px;
    font-weight: 600;
    margin-right: auto;
  }
  .antall {
    color: var(--ink-3);
    font-size: 12px;
  }
  .gruppe {
    padding: 0 var(--spacing-5) var(--spacing-3);
    color: var(--ink-3);
    font-size: 12px;
    font-weight: 600;
  }
  .liste {
    padding: 0 var(--spacing-5) var(--spacing-5);
    display: flex;
    flex-direction: column;
    gap: var(--spacing-4);
  }
  .rad {
    display: grid;
    grid-template-columns: 12px 1fr;
    gap: var(--spacing-3);
    align-items: start;
  }
  .merke {
    width: 10px;
    height: 10px;
    margin-top: 6px;
    border: 2px solid var(--ink-2);
  }
  .merke-oppgitt {
    border-radius: 50%;
    background: var(--surface);
  }
  .merke-sendt {
    border-radius: 50%;
    background: var(--ink-2);
  }
  .merke-registrert {
    background: var(--surface);
  }
  .naar {
    font-weight: 600;
    font-size: 14px;
  }
  .hva {
    font-size: 14px;
  }
  .kilde {
    color: var(--ink-3);
    font-size: 12px;
  }
  .arbeid {
    color: var(--ink-2);
    font-size: 14px;
  }
  .brevlenke {
    padding: 0;
    background: none;
    border: 0;
    font: inherit;
    color: var(--ink-2);
    text-decoration: underline;
    text-underline-offset: 2px;
    cursor: pointer;
  }
  .brevlenke:hover {
    color: var(--ink);
  }
  .brevlenke:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 2px;
  }
  /* På linje med teksten i oppføringene over. */
  .alle {
    display: block;
    min-height: 24px;
    margin: 0 0 var(--spacing-5) calc(12px + var(--spacing-3));
    font-size: 14px;
  }
  /* På sporsiden og under panelet i skjemaet står tidslinja uten ramme, på aksen til innholdet over (#2911). */
  :global(.sporlesing) .liste,
  :global(.skjemaflate:not(.leser)) :is(.hode, .gruppe, .liste) {
    padding-inline: 0;
  }
  :global(.sporlesing) .hode {
    padding-inline: 0;
    min-height: var(--varden-seksjonshode);
  }
  @media (min-width: 1181px) {
    :global(.sporlesing) .tittel {
      font-size: 18px;
      font-weight: 700;
    }
  }
</style>
