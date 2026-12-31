/** VS-U146 punkt 11–14. Det forrige svaret gjelder varslene slik de var da det ble sendt. */
import { expect, it } from 'vitest';
import {
  PAABEROPELSE,
  sak,
  vederlagskrav,
  justert,
  FRISTKRAV,
  FRIST_FULLT,
  svar,
} from '#kjerne/tester/brevsak.ts';
import {
  DELVIS,
  FAST,
  dokument,
  forhold,
  paaberopt,
  svarVederlag,
  svikt,
  type Sak,
} from '#kjerne/tester/omleggingsforloep.ts';
import { valgFraSvaret } from '../kommandoer';
import { valgFraForholdssvaret } from '../forholdssvar';
import { svarISkjemaet, varsleneSomVelgesPaaNytt } from '../innsigelser';
import { SKJEMA } from '../tekster';

function vederlaget(s: Sak) {
  const u = s.u(),
    v = u.spor.vederlag,
    svar = v.gjeldendeSvar!;
  return valgFraSvaret(
    svar,
    v.gjeldendeKrav!,
    varsleneSomVelgesPaaNytt(u, 'vederlag', svar.dokument)
  );
}
it.each(['bytte', 'dato'])('32.2 krever et nytt valg etter %s', (endring) => {
  const s = sak();
  const a = dokument(s, '32.2', '2026-10-01'),
    b = dokument(s, '32.2', '2026-10-02');
  s.send('TE', { ...PAABEROPELSE, varsler: [a] });
  forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
  const valg = () => {
    const u = s.u(),
      svar = u.spor.forhold.gjeldendeSvar!;
    return valgFraForholdssvaret(svar, varsleneSomVelgesPaaNytt(u, 'forhold', svar.dokument))
      .omVarselet;
  };
  expect(valg()).toBe('ingen');
  s.send(
    'TE',
    endring === 'dato'
      ? { type: 'retting_av_varseldato', varsel: a.varsel, til: '2026-10-03' }
      : { type: 'bytte_av_varsel', fra: a.varsel, til: [b] }
  );
  expect(valg()).toBeNull();
});
it.each(['tillegg', 'dato', 'kravet'])(
  '34.1.2 beholder valget til varslene endres, %s',
  (endring) => {
    const s = svikt();
    const a = dokument(s, '34.1.2', '2026-10-01'),
      b = dokument(s, '34.1.2', '2026-10-02');
    s.send(
      'TE',
      vederlagskrav([FAST], { viser_til: [endring === 'kravet' ? { kravet: true } : a] })
    );
    svarVederlag(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: true });
    if (endring === 'kravet') {
      const u = s.u(),
        svar = u.spor.vederlag.gjeldendeSvar!;
      const v = u.varsleneVedSvaret[svar.id]![0]!;
      expect(v.varselId).toBeDefined();
      expect(v.varselId).not.toBe(v.varsel);
    }
    expect(vederlaget(s).omVarselet).toBe('ingen');
    s.send(
      'TE',
      endring === 'dato'
        ? { type: 'retting_av_varseldato', varsel: a.varsel, til: '2026-10-03' }
        : { type: 'viser_til_varsel', til: [b] }
    );
    expect(vederlaget(s).omVarselet).toBeNull();
  }
);
it.each(['34.1.3', '34.3.3'] as const)(
  '%s må velges på nytt når B kommer i tillegg til A, det andre valget beholdes',
  (hjemmel) => {
    const s = paaberopt();
    const a = dokument(s, hjemmel, '2026-10-01', 'Betong'),
      b = dokument(s, hjemmel, '2026-10-02', 'Tak');
    const annet = hjemmel === '34.1.3' ? '34.3.3' : '34.1.3';
    const c = dokument(s, annet, '2026-10-03', 'Graving');
    s.send(
      'TE',
      vederlagskrav([
        {
          ...justert('Graving'),
          saerskilt: 'produktivitet',
          varsler: [
            { hjemmel, ...a },
            { hjemmel: annet, ...c },
          ],
        },
      ])
    );
    svarVederlag(s, {
      P1: {
        aksepterer: true,
        saerskilt_varslet_i_tide: true,
        varslet_i_tide: true,
        godtar_justering: true,
      },
    });
    const valg = () => vederlaget(s).poster.P1!;
    expect(valg()).toMatchObject({ omVarselet: 'ingen', omSaerskiltVarsel: 'ingen' });
    s.send('TE', { type: 'bytte_av_varsel', fra: a.varsel, til: [a, b] });
    expect(valg()).toMatchObject({
      omVarselet: hjemmel === '34.3.3' ? null : 'ingen',
      omSaerskiltVarsel: hjemmel === '34.1.3' ? null : 'ingen',
    });
  }
);
it.each(['mangler', 'for_sent'] as const)(
  '34.3.3 viser begge standpunktene i riktig brev, %s',
  (sist) => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([justert('Betong')]));
    for (const mener of [sist === 'mangler' ? 'for_sent' : 'mangler', sist])
      svarVederlag(s, {
        P1: {
          aksepterer: true,
          varslet_i_tide: false,
          mener_om_varselet: mener,
          godtar_justering: true,
        },
      });
    const tekster = svarISkjemaet(s.u()).map((x) =>
      SKJEMA.tidligereSvar(x).replaceAll('\u00a0', ' ')
    );
    const forst = sist === 'mangler' ? 'kom for sent' : 'mangler';
    const sistSagt = sist === 'mangler' ? 'mangler' : 'kom for sent';
    expect(tekster).toHaveLength(2);
    expect(tekster[0]).toMatch(new RegExp(`brev 3 .*at varselet for P1 Betong ${forst}`));
    expect(tekster[1]).toMatch(new RegExp(`brev 4 .*at varselet for P1 Betong ${sistSagt}`));
  }
);

