/**
 * Svaret på vederlaget og fristen i den ordinære formen. Kjernen skriver ikke lenger formen, og
 * testene fjernes med den ordinære teksten (#3164). Blanketten prøves i `blankettvederlag.test.ts`.
 */

import { describe, expect, it } from 'vitest';
import type { Journalrad } from '../typer.ts';
import {
  type Data,
  fastSum,
  FRIST_FULLT,
  FRISTKRAV,
  iOrdinaerForm,
  laast,
  p1I,
  PAABEROPELSE,
  sak,
  svar,
  tekst,
  utenFelt,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;
type Svarkommando = ReturnType<typeof svar>;

const REGNING = {
  beskrivelse: 'Pumping',
  oppgjoersform: 'regningsarbeid',
  varsel: { art: 'kravet' },
};
const FOR_SENT = { P1: { aksepterer: true, varslet_i_tide: false } };
const I_TIDE = { P1: { aksepterer: true, varslet_i_tide: true } };

const brevet = (r: Journalrad) => laast(r).join('\n\n').replaceAll('\u00a0', ' ');

function medKravene(kravposter: Data[], rest: Data = {}) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav(kravposter, rest));
  s.send('TE', FRISTKRAV);
  return s;
}

/** Brevet med svaret på vederlaget og fristen, etter `foran`. */
const samletSvar = (s: Sak, vederlag: Svarkommando, foran: Svarkommando[] = []) =>
  brevet(
    iOrdinaerForm(() =>
      s.send('BH', {
        type: 'brev',
        svar: [...foran, vederlag, svar('frist', s.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1])],
      })
    )
  );
const nyVersjon = (s: Sak) =>
  s.send('TE', vederlagskrav([{ ...REGNING, id: p1I(s), beskrivelse: 'Pumping og spunt' }]));
const FORBEHOLDET =
  'Standpunktene ovenfor gjelder under forutsetning av at forholdet gir grunnlag for kravet.';

