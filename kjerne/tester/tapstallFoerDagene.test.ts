/** VS-U146 nr. 15, VS-U163 nr. 6 og VS-U169. Ingen senere utfylling kan gjøre tallet gyldig. */
import { expect, it } from 'vitest';
import { fristskjema } from '../spor/frist/kommando.ts';
import { FRISTKRAV, svar } from './brevsak.ts';
import { svikt } from './omleggingsforloep.ts';

it.each([
  { grense: '14 krevd', vedTap: 15, begrenset: false },
  { grense: '8 etter punkt 33.6.1', vedTap: 9, begrenset: true },
])(
  '$vedTap ved tap er for mye mot $grense også før BH har oppgitt de øvrige dagene',
  ({ vedTap, begrenset }) => {
    const s = svikt();
    const rad = s.send('TE', {
      ...FRISTKRAV,
      innhold: { frister: [{ navn: 'Overtakelse', dager: 14 }] },
    });
    const id = (rad.data.krav as { frister: { id: string }[] }[])[0]!.frister[0]!.id;
    const lagSvar = (tall: number, dager?: number) => ({
      ...svar(
        'frist',
        s.krav('frist'),
        {
          frist_varsel_ok: false,
          vilkar_oppfylt: true,
          spesifisert_krav_ok: !begrenset,
          frister: [
            {
              hvis_tapt: tall,
              ...(begrenset && { dager_maatte_forstaa: 8 }),
              ...(dager !== undefined && { dager }),
            },
          ],
        },
        { frister: [{ gjelder: id, resultat: 'delvis_godkjent', godkjent_dager: 4 }] }
      ),
      spor: 'frist' as const,
    });
    const felt = { spoersmaal: 'hvis_tapt', gjelder: id };
    const u = s.u();
    const utkast = fristskjema(lagSvar(vedTap), u);
    expect(utkast.valgfri).toContainEqual(felt);
    expect(utkast.ubesvart).toEqual([{ spoersmaal: 'dager', gjelder: id }]);
    expect.soft(utkast.ugyldig).toContainEqual(felt);
    expect(fristskjema(lagSvar(4), u).ugyldig).toEqual([]);
    const foer = structuredClone(s.journal);
    const brev = (tall: number) => ({ type: 'brev', svar: [lagSvar(tall, 14)] });
    expect(fristskjema(lagSvar(vedTap, 14), u).ugyldig).toContainEqual(felt);
    expect(s.avvisning('BH', brev(vedTap))).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringMatching(/hvis_tapt.*flere/),
    });
    expect(s.journal).toEqual(foer);
    s.send('BH', brev(4));
    expect(s.u().spor.frist.gjeldendeSvar?.utregning.frister).toMatchObject([
      { gjelder: id, godkjent_dager: 4 },
    ]);
  }
);
