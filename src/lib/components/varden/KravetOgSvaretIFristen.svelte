<!--
  Kravet og byggherrens svar med vilkårene for hver frist (BF-45, KA-U74).
-->
<script lang="ts">
  import { dager } from '#kjerne/frosset/tekst.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { datoVedFristkrav } from '#lib/kjernesak/fristsvar.ts';
  import { fordelSvarene, svareneFoer } from './innsigelser';
  import Svarutfelling from './Svarutfelling.svelte';
  import { forholdetIKortet } from './svarvilkaar';
  import Forbeholdet from './Forbeholdet.svelte';
  import Tidligeresvar from './Tidligeresvar.svelte';
  import Gjeldendefrist from './Gjeldendefrist.svelte';
  import Dokumentsier from './Dokumentsier.svelte';
  import { endringsordrenFor, type EndringsordrenISaken } from './endringsordresvaret';
  import Endringsordrenavn from './Endringsordrenavn.svelte';
  import Kravkort from './Kravkort.svelte';
  import Maalrad, { maalestokken } from './Maalrad.svelte';
  import Standpunktliste from './Standpunktliste.svelte';
  import type { Brevet, Fristtabellen, Sideprops } from './lesing';
  import { ENDRINGSORDREN, FRISTEN, FRISTSVAR, VEDERLAGET } from './tekster';
  import { tidligereSvarI } from './tekster/standpunktliste';
  import { gjeldendeFrist, stoerstAntall, type KravetOgSvaretIFristen } from './fristoversikt';

  let {
    k,
    u,
    alle,
    endringsordren = null,
    fristtabell,
    onforholdet,
    sporvisning = null,
  }: {
    k: KravetOgSvaretIFristen;
    u: Utledning;
    /** Brevene i saken (`brevene(u)`). */
    alle: Brevet[];
    endringsordren?: EndringsordrenISaken | null;
    fristtabell: Fristtabellen;
    /** Brukeren går til siden for forholdet fra forbeholdet. */
    onforholdet?: () => void;
    /** Senkningen og enighetene om eldre svar (S-1 og S-2 i #2014). */
    sporvisning?: Sideprops['sporvisning'];
  } = $props();
  const uid = $props.id();
  const forhold = $derived(forholdetIKortet(u, 'frist', alle));

  /** Svaret hadde vilkåret om forholdet, og endringsordren er nå svaret på det (EO-U49 punkt 15). */
  const endringsordrenSvarer = $derived(u.avklartVedEndringsordren && k.felles.grunner.length > 0);

  const tidligere = $derived(svareneFoer(u, 'frist', k.svarbrev?.id ?? null));

  const svart = $derived(k.svarbrev !== null);
  /** Svaret i brevet når endringsordren er byggherrens siste svar på kravet (EO-U49 punkt 69). */
  const erstattet = $derived(endringsordrenFor(u, 'frist') === 'svaret' ? k.svarbrev : null);
  /** Et krav som er trukket eller falt bort, har ikke ny frist (EO-U76 punkt 1). */
  const staar = $derived(u.spor.frist.gjeldendeKrav !== null);
  const nyFristVed = (fristId: number | null, dagene: number) => {
    const d = staar ? fristtabell.datoer.find((d) => d.fristId === fristId) : undefined;
    return d ? datoVedFristkrav(d, dagene) : null;
  };
  const medNyFrist = $derived(k.frister.some((f) => nyFristVed(f.fristId, f.krevd)?.nyDato));
  const stoerst = $derived(stoerstAntall(k));
  const { trinn, andel, steg, ende } = $derived(maalestokken(stoerst, true));
</script>

<Kravkort
  tittel={FRISTEN.kortet}
  kilde={VEDERLAGET.kilde(k.kravbrev, erstattet ? null : k.svarbrev)}
  {steg}
