/**
 * Vakta for tillatelseslisten i brokeren mot Catenda-kallene i
 * `docs/datamodell/dataflyt.toml` (#1200), som listen skal følge (README).
 * `GET /v2/user` og `GET …/comments` sto i fila, men manglet i listen, og det
 * viste seg først som 403 i de levende testene (#1149).
 *
 * Fila leses med en liten leser for stegene: `[[flyt.steg]]`, `endepunkt` på
 * én eller flere linjer og `kode` på én eller flere linjer. Et endepunkt med en
 * sti under `/v2`, `/opencde` eller `/oauth2`, eller en forkortet sti med `…/`,
 * er et kall og må kunne tolkes. Et kall med spørrestreng eller sider regnes som
 * avvist på en regel med førsjekk (`regelForKall`).
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { regelForKall, type Miljoe } from './broker.ts';

const DATAFLYT = resolve(dirname(fileURLToPath(import.meta.url)), '../../docs/datamodell/dataflyt.toml');

const PROSJEKT = '0123456789abcdef0123456789abcdef';
const BOARD = 'fedcba9876543210fedcba9876543210';
const BIBLIOTEK = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
const ANNEN_ID = 'cccccccc-cccc-cccc-cccc-cccccccccccc';

const miljoe: Miljoe = {
  BROKERNOKKEL: 'brokernokkel-for-testen',
  CATENDA_CLIENT_ID: 'klient',
  CATENDA_CLIENT_SECRET: 'catenda-hemmelighet',
  CATENDA_PROSJEKT_ID: PROSJEKT,
  CATENDA_TOPIC_BOARD_ID: BOARD,
  CATENDA_BIBLIOTEK_ID: BIBLIOTEK,
  CATENDA_MAPPE_ID: 'dddddddddddddddddddddddddddddddd',
};

const PLASSHOLDERE: Record<string, string> = {
  catenda_project_id: PROSJEKT,
  topic_board_id: BOARD,
  catenda_board_id: BOARD,
  library_id: BIBLIOTEK,
  topic_guid: ANNEN_ID,
  catenda_topic_id: ANNEN_ID,
  related_topic_guid: ANNEN_ID,
  item_id: ANNEN_ID,
  team_id: ANNEN_ID,
  object_id: ANNEN_ID,
  webhook_id: ANNEN_ID,
};

/**
 * Stegene i `dataflyt.toml` med kall brokeren bevisst ikke slipper gjennom, som flyt-ID og
 * endepunktet slik det står. `avvist` og `tillatt` er alle kallene i steget.
 */
