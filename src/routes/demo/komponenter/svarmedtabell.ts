/**
 * Byggherrens svar med tre lag og oversiktstabellen (#1433), i formen kjernen lager for tilfellet
 * i `kjerne/tester/saerskilt.test.ts` («det særskilte kravet etter § 34.1.3 annet ledd»): ett punkt
 * per post og lagslinjen med navnet på innsigelsen (LV-U78, LV-U79). Begrunnelsene er eksempler.
 */
import { INNLEDNINGEN, INNSIGELSEN_MOT } from '#kjerne/frosset/tekst.ts';
import { FORBEHOLDET, laastMedOppbygning } from '#kjerne/format/brevet.ts';
import type { Avsnitt, Avsnittsdel, Avsnittsoppbygning } from '#kjerne/typer.ts';

const kr = (n: string) => `${n.replace(/ /g, '\u00a0')}\u00a0kr`;
const subsidiaert = {
  art: 'lagslinje',
  etikett: 'Subsidiært',
  fortsettelse: `, hvis ${INNSIGELSEN_MOT.varselet('34.1.2')} ikke fører frem`,
} satisfies Avsnittsdel;

function medOppbygning(a: Omit<Avsnitt, 'laast'> & { oppbygning: Avsnittsoppbygning }): Avsnitt {
  return { ...a, laast: laastMedOppbygning(a)! };
}

export const SVAR_MED_TABELL: Avsnitt[] = [
  {
    gjelder: 's',
    punkt: INNLEDNINGEN,
    laast:
      'Byggherren svarer på totalentreprenørens krav om justering av vederlaget i brev K201-KOE-017-05 av 20. oktober 2026. Beløpene i brevet er eks. mva.',
  },
  medOppbygning({
    gjelder: 's',
    punkt: '34.1.2',
    overskrift: '1. Varselet om vederlagsjustering (punkt 34.1.2)',
    oppbygning: {
      art: 'avsnitt',
      deler: [
        { art: 'lagslinje', etikett: 'Prinsipalt' },
        {
          art: 'tekst',
          tekst:
            'Byggherren gjør gjeldende at varselet om vederlagsjustering etter NS 8407 punkt 34.1.2 i brev K201-KOE-017-03 av 6. oktober 2026 kom for sent.',
        },
      ],
    },
    utdypning:
      'Forholdet ble oppdaget ved pelingen 12. september, jf. totalentreprenørens dagbok samme dag. Varselet kom 6. oktober, mer enn tre uker senere.',
  }),
  medOppbygning({
    gjelder: 's',
    punkt: 'P1',
    overskrift: '2. P1 Peling i akse D (punkt 34.1.2)',
    oppbygning: {
      art: 'avsnitt',
      deler: [
        subsidiaert,
        {
          art: 'tekst',
          tekst: `Byggherren godkjenner oppgjør som fast sum med beløpet og forbeholdene som ellers fremgår av svaret i dette brevet. Byggherren godkjenner ${kr('100 000')} av de krevde ${kr('150 000')}.`,
        },
      ],
    },
    utdypning:
      'Beløpet bygger på enhetsprisene for peling i kontrakten. Det er trukket fra 50 000 kr for rigg som allerede er dekket i kontraktssummen.',
  }),
  medOppbygning({
    gjelder: 's',
    punkt: 'produktivitet',
    overskrift: '3. Særskilt vederlagsjustering (punkt 34.1.3 annet ledd)',
    oppbygning: {
      art: 'avsnitt',
      deler: [
        subsidiaert,
        {
          art: 'tekst',
          tekst: `Byggherren gjør gjeldende at varselet om særskilt justering for nedsatt produktivitet eller forstyrrelser etter punkt 34.1.3 tredje ledd i brev K201-KOE-017-05 av 20. oktober 2026 kom for sent, og at totalentreprenøren har tapt retten til å påberope seg påløpte utgifter som grunnlag for kravet. Byggherren godkjenner etter dette ${kr('10 000')} av de krevde ${kr('40 000')}.`,
        },
        {
          art: 'lagslinje',
          etikett: 'Videre subsidiært',
          fortsettelse: `, hvis heller ikke ${INNSIGELSEN_MOT.varselet('34.1.3')} fører frem`,
        },
        {
          art: 'tekst',
          tekst: `Byggherren godkjenner ${kr('30 000')} av de krevde ${kr('40 000')}.`,
        },
      ],
    },
  }),
  medOppbygning({
    gjelder: 's',
    punkt: 'oversikt',
    overskrift: '4. Oversikt',
    poster: ['P1', 'produktivitet'],
    oppbygning: {
      art: 'tabell',
      rader: [
        ['Post', 'Krevd', 'Prinsipalt', 'Subsidiært', 'Videre subsidiært'],
        ['Vederlagsjustering', kr('150 000'), kr('0'), kr('100 000'), kr('100 000')],
        ['Særskilt vederlagsjustering', kr('40 000'), kr('0'), kr('10 000'), kr('30 000')],
        ['Sum', kr('190 000'), kr('0'), kr('110 000'), kr('130 000')],
      ],
    },
  }),
  {
    gjelder: 's',
    punkt: FORBEHOLDET,
    overskrift: '5. Forbehold',
    laast:
      '5. Forbehold\n\nByggherren har ennå ikke svart på totalentreprenørens påberopelse av uforutsette forhold ved grunnen i brev K201-KOE-017-01 av 2. oktober 2026. Standpunktene ovenfor gjelder under forutsetning av at forholdet gir grunnlag for kravet.',
    utdypning:
      'Byggherren tar forbehold om å justere mengden peler i punkt 2 når sluttoppmålingen foreligger.',
  },
];
