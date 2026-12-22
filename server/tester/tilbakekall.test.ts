/**
 * Returstien og hodene i tilbakekallet fra innloggingen (#716 punkt 7, #763
 * punkt 8), med frontenden fra miljøet. Resten av innloggingsinngangene prøves i
 * `innlogging.test.ts`.
 *
 * Forventningen for returstien er kravet i #659: en lokal sti, og nettleseren
 * løser opp punktsegmentene før den følger omdirigeringen, så stien må være
 * lokal også etterpå. Forventningen for hodene er funnet i #763 punkt 8: et hode
 * Node avviser, gir 500 uten kapsel, så ingen sesjon skal være opprettet eller
 * slettet før hodene er prøvd.
 *
 * Forventningene for den stille innloggingen er «Forventede resultater» i #3271.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sesjonsnavn } from '../autorisasjon.ts';
import { validateHeaderValue } from 'node:http';
import { CatendaOAuth } from '../catenda.ts';
import { innloggingFraMiljoe, tryggRetursti, type Innloggingsleverandoer } from '../innlogging.ts';
import type { Pool } from '../datalag.ts';
import { lesSesjon, opprettInnloggingsforsoek, opprettSesjon } from '../sesjon.ts';
import { lagOppsett, rydd, startServer, type KjorendeServer, type Oppsett } from './testbase.ts';
import { SQLSERVER_TILKOBLING } from './sqlserver.ts';

describe('en retursti som løses opp til //, gir / (#716 punkt 7)', () => {
  it.each([
    '/.//angriper.example',
    '/x/..//angriper.example',
    '/%2e//angriper.example',
    '/x/%2e%2e//angriper.example',
  ])('%j', (inn) => {
    // Forutsetningen: nettleseren gjør stien til `//angriper.example`.
    expect(new URL(inn, 'https://app.example.no').pathname).toBe('//angriper.example');
    expect(tryggRetursti(inn)).toBe('/');
  });

  it.each([
    ['/./saker/1', '/./saker/1'],
    ['/x/../saker//1', '/x/../saker//1'],
  ])('kontrollsak: %j gir %j', (inn, ut) => {
    expect(tryggRetursti(inn)).toBe(ut);
  });
});

describe('en frontend med tegn utenfor ASCII i verten (#763 punkt 8)', () => {
  it('gir verten i punycode, så adressen kan stå i Location', () => {
    const { frontend } = innloggingFraMiljoe({
      AUTH_FRONTEND_URL: 'https://endring.øbf.example/',
      CATENDA_CLIENT_ID: 'klient',
      CATENDA_CLIENT_SECRET: 'hemmelig',
      CATENDA_LOGIN_REDIRECT_URI: 'https://endring.xn--bf-kka.example/api/auth/catenda/callback',
    });
    expect(frontend).toBe('https://endring.xn--bf-kka.example');
    expect(() => validateHeaderValue('Location', `${frontend}/saker/1`)).not.toThrow();
  });
});

describe.skipIf(!SQLSERVER_TILKOBLING)('hodene i tilbakekallet mot testbasene', () => {
  const SESJON = sesjonsnavn();
  let o: Oppsett;
  let server: KjorendeServer;
  let byttet = 0;
  const oauth: Innloggingsleverandoer = {
    autorisasjonsadresse: (state) => `https://catenda.test/oauth2/authorize?state=${state}`,
    async byttKode() {
      byttet += 1;
      return 'brukertoken';
    },
    async bruker() {
      return { subjekt: 'b'.repeat(32), epost: 'ola@test.example', navn: 'Ola' };
    },
    async prosjekter() {
      return new Set<string>();
    },
    async medlemmer() {
      throw new Error('Ingen koblede prosjekter i testen.');
    },
  };

  beforeAll(async () => {
    o = await lagOppsett();
    // `☃` er utenfor latin1, så Node avviser `Location`.
    server = await startServer(o, { innlogging: { frontend: 'https://☃.example', oauth } });
  }, 240_000);
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  }, 60_000);

  it('et hode Node avviser, gir 500 før koden byttes, og den gamle sesjonen består (#763 punkt 8)', async () => {
    const pool = o.datalag.kjoeretid.pool;
    const gammel = await opprettSesjon(pool, o.te.id);
    const forsoek = await opprettInnloggingsforsoek(pool, '/saker/1');
    const svar = await fetch(
      `${server.url}/api/auth/catenda/callback?state=${forsoek.state}&code=kode`,
      {
        headers: { Cookie: `${SESJON}=${gammel.token}; ${SESJON}_login=${forsoek.nettleser}` },
        redirect: 'manual',
      }
    );
    expect(svar.status).toBe(500);
    expect(svar.headers.getSetCookie()).toEqual([]);
    expect(byttet).toBe(0);
    expect((await lesSesjon(pool, gammel.token))?.bruker.id.toLowerCase()).toBe(o.te.id);
  });
});

describe.skipIf(!SQLSERVER_TILKOBLING)(
  'sesjonene i tilbakekallet mot testbasene (#854 punkt 1)',
  () => {
    const SESJON = sesjonsnavn();
    let o: Oppsett;
    let server: KjorendeServer;
    let opprettelser = 0;
    const oauth: Innloggingsleverandoer = {
      autorisasjonsadresse: (state) => `https://catenda.test/oauth2/authorize?state=${state}`,
      byttKode: async () => 'brukertoken',
      bruker: async () => ({ subjekt: 'c'.repeat(32), epost: 'kari@test.example', navn: 'Kari' }),
      prosjekter: async () => new Set<string>(),
      async medlemmer() {
        throw new Error('Ingen koblede prosjekter i testen.');
      },
    };

    /** Poolen, med den første opprettelsen av en sesjon som feiler. */
    function medFeilendeOpprettelse(pool: Pool): Pool {
      return new Proxy(pool, {
        get(maal, navn) {
          if (navn !== 'request') {
            const verdi = Reflect.get(maal, navn, maal);
            return typeof verdi === 'function' ? verdi.bind(maal) : verdi;
          }
          return () => {
            const foresporsel = maal.request();
            const utfoer = foresporsel.execute.bind(foresporsel);
            foresporsel.execute = ((prosedyre: string) =>
              prosedyre === 'koe_api.opprett_sesjon' && ++opprettelser === 1
                ? Promise.reject(new Error('Forbindelsen ble brutt'))
                : utfoer(prosedyre)) as typeof foresporsel.execute;
            return foresporsel;
          };
        },
      });
    }

    const antallSesjoner = async () =>
      (
        await o.datalag.base.pool
          .request()
          .query<{ antall: number }>('SELECT COUNT(*) AS antall FROM koe.app_sessions')
      ).recordset[0].antall;

    beforeAll(async () => {
      o = await lagOppsett();
      server = await startServer(o, {
        datalag: medFeilendeOpprettelse(o.datalag.kjoeretid.pool),
        innlogging: { frontend: 'https://app.example.no', oauth },
      });
    }, 240_000);
    afterAll(async () => {
      await server?.stopp();
      if (o) await rydd(o);
    }, 60_000);

    it('feiler opprettelsen av den nye sesjonen, får klienten ingen sesjon, og den gamle består (#2245)', async () => {
      const pool = o.datalag.kjoeretid.pool;
      const gammel = await opprettSesjon(pool, o.te.id);
      const forsoek = await opprettInnloggingsforsoek(pool, '/saker/1');
      const foer = await antallSesjoner();
      const svar = await fetch(
        `${server.url}/api/auth/catenda/callback?state=${forsoek.state}&code=kode`,
        {
          headers: { Cookie: `${SESJON}=${gammel.token}; ${SESJON}_login=${forsoek.nettleser}` },
          redirect: 'manual',
        }
      );
      // #2978: returstien fra forsøket står med, så en ny prøve ender på saken.
      expect(svar.headers.get('location')).toBe(
        'https://app.example.no/login?error=login_failed&return_to=%2Fsaker%2F1'
      );
      expect(svar.headers.getSetCookie().some((k) => k.startsWith(`${SESJON}=`))).toBe(false);
      expect(opprettelser).toBe(1);
      expect(await antallSesjoner()).toBe(foer);
      expect((await lesSesjon(pool, gammel.token))?.bruker.id.toLowerCase()).toBe(o.te.id);
    });
  }
);

