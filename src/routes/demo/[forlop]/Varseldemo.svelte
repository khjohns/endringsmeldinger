<!-- BF-05, #2807. Det kombinerte brevet finnes bare i denne brukerprøven. -->
<script lang="ts">
  import { tick, type ComponentProps } from 'svelte';
  import NySak from '#lib/components/varden/NySak.svelte';
  import Brevkontroll from '#lib/components/varden/Brevkontroll.svelte';
  import Datofelt from '#lib/components/varden/Datofelt.svelte';
  import Linjefelt from '#lib/components/varden/Linjefelt.svelte';
  import Knapp from '#lib/components/varden/Knapp.svelte';
  import { dagensDato, NYSAK, VEDERLAGSVARSEL } from '#lib/components/varden/tekster/index.ts';
  import { kategoriFor, vedleggskart, type Forholdsvalg } from '#lib/components/varden/nysak.ts';
  import { VARSELNAVN } from '#lib/components/varden/tekster/felles.ts';
  import { varselposten } from '#lib/components/varden/varselrader.ts';
  import { kreverVederlagsvarsel, visVarslerINySak } from '#lib/kjernesak/demosak.ts';

  let props: ComponentProps<typeof NySak> = $props();
  const typer = ['33.4', '34.1.2', '34.1.3', '34.3.3', '34.4'] as const;
  type Type = (typeof typer)[number];
  const navn = {
    '33.4': 'Fristforlengelse',
    '34.1.2': 'Vederlagsjustering',
    '34.1.3': 'Nedsatt produktivitet eller forstyrrelser',
    '34.3.3': 'Justering av enhetsprisene',
    '34.4': 'Regningsarbeid',
  };
  const uid = $props.id();
  const maks = dagensDato();
  let valgt = $state<Type[]>([]);
  let dato = $state('');
  let provd = $state(false);
  let ferdig = $state(false);
  let neste = 3;
  let rader = $state({
    '34.1.3': [{ id: 2, tekst: '' }],
    '34.3.3': [{ id: 0, tekst: '' }],
    '34.4': [{ id: 1, tekst: '' }],
  });
  const feltId = (id: number) => uid + '-' + id;
  const mangler = (h: Type) =>
    h === '34.1.3'
      ? VEDERLAGSVARSEL.utgifter.mangler
      : h === '34.4'
        ? 'Oppgi arbeidet varselet gjelder'
        : 'Oppgi hva justeringen gjelder';
  const varsler = $derived(
    typer
      .filter((h) => valgt.includes(h))
      .flatMap((h) =>
        (h in rader ? rader[h as keyof typeof rader] : [{ id: -1, tekst: '' }]).map((r) => ({
          h,
          id: r.id,
          tekst: r.tekst.trim(),
        }))
      )
  );
  const linjer = $derived(
    varsler.map(({ h, id, tekst }) => ({
      lag: navn[h],
      tekst: id < 0 ? navn[h] : navn[h] + ' · ' + (tekst || mangler(h)),
    }))
  );
  const datoFeil = $derived(dato > maks ? 'Datoen kan ikke være etter brevdatoen.' : null);
  const feil = $derived(
    varsler.flatMap(({ h, id, tekst }) => {
      if (id >= 0 && !tekst) return [{ felt: feltId(id), melding: mangler(h) }];
      if (h === '34.1.3' && datoFeil) return [{ felt: uid + '-dato', melding: datoFeil }];
      return [];
    })
  );
  function gyldig() {
    provd = true;
    if (!feil.length) return true;
    const id = feil[0].felt;
    void tick().then(() => document.getElementById(id)?.focus());
    return false;
  }
  async function leggTil(h: '34.4' | '34.3.3') {
    const id = neste++;
    rader[h].push({ id, tekst: '' });
    await tick();
    document.getElementById(feltId(id))?.focus();
  }
  function hjelp(f: Forholdsvalg | null) {
    if (!f) return '';
    const { hovedkategori } = kategoriFor(f);
    if (hovedkategori === 'endring')
      return 'Ved endringer er varsel om vederlagsjustering valgfritt.';
    if (!kreverVederlagsvarsel(hovedkategori) || valgt.includes('34.1.2')) return '';
    const andre = varsler.filter(({ h }) => h !== '33.4' && h !== '34.1.2');
    if (!andre.length) return '';
    if (andre.length > 1)
      return 'Du har valgt varsler som også teller som varsel om vederlagsjustering.';
    return (
      'Varselet om ' +
      navn[andre[0].h].toLowerCase() +
      ' teller også som varsel om vederlagsjustering.'
    );
  }
  function tillegg(tekster: string[]) {
    return varsler.map(({ h }, i) => {
      const overskrift = VARSELNAVN[h];
      return {
        gjelder: 'demo-' + i,
        punkt: 'varsel-' + i,
        overskrift,
        laast: overskrift + '\n\n' + tekster[i],
      };
    });
  }
</script>

<NySak {...props} tillegg={{ felt, linjer, gyldig, kontroll }} />

