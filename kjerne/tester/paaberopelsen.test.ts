/**
 * Datoen i påberopelsen, når det er et pålegg og når det ikke er det (VS-U146 punkt 17 og V1), rettingen
 * av den (MM-U59 punkt 10 og MM-U68), og brevet med en ny versjon (LV-U119 og endringen av LV-U56 i
 * VS-U146). Kilden er hva brevet skal si. Ordlyden er et arbeidsvalg, og testene fastholder den.
 */

import { describe, expect, it } from 'vitest';
import { KATEGORIER, type Hovedkategori } from '../format/koder.ts';
import type { Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, KLAR_OVER, laast, MOTTATT, PAABEROPELSE, sak, svar } from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

const FORHOLDENE = Object.entries(KATEGORIER).flatMap(([h, under]) =>
  under.map((u) => ({ hovedkategori: h as Hovedkategori, underkategori: u as string }))
);
const ENDRINGENE = FORHOLDENE.filter(
  (f) => f.hovedkategori === 'endring' && f.underkategori !== 'endringsordre'
);
const RISIKOENE = FORHOLDENE.filter((f) => f.hovedkategori !== 'endring');
const EO = { hovedkategori: 'endring', underkategori: 'endringsordre', endringsordre: 'EO-3' };
const GEBYR = { hovedkategori: 'endring', underkategori: 'gebyrer_og_avgifter' };
const PAALEGG = { hovedkategori: 'endring', underkategori: 'irregulaer_endring' };
const SVIKT = { hovedkategori: 'svikt', underkategori: 'medvirkning' };

const paaberop = (innhold: Data): Data => ({ ...PAABEROPELSE, innhold });
const tekst = (rad: Journalrad) => laast(rad).join('\n').replaceAll('\u00a0', ' ');

function paaberopt(innhold: Data): Sak {
  const s = sak();
  s.send('TE', paaberop(innhold));
  return s;
}
const korriger = (s: Sak, dato: Data): Data => ({
  type: 'korrigering',
  gjelder: s.u().datoopplysninger.at(-1)!.id,
  ...dato,
});

describe('datoen i påberopelsen (VS-U146 punkt 17)', () => {
  it.each(ENDRINGENE)(
    '$underkategori uten et pålegg har datoen forholdet ble kjent, og brevet nevner ikke noe pålegg',
    (forholdet) => {
      const s = sak();
      const brevet = tekst(s.send('TE', paaberop({ ...forholdet, ...KLAR_OVER })));
      expect(brevet).toContain('Totalentreprenøren ble klar over forholdet 25. september 2026');
      expect(brevet).toContain(
        'Totalentreprenøren påberoper seg at forholdet innebærer en endring, og krever'
      );
      expect(brevet).toContain('Brevet er varsel etter NS 8407 punkt 32.2.');
      expect(brevet).not.toMatch(/pålegg/i);
    }
  );

  it.each(ENDRINGENE)('$underkategori med et pålegg har datoen det ble mottatt', (forholdet) => {
    const s = sak();
    const brevet = tekst(s.send('TE', paaberop({ ...forholdet, ...MOTTATT })));
    expect(brevet).toContain('Pålegget ble mottatt 25. september 2026');
    expect(brevet).not.toContain('ble klar over');
  });

  it.each(ENDRINGENE)('$underkategori avvises med begge datoene og uten en dato', (forholdet) => {
    const s = sak();
    expect(s.avvist('TE', paaberop({ ...forholdet, ...MOTTATT, ...KLAR_OVER }))).toBe(
      'UGYLDIG_FORM'
    );
    expect(s.avvist('TE', paaberop(forholdet))).toBe('UGYLDIG_FORM');
  });

  it('godtar en endringsordre uten dato, og avviser den med en av datoene', () => {
    const s = sak();
    expect(s.avvist('TE', paaberop(EO))).toBeNull();
    expect(s.avvist('TE', paaberop({ ...EO, ...MOTTATT }))).toBe('UGYLDIG_FORM');
    expect(s.avvist('TE', paaberop({ ...EO, ...KLAR_OVER }))).toBe('UGYLDIG_FORM');
  });

  it.each(RISIKOENE)('$underkategori har bare datoen forholdet ble kjent (VS-U26)', (forholdet) => {
    const s = sak();
    expect(s.avvist('TE', paaberop({ ...forholdet, ...KLAR_OVER }))).toBeNull();
    expect(s.avvist('TE', paaberop({ ...forholdet, ...MOTTATT }))).toBe('UGYLDIG_FORM');
  });

  it('avviser datoen forholdet ble kjent når den er etter brevet, og godtar brevets dag', () => {
    const s = sak();
    const den = (dato: string) => paaberop({ ...GEBYR, klar_over_forholdet: dato });
    expect(s.avvist('TE', den('2026-10-03'))).toBe('DATO_ETTER_BREVET');
    expect(s.avvist('TE', den('2026-10-02'))).toBeNull();
  });

  it('leser en rad med begge datoene som en sak kjernen ikke forstår', () => {
    const s = paaberopt({ ...GEBYR, ...KLAR_OVER });
    const krav = s.journal[1]!.data.krav as { innhold?: Data }[];
    Object.assign(krav[0]!.innhold ?? krav[0]!, MOTTATT);
    expect(s.u().begrensninger).not.toEqual([]);
  });
});

