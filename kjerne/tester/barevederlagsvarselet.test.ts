/**
 * Byggherrens svar bare på varselet når vederlagskravet selv er varselet etter punkt 34.1.2 eller
 * 34.1.3 (VS-U138). Radene IM-60 til IM-62 står i
 * `docs/vedtaksregister/vurdering-tabeller-innsigelsen-2026-12-23.md`. Svaret per kravpost etter
 * punkt 34.3.3 og 34.4 (VS-U96 punkt 38) prøves i `varselsvar.test.ts`.
 */

import { describe, expect, it } from 'vitest';
import { kravposterI } from '../spor/vederlag/format.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { sakenNaa } from '../utledning/rettingen.ts';
import {
  type Data,
  fastSum,
  KLAR_OVER,
  laast,
  PAABEROPELSE,
  sak,
  svar,
  vederlagskrav,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

const SVIKT = {
  ...PAABEROPELSE,
  innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
};
const SAERSKILT = {
  saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } },
};
const BREV_2 = 'brev 2 av 3. oktober 2026';
const IKKE_TATT_STILLING = 'Byggherren har ikke tatt stilling til';

/** Saken der det første kravet på 300 000 kr er det første varselet (IM-60). */
function medKravet({ paaberopelse = SVIKT as Data, saerskilt = false } = {}) {
  const s = sak();
  s.send('TE', paaberopelse);
  s.send('TE', vederlagskrav([fastSum('Pumping', 300000)], saerskilt ? SAERSKILT : {}));
  return s;
}
const nyVersjon = (s: Sak, beloep: number, saerskilt = false) => {
  const { id } = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0];
  s.send('TE', vederlagskrav([{ id, ...fastSum('Pumping', beloep) }], saerskilt ? SAERSKILT : {}));
};
const bareVarselet = (s: Sak, vurderinger: Data) => ({
  type: 'brev',
  svar: [{ ...svar('vederlag', s.krav('vederlag'), vurderinger, {}, null), bare_varselet: true }],
});
/** Byggherrens svar på kravet, som godkjenner hele beløpet. */
const godkjent = (s: Sak, beloep: number, iTide?: boolean) => {
  const { id } = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0];
  return {
    type: 'brev',
    svar: [
      svar(
        'vederlag',
        s.krav('vederlag'),
        {
          ...(iTide === undefined ? {} : { hovedkrav_varslet_i_tide: iTide }),
          kravposter: [
            { gjelder: id, aksepterer: true, vurdering: 'godkjent', godkjent_beloep: beloep },
          ],
        },
        iTide === false
          ? { resultat: 'avslaatt', godkjent_beloep: 0, subsidiaert_godkjent_beloep: beloep }
          : { resultat: 'godkjent', godkjent_beloep: beloep }
      ),
    ],
  };
};
describe('svaret bare på varselet etter punkt 34.1.2 når vederlagskravet er varselet (VS-U138)', () => {
  it('IM-60: svaret tas imot, og byggherren har ikke tatt stilling til beløpet', () => {
    const s = medKravet();
    const rad = s.send('BH', bareVarselet(s, { hovedkrav_varslet_i_tide: false }));
    const { gjeldendeSvar, svar: svarene, svarPaaVarsler } = s.u().spor.vederlag;
    expect(gjeldendeSvar, 'svaret er ikke et svar på kravet').toBeNull();
    expect([svarene.length, svarPaaVarsler.length]).toEqual([0, 1]);
    const [, varselet] = laast(rad);
    expect(varselet).toContain(
      `Byggherren svarer bare på varselet i totalentreprenørens krav om justering av vederlaget i ${BREV_2}. ${IKKE_TATT_STILLING} kravet.`
    );
    expect(varselet).toContain(
      'Byggherren gjør gjeldende at varselet kom for sent og at kravet på vederlagsjustering derfor er tapt.'
    );
    expect(rad.data.brevtittel).toMatch(/^Svar på varsel om vederlagsjustering /);
  });

  it('IM-61: innsigelsen står mot svaret på kravet, prinsipalt 0 kr og subsidiært det byggherren godkjenner', () => {
    const s = medKravet();
    const foerste = s.send('BH', bareVarselet(s, { hovedkrav_varslet_i_tide: false }));
    const krav = s.krav('vederlag');
    expect(innsigelseneFoer(sakenNaa(s.u()), 'vederlag', krav)).toEqual([
      { gjelder: krav, hjemmel: '34.1.2', dokument: foerste.event_id },
    ]);
    expect(
      s.avvisning('BH', godkjent(s, 300000)),
      'svaret må gjenta innsigelsen eller gi den opp'
    ).not.toBeNull();
    const rad = s.send('BH', godkjent(s, 300000, false));
    expect(laast(rad).join(' ')).toContain('jf. innsigelsen i brev 3 av 4. oktober 2026');
    expect(s.u().spor.vederlag.gjeldendeSvar).toMatchObject({
      utregning: { godkjent_beloep: 0, subsidiaert_godkjent_beloep: 300000 },
    });
  });

  it('er en tidligere kravversjon varselet, gjelder svaret den, og brevet viser til den', () => {
    const s = medKravet();
    const k1 = s.krav('vederlag');
    nyVersjon(s, 310000);
    const rad = s.send('BH', bareVarselet(s, { hovedkrav_varslet_i_tide: false }));
    expect(s.u().spor.vederlag.svarPaaVarsler[0].standpunkter).toMatchObject([
      { art: 'rettidighet', hjemmel: '34.1.2', gjelder: k1, iTide: false },
    ]);
    expect(laast(rad)[1]).toContain(
      `Byggherren svarer bare på varselet om vederlagsjustering, som ble gitt i ${BREV_2}. ${IKKE_TATT_STILLING} totalentreprenørens krav om justering av vederlaget i brev 3 av 4. oktober 2026.`
    );
  });

  it('kan ikke gis når saken gjelder en endring, der punkt 34.1.2 ikke krever varsel (VS-U96 punkt 32)', () => {
    const s = medKravet({ paaberopelse: PAABEROPELSE });
    expect(s.avvisning('BH', bareVarselet(s, { hovedkrav_varslet_i_tide: false }))?.regel).toBe(
      'INGEN_VARSEL'
    );
  });

  it('kan ikke gis når varselet er gitt i et eget brev før kravet, som byggherren svarer på der', () => {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    s.send('TE', vederlagskrav([fastSum('Pumping', 300000)]));
    expect(s.avvisning('BH', bareVarselet(s, { hovedkrav_varslet_i_tide: false }))?.regel).toBe(
      'INGEN_VARSEL'
    );
  });

  it('kan ikke gis etter at byggherren har svart på kravet (VS-U96 punkt 33)', () => {
    const s = medKravet();
    s.send('BH', godkjent(s, 300000, false));
    nyVersjon(s, 310000);
    expect(s.avvisning('BH', bareVarselet(s, { hovedkrav_varslet_i_tide: false }))?.regel).toBe(
      'KRAVET_ER_BESVART'
    );
  });

  it('erstattes av et nytt svar, som gir opp innsigelsen når det sier det (VS-U96 punkt 33)', () => {
    const s = medKravet();
    s.send('BH', bareVarselet(s, { hovedkrav_varslet_i_tide: false }));
    expect(s.avvisning('BH', bareVarselet(s, { hovedkrav_varslet_i_tide: false }))?.regel).toBe(
      'ALLEREDE_SVART'
    );
    const erstatter = s.u().spor.vederlag.svarPaaVarsler[0].id;
    s.send('BH', {
      type: 'revisjon',
      erstatter,
      svar: bareVarselet(s, { hovedkrav_varslet_i_tide: true }).svar[0],
    });
    expect(innsigelseneFoer(sakenNaa(s.u()), 'vederlag', s.krav('vederlag'))).toEqual([]);
  });

  it('sendes ikke når det bare sier at varselet kom i tide (VS-U110)', () => {
    const s = medKravet();
    expect(s.avvisning('BH', bareVarselet(s, { hovedkrav_varslet_i_tide: true }))?.regel).toBe(
      'INGEN_INNSIGELSE'
    );
  });

  it('sendes ikke uten et standpunkt', () => {
    const s = medKravet();
    expect(s.avvisning('BH', bareVarselet(s, {}))).not.toBeNull();
  });
});

