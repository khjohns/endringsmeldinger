/**
 * Følgen av en påberopelse av for sent varsel i byggherrens svar, og lagene i teksten i svaret på
 * kravet om vederlagsjustering. Forventningene har kilde i LV-U98 punkt 1 og 2, LV-U107 og LV-U109.
 * Formen står i BL-3, BL-4 og BL-7 i prototypen for brevblanketten. Saken i minnet er `sak()` i `brevsak.ts`.
 */

import { describe, expect, it } from 'vitest';
import { brevtekstI } from '../format/leser.ts';
import type { Journalrad } from '../typer.ts';
import {
  type Data,
  FRISTKRAV,
  FRIST_FULLT,
  KLAR_OVER,
  PAABEROPELSE,
  fastSum,
  justert,
  laast,
  sak,
  svar,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';

type Saken = ReturnType<typeof sak>;

const lest = (t: string) => t.replaceAll(' ', ' ');
const brevet = (rad: Journalrad) => lest(laast(rad).join('\n\n'));

const FOELGEN_34_3_3 =
  'at totalentreprenøren derfor bare har krav på slik justering av enhetsprisen som byggherren måtte forstå at forholdet ville føre til';

/** Forholdet etter § 34.1.2 (svikt ved byggherrens medvirkning), med vederlagskravet `krav`. */
function sviktMed(krav: Data) {
  const s = sak();
  s.send('TE', {
    ...PAABEROPELSE,
    innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
  });
  s.send('TE', krav);
  return s;
}

/** Irregulær endring, med vederlagskravet `krav`. */
function endringMed(krav: Data) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', krav);
  return s;
}

/** Brevet med svaret på vederlagskravet, og eventuelt svaret på forholdet foran. */
const svarbrev = (s: Saken, vederlaget: Data, forholdet?: Data) =>
  s.send('BH', {
    type: 'brev',
    svar: [...(forholdet ? [forholdet] : []), vederlaget],
  });

/** Avslaget av forholdet etter § 34.1.2, der varselet etter punkt 32.2 ikke gjelder. */
const avslaget = (s: Saken) => svar('forhold', s.krav('forhold'), { resultat: 'avslaatt' });

