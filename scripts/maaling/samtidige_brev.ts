/**
 * Måler hva mange samtidige brev fra én part gjør med motparten og et annet prosjekt (#3656).
 *
 *   node scripts/maaling/samtidige_brev.ts <del> [--gjenta <n>] [--samtidige <n,n,…>] [--replikaer <n>]
 *     [--forsinkelse <ms>] [--cpu <andel>] [--sekunder <n>] [--angrep avvist|godtatt|innlegg|godkjenning] [--saker <n>]
 *
 * - `laas`: brevene sendt ett om gangen. Tiden låsen på prosjektet holdes, og rundturene til basen imens.
 * - `stoet`: så mange brev på én gang. Motpartens endringsordre og godkjenning sendes 100 ms etter.
 *   Med `--angrep godkjenning` er det byggherren som sender mange godkjenninger som avvises, og
 *   totalentreprenørens fristkrav er brevet fra motparten.
 * - `vedvarende`: så mange avsendere som sender et nytt brev straks det forrige er besvart.
 *
 * Kjøres mot `KOE_SQLSERVER_TILKOBLING`, i en egen testbase som slettes etterpå. Serveren går i egne
 * prosesser med `lagServer` og poolen fra `start.ts`. Målingen ligger rundt `mssql` i prosessen.
 * `--forsinkelse` legger ventetid foran hver forespørsel til basen, og `--cpu` begrenser prosessen
 * med cgroup v1 (krever root). Begge er etterlikninger og sier ikke hvordan Azure er.
 *
 * Hver måling er en linje som begynner med `{"del"`; de andre linjene er loggen fra klargjøringen.
 * Loggen fra serveren som måles, står i fila `KOE_MAALELOGG` peker på.
 */