describe('svaret på vederlaget og fristen i samme brev i den ordinære formen', () => {
  it('viser til avslaget i et tidligere brev, og tabellen har beløpet i hvert lag (OV-U32, OV-U31, LV-U85, LV-U97)', () => {
    const s = medKravene(
      [fastSum('Graving', 100000), fastSum('Stål', 50000), fastSum('Peling', 20000)],
      {
        saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } },
      }
    );
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), {
          resultat: 'avslaatt',
          grunnlag_varslet_i_tide: true,
        }),
      ],
    });
    const ordene = samletSvar(
      s,
      vederlagssvar(
        s,
        {
          P1: { vurdering: 'delvis', godkjent_beloep: 60000, aksepterer: true },
          P2: { aksepterer: false, oensket_oppgjoersform: 'enhetspriser' },
          P3: { aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' },
        },
        {
          produktivitet_varslet_i_tide: false,
          produktivitet_begrenset_beloep: 10000,
          produktivitet_vurdering: 'delvis',
          produktivitet_godkjent_beloep: 30000,
          produktivitet_aksepterer: true,
        },
        null
      )
    );
    expect(ordene).toContain(
      'Byggherren har avslått kravet på endringsordre i brev K201-KOE-017-04 av 5. oktober 2026. Byggherren mener derfor at det ikke er grunnlag for kravet om vederlagsjustering.'
    );
    // KA-U57 (c), LV-U31: overskriften og godkjenningen nevner posten.
    expect(ordene).toContain(
      '2. P1 Graving (punkt 34.1.1)\n\nByggherren godkjenner oppgjør som fast sum for P1 med beløpet og forbeholdene'
    );
    expect(ordene).toContain(
      'Byggherren mener P3 skal gjøres opp som regningsarbeid (punkt 34.4).'
    );
    expect(ordene).toContain(
      'Byggherren mener P2 skal gjøres opp etter enhetsprisene i kontrakten (punkt 34.3).'
    );
    expect(ordene).toContain(
      'Byggherrens standpunkter til den særskilte vederlagsjusteringen nedenfor er derfor videre subsidiære.'
    );
    expect(ordene).toContain(
      [
        'Post\tKrevd\tGodkjent subsidiært\tGodkjent videre subsidiært',
        'P1 Graving\t100 000 kr\t60 000 kr\t60 000 kr',
        'P2 Stål\t50 000 kr\tEnhetspriser\tEnhetspriser',
        'P3 Peling\t20 000 kr\tRegningsarbeid\tRegningsarbeid',
        'Særskilt vederlagsjustering\t40 000 kr\t10 000 kr\t30 000 kr',
        'Sum\t140 000 kr\t70 000 kr\t90 000 kr',
      ].join('\n')
    );
  });

  it('nøkkelen til hver post står i rekkefølgen til radene i tabellen (#1997, MM-U50)', () => {
    const s = medKravene([fastSum('Graving', 100000), fastSum('Stål', 50000)]);
    const godkjent = { vurdering: 'delvis', godkjent_beloep: 10000, aksepterer: true };
    samletSvar(s, vederlagssvar(s, { P1: godkjent, P2: godkjent }, {}, null));
    expect(tekst(s.journal.at(-1)!).find((a) => a.poster)?.poster).toEqual(['P1', 'P2']);
  });

  it('en post uten fast sum har oppgjørsformen i laget den godtas i (LV-U97 punkt 5)', () => {
    const s = medKravene([fastSum('Graving', 100000)], {
      saerskilt: { produktivitet: { oppgjoersform: 'regningsarbeid' } },
    });
    expect(
      samletSvar(
        s,
        vederlagssvar(
          s,
          { P1: { vurdering: 'godkjent', godkjent_beloep: 100000, aksepterer: true } },
          { produktivitet_varslet_i_tide: false, produktivitet_aksepterer: true },
          null
        )
      )
    ).toContain(
      [
        'Post\tKrevd\tGodkjent subsidiært',
        'P1 Graving\t100 000 kr\t100 000 kr',
        'Særskilt vederlagsjustering\tRegningsarbeid\tRegningsarbeid',
      ].join('\n')
    );
  });

  it('en begrunnelse for tabellen eller innledningen avvises (LV-U71, #2153)', () => {
    const s = medKravene([fastSum('Graving', 100000)]);
    const svaret = (punkt: string) => ({
      type: 'brev',
      svar: [
        {
          ...vederlagssvar(
            s,
            { P1: { vurdering: 'godkjent', godkjent_beloep: 100000, aksepterer: true } },
            {},
            null
          ),
          utdypninger: { [punkt]: 'Byggherrens tekst.' },
        },
        svar('frist', s.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1]),
      ],
    });
    expect(iOrdinaerForm(() => s.avvist('BH', svaret('innledning')))).toBe('UGYLDIG_FORM');
    expect(iOrdinaerForm(() => s.avvist('BH', svaret('oversikt')))).toBe('UGYLDIG_FORM');
    expect(
      iOrdinaerForm(() => s.avvist('BH', svaret('P1'))),
      'kontrollsak'
    ).toBeNull();
  });

  it('gir opp innsigelsen etter punkt 34.3.3 (VS-U77 punkt 10)', () => {
    const justert = {
      beskrivelse: 'Spunt',
      oppgjoersform: 'enhetspriser',
      justert: true,
      varsel: { art: 'kravet' },
    };
    const s = medKravene([justert]);
    const svaret = (iTide: boolean) =>
      vederlagssvar(
        s,
        { P1: { aksepterer: true, varslet_i_tide: iTide, godtar_justering: true } },
        {},
        null
      );
    s.send('BH', { type: 'brev', svar: [svaret(false)] });
    s.send('TE', vederlagskrav([{ ...justert, id: p1I(s), beskrivelse: 'Spunt og peling' }]));
    expect(samletSvar(s, svaret(true))).toContain(
      'Byggherren gir opp innsigelsen i brev K201-KOE-017-04 av 5. oktober 2026'
    );
  });

  it('viser til svaret på forholdet sendt utenfor løsningen (GR-U34 punkt 6)', () => {
    const s = medKravene([fastSum('Graving', 100000)]);
    const rad = iOrdinaerForm(() =>
      s.send('BH', {
        type: 'brev',
        svar: [
          vederlagssvar(
            s,
            { P1: { vurdering: 'godkjent', godkjent_beloep: 100000, aksepterer: true } },
            {},
            null
          ),
          svar('frist', s.krav('frist'), FRIST_FULLT[0], FRIST_FULLT[1]),
        ],
        svart_utenfor_loesningen: {
          dokumenttype: 'e_post',
          dato: '2026-09-28',
          identifikasjon: 'Svar fra prosjektleder',
        },
      })
    );
    expect(brevet(rad)).toContain('vises det til byggherrens e-post av 28. september 2026.');
  });

  it('viser til den første innsigelsen etter punkt 34.4 når den gjentas (VS-U77 punkt 9)', () => {
    const s = medKravene([REGNING]);
    s.send('BH', { type: 'brev', svar: [vederlagssvar(s, FOR_SENT, {}, null)] });
    nyVersjon(s);
    expect(samletSvar(s, vederlagssvar(s, FOR_SENT, {}, null))).toContain(
      'kom for sent (NS 8407 punkt 34.4), jf. innsigelsen i brev K201-KOE-017-04 av 5. oktober 2026.'
    );
  });

  it('gir opp innsigelsen med det den sa da, også når den sto i en blankett (VS-U63, VS-U121)', () => {
    const s = medKravene([REGNING]);
    s.send('BH', { type: 'brev', svar: [vederlagssvar(s, FOR_SENT, {}, null)] });
    nyVersjon(s);
    expect(samletSvar(s, vederlagssvar(s, I_TIDE, {}, null))).toContain(
      'Byggherren gir opp innsigelsen i brev K201-KOE-017-04 av 5. oktober 2026 om at varselet om regningsarbeid for P1 ikke ble gitt eller kom for sent (NS 8407 punkt 34.4).'
    );
  });

  it('beskrivelsen av kravposten styrer ikke ordene i oppgivelsen (MM-U50, VS-U121)', () => {
    const s = medKravene([
      {
        ...REGNING,
        beskrivelse: 'Avklaring av om varselet for P1 ikke ble gitt eller kom for sent',
      },
    ]);
    samletSvar(s, vederlagssvar(s, FOR_SENT, {}, null));
    nyVersjon(s);
    // Varselet om fristforlengelse står alt i saken.
    s.send('TE', utenFelt(FRISTKRAV, 'varsel'));
    expect(samletSvar(s, vederlagssvar(s, I_TIDE, {}, null))).toContain(
      'om at varselet om regningsarbeid for P1 kom for sent (NS 8407 punkt 34.4).'
    );
  });

  it('har ikke forbeholdet om forholdet når forholdet godkjennes i samme brev (GR-U26)', () => {
    const s = medKravene([fastSum('Graving', 100000)]);
    const vederlag = () =>
      vederlagssvar(
        s,
        { P1: { vurdering: 'delvis', godkjent_beloep: 60000, aksepterer: true } },
        {},
        null
      );
    const godkjent = svar('forhold', s.krav('forhold'), {
      resultat: 'godkjent',
      grunnlag_varslet_i_tide: true,
    });
    expect(samletSvar(s, vederlag(), [godkjent])).not.toContain(FORBEHOLDET);
    // Kontrollsak: uten svaret på forholdet har brevet forbeholdet.
    const uten = medKravene([fastSum('Graving', 100000)]);
    expect(
      samletSvar(
        uten,
        vederlagssvar(
          uten,
          { P1: { vurdering: 'delvis', godkjent_beloep: 60000, aksepterer: true } },
          {},
          null
        )
      )
    ).toContain(FORBEHOLDET);
  });
});
