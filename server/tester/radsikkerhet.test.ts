/**
 * Radsikkerheten kaller hver regel gjennom en skalar funksjon som ikke bygges inn i planene
 * (#3373). Reglene er de samme, så testene her setter regelen direkte i policyen og krever samme
 * utfall for hver rolle, tabell og operasjon. Hva utfallet skal være, prøves i `tilgang.test.ts`,
 * `godkjenning.test.ts`, `vedlegg.test.ts`, `levering.test.ts` og `jobber.test.ts`.
 */

import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lesMigrasjoner, migrer } from '../migrering.ts';
import {
  feilnummer,
  opprettTestbase,
  sql,
  SQLSERVER_TILKOBLING,
  type Testbase,
} from './sqlserver.ts';
import { lagRader, lest, type Predikat, predikater, spoer } from './predikatrader.ts';
import { kopierMigrertTestbase } from './sqlserver_migrert.ts';

const FIL = '20261223130000_radsikkerhet_utenfor_planene.sql';
const BLOKKERT = 33504;
const VRANGLAAS = 1205;

/** `funksjon` for predikatet i policyen, uten å ta ned policyen eller predikatet. */
const bytt = (p: Predikat, funksjon: string) =>
  `ALTER SECURITY POLICY koe_sikkerhet.tilgang ALTER ${p.type} PREDICATE koe_sikkerhet.${funksjon}(${p.argumenter}) ON koe.${p.tabell} ${p.operasjon}`;

const regelen = (p: Predikat) => p.funksjon.replace(/^predikat_/, '');