>
  {#if erstattet}
    <p class="erstattet">
      <Endringsordrenavn eo={endringsordren} />
      {ENDRINGSORDREN.erSvaret('frist')}
    </p>
  {/if}
  {#if k.felles.grunner.length || k.felles.standpunkter.length}
    <section class="del" aria-labelledby={`${uid}-alle`}>
      <h3 id={`${uid}-alle`}>
        {k.frister.some((f) => f.gjelderIkke.length) ? FRISTEN.vurderingen : FRISTEN.forAlle}
      </h3>
      <Standpunktliste
        liste={k.felles}
        nivaa="h4"
        leder
        {tidligere}
        {...erstattet ? { overskrift: tidligereSvarI(erstattet) } : {}}
      />
    </section>
  {/if}

  <section class="del" aria-labelledby={svart ? `${uid}-per` : undefined}>
    {#if svart}<h3 id={`${uid}-per`}>{FRISTEN.perFrist}</h3>{/if}
    {#if k.forbehold && forhold.vilkaar.length && !erstattet}
      <p class="dempet">{VEDERLAGET.senereVilkaar(forhold.vilkaar)}</p>
    {:else if (forhold.betingelse || endringsordrenSvarer) && !k.forbehold}
      <p class="dempet">
        {erstattet ? VEDERLAGET.tidligereBetinget(erstattet) : VEDERLAGET.betinget}
      </p>
      {#if endringsordrenSvarer}<p class="dempet">{VEDERLAGET.endringsordrenErSvaret}</p>{/if}
    {/if}
    <p class="dempet">
      {FRISTEN.kalenderdager}{medNyFrist ? ` ${FRISTEN.nyFristRegnes}` : ''}
    </p>

    {#each k.frister as f (f.id)}
      {@const alternativer = f.dager?.alternativer ?? []}
      {@const g = gjeldendeFrist(f.fristId, fristtabell)}
      {@const krav = nyFristVed(f.fristId, f.krevd)}
      <section class="frist" aria-labelledby={`${uid}-${f.id}`}>
        <h4 id={`${uid}-${f.id}`}>
          {#if f.nummer}<span class="nr">{FRISTEN.frist(f.nummer)}</span>{/if}
          {f.navn}
        </h4>
        <Gjeldendefrist
          {g}
          registrert={f.fristId !== null}
          sakslenke={fristtabell.sakslenke}
          tillegg={krav?.bestridt && g?.art === 'kjent'
            ? FRISTEN.erstatter(
                krav.bestridt,
                g.forlengelser.reduce((sum, x) => sum + x.dager, 0)
              )
            : null}
        />
        {#each f.gjelderIkke as hjemmel (hjemmel)}
          <p class="dempet">{FRISTSVAR.gjelderIkke(hjemmel)}.</p>
        {/each}
        <ul class="rader" aria-label={f.navn}>
          <li>
            <Maalrad
              navn={FRISTEN.krevd}
              verdi={dager(f.krevd)}
              etter={krav?.nyDato ? FRISTEN.nyFrist(krav.nyDato) : null}
              andel={andel(f.krevd)}
              aapen={k.kravbrev.avsender === 'TE'}
              kompakt
              trinn={alternativer.length ? [] : trinn}
              {ende}
            />
          </li>
          {#if erstattet && (alternativer.length || f.avslag)}
            <li class="tidligere-svar">{tidligereSvarI(erstattet)}</li>
          {/if}
          {#each alternativer as l, i (l.ved)}
            {@const ny = nyFristVed(f.fristId, l.dager)?.nyDato}
            <li>
              <Maalrad
                navn={FRISTEN.alternativ(l.ved, f.dager!.innsigelser, erstattet !== null)}
                verdi={dager(l.dager)}
                etter={ny ? FRISTEN.nyFrist(ny) : null}
                andel={l.dager && l.dager !== alternativer[i - 1]?.dager ? andel(l.dager) : null}
                aapen={k.svarbrev?.avsender === 'TE'}
                kompakt
                dempet={i > 0}
                trinn={i === alternativer.length - 1 ? trinn : []}
                {ende}
              />
            </li>
          {/each}
        </ul>
        {#if f.avslag}
          <p class="avslag">{FRISTEN.avslag(f.avslag.begrunnelse)}</p>
        {/if}
      </section>
    {/each}
    {#if !svart}<p class="ikke-svart">
        <Dokumentsier {u} spor="frist" ikkeBesvart={FRISTEN.ikkeSvart} {endringsordren} />
      </p>
      {#each fordelSvarene([], tidligere).resten as svar (svar[0]!.standpunkt.id)}
        <Svarutfelling {svar} />
      {/each}
    {/if}
  </section>

  <Tidligeresvar {u} spor="frist" {sporvisning} svarbrev={k.svarbrev} />

  {#if k.forbehold && k.svarbrev}
    <Forbeholdet
      svarbrev={k.svarbrev}
      forholdssvar={forhold.brev}
      avklartVedEndringsordren={u.avklartVedEndringsordren}
      tidligere={erstattet !== null}
      {onforholdet}
    />
  {/if}
</Kravkort>

<style>
  .del + .del,
  .del + :global(.tidligere) {
    margin-top: var(--spacing-5);
    padding-top: var(--spacing-5);
    border-top: var(--rule-subtle);
  }
  h3 {
    margin-bottom: var(--spacing-2);
    font-size: 14px;
    font-weight: 600;
  }
  .tidligere-svar {
    margin-top: var(--spacing-2);
    font-size: 14px;
    font-weight: 600;
    color: var(--ink-2);
  }
  .erstattet {
    margin-bottom: var(--spacing-5);
    font-size: 14px;
    color: var(--ink-2);
  }
  .dempet,
  .avslag,
  .ikke-svart {
    white-space: pre-line;
    margin-top: 6px;
    font-size: 14px;
    color: var(--ink-2);
  }
  .dempet {
    margin-top: var(--spacing-2);
  }
  .frist {
    margin-top: var(--spacing-4);
    padding-top: var(--spacing-4);
    border-top: var(--rule-subtle);
  }
  h4 {
    font-size: 14px;
    font-weight: 600;
  }
  .nr {
    margin-right: var(--spacing-1);
    font-weight: 400;
    color: var(--ink-2);
  }
  .rader {
    display: grid;
    gap: var(--spacing-3);
    margin-top: var(--spacing-3);
  }
</style>
