/**
 * V4 og V11 i brevform C: partens utdypning under et punkt står med ledeteksten «Begrunnelse»
 * når punktet har låst tekst. Overskriften «Begrunnelse» i kravet og ledeteksten i
 * punktet «Forbehold» (LV-U81) er ledeteksten der. Et element uten punkter har utdypningen som et
 * vanlig avsnitt. Ledeteksten fryses med punktet (LV-U100), og visningen (`Brev.svelte`) og
 * PDF-en (`deleneTilGjengivelse`) leser den frosne.
 * Saken i minnet er `sak()` i `brevsak.ts`.
 */

import { describe, expect, it } from 'vitest';
import { deleneTilGjengivelse, gjengi, gjengirTro } from '../frosset/brevtekst.ts';
import { partensTekst } from '../frosset/tekst.ts';
import {
  BEGRUNNELSE,
  KJERNE_I_FORMAT_3,
  PAABEROPELSE,
  VEDERLAG_DELVIS,
  sak,
  sakMedKrav,
  svar,
  tekst,
} from './brevsak.ts';

describe('partens tekst under et punkt (V4 og V11 i brevform C)', () => {
  it('begrunnelsen for byggherrens standpunkt i et punkt har ledeteksten «Begrunnelse»', () => {
    const s = sakMedKrav();
    const brev = s.send(
      'BH',
      {
        type: 'brev',
        svar: [
          {
            ...svar('vederlag', s.krav('vederlag'), ...VEDERLAG_DELVIS, null),
            utdypninger: { P1: 'Påslaget for rigg er regnet to ganger.' },
          },
        ],
      },
      false,
      KJERNE_I_FORMAT_3
    );
    const avsnitt = tekst(brev);
    const p1 = avsnitt.find((a) => a.punkt === 'P1')!;
    expect(partensTekst(p1)).toEqual({
      partstekst: 'Påslaget for rigg er regnet to ganger.',
      ledetekst: 'Begrunnelse',
    });
    expect(deleneTilGjengivelse(avsnitt)).toContainEqual({
      partstekst: 'Påslaget for rigg er regnet to ganger.',
      ledetekst: 'Begrunnelse',
    });
    // Dokumentet har ledeteksten over teksten, og gjengir fortsatt den frosne teksten tro (LV-U2).
    expect(gjengi(avsnitt)).toContain('Begrunnelse\nPåslaget for rigg er regnet to ganger.');
    expect(gjengirTro(gjengi(avsnitt), avsnitt)).toBe(true);
  });

  it('ledeteksten fryses med punktet, og gjengivelsen leser den frosne og ikke regelen i dag (LV-U100)', () => {
    const s = sakMedKrav();
    const p1 = tekst(
      s.send(
        'BH',
        {
          type: 'brev',
          svar: [
            {
              ...svar('vederlag', s.krav('vederlag'), ...VEDERLAG_DELVIS, null),
              utdypninger: { P1: 'Påslaget for rigg er regnet to ganger.' },
            },
          ],
        },
        false,
        KJERNE_I_FORMAT_3
      )
    ).find((a) => a.punkt === 'P1')!;
    expect(p1.ledetekst).toBe('Begrunnelse');
    const annen = { ...p1, ledetekst: 'Grunnlaget' };
    expect(partensTekst(annen)?.ledetekst).toBe('Grunnlaget');
    expect(deleneTilGjengivelse([annen])).toContainEqual({
      partstekst: 'Påslaget for rigg er regnet to ganger.',
      ledetekst: 'Grunnlaget',
    });
    const uten = { ...p1 };
    delete uten.ledetekst;
    expect(partensTekst(uten)?.ledetekst).toBeNull();
  });

  it('under overskriften «Begrunnelse» i kravet og i punktet «Forbehold» er overskriften og løsningens tekst ledeteksten', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const krav = tekst(
      s.send(
        'TE',
        {
          type: 'krav',
          spor: 'vederlag',
          innhold: {
            kravposter: [{ beskrivelse: 'Graving', oppgjoersform: 'tilbud', beloep: 100000 }],
          },
          utdypning: BEGRUNNELSE,
          forbehold: 'Totalentreprenøren tar forbehold om å justere kravet.',
        },
        false,
        KJERNE_I_FORMAT_3
      )
    );
    const begrunnelsen = krav.find((a) => a.punkt === 'begrunnelse')!;
    const forbeholdet = krav.find((a) => a.punkt === 'forbehold')!;
    expect(begrunnelsen).not.toHaveProperty('ledetekst');
    expect(forbeholdet).not.toHaveProperty('ledetekst');
    expect(partensTekst(begrunnelsen)).toEqual({ partstekst: BEGRUNNELSE, ledetekst: null });
    expect(partensTekst(forbeholdet)).toEqual({
      partstekst: 'Totalentreprenøren tar forbehold om å justere kravet.',
      ledetekst: null,
    });
  });

  it('beskrivelsen av forholdet i en påberopelse uten punkter er et vanlig avsnitt', () => {
    const s = sak();
    const avsnitt = tekst(s.send('TE', PAABEROPELSE));
    expect(avsnitt[0].punkt).toBeUndefined();
    expect(partensTekst(avsnitt[0])).toBeNull();
    expect(deleneTilGjengivelse(avsnitt)).toEqual([avsnitt[0].laast, avsnitt[0].utdypning]);
  });
});