describe.skipIf(!SQLSERVER_TILKOBLING)('den stille innloggingen mot testbasene (#3271)', () => {
  const SESJON = sesjonsnavn();
  const FORSOEK = `${SESJON}_login`;
  const FRONTEND = 'https://app.example.no';
  const RETUR = '/p/saker/1?fane=historikk';
  const MISLYKTES = `${FRONTEND}/login?error=login_failed&return_to=${encodeURIComponent(RETUR)}`;
  let o: Oppsett;
  let server: KjorendeServer;
  const ekte = new CatendaOAuth({
    klientId: 'klient',
    klienthemmelighet: 'hemmelig',
    tilbakekallsadresse: `${FRONTEND}/api/auth/catenda/callback`,
  });
  const oauth: Innloggingsleverandoer = {
    autorisasjonsadresse: (state, stille) => ekte.autorisasjonsadresse(state, stille),
    async byttKode(kode) {
      if (kode !== 'god-kode') throw new Error('Catenda svarte med feil');
      return 'brukertoken';
    },
    bruker: async () => ({ subjekt: 'd'.repeat(32), epost: 'per@test.example', navn: 'Per' }),
    prosjekter: async () => new Set<string>(),
    async medlemmer() {
      throw new Error('Ingen koblede prosjekter i testen.');
    },
  };

  beforeAll(async () => {
    o = await lagOppsett();
    server = await startServer(o, {
      innlogging: { frontend: FRONTEND, oauth, grense: { tillat: () => true } },
    });
  }, 240_000);
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  }, 60_000);

  /** Svaret, med parametrene til Catenda og verdien i innloggingskapselen når de er med. */
  async function hent(sti: string, hoder: Record<string, string>) {
    const svar = await fetch(`${server.url}${sti}`, { headers: hoder, redirect: 'manual' });
    const adresse = new URL(svar.headers.get('location') ?? '');
    const kapsler = svar.headers.getSetCookie();
    const forsoek = kapsler.filter((k) => k.startsWith(`${FORSOEK}=`));
    expect(svar.status).toBe(302);
    expect(forsoek.length).toBeLessThanOrEqual(1);
    return {
      adresse,
      tilCatenda: adresse.origin === 'https://api.catenda.com',
      prompt: adresse.searchParams.get('prompt'),
      state: adresse.searchParams.get('state') ?? '',
      /** `undefined` når svaret lar kapselen ligge, og tom når den slettes. */
      kapsel: forsoek[0]?.split(';', 1)[0].slice(FORSOEK.length + 1),
      get nettleser() {
        if (!this.kapsel) throw new Error('Svaret har ikke et nytt forsøk');
        return this.kapsel;
      },
      sesjon: kapsler.some((k) => k.startsWith(`${SESJON}=`)),
    };
  }
  const start = (fra?: string, nettleser?: string) =>
    hent(`/api/auth/catenda/login?return_to=${encodeURIComponent(RETUR)}`, {
      ...(fra && { 'Sec-Fetch-Site': fra }),
      ...(nettleser && { Cookie: `${FORSOEK}=${nettleser}` }),
    });
  const tilbake = (forsoek: { state: string; nettleser: string }, svar: string) =>
    hent(`/api/auth/catenda/callback?state=${forsoek.state}&${svar}`, {
      Cookie: `${FORSOEK}=${forsoek.nettleser}`,
    });
  const antall = async (tabell: 'app_sessions' | 'app_oauth_attempts' | 'tilgangslogg') =>
    (
      await o.datalag.base.pool
        .request()
        .query<{ antall: number }>(`SELECT COUNT(*) AS antall FROM koe.${tabell}`)
    ).recordset[0].antall;

  it('er brukeren kjent i Catenda, gir «Logg inn» sesjonen uten en side fra Catenda', async () => {
    const stille = await start('same-origin');
    expect(stille.tilCatenda).toBe(true);
    expect(stille.prompt).toBe('none');
    const inne = await tilbake(stille, 'code=god-kode');
    expect(inne.adresse.href).toBe(`${FRONTEND}${RETUR}`);
    expect(inne.sesjon).toBe(true);
    expect(inne.kapsel).toBe('');
  });

  it.each(['cross-site', 'same-site', 'none', undefined])(
    'en innlogging som ikke starter i løsningen (Sec-Fetch-Site: %s), er den vanlige',
    async (fra) => {
      const vanlig = await start(fra);
      expect(vanlig.tilCatenda).toBe(true);
      expect(vanlig.prompt).toBeNull();
    }
  );

  it.each([
    ['Catenda svarte med en ukjent feilkode', 'error=ukjent'],
    ['kontoen i Catenda ble avvist', 'code=ukjent-kode'],
    ['brukeren kom aldri tilbake fra Catenda', null],
  ])('neste innlogging er den vanlige når %s på det stille forsøket', async (_, svar) => {
    const stille = await start('same-origin');
    if (svar) expect((await tilbake(stille, svar)).kapsel).toBeUndefined();
    const vanlig = await start('same-origin', stille.nettleser);
    expect(vanlig.tilCatenda).toBe(true);
    expect(vanlig.prompt).toBeNull();
    expect((await tilbake(vanlig, 'code=god-kode')).adresse.href).toBe(`${FRONTEND}${RETUR}`);
  });

  it.each([
    'login_required',
    'consent_required',
    'interaction_required',
    'account_selection_required',
    'access_denied',
  ])('%s gir den vanlige innloggingen med et nytt forsøk og samme returadresse', async (kode) => {
    const stille = await start('same-origin');
    const foer = {
      sesjoner: await antall('app_sessions'),
      forsoek: await antall('app_oauth_attempts'),
      logg: await antall('tilgangslogg'),
    };
    const vanlig = await tilbake(stille, `error=${kode}`);
    expect(vanlig.tilCatenda).toBe(true);
    expect(vanlig.prompt).toBeNull();
    expect(vanlig.sesjon).toBe(false);
    expect(vanlig.state).not.toBe(stille.state);
    expect(vanlig.nettleser).not.toBe(stille.nettleser);
    // Det brukte forsøket er borte og det nye er lagret. Ingen er avvist ennå.
    expect({
      sesjoner: await antall('app_sessions'),
      forsoek: await antall('app_oauth_attempts'),
      logg: await antall('tilgangslogg'),
    }).toEqual(foer);
    const inne = await tilbake(vanlig, 'code=god-kode');
    expect(inne.adresse.href).toBe(`${FRONTEND}${RETUR}`);
    expect(inne.sesjon).toBe(true);
  });

  it('samme feil i det andre forsøket gir login_failed, så det ikke går i sløyfe', async () => {
    const vanlig = await tilbake(await start('same-origin'), 'error=login_required');
    const slutt = await tilbake(vanlig, 'error=login_required');
    expect(slutt.adresse.href).toBe(MISLYKTES);
    expect(slutt.sesjon).toBe(false);
    expect(slutt.kapsel).toBe('');
  });

  it.each([
    'error=server_error',
    'error=unauthorized_client',
    'error=LOGIN_REQUIRED',
    'error=login_required&error=server_error',
    'code=ukjent-kode',
    '',
  ])('et annet svar på det stille forsøket (%j) gir login_failed uten sesjon', async (svar) => {
    const slutt = await tilbake(await start('same-origin'), svar);
    expect(slutt.adresse.href).toBe(MISLYKTES);
    expect(slutt.sesjon).toBe(false);
  });

  it('det stille forsøket kan ikke brukes igjen, verken med feilen eller med en kode', async () => {
    const stille = await start('same-origin');
    await tilbake(stille, 'error=login_required');
    for (const svar of ['error=login_required', 'code=god-kode']) {
      const igjen = await tilbake(stille, svar);
      expect(igjen.adresse.href).toBe(`${FRONTEND}/login?error=login_failed`);
      expect(igjen.sesjon).toBe(false);
    }
  });

  it('en kapsel som er merket som stille av klienten, gir ikke et nytt forsøk', async () => {
    const vanlig = await start();
    const slutt = await tilbake(
      { ...vanlig, nettleser: `stille.${vanlig.nettleser}` },
      'error=login_required'
    );
    expect(slutt.adresse.href).toBe(`${FRONTEND}/login?error=login_failed`);
  });
});
