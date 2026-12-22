/**
 * Registeret over inngangene i TS-serveren (sikkerhetsinvariantene i
 * CLAUDE.md, #91 for kontraktsrollen). Hver inngang i `RUTER` prøves over HTTP
 * mot testbasen, så en ny inngang prøves uten at testen endres:
 * - uten sesjon: 401;
 * - en endring uten CSRF-token, eller med feil token: 403 fra autentiseringen;
 * - uten `X-Project-ID`, i et annet prosjekt, eller en sak i et annet prosjekt: 403;
 * - inngangen krever kontraktsrolle: et medlem uten kontraktsteam får 403;
 * - kontrollsaken: TE med alt i orden kommer forbi tilgangen.
 *
 * En inngang til prosjektet selv, uten sak, prøves uten sesjon, uten
 * `X-Project-ID`, med et annet prosjekt i hodet enn i stien og i et prosjekt
 * brukeren ikke er med i. En endring prøves også uten og med feil CSRF-token, og en
 * inngang som krever admin, med et medlem og en admin med leserolle.
 *
 * Inngangen som oppretter en sak, har ingen sak i stien. Den prøves som en
 * saksinngang, med en sak i et annet prosjekt i kroppen i stedet for i stien.
 *
 * En inngang uten prosjekt, uten sak eller uten sesjon står i en lukket liste her, med
 * begrunnelsen i registeret, som `OFFENTLIGE_RUTER` og `UTEN_PROSJEKT` i
 * `backend/tests/test_security/test_public_route_registry.py`. En ny slik
 * inngang gir rød test til den står i listen. En inngang uten prosjekt prøves
 * uten sesjon og uten og med feil CSRF-token.
 *
 * Ruteren kontrollerer tilgangen fra registeret, så en inngang som ikke står
 * der, finnes ikke: den gir 404 før noen behandler kalles.
 */

import { randomUUID } from 'node:crypto';
import { ServerResponse } from 'node:http';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  erAapen,
  erGodkjenner,
  erOpprettelse,
  erSaksrute,
  erUtenProsjekt,
  erUtenSak,
  type Rute,
  type Saksrute,
} from '../rutetyper.ts';
import { RUTER } from '../app.ts';
import { BREVRUTER } from '../brev.ts';
import { catendaId } from '../autorisasjon.ts';
import { sha256 } from '../sjekksum.ts';
import { entraIdentitet, entraIssuer } from '../entra.ts';
import type { EntraLeverandoer, Innloggingsleverandoer } from '../innlogging.ts';
import { fast } from '../inngang.ts';
import { opprettSesjon } from '../sesjon.ts';
import { settInn } from './sqlserver_migrert.ts';
import { sql, SQLSERVER_TILKOBLING } from './sqlserver.ts';
import {
  kall,
  lagOppsett,
  opprettKjernesak,
  rydd,
  startServer,
  type KjorendeServer,
  type Oppsett,
  type Testbruker,
} from './testbase.ts';

const navn = (r: Rute) =>
  `${r.metode} ${r.eksempel(erUtenSak(r) ? '<prosjekt>' : erGodkjenner(r) ? '<pakke>' : '<sak>')}`;
const kropp = (r: Rute) => (r.metode === 'GET' ? undefined : {});

/**
 * Inngangene med en JSON-kropp der ruteren prøver feltene (sikkerhetsinvariantene i CLAUDE.md,
 * #2765): ikke `GET`, ikke en fil, og ikke en kropp med flere former som behandleren prøver.
 */
const ruterenProeverFeltene = (r: Rute) =>
  r.metode !== 'GET' &&
  !('fil' in r && r.fil) &&
  !('kroppsfelt' in r && r.kroppsfelt && 'behandleren' in r.kroppsfelt);
const UKJENT_FELT = { aktor_id: '00000000-0000-4000-8000-000000000000' };

const UTEN_SESJON = [
  'GET /api/auth/catenda/login',
  'GET /api/auth/catenda/callback',
  'GET /api/auth/entra/login',
  'GET /api/auth/entra/callback',
  'POST /webhook/catenda/<hemmelighet>',
];
const UTEN_PROSJEKT = [
  'GET /api/auth/session',
  'POST /api/auth/logout',
  'GET /api/csrf-token',
  'GET /api/projects',
  'GET /api/godkjenning/pakker',
];
const UTEN_SAK = [
  'GET /api/projects/<prosjekt>',
  'GET /api/projects/<prosjekt>/members',
  'POST /api/projects/<prosjekt>/members/sync',
  'PATCH /api/projects/<prosjekt>/members/00000000-0000-0000-0000-000000000000',
  'GET /api/projects/<prosjekt>/saker',
  'GET /api/projects/<prosjekt>/rapport',
  'GET /api/projects/<prosjekt>/rapport/excel',
  'GET /api/projects/<prosjekt>/kontraktsfrister',
];
// Godkjennerinngangene prøves over HTTP i `godkjenner.test.ts`.
const UTEN_MEDLEMSKAP = [
  'GET /api/godkjenning/pakker/<pakke>',
  'POST /api/godkjenning/pakker/<pakke>/handlinger',
  'GET /api/godkjenning/pakker/<pakke>/saken',
  'GET /api/godkjenning/pakker/<pakke>/brev/00000000-0000-4000-8000-000000000000',
  'GET /api/godkjenning/pakker/<pakke>/vedlegg',
  'GET /api/godkjenning/pakker/<pakke>/vedlegg/00000000-0000-4000-8000-000000000000',
];
const NY_SAK = [
  'POST /api/kjerne/saker',
  'GET /api/kjerne/sakskode',
  'POST /api/kjerne/endringsordrer',
  'POST /api/kjerne/vedlegg',
  'DELETE /api/kjerne/vedlegg/00000000-0000-4000-8000-000000000000',
];

