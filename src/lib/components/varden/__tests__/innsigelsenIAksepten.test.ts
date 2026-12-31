/** Hva totalentreprenøren godtar når byggherrens svar har en innsigelse mot et varsel (VS-U146 punkt 12 og 14). */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/svelte';
import {
  fastSum,
  justert,
  PAABEROPELSE,
  sak,
  vederlagskrav,
  vederlagssvar,
  type Data,
} from '#kjerne/tester/brevsak.ts';
import { tekst, visSaken } from './dokumentsak';

afterEach(cleanup);

const FULLT = { vurdering: 'godkjent', aksepterer: true };
const RIGG = {
  beskrivelse: 'Forlenget byggetid',
  saerskilt: 'rigg_og_drift',
  beloep: 200000,
  pns: '1.2',
};
/** Innsigelsen etter punkt 34.4 hindrer ikke sammenfall (V8), så en avslått kravpost gir noe å godta. */
const PELING = fastSum('Peling', 125000);
const AVSLAATT = { vurdering: 'avslaatt', aksepterer: true };
const REGNING = { beskrivelse: 'Riving', oppgjoersform: 'regningsarbeid' };
const FEIL = {
  for_sent: 'kom for sent',
  mangler: 'mangler',
  for_sent_og_mangler: 'mangler og uansett kom for sent',
} as const;
type Mener = keyof typeof FEIL;

async function aksepten(krav: Data[], poster: Record<string, Data>, hele: Data = {}) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav(krav));
  s.send('BH', { type: 'brev', svar: [vederlagssvar(s, poster, hele)] });
  await visSaken(s.journal, 'TE', 'vederlag');
  await fireEvent.click(await screen.findByRole('button', { name: /^Godta svaret/ }));
  return tekst(document.body);
}
const TILFELLENE: [string, (m: Mener) => [Data[], Record<string, Data>, Data?]][] = [
  [
    '34.1.2',
    (m) => [[PELING], { P1: FULLT }, { hovedkrav_varslet_i_tide: false, mener_om_varselet: m }],
  ],
  [
    '34.1.3',
    (m) => [
      [RIGG],
      {
        P1: {
          vurdering: 'godkjent',
          saerskilt_varslet_i_tide: false,
          saerskilt_mener_om_varselet: m,
          begrenset_beloep: 50000,
        },
      },
    ],
  ],
  [
    '34.3.3',
    (m) => [
      [justert('Armering')],
      {
        P1: {
          aksepterer: true,
          godtar_justering: true,
          varslet_i_tide: false,
          mener_om_varselet: m,
        },
      },
    ],
  ],
  [
    '34.4',
    (m) => [
      [REGNING, PELING],
      { P1: { aksepterer: true, varslet_i_tide: false, mener_om_varselet: m }, P2: AVSLAATT },
    ],
  ],
];

describe.each(TILFELLENE)('innsigelsen mot varselet etter punkt %s', (hjemmel, oppsett) => {
  it.each(Object.keys(FEIL) as Mener[])(
    'byggherren mener %s: aksepten sier det samme',
    async (m) => {
      const siden = await aksepten(...oppsett(m));
      const linja =
        /Aksepten omfatter også at byggherren gjør gjeldende at [^.]*(?:\.\d+[^.]*)*\./.exec(
          siden
        )?.[0];
      expect(linja).toContain(
        hjemmel === '34.4' && m === 'for_sent'
          ? 'ikke varslet før arbeidet ble igangsatt (punkt 34.4)'
          : `varselet etter punkt ${hjemmel} ${FEIL[m]}`
      );
    }
  );
});

it('har byggherren ulike innsigelser mot varslene for to kravposter, står begge', async () => {
  const siden = await aksepten([REGNING, { ...REGNING, beskrivelse: 'Spunt' }, PELING], {
    P1: { aksepterer: true, varslet_i_tide: false, mener_om_varselet: 'for_sent' },
    P2: { aksepterer: true, varslet_i_tide: false, mener_om_varselet: 'mangler' },
    P3: AVSLAATT,
  });
  expect(siden).toContain('ikke varslet før arbeidet ble igangsatt (punkt 34.4)');
  expect(siden).toContain('varselet etter punkt 34.4 mangler');
});
