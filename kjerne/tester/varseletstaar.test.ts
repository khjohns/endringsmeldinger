/**
 * Varselet etter punkt 32.2 påberopelsen bygger på, står når kravet det viser til trekkes eller faller bort,
 * innsigelsen beholder brevet den først ble gjort i, og varselet kan brukes i alle kategoriene (VS-U146
 * punkt 9 til 14 og VS-U167). Ordlyden i brevene er et arbeidsvalg, og testene fastholder den.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { KATEGORIER } from '../format/koder.ts';
import type { Journalrad, MenerOmVarselet } from '../typer.ts';
import { tidligereInnsigelser } from '../utledning/innsigelser.ts';
import { datoeneVedVarselet } from '../utledning/varselsdatoene.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  type Data,
  FRISTKRAV,
  KLAR_OVER,
  laast,
  MOTTATT,
  PAABEROPELSE,
  sak,
  svar,
  tilbud,
  TREKKET,
  utenFelt,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;
type Kravspor = 'vederlag' | 'frist';

const KRAVET: Record<Kravspor, Data> = {
  vederlag: { type: 'krav', spor: 'vederlag', innhold: tilbud(125000), utdypning: 'Pelingen.' },
  frist: utenFelt(FRISTKRAV, 'varsel'),
};
const KRAVSPORENE: Kravspor[] = ['vederlag', 'frist'];
const VARSEL = { avsender: 'TE', art: 'varsel', spor: 'forhold', hjemmel: '32.2' };

const tekst = (rad: Journalrad) => laast(rad).join('\n').replaceAll('\u00a0', ' ');

/** Et dokument fra 20. september 2026 med punktet. */
function leggTil(s: Sak, punkt: Data = VARSEL) {
  const rad = s.send('TE', {
    type: 'registrert_brev',
    innhold: [punkt],
    sendt: '2026-09-20',
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
  });
  const [p] = rad.data.innhold as { id: string; varsel_id?: string }[];
  return { dokument: rad.event_id, varsel: p!.varsel_id ?? p!.id, dato: '2026-09-20' };
}

const nyVersjon = (...varsler: unknown[]): Data => ({ ...PAABEROPELSE, varsler });

function svaret(s: Sak, vurderinger: Data): ['BH', Data] {
  const { gjeldendeKrav, gjeldendeSvar } = s.u().spor.forhold;
  const nytt = svar('forhold', gjeldendeKrav!.id, vurderinger);
  return [
    'BH',
    gjeldendeSvar
      ? { type: 'revisjon', erstatter: gjeldendeSvar.id, svar: nytt }
      : { type: 'brev', svar: [nytt] },
  ];
}
const INNSIGELSE = { resultat: 'godkjent', grunnlag_varslet_i_tide: false };
const UTEN_INNSIGELSE = { resultat: 'godkjent', grunnlag_varslet_i_tide: true };
const gjoerInnsigelse = (s: Sak) => tekst(s.send(...svaret(s, INNSIGELSE)));
const godta = (s: Sak) =>
  s.send('TE', {
    type: 'aksept',
    spor: 'forhold',
    svar: s.u().spor.forhold.sisteSvar!.id,
    regelversjon: KJERNE.regler.versjon,
  });
const varseletISvaret = (s: Sak) =>
  s.u().spor.forhold.gjeldendeSvar!.standpunkter.find((p) => p.art === 'rettidighet');

/** Den andre versjonen av påberopelsen, i brev 3, bygger på kravet i brev 2. */
function byggetPaaKravet(spor: Kravspor): { s: Sak; kravet: string } {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', KRAVET[spor]);
  const kravet = s.krav(spor);
  s.send('TE', nyVersjon({ varsel: kravet }));
  return { s, kravet };
}