const UNNTAK: Record<string, { grunn: string; avvist: string[]; tillatt?: string[] }> = {
  'C22 POST /oauth2/token': {
    grunn:
      'Brokeren svarer selv på tokenkallet til integrasjonen (client_credentials) med brokernøkkelen ' +
      '(`tokenkall` i broker.ts), og sender det ikke videre til Catenda.',
    avvist: ['POST /oauth2/token'],
  },
  'C26 POST /oauth2/token': {
    grunn:
      'Innloggingen i TS-serveren bytter koden med authorization_code mot Catenda, ikke gjennom brokeren (#715). ' +
      'Brokeren svarer selv på tokenkallet, bare med client_credentials, og slipper det ikke gjennom.',
    avvist: ['POST /oauth2/token'],
  },
  'C29 POST /oauth2/token': {
    grunn:
      'Brokeren svarer selv på tokenkallet til integrasjonen (client_credentials) med brokernøkkelen ' +
      '(`tokenkall` i broker.ts), og sender det ikke videre til Catenda.',
    avvist: ['POST /oauth2/token'],
  },
  'C26 GET /v2/projects (sidevis)': {
    grunn:
      'Prosjektlisten hentes med brukerens token ved innloggingen i TS-serveren, som ikke går gjennom brokeren (#715). ' +
      'Brokeren er avgrenset til ett Catenda-prosjekt.',
    avvist: ['GET /v2/projects (sidevis)'],
  },
  'C18 POST og DELETE /opencde/bcf/3.0/projects/{topic_board_id}/extensions/types': {
    grunn:
      'Det delte testboardet endres ikke: brokeren slipper skrivingen på typene og statusene bare gjennom på et ' +
      'annet board med prefikset i testprosjektet (`livetestboard` i broker.ts). Live-testene skriver på et eget board, ' +
      '`koe-livetest-board`.',
    avvist: ['POST og DELETE /opencde/bcf/3.0/projects/{topic_board_id}/extensions/types'],
  },
  'C18 POST og PUT og DELETE /opencde/bcf/3.0/projects/{topic_board_id}/extensions/statuses': {
    grunn:
      'Det delte testboardet endres ikke: brokeren slipper skrivingen på typene og statusene bare gjennom på et ' +
      'annet board med prefikset i testprosjektet (`livetestboard` i broker.ts). Live-testene skriver på et eget board, ' +
      '`koe-livetest-board`.',
    avvist: ['POST og PUT og DELETE /opencde/bcf/3.0/projects/{topic_board_id}/extensions/statuses'],
  },
  'C28 GET /v2/projects (sidevis)': {
    grunn: 'Brokeren er avgrenset til ett Catenda-prosjekt, og listen viser alle prosjektene integrasjonen er med i (#3249).',
    avvist: ['GET /v2/projects (sidevis)'],
  },
  ...Object.fromEntries(
    ['C18', 'C28'].map((flyt) => [
      `${flyt} GET /v2/projects/{catenda_project_id}/libraries (sidevis)`,
      {
        grunn: 'Ikke åpnet i brokeren ennå (#3249).',
        avvist: ['GET /v2/projects/{catenda_project_id}/libraries (sidevis)'],
      },
    ])
  ),
  ...Object.fromEntries(
    ['GET', 'POST', 'PUT'].map((metode) => {
      const endepunkt = `${metode} /v2/projects/{catenda_project_id}/webhooks/user${metode === 'PUT' ? '/{webhook_id}' : ''}`;
      return [
        `C18 ${endepunkt}`,
        {
          grunn:
            'Svaret har adressen med den hemmelige stien til mottaket (INT-01), og testprosjektet er delt. ' +
            'Brokeren kan ikke åpnes for kallene uten å ta adressene ut av svaret og verne andres webhooker (#3249).',
          avvist: [endepunkt],
        },
      ];
    })
  ),
};

type Steg = { flyt: string; endepunkt: string; kode: string[] };

const noekkel = (s: Steg) => `${s.flyt} ${s.endepunkt}`;

/** Stegene i fila. Kaster når et steg mangler `endepunkt` eller `kode`. */
function lesSteg(tekst: string): Steg[] {
  const steg: Steg[] = [];
  let flyt = '';
  for (const blokk of tekst.split(/^(?=[ \t]*\[\[)/m).map((b) => b.trimStart())) {
    const id = /^\[\[flyt\]\]$[\s\S]*?^\s*id = "([^"]+)"$/m.exec(blokk);
    if (id) flyt = id[1];
    if (!blokk.startsWith('[[flyt.steg]]')) continue;
    const endepunkt = /^\s*endepunkt = (?:"""([\s\S]*?)"""|"([^"]*)")$/m.exec(blokk);
    const kode = /^\s*kode = \[([\s\S]*?)\]$/m.exec(blokk);
    if (!endepunkt || !kode) throw new Error(`Et steg i ${flyt} mangler endepunkt eller kode`);
    steg.push({
      flyt,
      endepunkt: (endepunkt[1] ?? endepunkt[2]).trim().replace(/\s+/g, ' '),
      kode: [...kode[1].matchAll(/"([^"]+)"/g)].map((t) => t[1]),
    });
  }
  return steg;
}

type Kall = { flyt: string; metode: string; sti: string; endepunkt: string; medSoek: boolean };

