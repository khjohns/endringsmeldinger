/**
 * Det korte brevet der totalentreprenøren bytter varselet påberopelsen bygger på, eller retter datoen for
 * det (VS-U146 punkt 7, 11, 17 og 20). Ordlyden er et arbeidsvalg, og testene fastholder den.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { tilbudte } from '../kommandoer/handlinger.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { varsleneEtterDato } from '../spor/forhold/utledning.ts';
import type { Journalrad } from '../typer.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { datoeneVedVarselet } from '../utledning/varselsdatoene.ts';
import { visning } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  type Data,
  inngaarIEndringsordre,
  KLAR_OVER,
  laast,
  PAABEROPELSE,
  sak,
  svar,
  TREKKET,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;
interface Lagt {
  dokument: string;
  varsel: string;
}

const tekst = (rad: Journalrad) => laast(rad).join('\n').replaceAll('\u00a0', ' ');

function leggTil(s: Sak, rest: Data = {}, punkt: Data = {}): Lagt {
  const rad = s.send('TE', {
    type: 'registrert_brev',
    innhold: [{ avsender: 'TE', art: 'varsel', spor: 'forhold', hjemmel: '32.2', ...punkt }],
    sendt: '2026-09-20',
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
    ...rest,
  });
  const [p] = rad.data.innhold as { id: string; varsel_id?: string }[];
  return { dokument: rad.event_id, varsel: p!.varsel_id ?? p!.id };
}
const den = (d: Lagt, dato = '2026-09-20') => ({ ...d, dato });

const varslene = (s: Sak) => {
  const u = s.u();
  return varsleneEtterDato(u, u.spor.forhold.gjeldendeKrav);
};
const varselet = (s: Sak) => varslene(s)[0]!.id;
const bytt = (fra: string, ...til: unknown[]): Data => ({ type: 'bytte_av_varsel', fra, til });
const rett = (varsel: string, til: string): Data => ({
  type: 'retting_av_varseldato',
  varsel,
  til,
});

const AVSLAG = { resultat: 'avslaatt', grunnlag_varslet_i_tide: true };
const INNSIGELSE = { resultat: 'godkjent', grunnlag_varslet_i_tide: false };
const besvar = (s: Sak, vurderinger: Data): Journalrad => {
  const { gjeldendeKrav, gjeldendeSvar } = s.u().spor.forhold;
  const svaret = svar('forhold', gjeldendeKrav!.id, vurderinger);
  return s.send(
    'BH',
    gjeldendeSvar
      ? { type: 'revisjon', erstatter: gjeldendeSvar.id, svar: svaret }
      : { type: 'brev', svar: [svaret] }
  );
};
const aksepten = (s: Sak): Data => ({
  type: 'aksept',
  spor: 'forhold',
  svar: s.u().spor.forhold.sisteSvar!.id,
  regelversjon: KJERNE.regler.versjon,
});
const etikettene = (s: Sak) =>
  visning(s.u(), KJERNE.regler).spor.forhold.etiketter.filter((e) => e.endsWith('_etter_svaret'));

/** Påberopelsen er varselet selv, og et brev fra før er lagt til. */
function medDokumentet(): { s: Sak; d: Lagt } {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  return { s, d: leggTil(s) };
}
/** Påberopelsen bygger på varselet i et dokument. */
function byggetPaaDokumentet(): { s: Sak; d: Lagt } {
  const s = sak();
  const d = leggTil(s);
  s.send('TE', { ...PAABEROPELSE, varsler: [den(d)] });
  return { s, d };
}

