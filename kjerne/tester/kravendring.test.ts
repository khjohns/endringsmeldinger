import { expect, it } from 'vitest';
import { kravendringen } from '../utledning/kravendring.ts';
import { svar, vederlagskrav, vederlagssvar } from './brevsak.ts';
import { DELVIS, FAST, paaberopt, svikt, SAERSKILT, varsle } from './omleggingsforloep.ts';

it.each(['Betong', 'Armering', 'Forskaling'])(
  'kunnskapsdatoen for %s rettes frem og tilbake etter framlegging (GFK-U49, VS-U146 punkt 17)',
  (arbeid) => {
    const s = paaberopt();
    const navn = ['Betong', 'Armering', 'Forskaling'];
    const varsler = varsle(s, '34.1.3', ...navn);
    const gjelder = varsler[navn.indexOf(arbeid)]!.varsel;
    const oppgi = (dato: string) =>
      s.send('TE', { type: 'kunnskapsdato', gjelder, klar_over_utgiftene: dato });
    oppgi('2026-09-28');
    s.send(
      'TE',
      vederlagskrav([
        {
          ...SAERSKILT,
          varsler: varsler.slice(0, 2).map((v) => ({ hjemmel: '34.1.3', ...v })),
        },
      ])
    );
    const utkast = vederlagssvar(s, { P1: { ...DELVIS, saerskilt_varslet_i_tide: true } });
    const brev = { type: 'brev', svar: [{ ...utkast, spor: 'vederlag' as const }] };
    expect(s.avvist('BH', brev)).toBeNull();
    const versjon = s.journal.length;
    const endring = () => kravendringen(s.u(), versjon, brev.svar);
    expect(endring()).toBeNull();
    oppgi('2026-09-30');
    oppgi('2026-09-28');
    expect(s.u().forstaatt).toBe(true);
    expect(endring()).toEqual(
      arbeid === 'Forskaling' ? null : { spor: 'vederlag', varsel: false, hva: 'ny_dato' }
    );
  }
);

it('en henvisning i vederlagskravet endrer ikke varselet etter punkt 33.4 (GFK-U49, VS-U164)', () => {
  const s = svikt();
  const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  const id = (rad.data.utsagn as { id: string }[])[0]!.id;
  s.send('TE', vederlagskrav([FAST]));
  const frist = svar('frist', id, { varslet_i_tide: false }, {}, null);
  const vederlag = vederlagssvar(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: true });
  expect(s.avvist('BH', { type: 'brev', svar: [frist] })).toBeNull();
  expect(s.avvist('BH', { type: 'brev', svar: [vederlag] })).toBeNull();
  const versjon = s.journal.length;
  s.send('TE', { type: 'viser_til_varsel', til: [{ varsel: id }] });
  expect(kravendringen(s.u(), versjon, [{ spor: 'vederlag', gjelder: vederlag.gjelder }])).toEqual({
    spor: 'vederlag',
    varsel: false,
    hva: 'endret',
  });
  expect(kravendringen(s.u(), versjon, [{ spor: 'frist', gjelder: id }])).toBeNull();
});
