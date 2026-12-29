/** GR-U34 nr. 12 og 14. Ny påberopelse, nytt svar på ett krav og godtatt avslag (F-MM-G29). */
import { expect, it } from 'vitest';
import { forserbareDager } from '../spor/frist/utledning.ts';
import { rapporten } from '../utledning/rapport.ts';
import { sakslinjen } from '../utledning/visning.ts';
import {
  fastSum,
  FRIST_FULLT,
  FRISTKRAV,
  PAABEROPELSE,
  svar,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';
import { forhold, godta, paaberopt, svarVederlag, type Sak } from './omleggingsforloep.ts';

const delvis = { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 60000 };
const ny = { ...PAABEROPELSE, utdypning: 'Pålegget sto også i byggemøtereferatet.' };

function medAvslag(grunn: 'avslag' | '32.2') {
  const s = paaberopt();
  s.send('TE', vederlagskrav([fastSum('Peling', 100000)]));
  s.send('TE', FRISTKRAV);
  s.send('BH', {
    type: 'brev',
    svar: [
      svar('forhold', s.krav('forhold'), {
        resultat: grunn === 'avslag' ? 'avslaatt' : 'godkjent',
        grunnlag_varslet_i_tide: grunn === 'avslag',
      }),
      vederlagssvar(s, { P1: delvis }),
      svar('frist', s.krav('frist'), ...FRIST_FULLT),
    ],
  });
  return s;
}

function rapport(s: Sak) {
  const u = s.u();
  expect(u.begrensninger).toEqual([]);
  return rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-31');
}

const avslaget = {
  vederlag: {
    svar_betinget: 'avvist',
    svar: {
      prinsipalt: { resultat: 'avslaatt', beloep: 0 },
      subsidiaert: { resultat: 'delvis_godkjent', beloep: 60000 },
    },
  },
  frist: {
    svar_betinget: 'avvist',
    svar: {
      frister: [
        {
          prinsipalt: { resultat: 'avslaatt', dager: 0 },
          subsidiaert: { resultat: 'godkjent', dager: 20 },
        },
      ],
    },
  },
};

it('G29. TE godtar siste avslag etter ny påberopelse. Begge svarene står uten virkning (KA-U92)', () => {
  const s = medAvslag('avslag');
  expect(rapport(s).koene[0]).toMatchObject(avslaget);
  const foer = structuredClone(s.journal);
  s.send('TE', ny);
  godta(s, 'forhold');
  const r = rapport(s);
  expect(s.journal.slice(0, foer.length)).toEqual(foer);
  expect(r.hele_prosjektet.krevd).toMatchObject({ sum: 0, krav: 0 });
  expect(r.hele_prosjektet.frist.krav).toBe(0);
  expect(r.koene[0]).toMatchObject({
    vederlag: { stilling: 'avslaget_paa_forholdet_godtatt' },
    frist: {
      stilling: 'avslaget_paa_forholdet_godtatt',
      enigheter: [{ virkning: 'uten_virkning', frister: [{ dager: 20 }] }],
    },
  });
  expect(forserbareDager(s.u())).toEqual([]);
  expect(r.koene[0]).toMatchObject(avslaget);
});

it.each(['avslag', '32.2'] as const)(
  'Bare et nytt svar på sporet eller forholdet erstatter det subsidiære svaret etter %s (GR-U34 nr. 14, FO-U10)',
  (grunn) => {
    const s = medAvslag(grunn);
    expect(rapport(s).koene[0]).toMatchObject(avslaget);
    expect(forserbareDager(s.u())).toMatchObject([{ dager: 20 }]);
    s.send('TE', ny);
    expect(s.u().spor.forhold.gjeldendeSvar).toBeNull();
    expect.soft(rapport(s).koene[0]).toMatchObject(avslaget);
    expect.soft(forserbareDager(s.u())).toMatchObject([{ dager: 20 }]);

    // Vederlaget får det nye forbeholdet. Fristsvaret står fortsatt.
    svarVederlag(s, { P1: { ...delvis, godkjent_beloep: 70000 } });
    const r = rapport(s).koene[0]!;
    expect(r.vederlag).toMatchObject({
      svar_betinget: 'ubesvart',
      svar: { prinsipalt: { beloep: null }, subsidiaert: { beloep: 70000 } },
    });
    expect.soft(r.frist).toMatchObject(avslaget.frist);
    expect.soft(sakslinjen(s.u())).toMatchObject({
      frist: { svar_betinget: 'avvist' },
      vederlag: { svar_betinget: 'ubesvart' },
    });

    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    const etter = rapport(s).koene[0]!;
    expect(etter.vederlag.svar).toMatchObject({ prinsipalt: { beloep: 70000 }, subsidiaert: null });
    expect(etter.frist.svar).toMatchObject({
      frister: [{ prinsipalt: { dager: 20 }, subsidiaert: null }],
    });
    expect(forserbareDager(s.u())).toEqual([]);
  }
);

it('Nytt fristsvar etter ny påberopelse har forbehold om ubesvart forhold. Vederlagssvaret står.', () => {
  const s = medAvslag('avslag');
  s.send('TE', ny);
  s.send('BH', {
    type: 'revisjon',
    erstatter: s.u().spor.frist.gjeldendeSvar!.id,
    svar: svar('frist', s.krav('frist'), ...FRIST_FULLT),
  });
  const r = rapport(s).koene[0]!;
  expect(r.frist).toMatchObject({
    svar_betinget: 'ubesvart',
    svar: {
      frister: [{ prinsipalt: { resultat: null, dager: null }, subsidiaert: { dager: 20 } }],
    },
  });
  expect(forserbareDager(s.u())).toEqual([]);
  expect(r.vederlag).toMatchObject(avslaget.vederlag);
});

it('Etter godtatt innsigelse om 32.2 behandles nye krav som ved ubesvart forhold (VS-U168)', () => {
  const s = medAvslag('32.2');
  godta(s, 'forhold');
  expect(rapport(s).koene[0]).toMatchObject(avslaget);
  s.send('TE', vederlagskrav([fastSum('Peling', 100000)]));
  s.send('TE', FRISTKRAV);
  s.send('BH', {
    type: 'brev',
    svar: [vederlagssvar(s, { P2: delvis }), svar('frist', s.krav('frist'), ...FRIST_FULLT)],
  });
  expect(rapport(s).koene[0]).toMatchObject({
    vederlag: {
      svar_betinget: 'ubesvart',
      svar: { prinsipalt: { beloep: null }, subsidiaert: { beloep: 60000 } },
    },
    frist: {
      svar_betinget: 'ubesvart',
      svar: { frister: [{ prinsipalt: { dager: null }, subsidiaert: { dager: 20 } }] },
    },
  });
  expect(forserbareDager(s.u())).toEqual([]);
});
