/**
 * Henvisningen til et svar på forholdet byggherren har gitt utenfor løsningen (GR-U34 punkt 1 og
 * 6–7, OV-U45, GR-U43, D-10 i BF-08, #1306, #3141). Svarer byggherren på vederlag eller frist mens
 * gjeldende versjon av påberopelsen er ubesvart, gir et dokument i kommandoen henvisningen i punkt
 * 6. Uten dokumentet har brevet forbeholdet i punkt 3.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { lesJournal } from '../format/leser.ts';
import { KJERNE } from '../versjon.ts';
import {
  FORBEHOLDET,
  FORBEHOLD_FOR,
  INNLEDNING_VEDERLAG,
  PAABEROPELSE,
  VEDERLAG_DELVIS,
  laast,
  sakMedKrav,
  svar,
  tilbud,
  type Data,
} from './brevsak.ts';

type Sak = ReturnType<typeof sakMedKrav>;

const vederlag = (s: Sak) =>
  svar('vederlag', s.krav('vederlag'), VEDERLAG_DELVIS[0], VEDERLAG_DELVIS[1]);
const forhold = (s: Sak, resultat: string) =>
  svar('forhold', s.krav('forhold'), { resultat, grunnlag_varslet_i_tide: true });
/** `null` er et brev uten henvisningen. */
const brev = (s: Sak, svart: unknown) => ({
  type: 'brev',
  svar: [vederlag(s)],
  ...(svart === null ? {} : { svart_utenfor_loesningen: svart }),
});
/** GR-U34 punkt 6 med GR-U33, med påberopelsen i brev 1 og dokumentet byggherren viser til. */
const henvisningen = (
  dokumentet: string,
  paaberopelsen = 'brev K201-KOE-017-01 av 2. oktober 2026'
) =>
  `For byggherrens standpunkt til totalentreprenørens påberopelse av irregulær endring i ${paaberopelsen} vises det til ${dokumentet}. Standpunktene ovenfor gjelder under forutsetning av at forholdet gir grunnlag for kravet. Henvisningen og forbeholdet endrer ikke byggherrens tidligere meddelte standpunkt til forholdet.`;
const EPOSTEN = {
  dokumenttype: 'e_post',
  dato: '2026-09-28',
  identifikasjon: 'Svar fra prosjektleder',
};
/** Utsagnene i det siste brevet i journalen. */
const utsagnene = (s: Sak) => {
  const h = lesJournal(s.journal, KJERNE.leserformat).at(-1)!;
  return h.art === 'dokument' ? h.dokument.utsagn : [];
};
/** Byggherren legger til korrespondanse sendt utenfor løsningen (OV-U4). */
const korrespondanse = (s: Sak, part: 'BH' | 'TE') =>
  s.send(part, {
    type: 'registrert_brev',
    sendt: '2026-09-28',
    korrespondansetype: 'e_post',
    beskrivelse: 'Svar om forholdet',
    dokumentasjon: [randomUUID()],
  }).event_id;

describe('forbeholdet og når henvisningen kan stå (GR-U34 punkt 1 og 3, GR-U43)', () => {
  it('svaret på vederlaget mens forholdet er ubesvart godtas uten henvisning, med forbeholdet i forhåndsvisningen', () => {
    const s = sakMedKrav();
    expect(s.avvist('BH', brev(s, null))).toBeNull();
    expect(s.vis('BH', brev(s, null))?.at(-1)).toBe(`3. Forbehold\n\n${FORBEHOLDET}`);
  });

  it('«nei» er ikke lenger en verdi i kommandoen (GR-U43)', () => {
    const s = sakMedKrav();
    expect(s.avvist('BH', brev(s, false))).toBe('UGYLDIG_FORM');
  });

  it('uten henvisning har brevet forbeholdet i punkt 3 og lagrer ingen henvisning', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', brev(s, null));
    expect(laast(rad)).toEqual([
      INNLEDNING_VEDERLAG,
      expect.any(String),
      // LV-U97 punkt 1: tabellen over beløpene står foran forbeholdet.
      expect.stringMatching(/^2\. Beløpene\n/),
      `3. Forbehold\n\n${FORBEHOLDET}`,
    ]);
    expect(utsagnene(s)).toEqual([]);
  });

  it('svaret avvises når forholdet er besvart i et tidligere brev', () => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [forhold(s, 'godkjent')] });
    expect(s.avvist('BH', brev(s, EPOSTEN))).toBe('INGEN_SPOERSMAAL_OM_SVAR_UTENFOR_LOESNINGEN');
    expect(s.avvist('BH', brev(s, null)), 'kontrollsak: uten feltet').toBeNull();
  });

  it('svaret avvises når brevet svarer på forholdet (GR-U34 punkt 2)', () => {
    const s = sakMedKrav();
    expect(
      s.avvist('BH', {
        type: 'brev',
        svar: [forhold(s, 'godkjent'), vederlag(s)],
        svart_utenfor_loesningen: EPOSTEN,
      })
    ).toBe('INGEN_SPOERSMAAL_OM_SVAR_UTENFOR_LOESNINGEN');
  });

  it('svaret avvises når forholdet er avklart ved frafall (GR-U23)', () => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [forhold(s, 'paalegg_frafalt')] });
    s.send('TE', PAABEROPELSE);
    expect(s.avvist('BH', brev(s, EPOSTEN))).toBe('INGEN_SPOERSMAAL_OM_SVAR_UTENFOR_LOESNINGEN');
  });

  it('et svar lagt til har ikke henvisningen, fordi det ikke har noen brevtekst (OV-U80)', () => {
    const s = sakMedKrav();
    expect(
      s.avvisning('BH', {
        ...brev(s, EPOSTEN),
        sendt: '2026-10-05',
        korrespondansetype: 'brev',
        dokumentasjon: [randomUUID()],
      })
    ).toMatchObject({
      regel: 'UGYLDIG_FORM',
      melding: expect.stringContaining(
        '$.svart_utenfor_loesningen: en registrering har ikke feltet'
      ),
    });
  });
});