describe.each(KRAVSPORENE)('påberopelsen bygger på et krav om %s (VS-U146 punkt 10)', (spor) => {
  const iKravet = 'varselet i brev 2 av 3. oktober 2026 kom for sent';

  it('varselet står når kravet er trukket, og svaret og brevet gjelder det', () => {
    const { s, kravet } = byggetPaaKravet(spor);
    s.send('TE', { type: 'trekk', spor });
    expect(datoeneVedVarselet(s.u(), '32.2').varselet).toMatchObject({
      id: kravet,
      dato: '2026-10-03',
    });
    const brevet = gjoerInnsigelse(s);
    expect(s.u().begrensninger).toEqual([]);
    expect(varseletISvaret(s)).toMatchObject({ gjelder: kravet, iTide: false });
    expect(s.u().varsleneVedSvaret[s.u().spor.forhold.gjeldendeSvar!.id]).toMatchObject([
      { varsel: kravet, sendt: '2026-10-03' },
    ]);
    expect(brevet).toContain(`Byggherren gjør gjeldende at ${iKravet}.`);
  });

  it('innsigelsen mot det er den samme når kravet trekkes mellom to svar, og kan gis opp', () => {
    const { s, kravet } = byggetPaaKravet(spor);
    gjoerInnsigelse(s);
    s.send('TE', { type: 'trekk', spor });
    expect(gjoerInnsigelse(s)).toContain(`${iKravet}, jf. innsigelsen i brev 4 av`);
    expect(varseletISvaret(s)).toMatchObject({ gjelder: kravet });
    expect(tekst(s.send(...svaret(s, UTEN_INNSIGELSE)))).toContain(
      `Byggherren gir opp innsigelsen i brev 4 av 5. oktober 2026 og gjør ikke gjeldende at ${iKravet}.`
    );
    expect(s.u().begrensninger).toEqual([]);
    expect(s.u().forholdAvklart).toBe(true);
  });

  it('varselet står når kravet faller bort fordi innsigelsen godtas', () => {
    const { s, kravet } = byggetPaaKravet(spor);
    gjoerInnsigelse(s);
    godta(s);
    expect(s.u().spor[spor].gjeldendeKrav, 'forutsetning: kravet er falt bort').toBeNull();
    expect(gjoerInnsigelse(s)).toContain(`${iKravet}, jf. innsigelsen i brev 4 av`);
    expect(varseletISvaret(s)).toMatchObject({ gjelder: kravet });
    expect(s.u().begrensninger).toEqual([]);
  });
});

it('varselet er borte når påberopelsen selv er trukket (VS-U146 punkt 10 og 20)', () => {
  const { s } = byggetPaaKravet('frist');
  s.send('TE', TREKKET);
  expect(s.u().begrensninger).toEqual([]);
  expect(datoeneVedVarselet(s.u(), '32.2').varselet).toBeNull();
});

describe('innsigelsen gjentas etter en ny versjon av påberopelsen (VS-U146 punkt 13)', () => {
  const foerst =
    'Byggherren gjorde først gjeldende i brev 2 av 3. oktober 2026 at varselet i brev 1 av 2. oktober 2026 kom for sent.';
  const medInnsigelse = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    gjoerInnsigelse(s);
    return s;
  };

  // #3462 JA C punkt 3. Første svar om B omtaler A separat. Gjentakelsen viser til B.
  const gjenta = (s: Sak, brev: number, dato: string) => {
    expect(s.u().spor.forhold.gjeldendeSvar).toBeNull();
    const nytt = gjoerInnsigelse(s);
    expect(nytt).toContain('brev 3 av 4. oktober 2026 kom for sent.');
    expect(nytt).toContain(foerst);
    const b = s.journal.at(-1)!.event_id;
    const gjentatt = gjoerInnsigelse(s);
    expect(gjentatt).toContain(foerst);
    expect(gjentatt).toContain(
      `brev 3 av 4. oktober 2026 kom for sent, jf. innsigelsen i brev ${brev} av ${Number(dato.slice(-2))}. oktober 2026.`
    );
    expect(varseletISvaret(s)).toMatchObject({ foerstGitt: [{ hendelse: b, dato }] });
    expect(tidligereInnsigelser(s.u(), 'forhold')).toMatchObject([
      { utfall: 'vises', dag: '2026-10-03', dokument: s.journal[2]!.event_id },
      { utfall: 'staar', dag: dato, dokument: b },
    ]);
  };

  it('den nye versjonen er selv varselet og innsigelsen får egen dato', () => {
    const s = medInnsigelse();
    s.send('TE', nyVersjon('paaberopelsen'));
    gjenta(s, 4, '2026-10-05');
  });

  it('den nye versjonen bygger på et varsel sendt etter innsigelsen', () => {
    const s = medInnsigelse();
    s.send('TE', KRAVET.frist);
    s.send('TE', nyVersjon({ varsel: s.krav('frist') }));
    gjenta(s, 5, '2026-10-06');
  });

  it('er innsigelsen gitt opp i mellomtiden, regnes bare den som er gjort etterpå', () => {
    const s = medInnsigelse();
    s.send('TE', nyVersjon('paaberopelsen'));
    s.send(...svaret(s, UTEN_INNSIGELSE));
    expect(gjoerInnsigelse(s)).not.toContain('jf.');
    expect(gjoerInnsigelse(s)).toContain(
      'kom for sent, jf. innsigelsen i brev 5 av 6. oktober 2026.'
    );
  });
});