describe('svaret bare på varselet etter punkt 34.1.3 når vederlagskravet er varselet (VS-U138)', () => {
  it('IM-62: svaret tas imot, og innsigelsen står mot svaret på kravet', () => {
    const s = medKravet({ saerskilt: true });
    const krav = s.krav('vederlag');
    const rad = s.send('BH', bareVarselet(s, { produktivitet_varslet_i_tide: false }));
    expect(laast(rad)[1]).toBe(
      `2 Varsel om særskilt vederlagsjustering\n\nByggherren svarer bare på varselet i totalentreprenørens krav om justering av vederlaget i ${BREV_2}. ${IKKE_TATT_STILLING} kravet.\n\nSærskilt varsel punkt\u00a034.1.3 tredje ledd Byggherren gjør gjeldende at det særskilte varselet kom for sent og at totalentreprenøren derfor har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet.`
    );
    expect(innsigelseneFoer(sakenNaa(s.u()), 'vederlag', krav)).toEqual([
      { gjelder: krav, hjemmel: '34.1.3', dokument: rad.event_id },
    ]);
  });

  it('kan ikke gis når kravet ikke har den særskilte posten', () => {
    const s = medKravet();
    expect(
      s.avvisning('BH', bareVarselet(s, { produktivitet_varslet_i_tide: false }))
    ).not.toBeNull();
  });

  it('kan også gis når saken gjelder en endring', () => {
    const s = medKravet({ paaberopelse: PAABEROPELSE, saerskilt: true });
    expect(s.avvisning('BH', bareVarselet(s, { produktivitet_varslet_i_tide: false }))).toBeNull();
  });

  it('tar stilling til begge varslene i samme svar, og innsigelsen etter punkt 34.1.3 er subsidiær', () => {
    const s = medKravet({ saerskilt: true });
    const rad = s.send(
      'BH',
      bareVarselet(s, { hovedkrav_varslet_i_tide: false, produktivitet_varslet_i_tide: false })
    );
    const deler = laast(rad);
    expect(rad.data.brevtittel).toMatch(/^Svar på varslene i krav om vederlagsjustering /);
    expect(deler[1]).toContain('kom for sent og at kravet på vederlagsjustering derfor er tapt');
    expect(deler[2]).toContain(
      'gjelder bare dersom innsigelsen om for sent varsel etter punkt\u00a034.1.2 annet ledd (del 2) ikke fører frem'
    );
    expect(deler[2]).toContain('at totalentreprenøren derfor uansett har tapt retten');
    const svaret = s.u().spor.vederlag.svarPaaVarsler.at(-1)!;
    expect(
      svaret.beslutningsgrunnlag.virkninger.map((v) => v.virkning),
      'saken har den i det samme laget som brevet'
    ).toEqual([1, 2]);
  });

  it('kan gis for den særskilte posten i en ny versjon etter at byggherren har svart på et krav uten den (VS-U96 punkt 33)', () => {
    const s = medKravet();
    s.send('BH', godkjent(s, 300000, true));
    nyVersjon(s, 300000, true);
    expect(s.avvisning('BH', bareVarselet(s, { produktivitet_varslet_i_tide: false }))).toBeNull();
    expect(
      s.avvisning('BH', bareVarselet(s, { hovedkrav_varslet_i_tide: false })),
      'byggherren har svart på vederlagskravet'
    ).not.toBeNull();
  });
});
