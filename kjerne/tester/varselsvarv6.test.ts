import { describe, expect, it } from 'vitest';
import { sak, PAABEROPELSE, FRISTKRAV, svar, vederlagskrav, type Data } from './brevsak.ts';

const FAST = { beskrivelse: 'Graving', oppgjoersform: 'tilbud', beloep: 100 };
const SVIKT = {
  ...PAABEROPELSE,
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'medvirkning',
    klar_over_forholdet: '2026-09-01',
  },
};

describe.each(['frist', 'vederlag'] as const)('svar for seg i %s (VS-U146 punkt 16)', (spor) => {
  const hjemmel = spor === 'frist' ? '33.4' : '34.1.2';
  const opprett = () => {
    const s = sak();
    s.send('TE', SVIKT);
    return s;
  };
  const varsel = (s: ReturnType<typeof sak>) => {
    const { data } = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
    return (data.utsagn as { id: string }[])[0]!.id;
  };
  const krav = spor === 'frist' ? FRISTKRAV : vederlagskrav([FAST]);
  const svaret = (id: string, iTide: unknown = false): Data => ({
    type: 'brev',
    svar: [svar(spor, id, { varslet_i_tide: iTide }, {}, null)],
  });

  it('tar imot svar før kravet og avviser etter kravet', () => {
    const s = opprett();
    const id = varsel(s);
    expect(s.avvist('BH', svaret(id))).toBeNull();
    s.send('TE', krav);
    expect(s.avvisning('BH', svaret(id))).toMatchObject({
      regel: 'KRAVET_BYGGER_PAA_VARSELET',
      melding: expect.stringContaining('bygger på varselet'),
    });
    expect(s.u().forstaatt).toBe(true);
  });

  it('tar imot nytt svar uten innsigelse også etter at den er frafalt', () => {
    const s = opprett();
    const id = varsel(s);
    expect(s.avvist('BH', svaret(id, true))).toBe('INGEN_INNSIGELSE');
    s.send('BH', svaret(id));
    for (let i = 0; i < 2; i++) {
      const forrige = s.u().spor[spor].svarPaaVarsler.at(-1)!;
      s.send('BH', {
        type: 'revisjon',
        erstatter: forrige.id,
        svar: svar(spor, id, { varslet_i_tide: true }, {}, null),
      });
      expect(s.u().forstaatt).toBe(true);
      expect(s.u().spor[spor].svarPaaVarsler.at(-1)!.erstatter).toBe(forrige.id);
    }
  });

  it('avviser andre verdier enn ja og nei med en grunn', () => {
    const s = opprett();
    const id = varsel(s);
    for (const verdi of ['nei', 0])
      expect(s.avvisning('BH', svaret(id, verdi))).toMatchObject({
        regel: 'UGYLDIG_VURDERING',
        melding: expect.stringContaining('true eller false'),
      });
    s.send('BH', svaret(id));
    expect(s.u().forstaatt).toBe(true);
  });
});

it('tar imot svar for seg på et senere varsel etter punkt 34.1.2 (VS-U164)', () => {
  const s = sak();
  s.send('TE', SVIKT);
  s.send('TE', vederlagskrav([FAST]));
  const krav = s.u().spor.vederlag.gjeldendeKrav!.id;
  const { data } = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
  const id = (data.utsagn as { id: string }[])[0]!.id;
  s.send('BH', { type: 'brev', svar: [svar('vederlag', id, { varslet_i_tide: false }, {}, null)] });
  expect(s.u().forstaatt).toBe(true);
  expect(s.u().spor.vederlag.gjeldendeKrav!.id).toBe(krav);
  expect(s.u().spor.vederlag.gjeldendeSvar).toBeNull();
  expect(s.u().spor.vederlag.svarPaaVarsler[0]!.gjelder).toBe(id);
});