describe('dokumentet totalentreprenøren oppgir, må ha varselet (VS-U146 punkt 10)', () => {
  function toDokumenter() {
    const s = sak();
    const a = leggTil(s);
    const b = leggTil(s, { avsender: 'BH', art: 'svar', spor: 'forhold' });
    return { s, a, utenVarselet: { ...a, dokument: b.dokument } };
  }

  it('i en ny versjon, også når varselet er brukt før', () => {
    const { s, a, utenVarselet } = toDokumenter();
    expect(s.avvist('TE', nyVersjon(utenVarselet)), 'første gang').toBe('UKJENT_VARSEL');
    s.send('TE', nyVersjon(a));
    expect(s.avvist('TE', nyVersjon(utenVarselet))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', nyVersjon({ ...a, dokument: 'ingen' }))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', nyVersjon(a))).toBeNull();
    expect(s.avvist('TE', nyVersjon({ varsel: a.varsel }))).toBeNull();
  });

  it('når varselet byttes tilbake', () => {
    const { s, a, utenVarselet } = toDokumenter();
    const annet = leggTil(s);
    s.send('TE', nyVersjon(a));
    s.send('TE', { type: 'bytte_av_varsel', fra: a.varsel, til: [annet] });
    const tilbake = (til: Data) => ({ type: 'bytte_av_varsel', fra: annet.varsel, til: [til] });
    expect(s.avvist('TE', tilbake(utenVarselet))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', tilbake(a))).toBeNull();
  });

  it('når varselet i dokumentet er gitt etter en annen bestemmelse', () => {
    const s = sak();
    const a = leggTil(s, { ...VARSEL, spor: 'frist', hjemmel: '33.4' });
    const b = leggTil(s);
    s.send('TE', nyVersjon(a));
    expect(s.avvist('TE', nyVersjon({ ...a, dokument: b.dokument }))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', nyVersjon(a))).toBeNull();
  });

  it('når varselet står i et brev', () => {
    const s = sak();
    const b = leggTil(s);
    s.send('TE', { ...PAABEROPELSE, varsler: ['paaberopelsen'] });
    const { id: varsel, henvisning } = s.u().spor.forhold.gjeldendeKrav!.varsler![0]!;
    const { dato } = henvisning;
    expect(s.avvist('TE', nyVersjon({ varsel, dokument: b.dokument, dato }))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', nyVersjon({ varsel }))).toBeNull();
  });
});

const KATEGORIENE = Object.entries(KATEGORIER).flatMap(([h, under]) =>
  under.map((u): [string, Data] => [
    `${h}/${u}`,
    {
      hovedkategori: h,
      underkategori: u,
      ...(u === 'endringsordre'
        ? { endringsordre: 'EO-3' }
        : h === 'endring'
          ? MOTTATT
          : KLAR_OVER),
    },
  ])
);

describe.each(KATEGORIENE)('påberopelsen av %s viser til et varsel (VS-U167)', (_, innhold) => {
  const iDokumentet = 'varselet i totalentreprenørens brev av 20. september 2026';
  const innsigelsene: Record<MenerOmVarselet, string> = {
    for_sent: `${iDokumentet} kom for sent.`,
    mangler: 'varselet etter punkt 32.2 mangler.',
    for_sent_og_mangler: `varselet etter punkt 32.2 mangler, og at ${iDokumentet} uansett kom for sent.`,
  };

  it.each(Object.entries(innsigelsene))(
    'i et dokument, og svarbrevet nevner det: %s',
    (mener, feil) => {
      const s = sak();
      const brevet = tekst(s.send('TE', { ...nyVersjon(leggTil(s)), innhold }));
      expect(brevet).toContain(
        'Påberopelsen bygger på varselet etter punkt 32.2 i totalentreprenørens brev av 20. september 2026.'
      );
      expect(brevet).not.toContain('Brevet er varsel');
      const nytt = tekst(s.send(...svaret(s, { ...INNSIGELSE, mener_om_varselet: mener })));
      expect(nytt).toContain(`Byggherren gjør gjeldende at ${feil}`);
      expect(s.u().begrensninger).toEqual([]);
      expect(tekst(s.send(...svaret(s, UTEN_INNSIGELSE)))).toContain(
        'Byggherren gir opp innsigelsen'
      );
      expect(s.u().begrensninger).toEqual([]);
    }
  );

  it('i påberopelsen selv, og brevet sier det én gang', () => {
    const s = sak();
    const brevet = tekst(s.send('TE', { ...nyVersjon('paaberopelsen'), innhold }));
    expect(brevet.split('Brevet er varsel etter NS 8407 punkt 32.2.')).toHaveLength(2);
    expect(gjoerInnsigelse(s)).toContain('varselet i brev 1 av 2. oktober 2026 kom for sent.');
  });
});

describe('valget av varsel når forholdet ikke krever et (VS-U146 punkt 9)', () => {
  const svikt = { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER };
  const paaberop = (...varsler: unknown[]): Data => ({
    ...PAABEROPELSE,
    innhold: svikt,
    ...(varsler.length ? { varsler } : {}),
  });

  it('er frivillig til påberopelsen bygger på et varsel', () => {
    const s = sak();
    const d = leggTil(s);
    const brevet = tekst(s.send('TE', paaberop()));
    expect(brevet).not.toContain('punkt 32.2');
    const utenValget = { ...paaberop(), varsler: undefined };
    expect(s.avvist('TE', utenValget)).toBeNull();
    s.send('TE', paaberop(d));
    expect(s.avvist('TE', utenValget)).toBe('VARSELVALGET_MANGLER');
    expect(s.avvist('TE', paaberop({ varsel: d.varsel }))).toBeNull();
    expect(s.avvist('TE', paaberop('paaberopelsen'))).toBeNull();
  });

  // VS-U146 punkt 13: innsigelsen gjaldt ikke varselet i dokumentet.
  it('kan gjøres i en ny versjon, og svaret sier hva innsigelsen gikk ut på før', () => {
    const s = sak();
    s.send('TE', paaberop());
    gjoerInnsigelse(s);
    s.send('TE', paaberop(leggTil(s)));
    const nytt = gjoerInnsigelse(s);
    expect(nytt).toContain(
      'varselet i totalentreprenørens brev av 20. september 2026 kom for sent.'
    );
    expect(nytt).toContain(
      'Byggherren gjorde først gjeldende i brev 2 av 3. oktober 2026 at varselet etter punkt 32.2 kom for sent.'
    );
  });

  it('prøves som når forholdet krever et', () => {
    const s = sak();
    const d = leggTil(s);
    expect(s.avvist('TE', paaberop({ ...d, dokument: 'ingen' }))).toBe('UKJENT_VARSEL');
    expect(s.avvist('TE', paaberop({ ...d, dato: '2026-10-04' }))).toBe('DATO_ETTER_BREVET');
    expect(s.avvist('TE', paaberop(d))).toBeNull();
  });

  it('kan byttes i det korte brevet', () => {
    const s = sak();
    const [d, annet] = [leggTil(s), leggTil(s)];
    s.send('TE', paaberop(d));
    s.send('TE', { type: 'bytte_av_varsel', fra: d.varsel, til: [annet] });
    expect(s.u().begrensninger).toEqual([]);
    expect(datoeneVedVarselet(s.u(), '32.2').varselet).toMatchObject({ id: annet.varsel });
  });
});
