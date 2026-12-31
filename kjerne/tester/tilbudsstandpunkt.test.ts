import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { standpunkter } from '../kommandoer/standpunkter.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { type Data, sakMedKrav, vederlagssvar } from './brevsak.ts';

it.each([
  ['ja', { aksepterer: true, vurdering: 'godkjent' }, 'tilbud'],
  ['nei', { aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' }, 'regningsarbeid'],
] as const)(
  'svaret på tilbudet lagrer %s som standpunkt for kravposten (punkt 34.2.2, OV-U115 punkt 24 og 25)',
  (_, vurdering, form) => {
    const s = sakMedKrav();
    const u = s.u();
    const krav = u.spor.vederlag.gjeldendeKrav!;
    const post = kravposterI(krav)[0]!;
    const svar = vederlagssvar(s, { P1: vurdering });
    const forventet = {
      art: 'oppgjoersform',
      gjelder: post.id,
      kravets_form: 'tilbud',
      godkjenner: form,
    };
    const bygde = standpunkter(
      { spor: 'vederlag', vurderinger: svar.vurderinger },
      krav,
      u,
      randomUUID
    );
    expect(bygde.filter((p) => p.art === 'oppgjoersform')).toMatchObject([forventet]);

    const rad = s.send('BH', { type: 'brev', svar: [svar] });
    const [lagret] = rad.data.svar as [{ standpunkter: Data[] }];
    expect(lagret.standpunkter.filter((p) => p.art === 'oppgjoersform')).toMatchObject([forventet]);
    const lest = s.u();
    expect(lest.forstaatt).toBe(true);
    expect(lest.spor.vederlag.gjeldendeSvar?.standpunkter).toContainEqual(
      expect.objectContaining({
        art: 'oppgjoersform',
        gjelder: post.id,
        hjemmel: '34.2.2',
        aksepterer: vurdering.aksepterer,
      })
    );
  }
);