{#snippet felt(forhold: Forholdsvalg | null)}
  <fieldset class="varsler">
    <legend>Varsler</legend>
    <p>Velg hvilke varsler du vil sende sammen med påberopelsen.</p>
    {#each typer as h (h)}
      <div class="rad">
        <label><input type="checkbox" value={h} bind:group={valgt} />{navn[h]}</label>
        {#if h === '34.1.2'}<p class="hjelp" aria-live="polite">{hjelp(forhold)}</p>{/if}
        {#if valgt.includes(h)}
          {#if h === '34.1.3'}
            <div class="detaljer">
              <Linjefelt
                id={feltId(rader[h][0].id)}
                etikett={VEDERLAGSVARSEL.utgifter.etikett}
                bredde="tekst"
                paakrevd
                bind:verdi={rader[h][0].tekst}
                feil={provd && !rader[h][0].tekst.trim() ? mangler(h) : null}
              />
              <Datofelt
                id={uid + '-dato'}
                etikett="Når ble du klar over at utgiftene ville påløpe?"
                {maks}
                valgfri
                bind:verdi={dato}
                feil={provd ? datoFeil : null}
              />
            </div>
          {:else if h === '34.4' || h === '34.3.3'}
            <div class="detaljer">
              {#each rader[h] as rad, i (rad.id)}
                <div>
                  <Linjefelt
                    id={feltId(rad.id)}
                    etikett={h === '34.4'
                      ? 'Arbeidet varselet gjelder'
                      : 'Hva gjelder justeringen?'}
                    bredde="tekst"
                    paakrevd
                    bind:verdi={rad.tekst}
                    feil={provd && !rad.tekst.trim() ? mangler(h) : null}
                  />
                  {#if i > 0}<Knapp variant="lenke" onclick={() => rader[h].splice(i, 1)}
                      >Fjern</Knapp
                    >{/if}
                </div>
              {/each}
              <Knapp variant="lenke" onclick={() => leggTil(h)}
                >{h === '34.4' ? 'Legg til et arbeid' : 'Legg til et forhold'}</Knapp
              >
            </div>
          {/if}
        {/if}
      </div>
    {/each}
    <p class="note">
      Når saken er opprettet, kan du sende krav fra «Vederlagsjustering» eller «Fristforlengelse» i
      saken.
    </p>
  </fieldset>
{/snippet}

{#snippet kontroll(
  brev: Omit<import('#lib/components/varden/Brevkontroll.svelte').TilBrevkontrollen, 'virkninger'>,
  u: import('#lib/components/varden/nysak.ts').Utfylling,
  tilbake: () => void
)}
  {@const tittel =
    (brev.tittel ?? '') +
    (varsler.length === 0 ? '' : varsler.length === 1 ? ' med varsel' : ' med varsler')}
  {@const tekster = visVarslerINySak(
    u.tittel,
    brev.kommando,
    vedleggskart(u.vedlegg),
    varsler.map(({ h, tekst }) =>
      varselposten({
        hjemmel: h,
        arbeid: tekst,
        klarOver: dato,
        utgifter: 'produktivitet',
        gjelder: tekst,
      })
    )
  )}
  {#if typeof tekster === 'string'}
    <section class="ferdig">
      <p role="alert">{tekster}</p>
      <Knapp variant="lenke" onclick={tilbake}>Tilbake til skjemaet</Knapp>
    </section>
  {:else if ferdig}
    <section class="ferdig" role="status">
      <h2>Sendingen er simulert</h2>
      <p>{tittel}</p>
      <p>
        Ingen sak er lagret. I en opprettet sak kan du sende krav fra «Vederlagsjustering» og
        «Fristforlengelse».
      </p>
      <Knapp
        variant="primaer"
        onclick={() => {
          ferdig = false;
          tilbake();
        }}>Tilbake til skjemaet</Knapp
      >
      <Knapp variant="lenke" onclick={props.onavbrutt}>Start på nytt</Knapp>
    </section>
  {:else}
    <Brevkontroll
      {...brev}
      {tittel}
      avsnitt={[...brev.avsnitt, ...tillegg(tekster)]}
      kjernesak={{
        part: 'TE',
        saksbilde: { tittel: u.tittel },
        sender: false,
        feil: null,
        send: async () => true,
        fjernFeil: () => {},
      }}
      svarerPaa={null}
      virkninger={['Dette er en brukerprøve. Ingen sak opprettes, og brevet sendes ikke.']}
      sendTekst="Simuler sending"
      tilbakeTil={NYSAK.tilbakeTil}
      ontilbake={tilbake}
      onsendt={() => {
        ferdig = true;
        window.scrollTo(0, 0);
      }}
    />
  {/if}
{/snippet}

<style>
  .varsler {
    min-width: 0;
    border: 0;
    padding: 0;
    margin: 0;
  }
  legend,
  h2 {
    font-size: 20px;
    font-weight: 700;
  }
  p {
    font-size: 14px;
    color: var(--ink-2);
    line-height: 1.5;
  }
  legend + p {
    margin: 4px 0 16px;
  }
  .rad {
    border-top: var(--rule);
    padding: 12px 0;
  }
  label {
    display: flex;
    align-items: baseline;
    gap: 12px;
    font-weight: 400;
    cursor: pointer;
  }
  input {
    width: 18px;
    height: 18px;
    flex: none;
    accent-color: var(--brand);
    align-self: flex-start;
    margin-top: 2px;
  }
  input:focus-visible {
    outline: 2px solid var(--control-focus);
    outline-offset: 3px;
  }
  .detaljer,
  .ferdig {
    display: grid;
    gap: 16px;
    justify-items: start;
  }
  .detaljer {
    margin: 12px 0 4px 30px;
    grid-template-columns: minmax(0, 1fr);
  }
  .detaljer > div {
    width: 100%;
  }
  .hjelp:not(:empty) {
    margin: 4px 0 0 30px;
  }
  .note {
    border-top: var(--rule);
    padding-top: 16px;
  }
  .ferdig {
    max-width: 640px;
    background: var(--surface);
    padding: 32px;
    border: var(--rule);
    border-radius: var(--r-kort);
  }
</style>
