/**
 * Datoen på et dokument med et varsel når totalentreprenøren har rettet den (VS-U146 punkt 10 og 11,
 * #3672): «Varsler og datoer», skjemaene og tidslinja har samme dato.
 */

import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { SOM_BREV } from '#kjerne/tester/brevet.ts';
import { FRISTKRAV, PAABEROPELSE, sak, vederlagskrav } from '#kjerne/tester/brevsak.ts';
import { FAST, REGNING, dokument } from '#kjerne/tester/omleggingsforloep.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { kravetOgSvaret, varsleneFoerArbeidet } from '#lib/components/varden/vederlagsoversikt.ts';
import { brevene } from '#lib/components/varden/lesing.ts';
import { tidslinjelinjene } from '#lib/components/varden/tidslinjelinjene.ts';
import { varsellinjeneISaken } from '#lib/components/varden/varsellinjene.ts';
import {
  varselsdatoene,
  varsleneIFristkravet,
  varsleneIPaaberopelsen,
} from '#lib/components/varden/varselsdatoene.ts';

type Dokumentet = ReturnType<typeof dokument>;

/** Saken der påberopelsen eller kravet bygger på dokumentet med varselet, og sporet tidslinja viser. */
const TILFELLENE = {
  '32.2': {
    spor: 'vederlag',
    bygg: (d: Dokumentet) => [{ ...PAABEROPELSE, varsler: [d] }],
  },
  '33.4': {
    spor: 'frist',
    bygg: (d: Dokumentet) => [
      PAABEROPELSE,
      { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [d] } },
    ],
  },
  '34.1.2': {
    spor: 'vederlag',
    bygg: (d: Dokumentet) => [PAABEROPELSE, vederlagskrav([FAST], { viser_til: [d] })],
  },
  '34.4': {
    spor: 'vederlag',
    bygg: (d: Dokumentet) => [
      PAABEROPELSE,
      vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', ...d }] }]),
    ],
  },
} as const;

it.each(['32.2', '33.4', '34.1.2', '34.4'] as const)(
  'et rettet dokument med varselet etter punkt %s har den rettede datoen i varslene, skjemaene og tidslinja',
  (hjemmel) => {
    const { spor, bygg } = TILFELLENE[hjemmel];
    const s = sak();
    const d = dokument(s, hjemmel, '2026-09-30', hjemmel === '34.4' ? 'Graving' : undefined);
    for (const kommandoen of bygg(d)) s.send('TE', kommandoen);
    const datoene = () => {
      const u = s.u();
      const varselet = varsellinjeneISaken(u, brevene(u)).find((v) => v.brev.id === d.dokument)!;
      const iSkjemaet = {
        '32.2': () => varsleneIPaaberopelsen(u, u.spor.forhold.gjeldendeKrav!),
        '33.4': () => varsleneIFristkravet(u, u.spor.frist.gjeldendeKrav!.id),
        '34.1.2': () => [varselsdatoene(u, '34.1.2', u.spor.vederlag.gjeldendeKrav!.id).varselet!],
        '34.4': () => [],
      }[hjemmel]();
      return {
        varselet: [varselet.naar, varselet.brev.omtale],
        skjemaet: iSkjemaet.map((v) => [v.dato, v.brev.omtale]),
        tidslinja: tidslinjelinjene(u, spor).find((l) => l.noekkel === d.dokument)!.naar,
      };
    };
    const ventet = (dato: string, dagen: string) => {
      const par = [dato, `totalentreprenørens brev av ${dagen}`];
      return { varselet: par, skjemaet: hjemmel === '34.4' ? [] : [par], tidslinja: dato };
    };
    expect(datoene()).toEqual(ventet('2026-09-30', '30. september 2026'));
    s.send('TE', { type: 'retting_av_varseldato', varsel: d.varsel, til: '2026-09-28' });
    expect(datoene()).toEqual(ventet('2026-09-28', '28. september 2026'));
  }
);