describe('henvisningen til svaret utenfor løsningen (GR-U34 punkt 6–7, D-10 i BF-08)', () => {
  it('dokumenttypen, datoen og identifikasjonen gir henvisningssetningen i punktet «Forbehold»', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', brev(s, EPOSTEN));
    expect(laast(rad).slice(-2)).toEqual([
      `3. Forbehold\n\n${henvisningen('byggherrens e-post av 28. september 2026')}`,
      FORBEHOLD_FOR.vederlag,
    ]);
    expect(utsagnene(s)).toEqual([
      {
        id: expect.any(String),
        art: 'henvisning_til_svar',
        gjelder: s.krav('forhold'),
        ...EPOSTEN,
      },
    ]);
  });

  it('annet dokument omtales som byggherrens dokument (GR-U34 punkt 6)', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', brev(s, { ...EPOSTEN, dokumenttype: 'annet_dokument' }));
    expect(laast(rad).slice(-2)).toEqual([
      `3. Forbehold\n\n${henvisningen('byggherrens dokument av 28. september 2026')}`,
      FORBEHOLD_FOR.vederlag,
    ]);
  });

  it('en registrert korrespondanse fra byggherren omtales med typen og datoen den ble sendt (LV-U42)', () => {
    const s = sakMedKrav();
    const id = korrespondanse(s, 'BH');
    const rad = s.send('BH', brev(s, { korrespondanse: id }));
    expect(laast(rad).slice(-2)).toEqual([
      `3. Forbehold\n\n${henvisningen('byggherrens e-post av 28. september 2026')}`,
      FORBEHOLD_FOR.vederlag,
    ]);
    expect(utsagnene(s)).toMatchObject([{ art: 'henvisning_til_svar', korrespondanse: id }]);
  });

  it('korrespondanse fra totalentreprenøren kan ikke være byggherrens svar', () => {
    const s = sakMedKrav();
    const id = korrespondanse(s, 'TE');
    expect(s.avvist('BH', brev(s, { korrespondanse: id }))).toBe('INGEN_KORRESPONDANSE');
    expect(s.avvist('BH', brev(s, { korrespondanse: 'finnes-ikke' }))).toBe('INGEN_KORRESPONDANSE');
  });

  it('en identifikasjon med bare blanktegn avvises (GR-U34 punkt 6)', () => {
    const s = sakMedKrav();
    expect(s.avvist('BH', brev(s, { ...EPOSTEN, identifikasjon: '  ' }))).toBe('UGYLDIG_FORM');
  });

  it('en dato etter brevet avvises', () => {
    const s = sakMedKrav();
    expect(s.avvist('BH', brev(s, { ...EPOSTEN, dato: '2027-01-01' }))).toBe('UGYLDIG_DATO');
    expect(s.avvist('BH', brev(s, { ...EPOSTEN, dato: '2026-02-30' }))).toBe('UGYLDIG_DATO');
  });

  it('henvisningen gir ikke noe svar på forholdet, og vederlaget er fortsatt betinget (punkt 7 og 9)', () => {
    const s = sakMedKrav();
    s.send('BH', brev(s, EPOSTEN));
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(u.spor.forhold.gjeldendeSvar).toBeNull();
    expect(u.spor.forhold.svar).toEqual([]);
  });

  it('henvisningen følger ikke med en ny versjon av påberopelsen: det neste svaret har forbeholdet uten den (punkt 7)', () => {
    const s = sakMedKrav();
    s.send('BH', brev(s, EPOSTEN));
    s.send('TE', PAABEROPELSE); // Brev 5: forholdet i versjon 2.
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    expect(s.vis('BH', brev(s, null))?.at(-1)).toBe(`3. Forbehold\n\n${FORBEHOLDET}`);
    const rad = s.send('BH', brev(s, EPOSTEN));
    expect(laast(rad).slice(-2)).toEqual([
      `3. Forbehold\n\n${henvisningen('byggherrens e-post av 28. september 2026', 'brev K201-KOE-017-05 av 6. oktober 2026')}`,
      FORBEHOLD_FOR.vederlag,
    ]);
    expect(utsagnene(s)).toMatchObject([{ gjelder: s.krav('forhold') }]);
  });

  it('en revisjon av vederlagssvaret mens forholdet er ubesvart kan også ha henvisningen', () => {
    const s = sakMedKrav();
    s.send('BH', brev(s, null));
    const revisjon = (svart: unknown) => ({
      type: 'revisjon',
      erstatter: s.u().spor.vederlag.gjeldendeSvar!.id,
      svar: vederlag(s),
      ...(svart === null ? {} : { svart_utenfor_loesningen: svart }),
    });
    expect(s.vis('BH', revisjon(null))?.at(-1)).toBe(`3. Forbehold\n\n${FORBEHOLDET}`);
    const rad = s.send('BH', revisjon(EPOSTEN));
    expect(laast(rad).slice(-2)).toEqual([
      `3. Forbehold\n\n${henvisningen('byggherrens e-post av 28. september 2026')}`,
      FORBEHOLD_FOR.vederlag,
    ]);
  });
});