import { fork, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, openSync, rmdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { parseArgs } from 'node:util';
import { lagServer } from '../../server/app.ts';
import { catendaId } from '../../server/autorisasjon.ts';
import { opprettPool, sql } from '../../server/datalag.ts';
import { lesNesteSakskode } from '../../server/kommandoer.ts';
import { lesSaken } from '../../server/lager.ts';
import {
  byggherrensBrev,
  catendaFra,
  godkjenningskroppen,
  kall,
  lagOppsett,
  leggFramSvaret,
  medLaastTekst,
  opprettKjernesak,
  rydd,
  sendKommando,
  sendMedTekst,
  startServer,
  type Oppsett,
  type Svar,
} from '../../server/tester/testbase.ts';
import type { opprettKjoeretid } from '../../server/tester/sqlserver.ts';
import { settInn } from '../../server/tester/sqlserver_migrert.ts';
import { utstedelse } from '../../kjerne/kommandoer/endringsordre.ts';
import { forhaandsvistBrev, utledJournal } from '../../kjerne/kommandoer/skriving.ts';
import { FORHOLDSPUNKTET } from '../../kjerne/spor/forhold/tekst.ts';
import { ENDRINGSORDRE } from '../../kjerne/typer.ts';
import { KJERNE } from '../../kjerne/versjon.ts';

type Kjoeretid = Awaited<ReturnType<typeof opprettKjoeretid>>;

const LAASEN = 'koe_api.laas_godkjenningene';

interface Holdt {
  ms: number;
  ventet: number;
  rundturer: number;
  slutt: 'commit' | 'rollback';
}
interface Maalt {
  holdt: Holdt[];
  ikkeGitt: number;
  pool: { maks: number; stoerst: number; utlaant: number; ventende: number; fullMs: number };
  hendelsesloekkeP99: number;
}

type Tilbake = (...a: unknown[]) => void;
type Metode = (this: object, ...a: unknown[]) => void;

/** Serverprosessen: poolen som i `start.ts`, og målepunktene rundt `mssql`. */
async function serverprosess(): Promise<void> {
  const forsinkelse = Number(process.env.MAAL_FORSINKELSE ?? 0);
  const aapne = new WeakMap<object, { gitt: number; ventet: number; rundturer: number }>();
  let holdt: Holdt[] = [];
  let ikkeGitt = 0;
  const rundt = (
    proto: object,
    navn: string,
    foer: (selv: object, a: unknown[]) => (feil: unknown) => void
  ) => {
    const p = proto as Record<string, Metode>;
    const ekte = p[navn]!;
    p[navn] = function (...a) {
      const tilbake = a.pop() as Tilbake;
      const etter = foer(this, a);
      const send = () =>
        ekte.call(this, ...a, (...svar: unknown[]) => {
          etter(svar[0]);
          tilbake(...svar);
        });
      if (forsinkelse) setTimeout(send, forsinkelse);
      else send();
    };
  };
  const forespoersel = (selv: object, a: unknown[]) => {
    const tx = (selv as { parent: object }).parent;
    const laas = aapne.get(tx);
    if (laas) laas.rundturer++;
    const start = performance.now();
    return (feil: unknown) => {
      if (a[0] !== LAASEN) return;
      if (feil) ikkeGitt++;
      else {
        const gitt = performance.now();
        aapne.set(tx, { gitt, ventet: gitt - start, rundturer: 0 });
      }
    };
  };
  rundt(sql.Request.prototype, '_execute', forespoersel);
  rundt(sql.Request.prototype, '_query', forespoersel);
  rundt(sql.Transaction.prototype, '_begin', () => () => undefined);
  for (const slutt of ['commit', 'rollback'] as const)
    rundt(sql.Transaction.prototype, `_${slutt}`, (tx) => () => {
      const laas = aapne.get(tx);
      if (!laas) return;
      aapne.delete(tx);
      const { gitt, ventet, rundturer } = laas;
      holdt.push({ ms: performance.now() - gitt, ventet, rundturer: rundturer + 1, slutt });
    });

  const pool = await opprettPool(
    sql.ConnectionPool.parseConnectionString(process.env.MAAL_TILKOBLING!),
    // Testbasen har ikke et sertifikat som kan kontrolleres.
    { miljoe: { APP_ENV: 'development' } }
  );
  const teammedlemmer = JSON.parse(process.env.MAAL_TEAM!) as Record<string, string[]>;
  const server = createServer(lagServer({ datalag: pool, catenda: catendaFra(teammedlemmer) }));
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));

  const tom = () => ({ maks: 10, stoerst: 0, utlaant: 0, ventende: 0, fullMs: 0 });
  let p = tom();
  const loekke = monitorEventLoopDelay({ resolution: 10 });
  loekke.enable();
  const internt = (pool as unknown as { pool: { max: number } }).pool;
  let sist = performance.now();
  setInterval(() => {
    const naa = performance.now();
    p.maks = internt.max;
    p.stoerst = Math.max(p.stoerst, pool.size);
    p.utlaant = Math.max(p.utlaant, pool.borrowed);
    p.ventende = Math.max(p.ventende, pool.pending);
    if (pool.borrowed >= internt.max && pool.pending > 0) p.fullMs += naa - sist;
    sist = naa;
  }, 20);
  process.on('message', () => {
    const svar: Maalt = {
      holdt,
      ikkeGitt,
      pool: p,
      hendelsesloekkeP99: loekke.percentile(99) / 1e6,
    };
    process.send!(svar);
    holdt = [];
    ikkeGitt = 0;
    p = tom();
    loekke.reset();
  });
  process.on('disconnect', () => process.exit(0));
  process.send!({ port: (server.address() as AddressInfo).port });
}

const sov = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const rund = (v: number) => Math.round(v * 10) / 10;

function fordeling(verdier: number[]) {
  if (!verdier.length) return null;
  const s = [...verdier].sort((a, b) => a - b);
  const p = (andel: number) => rund(s[Math.min(s.length - 1, Math.floor(andel * s.length))]!);
  return { n: s.length, min: p(0), median: p(0.5), p95: p(0.95), maks: p(1) };
}

interface Utfall {
  status: number;
  kode: string;
  ms: number;
}
async function tatt(arbeid: Promise<Svar>): Promise<Utfall> {
  const start = performance.now();
  const ms = () => rund(performance.now() - start);
  try {
    const { status, kropp } = await arbeid;
    return { status, kode: String(kropp.rule ?? kropp.error ?? ''), ms: ms() };
  } catch (feil) {
    return { status: 0, kode: String((feil as Error).cause ?? feil).slice(0, 80), ms: ms() };
  }
}
function samlet(utfall: Utfall[]) {
  const statuser: Record<string, number> = {};
  for (const { status, kode } of utfall) {
    const n = `${status} ${kode}`.trim();
    statuser[n] = (statuser[n] ?? 0) + 1;
  }
  return { statuser, ms: fordeling(utfall.map((u) => u.ms)) };
}