describe('følgen står i samme setning som påberopelsen (LV-U98 punkt 1 og 2, LV-U109)', () => {
  it.each([
    [
      '34.1.2',
      () => {
        const s = sviktMed(vederlagskrav([fastSum('Spunt', 100000)]));
        return svarbrev(
          s,
          vederlagssvar(
            s,
            { P1: { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 60000 } },
            { hovedkrav_varslet_i_tide: false }
          )
        );
      },
      'Varselet punkt 34.1.2 annet ledd',
      'varselet kom for sent og at kravet på vederlagsjustering derfor er tapt',
    ],
    [
      '34.1.3',
      () => {
        const s = endringMed(
          vederlagskrav([
            fastSum('Spunt', 100000),
            {
              ...fastSum('Nedsatt produktivitet eller forstyrrelser på annet arbeid', 40000),
              saerskilt: 'produktivitet',
            },
          ])
        );
        return svarbrev(
          s,
          vederlagssvar(s, {
            P1: { aksepterer: true, vurdering: 'godkjent', godkjent_beloep: 100000 },
            P2: {
              saerskilt_varslet_i_tide: false,
              aksepterer: true,
              vurdering: 'delvis',
              godkjent_beloep: 20000,
              begrenset_beloep: 10000,
            },
          })
        );
      },
      'Varsel om nedsatt produktivitet eller forstyrrelser punkt 34.1.3 tredje ledd',
      'varselet i kravet kom for sent og at totalentreprenøren derfor har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet',
    ],
    [
      '34.3.3',
      () => {
        const s = endringMed(vederlagskrav([justert('Spunt')]));
        return svarbrev(
          s,
          vederlagssvar(s, {
            P1: { aksepterer: true, varslet_i_tide: false, godtar_justering: true },
          })
        );
      },
      'Varsel om justerte enhetspriser punkt 34.3.3 første ledd',
      `varselet i kravet kom for sent og ${FOELGEN_34_3_3}`,
    ],
  ] as const)(
    'etter punkt %s står følgen etter påberopelsen, med hjemmelen i ledeteksten (BL-7)',
    (_hjemmel, sendt, ledeteksten, paaberopelsen) => {
      const tekst = brevet(sendt());
      expect(tekst).toContain(`${ledeteksten} Byggherren gjør gjeldende at ${paaberopelsen}.`);
      // V14: «uansett» står bare når en innsigelse foran gjør standpunktet subsidiært.
      expect(tekst).not.toContain('uansett');
      expect(tekst).not.toContain('gjør videre gjeldende');
    }
  );

  it('etter punkt 34.4 står standpunktet uten følge (LV-U109)', () => {
    const s = endringMed(
      vederlagskrav([{ beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' }])
    );
    const tekst = brevet(
      svarbrev(s, vederlagssvar(s, { P1: { aksepterer: true, varslet_i_tide: false } }))
    );
    expect(tekst).toContain(
      'Varsel før oppstart punkt 34.4 Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.\n\n'
    );
    expect(tekst).not.toMatch(/derfor|30\.3\.1|bare har krav på/);
  });

  it('etter punkt 34.3.3 sier følgen «enhetsprisen», som bestemmelsen, og viser ikke til annet ledd', () => {
    const s = endringMed(vederlagskrav([justert('Spunt')]));
    const tekst = brevet(
      svarbrev(
        s,
        vederlagssvar(s, {
          P1: { aksepterer: true, varslet_i_tide: false, godtar_justering: true },
        })
      )
    );
    expect(tekst).toContain('slik justering av enhetsprisen som byggherren måtte forstå');
    expect(tekst).not.toContain('34.3.3 annet ledd');
  });
});

describe('svaret på kravet sier hva standpunktene forutsetter (LV-U107, LV-U98 punkt 4)', () => {
  it('etter avslaget av forholdet er kravet «uansett» tapt, og beløpet forutsetter at verken avslaget eller innsigelsen fører frem (V14, LV-U107)', () => {
    const s = sviktMed(vederlagskrav([fastSum('Spunt', 100000)]));
    const tekst = brevet(
      svarbrev(
        s,
        vederlagssvar(
          s,
          { P1: { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 60000 } },
          { hovedkrav_varslet_i_tide: false }
        ),
        avslaget(s)
      )
    );
    // LV-U98 punkt 3: avslaget av forholdet gjelder også kravet.
    expect(tekst).toContain('og avslår derfor kravet om vederlagsjustering.');
    expect(tekst).toContain('Del 2 og 3 gjelder bare dersom avslaget i del 1 ikke fører frem.');
    expect(tekst).toContain(
      'Byggherren gjør gjeldende at varselet kom for sent og at kravet på vederlagsjustering derfor uansett er tapt.'
    );
    expect(tekst).toContain(
      'Del 3 gjelder bare dersom innsigelsen etter punkt 34.1.2 (del 2) ikke fører frem.'
    );
    expect(tekst).toContain(
      'Nr.\tKravpost\tKrevd\tHvis innsigelsen ikke fører frem\nP1\tSpunt\t100 000 kr\t60 000 kr'
    );
    expect(tekst).toContain('Godkjent beløp 60 000 kr');
    // LV-U107: brevet trenger ikke si hvilket lag standpunktet står i.
    expect(tekst).not.toMatch(/prinsipalt|subsidiær/i);
  });

  it('kontrollsak: uten en innsigelse framgår standpunktet som ubetinget (LV-U107)', () => {
    const s = sviktMed(vederlagskrav([fastSum('Spunt', 100000)]));
    const tekst = brevet(
      svarbrev(
        s,
        vederlagssvar(
          s,
          { P1: { aksepterer: true, vurdering: 'godkjent', godkjent_beloep: 100000 } },
          { hovedkrav_varslet_i_tide: true }
        )
      )
    );
    // Forbeholdet om det ubesvarte forholdet gjelder hele svaret (GR-U45).
    expect(tekst.match(/gjelder bare dersom .*/g)).toEqual([
      'gjelder bare dersom forholdet gir grunnlag for kravet.',
    ]);
    expect(tekst).toContain('Godkjent beløp 100 000 kr');
  });
});

describe('svaret på varselet sier hva standpunktet til justeringen forutsetter (LV-U107)', () => {
  /** Svaret på et varsel etter punkt 34.3.3 som ikke noe krav bygger på. */
  const svaretPaaVarselet = (godtar: boolean) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.3.3', arbeid: 'Graving ved kum 4' }],
    });
    const varsel = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    return s.send('BH', {
      type: 'brev',
      svar: [
        svar('vederlag', varsel, { varslet_i_tide: false, godtar_justering: godtar }, {}, null),
      ],
    });
  };

  it('godtar byggherren justeringen, forutsetter standpunktet at innsigelsen ikke fører frem, og følgen står uten «uansett» (LV-U98 punkt 1, MM-U57)', () => {
    const rad = svaretPaaVarselet(true);
    expect(brevet(rad)).toContain(
      `Byggherren gjør gjeldende at varselet kom for sent og ${FOELGEN_34_3_3}.`
    );
    const justeringen = brevtekstI(rad)?.find((a) => a.punkt === 'justering');
    expect(justeringen?.oppbygning).toMatchObject({
      art: 'blankett',
      ruter: [
        {
          art: 'felt',
          ledetekst: 'Justering av enhetsprisene',
          tillegg: 'punkt\u00a034.3.2',
          tekst: [
            { standpunkt: true, tekst: 'Byggherren godtar at enhetsprisene justeres.' },
            { tekst: ' Godkjenningen omfatter ikke priser, mengder eller beløp.' },
            {
              tekst:
                ' Standpunktet til justeringen gjelder bare hvis innsigelsen etter punkt\u00a034.3.3 ikke fører frem.',
            },
          ],
        },
      ],
    });
  });

  it('avslår byggherren justeringen, går avslaget foran innsigelsen (VS-U158)', () => {
    const tekst = brevet(svaretPaaVarselet(false));
    const avslaget = 'Byggherren bestrider at enhetsprisene skal justeres.';
    const innsigelsen = `Byggherren gjør gjeldende at varselet kom for sent og ${FOELGEN_34_3_3.replace('derfor bare', 'derfor uansett bare')}. Innsigelsen har bare betydning hvis avslaget på justeringen av enhetsprisene ikke fører frem.`;
    expect(tekst).toContain(avslaget);
    expect(tekst).toContain(innsigelsen);
    expect(tekst.indexOf(avslaget)).toBeLessThan(tekst.indexOf(innsigelsen));
    expect(tekst).not.toContain('Standpunktet til justeringen gjelder bare hvis innsigelsen');
  });
});