const ENDEPUNKT = /^([A-Z]+(?: og [A-Z]+)*) (\/[^\s?]+)(\?\S*)?( \(.*)?$/;

/** Metodene og stien i endepunktet, med test-ID-er for plassholderne. Kaster når det ikke kan tolkes. */
function kallI(s: Steg): Kall[] {
  const tolket = ENDEPUNKT.exec(s.endepunkt);
  if (!tolket) throw new Error(`${s.flyt}: endepunktet kan ikke tolkes: ${s.endepunkt}`);
  const sti = tolket[2].replace(/\{([a-z_]+)\}/g, (_t, navn: string) => {
    const verdi = PLASSHOLDERE[navn];
    if (!verdi) throw new Error(`${s.flyt}: ukjent plassholder {${navn}} i ${s.endepunkt}`);
    return verdi;
  });
  const medSoek = tolket[3] !== undefined || (tolket[4] ?? '').includes('sidevis');
  return tolket[1].split(' og ').map((metode) => ({ flyt: s.flyt, metode, sti, endepunkt: s.endepunkt, medSoek }));
}

const slippesGjennom = (k: Kall) => regelForKall(miljoe, k.metode, k.sti, k.medSoek) !== undefined;
const somTekst = (k: Kall) => `${k.metode} ${k.sti}${k.medSoek ? ' med søk' : ''}`;

const erKall = (s: Steg) => /\/(?:v2|opencde|oauth2)\b|…\//.test(s.endepunkt);

const tekst = readFileSync(DATAFLYT, 'utf8');
const steg = lesSteg(tekst);
const kallsteg = steg.filter(erKall);

describe('tillatelseslisten i brokeren mot dataflyt.toml (#1200)', () => {
  it('leser hvert steg og kallene TS-serveren gjør, så en leser som ikke finner noe, ikke blir grønn', () => {
    expect(steg).toHaveLength(tekst.match(/^\s*\[\[flyt\.steg\]\]$/gm)?.length ?? 0);
    const fraServer = kallsteg.filter((s) => s.kode.some((k) => k.startsWith('server/'))).flatMap(kallI);
    expect(fraServer).toContainEqual(expect.objectContaining({ metode: 'GET', sti: '/v2/user' }));
    expect(fraServer).toContainEqual(
      expect.objectContaining({ metode: 'GET', sti: `/opencde/bcf/3.0/projects/${BOARD}/topics/${ANNEN_ID}/comments` })
    );
  });

  it('slipper gjennom hvert Catenda-kall i dataflyt.toml som ikke er et unntak', () => {
    const avvist = kallsteg
      .filter((s) => !(noekkel(s) in UNNTAK))
      .flatMap(kallI)
      .filter((k) => !slippesGjennom(k))
      .map((k) => `${k.flyt} ${k.metode}: ${k.endepunkt}`);
    expect(avvist).toEqual([]);
  });

  it('har bare unntak som står i dataflyt.toml, dekker kallene i steget og fortsatt avvises', () => {
    const etterNoekkel = new Map(kallsteg.map((s) => [noekkel(s), s]));
    for (const [unntak, { grunn, avvist, tillatt = [] }] of Object.entries(UNNTAK)) {
      const s = etterNoekkel.get(unntak);
      expect(s, unntak).toBeDefined();
      const kall = (liste: string[]) => liste.flatMap((endepunkt) => kallI({ flyt: unntak, endepunkt, kode: [] }));
      // Et endepunkt i prosa, som IFC-søket, beskrives av `avvist` og `tillatt` alene.
      const iSteget = ENDEPUNKT.test(s!.endepunkt) ? kallI(s!) : null;
      if (iSteget)
        expect(kall([...avvist, ...tillatt]).map(somTekst).sort(), unntak).toEqual(iSteget.map(somTekst).sort());
      for (const k of kall(avvist)) expect(slippesGjennom(k), `${unntak}: ${somTekst(k)}. ${grunn}`).toBe(false);
      for (const k of kall(tillatt)) expect(slippesGjennom(k), `${unntak}: ${somTekst(k)}`).toBe(true);
    }
  });
});
