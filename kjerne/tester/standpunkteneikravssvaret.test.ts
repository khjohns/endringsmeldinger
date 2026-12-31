import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { standpunkter } from '../kommandoer/standpunkter.ts';
import { standpunkterISvaret } from '../format/leser.ts';
import { utregningenFraStandpunktene } from '../spor/vederlag/frysing.ts';
import { FRISTKRAV, vederlagskrav } from './brevsak.ts';
import { FAST, FULLT, SAERSKILT, paaberopt, postene } from './omleggingsforloep.ts';

it('innsigelsen om manglende fremdriftshindring står sammen med de subsidiære dagene (§ 33.1, VS-U163 punkt 6)', () => {
  const s = paaberopt();
  s.send('TE', FRISTKRAV);
  const u = s.u();
  const vurderinger = {
    frist_varsel_ok: true,
    vilkar_oppfylt: false,
    spesifisert_krav_ok: true,
    frister: [{ dager: 20 }],
  };
  const svar = standpunkter(
    { spor: 'frist', vurderinger },
    u.spor.frist.gjeldendeKrav!,
    u,
    randomUUID
  );
  expect(svar).toContainEqual(expect.objectContaining({ art: 'hindring', oppfylt: false }));
  expect(svar).toContainEqual(expect.objectContaining({ art: 'dager', dager: 20 }));
});

it.each([
  ['i tide', true],
  ['for sent', false],
] as const)(
  'varselet etter punkt 34.1.2 kom %s og varselet etter punkt 34.1.3 kom for sent (VS-U164, KA-U57)',
  (_, iTide) => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([FAST, SAERSKILT]));
    const [vanlig, egen] = postene(s);
    const u = s.u();
    const vurderinger = {
      hovedkrav_varslet_i_tide: iTide,
      kravposter: [
        { gjelder: vanlig!.id, ...FULLT },
        { gjelder: egen!.id, ...FULLT, saerskilt_varslet_i_tide: false, begrenset_beloep: 10000 },
      ],
    };
    const svar = standpunkter(
      { spor: 'vederlag', vurderinger },
      u.spor.vederlag.gjeldendeKrav!,
      u,
      randomUUID
    );
    expect(svar.filter((p) => p.art === 'rettidighet')).toMatchObject([
      { hjemmel: '34.1.2', i_tide: iTide },
      { hjemmel: '34.1.3', i_tide: false, gjelder: egen!.id },
    ]);
  }
);

it.each([
  ['én kravpost', [FAST]],
  ['ordinær og særskilt kravpost', [FAST, SAERSKILT]],
] as const)(
  'godkjenningen av fast sum står på hver post etter utregningen med %s (KA-U57 (d), MM-U79)',
  (_, poster) => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([...poster]));
    const u = s.u();
    const krav = u.spor.vederlag.gjeldendeKrav!;
    const kravposter = postene(s).map((p) => ({
      gjelder: p.id,
      ...FULLT,
      ...(p.saerskilt ? { saerskilt_varslet_i_tide: true } : {}),
    }));
    const skrevet = standpunkter(
      { spor: 'vederlag', vurderinger: { kravposter } },
      krav,
      u,
      randomUUID
    );
    const lest = standpunkterISvaret('vederlag', { standpunkter: skrevet });
    const svar = utregningenFraStandpunktene(
      { standpunkter: lest },
      krav,
      u.spor.forhold.gjeldendeKrav!,
      false
    );
    expect(svar.standpunkter.filter((p) => p.art === 'oppgjoersform')).toMatchObject(
      kravposter.map(({ gjelder }) => ({ gjelder, hjemmel: '34.2.2', aksepterer: true }))
    );
  }
);