describe('feil type dato (VS-U146 punkt 17 og MM-U59 punkt 10)', () => {
  it('rettes i korrigeringen fra pålegget til forholdet, og tilbake', () => {
    const s = paaberopt({ ...GEBYR, ...MOTTATT });
    expect(tekst(s.send('TE', korriger(s, KLAR_OVER)))).toBe(
      'Totalentreprenøren oppgir nå at totalentreprenøren ble klar over forholdet 25. september 2026. I brev K201-KOE-017-01 av 2. oktober 2026 oppga totalentreprenøren at pålegget ble mottatt 25. september 2026.'
    );
    expect(s.u().datoopplysninger.at(-1)).toMatchObject({
      felt: 'klar_over_forholdet',
      dato: '2026-09-25',
      korrigering: true,
    });
    expect(tekst(s.send('TE', korriger(s, { paalegg_mottatt: '2026-09-24' })))).toBe(
      'Totalentreprenøren oppgir nå at pålegget ble mottatt 24. september 2026. I brev K201-KOE-017-02 av 3. oktober 2026 oppga totalentreprenøren at totalentreprenøren ble klar over forholdet 25. september 2026.'
    );
  });

  it('rettes ikke i en ny versjon, som gjengir den siste opplysningen', () => {
    const s = paaberopt({ ...GEBYR, ...MOTTATT });
    const medPaalegg = paaberop({ ...GEBYR, ...MOTTATT });
    const utenPaalegg = paaberop({ ...GEBYR, ...KLAR_OVER });
    expect(s.avvisning('TE', utenPaalegg)).toEqual({
      regel: 'DATOEN_KAN_IKKE_ENDRES',
      melding:
        'En oppdatert påberopelse kan ikke endre hva datoen gjelder. Totalentreprenøren har sist oppgitt at pålegget ble mottatt 25. september 2026. Datoen korrigeres i et eget brev.',
    });
    expect(s.avvist('TE', medPaalegg)).toBeNull();
    s.send('TE', korriger(s, KLAR_OVER));
    expect(s.avvist('TE', medPaalegg)).toBe('DATOEN_KAN_IKKE_ENDRES');
    expect(tekst(s.send('TE', utenPaalegg))).toContain(
      'Totalentreprenøren ble klar over forholdet 25. september 2026. Totalentreprenøren oppga tidligere at pålegget ble mottatt 25. september 2026 i brev 1 av 2. oktober 2026.'
    );
  });

  it('avviser den samme datoen av samme type, og en type forholdet ikke har', () => {
    const s = paaberopt({ ...SVIKT, ...KLAR_OVER });
    expect(s.avvist('TE', korriger(s, KLAR_OVER))).toBe('DATOEN_ER_UENDRET');
    expect(s.avvist('TE', korriger(s, MOTTATT))).toBe('UGYLDIG_KORRIGERING');
    expect(s.avvist('TE', korriger(s, { klar_over_forholdet: '2026-09-24' }))).toBeNull();
  });

  it('avvises når påberopelsen er trukket, og godtas når avslaget er godtatt (MM-U68)', () => {
    const trukket = paaberopt({ ...GEBYR, ...MOTTATT });
    const rettingen = korriger(trukket, KLAR_OVER);
    trukket.send('TE', { type: 'trekk', spor: 'forhold' });
    expect(trukket.avvist('TE', rettingen)).toBe('KRAV_TRUKKET');

    const godtatt = paaberopt({ ...GEBYR, ...MOTTATT });
    const svaret = svar('forhold', godtatt.krav('forhold'), {
      resultat: 'avslaatt',
      grunnlag_varslet_i_tide: true,
    });
    godtatt.send('BH', { type: 'brev', svar: [svaret] });
    godtatt.send('TE', {
      type: 'aksept',
      spor: 'forhold',
      svar: godtatt.u().spor.forhold.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(godtatt.avvist('TE', korriger(godtatt, KLAR_OVER))).toBeNull();
  });
});

describe('brevet med en ny versjon (LV-U119 og endringen av LV-U56)', () => {
  it('nevner brevet med den forrige versjonen og varselet den bygger på', () => {
    const s = paaberopt({ ...PAALEGG, ...MOTTATT });
    s.send('TE', paaberop({ ...PAALEGG, ...MOTTATT }));
    const brevet = tekst(s.send('TE', paaberop({ ...PAALEGG, ...MOTTATT })));
    expect(brevet).toContain('Ny versjon av påberopelsen i brev 2 av 3. oktober 2026.');
    expect(brevet).toContain(
      'Påberopelsen bygger på varselet etter punkt 32.2 i brev 1 av 2. oktober 2026.'
    );
    expect(brevet).not.toContain('erstatter');
    expect(brevet).not.toContain('Brevet er varsel');
  });

  it('nevner ikke noe varsel når forholdet ikke trenger det, og ikke noe av det i den første', () => {
    const s = sak();
    const foerste = tekst(s.send('TE', paaberop({ ...SVIKT, ...KLAR_OVER })));
    expect(foerste).not.toContain('Ny versjon');
    const ny = tekst(s.send('TE', paaberop({ ...SVIKT, ...KLAR_OVER })));
    expect(ny).toContain('Ny versjon av påberopelsen i brev 1 av 2. oktober 2026.');
    expect(ny).not.toContain('punkt 32.2');
  });
});

describe('byggherrens svar når det ikke er noe pålegg (V1)', () => {
  const svarene = (s: Sak) => {
    const krav = s.krav('forhold');
    const enig = tekst(
      s.send('BH', {
        type: 'brev',
        svar: [svar('forhold', krav, { resultat: 'godkjent', grunnlag_varslet_i_tide: false })],
      })
    );
    const ordren = tekst(
      s.send('BH', {
        type: 'revisjon',
        erstatter: s.u().spor.forhold.gjeldendeSvar!.id,
        svar: svar('forhold', krav, { resultat: 'godkjent', grunnlag_varslet_i_tide: true }),
      })
    );
    return { enig, ordren };
  };

  it.each([
    ['uten et pålegg', KLAR_OVER, null, 'forholdet'],
    ['med et pålegg', MOTTATT, null, 'pålegget'],
    ['med pålegget rettet til forholdet', MOTTATT, KLAR_OVER, 'forholdet'],
  ])('omtaler %s det riktige', (_, dato, rettet, det) => {
    const s = paaberopt({ ...GEBYR, ...dato });
    if (rettet) s.send('TE', korriger(s, rettet));
    const { enig, ordren } = svarene(s);
    expect(enig).toContain(`Byggherren er enig i at ${det} innebærer en endring.`);
    expect(ordren).toContain(
      `endringen utføres slik ${det} er beskrevet i totalentreprenørens krav`
    );
  });
});