describe('leseren og utledningen av henvisningen (MM-U2)', () => {
  /** Det siste brevet med henvisningen, endret med `endre`, som en rad skrevet utenfor kommandoene. */
  const medEndretHenvisning = (endre: (henvisning: Data, data: Data) => void) => {
    const s = sakMedKrav();
    const rad = s.send('BH', brev(s, EPOSTEN));
    s.journal.pop();
    const data = structuredClone(rad.data) as Data;
    endre((data.utsagn as Data[])[0], data);
    s.journal.push({ ...rad, data });
    return s.u();
  };

  it('kontrollsak: brevet med henvisningen forstås', () => {
    expect(medEndretHenvisning(() => {}).forstaatt).toBe(true);
  });

  it('en henvisning som gjelder noe annet enn en påberopelse, gjør saken ikke forstått', () => {
    const u = medEndretHenvisning((h, data) => {
      h.gjelder = (data.svar as Data[])[0].gjelder;
    });
    expect(u.forstaatt).toBe(false);
  });

  it('en henvisning i et brev uten svar på vederlag eller frist gjør saken ikke forstått', () => {
    const u = medEndretHenvisning((_, data) => {
      data.svar = [];
    });
    expect(u.forstaatt).toBe(false);
  });

  it('en henvisning som gjelder en annen versjon enn påberopelsen svaret regnes mot, gjør saken ikke forstått', () => {
    const s = sakMedKrav();
    const eldre = s.krav('forhold');
    s.send('TE', PAABEROPELSE);
    const rad = s.send('BH', brev(s, EPOSTEN));
    s.journal.pop();
    const data = structuredClone(rad.data) as Data;
    (data.utsagn as Data[])[0].gjelder = eldre;
    s.journal.push({ ...rad, data });
    expect(s.u().forstaatt).toBe(false);
  });

  it('en henvisning etter at påberopelsen er besvart, gjør saken ikke forstått', () => {
    const s = sakMedKrav();
    const rad = s.send('BH', brev(s, EPOSTEN));
    s.journal.pop();
    s.send('BH', { type: 'brev', svar: [forhold(s, 'godkjent')] });
    const svaret = s.journal.pop()!;
    s.journal.push({ ...svaret, versjon: rad.versjon }, { ...rad, versjon: svaret.versjon + 1 });
    expect(s.u().forstaatt).toBe(false);
  });

  it('en henvisning med både korrespondansen og dokumenttypen gjør saken ikke forstått', () => {
    const u = medEndretHenvisning((h) => {
      h.korrespondanse = 'korrespondanse';
    });
    expect(u.forstaatt).toBe(false);
  });
});
