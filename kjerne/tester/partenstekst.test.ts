/**
 * V4 og V11 i brevform C: partens utdypning under et punkt står med ledeteksten «Begrunnelse»
 * når punktet har låst tekst. Overskriften «Begrunnelse» i kravet og ledeteksten i
 * punktet «Forbehold» (LV-U81) er ledeteksten der. Et element uten punkter har utdypningen som et
 * vanlig avsnitt. Ledeteksten fryses med punktet (LV-U100), og visningen (`Brev.svelte`) og
 * PDF-en (`deleneTilGjengivelse`) leser den frosne.
 * Prøvene bruker brev som gjelder fristen, fordi de har den ordinære formen. Partens tekst i
 * blanketten prøves i `blanketten.test.ts`. Saken i minnet er `sak()` i `brevsak.ts`.
 */

import { describe, expect, it } from 'vitest';
import { deleneTilGjengivelse, gjengi, gjengirTro } from '../frosset/brevtekst.ts';
import { partensTekst } from '../frosset/tekst.ts';
import {
  FRIST_FULLT,
  FRISTKRAV,
  PAABEROPELSE,
  VEDERLAG_DELVIS,
  sak,
  iOrdinaerForm,
  sakMedKrav,
  svar,
  tekst,
} from './brevsak.ts';

describe('partens tekst under et punkt (V4 og V11 i brevform C)', () => {
  it('begrunnelsen for byggherrens standpunkt i et punkt har ledeteksten «Begrunnelse»', () => {
    const s = sakMedKrav();
    const brev = iOrdinaerForm(() =>
      s.send('BH', {
        type: 'brev',
        svar: [
          {
            ...svar('vederlag', s.krav('vederlag'), ...VEDERLAG_DELVIS, null),
            utdypninger: { P1: 'Påslaget for rigg er regnet to ganger.' },
          },
          svar('frist', s.krav('frist'), ...FRIST_FULLT),
        ],
      })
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
      iOrdinaerForm(() =>
        s.send('BH', {
          type: 'brev',
          svar: [
            {
              ...svar('vederlag', s.krav('vederlag'), ...VEDERLAG_DELVIS, null),
              utdypninger: { P1: 'Påslaget for rigg er regnet to ganger.' },
            },
            svar('frist', s.krav('frist'), ...FRIST_FULLT),
          ],
        })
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
      iOrdinaerForm(() =>
        s.send('TE', {
          ...FRISTKRAV,
          forbehold: 'Totalentreprenøren tar forbehold om å justere kravet.',
        })
      )
    );
    const begrunnelsen = krav.find((a) => a.punkt === 'begrunnelse')!;
    const forbeholdet = krav.find((a) => a.punkt === 'forbehold')!;
    expect(begrunnelsen).not.toHaveProperty('ledetekst');
    expect(forbeholdet).not.toHaveProperty('ledetekst');
    expect(partensTekst(begrunnelsen)).toEqual({
      partstekst: FRISTKRAV.utdypning,
      ledetekst: null,
    });
    expect(partensTekst(forbeholdet)).toEqual({
      partstekst: 'Totalentreprenøren tar forbehold om å justere kravet.',
      ledetekst: null,
    });
  });

  it('utdypningen i et element uten punkter er et vanlig avsnitt', () => {
    const avsnitt = [{ gjelder: 'k', laast: 'Den låste teksten.', utdypning: 'Beskrivelsen.' }];
    expect(partensTekst(avsnitt[0]!)).toBeNull();
    expect(deleneTilGjengivelse(avsnitt)).toEqual(['Den låste teksten.', 'Beskrivelsen.']);
  });
});