describe('svaret på fristen etter forholdet i samme brev', () => {
  it('begge forutsetningene for dagene står samlet ved avslaget (VS-U169, LV-U122)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', FRISTKRAV);
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'avslaatt',
          grunnlag_varslet_i_tide: false,
        }),
        svar('frist', s.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1]),
      ],
    });
    expect(brevet(rad)).toContain(
      'Del 2 gjelder bare dersom innsigelsen om for sent varsel etter punkt 32.2 og avslaget i del 1 ikke fører frem.'
    );
    expect(brevet(rad)).toContain('Godkjent fristforlengelse 20 dager');
  });
});

describe('svaret for seg på et varsel sendt etter kravet sier ikke at kravet er tapt (VS-U163 punkt 2, VS-U164)', () => {
  const varselene = {
    '33.4': {
      spor: 'frist',
      krav: FRISTKRAV,
      tapt: (brevet: string) =>
        `Varselet punkt 33.4 Byggherren gjør gjeldende at varselet i ${brevet} kom for sent. Byggherren mener derfor at kravet om fristforlengelse er tapt.`,
      avgrenset: (brevet: string, kravet: string) =>
        `Varselet punkt 33.4 Byggherren gjør gjeldende at varselet i ${brevet} kom for sent. Byggherren mener derfor at totalentreprenøren har tapt retten til å kreve fristforlengelse på grunnlag av varselet. Svaret gjelder ikke kravet om fristforlengelse i ${kravet}.`,
    },
    '34.1.2': {
      spor: 'vederlag',
      krav: vederlagskrav([fastSum('Spunt', 100000)]),
      tapt: (brevet: string) =>
        `Byggherren svarer på varselet om vederlagsjustering i ${brevet}.\n\nVarselet punkt 34.1.2 annet ledd Byggherren gjør gjeldende at varselet kom for sent og at kravet på vederlagsjustering derfor er tapt.`,
      avgrenset: (brevet: string, kravet: string) =>
        `Byggherren svarer på varselet om vederlagsjustering i ${brevet}.\n\nVarselet punkt 34.1.2 annet ledd Byggherren gjør gjeldende at varselet kom for sent og at totalentreprenøren derfor har tapt retten til å kreve vederlagsjustering på grunnlag av varselet. Svaret gjelder ikke kravet på vederlagsjustering i ${kravet}.`,
    },
  } as const;
  const brev2 = 'brev 2 av 3. oktober 2026';
  const brev3 = 'brev 3 av 4. oktober 2026';

  /** Forholdet, og så det som står i `foer`, og varselet etter `hjemmel`. */
  function medVarselet(hjemmel: keyof typeof varselene, foer: (s: Saken) => void) {
    const s = sviktUtenKrav();
    foer(s);
    const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
    return { s, varsel: (rad.data.utsagn as Data[])[0]!.id as string };
  }
  function sviktUtenKrav() {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    return s;
  }
  const paaVarselet = (spor: 'frist' | 'vederlag', varsel: string, rest: Data = {}) =>
    svar(spor, varsel, { varslet_i_tide: false, ...rest }, {}, null);

  describe.each(['33.4', '34.1.2'] as const)('etter punkt %s', (hjemmel) => {
    const { spor, krav, tapt, avgrenset } = varselene[hjemmel];

    it('uten et krav i saken er kravet tapt', () => {
      const { s, varsel } = medVarselet(hjemmel, () => {});
      const tekst = brevet(svarbrev(s, paaVarselet(spor, varsel)));
      expect(tekst).toContain(tapt(brev2));
      expect(tekst).not.toContain('Svaret gjelder ikke');
    });

    it('med et krav som er sendt før varselet, gjelder følgen varselet, og svaret ikke kravet', () => {
      const { s, varsel } = medVarselet(hjemmel, (x) => x.send('TE', krav));
      const tekst = brevet(svarbrev(s, paaVarselet(spor, varsel)));
      expect(tekst).toContain(avgrenset(brev3, brev2));
      expect(tekst).not.toMatch(/krav\S* (på|om) \S+ (derfor )?er tapt/);
      expect(s.u().spor[spor].gjeldendeSvar, 'kravet er fortsatt ubesvart').toBeNull();
    });

    it('er kravet trukket før varselet, er det ikke noe krav å avgrense mot', () => {
      const { s, varsel } = medVarselet(hjemmel, (x) => {
        x.send('TE', krav);
        x.send('TE', { type: 'trekk', spor });
      });
      const tekst = brevet(svarbrev(s, paaVarselet(spor, varsel)));
      expect(tekst).toContain(tapt('brev 4 av 5. oktober 2026'));
      expect(tekst).not.toContain('Svaret gjelder ikke');
    });

    it('et krav i det andre sporet endrer ikke brevet', () => {
      const andre = varselene[hjemmel === '33.4' ? '34.1.2' : '33.4'].krav;
      const { s, varsel } = medVarselet(hjemmel, (x) => x.send('TE', andre));
      expect(brevet(svarbrev(s, paaVarselet(spor, varsel)))).toContain(tapt(brev3));
    });
  });

  it('er forholdet avslått, har følgen «derfor uansett» som ellers (VS-U4)', () => {
    const { s, varsel } = medVarselet('34.1.2', (x) => x.send('TE', varselene['34.1.2'].krav));
    expect(brevet(svarbrev(s, paaVarselet('vederlag', varsel), avslaget(s)))).toContain(
      `kom for sent og at totalentreprenøren derfor uansett har tapt retten til å kreve vederlagsjustering på grunnlag av varselet. Svaret gjelder ikke kravet på vederlagsjustering i ${brev2}.`
    );
  });
});

