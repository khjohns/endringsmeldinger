/**
 * Den tidligere kravversjonen som varsel for en kravpost, lest i brevet, kommandoen og utledningen
 * (#2766). Kilden er VS-U146 punkt 9 og 16. Hver kontrollsak skiller seg bare i ett felt.
 */

import { describe, expect, it } from 'vitest';
import { kravposterI, stedetForVarselet } from '../spor/vederlag/format.ts';
import { kravposteneSomVarsler } from '../spor/vederlag/kommando.ts';
import { varseletForKravposten } from '../spor/vederlag/utledning.ts';
import type { Utledning } from '../utledning/typer.ts';
import { type Data, laast, PAABEROPELSE, sak, svar } from './brevsak.ts';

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
const postenI = (u: Utledning, id: string) => kravposterI(kravversjonen(u, id))[0].id;

const bareVarselet = (gjelder: string, post: string) => ({
  type: 'brev',
  svar: [
    {
      ...svar(
        'vederlag',
        gjelder,
        { kravposter: [{ gjelder: post, varslet_i_tide: false }] },
        {},
        null
      ),
      bare_varselet: true,
    },
  ],
});

/** Innledningen i svaret bare på varselet. */
const IKKE_TATT_STILLING = (kravet: string) =>
  `Byggherren har ikke tatt stilling til totalentreprenørens krav om justering av vederlaget i ${kravet}.`;

describe('svaret bare på varselet i en kravversjon som ikke selv er varselet (VS-U113)', () => {
  it('svaret bare på varselet i K2 med bare standpunktet til justeringen sier at varselet ble gitt i K1 (VS-U113, VS-U110)', () => {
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
    const k2 = kravet(s.send('TE', justert('Riving og bortkjøring', varsel)));
    const p = postenI(s.u(), k2);
    const tekst = laast(
      s.send('BH', {
        type: 'brev',
        svar: [
          {
            ...svar(
              'vederlag',
              k2,
              { kravposter: [{ gjelder: p, godtar_justering: true }] },
              {},
              null
            ),
            bare_varselet: true,
          },
        ],
      })
    ).join(' ');
    expect(tekst).toContain(
      `Byggherren svarer bare på varselet for P1, som ble gitt i brev 2 av 3. oktober 2026. ${IKKE_TATT_STILLING('brev 3 av 4. oktober 2026')}`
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

  it('K1 er varselet for P1: byggherren kan svare bare på varselet i K2, og brevet sier at det ble gitt i K1 (VS-U113)', () => {
    const { s, k1, k2 } = medToVersjoner();
    const u = s.u();
    const p = postenI(u, k2);
    const v1 = varseletForKravposten(kravposterI(kravversjonen(u, k1))[0], '34.4')!;
    const v2 = varseletForKravposten(kravposterI(kravversjonen(u, k2))[0], '34.4')!;
    expect(v2.id).toBe(v1.id);
    expect(stedetForVarselet(v2)).toBe(kravversjonen(u, k1).dokument);
    expect(kravposteneSomVarsler(u, k2)).toEqual([{ id: p, hjemmel: '34.4' }]);
    const rad = s.send('BH', bareVarselet(k2, p));
    const tekst = laast(rad).join(' ');
    expect(tekst).toContain(
      `Byggherren svarer bare på varselet for P1, som ble gitt i brev 2 av 3. oktober 2026. ${IKKE_TATT_STILLING('brev 3 av 4. oktober 2026')}`
    );
    // LV-U49: «Deres ref.» viser også til brevet med varselet.
    expect(rad.data.deres_ref).toEqual(['K201-KOE-017-02', 'K201-KOE-017-03']);
  });

  it('kontrollsak: med P1 til fast sum i K1 er K2 varselet, og svaret bare på varselet i K2 godtas', () => {
    const { s, k2 } = medToVersjoner('tilbud');
    const u = s.u();
    const p = postenI(u, k2);
    expect(
      stedetForVarselet(varseletForKravposten(kravposterI(kravversjonen(u, k2))[0], '34.4')!)
    ).toBe(kravversjonen(u, k2).dokument);
    expect(kravposteneSomVarsler(u, k2)).toEqual([{ id: p, hjemmel: '34.4' }]);
    expect(s.avvisning('BH', bareVarselet(k2, p))).toBeNull();
  });

  it('fastholder: svaret bare på varselet i K1 avvises når K2 er sendt (`FEIL_KRAVREFERANSE`)', () => {
    const { s, k1 } = medToVersjoner();
    const u = s.u();
    expect(s.avvisning('BH', bareVarselet(k1, postenI(u, k1)))).toEqual({
      regel: 'FEIL_KRAVREFERANSE',
      melding: 'Svaret må gjelde den gjeldende versjonen av kravet.',
    });
  });
});
