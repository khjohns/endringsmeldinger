<!--
  Datoene ved spørsmålet om varselet i svarskjemaet: når TE ble klar over forholdet, når kravet
  ble sendt og avstanden mellom dem. Er datoen for kravet eller varselet rettet, står datoen som
  gjelder, med brevet den kommer fra (U-6 i BF-50, MM-U63). Byggherren vurderer selv om varselet kom
  i tide.
-->
<script lang="ts">
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { medRettingenePaaDagen, sakenPaaDagen } from '#lib/kjernesak/kontekst.svelte.ts';
  import { brevMedElement, klarOverForholdet, rettetDato } from './lesing';
  import { kravbrevetI, kravetSendt, rettedeDatoer } from './svarskjema';
  import Datorader, { type Datorad } from './Datorader.svelte';
  import { SKJEMA, brevref, dato, kalenderdager } from './tekster';

  let {
    u,
    spor,
    gjelder,
    krav,
    svaretSendt = null,
    foerst = [],
    medDatoen = false,
    id,
  }: {
    u: Utledning;
    spor?: 'vederlag' | 'frist';
    /** Varselet eller kravet ved et enkelt valg om rettidighet. */
    gjelder?: string;
    /** Kravversjonen svaret gjelder når det er lagt til. */
    krav?: string;
    /**
     * Dagen et svar lagt til oppgir at det ble sendt. Da gjelder rettingene sendt til og med den
     * dagen, som kjernen leser svaret med (OV-U98, punkt 8 i MM-U59).
     */
    svaretSendt?: string | null;
    /** Radene over datoen for varselet, som datoen totalentreprenøren oppgir etter § 34.1.3. */
    foerst?: readonly Datorad[];
    /** Med `gjelder`: datoen varselet ble sendt står også når den ikke er rettet. */
    medDatoen?: boolean;
    id?: string;
  } = $props();
  const R = SKJEMA.datorader;

  const paaDagen = $derived(sakenPaaDagen(u, svaretSendt));
  const rettet = (id: string | undefined) =>
    id ? rettetDato(medRettingenePaaDagen(paaDagen), id) : null;
  // Datoene for kravet. `null` ved et enkelt valg.
  const kravet = $derived.by(() => {
    if (!spor) return null;
    const kravId = krav ?? u.spor[spor].gjeldendeKrav?.id;
    const kravbrevet = (kravId ? brevMedElement(u, kravId) : null) ?? kravbrevetI(u, spor);
    const klarOver = klarOverForholdet(u);
    const { krav: kravetRettet, varsel: varseletRettet } = rettedeDatoer(
      paaDagen,
      kravId,
      spor === 'frist' ? '33.4' : '34.1.2'
    );
    const kravSendt = kravetRettet?.dato ?? kravetSendt(kravbrevet);
    return { kravbrevet, klarOver, kravetRettet, varseletRettet, kravSendt };
  });
  const varseletRettetDato = $derived(kravet ? null : rettet(gjelder));

  const radene = $derived.by((): Datorad[] => {
    if (!kravet) {
      const d = varseletRettetDato;
      if (d) return [...foerst, { navn: R.varslet, verdi: dato(d.dato), kilde: R.rettetI(d.brev) }];
      const b = medDatoen && gjelder ? brevMedElement(u, gjelder) : null;
      const sendtDato = b && kravetSendt(b);
      return [
        ...foerst,
        ...(b && sendtDato ? [{ navn: R.varslet, verdi: dato(sendtDato), kilde: brevref(b) }] : []),
      ];
    }
    const { kravbrevet, klarOver, kravetRettet, varseletRettet, kravSendt } = kravet;
    // Med en egen rettet dato for varselet, og i fristen, måles tiden til kravet, som i linja
    // «… til kravet ble sendt» (#3018).
    const tilKravet = Boolean(varseletRettet) || spor === 'frist';
    return [
      ...foerst,
      ...(klarOver
        ? [
            {
              navn: R.klarOverForholdet,
              verdi: dato(klarOver.dato),
              kilde: R.oppgittI(klarOver.brev),
            },
          ]
        : []),
      ...(varseletRettet
        ? [
            {
              navn: R.varslet,
              verdi: dato(varseletRettet.dato),
              kilde: R.rettetI(varseletRettet.brev),
            },
          ]
        : []),
      {
        navn: tilKravet ? R.kravetSendt : R.varslet,
        verdi: dato(kravSendt ?? kravbrevet.registrert),
        kilde: kravetRettet ? R.rettetI(kravetRettet.brev) : brevref(kravbrevet),
      },
      ...(klarOver && kravSendt
        ? [
            {
              navn: tilKravet ? R.tidTilKravet : R.tidBrukt,
              verdi: R.kalenderdager(kalenderdager(klarOver.dato, kravSendt)),
              sum: true,
            },
          ]
        : []),
    ];
  });
</script>

{#if radene.length}<Datorader rader={radene} {id} />{/if}