describe('registeret over inngangene', () => {
  it('inngangene uten sesjon, uten prosjekt, uten sak og uten medlemskap er de i de lukkede listene', () => {
    expect(RUTER.filter(erAapen).map(navn)).toEqual(UTEN_SESJON);
    expect(RUTER.filter(erUtenProsjekt).map(navn)).toEqual(UTEN_PROSJEKT);
    expect(RUTER.filter(erUtenSak).map(navn)).toEqual(UTEN_SAK);
    expect(RUTER.filter(erOpprettelse).map(navn)).toEqual(NY_SAK);
    expect(RUTER.filter(erGodkjenner).map(navn)).toEqual(UTEN_MEDLEMSKAP);
  });

  it.each(RUTER.filter((r) => !erSaksrute(r)).map((r) => [navn(r), r] as const))(
    '%s har en skriftlig begrunnelse for å stå uten sak, prosjekt eller sesjon',
    (_navn, r) => {
      const begrunnelse = erAapen(r)
        ? r.tilgang.utenSesjon
        : erUtenProsjekt(r)
          ? r.tilgang.utenProsjekt
          : erUtenSak(r)
            ? r.tilgang.utenSak
            : erOpprettelse(r)
              ? r.tilgang.nySak
              : erGodkjenner(r)
                ? r.tilgang.utenMedlemskap
                : '';
      expect(begrunnelse.trim().length).toBeGreaterThan(20);
      expect(r.eksempel('x')).toMatch(r.sti);
    }
  );

  it.each(RUTER.filter(erUtenSak).map((r) => [navn(r), r] as const))(
    '%s leser saksdata med kontraktsrolle eller leserolle, eller har en begrunnelse for at den ikke krever kontraktsrolle (#1922)',
    (_navn, r) => {
      const k = r.tilgang.kontraktsrolle as unknown;
      if (k === 'lesing') return;
      const ikke = (k as { ikke?: unknown } | undefined)?.ikke;
      expect(typeof ikke, 'kontraktsrolle mangler').toBe('string');
      expect(
        String(ikke).trim().length,
        'begrunnelsen for kontraktsrolle er for kort'
      ).toBeGreaterThan(20);
    }
  );

  it('en fast sti treffer bare seg selv, også med tegn som betyr noe i et regulært uttrykk (#716 punkt 4)', () => {
    const { sti } = fast('/api/a.b+c?(d)');
    expect('/api/a.b+c?(d)').toMatch(sti);
    for (const annen of ['/api/aXb+c?(d)', '/api/a.bbc?(d)', '/api/a.b+(d)', '/api/a.b+cd'])
      expect(annen).not.toMatch(sti);
  });

  it.each(RUTER.filter(erSaksrute).map((r) => [navn(r), r] as const))(
    '%s har prosjektrolle og kontraktsrolle, eller en begrunnelse for at den ikke krever rolle',
    (_navn, r) => {
      expect(['viewer', 'member']).toContain(r.tilgang.prosjektrolle);
      const k = r.tilgang.kontraktsrolle;
      if (k !== 'kreves' && k !== 'lesing') expect(k.ikke.trim().length).toBeGreaterThan(20);
      if (r.metode !== 'GET') expect(k).toBe('kreves');
      expect(r.eksempel('x')).toMatch(r.sti);
    }
  );
});

/** En innlogget bruker med rollen admin i `o.prosjekt`. */
async function adminI(o: Oppsett, leser: boolean): Promise<Testbruker> {
  const b = { id: randomUUID(), subjekt: randomUUID(), token: randomUUID(), csrf: randomUUID() };
  const eier = () => o.datalag.base.pool.request();
  await settInn(eier, 'app_users', { id: b.id, email: `${b.id}@test.example`, name: 'Admin' });
  await settInn(eier, 'app_project_memberships', {
    project_id: o.prosjekt.id,
    user_id: b.id,
    catenda_subject: catendaId(b.subjekt),
    user_email: `${b.id}@test.example`,
    display_name: 'Admin',
    role: 'admin',
    viewer_override: leser,
    active: true,
  });
  await settInn(eier, 'app_sessions', {
    token_hash: sha256(b.token),
    user_id: b.id,
    csrf_token: b.csrf,
    expires_at: { sql: 'DATEADD(hour, 1, SYSUTCDATETIME())' },
    sist_brukt: { sql: 'SYSUTCDATETIME()' },
  });
  return b;
}

const CATENDA: Innloggingsleverandoer = {
  autorisasjonsadresse: (state) => `https://catenda.test/oauth2/authorize?state=${state}`,
  byttKode: () => Promise.reject(new Error('Ingen kode i registertesten.')),
  bruker: () => Promise.reject(new Error('Ingen bruker i registertesten.')),
  prosjekter: () => Promise.reject(new Error('Ingen prosjekter i registertesten.')),
  medlemmer: () => Promise.reject(new Error('Ingen medlemmer i registertesten.')),
};

const ENTRA: EntraLeverandoer = {
  autorisasjonsadresse: (state) => `https://entra.test/authorize?state=${state}`,
  byttKode: () => Promise.reject(new Error('Ingen kode i registertesten.')),
  valider: () => Promise.reject(new Error('Ikke noe ID-token i registertesten.')),
};

