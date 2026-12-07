/**
 * Følgen av en påberopelse av for sent varsel i byggherrens svar, og lagene i teksten i svaret på
 * kravet om vederlagsjustering. Forventningene har kilde i LV-U98 punkt 1, 2 og 4 og LV-U99, med
 * ordene i arbeidsvalget 07.12 i #2737, som er kontrollert mot kontraktsteksten. Designet V2, V8,
 * V13 og V14 står i prototypen for brevform C. Saken i minnet er `sak()` i `brevsak.ts`.
 */

import { describe, expect, it } from 'vitest';
import { brevtekstI } from '../format/leser.ts';
import type { Journalrad } from '../typer.ts';
import {
  type Data,
  FOELGEN,
  FRISTKRAV,
  FRIST_FULLT,
  KLAR_OVER,
  LAGENE,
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

describe('følgen står i samme setning som påberopelsen (LV-U98 punkt 1 og 2, LV-U99)', () => {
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
      'varselet om vederlagsjustering i kravet kom for sent (NS 8407 punkt 34.1.2)',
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
      'varselet om særskilt justering for nedsatt produktivitet eller forstyrrelser i kravet kom for sent (NS 8407 punkt 34.1.3 tredje ledd)',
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
      'varselet om justering av enhetsprisene for P1 kom for sent (punkt 34.3.3 første ledd)',
    ],
    [
      '34.4',
      () => {
        const s = endringMed(
          vederlagskrav([{ beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' }])
        );
        return svarbrev(s, vederlagssvar(s, { P1: { aksepterer: true, varslet_i_tide: false } }));
      },
      'varselet om regningsarbeid for P1 ikke ble gitt eller kom for sent (NS 8407 punkt 34.4)',
    ],
  ] as const)(
    'etter punkt %s står følgen etter påberopelsen, med hjemmelen sist i parentes (V8)',
    (hjemmel, sendt, paaberopelsen) => {
      const tekst = brevet(sendt());
      expect(tekst).toContain(
        `Byggherren gjør gjeldende at ${paaberopelsen}, og ${lest(FOELGEN[hjemmel]())}.`
      );
      // V14: «uansett» står bare når en innsigelse foran gjør standpunktet subsidiært.
      expect(tekst).not.toContain('uansett');
      expect(tekst).not.toContain('gjør videre gjeldende');
    }
  );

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

describe('lagene står i teksten i svaret på kravet (LV-U98 punkt 4, LV-U85 punkt 2)', () => {
  it('etter avslaget av forholdet er påberopelsen subsidiær: «videre», «uansett» og standpunktene videre subsidiære (V13, V14)', () => {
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
    expect(tekst).toContain(`${LAGENE.ikkeGrunnlag} ${LAGENE.etterForholdet()}`);
    expect(tekst).toContain(
      `Byggherren gjør videre gjeldende at varselet om vederlagsjustering i kravet kom for sent (NS 8407 punkt 34.1.2), og ${FOELGEN['34.1.2'](true)}.`
    );
    expect(tekst).toContain(LAGENE.derfor({ videre: true }));
    // V13: ingen lagslinjer i svaret på kravet.
    expect(tekst).not.toMatch(/^(Prinsipalt|Subsidiært|Videre subsidiært)/m);
  });

  it('kontrollsak: uten noe standpunkt etter innsigelsen står ingen setning om laget', () => {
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
    expect(tekst).not.toContain('nedenfor er');
  });
});

describe('svaret på varselet har lagslinjene som før (arbeidsvalget 07.12 i #2737)', () => {
  it('lagslinjen fryses i oppbygningen, og følgen står uten «uansett» (LV-U98 punkt 1, MM-U57)', () => {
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
      `Byggherren gjør gjeldende at varselet kom for sent, og ${lest(FOELGEN['34.3.3']())}.`
    );
    const justeringen = brevtekstI(rad)?.find((a) => a.punkt === 'justering');
    expect(justeringen?.oppbygning).toEqual({
      art: 'avsnitt',
      deler: [
        {
          art: 'lagslinje',
          etikett: 'Subsidiært',
          fortsettelse: ', hvis innsigelsen mot varselet etter punkt 34.3.3 ikke fører frem',
        },
        {
          art: 'tekst',
          tekst: 'Byggherren bestrider at enhetsprisene skal justeres (punkt 34.3.2).',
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