it('viser forespørslene i to brev samme dag som forespørsler etter 33.6.2', () => {
  const s = paaberopt();
  const foresporsler = ['Tegningene.', 'Pelingen.'].map((gjelder, i) => {
    const rad = s.send(
      'BH',
      { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder },
      i === 0
    );
    return {
      hendelse: rad.event_id,
      element: (rad.data.utsagn as { id: string }[])[0]!.id,
      dato: rad.tidsstempel.slice(0, 10),
    };
  });
  s.send('TE', {
    type: 'foresporselssvar',
    svarer_paa: foresporsler,
    utdypning: 'Vi vet ennå ikke når tegningene kommer.',
  });
  s.send('TE', FRISTKRAV);
  s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'frist',
        s.krav('frist'),
        { ...FRIST_FULLT[0], foresporsler, begrunnelse_ikke_svar: true },
        FRIST_FULLT[1]
      ),
    ],
  });
  const [x] = svarISkjemaet(s.u());
  expect(SKJEMA.omVarselbrev(x!).replaceAll('\u00a0', ' ')).toBe(
    'Forespørslene står i brev 2 og brev 3.'
  );
  expect(SKJEMA.tidligereSvar(x!).replaceAll('\u00a0', ' ')).toContain('begrunnelsen i brev 4');
});

it('skiller to svar om samme arbeid og ulike utgifter etter 34.1.3', () => {
  const s = paaberopt();
  const d = s.send('TE', {
    type: 'send_varsel',
    varsler: ['rigg_og_drift', 'produktivitet'].map((utgifter) => ({
      hjemmel: '34.1.3',
      utgifter,
      gjelder: 'Graving',
    })),
  });
  const svarene = (d.data.utsagn as { id: string }[]).map((v) =>
    svar('vederlag', v.id, { varslet_i_tide: false }, {}, null)
  );
  s.send('BH', { type: 'brev', svar: svarene });
  const linjer = svarISkjemaet(s.u()).map((x) => SKJEMA.tidligereSvar(x));
  expect(linjer).toHaveLength(2);
  expect(linjer[0]).toMatch(/rigg og drift.*«Graving»/);
  expect(linjer[1]).toMatch(/nedsatt produktivitet.*«Graving»/);
});

it('historikken skiller punktene når to varsler etter 34.1.3 har samme tema', () => {
  const s = paaberopt();
  const d = s.send('TE', {
    type: 'send_varsel',
    varsler: [{ hjemmel: '34.1.3', utgifter: 'produktivitet', gjelder: 'Graving' }],
  });
  const [{ id }] = d.data.utsagn as [{ id: string }];
  s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', id, { varslet_i_tide: false }, {}, null)],
  });
  const x = svarISkjemaet(s.u())[0]!;
  const linje = (punkt: number) =>
    SKJEMA.tidligereSvar({
      ...x,
      varsler: [{ ...x.varsler[0]!, kilde: 'dokument', punkt }],
    }).replaceAll('\u00a0', ' ');
  expect(linje(1)).toContain('punkt 1');
  expect(linje(2)).toContain('punkt 2');
});