describe.skipIf(!SQLSERVER_TILKOBLING)(
  'radsikkerheten utenfor planene i SQL Server (#3373)',
  () => {
    describe('migrasjonen', () => {
      let base: Testbase;
      let foer: Predikat[];
      let modulerFoer: { navn: string; definisjon: string }[];
      const MODULER = `SELECT CONCAT(OBJECT_SCHEMA_NAME(object_id), N'.', OBJECT_NAME(object_id)) AS navn,
                            definition AS definisjon FROM sys.sql_modules ORDER BY navn`;
      const migrasjoner = lesMigrasjoner();
      /** Filtrene på disse er stengt mens funksjonene lages. */
      const GODKJENNING = ['godkjenningspakke', 'godkjenningssteg', 'godkjenningshandling'];
      beforeAll(async () => {
        base = await opprettTestbase('radsikkerhet_foer', { maks: 3 });
        await migrer(
          base.pool,
          migrasjoner.filter((m) => m.filnavn < FIL)
        );
        foer = await predikater(base);
        modulerFoer = await spoer(base, MODULER);
        const rader = await lagRader(base);
        for (const sats of [
          ...rader.utenVern,
          ...GODKJENNING.map((t) => rader.rad(t)),
          rader.medRadsikkerhet,
        ])
          await base.pool.request().batch(sats);
      }, 120_000);
      afterAll(() => base?.slett(), 60_000);

      it('etter hver sats har de samme tabellene de samme predikatene, policyen er på, og andre forbindelser venter på transaksjonen', async () => {
        const plass = (l: Predikat[]) => l.map((x) => `${x.tabell} ${x.type} ${x.operasjon}`);
        const fil = migrasjoner.find((m) => m.filnavn === FIL)!;
        const tx = base.pool.transaction();
        await tx.begin();
        const byttet = new Set<string>();
        try {
          for (const [i, sats] of fil.satser.entries()) {
            await tx.request().batch(sats);
            const naa = await predikater({ pool: tx });
            expect(plass(naa), `sats ${i + 1}`).toEqual(plass(foer));
            expect(
              await spoer(
                { pool: tx },
                'SELECT is_enabled, is_schema_bound FROM sys.security_policies'
              ),
              `sats ${i + 1}`
            ).toEqual([{ is_enabled: true, is_schema_bound: true }]);
            for (const [n, x] of naa.entries())
              if (x.funksjon !== foer[n].funksjon) byttet.add(x.tabell);
            expect(
              await spoer(
                { pool: tx },
                `SELECT ${GODKJENNING.map((t) => `(SELECT COUNT(*) FROM koe.${t}) AS ${t}`).join(', ')}`
              ),
              `sats ${i + 1} uten kontekst`
            ).toEqual([Object.fromEntries(GODKJENNING.map((t) => [t, 0]))]);
          }
          for (const tabell of byttet)
            expect(
              await feilnummerFra(
                base.pool
                  .request()
                  .batch(`SET LOCK_TIMEOUT 50; EXEC (N'SELECT COUNT(*) FROM koe.${tabell}');`)
              ),
              tabell
            ).toBe(1222);
          expect([...byttet].sort()).toEqual([...new Set(foer.map((x) => x.tabell))].sort());
        } finally {
          await tx.rollback();
        }
      }, 60_000);

      it('gir hver tabell og operasjon den samme regelen med de samme argumentene, og endrer ingen regel eller prosedyre', async () => {
        await migrer(
          base.pool,
          migrasjoner.filter((m) => m.filnavn <= FIL)
        );
        const etter = await predikater(base);
        expect(etter.length).toBe(45);
        expect(etter).toEqual(foer.map((p) => ({ ...p, funksjon: `predikat_${p.funksjon}` })));
        const modulerEtter = await spoer<{ navn: string; definisjon: string }>(base, MODULER);
        const nye = modulerEtter.filter((m) => !modulerFoer.some((f) => f.navn === m.navn));
        expect(modulerEtter.filter((m) => !nye.includes(m))).toEqual(modulerFoer);
        const regler = [...new Set(foer.map((p) => p.funksjon))];
        expect(nye.map((m) => m.navn).sort()).toEqual(
          regler
            .flatMap((r) => [`koe_sikkerhet.predikat_${r}`, `koe_sikkerhet.slipper_${r}`])
            .sort()
        );
      }, 60_000);

      it.each(['_godkjenningen_av_svaret.sql', '_svaret_hoerer_til_byggherren.sql'])(
        'regelen for godkjenneren byttes med policyen på og de samme predikatene etter hver sats (GFK-U34, GFK-U48): %s',
        async (fila) => {
          const plass = (l: Predikat[]) => l.map((x) => `${x.tabell} ${x.type} ${x.operasjon}`);
          const godkjenneren = migrasjoner.find((m) => m.filnavn.endsWith(fila))!;
          // Uten rader i godkjenningstabellene, som før migrasjonen.
          const egen = await opprettTestbase('radsikkerhet_godkjenneren', { maks: 2 });
          try {
            await migrer(
              egen.pool,
              migrasjoner.filter((m) => m.filnavn < godkjenneren.filnavn)
            );
            const foerDen = plass(await predikater(egen));
            const tx = egen.pool.transaction();
            await tx.begin();
            try {
              for (const [i, sats] of godkjenneren.satser.entries()) {
                await tx.request().batch(sats);
                expect(plass(await predikater({ pool: tx })), `sats ${i + 1}`).toEqual(foerDen);
                expect(
                  await spoer({ pool: tx }, 'SELECT is_enabled FROM sys.security_policies'),
                  `sats ${i + 1}`
                ).toEqual([{ is_enabled: true }]);
              }
            } finally {
              await tx.rollback();
            }
          } finally {
            await egen.slett();
          }
        },
        120_000
      );
    });

    describe('policyen', () => {
      let base: Testbase;
      beforeAll(async () => {
        base = await kopierMigrertTestbase('radsikkerhet', { maks: 4 });
      }, 240_000);
      afterAll(() => base?.slett(), 60_000);

      // En ny regel som bygges inn i planene, gjør hver spørring mot tabellen tyngre å lage plan for.
      it('hvert predikat kaller regelen gjennom en skalar funksjon som ikke bygges inn i planene', async () => {
        const funksjoner = await spoer<{
          navn: string;
          definisjon: string;
          type: string;
          innebygd: boolean;
          bundet: boolean;
          som: number | null;
        }>(
          base,
          `SELECT o.name AS navn, m.definition AS definisjon, RTRIM(o.type) AS type,
                m.inline_type AS innebygd, m.is_schema_bound AS bundet, m.execute_as_principal_id AS som
           FROM sys.sql_modules m JOIN sys.objects o ON o.object_id = m.object_id
          WHERE o.schema_id = SCHEMA_ID(N'koe_sikkerhet')`
        );
        const signaturer = await spoer<{
          funksjon: string;
          navn: string;
          type: string;
          lengde: number;
        }>(
          base,
          `SELECT OBJECT_NAME(object_id) AS funksjon, name AS navn, TYPE_NAME(user_type_id) AS type,
                  max_length AS lengde
             FROM sys.parameters
            WHERE OBJECT_SCHEMA_NAME(object_id) = N'koe_sikkerhet' AND parameter_id > 0
            ORDER BY funksjon, parameter_id`
        );
        const finn = (navn: string) => funksjoner.find((f) => f.navn === navn);
        const flat = (s: string | undefined) =>
          s?.replace(/--.*$/gm, '').replace(/\s+/g, ' ').trim();
        const liste = await predikater(base);
        expect(liste.length).toBeGreaterThanOrEqual(45);
        for (const p of liste) {
          expect(p.funksjon, `${p.tabell} ${p.type}`).toMatch(/^predikat_/);
          const regel = regelen(p);
          const skalar = finn(`slipper_${regel}`);
          const signatur = (navn: string) =>
            signaturer
              .filter((x) => x.funksjon === navn)
              .map(({ navn: parameter, type, lengde }) => ({ parameter, type, lengde }));
          const typene = signatur(regel);
          // En kortere type i paret ville kuttet verdien, så en rad ble prøvd mot et annet prosjekt.
          for (const navn of [p.funksjon, `slipper_${regel}`])
            expect(signatur(navn), navn).toEqual(typene);
          expect(typene.length, regel).toBeGreaterThan(0);
          const parametre = typene.map((x) => x.parameter).join(', ');
          expect(flat(finn(p.funksjon)?.definisjon), p.funksjon).toMatch(
            new RegExp(
              `AS RETURN SELECT 1 AS tilgang WHERE koe_sikkerhet\\.slipper_${regel}\\(${parametre}\\) = 1;?$`
            )
          );
          expect(flat(skalar?.definisjon), `slipper_${regel}`).toMatch(
            new RegExp(
              `AS BEGIN RETURN IIF\\(EXISTS \\(SELECT 1 FROM koe_sikkerhet\\.${regel}\\(${parametre}\\)\\), 1, 0\\); END;?$`
            )
          );
          expect(skalar).toMatchObject({ type: 'FN', innebygd: false, bundet: true, som: null });
        }
      });

      it('en regel som feiler eller svarer NULL, stenger lesingen og skrivingen', async () => {
        const tx = base.pool.transaction();
        await tx.begin();
        const kjoer = (s: string) => tx.request().batch(s);
        try {
          await kjoer('ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = OFF)');
          const rad = (nr: number) =>
            `INSERT koe.kjernebuffer (sak_id, prosjekt_id, visning, projeksjonsversjon, regelversjon, leserformat, saksversjon)
           VALUES (N'${randomUUID()}', N'p', N'{}', 1, 1, 1, ${nr})`;
          await kjoer('ALTER TABLE koe.kjernebuffer NOCHECK CONSTRAINT ALL; SET XACT_ABORT OFF;');
          await kjoer(rad(1));
          await kjoer('ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = ON)');
          const utfall = async (svar: string) => {
            const n = randomBytes(4).toString('hex');
            await kjoer(
              `CREATE FUNCTION koe_sikkerhet.slipper_${n}(@p nvarchar(100)) RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS BEGIN RETURN ${svar}; END`
            );
            await kjoer(
              `CREATE FUNCTION koe_sikkerhet.predikat_${n}(@p nvarchar(100)) RETURNS TABLE WITH SCHEMABINDING AS RETURN SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_${n}(@p) = 1`
            );
            await kjoer(
              `ALTER SECURITY POLICY koe_sikkerhet.tilgang ALTER FILTER PREDICATE koe_sikkerhet.predikat_${n}(prosjekt_id) ON koe.kjernebuffer`
            );
            await kjoer(
              `ALTER SECURITY POLICY koe_sikkerhet.tilgang ALTER BLOCK PREDICATE koe_sikkerhet.predikat_${n}(prosjekt_id) ON koe.kjernebuffer AFTER INSERT`
            );
            const lest = await tx
              .request()
              .query<{ n: number }>('SELECT COUNT(*) AS n FROM koe.kjernebuffer')
              .then((s) => s.recordset[0].n, feilnummer);
            const skrevet = await tx.request().query<{ feil: number }>(
              `DECLARE @feil int = 0; SAVE TRANSACTION foer;
             BEGIN TRY ${rad(2)}; END TRY BEGIN CATCH SET @feil = ERROR_NUMBER(); END CATCH;
             IF XACT_STATE() = 1 ROLLBACK TRANSACTION foer; SELECT @feil AS feil;`
            );
            return { lest, skrevet: skrevet.recordset[0].feil };
          };
          expect(await utfall("CAST(IIF(@p = N'p', 1, 0) AS bit)"), 'kontrollsak').toEqual({
            lest: 1,
            skrevet: 0,
          });
          expect(await utfall('NULL')).toEqual({ lest: 0, skrevet: BLOKKERT });
          expect(await utfall('1 / (LEN(@p) - 1)')).toEqual({ lest: 8134, skrevet: 8134 });
        } finally {
          await tx.rollback();
        }
      });
    });

    describe('regelen direkte i policyen gir samme utfall', () => {
      let base: Testbase;
      const [P1, P2, INAKTIVT, UKOBLET] = ['p-1', 'p-2', 'p-inaktivt', 'p-ukoblet'];
      const PROSJEKTER = [P1, P2, INAKTIVT, UKOBLET];
      const hex = () => randomBytes(16).toString('hex');
      const [TE1, TE2, BH1, BH2] = [hex(), hex(), hex(), hex()];
      const LAG = [TE1, TE2, BH1, BH2];
      const siden = (t: string) => (t === TE1 || t === TE2 ? 'TE' : 'BH');
      const [te, kollega, te2, bh, raadgiver, leser, inaktiv, utenLag, p2, valgt] = Array.from(
        { length: 10 },
        () => randomUUID()
      );
      type Tilstand = 'aapen' | 'returnert' | 'godkjent';
      const TILSTANDER: Tilstand[] = ['aapen', 'returnert', 'godkjent'];
      const saker = PROSJEKTER.flatMap((prosjekt) =>
        [...TILSTANDER, null].map((tilstand) => ({ prosjekt, tilstand, sak: randomUUID() }))
      );
      const pakker = saker
        .filter((s) => s.tilstand)
        .map((s) => ({
          ...s,
          tilstand: s.tilstand!,
          pakke: randomUUID(),
          vedlegg: randomUUID(),
          oppdrag: randomUUID(),
          lag: BH1,
        }));
      const pakkeI = (prosjekt: string, tilstand: Tilstand) =>
        pakker.find((p) => p.prosjekt === prosjekt && p.tilstand === tilstand)!;

      interface Rolle {
        navn: string;
        som?: string;
        aktor?: string;
        prosjekt?: string;
        side?: string;
        lag?: string;
        gammelTransaksjon?: true;
      }
      const roller: Rolle[] = [
        { navn: 'uten kontekst' },
        { navn: 'TE i teamet', aktor: te, prosjekt: P1, side: 'TE', lag: TE1 },
        { navn: 'kollega i samme team', aktor: kollega, prosjekt: P1, side: 'TE', lag: TE1 },
        {
          navn: 'TE i et annet team på samme side',
          aktor: te2,
          prosjekt: P1,
          side: 'TE',
          lag: TE2,
        },
        { navn: 'TE uten team i konteksten', aktor: te, prosjekt: P1, side: 'TE' },
        { navn: 'BH i teamet som laget pakken', aktor: bh, prosjekt: P1, side: 'BH', lag: BH1 },
        {
          navn: 'rådgiver i et annet team på BH-siden',
          aktor: raadgiver,
          prosjekt: P1,
          side: 'BH',
          lag: BH2,
        },
        {
          navn: 'TE med byggherresiden og et TE-team',
          aktor: te,
          prosjekt: P1,
          side: 'BH',
          lag: TE1,
        },
        { navn: 'TE med en side som ikke finnes', aktor: te, prosjekt: P1, side: 'TEX', lag: TE1 },
        { navn: 'TE uten side', aktor: te, prosjekt: P1 },
        { navn: 'leserolle', aktor: leser, prosjekt: P1 },
        { navn: 'leserolle med side og team', aktor: leser, prosjekt: P1, side: 'BH', lag: BH1 },
        { navn: 'inaktivt medlemskap', aktor: inaktiv, prosjekt: P1, side: 'TE', lag: TE1 },
        { navn: 'ukjent aktør', aktor: randomUUID(), prosjekt: P1, side: 'TE', lag: TE1 },
        {
          navn: 'TE i et prosjekt aktøren ikke er medlem i',
          aktor: te,
          prosjekt: P2,
          side: 'TE',
          lag: TE1,
        },
        { navn: 'medlem i P2', aktor: p2, prosjekt: P2, side: 'TE', lag: TE1 },
        { navn: 'medlem i P2 med P1 i konteksten', aktor: p2, prosjekt: P1, side: 'TE', lag: TE1 },
        {
          navn: 'prosjektet med etterfølgende mellomrom',
          aktor: te,
          prosjekt: `${P1} `,
          side: 'TE',
          lag: TE1,
        },
        { navn: 'TE i en inaktiv kontrakt', aktor: te, prosjekt: INAKTIVT, side: 'TE', lag: TE1 },
        { navn: 'BH i en inaktiv kontrakt', aktor: bh, prosjekt: INAKTIVT, side: 'BH', lag: BH1 },
        { navn: 'TE uten kobling til Catenda', aktor: te, prosjekt: UKOBLET, side: 'TE', lag: TE1 },
        {
          navn: 'TE med konteksten fra en annen transaksjon',
          aktor: te,
          prosjekt: P1,
          side: 'TE',
          lag: TE1,
          gammelTransaksjon: true,
        },
        { navn: 'godkjenner i et annet team', aktor: valgt, prosjekt: P1, side: 'BH', lag: BH2 },
        { navn: 'godkjenner i teamet', aktor: valgt, prosjekt: P1, side: 'BH', lag: BH1 },
        { navn: 'godkjenner uten side', aktor: valgt, prosjekt: P1 },
        {
          navn: 'godkjenner med entreprenørsiden',
          aktor: valgt,
          prosjekt: P1,
          side: 'TE',
          lag: TE1,
        },
        {
          navn: 'godkjenner i en inaktiv kontrakt',
          aktor: valgt,
          prosjekt: INAKTIVT,
          side: 'BH',
          lag: BH2,
        },
        {
          navn: 'godkjenner med konteksten fra en annen transaksjon',
          aktor: valgt,
          prosjekt: P1,
          side: 'BH',
          lag: BH2,
          gammelTransaksjon: true,
        },
        { navn: 'jobbkjøreren', som: 'koe_jobbkjoerer' },
        {
          navn: 'grenseoppslaget for et medlem',
          som: 'koe_grenseoppslag',
          aktor: te,
          prosjekt: P1,
        },
        {
          navn: 'grenseoppslaget for en utenfor',
          som: 'koe_grenseoppslag',
          aktor: p2,
          prosjekt: P1,
        },
        { navn: 'innboksoppslaget', som: 'koe_innboksoppslag' },
        { navn: 'godkjenneroppslaget', som: 'koe_godkjenneroppslag' },
        {
          navn: 'kjøretiden som TE',
          som: 'kjoeretid_proeve',
          aktor: te,
          prosjekt: P1,
          side: 'TE',
          lag: TE1,
        },
        { navn: 'kjøretiden uten kontekst', som: 'kjoeretid_proeve' },
      ];

      let rader: Awaited<ReturnType<typeof lagRader>>;
      /** Kolonnene blokkpredikatet på tabellen leser ved innsetting, som `tabell.kolonne`. */
      let lestVedInnsetting: Set<string>;

      beforeAll(async () => {
        base = await kopierMigrertTestbase('radsikkerhet_likt', { maks: 6 });
        const liste = await predikater(base);
        lestVedInnsetting = new Set(
          liste.filter((p) => p.operasjon === 'AFTER INSERT').flatMap(lest)
        );
        rader = await lagRader(base);
        const medlem = (prosjekt: string, id: string, { leserolle = 0, aktiv = 1 } = {}) =>
          `(N'${prosjekt}', '${id}', N'${hex()}', N'Test', N'member', ${leserolle}, ${aktiv})`;
        const satser = [
          `INSERT koe.projects (id, name, organisasjon_id, is_active) VALUES
           ${PROSJEKTER.map((p) => `(N'${p}', N'${p}', N'org', ${p === INAKTIVT ? 0 : 1})`).join(', ')}`,
          `INSERT koe.catenda_project_configs (internal_project_id, catenda_project_id, library_id, topic_board_id, is_active) VALUES
           ${PROSJEKTER.map((p) => `(N'${p}', NEWID(), NEWID(), NEWID(), ${p === UKOBLET ? 0 : 1})`).join(', ')}`,
          `INSERT koe.catenda_contract_teams (internal_project_id, team_id, contract_role) VALUES
           ${PROSJEKTER.flatMap((p) => LAG.map((t) => `(N'${p}', N'${t}', N'${siden(t)}')`)).join(', ')}`,
          `INSERT koe.app_users (id, name) VALUES
           ${[te, kollega, te2, bh, raadgiver, leser, inaktiv, utenLag, p2, valgt].map((id) => `('${id}', N'Test')`).join(', ')}`,
          `INSERT koe.app_project_memberships
           (project_id, user_id, catenda_subject, display_name, role, viewer_override, active) VALUES
           ${[
             ...[P1, INAKTIVT, UKOBLET].flatMap((p) => [te, bh, valgt].map((id) => medlem(p, id))),
             ...[kollega, te2, raadgiver, utenLag].map((id) => medlem(P1, id)),
             medlem(P1, leser, { leserolle: 1 }),
             medlem(P1, inaktiv, { aktiv: 0 }),
             medlem(P2, p2),
           ].join(', ')}`,
          ...rader.utenVern,
        ];
        const legg = (tabell: string, gitt: Record<string, unknown>) =>
          satser.push(rader.rad(tabell, gitt));
        for (const p of pakker) {
          const felles = {
            pakke_id: p.pakke,
            prosjekt_id: p.prosjekt,
            sak_id: p.sak,
            aktor_team_id: p.lag,
          };
          legg('godkjenningspakke', {
            ...felles,
            aktor_id: bh,
            aktor_rolle: 'BH',
            vedlegg: JSON.stringify([p.vedlegg]),
          });
          legg('godkjenningssteg', { ...felles, steg: 1, godkjenner_id: valgt });
          if (p.tilstand !== 'aapen')
            legg('godkjenningshandling', {
              ...felles,
              aktor_rolle: 'BH',
              steg: 1,
              handling: p.tilstand,
              aktor_id: valgt,
            });
          legg('leveringsoppdrag', { id: p.oppdrag, prosjekt_id: p.prosjekt, sak_id: p.sak });
          const levert = { leveringsoppdrag_id: p.oppdrag, prosjekt_id: p.prosjekt };
          for (const t of ['brevdokument', 'leveringskvittering', 'vedleggskvittering'])
            legg(t, levert);
        }
        // En rad med prosjektet til en annen sak enn sin egen skal følge prosjektet på raden.
        for (const { prosjekt, sak } of [
          ...saker,
          { prosjekt: P2, sak: pakkeI(P1, 'aapen').sak },
        ]) {
          const rad = { prosjekt_id: prosjekt, sak_id: sak };
          if (prosjekt !== P2 || sak !== pakkeI(P1, 'aapen').sak)
            for (const t of ['sak_metadata', 'sak_kode', 'sak_catenda_topic', 'kjernebuffer'])
              legg(t, { ...rad, created_by: te });
          for (const t of ['hendelse', 'jobb', 'sakrelasjon', 'kvittering'])
            legg(t, { ...rad, aktor_id: te, aktor_team_id: TE1 });
          for (const aktor of [te, leser]) legg('brevlesing', { ...rad, aktor_id: aktor });
          for (const lag of LAG) {
            const eier = {
              ...rad,
              aktor_id: lag === TE1 ? te : bh,
              aktor_rolle: siden(lag),
              aktor_team_id: lag,
            };
            legg('notat', eier);
            const fil = {
              ...rad,
              lastet_opp_av: eier.aktor_id,
              lastet_opp_side: siden(lag),
              lastet_opp_team: lag,
            };
            const iPakken = pakker.find(
              (p) => p.sak === sak && p.prosjekt === prosjekt && p.lag === lag
            );
            legg('vedlegg', {
              ...fil,
              vedlegg_id: iPakken?.vedlegg ?? randomUUID(),
              bundet_av_event_id: null,
            });
            legg('vedlegg', { ...fil, bundet_av_event_id: randomUUID() });
            legg('vedlegg_uten_sak', fil);
          }
        }
        satser.push(
          rader.medRadsikkerhet,
          'CREATE USER kjoeretid_proeve WITHOUT LOGIN; ALTER ROLE koe_runtime ADD MEMBER kjoeretid_proeve',
          ...[
            'kjoeretid_proeve',
            'koe_jobbkjoerer',
            'koe_grenseoppslag',
            'koe_innboksoppslag',
            'koe_godkjenneroppslag',
          ].map((u) => `GRANT SELECT, INSERT, UPDATE, DELETE ON SCHEMA::koe TO ${u}`)
        );
        for (const s of satser) await base.pool.request().batch(s);
      }, 240_000);
      afterAll(() => base?.slett(), 60_000);

      const noekkelen = (t: string) =>
        `CONCAT_WS(N'|', N'', ${rader.kolonner
          .filter((k) => k.tabell === t && k.noekkel)
          .map((k) => k.navn)
          .join(', ')})`;

      /** Kolonnene et innsettingsforsøk varierer, med navnet kolonnen har i `@forsoek`. */
      const VARIERT: Record<string, string> = {
        prosjekt_id: 'prosjekt',
        sak_id: 'sak',
        aktor_id: 'aktor',
        created_by: 'aktor',
        lastet_opp_av: 'aktor',
        aktor_rolle: 'side',
        lastet_opp_side: 'side',
        aktor_team_id: 'lag',
        lastet_opp_team: 'lag',
        pakke_id: 'pakke',
        event_type: 'hendelsestype',
        data: 'data',
        handling: 'handling',
      };

      /** Alt en rolle kan lese, og svaret på hvert forsøk på å legge inn, endre og slette en rad. */
      const proeven = () => {
        const forsoek = [P1, P2, INAKTIVT, UKOBLET].flatMap((prosjekt) =>
          [
            ['@aktor', '@side', '@lag'],
            ['@aktor', "N'BH'", `N'${BH1}'`],
            ['@aktor', '@side', `N'${TE2}'`],
            ['@aktor', '@side', 'NULL'],
            [`'${kollega}'`, '@side', '@lag'],
            ['@aktor', "IIF(@side = N'TE', N'BH', N'TE')", '@lag'],
          ].flatMap(([aktor, side, lag]) =>
            [
              ['sak_opprettet', '{}', 'godkjent'],
              ['dokument_registrert', '{"utsagn":[{"art":"innlegg"}]}', 'trukket'],
            ].map(
              ([type, data, handling]) =>
                `(N'${prosjekt}', N'${pakkeI(prosjekt, 'aapen').sak}', '${pakkeI(prosjekt, 'aapen').pakke}', ${aktor}, ${side}, ${lag}, N'${type}', N'${data}', N'${handling}')`
            )
          )
        );
        const iForsoek = (setning: string, hva: string, noekkel: string) =>
          `SAVE TRANSACTION foer; SET @n = -1;
         BEGIN TRY ${setning}; SET @n = @@ROWCOUNT; ROLLBACK TRANSACTION foer; END TRY
         BEGIN CATCH IF ERROR_NUMBER() = ${VRANGLAAS} THROW; SET @n = ERROR_NUMBER(); IF XACT_STATE() = 1 ROLLBACK TRANSACTION foer; END CATCH;
         INSERT @svar VALUES (N'${hva}', ${noekkel}, @n);`;
        const sett = [
          ...['notat', 'jobb', 'kjernebuffer'].flatMap((t) => [
            [t, 'prosjekt_id = prosjekt_id', 'UPDATE'],
            [
              t,
              `prosjekt_id = IIF(prosjekt_id = N'${P1}', N'${P2}', N'${P1}')`,
              'UPDATE til et annet prosjekt',
            ],
          ]),
          ['notat', `aktor_team_id = N'${TE2}'`, 'UPDATE til et annet team'],
          ['notat', `aktor_id = '${kollega}'`, 'UPDATE til en annen aktør'],
          [
            'notat',
            `prosjekt_id = N'${P1}', aktor_id = @aktor, aktor_rolle = ISNULL(@side, N'TE'), aktor_team_id = ISNULL(@lag, N'')`,
            'UPDATE til egne verdier',
          ],
        ];
        return `SET NOCOUNT ON; SET XACT_ABORT OFF;
        DECLARE @n int, @i int, @k nvarchar(900);
        DECLARE @svar TABLE (hva nvarchar(100), noekkel nvarchar(900), utfall int);
        DECLARE @forsoek TABLE (i int IDENTITY PRIMARY KEY, prosjekt nvarchar(100), sak nvarchar(36), pakke uniqueidentifier,
          aktor uniqueidentifier, side nvarchar(4), lag nvarchar(32), hendelsestype nvarchar(100), data nvarchar(max),
          handling nvarchar(20));
        DECLARE @rader TABLE (i int IDENTITY PRIMARY KEY, tabell sysname, noekkel nvarchar(900));
        INSERT @forsoek VALUES ${forsoek.join(',\n')};
        ${rader.tabeller.map((t) => `INSERT @rader SELECT N'${t}', ${noekkelen(t)} FROM koe.${t};`).join('\n')}
        INSERT @svar SELECT CONCAT(N'SELECT ', tabell), noekkel, 1 FROM @rader;
        SET @i = 1;
        WHILE @i <= ${forsoek.length} BEGIN
          ${rader.tabeller
            .map((t) => {
              const { felt, verdier } = rader.innsetting(
                t,
                Object.fromEntries(
                  rader.kolonner
                    .filter(
                      (k) =>
                        lestVedInnsetting.has(`${t}.${k.navn}`) && k.tabell === t && VARIERT[k.navn]
                    )
                    .map((k) => [
                      k.navn,
                      k.lengde === 2
                        ? `CAST(f.${VARIERT[k.navn]} AS nvarchar(2))`
                        : `f.${VARIERT[k.navn]}`,
                    ])
                ),
                String
              );
              return iForsoek(
                `INSERT koe.${t} (${felt}) SELECT ${verdier} FROM @forsoek f WHERE f.i = @i`,
                `INSERT ${t}`,
                'CAST(@i AS nvarchar(20))'
              );
            })
            .join('\n')}
          SET @i += 1;
        END;
        SELECT @i = MAX(i) FROM @rader;
        WHILE @i > 0 BEGIN
          SELECT @k = noekkel, @n = -1 FROM @rader WHERE i = @i;
          ${[
            ...sett.map(([t, endring, hva]) => [
              t,
              `UPDATE koe.${t} SET ${endring}`,
              `${hva} ${t}`,
            ]),
            ...['notat', 'vedlegg', 'vedlegg_uten_sak'].map((t) => [
              t,
              `DELETE koe.${t}`,
              `DELETE ${t}`,
            ]),
          ]
            .map(
              ([t, setning, hva]) =>
                `IF EXISTS (SELECT 1 FROM @rader WHERE i = @i AND tabell = N'${t}') BEGIN
                   ${iForsoek(`${setning} WHERE ${noekkelen(t)} = @k`, hva, '@k')} END;`
            )
            .join('\n')}
          SET @i -= 1;
        END;
        SELECT hva, noekkel, utfall FROM @svar ORDER BY hva, noekkel;`;
      };

      /** `arbeid` i en transaksjon med konteksten til rollen, som rulles tilbake. */
      async function iRollen<T>(
        rolle: Rolle,
        arbeid: (tx: sql.Transaction, som: string) => Promise<T>
      ): Promise<T> {
        const tx = base.pool.transaction();
        await tx.begin();
        try {
          const kontekst = {
            koe_aktor: rolle.aktor,
            koe_prosjekt: rolle.prosjekt,
            koe_side: rolle.side,
            koe_team: rolle.lag,
          };
          const r = tx.request();
          for (const [k, v] of Object.entries(kontekst)) r.input(k, sql.NVarChar(200), v ?? null);
          await r.query(
            Object.keys(kontekst)
              .map((k) => `EXEC sp_set_session_context N'${k}', @${k};`)
              .join('\n') +
              `DECLARE @tx bigint = CURRENT_TRANSACTION_ID() - ${rolle.gammelTransaksjon ? 1 : 0};
               EXEC sp_set_session_context N'koe_tx', @tx;`
          );
          return await arbeid(tx, rolle.som ? `EXECUTE AS USER = N'${rolle.som}';` : '');
        } finally {
          // Basen kan ha avbrutt transaksjonen. Da er det feilen fra `arbeid` som skal vises.
          await tx.rollback().catch(() => {});
        }
      }

      /**
       * Utfallene for rollen, som linjer. Rollene endrer de samme radene samtidig og kan låse
       * hverandre. Alt er rullet tilbake da, så rollen prøves på nytt.
       */
      async function utfallFor(rolle: Rolle, tekst: string, forsoek = 5): Promise<string[]> {
        try {
          return await proevRollen(rolle, tekst);
        } catch (feil) {
          if (feilnummer(feil) !== VRANGLAAS || forsoek <= 1) throw feil;
          return utfallFor(rolle, tekst, forsoek - 1);
        }
      }

      const proevRollen = (rolle: Rolle, tekst: string): Promise<string[]> =>
        iRollen(rolle, async (tx, som) => {
          const svar = await tx
            .request()
            .input('aktor', sql.UniqueIdentifier, rolle.aktor ?? valgt)
            .input('side', sql.NVarChar(4), rolle.side ?? 'BH')
            .input('lag', sql.NVarChar(32), rolle.lag ?? BH1)
            .query<{ hva: string; noekkel: string; utfall: number }>(
              `${som} ${tekst} ${som && 'REVERT;'}`
            );
          return svar.recordset.map((x) => `${x.hva} ${x.noekkel} → ${x.utfall}`);
        });

      // Regelen for godkjenneren leser tabeller som har den samme regelen i filteret. SQL Server
      // godtar det bare i en plan som lages for policyen.
      it('planene for reglene kan lages på nytt mens flere leser, uten at svaret endres', async () => {
        const lesing = `SELECT ${rader.tabeller.map((t) => `(SELECT COUNT(*) FROM koe.${t}) AS ${t}`).join(', ')}
            FOR JSON PATH, WITHOUT_ARRAY_WRAPPER`;
        const lesere = roller.filter((r) =>
          [
            'BH i teamet som laget pakken',
            'godkjenner i et annet team',
            'godkjenneroppslaget',
          ].includes(r.navn)
        );
        const les = () =>
          Promise.all(
            [...lesere, ...lesere.slice(0, 2)].map((r) =>
              iRollen(r, async (tx, som) => {
                const svar = await tx
                  .request()
                  .query<
                    Record<string, string>
                  >(`${som} SELECT (${lesing}) AS svar; ${som && 'REVERT;'}`);
                return svar.recordset[0].svar;
              })
            )
          );
        const foerste = await les();
        expect(new Set(foerste).size).toBe(lesere.length);
        for (let i = 0; i < 5; i++) {
          const [svar] = await Promise.all([
            les(),
            base.pool.request().batch('ALTER DATABASE SCOPED CONFIGURATION CLEAR PROCEDURE_CACHE'),
          ]);
          expect(svar).toEqual(foerste);
        }
      }, 60_000);

      it('hver rolle leser de samme radene og får samme svar på hver innsetting, endring og sletting', async () => {
        const liste = await predikater(base);
        const tekst = proeven();
        const alle = async () => {
          const svar: Record<string, string[]> = {};
          for (let i = 0; i < roller.length; i += 5)
            await Promise.all(
              roller.slice(i, i + 5).map(async (r) => {
                svar[r.navn] = await utfallFor(r, tekst);
              })
            );
          return svar;
        };
        const skalart = await alle();
        for (const p of liste) await base.pool.request().batch(bytt(p, regelen(p)));
        expect((await predikater(base)).filter((p) => p.funksjon.startsWith('predikat_'))).toEqual(
          []
        );
        const direkte = await alle();
        for (const { navn } of roller) expect(skalart[navn], navn).toEqual(direkte[navn]);

        // Forutsetning: hvert predikat har både sluppet gjennom og stoppet noe i prøven.
        const samlet = Object.values(skalart).flat();
        const uten = liste.flatMap((p) => {
          const hva = p.type === 'FILTER' ? `SELECT ${p.tabell}` : `${p.operasjon.split(' ')[1]}`;
          const treff = samlet.filter((l) =>
            p.type === 'FILTER'
              ? l.startsWith(`${hva} `)
              : l.startsWith(hva) && new RegExp(` ${p.tabell} `).test(l)
          );
          const sluppet = treff.some((l) => l.endsWith('→ 1'));
          const sett = roller.map(
            ({ navn }) => skalart[navn].filter((l) => l.startsWith(`${hva} `)).length
          );
          const stoppet =
            p.type === 'FILTER'
              ? new Set(sett).size > 1
              : treff.some((l) => l.endsWith(`→ ${BLOKKERT}`));
          return sluppet && stoppet
            ? []
            : [`${p.tabell} ${p.type} ${p.operasjon}: sluppet ${sluppet}, stoppet ${stoppet}`];
        });
        expect(uten).toEqual([]);
        // Andre feil enn radsikkerhetens er bare et team som mangler i en påkrevd kolonne (515).
        expect([...new Set(samlet.map((l) => l.split('→ ')[1]))].sort()).toEqual(
          ['1', '515', String(BLOKKERT)].sort()
        );
      }, 240_000);
    });
  }
);

async function feilnummerFra(arbeid: Promise<unknown>): Promise<number | undefined> {
  try {
    await arbeid;
    return undefined;
  } catch (feil) {
    return feilnummer(feil);
  }
}