/** En innlogget bruker med en Entra-identitet driften har registrert, uten medlemskap (#831). */
async function entraBruker(o: Oppsett): Promise<Testbruker> {
  const tenant = randomUUID();
  await settInn(() => o.datalag.base.pool.request(), 'entra_tenant', { tenant_id: tenant });
  const oid = randomUUID();
  await o.datalag.base.pool
    .request()
    .input('tenant', tenant)
    .input('oid', oid)
    .output('bruker', sql.UniqueIdentifier)
    .query(
      "EXEC koe_drift.registrer_entra_identitet @tenant, @oid, N'leder@test.example', N'Leder', @bruker OUTPUT"
    );
  const id = await entraIdentitet(o.datalag.kjoeretid.pool, {
    issuer: entraIssuer(tenant),
    subjekt: oid,
    epost: '',
    navn: '',
  });
  const ny = await opprettSesjon(o.datalag.kjoeretid.pool, id);
  return { id, subjekt: '', token: ny.token, csrf: ny.csrfToken };
}

describe.skipIf(!SQLSERVER_TILKOBLING)('hver inngang i registeret mot testbasene', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  // Med en innloggingsleverandør som står for Catenda, så de åpne inngangene ikke svarer 503.
  let medInnlogging: KjorendeServer;
  let sak: string;
  let annenSak: string;

  // Admin i prosjektet, med og uten leserolle, for inngangene som krever admin.
  let admin: Testbruker;
  let leserAdmin: Testbruker;
  let entra: Testbruker;

  beforeAll(async () => {
    o = await lagOppsett();
    [admin, leserAdmin] = [await adminI(o, false), await adminI(o, true)];
    entra = await entraBruker(o);
    server = await startServer(o);
    medInnlogging = await startServer(o, {
      innlogging: { frontend: 'https://app.example.no', oauth: CATENDA, entra: ENTRA },
    });
    sak = await opprettKjernesak(o);
    annenSak = await opprettKjernesak(o, o.annetProsjekt);
    // Oppsettet mot en SQL Server som nettopp har startet, kan ta mer enn 10 s (#797).
  }, 240_000);
  afterAll(async () => {
    await server?.stopp();
    await medInnlogging?.stopp();
    if (o) await rydd(o);
  }, 60_000);

  const hver = RUTER.filter(erSaksrute).map((r) => [navn(r), r] as const);
  /** Saken i testen har ikke noe brev, så PDF-en i eksempelstien gir 404 etter tilgangen. */
  const lest = (r: Rute) => (BREVRUTER.includes(r as Saksrute) ? 404 : 200);
  const utenProsjekt = RUTER.filter(erUtenProsjekt).map((r) => [navn(r), r] as const);

  it.each(utenProsjekt)('%s: uten sesjon gir 401', async (_n, r) => {
    const svar = await kall(server.url, r.eksempel(''), {
      bruker: null,
      prosjektId: null,
      kropp: kropp(r),
      metode: r.metode,
    });
    expect(svar.status).toBe(401);
    expect(svar.kropp.error).toBe('UNAUTHORIZED');
  });

  it.each(utenProsjekt.filter(([, r]) => r.metode !== 'GET'))(
    '%s: uten eller med feil CSRF-token gir 403',
    async (_n, r) => {
      for (const csrf of [null, 'feil']) {
        const svar = await kall(server.url, r.eksempel(''), {
          bruker: o.te,
          prosjektId: null,
          kropp: kropp(r),
          metode: r.metode,
          csrf,
        });
        expect(svar.status).toBe(403);
        expect(svar.kropp.error).toBe('CSRF validation failed');
      }
    }
  );

  // En egen sesjon, så en utlogging som ikke avvises, ikke tar sesjonen de andre testene bruker.
  it.each(utenProsjekt.filter(([, r]) => r.metode !== 'GET'))(
    '%s: et ukjent felt i kroppen gir 400 etter sesjonen',
    async (_n, r) => {
      const ny = await opprettSesjon(o.datalag.kjoeretid.pool, o.te.id);
      const svar = await kall(server.url, r.eksempel(''), {
        bruker: { ...o.te, token: ny.token, csrf: ny.csrfToken },
        prosjektId: null,
        kropp: UKJENT_FELT,
        metode: r.metode,
      });
      expect(svar.status).toBe(400);
      expect(svar.kropp.error).toBe('UGYLDIG_FORESPOERSEL');
      expect(svar.kropp.message).toContain('aktor_id');
    }
  );

  // En egen sesjon, så utloggingen ikke tar sesjonen de andre testene bruker.
  it.each(utenProsjekt)('%s: kontrollsaken uten prosjekt gir 200', async (_n, r) => {
    const ny = await opprettSesjon(o.datalag.kjoeretid.pool, o.te.id);
    const svar = await kall(server.url, r.eksempel(''), {
      bruker: { ...o.te, token: ny.token, csrf: ny.csrfToken },
      prosjektId: null,
      kropp: kropp(r),
      metode: r.metode,
    });
    expect(svar.status).toBe(200);
  });

  const utenSak = RUTER.filter(erUtenSak).map((r) => [navn(r), r] as const);

  it.each(utenSak)('%s: en Entra-sesjon uten medlemskap gir 403', async (_n, r) => {
    const svar = await kall(server.url, r.eksempel(o.prosjekt.id), {
      bruker: entra,
      prosjektId: o.prosjekt.id,
      kropp: kropp(r),
      metode: r.metode,
    });
    expect(svar.status).toBe(403);
  });

  it.each(utenSak)('%s: uten sesjon gir 401', async (_n, r) => {
    const svar = await kall(server.url, r.eksempel(o.prosjekt.id), {
      bruker: null,
      prosjektId: o.prosjekt.id,
      kropp: kropp(r),
      metode: r.metode,
    });
    expect(svar.status).toBe(401);
    expect(svar.kropp.error).toBe('UNAUTHORIZED');
  });

  it.each(utenSak.filter(([, r]) => r.metode !== 'GET'))(
    '%s: uten eller med feil CSRF-token gir 403',
    async (_n, r) => {
      for (const csrf of [null, 'feil']) {
        const svar = await kall(server.url, r.eksempel(o.prosjekt.id), {
          bruker: admin,
          prosjektId: o.prosjekt.id,
          kropp: kropp(r),
          metode: r.metode,
          csrf,
        });
        expect(svar.status).toBe(403);
        expect(svar.kropp.error).toBe('CSRF validation failed');
      }
    }
  );

  it.each(utenSak.filter(([, r]) => r.tilgang.prosjektrolle === 'admin'))(
    '%s: et medlem og en admin med leserolle gir 403',
    async (_n, r) => {
      for (const bruker of [o.te, leserAdmin]) {
        const svar = await kall(server.url, r.eksempel(o.prosjekt.id), {
          bruker,
          prosjektId: o.prosjekt.id,
          kropp: kropp(r),
          metode: r.metode,
        });
        expect(svar.status).toBe(403);
        expect(svar.kropp.error).toBe('FORBIDDEN');
      }
    }
  );

  it.each(utenSak)(
    '%s: uten prosjekt, med et annet prosjekt i hodet enn i stien eller i feil prosjekt gir 403',
    async (_n, r) => {
      const forsok = [
        { bruker: o.te, prosjektId: null, iStien: o.prosjekt.id },
        { bruker: o.te, prosjektId: o.annetProsjekt.id, iStien: o.prosjekt.id },
        { bruker: o.te, prosjektId: o.prosjekt.id, iStien: o.annetProsjekt.id },
        { bruker: o.te, prosjektId: o.annetProsjekt.id, iStien: o.annetProsjekt.id },
        { bruker: o.utenfor, prosjektId: o.prosjekt.id, iStien: o.prosjekt.id },
      ];
      for (const { bruker, prosjektId, iStien } of forsok) {
        const svar = await kall(server.url, r.eksempel(iStien), {
          bruker: bruker === o.te && r.tilgang.prosjektrolle === 'admin' ? admin : bruker,
          prosjektId,
          kropp: kropp(r),
          metode: r.metode,
        });
        expect(svar.status, JSON.stringify({ prosjektId, iStien })).toBe(403);
        expect(svar.kropp.error).toBe('FORBIDDEN');
      }
    }
  );

  it.each(utenSak.filter(([, r]) => r.tilgang.prosjektrolle !== 'admin'))(
    '%s: kontrollsaken i eget prosjekt gir 200',
    async (_n, r) => {
      for (const bruker of [o.te, o.leser]) {
        const svar = await kall(server.url, r.eksempel(o.prosjekt.id), {
          bruker,
          prosjektId: o.prosjekt.id,
        });
        expect(svar.status).toBe(200);
      }
    }
  );

  // DL-U15: sakene leses av et team for TE eller BH, eller med leserolle.
  it.each(utenSak.filter(([, r]) => r.tilgang.prosjektrolle !== 'admin'))(
    '%s: et medlem uten kontraktsteam og uten leserolle',
    async (_n, r) => {
      const svar = await kall(server.url, r.eksempel(o.prosjekt.id), {
        bruker: o.utenTeam,
        prosjektId: o.prosjekt.id,
      });
      if (r.tilgang.kontraktsrolle === 'lesing') {
        expect(svar.status).toBe(403);
        expect(svar.kropp.error).toBe('CONTRACT_ROLE_REQUIRED');
      } else {
        expect(svar.status).toBe(200);
      }
    }
  );

  // Kroppen `{}` og Catenda uten medlemsliste stopper etter tilgangen;
  // hva inngangene gjør, prøves i `prosjekter.test.ts`.
  const ETTER_TILGANGEN: Record<string, number> = {
    'POST /api/projects/<prosjekt>/members/sync': 503,
    'PATCH /api/projects/<prosjekt>/members/00000000-0000-0000-0000-000000000000': 400,
  };
  it.each(utenSak.filter(([, r]) => r.tilgang.prosjektrolle === 'admin'))(
    '%s: kontrollsaken med admin i eget prosjekt kommer forbi tilgangen',
    async (n, r) => {
      const svar = await kall(server.url, r.eksempel(o.prosjekt.id), {
        bruker: admin,
        prosjektId: o.prosjekt.id,
        kropp: kropp(r),
        metode: r.metode,
      });
      expect(svar.status).toBe(ETTER_TILGANGEN[n]);
    }
  );

  it.each(
    utenSak.filter(([, r]) => r.tilgang.prosjektrolle === 'admin' && ruterenProeverFeltene(r))
  )('%s: et ukjent felt i kroppen gir 400 etter tilgangen', async (_n, r) => {
    const svar = await kall(server.url, r.eksempel(o.prosjekt.id), {
      bruker: admin,
      prosjektId: o.prosjekt.id,
      kropp: UKJENT_FELT,
      metode: r.metode,
    });
    expect(svar.status).toBe(400);
    expect(svar.kropp.error).toBe('UGYLDIG_FORESPOERSEL');
    expect(svar.kropp.message).toContain('aktor_id');
  });

  // Uten kontraktsrolle avgjøres ingen side, så sakene leses uten (#1106).
  it.each(utenSak.filter(([, r]) => r.tilgang.prosjektrolle === 'admin'))(
    '%s: en sak i prosjektet i kroppen stopper ikke admin uten side, en sak i et annet prosjekt gir FORBIDDEN (#1106)',
    async (n, r) => {
      const iProsjektet = await kall(server.url, r.eksempel(o.prosjekt.id), {
        bruker: admin,
        prosjektId: o.prosjekt.id,
        kropp: { sak_id: sak },
        metode: r.metode,
      });
      // Sync tar ingen felt, så ruteren avviser `sak_id` med 400 etter tilgangen (#2765).
      expect([ETTER_TILGANGEN[n], 400]).toContain(iProsjektet.status);
      expect(iProsjektet.kropp.error ?? 'ingen').not.toMatch(/FORBIDDEN|UNAUTHORIZED|CONTRACT/);
      const utenfor = await kall(server.url, r.eksempel(o.prosjekt.id), {
        bruker: admin,
        prosjektId: o.prosjekt.id,
        kropp: { sak_id: annenSak },
        metode: r.metode,
      });
      expect(utenfor.status).toBe(403);
      expect(utenfor.kropp.error).toBe('FORBIDDEN');
    }
  );

  // Innloggingen sender til Catenda, og tilbakekallet uten forsøk til `login_failed`.
  const OMDIRIGERING: Record<string, string> = {
    'GET /api/auth/catenda/login': 'https://catenda.test/oauth2/authorize?state=',
    'GET /api/auth/catenda/callback': 'https://app.example.no/login?error=login_failed',
    'GET /api/auth/entra/login': 'https://entra.test/authorize?state=',
    'GET /api/auth/entra/callback': 'https://app.example.no/login?error=login_failed',
  };
  // Åpne ruter som prøves over HTTP i en annen fil, med fila (#942).
  const PROEVD_I_ANDRE_FILER: Record<string, string> = {
    'POST /webhook/catenda/<hemmelighet>': 'webhook.test.ts',
  };
  it('hver åpen rute prøves over HTTP her eller i fila i PROEVD_I_ANDRE_FILER', () => {
    const uproevd = RUTER.filter(erAapen)
      .map(navn)
      .filter((n) => !(n in OMDIRIGERING) && !(n in PROEVD_I_ANDRE_FILER));
    expect(uproevd).toEqual([]);
  });
  it.each(
    RUTER.filter(erAapen)
      .map((r) => [navn(r), r] as const)
      .filter(([n]) => n in OMDIRIGERING)
  )('%s: uten sesjon kommer forbi tilgangen og omdirigerer', async (n, r) => {
    const svar = await fetch(`${medInnlogging.url}${r.eksempel('')}`, { redirect: 'manual' });
    expect(svar.status).toBe(302);
    expect(svar.headers.get('location')?.startsWith(OMDIRIGERING[n])).toBe(true);
  });

  it.each(hver)('%s: uten sesjon gir 401', async (_n, r) => {
    const svar = await kall(server.url, r.eksempel(sak), {
      bruker: null,
      prosjektId: o.prosjekt.id,
      kropp: kropp(r),
      metode: r.metode,
    });
    expect(svar.status).toBe(401);
  });

  it.each(hver.filter(([, r]) => r.metode !== 'GET'))(
    '%s: uten eller med feil CSRF-token gir 403',
    async (_n, r) => {
      for (const csrf of [null, 'feil']) {
        const svar = await kall(server.url, r.eksempel(sak), {
          bruker: o.te,
          prosjektId: o.prosjekt.id,
          kropp: kropp(r),
          metode: r.metode,
          csrf,
        });
        expect(svar.status).toBe(403);
        expect(svar.kropp.error).toBe('CSRF validation failed');
      }
    }
  );

  it.each(hver)(
    '%s: uten prosjekt, i feil prosjekt eller mot en sak utenfor gir 403',
    async (_n, r) => {
      const forsok = [
        { bruker: o.te, prosjektId: null, sakId: sak },
        { bruker: o.utenfor, prosjektId: o.prosjekt.id, sakId: sak },
        { bruker: o.utenfor, prosjektId: o.annetProsjekt.id, sakId: sak },
        { bruker: o.te, prosjektId: o.prosjekt.id, sakId: annenSak },
        { bruker: o.te, prosjektId: o.annetProsjekt.id, sakId: annenSak },
      ];
      for (const { bruker, prosjektId, sakId } of forsok) {
        const svar = await kall(server.url, r.eksempel(sakId), {
          bruker,
          prosjektId,
          kropp: kropp(r),
          metode: r.metode,
        });
        expect(svar.status, JSON.stringify({ prosjektId, sakId })).toBe(403);
        expect(svar.kropp.error).toBe('FORBIDDEN');
      }
    }
  );

  // Entra-sesjonen gir ingen prosjekttilgang før unntaket for godkjenneren (GFK-U5, opphevet av GFK-U34; del 4 i #831).
  it.each(hver)('%s: en Entra-sesjon uten medlemskap gir 403', async (_n, r) => {
    const svar = await kall(server.url, r.eksempel(sak), {
      bruker: entra,
      prosjektId: o.prosjekt.id,
      kropp: kropp(r),
      metode: r.metode,
    });
    expect(svar.status).toBe(403);
    expect(svar.kropp.error).toBe('FORBIDDEN');
  });

  it.each(hver)('%s: kontraktsrollen', async (_n, r) => {
    const svar = await kall(server.url, r.eksempel(sak), {
      bruker: o.utenTeam,
      prosjektId: o.prosjekt.id,
      kropp: kropp(r),
      metode: r.metode,
    });
    if (r.tilgang.kontraktsrolle === 'kreves' || r.tilgang.kontraktsrolle === 'lesing') {
      expect(svar.status).toBe(403);
      expect(svar.kropp.error).toBe('CONTRACT_ROLE_REQUIRED');
    } else {
      expect(svar.status).toBe(200);
    }
  });

  it.each(hver.filter(([, r]) => r.metode === 'GET'))(
    '%s: svaret har Cache-Control: no-store, også når det ikke finnes (#1059)',
    async (_n, r) => {
      const svar = await fetch(`${server.url}${r.eksempel(sak)}`, {
        headers: { 'X-Project-ID': o.prosjekt.id, Cookie: `__Host-koe_session=${o.te.token}` },
      });
      expect(svar.status).toBeLessThan(500);
      expect(svar.headers.get('cache-control')).toBe('no-store');
    }
  );

  // `.claude/rules/tilgang.md`: prosjektgrensen avgjøres før kontraktsrollen, som i Flask (#1106).
  it.each(hver)(
    '%s: et medlem uten kontraktsteam mot en sak i et annet prosjekt gir FORBIDDEN, ikke kontraktsrollen (#1106)',
    async (_n, r) => {
      const svar = await kall(server.url, r.eksempel(annenSak), {
        bruker: o.utenTeam,
        prosjektId: o.prosjekt.id,
        kropp: kropp(r),
        metode: r.metode,
      });
      expect(svar.status).toBe(403);
      expect(svar.kropp.error).toBe('FORBIDDEN');
    }
  );

  it.each(hver.filter(([, r]) => r.metode === 'GET'))(
    '%s: leserollen leser uten kontraktsteam bare ved lesing (DL-U15)',
    async (_n, r) => {
      const svar = await kall(server.url, r.eksempel(sak), {
        bruker: o.leser,
        prosjektId: o.prosjekt.id,
      });
      if (r.tilgang.kontraktsrolle === 'kreves') {
        // Leserollen har ikke prosjektrollen `member`, så den inngangen avviser før kontraktsrollen.
        expect(svar.status).toBe(403);
        expect(svar.kropp.error).toBe(
          r.tilgang.prosjektrolle === 'member' ? 'FORBIDDEN' : 'CONTRACT_ROLE_REQUIRED'
        );
      } else {
        expect(svar.status).toBe(lest(r));
      }
    }
  );

  it.each(hver)('%s: kontrollsaken kommer forbi tilgangen', async (_n, r) => {
    const svar = await kall(server.url, r.eksempel(sak), {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      kropp: kropp(r),
      metode: r.metode,
    });
    // Vedlegget og brevet i eksempelstien finnes ikke; 404 kommer etter tilgangen.
    if (svar.kropp.error === 'VEDLEGG_FINNES_IKKE') expect(svar.status).toBe(404);
    else if (lest(r) === 404) expect(svar.kropp.error).toBe('BREV_FINNES_IKKE');
    else expect([200, 400]).toContain(svar.status);
    expect(svar.kropp.error ?? 'ingen').not.toMatch(/FORBIDDEN|CSRF|UNAUTHORIZED|CONTRACT/);
  });

  it.each(hver.filter(([, r]) => ruterenProeverFeltene(r)))(
    '%s: et ukjent felt i kroppen gir 400 etter tilgangen',
    async (_n, r) => {
      const svar = await kall(server.url, r.eksempel(sak), {
        bruker: o.te,
        prosjektId: o.prosjekt.id,
        kropp: UKJENT_FELT,
        metode: r.metode,
      });
      expect(svar.status).toBe(400);
      expect(svar.kropp.error).toBe('UGYLDIG_FORESPOERSEL');
      expect(svar.kropp.message).toContain('aktor_id');
    }
  );

  // `krevProsjekttilgang` avviser en kropp som ikke er et objekt før ruteren prøver feltene, så
  // den når aldri behandleren (#2765). Svaret er 400 etter SV-1 i #2848
  // (https://github.com/khjohns/endringsmeldinger/issues/2848#issuecomment-7621213511).
  it.each(hver.filter(([, r]) => ruterenProeverFeltene(r)))(
    '%s: en kropp som ikke er et objekt, avvises med 400 og når ikke behandleren',
    async (_n, r) => {
      for (const kropp of [['x'], 'x', 1, null]) {
        const svar = await kall(server.url, r.eksempel(sak), {
          bruker: o.te,
          prosjektId: o.prosjekt.id,
          kropp,
          metode: r.metode,
        });
        expect([svar.status, svar.kropp.error], JSON.stringify(kropp)).toEqual([
          400,
          'UGYLDIG_FORESPOERSEL',
        ]);
      }
    }
  );

  const nySak = RUTER.filter(erOpprettelse).map((r) => [navn(r), r] as const);

  it.each(nySak)('%s: krever kontraktsrolle og medlemskap', (_n, r) => {
    expect(r.tilgang).toMatchObject({ prosjektrolle: 'member', kontraktsrolle: 'kreves' });
  });

  it.each(nySak)('%s: uten sesjon gir 401', async (_n, r) => {
    const svar = await kall(server.url, r.eksempel(''), {
      metode: r.metode,
      bruker: null,
      prosjektId: o.prosjekt.id,
      kropp: kropp(r),
    });
    expect(svar.status).toBe(401);
    expect(svar.kropp.error).toBe('UNAUTHORIZED');
  });

  it.each(nySak.filter(([, r]) => r.metode !== 'GET'))(
    '%s: uten eller med feil CSRF-token gir 403',
    async (_n, r) => {
      for (const csrf of [null, 'feil']) {
        const svar = await kall(server.url, r.eksempel(''), {
          metode: r.metode,
          bruker: o.te,
          prosjektId: o.prosjekt.id,
          kropp: kropp(r),
          csrf,
        });
        expect(svar.status).toBe(403);
        expect(svar.kropp.error).toBe('CSRF validation failed');
      }
    }
  );

  it.each(nySak)(
    '%s: uten prosjekt, i feil prosjekt eller med en sak utenfor i kroppen gir 403',
    async (_n, r) => {
      const forsok = [
        { bruker: o.te, prosjektId: null, kropp: kropp(r) },
        { bruker: o.utenfor, prosjektId: o.prosjekt.id, kropp: kropp(r) },
        { bruker: o.te, prosjektId: o.annetProsjekt.id, kropp: kropp(r) },
        // En filinngang leser ikke kroppen som JSON, og en lesing har ingen kropp, så de har
        // ingen sak eller prosjekt i kroppen.
        ...(r.fil || r.metode === 'GET'
          ? []
          : [
              { bruker: o.te, prosjektId: o.prosjekt.id, kropp: { sak_id: annenSak } },
              {
                bruker: o.te,
                prosjektId: o.prosjekt.id,
                kropp: { prosjekt_id: o.annetProsjekt.id },
              },
            ]),
      ];
      for (const { bruker, prosjektId, kropp } of forsok) {
        const svar = await kall(server.url, r.eksempel(''), {
          bruker,
          prosjektId,
          kropp,
          metode: r.metode,
        });
        expect(svar.status, JSON.stringify({ prosjektId, kropp })).toBe(403);
        expect(svar.kropp.error).toBe('FORBIDDEN');
      }
    }
  );

  it.each(nySak)('%s: et medlem uten kontraktsteam gir 403', async (_n, r) => {
    const svar = await kall(server.url, r.eksempel(''), {
      metode: r.metode,
      bruker: o.utenTeam,
      prosjektId: o.prosjekt.id,
      kropp: kropp(r),
    });
    expect(svar.status).toBe(403);
    expect(svar.kropp.error).toBe('CONTRACT_ROLE_REQUIRED');
  });

  it.each(nySak.filter(([, r]) => !r.fil && r.metode !== 'GET'))(
    '%s: et medlem uten kontraktsteam med en sak i et annet prosjekt i kroppen gir FORBIDDEN (#1106)',
    async (_n, r) => {
      const svar = await kall(server.url, r.eksempel(''), {
        metode: r.metode,
        bruker: o.utenTeam,
        prosjektId: o.prosjekt.id,
        kropp: { sak_id: annenSak },
      });
      expect(svar.status).toBe(403);
      expect(svar.kropp.error).toBe('FORBIDDEN');
    }
  );

  it.each(nySak)('%s: kontrollsaken kommer forbi tilgangen', async (_n, r) => {
    const svar = await kall(server.url, r.eksempel(''), {
      metode: r.metode,
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      kropp: kropp(r),
    });
    // Opprettelsen og utstedelsen avviser den tomme kroppen; vedlegget mangler filnavnet eller
    // finnes ikke.
    const [status, feil] = ['/api/kjerne/saker', '/api/kjerne/endringsordrer'].includes(
      r.eksempel('')
    )
      ? [400, 'UGYLDIG_FORESPOERSEL']
      : r.metode === 'GET'
        ? [200, undefined]
        : r.fil
          ? [400, 'MANGLER_FILNAVN']
          : [404, 'VEDLEGG_FINNES_IKKE'];
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(status);
    expect(svar.kropp.error).toBe(feil);
  });

  it.each(nySak.filter(([, r]) => ruterenProeverFeltene(r)))(
    '%s: et ukjent felt i kroppen gir 400 etter tilgangen',
    async (_n, r) => {
      const svar = await kall(server.url, r.eksempel(''), {
        metode: r.metode,
        bruker: o.te,
        prosjektId: o.prosjekt.id,
        kropp: UKJENT_FELT,
      });
      expect(svar.status).toBe(400);
      expect(svar.kropp.error).toBe('UGYLDIG_FORESPOERSEL');
      expect(svar.kropp.message).toContain('aktor_id');
    }
  );

  it('lesingen av saken gir leserens side i part, og null med leserolle (#705, DL-U15)', async () => {
    for (const [bruker, part] of [
      [o.te, 'TE'],
      [o.bh, 'BH'],
      [o.leser, null],
    ] as const) {
      const svar = await kall(server.url, `/api/kjerne/saker/${sak}`, {
        bruker,
        prosjektId: o.prosjekt.id,
      });
      expect(svar.status).toBe(200);
      expect(svar.kropp.part).toBe(part);
    }
  });

  it('svarer ikke Catenda om teamet, gir lesingen og kontraktsrollen 503, og leserollen leser (DL-U15)', async () => {
    const utenTeamoppslag = await startServer(o, {
      catenda: {
        async medlemmer() {
          throw new Error('Synkronisering er ikke forventet i testene.');
        },
        async teammedlemmer() {
          throw new Error('Catenda svarer ikke.');
        },
      },
    });
    try {
      const lesing = [
        ...hver.filter(([, r]) => r.tilgang.kontraktsrolle === 'lesing'),
        ...utenSak.filter(([, r]) => r.tilgang.kontraktsrolle === 'lesing'),
      ];
      const kreves = hver.filter(([, r]) => r.tilgang.kontraktsrolle === 'kreves');
      expect(lesing.length).toBeGreaterThanOrEqual(2);
      expect(kreves.length).toBeGreaterThan(0);
      for (const [n, r] of [...lesing, ...kreves]) {
        const svar = await kall(
          utenTeamoppslag.url,
          r.eksempel(erSaksrute(r) ? sak : o.prosjekt.id),
          {
            bruker: o.te,
            prosjektId: o.prosjekt.id,
            kropp: kropp(r),
            metode: r.metode,
          }
        );
        expect([n, svar.status, svar.kropp.error]).toEqual([n, 503, 'CONTRACT_ACCESS_UNAVAILABLE']);
      }
      for (const [n, r] of lesing) {
        const svar = await kall(
          utenTeamoppslag.url,
          r.eksempel(erSaksrute(r) ? sak : o.prosjekt.id),
          {
            bruker: o.leser,
            prosjektId: o.prosjekt.id,
          }
        );
        expect([n, svar.status]).toEqual([n, lest(r)]);
      }
    } finally {
      await utenTeamoppslag.stopp();
    }
  });

  it('en sak i et annet prosjekt gir FORBIDDEN før Catenda spørres om teamet (#1106)', async () => {
    let teamoppslag = 0;
    const telleServer = await startServer(o, {
      catenda: {
        async medlemmer() {
          throw new Error('Synkronisering er ikke forventet i testene.');
        },
        async teammedlemmer() {
          teamoppslag++;
          throw new Error('Catenda svarer ikke.');
        },
      },
    });
    try {
      const medSide = hver.filter(([, r]) => typeof r.tilgang.kontraktsrolle === 'string');
      expect(medSide.length).toBeGreaterThan(0);
      for (const [n, r] of medSide) {
        const svar = await kall(telleServer.url, r.eksempel(annenSak), {
          bruker: o.te,
          prosjektId: o.prosjekt.id,
          kropp: kropp(r),
          metode: r.metode,
        });
        expect([n, svar.status, svar.kropp.error]).toEqual([n, 403, 'FORBIDDEN']);
      }
      expect(teamoppslag).toBe(0);
      // Kontrollsak: mot saken i prosjektet spørres Catenda, og svaret er 503.
      const [n, r] = medSide[0];
      const svar = await kall(telleServer.url, r.eksempel(sak), {
        bruker: o.te,
        prosjektId: o.prosjekt.id,
        kropp: kropp(r),
        metode: r.metode,
      });
      expect([n, svar.status]).toEqual([n, 503]);
      expect(teamoppslag).toBeGreaterThan(0);
    } finally {
      await telleServer.stopp();
    }
  });

  it('en sak TS-kjernen ikke har skrevet, gir 404 (#705)', async () => {
    const pythonsak = await opprettKjernesak(o, o.prosjekt, null);
    const svar = await kall(server.url, `/api/kjerne/saker/${pythonsak}`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
    });
    expect(svar.status).toBe(404);
    expect(svar.kropp.error).toBe('SAK_FINNES_IKKE');
  });

  it('en sti som ikke står i registeret, gir 404', async () => {
    for (const [metode, sti] of [
      ['GET', `/api/kjerne/saker/${sak}/journal`],
      ['POST', `/api/kjerne/saker/${sak}`],
      ['DELETE', `/api/kjerne/saker/${sak}`],
    ]) {
      const svar = await kall(server.url, sti, {
        bruker: o.te,
        prosjektId: o.prosjekt.id,
        metode,
      });
      expect(svar.status, `${metode} ${sti}`).toBe(404);
    }
  });

  it('godtar ikke Node rutens hoder, skrives reservesvaret uten dem, så klienten får et svar (#877 #893-5)', async () => {
    const ekte = ServerResponse.prototype.writeHead;
    const skrevet: unknown[][] = [];
    // Et hode bare ruten har, for `Referrer-Policy` står også på svar uten rutens hoder (#1807).
    const rute = RUTER.find((r) => r.sti.test('/api/auth/catenda/login'))!;
    const hoder = rute.hoder!;
    hoder['X-Rute'] = 'innlogging';
    const spion = vi.spyOn(ServerResponse.prototype, 'writeHead').mockImplementation(function (
      this: ServerResponse,
      ...argumenter: unknown[]
    ) {
      skrevet.push(argumenter);
      // Første svar og første reservesvar har rutens hoder; Node avviser dem begge.
      if (skrevet.length <= 2) throw new TypeError('Ugyldig hode');
      return (ekte as (...a: unknown[]) => ServerResponse).apply(this, argumenter);
    } as typeof ekte);
    try {
      const svar = await fetch(`${server.url}/api/auth/catenda/login`, { redirect: 'manual' });
      expect(svar.status).toBe(500);
      expect(((await svar.json()) as { error: string }).error).toBe('INTERNAL_ERROR');
    } finally {
      spion.mockRestore();
      delete hoder['X-Rute'];
    }
    expect(skrevet).toHaveLength(3);
    expect(skrevet[1].at(-1)).toHaveProperty('x-rute');
    expect(skrevet[2].at(-1)).not.toHaveProperty('x-rute');
  });

  it('en sti new URL ikke kan lese, gir 404 og tar ikke ned serveren (#754)', async () => {
    const svar = await fetch(`${server.url}//`);
    expect(svar.status).toBe(404);
    expect(((await svar.json()) as { error: string }).error).toBe('NOT_FOUND');
    // Kontrollsak: serveren svarer fortsatt.
    expect((await fetch(`${server.url}/api/ukjent`)).status).toBe(404);
  });

  it('en sti som begynner med //, leses ikke som en vert foran en kjent rute (#763 punkt 6)', async () => {
    const sti = `/api/projects/${encodeURIComponent(o.prosjekt.id)}/members`;
    // Kontrollsak: den kjente ruta finnes og krever innlogging.
    expect((await fetch(`${server.url}${sti}`)).status).toBe(401);
    const svar = await fetch(`${server.url}//angriper.example${sti}`);
    expect(svar.status).toBe(404);
    expect(((await svar.json()) as { error: string }).error).toBe('NOT_FOUND');
  });

  it('et medlems-ID som ikke kan dekodes, gir en feil om ressursen, ikke om prosjektet (#825 punkt 5)', async () => {
    const svar = await fetch(
      `${server.url}/api/projects/${encodeURIComponent(o.prosjekt.id)}/members/%E0%A4%A`,
      { method: 'PATCH' }
    );
    expect(svar.status).toBe(404);
    expect(((await svar.json()) as { message: string }).message).toBe(
      'Ukjent ressurs i prosjektet.'
    );
  });
});