/** Et dokument med varsler om graving og riving, og kravet som bygger på `brukte`. Graving rettes. */
function medToVarsler(part: 'TE' | 'BH', brukte: readonly ('Graving' | 'Riving')[]) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const arbeidene = ['Graving', 'Riving'] as const;
  const rad = s.send(part, {
    type: 'registrert_brev',
    innhold: (part === 'TE' ? arbeidene : brukte).map((gjelder) => ({
      avsender: 'TE',
      art: 'varsel',
      spor: 'vederlag',
      hjemmel: '34.4',
      gjelder,
    })),
    sendt: '2026-09-30',
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
  });
  const varsler = (rad.data.innhold as { varsel_id: string }[]).map((p) => p.varsel_id);
  s.send(
    'TE',
    vederlagskrav(
      brukte.map((beskrivelse) => ({
        ...REGNING,
        beskrivelse,
        varsler: [
          {
            hjemmel: '34.4',
            varsel: varsler[arbeidene.indexOf(beskrivelse)],
            dokument: rad.event_id,
            dato: '2026-09-30',
          },
        ],
      }))
    )
  );
  s.send('TE', { type: 'retting_av_varseldato', varsel: varsler[0], til: '2026-09-28' });
  const u = s.u();
  return {
    varslene: varsellinjeneISaken(u, brevene(u)).map((v) => [v.naar, v.arbeid]),
    linja: tidslinjelinjene(u, 'vederlag').find((l) => l.noekkel === rad.event_id)!,
  };
}

it.each([
  ['begge', ['Graving', 'Riving']],
  ['bare det ene', ['Graving']],
] as const)(
  'et dokument med to varsler beholder datoen dokumentet har, når kravet bygger på %s og bare den ene er rettet',
  (_, brukte) => {
    const { varslene, linja } = medToVarsler('TE', brukte);
    expect(varslene).toContainEqual(['2026-09-28', 'Graving']);
    expect(linja.naar).toBe('2026-09-30');
  }
);

it('et dokument byggherren la til, står med datoen byggherren oppga, og varselet med totalentreprenørens (OV-U150 punkt 2)', () => {
  const { varslene, linja } = medToVarsler('BH', ['Graving']);
  expect(varslene).toContainEqual(['2026-09-28', 'Graving']);
  expect([linja.naar, linja.kilde]).toEqual([
    '2026-09-30',
    expect.stringMatching(/^Sendt ifølge byggherren/),
  ]);
});

it.each(['32.2', '33.4'] as const)(
  'er dokumentet med varselet etter punkt %s også rettet, har det nye dokumentet den rettede datoen (VS-U174, VS-U177)',
  (hjemmel) => {
    const { spor, bygg } = TILFELLENE[hjemmel];
    const s = sak();
    const d = dokument(s, hjemmel, '2026-09-30');
    for (const kommandoen of bygg(d)) s.send('TE', kommandoen);
    s.send('TE', { type: 'retting_av_varseldato', varsel: d.varsel, til: '2026-09-28' });
    const foer = s.journal.find((r) => r.event_id === d.dokument)!.data as {
      innhold: Record<string, unknown>[];
    };
    const { event_id: rettet } = s.send('TE', {
      type: 'registrert_brev',
      innhold: foer.innhold.map(({ avsender, art, spor, hjemmel, id }) => ({
        avsender,
        art,
        spor,
        hjemmel,
        id,
      })),
      sendt: '2026-09-30',
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
      retter: d.dokument,
    });
    const linja = tidslinjelinjene(s.u(), spor).find((l) => l.noekkel === rettet)!;
    expect(linja.naar).toBe('2026-09-28');
  }
);

it('kortet omtaler dokumentet med den rettede datoen, også når kravet er trukket (VS-U146 punkt 11)', () => {
  const s = sak();
  const d = dokument(s, '34.4', '2026-09-30', 'Graving');
  for (const kommandoen of TILFELLENE['34.4'].bygg(d)) s.send('TE', kommandoen);
  s.send('TE', { type: 'retting_av_varseldato', varsel: d.varsel, til: '2026-09-28' });
  const varselet = () => {
    const u = s.u();
    const alle = brevene(u);
    return kravetOgSvaret(u, alle)!
      .poster.flatMap((p) => varsleneFoerArbeidet(p, alle))
      .map((v) => [v.dato, v.brev?.omtale]);
  };
  const ventet = [['2026-09-28', 'totalentreprenørens brev av 28. september 2026']];
  expect(varselet()).toEqual(ventet);
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  expect(varselet()).toEqual(ventet);
});

it('et dokument der samme punkt er varselet etter to bestemmelser, beholder datoen når bare den ene er rettet', () => {
  const s = sak();
  const d = dokument(s, '32.2', '2026-09-30');
  s.send('TE', { ...PAABEROPELSE, varsler: [d] });
  s.send(
    'TE',
    vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', ...d, gjelder: 'Graving' }] }])
  );
  const varselet = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler![0]!.id;
  expect(varselet, 'forutsetning: varslene har ulik ID').not.toBe(d.varsel);
  s.send('TE', { type: 'retting_av_varseldato', varsel: varselet, til: '2026-09-28' });
  const linja = tidslinjelinjene(s.u(), 'vederlag').find((l) => l.noekkel === d.dokument)!;
  expect(linja.naar).toBe('2026-09-30');
});
