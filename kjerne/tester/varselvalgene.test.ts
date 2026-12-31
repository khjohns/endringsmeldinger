/** Varslene totalentreprenøren kan velge for påberopelsen (VS-U146 punkt 9 og 10). */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { varsleneSomKanVelges } from '../spor/forhold/visning.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, FRISTKRAV, MOTTATT, PAABEROPELSE, sak, svar } from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

const VARSEL = { avsender: 'TE', art: 'varsel', spor: 'forhold', hjemmel: '32.2' };
const paaberop = (varsler?: unknown[]): Data => ({
  ...PAABEROPELSE,
  innhold: { hovedkategori: 'endring', underkategori: 'irregulaer_endring', ...MOTTATT },
  ...(varsler ? { varsler } : {}),
});

function leggTil(s: Sak, innhold: Data[], rest: Data = {}) {
  const rad = s.send('TE', {
    type: 'registrert_brev',
    innhold,
    sendt: '2026-09-20',
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
    ...rest,
  });
  return { id: rad.event_id, punkter: rad.data.innhold as { id: string; varsel_id?: string }[] };
}

const valgene = (s: Sak) => varsleneSomKanVelges(s.u());
const kort = (s: Sak) =>
  valgene(s).map((v) => [v.art, v.hjemmel ?? v.spor, v.dato, v.brukt !== null]);

describe('varslene totalentreprenøren kan velge (VS-U146 punkt 10)', () => {
  it('er varslene i dokumenter og brev og tidligere krav, det første først, og hvert av dem godtas', () => {
    const s = sak();
    s.send('TE', paaberop());
    leggTil(s, [{ ...VARSEL, gjelder: 'Endret fundamentering' }]);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    s.send('TE', FRISTKRAV);
    expect(kort(s).map(([art, om, , brukt]) => [art, om, brukt])).toEqual([
      ['varsel', '32.2', false],
      ['varsel', '32.2', true],
      ['varsel', '34.1.2', false],
      ['krav', 'frist', false],
    ]);
    expect(valgene(s)[0]).toMatchObject({ dato: '2026-09-20', gjelder: 'Endret fundamentering' });
    for (const { valg } of valgene(s)) expect(s.avvist('TE', paaberop([valg]))).toBeNull();
  });

  it('er ikke det byggherren har sagt, eller et krav i et dokument', () => {
    const s = sak();
    leggTil(s, [
      { ...VARSEL, avsender: 'BH' },
      { avsender: 'TE', art: 'krav', spor: 'forhold' },
    ]);
    s.send('TE', paaberop());
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'avslaatt',
          grunnlag_varslet_i_tide: false,
        }),
      ],
    });
    expect(kort(s).map(([art, om]) => [art, om])).toEqual([['varsel', '32.2']]);
  });

  it('viser hva den siste versjonen bygger på, også et varsel etter en annen bestemmelse', () => {
    const s = sak();
    s.send('TE', paaberop());
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    s.send('TE', paaberop([valgene(s)[1]!.valg]));
    const brukt = valgene(s).filter((v) => v.brukt);
    expect(brukt.map((v) => v.hjemmel)).toEqual(['34.1.2']);
    expect(brukt[0]!.brukt!.id).toBe(s.u().spor.forhold.gjeldendeKrav!.varsler![0]!.id);
  });
});

describe('dokumentet rettes etter at påberopelsen bygger på varselet (OV-U150 punkt 2)', () => {
  it('beholder datoen fra påberopelsen, og varselet kan velges igjen', () => {
    const s = sak();
    const d = leggTil(s, [VARSEL]);
    s.send('TE', paaberop([valgene(s)[0]!.valg]));
    leggTil(s, [{ ...VARSEL, id: d.punkter[0]!.id }], { sendt: '2026-09-15', retter: d.id });
    const dokumentet = valgene(s).filter((v) => 'dokument' in v.sted);
    expect(dokumentet).toMatchObject([{ dato: '2026-09-20', brukt: { id: expect.any(String) } }]);
    expect(s.avvist('TE', paaberop([dokumentet[0]!.valg]))).toBeNull();
  });

  it('kan velges igjen når varselet er rettet bort, men ikke uten at påberopelsen bygger på det', () => {
    const rettetBort = (bygger: boolean) => {
      const s = sak();
      const d = leggTil(s, [VARSEL]);
      s.send('TE', paaberop(bygger ? [valgene(s)[0]!.valg] : ['paaberopelsen']));
      leggTil(s, [{ avsender: 'TE', art: 'annet', gjelder: 'Framdrift' }], { retter: d.id });
      return { s, dokumentet: valgene(s).filter((v) => 'dokument' in v.sted) };
    };
    const { s, dokumentet } = rettetBort(true);
    expect(dokumentet).toHaveLength(1);
    expect(s.avvist('TE', paaberop([dokumentet[0]!.valg]))).toBeNull();
    expect(rettetBort(false).dokumentet).toEqual([]);
  });
});