describe('bytte av varsel (VS-U146 punkt 11)', () => {
  it('påberopelsen bygger på det nye varselet, og er ikke sendt på nytt', () => {
    const { s, d } = medDokumentet();
    const [krav, fra] = [s.krav('forhold'), varselet(s)];
    const rad = s.send('TE', bytt(fra, den(d)));
    expect(rad.data.utsagn).toEqual([
      {
        id: expect.any(String),
        art: 'bytte_av_varsel',
        poster: [krav],
        fra,
        til: [
          {
            id: d.varsel,
            hjemmel: '32.2',
            henvisning: { dokument: d.dokument, dato: '2026-09-20' },
          },
        ],
      },
    ]);
    expect(varslene(s).map((v) => v.id)).toEqual([d.varsel]);
    expect(s.u().spor.forhold.krav.map((k) => k.id)).toEqual([krav]);
    expect(datoeneVedVarselet(s.u(), '32.2').varselet).toEqual({
      id: d.varsel,
      dokument: d.dokument,
      dato: '2026-09-20',
    });
  });

  it('brevet sier hva varselet er byttet til og fra', () => {
    const { s, d } = medDokumentet();
    const fra = varselet(s);
    const brevet = s.send('TE', { ...bytt(fra, den(d)), utdypning: 'Vi viste til feil brev.' });
    expect(tekst(brevet)).toBe(
      'Totalentreprenøren viser nå til totalentreprenørens brev av 20. september 2026 som varsel etter punkt 32.2 for påberopelsen i brev K201-KOE-017-01 av 2. oktober 2026. Tidligere var påberopelsen selv varselet.'
    );
    expect(JSON.stringify(brevet.data.brevtekst)).toContain('Vi viste til feil brev.');
    expect(String(brevet.data.brevtittel).replaceAll('\u00a0', ' ')).toBe(
      'Bytte av varselet etter punkt 32.2 i sak KOE-17'
    );
    expect(tekst(s.send('TE', bytt(d.varsel, { varsel: s.krav('forhold') })))).toContain(
      'Tidligere viste totalentreprenøren til totalentreprenørens brev av 20. september 2026.'
    );
    expect(varselet(s), 'påberopelsen er igjen varselet').toBe(fra);
  });

  it('ett varsel kan byttes med to', () => {
    const { s, d } = medDokumentet();
    const annet = leggTil(s);
    const brevet = s.send('TE', bytt(varselet(s), den(d), den(annet, '2026-09-22')));
    expect(tekst(brevet)).toContain(
      'viser nå til totalentreprenørens brev av 20. september 2026 og totalentreprenørens brev av 22. september 2026 som varsel'
    );
    expect(varslene(s).map((v) => v.id)).toEqual([d.varsel, annet.varsel]);
    expect(s.avvist('TE', bytt(d.varsel, den(annet, '2026-09-22')))).toBe('SAMME_VARSEL');
    expect(s.avvist('TE', bytt(d.varsel, { varsel: s.krav('forhold') }))).toBeNull();
  });

  it('avviser det samme varselet, og godtar et annet', () => {
    const { s, d } = byggetPaaDokumentet();
    expect(s.avvist('TE', bytt(d.varsel, den(d)))).toBe('SAMME_VARSEL');
    expect(s.avvist('TE', bytt(d.varsel, { varsel: d.varsel }))).toBe('SAMME_VARSEL');
    expect(s.avvist('TE', bytt(d.varsel, den(leggTil(s))))).toBeNull();
  });

  it('avviser et varsel påberopelsen ikke bygger på, og et som ikke er fra totalentreprenøren', () => {
    const { s, d } = medDokumentet();
    const fraByggherren = leggTil(s, {}, { avsender: 'BH' });
    const fra = varselet(s);
    expect(s.avvist('TE', bytt(d.varsel, den(d)))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', bytt(fra, den(fraByggherren)))).toBe('UKJENT_VARSEL');
    expect(s.avvist('BH', bytt(fra, den(d)))).toBe('FEIL_PART');
    expect(s.avvist('TE', bytt(fra, 'paaberopelsen'))).toBe('UGYLDIG_FORM');
    expect(s.avvist('TE', bytt(fra))).toBe('UGYLDIG_FORM');
    expect(s.avvist('TE', bytt(fra, den(d)))).toBeNull();
    s.send('TE', bytt(fra, den(d)));
    expect(s.avvist('TE', bytt(fra, den(d))), 'varselet er alt byttet bort').toBe('UKJENT_VARSEL');
  });

  it('avviser et varsel sendt etter påberopelsen, og godtar et fra samme dag (VS-U146 punkt 17)', () => {
    const { s, d } = medDokumentet();
    const senere = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    const [{ id }] = senere.data.utsagn as [{ id: string }];
    const fra = varselet(s);
    expect(s.avvisning('TE', bytt(fra, den(d, '2026-10-03')))).toEqual({
      regel: 'VARSEL_ETTER_KRAVET',
      melding:
        'Varselet kan ikke være sendt 3. oktober 2026, etter påberopelsen som bygger på det, 2. oktober 2026.',
    });
    expect(s.avvist('TE', bytt(fra, { varsel: id }))).toBe('VARSEL_ETTER_KRAVET');
    expect(s.avvist('TE', bytt(fra, den(d, '2026-10-02')))).toBeNull();
    expect(s.avvist('TE', bytt(fra, den(d, '2026-02-30')))).toBe('UGYLDIG_FORM');
  });

  it('avvises før påberopelsen er sendt, og når forholdet ikke krever et varsel', () => {
    const s = sak();
    const d = leggTil(s);
    expect(s.avvist('TE', bytt('ingen', den(d)))).toBe('PAABEROPELSE_IKKE_SENDT');
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    expect(s.avvist('TE', bytt(s.krav('forhold'), den(d)))).toBe('UKJENT_VARSEL');
  });

  it('en ny versjon av påberopelsen kan bygge på varselet som er byttet inn', () => {
    const { s, d } = medDokumentet();
    s.send('TE', bytt(varselet(s), den(d)));
    s.send('TE', { ...PAABEROPELSE, varsler: [{ varsel: d.varsel }] });
    expect(varslene(s).map((v) => v.id)).toEqual([d.varsel]);
  });
});

describe('svaret når varselet er byttet eller datoen rettet etterpå (VS-U146 punkt 11)', () => {
  it('står og gjelder det gamle varselet, er merket, og kan godtas', () => {
    const { s, d } = medDokumentet();
    const fra = varselet(s);
    besvar(s, INNSIGELSE);
    const svaret = s.u().spor.forhold.gjeldendeSvar!;
    expect(etikettene(s)).toEqual([]);
    s.send('TE', bytt(fra, den(d)));
    const u = s.u();
    expect(u.begrensninger).toEqual([]);
    expect(u.spor.forhold.gjeldendeSvar).toEqual(svaret);
    expect(u.varsleneVedSvaret[svaret.id]).toMatchObject([{ sendt: '2026-10-02' }]);
    expect(etikettene(s)).toEqual(['varselet_byttet_etter_svaret']);
    expect(s.avvist('TE', aksepten(s))).toBeNull();
    expect(tekst(s.send('TE', aksepten(s)))).toContain('godtar også byggherrens innsigelse');
  });

  // VS-U146 punkt 13: gjaldt innsigelsen da et annet varsel, sier brevet det.
  it('et nytt svar gjelder det nye varselet, sier hva innsigelsen gjaldt før, og er ikke merket', () => {
    const { s, d } = medDokumentet();
    besvar(s, INNSIGELSE);
    s.send('TE', bytt(varselet(s), den(d)));
    expect(innsigelseneFoer(s.u(), 'forhold'), 'byggherren må ta stilling på nytt').toEqual([]);
    const rad = besvar(s, INNSIGELSE);
    const nytt = tekst(rad);
    expect(nytt).toContain(
      'Byggherren gjør gjeldende at varselet i totalentreprenørens brev av 20. september 2026 kom for sent.'
    );
    expect(nytt).toContain(
      'Byggherren gjorde først gjeldende i brev 2 av 4. oktober 2026 at varselet i brev 1 av 2. oktober 2026 kom for sent.'
    );
    expect(s.u().spor.forhold.gjeldendeSvar!.standpunkter).toContainEqual(
      expect.objectContaining({
        foerstGitt: [
          {
            varsel: d.varsel,
            hendelse: rad.event_id,
            dato: '2026-10-06',
            element: s.u().spor.forhold.gjeldendeSvar!.id,
          },
        ],
      })
    );
    expect(tekst(besvar(s, INNSIGELSE))).toContain(
      'varselet i totalentreprenørens brev av 20. september 2026 kom for sent, jf. innsigelsen i brev 4 av 6. oktober 2026'
    );
    expect(etikettene(s)).toEqual([]);
    expect(s.u().begrensninger).toEqual([]);
  });

  it('en rettet dato er merket, og innsigelsen mot varselet er den samme', () => {
    const { s, d } = byggetPaaDokumentet();
    besvar(s, INNSIGELSE);
    s.send('TE', rett(d.varsel, '2026-09-18'));
    const svaret = s.u().spor.forhold.gjeldendeSvar!.id;
    expect(etikettene(s)).toEqual(['varseldatoen_rettet_etter_svaret']);
    expect(s.u().varsleneVedSvaret[svaret]).toMatchObject([{ sendt: '2026-09-20' }]);
    expect(s.avvist('TE', aksepten(s))).toBeNull();
    expect(tekst(besvar(s, INNSIGELSE))).toContain(
      'varselet i totalentreprenørens brev av 18. september 2026 kom for sent, jf. innsigelsen i brev 2'
    );
    expect(etikettene(s)).toEqual([]);
  });

  it('er ikke merket når varselet er byttet tilbake', () => {
    const { s, d } = medDokumentet();
    besvar(s, AVSLAG);
    s.send('TE', bytt(varselet(s), den(d)));
    s.send('TE', bytt(d.varsel, { varsel: s.krav('forhold') }));
    expect(etikettene(s)).toEqual([]);
  });

  it('byttet endrer ikke utfallet', () => {
    const { s, d } = medDokumentet();
    besvar(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    const utfallet = () => {
      const { forholdAvklart, forholdAvvist, preklusjonGodtatt, endringsordre, frafalt } = s.u();
      return { forholdAvklart, forholdAvvist, preklusjonGodtatt, endringsordre, frafalt };
    };
    const foer = utfallet();
    s.send('TE', bytt(varselet(s), den(d)));
    s.send('TE', rett(d.varsel, '2026-09-18'));
    expect(utfallet()).toEqual(foer);
  });
});

describe('rettet dato for varselet (VS-U146 punkt 11 og 17)', () => {
  it('gjelder i hele saken, og brevene som er sendt, står', () => {
    const { s, d } = byggetPaaDokumentet();
    const foer = structuredClone(s.journal);
    const rad = s.send('TE', rett(d.varsel, '2026-09-18'));
    expect(rad.data.utsagn).toMatchObject([
      { art: 'retting_av_varseldato', varsel: d.varsel, fra: '2026-09-20', til: '2026-09-18' },
    ]);
    expect(s.journal.slice(0, -1)).toEqual(foer);
    expect(varslene(s)[0]!.henvisning.dato).toBe('2026-09-18');
    const ny = tekst(s.send('TE', { ...PAABEROPELSE, varsler: [{ varsel: d.varsel }] }));
    expect(ny).toContain(
      'bygger på varselet etter punkt 32.2 i totalentreprenørens brev av 18. september 2026'
    );
  });

  it('brevet sier den nye datoen, og hvor totalentreprenøren oppga den forrige', () => {
    const { s, d } = byggetPaaDokumentet();
    const brevet = s.send('TE', rett(d.varsel, '2026-09-18'));
    expect(tekst(brevet)).toBe(
      'Totalentreprenøren har i brev K201-KOE-017-01 av 3. oktober 2026 oppgitt at varselet etter punkt 32.2 i totalentreprenørens brev av 20. september 2026 ble sendt 20. september 2026. Datoen er feil. Varselet ble sendt 18. september 2026.'
    );
    expect(String(brevet.data.brevtittel).replaceAll('\u00a0', ' ')).toBe(
      'Retting av datoen for varselet etter punkt 32.2 i sak KOE-17'
    );
    expect(tekst(s.send('TE', rett(d.varsel, '2026-09-19')))).toContain(
      'har i brev K201-KOE-017-02 av 4. oktober 2026 oppgitt at varselet etter punkt 32.2 i totalentreprenørens brev av 18. september 2026 ble sendt 18. september 2026.'
    );
  });

  it('måler en ny retting mot den sist oppgitte datoen, så den kan rettes tilbake til den første (MM-U63)', () => {
    const { s, d } = byggetPaaDokumentet();
    s.send('TE', rett(d.varsel, '2026-09-18'));
    expect(s.avvist('TE', rett(d.varsel, '2026-09-18'))).toBe('DATOEN_ER_UENDRET');
    s.send('TE', rett(d.varsel, '2026-09-20'));
    expect(varslene(s)[0]!.henvisning.dato).toBe('2026-09-20');
  });

  it('avgjør hvilket varsel som kom først, når påberopelsen bygger på flere', () => {
    const s = sak();
    const [a, b] = [leggTil(s), leggTil(s)];
    s.send('TE', { ...PAABEROPELSE, varsler: [den(a), den(b, '2026-09-22')] });
    expect(varslene(s).map((v) => v.id)).toEqual([a.varsel, b.varsel]);
    s.send('TE', rett(a.varsel, '2026-09-25'));
    expect(varslene(s).map((v) => v.id)).toEqual([b.varsel, a.varsel]);
  });

  it('avviser den samme datoen, og en etter påberopelsen', () => {
    const { s, d } = byggetPaaDokumentet();
    expect(s.avvist('TE', rett(d.varsel, '2026-09-20'))).toBe('DATOEN_ER_UENDRET');
    expect(s.avvist('TE', rett(d.varsel, '2026-10-04'))).toBe('VARSEL_ETTER_KRAVET');
    expect(s.avvist('TE', rett(d.varsel, '2026-02-30'))).toBe('UGYLDIG_FORM');
    expect(s.avvist('BH', rett(d.varsel, '2026-09-18'))).toBe('FEIL_PART');
    expect(s.avvist('TE', rett(d.varsel, '2026-10-03'))).toBeNull();
  });

  it('måles mot den første påberopelsen som bygger på varselet, også etter en ny versjon', () => {
    const { s, d } = byggetPaaDokumentet();
    s.send('TE', { ...PAABEROPELSE, varsler: [{ varsel: d.varsel }] });
    expect(s.avvist('TE', rett(d.varsel, '2026-10-04'))).toBe('VARSEL_ETTER_KRAVET');
    expect(s.avvist('TE', rett(d.varsel, '2026-10-03'))).toBeNull();
  });

  it('gjelder bare en dato totalentreprenøren har oppgitt for et dokument', () => {
    const { s, d } = medDokumentet();
    expect(s.avvist('TE', rett(varselet(s), '2026-09-18'))).toBe('VARSELDATOEN_KAN_IKKE_ENDRES');
    expect(s.avvist('TE', rett(d.varsel, '2026-09-18'))).toBe('UKJENT_VARSEL');
    s.send('TE', bytt(varselet(s), den(d)));
    expect(s.avvist('TE', rett(d.varsel, '2026-09-18'))).toBeNull();
  });
});

it('datoen i byttet står når dokumentet rettes eller ikke hører til saken (OV-U150 punkt 2)', () => {
  const { s, d } = medDokumentet();
  besvar(s, AVSLAG);
  s.send('TE', bytt(varselet(s), den(d)));
  const foer = varslene(s);
  s.send('TE', { type: 'ikke_i_saken', retter: d.dokument });
  expect(varslene(s)).toEqual(foer);
  expect(s.u().begrensninger).toEqual([]);
  expect(s.avvist('TE', rett(d.varsel, '2026-09-18'))).toBeNull();
});

it('et nytt varsel avvises i en avsluttet sak, og tas imot før (VS-U146 punkt 20)', () => {
  const { s } = medDokumentet();
  const varsel = { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] };
  expect(s.avvist('TE', varsel)).toBeNull();
  s.send('TE', TREKKET);
  expect(s.avvist('TE', varsel)).toBe('SAK_AVSLUTTET');
});

describe('når saken er avsluttet, stengt eller innsigelsen er godtatt', () => {
  it.each([
    ['trukket påberopelsen', (s: Sak) => s.send('TE', TREKKET)],
    [
      'godtatt avslaget',
      (s: Sak) => {
        besvar(s, AVSLAG);
        s.send('TE', aksepten(s));
      },
    ],
  ])(
    'totalentreprenøren har %s: byttet avvises, og rettet dato tas imot (VS-U146 punkt 20)',
    (_, avslutt) => {
      const { s, d } = byggetPaaDokumentet();
      const annet = leggTil(s);
      expect(s.avvist('TE', bytt(d.varsel, den(annet)))).toBeNull();
      avslutt(s);
      expect(s.avvist('TE', bytt(d.varsel, den(annet)))).toBe('SAK_AVSLUTTET');
      s.send('TE', rett(d.varsel, '2026-09-18'));
      expect(s.u().begrensninger).toEqual([]);
    }
  );

  it('saken inngår i en endringsordre: byttet avvises, og rettet dato tas imot (VS-U146 punkt 7)', () => {
    const { s, d } = byggetPaaDokumentet();
    const annet = leggTil(s);
    inngaarIEndringsordre(s);
    expect(s.avvist('TE', bytt(d.varsel, den(annet)))).toBe('INNGAAR_I_ENDRINGSORDRE');
    s.send('TE', rett(d.varsel, '2026-09-18'));
    expect(s.u().begrensninger).toEqual([]);
  });

  // Oppdragsgiver 26.12 (#1065, «Svarene før natta», svar 3). Modellen avviser byttet her (S3).
  it('innsigelsen er godtatt: byttet tas imot, og endrer ikke utfallet', () => {
    const { s, d } = medDokumentet();
    besvar(s, INNSIGELSE);
    s.send('TE', aksepten(s));
    s.send('TE', bytt(varselet(s), den(d)));
    expect(s.u().begrensninger).toEqual([]);
    expect(s.u().preklusjonGodtatt).toBe(true);
    expect(tekst(besvar(s, INNSIGELSE))).toContain('brev av 20. september 2026 kom for sent');
  });
});

it('handlingene tilbys bare når de kan gjøres', () => {
  const noeklene = (s: Sak) =>
    tilbudte(s.u(), 'TE')
      .filter((h) => h.type === 'bytte_varsel' || h.type === 'rette_varseldato')
      .map((h) => [h.type, h.gjelder, h.spor]);
  const { s, d } = byggetPaaDokumentet();
  expect(noeklene(s)).toEqual([
    ['bytte_varsel', d.varsel, 'forhold'],
    ['rette_varseldato', d.varsel, 'forhold'],
  ]);
  expect(noeklene(medDokumentet().s).map(([type]) => type)).toEqual(['bytte_varsel']);
  s.send('TE', TREKKET);
  expect(noeklene(s)).toEqual([['rette_varseldato', d.varsel, 'forhold']]);
});

describe('leseren forstår ikke et brev som ikke henger sammen med saken (MM-U2)', () => {
  const grunnene = (s: Sak, endre: (utsagn: Data, s: Sak) => void): string[] => {
    const journal = structuredClone(s.journal);
    endre((journal.at(-1)!.data.utsagn as Data[])[0]!, s);
    return utledJournal(journal, KJERNE).begrensninger.map((b) => b.grunn);
  };
  const byttet = () => {
    const { s, d } = medDokumentet();
    s.send('TE', bytt(varselet(s), den(d)));
    return s;
  };
  const rettet = () => {
    const { s, d } = byggetPaaDokumentet();
    s.send('TE', rett(d.varsel, '2026-09-18'));
    return s;
  };
  const til = (x: Data) => (x.til as { id: string; henvisning: Data }[])[0]!;

  it.each<[string, () => Sak, (x: Data) => void, string]>([
    ['byttet er fra et ukjent varsel', byttet, (x) => (x.fra = 'ukjent'), 'ikke bygger på'],
    ['byttet gjelder et annet krav', byttet, (x) => (x.poster = ['ukjent']), 'ikke bygger på'],
    ['byttet er til det samme', byttet, (x) => (til(x).id = x.fra as string), 'det samme varselet'],
    [
      'byttet er til et ukjent dokument',
      byttet,
      (x) => (til(x).henvisning.dokument = 'ukjent'),
      'ikke står i et dokument før den',
    ],
    ['rettingen er av feil dato', rettet, (x) => (x.fra = '2026-09-19'), 'ikke har oppgitt'],
    ['rettingen er av et ukjent varsel', rettet, (x) => (x.varsel = 'ukjent'), 'ikke har oppgitt'],
  ])('%s', (_, bygg, endre, grunnen) => {
    const s = bygg();
    expect(grunnene(s, () => {})).toEqual([]);
    expect(grunnene(s, endre)).toContainEqual(expect.stringContaining(grunnen));
  });

  it('rettingen er av datoen for et varsel i et brev, som løsningen har satt (VS-U146 punkt 11)', () => {
    const { s, d } = medDokumentet();
    const [paaberopelsen] = varslene(s);
    s.send('TE', bytt(paaberopelsen!.id, den(d)));
    s.send('TE', rett(d.varsel, '2026-09-18'));
    expect(grunnene(s, () => {})).toEqual([]);
    const endre = (x: Data) => {
      x.varsel = paaberopelsen!.id;
      x.fra = paaberopelsen!.henvisning.dato;
    };
    expect(grunnene(s, endre)).toContainEqual(expect.stringContaining('ikke har oppgitt'));
  });

  it.each<[string, () => Sak]>([
    ['byttet', byttet],
    ['rettingen', rettet],
  ])('%s står to ganger i brevet, men skal være et eget brev', (_, bygg) => {
    const s = bygg();
    expect(
      grunnene(s, () => {}),
      'alene i brevet'
    ).toEqual([]);
    const journal = structuredClone(s.journal);
    const utsagn = journal.at(-1)!.data.utsagn as Data[];
    utsagn.push({ ...structuredClone(utsagn[0]!), id: randomUUID() });
    expect(utledJournal(journal, KJERNE).begrensninger.map((b) => b.grunn)).toEqual([
      expect.stringContaining('rettingen av datoen står ikke alene i brevet'),
    ]);
  });
});

describe('bare et svar om samme varsel frafaller innsigelsen (VS-U146 punkt 11, 12 og 13, VS-U167)', () => {
  const svikt = {
    ...PAABEROPELSE,
    innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
  };
  const forSent = { resultat: 'avslaatt', grunnlag_varslet_i_tide: false };

  it.each<[string, boolean, () => Sak]>([
    [
      'varselet er byttet',
      false,
      () => {
        const s = sak();
        const [a, b] = [leggTil(s), leggTil(s)];
        s.send('TE', { ...svikt, varsler: [den(a)] });
        besvar(s, forSent);
        s.send('TE', bytt(a.varsel, den(b, '2026-09-21')));
        return s;
      },
    ],
    [
      'datoen er rettet, så et annet av varslene er det første',
      true,
      () => {
        const s = sak();
        const [a, b] = [leggTil(s), leggTil(s)];
        s.send('TE', { ...svikt, varsler: [den(a), den(b, '2026-09-21')] });
        besvar(s, forSent);
        s.send('TE', rett(a.varsel, '2026-09-25'));
        return s;
      },
    ],
    [
      'en ny versjon av påberopelsen selv er varselet',
      false,
      () => {
        const s = sak();
        s.send('TE', { ...svikt, varsler: ['paaberopelsen'] });
        besvar(s, forSent);
        s.send('TE', { ...svikt, varsler: ['paaberopelsen'] });
        return s;
      },
    ],
  ])('av et nytt svar uten den, når %s', (_, samme, bygg) => {
    const s = bygg();
    const [foerste] = innsigelseneISvarene(s);
    const nytt = tekst(besvar(s, { resultat: 'avslaatt' }));
    if (samme) expect(nytt).toContain(`Byggherren gir opp innsigelsen i ${foerste}`);
    else expect(nytt).not.toContain('gir opp innsigelsen');
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const forespoerselen = s.send('BH', {
      type: 'foresporsel',
      spor: 'frist',
      hjemmel: '33.6.2',
      gjelder: 'Forsinket levering av tegninger.',
    });
    expect(tekst(forespoerselen)).not.toContain('fastholder innsigelsen');
    const rad = besvar(s, forSent);
    const igjen = tekst(rad);
    const kilder = varslene(s).map((v) =>
      expect.objectContaining({ varsel: v.id, hendelse: rad.event_id })
    );
    expect(s.u().spor.forhold.gjeldendeSvar!.standpunkter).toContainEqual(
      expect.objectContaining({
        hjemmel: '32.2',
        foerstGitt: expect.arrayContaining(kilder),
      })
    );
    expect(igjen).toContain('Byggherren gjør gjeldende at');
    expect(igjen, 'en ny innsigelse regnes fra det nye brevet').not.toContain('jf. innsigelsen');
  });
});

/** Brevene med et svar som har innsigelsen etter punkt 32.2, slik et senere brev omtaler dem. */
function innsigelseneISvarene(s: Sak): string[] {
  return s.journal
    .filter((r) => (r.data.svar as { innsigelser?: unknown }[] | undefined)?.[0]?.innsigelser)
    .map((r) => `brev ${r.data.brevnummer as number} av`);
}