describe('innsigelsen etter punkt 34.1.2 står som forutsetning i leddene, ikke ved standpunktet til justeringen (LV-U107)', () => {
  const godtatt = (rest: Data) => {
    const s = sviktMed(vederlagskrav([justert('Betong')]));
    return brevet(
      svarbrev(
        s,
        vederlagssvar(
          s,
          { P1: { aksepterer: true, varslet_i_tide: false, godtar_justering: true, ...rest } },
          { hovedkrav_varslet_i_tide: false }
        )
      )
    );
  };
  const vedJusteringen =
    'Standpunktet til justeringen gjelder bare hvis innsigelsen etter punkt 34.3.3 ikke fører frem.';

  it('leddet med justeringen forutsetter at ingen av innsigelsene fører frem', () => {
    const tekst = godtatt({});
    expect(tekst).toContain(vedJusteringen);
    expect(tekst).toContain(
      'Del 3 gjelder bare dersom innsigelsen etter punkt 34.1.2 (del 2) ikke fører frem.'
    );
    expect(tekst).toContain(
      'Godkjent Justerte enhetspriser, begrenset til justeringen byggherren måtte forstå (punkt 34.3.3)\n\n* Justerte enhetspriser hvis innsigelsen etter punkt 34.3.3 ikke fører frem.'
    );
  });

  it('står noe igjen, gjelder justeringen også når innsigelsen etter punkt 34.1.2 fører frem (VS-U164)', () => {
    const tekst = godtatt({ staar_igjen: 'Betongen i akse A.' });
    expect(tekst).toContain(vedJusteringen);
    expect(tekst).toContain(
      'Del 3 gjelder bare dersom innsigelsen etter punkt 34.1.2 (del 2) ikke fører frem, med unntakene som står ved kravpostene.'
    );
    expect(tekst).toContain(
      '* Hvis innsigelsene etter punkt 34.1.2 og 34.3.3 fører frem: Justerte enhetspriser, begrenset til justeringen byggherren måtte forstå (punkt 34.3.3). Følgende står igjen: Betongen i akse A.'
    );
  });
});
