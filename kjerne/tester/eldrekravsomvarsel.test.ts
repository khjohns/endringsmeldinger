/**
 * Den tidligere kravversjonen som varsel for en kravpost, lest i brevet, kommandoen og utledningen
 * (#2766). Kilden er VS-U146 punkt 9 og 16. Hver kontrollsak skiller seg bare i ett felt.
 */

import { describe, expect, it } from 'vitest';
import { kravposterI, stedetForVarselet } from '../spor/vederlag/format.ts';
import { varseletForKravposten } from '../spor/vederlag/utledning.ts';
import type { Utledning } from '../utledning/typer.ts';
import { type Data, laast, PAABEROPELSE, sak, svar } from './brevsak.ts';
import { svaretPaaKravet } from './innsigelsessak.ts';

const P1 = (oppgjoersform: string, rest: Data = {}) => ({
  betegnelse: 'P1',
  beskrivelse: 'Riving',
  oppgjoersform,
  ...(oppgjoersform === 'tilbud' ? { beloep: 50000 } : {}),
  ...rest,
});
const fraLoesningen = (post: Data) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter: [post] },
});
const kravet = (rad: { data: Data }) => (rad.data.krav as Data[])[0].id as string;
const kravversjonen = (u: Utledning, id: string) => u.spor.vederlag.krav.find((k) => k.id === id)!;

const bareVarselet = (gjelder: string, vurderinger: Data = { varslet_i_tide: false }) => ({
  type: 'brev',
  svar: [svar('vederlag', gjelder, vurderinger, {}, null)],
});

describe('svaret på varselet når kravet bygger på det (VS-U146 punkt 16)', () => {
  it('svaret bare på varselet om justering fra K1 avvises når K2 bygger på det (VS-U146 punkt 16)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const justert = (beskrivelse: string, varsel?: string) => ({
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          {
            betegnelse: 'P1',
            beskrivelse,
            oppgjoersform: 'enhetspriser',
            justert: true,
            enhetspris: '100 kr per enhet',
            ...(varsel ? { varsler: [{ hjemmel: '34.3.3', varsel }] } : {}),
          },
        ],
      },
    });
    s.send('TE', justert('Riving'));
    const varsel = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0].varsler![0].id;
    s.send('TE', justert('Riving og bortkjøring', varsel));
    expect(s.avvist('BH', bareVarselet(varsel, { godtar_justering: true }))).toBe(
      'KRAVET_BYGGER_PAA_VARSELET'
    );
  });

  /** K1 fra løsningen med P1 i `iK1`, ubesvart, og K2 med P1 som regningsarbeid. */
  function medToVersjoner(iK1 = 'regningsarbeid') {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const k1 = kravet(s.send('TE', fraLoesningen(P1(iK1))));
    const varsel = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0].varsler?.[0]?.id;
    const k2 = kravet(
      s.send(
        'TE',
        fraLoesningen(
          P1('regningsarbeid', {
            beskrivelse: 'Riving og bortkjøring',
            ...(varsel ? { varsler: [{ hjemmel: '34.4', varsel }] } : {}),
          })
        )
      )
    );
    return { s, k1, k2 };
  }

  it('K1 er varselet for P1: byggherren svarer på det i svaret på K2 (VS-U146 punkt 16)', () => {
    const { s, k1, k2 } = medToVersjoner();
    const u = s.u();
    const v1 = varseletForKravposten(kravposterI(kravversjonen(u, k1))[0], '34.4')!;
    const v2 = varseletForKravposten(kravposterI(kravversjonen(u, k2))[0], '34.4')!;
    expect(v2.id).toBe(v1.id);
    expect(stedetForVarselet(v2)).toBe(kravversjonen(u, k1).dokument);
    expect(s.avvist('BH', bareVarselet(v2.id))).toBe('KRAVET_BYGGER_PAA_VARSELET');
    const rad = s.send('BH', svaretPaaKravet(s, ['for sent']));
    expect(laast(rad).join(' ')).toContain(
      'Innsigelsen gjelder varselet i brev 2 av 3. oktober 2026.'
    );
    // LV-U49: «Deres ref.» viser også til brevet med varselet.
    expect(rad.data.deres_ref).toEqual(['K201-KOE-017-02', 'K201-KOE-017-03']);
  });

  it('kontrollsak: med P1 til fast sum i K1 er K2 varselet, og et eget svar på det avvises (VS-U146 punkt 16)', () => {
    const { s, k2 } = medToVersjoner('tilbud');
    const u = s.u();
    expect(
      stedetForVarselet(varseletForKravposten(kravposterI(kravversjonen(u, k2))[0], '34.4')!)
    ).toBe(kravversjonen(u, k2).dokument);
    const varsel = varseletForKravposten(kravposterI(kravversjonen(u, k2))[0], '34.4')!;
    expect(s.avvist('BH', bareVarselet(varsel.id))).toBe('KRAVET_BYGGER_PAA_VARSELET');
  });

  it('svaret bare på varselet i K1 avvises når K2 bygger på det (VS-U146 punkt 16)', () => {
    const { s, k1 } = medToVersjoner();
    const u = s.u();
    const varsel = varseletForKravposten(kravposterI(kravversjonen(u, k1))[0], '34.4')!;
    expect(s.avvist('BH', bareVarselet(varsel.id))).toBe('KRAVET_BYGGER_PAA_VARSELET');
  });
});
