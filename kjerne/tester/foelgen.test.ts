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
          vederlagskrav([fastSum('Spunt', 100000)], {
            saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } },
          })
        );
        return svarbrev(
          s,
          vederlagssvar(
            s,
            { P1: { aksepterer: true, vurdering: 'godkjent', godkjent_beloep: 100000 } },
            {
              produktivitet_varslet_i_tide: false,
              produktivitet_aksepterer: true,
              produktivitet_vurdering: 'delvis',
              produktivitet_godkjent_beloep: 20000,
              produktivitet_begrenset_beloep: 10000,
            }
          )
        );
      },
      'Særskilt varsel punkt 34.1.3 tredje ledd',
      'det særskilte varselet kom for sent og at totalentreprenøren derfor har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet',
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
      `varselet kom for sent og ${FOELGEN_34_3_3}`,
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
      'Del 3 gjelder bare dersom byggherren har risikoen for forholdet (del 1) og innsigelsen om for sent varsel etter punkt 34.1.2 annet ledd (del 2) ikke fører frem.'
    );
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
  it('forutsetningen fryses foran standpunktet, og følgen står uten «uansett» (LV-U98 punkt 1, MM-U57)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.3.3', arbeid: 'Graving ved kum 4' }],
    });
    const varsel = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar('vederlag', varsel, { varslet_i_tide: false, godtar_justering: false }, {}, null),
      ],
    });
    expect(brevet(rad)).toContain(
      `Byggherren gjør gjeldende at varselet kom for sent og ${FOELGEN_34_3_3}.`
    );
    const justeringen = brevtekstI(rad)?.find((a) => a.punkt === 'justering');
    expect(justeringen?.oppbygning).toMatchObject({
      art: 'blankett',
      ruter: [
        {
          art: 'felt',
          tekst: [
            {
              tekst:
                'Svaret nedenfor gjelder bare dersom varselet etter punkt\u00a034.3.3 kom i tide.',
            },
          ],
        },
        {
          art: 'felt',
          ledetekst: 'Justering av enhetsprisene',
          tillegg: 'punkt\u00a034.3.2',
          tekst: [
            { standpunkt: true, tekst: 'Byggherren bestrider at enhetsprisene skal justeres' },
            { tekst: '.' },
          ],
        },
      ],
    });
  });
});

describe('svaret på fristen beholder lagslinjene etter forholdet i samme brev (arbeidsvalget 07.12 i #2737)', () => {
  it('etter preklusjon og avslag i samme brev står dagene i tredje lag, med «heller ikke» (OV-U32, LV-U79)', () => {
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
      'Videre subsidiært, hvis heller ikke innsigelsen mot forholdet fører frem\n\nFor frist Sluttfristen godkjenner byggherren 20 dager.'
    );
  });
});