const FRISTER = [{ fristId: 1, nummer: null, navn: 'Frist 1' }];
const CGROUP = '/sys/fs/cgroup/cpu/koe_maaling';

async function maal(): Promise<void> {
  const { values: v, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      gjenta: { type: 'string', default: '5' },
      samtidige: { type: 'string', default: '10,50,200' },
      replikaer: { type: 'string', default: '1' },
      forsinkelse: { type: 'string', default: '0' },
      cpu: { type: 'string' },
      sekunder: { type: 'string', default: '45' },
      angrep: { type: 'string', default: 'avvist' },
      saker: { type: 'string', default: '0' },
    },
  });
  const del = positionals[0];
  if (!del || !['laas', 'stoet', 'vedvarende'].includes(del))
    throw new Error('Delen er laas, stoet eller vedvarende.');
  const gjenta = Number(v.gjenta);
  const nivaaer = v.samtidige.split(',').map(Number);
  const oppsett = {
    del,
    replikaer: Number(v.replikaer),
    forsinkelse: Number(v.forsinkelse),
    cpu: v.cpu ?? null,
    angrep: v.angrep,
  };
  const skriv = (linje: object) => console.log(JSON.stringify({ ...oppsett, ...linje }));

  const o: Oppsett = await lagOppsett();
  const barn: ChildProcess[] = [];
  const grupper: string[] = [];
  let forbered: Awaited<ReturnType<typeof startServer>> | undefined;
  try {
    const eier = () => o.datalag.base.pool.request();
    await settInn(eier, 'kontraktsfrist', {
      prosjekt_id: o.prosjekt.id,
      frist_id: 1,
      navn: 'Frist 1',
      dato: '2027-07-03',
      fristtype: 'overtakelsesfrist',
      dagmulktbelagt: true,
    });
    const godkjenner = o.utenTeam;
    o.teammedlemmer[o.prosjekt.bhTeam]!.push(godkjenner.subjekt);
    forbered = await startServer(o);
    const klargjoering = forbered.url;

    const logg = openSync(process.env.KOE_MAALELOGG ?? '/dev/null', 'a');
    const adresser: string[] = [];
    for (let i = 0; i < oppsett.replikaer; i++) {
      const b = fork(import.meta.filename, ['--server'], {
        stdio: ['ignore', logg, logg, 'ipc'],
        env: {
          ...process.env,
          MAAL_TILKOBLING: (o.datalag.kjoeretid as Kjoeretid).tilkobling,
          MAAL_TEAM: JSON.stringify(o.teammedlemmer),
          MAAL_FORSINKELSE: v.forsinkelse,
        },
      });
      barn.push(b);
      const { port } = await new Promise<{ port: number }>((ok, feil) => {
        b.once('message', (m) => ok(m as { port: number }));
        b.once('exit', (kode) => feil(new Error(`Serverprosessen stoppet med ${kode}.`)));
      });
      adresser.push(`http://127.0.0.1:${port}`);
      if (v.cpu) {
        const gruppe = `${CGROUP}_${i}`;
        mkdirSync(gruppe, { recursive: true });
        grupper.push(gruppe);
        writeFileSync(`${gruppe}/cpu.cfs_period_us`, '100000');
        writeFileSync(`${gruppe}/cpu.cfs_quota_us`, String(Math.round(Number(v.cpu) * 100_000)));
        writeFileSync(`${gruppe}/cgroup.procs`, String(b.pid));
      }
    }
    let tur = 0;
    const neste = () => adresser[tur++ % adresser.length]!;
    const les = async () => {
      const deler = await Promise.all(
        barn.map(
          (b) =>
            new Promise<Maalt>((ok) => {
              b.once('message', (m) => ok(m as Maalt));
              b.send('les');
            })
        )
      );
      return {
        holdt: deler.flatMap((d) => d.holdt),
        ikkeGitt: deler.reduce((n, d) => n + d.ikkeGitt, 0),
        pool: deler.map((d) => ({ ...d.pool, fullMs: Math.round(d.pool.fullMs) })),
        hendelsesloekkeP99: deler.map((d) => rund(d.hendelsesloekkeP99)),
      };
    };
    const hold = (h: Holdt[]) => ({
      holdt: fordeling(h.map((x) => x.ms)),
      ventet: fordeling(h.map((x) => x.ventet)),
      rundturer: fordeling(h.map((x) => x.rundturer)),
    });

    const ferske = async () => {
      for (const sats of [
        'UPDATE koe.app_membership_sync SET synced_at = SYSUTCDATETIME()',
        'UPDATE koe.app_sessions SET expires_at = DATEADD(hour, 1, SYSUTCDATETIME()), sist_brukt = SYSUTCDATETIME()',
      ])
        if (!(await eier().query(sats)).rowsAffected[0])
          throw new Error('Ingen rader ble fornyet.');
    };

    const bh = (bruker = o.bh) => ({
      aktor: bruker.id,
      prosjekt: o.prosjekt.id,
      side: 'BH' as const,
      team: catendaId(o.prosjekt.bhTeam)!,
    });
    const pool = o.datalag.kjoeretid.pool;
    const maaLykkes = (s: Svar) => {
      if (s.status !== 201) throw new Error(`Klargjøringen ga ${JSON.stringify(s)}`);
    };

    /** Et fristkrav i en egen sak, klart til å sendes, med versjonen det gjelder. */
    const fristkrav = async () => {
      const sakId = await opprettKjernesak(o);
      maaLykkes(await sendKommando(klargjoering, o, sakId, { versjon: 1 }));
      const kommando = await medLaastTekst(
        o,
        sakId,
        {
          type: 'krav',
          spor: 'frist',
          innhold: { frister: [{ frist_id: 1, dager: 2 }] },
          utdypning: 'Arbeidet tar to dager til.',
        },
        undefined,
        'TE',
        FRISTER
      );
      return { sakId, kommando };
    };
    type Krav = Awaited<ReturnType<typeof fristkrav>>;
    const sendKravet = (k: Krav, versjon = 2, url = neste()) =>
      sendMedTekst(url, o, k.sakId, { versjon, kommando: k.kommando });
    const grunnkrav = await fristkrav();
    const avvist: Krav = {
      sakId: grunnkrav.sakId,
      kommando: { ...grunnkrav.kommando, utdypning: 'En annen tekst enn den i brevet.' },
    };

    // Innlegg kjernen avviser, i hver sin sak: de tar ikke låsen på prosjektet og er kontrollen til brevene.
    const innlegg: Krav[] = [];
    if (v.angrep === 'innlegg')
      for (let i = 0; i < 40; i++)
        innlegg.push({
          sakId: (await fristkrav()).sakId,
          kommando: {
            type: 'innlegg',
            gjelder: randomUUID(),
            tittel: 'Tegningen',
            utdypning: 'Tegningen viser arbeidet.',
          },
        });
    const angrepet = async (i: number) =>
      v.angrep === 'godtatt'
        ? fristkrav()
        : v.angrep === 'innlegg'
          ? innlegg[i % innlegg.length]!
          : avvist;

    /** Avslaget på et forhold, lagt fram, og godkjenningen klar til å sendes. */
    const godkjenning = async (fullmakt?: object) => {
      const sakId = await opprettKjernesak(o);
      maaLykkes(await sendKommando(klargjoering, o, sakId, { versjon: 1 }));
      const { journal } = await lesSaken(pool, bh(), sakId);
      const kommando = {
        type: 'brev',
        svar: [
          {
            spor: 'forhold',
            gjelder: utledJournal(journal, KJERNE).spor.forhold.gjeldendeKrav!.id,
            regelversjon: KJERNE.regler.versjon,
            vurderinger: { resultat: 'avslaatt', grunnlag_varslet_i_tide: true },
            resultat: {},
            utdypninger: { [FORHOLDSPUNKTET]: 'Pålegget var ikke en endring.' },
          },
        ],
      };
      const valg = { fristene: FRISTER };
      const lagt = await leggFramSvaret(klargjoering, o, sakId, {
        versjon: 2,
        kommando: { ...kommando, ...(await byggherrensBrev(o, o.bh, sakId, kommando, valg)) },
        godkjenner,
        tillegg: { stilling: 'Prosjektleder' },
      });
      maaLykkes(lagt.svar);
      const kropp = await godkjenningskroppen(klargjoering, o, godkjenner, lagt, {
        stilling: 'Seksjonsleder',
        ...valg,
      });
      return () =>
        kall(neste(), `${lagt.sti}/godkjenn`, {
          bruker: godkjenner,
          prosjektId: o.prosjekt.id,
          // Hver sending har sin egen kommando-ID. Med den samme venter de på kvitteringen, ikke på låsen.
          kropp: { ...kropp, kommando_id: randomUUID(), ...(fullmakt ? { fullmakt } : {}) },
        });
    };

    /** En endringsordre fra byggherren, klar til å sendes. Den leser bare når den lages. */
    const endringsordre = async () => {
      const ny = randomUUID();
      const n = await lesNesteSakskode(pool, bh(), ny, ENDRINGSORDRE);
      const kommando = {
        type: 'utstede_endringsordre',
        sakstittel: 'Flytting av teknisk rom',
        omfatter: [],
        beskrivelse: 'Teknisk rom flyttes fra plan U1 til plan 2.',
      };
      const vist = utstedelse(
        kommando,
        {
          sakId: ny,
          aktoerId: o.bh.id,
          part: 'BH',
          teamId: null,
          sakskode: { kode: n.kode, loepenummer: n.loepenummer },
          kontraktsforkortelse: n.kontraktsforkortelse,
          brevhode: n.brevhode,
          kontraktsfrister: FRISTER,
          tidspunkt: () => new Date(),
          nyId: randomUUID,
        },
        new Map(),
        KJERNE,
        { sendes: false }
      );
      if (!vist.godtatt) throw new Error(vist.avvisning.melding);
      const kropp = {
        ny_sak_id: ny,
        kommando_id: randomUUID(),
        kommando: { ...kommando, ...forhaandsvistBrev(vist.brev) },
        versjoner: [],
      };
      return () =>
        kall(neste(), '/api/kjerne/endringsordrer', {
          bruker: o.bh,
          prosjektId: o.prosjekt.id,
          kropp,
        });
    };
    /** Sakslista i et annet prosjekt, lest av en bruker som bare er med der. */
    const annetProsjekt = () =>
      kall(neste(), `/api/projects/${o.annetProsjekt.id}/saker`, {
        bruker: o.utenfor,
        prosjektId: o.annetProsjekt.id,
      });
    // Radsikkerheten skjuler sakene for eieren av basen, så antallet er fra katalogen.
    const antallSaker = async () =>
      (
        await eier().query<{ n: number }>(
          `SELECT CAST(SUM(rows) AS int) AS n FROM sys.partitions
            WHERE object_id = OBJECT_ID(N'koe.sak_metadata') AND index_id IN (0, 1)`
        )
      ).recordset[0]!.n;

    // Planene i basen og JIT i serveren er varme før noe måles.
    for (let i = 0; i < 8; i++) {
      await sendKravet(avvist);
      maaLykkes(await sendKravet(await fristkrav()));
      maaLykkes(await (await endringsordre())());
      maaLykkes(await (await godkjenning())());
      await annetProsjekt();
    }
    while ((await antallSaker()) < Number(v.saker)) maaLykkes(await sendKravet(await fristkrav()));
    await les();

    if (del === 'laas') {
      const brevene: [string, () => Promise<() => Promise<Svar>>][] = [
        [
          'godtatt fristkrav (TE)',
          async () =>
            (
              (k) => () =>
                sendKravet(k)
            )(await fristkrav()),
        ],
        ['avvist av kjernen (TE)', async () => () => sendKravet(avvist)],
        ['avvist, feil versjon (TE)', async () => () => sendKravet(grunnkrav, 9)],
        ['endringsordre (BH)', endringsordre],
        ['godkjenning (BH)', godkjenning],
      ];
      for (const [brev, lag] of brevene) {
        await ferske();
        const utfall: Utfall[] = [];
        for (let i = 0; i < gjenta; i++) utfall.push(await tatt((await lag())()));
        const m = await les();
        skriv({ brev, saker: await antallSaker(), ...hold(m.holdt), svar: samlet(utfall) });
      }
      return;
    }

    for (const samtidige of nivaaer) {
      await ferske();
      if (del === 'stoet') {
        for (let runde = 1; runde <= gjenta; runde++) {
          const sendinger: (() => Promise<Svar>)[] = [];
          const fraByggherren = v.angrep === 'godkjenning';
          if (fraByggherren) {
            // Fullmakten er for lav, så godkjenningen avvises etter at verdien er regnet under låsen.
            const avvises = await godkjenning({ art: 'beloep', beloep: 1 });
            for (let i = 0; i < samtidige; i++) sendinger.push(avvises);
          } else
            for (let i = 0; i < samtidige; i++) {
              const k = await angrepet(i);
              sendinger.push(() => sendKravet(k));
            }
          const eo = fraByggherren ? null : await endringsordre();
          const krav = fraByggherren ? await fristkrav() : null;
          const godkjenn = fraByggherren ? null : await godkjenning();
          const foer = samlet([await tatt(annetProsjekt())]);
          await les();
          const start = performance.now();
          const angrep = Promise.all(sendinger.map((send) => tatt(send())));
          await sov(100);
          const [a, ordren, svaret, kravet, annet] = await Promise.all([
            angrep,
            eo && tatt(eo()),
            godkjenn && tatt(godkjenn()),
            krav && tatt(sendKravet(krav)),
            tatt(annetProsjekt()),
          ]);
          const varighet = Math.round(performance.now() - start);
          const m = await les();
          skriv({
            samtidige,
            runde,
            varighet,
            brevene: samlet(a),
            motpart: krav ? { kravet } : { ordren, svaret },
            annetProsjekt: { foer: foer.ms!.median, under: annet },
            ...hold(m.holdt),
            ikkeGitt: m.ikkeGitt,
            pool: m.pool,
            hendelsesloekkeP99: m.hendelsesloekkeP99,
          });
        }
        continue;
      }
      for (let runde = 1; runde <= gjenta; runde++) {
        const godkjenninger: (() => Promise<Svar>)[] = [];
        for (let i = 0; i < 12; i++) godkjenninger.push(await godkjenning());
        await les();
        const slutt = performance.now() + Number(v.sekunder) * 1000;
        const paagaar = () => performance.now() < slutt;
        const gjentatt = async (arbeid: () => Promise<Utfall | null>, pause = 0) => {
          const ut: Utfall[] = [];
          while (paagaar()) {
            const u = await arbeid();
            if (!u) break;
            ut.push(u);
            if (pause) await sov(pause);
          }
          return ut;
        };
        const angrep = Promise.all(
          Array.from({ length: samtidige }, (_, i) =>
            gjentatt(async () => tatt(sendKravet(await angrepet(i))))
          )
        );
        await sov(1000);
        const [a, ordrer, svar, annet] = await Promise.all([
          angrep,
          gjentatt(async () => tatt((await endringsordre())()), 500),
          gjentatt(async () => {
            const g = godkjenninger.shift();
            return g ? tatt(g()) : null;
          }, 500),
          gjentatt(() => tatt(annetProsjekt()), 500),
        ]);
        const m = await les();
        skriv({
          samtidige,
          runde,
          sekunder: Number(v.sekunder),
          brevene: samlet(a.flat()),
          motpart: { ordrer: samlet(ordrer), svar: samlet(svar) },
          annetProsjekt: samlet(annet),
          ...hold(m.holdt),
          ikkeGitt: m.ikkeGitt,
          pool: m.pool,
          hendelsesloekkeP99: m.hendelsesloekkeP99,
        });
      }
    }
  } finally {
    for (const b of barn) {
      const ute = b.exitCode === null ? new Promise((ok) => b.once('exit', ok)) : null;
      if (b.connected) b.disconnect();
      await ute;
    }
    for (const gruppe of grupper) rmdirSync(gruppe);
    await forbered?.stopp();
    await rydd(o);
  }
}

if (process.argv[2] === '--server') await serverprosess();
else await maal();
