/**
 * Fristene som finnes før `20261222180000_dagmulkt_for_kontrakten.sql`, gir samme dagmulkt etter den
 * (resultat 8 i #3248). Dagmulkten er regnet for hånd etter GFK-U29 punkt 4 og 9. Kan ikke en sats
 * per type gi samme dagmulkt, stopper migrasjonen, og ingenting er endret.
 *
 * Krever `KOE_SQLSERVER_TILKOBLING`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Fristtype } from '../kontraktsfrister.ts';
import { lesMigrasjoner, migrer } from '../migrering.ts';
import { lesObjekter } from '../objekter.ts';
import { lesFristtabell } from '../registrering.ts';
import { opprettTestbase, slettAlle, SQLSERVER_TILKOBLING, type Testbase } from './sqlserver.ts';

const DAGMULKT = '20261222180000';

const AV_SUMMEN = "1, N'kontraktssum', 1, 3000, NULL, NULL";
const AV_DELEN = "1, N'delens_verdi', 1, 1500, 40000000, NULL";
const fast = (beloep: number) => `1, N'fast_beloep', NULL, NULL, NULL, ${beloep}`;
const UTEN_SATS = '1, NULL, NULL, NULL, NULL, NULL';
const IKKE_DAGMULKT = '0, NULL, NULL, NULL, NULL, NULL';

/** Fristene i hver kontrakt, med typen og dagmulkten etter migrasjonen. Summen er 120 mill. kr. */
const KONTRAKTENE: Record<string, [string, string, Fristtype, number | null][]> = {
  alle_grunnlagene: [
    ['Overtakelse', AV_SUMMEN, 'overtakelsesfrist', 120_000],
    ['Utomhus', AV_SUMMEN, 'overtakelsesfrist', 120_000],
    ['Tett bygg', AV_DELEN, 'delfrist', 40_000],
    ['Uten sats', UTEN_SATS, 'delfrist', null],
    ['Oppstart', IKKE_DAGMULKT, 'delfrist', null],
  ],
  fast_for_overtakelsen: [
    ['Overtakelse', fast(7500), 'overtakelsesfrist', 7500],
    ['Tett bygg', AV_DELEN, 'delfrist', 40_000],
    ['Uten sats', UTEN_SATS, 'delfrist', null],
  ],
  fast_for_delfristen: [
    ['Overtakelse', AV_SUMMEN, 'overtakelsesfrist', 120_000],
    ['Tett bygg', fast(2500.5), 'delfrist', 2500.5],
  ],
  ingen_satser: [['Overtakelse', UTEN_SATS, 'overtakelsesfrist', null]],
};
const UMULIGE: Record<string, string[]> = {
  to_faste: [fast(7500), fast(5000)],
  uten_sats_og_fast_delfrist: [AV_SUMMEN, fast(2500), UTEN_SATS],
  to_promiller: [AV_SUMMEN, "1, N'kontraktssum', 2, 3000, NULL, NULL"],
  'fast_og_delens_verdi_100%s': [AV_SUMMEN, fast(2500), AV_DELEN],
};

describe.skipIf(!SQLSERVER_TILKOBLING)('dagmulkten flyttes til kontrakten', () => {
  let base: Testbase;

  const registrer = async (prosjekt: string, frister: [string, string][]) => {
    await base.pool
      .request()
      .input('p', prosjekt)
      .query(
        `INSERT koe.projects (id, name, organisasjon_id, is_active) VALUES (@p, N'P', N'org', 1);
       INSERT koe.kontraktssum (prosjekt_id, kontraktssum) VALUES (@p, 120000000)`
      );
    for (const [i, [navn, sats]] of frister.entries())
      await base.pool
        .request()
        .input('p', prosjekt)
        .input('id', i + 1)
        .input('navn', navn)
        .query(
          `INSERT koe.kontraktsfrist (prosjekt_id, frist_id, navn, dato, dagmulktbelagt, satsgrunnlag,
           promille, minstebeloep, delens_verdi, beloep_per_dag)
         VALUES (@p, @id, @navn, '2027-06-30', ${sats})`
        );
  };

  beforeAll(async () => {
    base = await opprettTestbase('dagmulkt');
    await migrer(
      base.pool,
      lesMigrasjoner().filter((f) => f.versjon < DAGMULKT)
    );
    for (const [prosjekt, frister] of Object.entries(KONTRAKTENE))
      await registrer(
        prosjekt,
        frister.map(([navn, sats]) => [navn, sats])
      );
  }, 480_000);
  afterAll(async () => {
    if (base) await slettAlle(base);
  }, 120_000);

  it('stopper og nevner kontraktene når frister av samme type har ulik sats, og ingenting er endret', async () => {
    for (const [prosjekt, satser] of Object.entries(UMULIGE))
      await registrer(
        prosjekt,
        satser.map((sats, i) => [`F${i}`, sats])
      );
    const feil = await migrer(base.pool, lesMigrasjoner()).catch((x: unknown) => x);
    const melding = String((feil as Error).message);
    for (const prosjekt of Object.keys(UMULIGE)) expect(melding).toContain(prosjekt);
    for (const prosjekt of Object.keys(KONTRAKTENE)) expect(melding).not.toContain(prosjekt);
    const { recordset } = await base.pool
      .request()
      .query('SELECT COUNT(satsgrunnlag) AS satser FROM koe.kontraktsfrist');
    expect(recordset[0].satser).toBeGreaterThan(0);
    for (const prosjekt of Object.keys(UMULIGE))
      await base.pool
        .request()
        .input('p', prosjekt)
        .query('DELETE koe.kontraktsfrist WHERE prosjekt_id = @p');
  }, 120_000);

  it('hver frist har samme dagmulkt som før, og typen satsen gjelder', async () => {
    await migrer(base.pool, lesMigrasjoner(), lesObjekter());
    for (const [prosjekt, frister] of Object.entries(KONTRAKTENE)) {
      const tabell = await lesFristtabell(base.pool, prosjekt);
      expect(
        tabell.frister.map((f) => [f.navn, f.fristtype, f.sats]),
        prosjekt
      ).toEqual(frister.map(([navn, , type, sats]) => [navn, type, sats]));
    }
    expect((await lesFristtabell(base.pool, 'alle_grunnlagene')).satser).toEqual({
      overtakelsesfrist: { promille: 1, minstebeloep: 3000 },
      delfrist: { promille: 1, minstebeloep: 1500 },
    });
  }, 120_000);
});
