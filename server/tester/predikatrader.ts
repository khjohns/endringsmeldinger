/**
 * Predikatene i `koe_sikkerhet.tilgang` og rader som prøver dem, for `radsikkerhet.test.ts` og
 * `planer.test.ts` (#3373). Radene varierer bare i kolonnene predikatene leser. De er ikke gyldige
 * saker, så nøklene og triggerne på tabellene slås av i testbasen.
 */

import type { sql, Testbase } from './sqlserver.ts';

export interface Predikat {
  tabell: string;
  type: 'FILTER' | 'BLOCK';
  operasjon: string;
  funksjon: string;
  argumenter: string;
}

export type Kilde = Pick<Testbase, 'pool'> | { pool: sql.Transaction };

export const spoer = async <T>(kilde: Kilde, tekst: string): Promise<T[]> =>
  (await (kilde.pool as sql.ConnectionPool).request().query<T>(tekst)).recordset;

export async function predikater(kilde: Kilde): Promise<Predikat[]> {
  const rader = await spoer<Omit<Predikat, 'funksjon' | 'argumenter'> & { definisjon: string }>(
    kilde,
    `SELECT OBJECT_NAME(target_object_id) AS tabell, predicate_type_desc AS type,
            ISNULL(operation_desc, N'') AS operasjon, predicate_definition AS definisjon
       FROM sys.security_predicates
      ORDER BY tabell, type, operasjon`
  );
  return rader.map(({ definisjon, ...rest }) => {
    const [, funksjon, argumenter] = /^\(\[koe_sikkerhet\]\.\[(\w+)\]\((.*)\)\)$/.exec(definisjon)!;
    return { ...rest, funksjon, argumenter };
  });
}

/** Kolonnene predikatet leser, som `tabell.kolonne`. */
export const lest = (p: Predikat) =>
  [...p.argumenter.matchAll(/\[(\w+)\]/g)].map((m) => `${p.tabell}.${m[1]}`);

export interface Kolonne {
  tabell: string;
  navn: string;
  type: string;
  lengde: number;
  noekkel: boolean;
}

const literal = (v: unknown) =>
  v === null ? 'NULL' : typeof v === 'number' ? String(v) : `N'${String(v)}'`;

export async function lagRader(base: Testbase) {
  const liste = await predikater(base);
  const tabeller = [...new Set(liste.map((p) => p.tabell))];
  const kolonner = await spoer<Kolonne>(
    base,
    `SELECT t.name AS tabell, c.name AS navn, TYPE_NAME(c.user_type_id) AS type,
            IIF(c.max_length < 0, 32, c.max_length / 2) AS lengde,
            CAST(ISNULL((SELECT 1 FROM sys.indexes i JOIN sys.index_columns ic
                           ON ic.object_id = i.object_id AND ic.index_id = i.index_id
                          WHERE i.object_id = t.object_id AND i.is_primary_key = 1
                            AND ic.column_id = c.column_id), 0) AS bit) AS noekkel
       FROM sys.tables t JOIN sys.columns c ON c.object_id = t.object_id
      WHERE t.object_id IN (SELECT target_object_id FROM sys.security_predicates)
        AND ((c.is_nullable = 0 AND (c.default_object_id = 0 OR c.name LIKE N'%_id'))
             OR CONCAT(t.name, N'.', c.name) IN (${liste.flatMap(lest).map(literal).join(', ')}))`
  );
  let teller = 0;
  /** En rad med verdiene som er gitt, og en unik verdi i hver annen påkrevd kolonne. */
  function innsetting(tabell: string, gitt: Record<string, unknown>, somUttrykk = literal) {
    const felt = kolonner
      .filter((k) => k.tabell === tabell)
      .map((k) => {
        if (k.navn in gitt) return [k.navn, somUttrykk(gitt[k.navn])];
        if (k.type === 'uniqueidentifier') return [k.navn, 'NEWID()'];
        if (k.type === 'nvarchar')
          return [k.navn, `LEFT(REPLACE(CAST(NEWID() AS nvarchar(36)), N'-', N''), ${k.lengde})`];
        if (k.type === 'varbinary') return [k.navn, '0x01'];
        if (k.type.startsWith('datetime')) return [k.navn, 'SYSUTCDATETIME()'];
        return [k.navn, k.type === 'tinyint' ? '1' : String(++teller)];
      });
    return { felt: felt.map((f) => f[0]).join(', '), verdier: felt.map((f) => f[1]).join(', ') };
  }
  return {
    tabeller,
    kolonner,
    innsetting,
    /** `INSERT` av raden som en egen setning. */
    rad(tabell: string, gitt: Record<string, unknown> = {}) {
      const { felt, verdier } = innsetting(tabell, gitt);
      return `INSERT koe.${tabell} (${felt}) VALUES (${verdier})`;
    },
    /** Slår av radsikkerheten, nøklene og triggerne, så radene kan legges inn. */
    utenVern: [
      'ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = OFF)',
      ...tabeller.map(
        (t) => `ALTER TABLE koe.${t} NOCHECK CONSTRAINT ALL; DISABLE TRIGGER ALL ON koe.${t}`
      ),
    ],
    medRadsikkerhet: 'ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = ON)',
  };
}
