<!--
  Datoene ved spørsmålet om varselet i svarskjemaet: når TE ble klar over forholdet, når varselet
  og kravet ble sendt, og tiden til varselet, eller til kravet når det er varselet. Er datoen for kravet eller varselet rettet, står datoen som
  gjelder, med brevet den kommer fra (U-6 i BF-50, MM-U63). Byggherren vurderer selv om varselet kom
  i tide.
-->
<script lang="ts">
  import {
    medRettingenePaaDagen,
    sakenPaaDagen,
    slikDenVises,
  } from '#lib/kjernesak/kontekst.svelte.ts';
  import type { Utledning } from '#kjerne/utledning/typer.ts';
  import { brevMedElement, klarOverForholdet, rettetDato, type Brevet } from './lesing';
  import { kravbrevetI, kravetSendt, rettedeDatoer } from './svarskjema';
  import Datoer from './Datoer.svelte';
  import Datorader, { type Datorad } from './Datorader.svelte';
  import { RETTING, SKJEMA, brevref, dato, kalenderdager } from './tekster';

  let {
    u,
    spor,
    gjelder,
    krav,
    sendt,
    svaretSendt = null,
    rader = false,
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
    /** Linjen om når kravet ble sendt, med sporets ord. */
    sendt?: (dato: string, brev: Brevet) => string;
    /**
     * Dagen et svar lagt til oppgir at det ble sendt. Da gjelder rettingene sendt til og med den
     * dagen, som kjernen leser svaret med (OV-U98, punkt 8 i MM-U59).
     */
    svaretSendt?: string | null;
    /** Datoene som rader med navn, dato og kilde, i svaret på vederlagskravet og fristkravet. */
    rader?: boolean;
    /** Radene over datoen for varselet, som datoen totalentreprenøren oppgir etter § 34.1.3. */
    foerst?: readonly Datorad[];
    /** Med `gjelder`: datoen varselet ble sendt står også når den ikke er rettet. */
    medDatoen?: boolean;
    id?: string;
  } = $props();
  /** Med det som er falt bort (OV-U144). Handlingene leser `u`. */
  const saken = $derived(slikDenVises(u));
  const R = SKJEMA.datorader;

  const paaDagen = $derived(sakenPaaDagen(u, svaretSendt));
  const rettet = (id: string | undefined) =>
    id ? rettetDato(medRettingenePaaDagen(paaDagen), id) : null;
  // Datoene for kravet, som linjene og radene viser hver på sin måte. `null` ved et enkelt valg.
  const kravet = $derived.by(() => {
    if (!spor || !sendt) return null;
    const kravId = krav ?? saken.spor[spor].gjeldendeKrav?.id;
    const kravbrevet = (kravId ? brevMedElement(u, kravId) : null) ?? kravbrevetI(u, spor);
    const klarOver = klarOverForholdet(u);
    const {
      krav: kravetRettet,
      varsel: varseletRettet,
      egetVarsel,
    } = rettedeDatoer(paaDagen, kravId, spor === 'frist' ? '33.4' : '34.1.2');
    const kravSendt = kravetRettet?.dato ?? kravetSendt(kravbrevet);
    // VS-U86 punkt 6–10: varselet svaret gjelder, når det ikke er kravet selv.
    const varselbrevet = egetVarsel ? brevMedElement(u, egetVarsel) : null;
    const varslet = varseletRettet?.dato ?? (varselbrevet && kravetSendt(varselbrevet));
    return {
      kravbrevet,
      klarOver,
      kravetRettet,
      varseletRettet,
      kravSendt,
      varselet: varselbrevet && varslet ? { brev: varselbrevet, dato: varslet } : null,
    };
  });
  const varseletRettetDato = $derived(kravet ? null : rettet(gjelder));

  const linjer = $derived.by(() => {
    if (!kravet || !sendt) {
      const dato = varseletRettetDato;
      return dato ? [{ tekst: RETTING.iSvaret(dato, 'varselet') }] : [];
    }
    const { kravbrevet, klarOver, kravetRettet, varseletRettet, kravSendt } = kravet;
    return [
      ...(klarOver ? [{ tekst: SKJEMA.klarOver(klarOver.dato, klarOver.brev) }] : []),
      ...(varseletRettet ? [{ tekst: RETTING.iSvaret(varseletRettet, 'varselet') }] : []),
      {
        tekst: kravetRettet
          ? RETTING.iSvaret(kravetRettet, 'kravet')
          : sendt(kravSendt ?? kravbrevet.registrert, kravbrevet),
      },
      ...(klarOver && kravSendt
        ? [
            {
              tekst: SKJEMA.avstand(kalenderdager(klarOver.dato, kravSendt)),
              art: 'avstand' as const,
            },
          ]
        : []),
    ];
  });

  const radene = $derived.by((): Datorad[] => {
    if (!rader) return [];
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
    const { kravbrevet, klarOver, kravetRettet, varseletRettet, kravSendt, varselet } = kravet;
    const tilKravet = spor === 'frist';
    const maaltTil = varselet?.dato ?? kravSendt;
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
      ...(varselet
        ? [
            {
              navn: R.varslet,
              verdi: dato(varselet.dato),
              kilde: varseletRettet ? R.rettetI(varseletRettet.brev) : brevref(varselet.brev),
            },
          ]
        : []),
      {
        navn: varselet || tilKravet ? R.kravetSendt : R.varslet,
        verdi: dato(kravSendt ?? kravbrevet.registrert),
        kilde: kravetRettet ? R.rettetI(kravetRettet.brev) : brevref(kravbrevet),
      },
      ...(klarOver && maaltTil
        ? [
            {
              navn: varselet ? R.tidTilVarselet : tilKravet ? R.tidTilKravet : R.tidBrukt,
              verdi: R.kalenderdager(kalenderdager(klarOver.dato, maaltTil)),
              sum: true,
            },
          ]
        : []),
    ];
  });
</script>

{#if rader}
  {#if radene.length}<Datorader rader={radene} {id} />{/if}
{:else if linjer.length}<Datoer {linjer} />{/if}
