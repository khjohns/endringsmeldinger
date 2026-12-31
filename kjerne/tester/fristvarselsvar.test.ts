/**
 * Byggherrens svar på varselet om fristforlengelse etter punkt 33.4 som står alene (#2456, K3).
 * Svaret er et svar i sporet frist, og `gjelder` er varselet (VS-U79). Innholdet står i VS-U96
 * punkt 31–34.
 */

import { describe, expect, it } from 'vitest';
import { elementenesSpor, handlinger } from '../kommandoer/handlinger.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { KJERNE } from '../versjon.ts';
import { skjemaForUtkastet, spoersmaalIVarselsvaret } from '../kommandoer/svarskjema.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { standpunkterISvaret } from '../format/leser.ts';
import { Uforstaatt } from '../format/skjema.ts';
import { varsleneForFristkravet } from '../utledning/varslene.ts';
import { dokument, godta, paaberopt } from './omleggingsforloep.ts';
import {
  FRIST_FULLT,
  FRISTKRAV,
  laast,
  medFristen,
  PAABEROPELSE,
  sak,
  svar,
  type Data,
} from './brevsak.ts';
import {
  standpunkteneTilVarslene,
  tidligereInnsigelser,
  innsigelseneFoer,
} from '../utledning/innsigelser.ts';
import { innsigelsenMotFristvarselet } from './innsigelsestilfeller.ts';

describe('varslene i hver kravversjon (VS-U163 punkt 2 og 3, MM-U50)', () => {
  it('tidligere brev, valgt dokument og kravet selv står samlet også etter et senere fritt varsel', () => {
    const s = paaberopt();
    const epost = dokument(s, '33.4', '2026-09-29');
    const varsle = () => {
      const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
      return {
        id: (rad.data.utsagn as { id: string }[])[0]!.id,
        hjemmel: '33.4',
        henvisning: { hendelse: rad.event_id, dato: rad.tidsstempel.slice(0, 10) },
      };
    };
    const a = varsle();
    const b = varsle();
    const rad = s.send('TE', {
      ...FRISTKRAV,
      innhold: { ...FRISTKRAV.innhold, viser_til: [epost, { kravet: true }] },
    });
    const krav = s.u().spor.frist.gjeldendeKrav!;
    const kilder = [
      a,
      b,
      {
        id: epost.varsel,
        hjemmel: '33.4',
        henvisning: { dokument: epost.dokument, dato: epost.dato },
      },
      {
        id: krav.id,
        hjemmel: '33.4',
        henvisning: { hendelse: rad.event_id, dato: rad.tidsstempel.slice(0, 10) },
      },
    ];
    expect(varsleneForFristkravet(s.u(), krav)).toEqual(kilder);
    const svart = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'frist',
          krav.id,
          { ...FRIST_FULLT[0], dager: 10 },
          { resultat: 'delvis_godkjent', godkjent_dager: 10 }
        ),
      ],
    });
    const foer = s.u();
    const svaret = foer.spor.frist.gjeldendeSvar!;
    const vedSvaret = foer.varsleneVedSvaret[svaret.id].filter((v) => v.hjemmel === '33.4');
    expect(vedSvaret.map((v) => v.varsel)).toEqual(kilder.map((v) => v.id));
    expect(vedSvaret.find((v) => v.varsel === epost.varsel)).toMatchObject({
      kilde: 'dokument',
      sendt: epost.dato,
    });
    const brev = structuredClone([rad.data, svart.data]);
    const c = varsle();
    expect(handlinger(s.u(), 'BH')).toContain('svare:' + c.id);
    expect(varsleneForFristkravet(s.u(), krav)).toEqual(kilder);
    s.send('TE', { type: 'retting_av_varseldato', varsel: epost.varsel, til: '2026-09-28' });
    const etter = s.u();
    expect(etter.forstaatt).toBe(true);
    expect(
      varsleneForFristkravet(etter, krav).find((v) => v.id === epost.varsel)?.henvisning.dato
    ).toBe('2026-09-28');
    expect(etter.varsleneVedSvaret[svaret.id]).toEqual(foer.varsleneVedSvaret[svaret.id]);
    expect(etter.svar[svaret.id]).toEqual(foer.svar[svaret.id]);
    expect([rad.data, svart.data]).toEqual(brev);
    godta(s, 'frist');
    expect(s.u().forstaatt).toBe(true);
  });

  it('neste versjon tar med det frie varselet og det tidligere selvvarselet', () => {
    const s = paaberopt();
    s.send('TE', FRISTKRAV);
    const foer = s.u().spor.frist.gjeldendeKrav!;
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const nytt = s.u().spor.frist.varsler['33.4']!;
    s.send('TE', { ...FRISTKRAV, innhold: { frister: [{ navn: 'Sluttfristen', dager: 21 }] } });
    const u = s.u();
    expect(varsleneForFristkravet(u, foer).map((v) => v.id)).toEqual([foer.id]);
    expect(varsleneForFristkravet(u, u.spor.frist.gjeldendeKrav!).map((v) => v.id)).toEqual([
      foer.id,
      nytt.id,
    ]);
  });

  it('en innsigelse kan ikke utelate det andre varselet ved gjenlesing', () => {
    const s = paaberopt();
    const epost = dokument(s, '33.4', '2026-09-29');
    s.send('TE', {
      ...FRISTKRAV,
      innhold: { ...FRISTKRAV.innhold, viser_til: [epost, { kravet: true }] },
    });
    const krav = s.krav('frist');
    const rad = s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'frist',
          krav,
          { ...FRIST_FULLT[0], frist_varsel_ok: false },
          { resultat: 'avslaatt', godkjent_dager: 0 }
        ),
      ],
    });
    const punkt = (rad.data.svar as { standpunkter: Data[] }[])[0]!.standpunkter.find(
      (p) => p.hjemmel === '33.4'
    )!;
    expect(punkt).toMatchObject({ gjelder: epost.varsel, mot_varslene: [epost.varsel, krav] });
    const tekst = laast(rad).join(' ').replaceAll('\u00a0', ' ');
    expect(tekst).toContain('varslene i ');
    expect(tekst).toContain('29. september 2026');
    expect(tekst).toContain('brev 2 av 4. oktober 2026');
    expect(s.u().forstaatt).toBe(true);
    punkt.mot_varslene = [epost.varsel];
    expect(s.u().forstaatt).toBe(false);
  });
});

const brev2 = 'brev 2 av 3. oktober 2026';
const brev3 = 'brev 3 av 4. oktober 2026';
const OVERSKRIFT = '2 Varsel om fristforlengelse';
const DET_ER_TAPT = 'Byggherren mener derfor at kravet om fristforlengelse er tapt.';

/** Forholdet i brev 1 og varselet etter § 33.4 i brev 2. */
function medVarselet() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  const varsel = s.u().spor.frist.varsler['33.4']!.id;
  return { s, varsel };
}

const paaVarselet = (varsel: string, v: Data) => ({
  type: 'brev',
  svar: [svar('frist', varsel, v, {}, null)],
});

/** Kravet om fristforlengelse, uten varsel i kravskjemaet: varselet står alt i saken. */
const FRISTKRAVET = {
  type: 'krav',
  spor: 'frist',
  innhold: FRISTKRAV.innhold,
  utdypning: 'Fire uker.',
};

/** Svaret på gjeldende fristkrav med standpunktet `iTide` etter § 33.4, og resultatet kjernen regner ut. */
function svarPaaKravet(s: ReturnType<typeof sak>, iTide: boolean) {
  const u = s.u();
  const k = u.spor.frist.gjeldendeKrav!;
  const v = medFristen({
    frist_varsel_ok: iTide,
    spesifisert_krav_ok: true,
    vilkar_oppfylt: true,
    dager: 20,
  });
  const r = regnUtSvar(
    'frist',
    v,
    { krav: k, paaberopelse: u.spor.forhold.gjeldendeKrav },
    KJERNE.regler
  );
  return { type: 'brev', svar: [svar('frist', k.id, v, r as unknown as Data, null)] };
}

const brevet = (s: ReturnType<typeof sak>) => laast(s.journal.at(-1)!).join('\n\n');

describe('svar på hvert fristvarsel for seg (VS-U146 nr. 12, 14 og 16, VS-U163 nr. 2)', () => {
  it.each([true, false])(
    'svaret på det eldre kravet gjelder ikke et senere fritt varsel (i tide: %s)',
    (iTide) => {
      const { s, varsel } = medVarselet();
      s.send('TE', FRISTKRAVET);
      const krav = s.krav('frist');
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
      const fritt = s.u().spor.frist.varsler['33.4']!.id;
      const eget = s.send('BH', paaVarselet(fritt, { varslet_i_tide: false }));
      expect.soft(innsigelseneFoer(s.u(), 'frist', krav)).toEqual([]);
      expect.soft(tidligereInnsigelser(s.u(), 'frist', krav)).toEqual([]);
      const fullt = s.send('BH', svarPaaKravet(s, iTide));
      expect.soft(brevet(s)).not.toMatch(/gir opp innsigelsen|fastholder innsigelsen/);
      expect
        .soft(standpunkteneTilVarslene(s.u(), 'frist', fritt))
        .toMatchObject([{ gjelder: fritt, iTide: false, dokument: eget.event_id }]);
      expect(standpunkteneTilVarslene(s.u(), 'frist', krav)).toContainEqual({
        gjelder: varsel,
        hjemmel: '33.4',
        iTide,
        dokument: fullt.event_id,
      });
    }
  );

  it('kravsvaret oppgir den faktiske innsigelsen som gis opp', () => {
    const { s, varsel } = medVarselet();
    s.send('BH', paaVarselet(varsel, { varslet_i_tide: false, mener_om_varselet: 'mangler' }));
    s.send('TE', FRISTKRAVET);
    s.send('BH', svarPaaKravet(s, true));
    expect(brevet(s)).toContain('gir opp innsigelsen');
    expect(brevet(s)).toContain('varselet mangler');
    expect(brevet(s)).not.toContain('kom for sent');
  });

  it.each([true, false])(
    'frafallet omfatter begge grunnene og viser til det første brevet (først mangler: %s, VS-U146 nr. 12–14)',
    (mangler) => {
      const { s, varsel } = medVarselet();
      const innsigelse = (mangler: boolean) =>
        mangler
          ? { varslet_i_tide: false, mener_om_varselet: 'mangler' }
          : { varslet_i_tide: false };
      s.send('BH', paaVarselet(varsel, innsigelse(mangler)));
      const revider = (v: Data) =>
        s.send('BH', {
          type: 'revisjon',
          erstatter: s.u().spor.frist.svarPaaVarsler.at(-1)!.id,
          svar: svar('frist', varsel, v, {}, null),
        });
      revider(innsigelse(!mangler));
      const foer = structuredClone(s.journal);
      revider({ varslet_i_tide: true });
      expect(brevet(s)).toContain(
        `gir opp innsigelsen i ${brev3} og gjør ikke gjeldende at varselet mangler, eller at varselet i ${brev2} kom for sent.`
      );
      expect(s.journal.slice(0, -1)).toEqual(foer);
      expect(s.u().forstaatt).toBe(true);
    }
  );

  it.each([
    { fra: 'for_sent', til: 'mangler', sist: 'varselet mangler' },
    { fra: 'mangler', til: 'for_sent', sist: 'kom for sent' },
    { fra: 'for_sent', til: 'for_sent_og_mangler', sist: 'varselet mangler' },
  ])(
    'frafallet gjelder siste standpunkt etter endringen fra $fra til $til (VS-U146 nr. 12–14)',
    ({ fra, til, sist }) => {
      const { s, varsel } = medVarselet();
      const foerst = s.send(
        'BH',
        paaVarselet(varsel, { varslet_i_tide: false, mener_om_varselet: fra })
      );
      const revider = (v: Data) =>
        s.send('BH', {
          type: 'revisjon',
          erstatter: s.u().spor.frist.svarPaaVarsler.at(-1)!.id,
          svar: svar('frist', varsel, v, {}, null),
        });
      revider({ varslet_i_tide: false, mener_om_varselet: til });
      expect(brevet(s)).toContain(sist);
      expect(tidligereInnsigelser(s.u(), 'frist', varsel)).toMatchObject([
        { dokument: foerst.event_id, utfall: 'staar' },
      ]);
      const foer = structuredClone(s.journal);
      revider({ varslet_i_tide: true });
      expect(s.journal.slice(0, -1)).toEqual(foer);
      expect(tidligereInnsigelser(s.u(), 'frist', varsel)).toEqual([]);
      const frafallet = brevet(s)
        .split('\n')
        .find((l) => l.includes('gir opp'))!;
      expect(frafallet).toContain(brev3);
      // Arbeidsvalg. Et uttrykkelig samlet frafall trenger ikke ramse opp grunnene.
      if (!/hele innsigelsen|ingen innsigelse|gir opp innsigelsen i brev 4/.test(brevet(s)))
        expect(brevet(s)).toContain(sist);
    }
  );

  it.each([
    { mot: 'første', iTide: false },
    { mot: 'andre', iTide: false },
    { mot: 'første', iTide: true },
    { mot: 'andre', iTide: true },
  ])(
    'innsigelsen mot det $mot varselet beholder første dato ved revisjon (i tide: $iTide)',
    ({ mot, iTide }) => {
      const { s, varsel } = medVarselet();
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
      const andre = s.u().spor.frist.varsler['33.4']!.id;
      const foerst = s.send(
        'BH',
        paaVarselet(mot === 'første' ? varsel : andre, { varslet_i_tide: false })
      );
      const brev4 = 'brev 4 av 5. oktober 2026';
      s.send('TE', FRISTKRAVET);
      const k = s.krav('frist');
      expect(
        varsleneForFristkravet(s.u(), s.u().spor.frist.gjeldendeKrav!).map((x) => x.id)
      ).toEqual([varsel, andre]);
      const varselet = mot === 'andre' ? 'brev 3 av 4. oktober 2026' : 'brev 2 av 3. oktober 2026';
      const foersteDato = `Byggherren gjorde først gjeldende i ${brev4} at varselet i ${varselet} kom for sent.`;
      s.send('BH', svarPaaKravet(s, false));
      expect(brevet(s)).toContain(foersteDato);
      expect
        .soft(tidligereInnsigelser(s.u(), 'frist', k).filter((x) => x.dag === '2026-10-05'))
        .toMatchObject([
          { hjemmel: '33.4', utfall: 'staar', dokument: foerst.event_id, dag: '2026-10-05' },
        ]);
      const foer = structuredClone(s.journal);
      s.send('BH', {
        type: 'revisjon',
        erstatter: s.u().spor.frist.gjeldendeSvar!.id,
        svar: svarPaaKravet(s, iTide).svar[0],
      });
      expect(s.journal.slice(0, -1)).toEqual(foer);
      expect(s.u().forstaatt).toBe(true);
      expect(brevet(s)).toContain(
        iTide
          ? `gir opp innsigelsen i ${brev4} og gjør ikke gjeldende at varselet i ${varselet} kom for sent.`
          : foersteDato
      );
    }
  );

  it('etter frafall på det andre varselet begynner en ny innsigelse med kravsvaret (VS-U146 nr. 13)', () => {
    const { s } = medVarselet();
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const andre = s.u().spor.frist.varsler['33.4']!.id;
    s.send('BH', paaVarselet(andre, { varslet_i_tide: false }));
    s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.frist.svarPaaVarsler[0]!.id,
      svar: svar('frist', andre, { varslet_i_tide: true }, {}, null),
    });
    s.send('TE', FRISTKRAVET);
    const nytt = s.send('BH', svarPaaKravet(s, false));
    expect(brevet(s)).not.toContain('jf. innsigelsen');
    expect(tidligereInnsigelser(s.u(), 'frist', s.krav('frist'))).toMatchObject(
      [1, 2].map(() => ({ dokument: nytt.event_id, dag: '2026-10-08' }))
    );
    s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.frist.gjeldendeSvar!.id,
      svar: svarPaaKravet(s, true).svar[0],
    });
    expect(brevet(s)).toContain('gir opp innsigelsen i brev 7 av 8. oktober 2026');
  });

  it('to svar i fristen i ett brev må gjelde to frie varsler (VS-U146 nr. 16, #2451)', () => {
    const { s } = medVarselet();
    s.send('TE', FRISTKRAVET);
    const nytt = () => {
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
      return s.u().spor.frist.varsler['33.4']!.id;
    };
    const a = nytt();
    const b = nytt();
    const eget = (id: string) => svar('frist', id, { varslet_i_tide: false }, {}, null);
    const krav = svarPaaKravet(s, true);
    expect(s.avvist('BH', krav)).toBeNull();
    expect(s.avvist('BH', { type: 'brev', svar: [eget(a), ...krav.svar] })).toBe(
      'FEIL_KRAVREFERANSE'
    );
    s.send('BH', { type: 'brev', svar: [eget(a), eget(b)] });
    expect(s.u().spor.frist.svarPaaVarsler.map((x) => x.gjelder)).toEqual([a, b]);
    for (const id of [a, b])
      expect(innsigelseneFoer(s.u(), 'frist', id).map((x) => x.gjelder)).toEqual([id]);
  });

  it('skiller manglende rettidighet fra en grunn uten innsigelse (VS-U146 nr. 14 og 16)', () => {
    const { s, varsel } = medVarselet();
    const grunn = (v: Data) =>
      s.avvisning('BH', paaVarselet(varsel, { mener_om_varselet: 'mangler', ...v }))?.melding;
    expect
      .soft(grunn({ varslet_i_tide: true }))
      .toContain('varselet.mener_om_varselet: gjelder bare når byggherren har en innsigelse');
    expect.soft(grunn({})).toContain('varselet.varslet_i_tide: mangler');
    expect(grunn({})).toContain('varselet.mener_om_varselet');
    expect(grunn({ varslet_i_tide: false })).toBeUndefined();
  });

  it.each(['mangler', 'for_sent_og_mangler'] as const)(
    'innsigelsen «%s» gjelder bare varselet og kan gis opp i neste brev',
    (mener) => {
      const { s, varsel } = medVarselet();
      const kommando = paaVarselet(varsel, { varslet_i_tide: false, mener_om_varselet: mener });
      const utkast = kommando.svar[0] as unknown as Svarutkast;
      expect
        .soft(spoersmaalIVarselsvaret(utkast, { id: varsel, hjemmel: '33.4' }, s.u()))
        .toMatchObject({
          ugyldig: [],
          ubesvart: [],
        });
      expect(s.avvisning('BH', kommando)).toBeNull();
      const sendt = s.send('BH', kommando);
      const foer = structuredClone(sendt.data);
      const u = s.u();
      expect(u.forstaatt).toBe(true);
      const [svaret] = u.spor.frist.svarPaaVarsler;
      expect(svaret.standpunkter).toEqual([
        expect.objectContaining({
          art: 'rettidighet',
          gjelder: varsel,
          hjemmel: '33.4',
          iTide: false,
          mener,
        }),
      ]);
      expect(svaret.beslutningsgrunnlag.sammenfall).toBe(false);
      expect(u.spor.frist.gjeldendeSvar).toBeNull();
      expect(handlinger(u, 'TE')).not.toContain('godta:frist');
      const tekst = brevet(s);
      expect(tekst).toContain('33.4');
      expect(tekst).toContain('varselet mangler');
      expect(tekst.includes('kom for sent')).toBe(mener === 'for_sent_og_mangler');
      expect(tekst).toContain(DET_ER_TAPT);
      s.send('BH', {
        type: 'revisjon',
        erstatter: svaret.id,
        svar: svar('frist', varsel, { varslet_i_tide: true }, {}, null),
      });
      expect(brevet(s)).toContain('gir opp innsigelsen');
      expect(brevet(s)).toContain('mangler');
      expect(brevet(s).includes('kom for sent')).toBe(mener === 'for_sent_og_mangler');
      expect(sendt.data).toEqual(foer);
      expect(s.u().forstaatt).toBe(true);
    }
  );

  it.each([
    { varslet_i_tide: true, mener_om_varselet: 'mangler' },
    { varslet_i_tide: false, mener_om_varselet: 'ukjent' },
  ])('avviser $mener_om_varselet med varslet_i_tide=$varslet_i_tide av riktig grunn', (v) => {
    const { s, varsel } = medVarselet();
    const foer = structuredClone(s.journal);
    const avvisning = s.avvisning('BH', paaVarselet(varsel, v));
    expect(avvisning).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('mener_om_varselet'),
    });
    expect.soft(avvisning?.melding).not.toContain('kjernen leser ikke feltet');
    expect(s.journal).toEqual(foer);
    const gyldig = { varslet_i_tide: false, mener_om_varselet: 'mangler' };
    expect(s.avvisning('BH', paaVarselet(varsel, gyldig))).toBeNull();
  });

  it('brev og dokument kan ikke besvares likt før, under og etter et krav (OV-U150 nr. 6)', () => {
    const { s, varsel } = medVarselet();
    const d = dokument(s, '33.4', '2026-09-29');
    const medBrev = paaVarselet(varsel, { varslet_i_tide: false });
    const medDokument = paaVarselet(d.varsel, { varslet_i_tide: false });
    expect(s.avvist('BH', medBrev)).toBeNull();
    expect(s.avvist('BH', medDokument)).toBe('INGEN_VARSEL');
    s.send('TE', { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [d] } });
    expect(s.avvist('BH', medBrev)).toBe('KRAVET_BYGGER_PAA_VARSELET');
    expect.soft(s.avvist('BH', medDokument)).toBe('KRAVET_BYGGER_PAA_VARSELET');
    s.send('TE', { type: 'trekk', spor: 'frist' });
    expect(s.avvist('BH', medDokument)).toBe('INGEN_VARSEL');
    expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${d.varsel}`);
    s.send('BH', medBrev);
    expect(s.u().spor.frist.svarPaaVarsler).toMatchObject([{ gjelder: varsel }]);
  });

  it.each([false, true])(
    'varselet i selve kravet kan besvares etter trekk, også med et tidligere brev (%s)',
    (tidligere) => {
      const s = tidligere ? medVarselet().s : paaberopt();
      s.send(
        'TE',
        tidligere
          ? { ...FRISTKRAV, innhold: { ...FRISTKRAV.innhold, viser_til: [{ kravet: true }] } }
          : FRISTKRAV
      );
      const krav = s.krav('frist');
      const eget = paaVarselet(krav, { varslet_i_tide: false });
      expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${krav}`);
      s.send('TE', { type: 'trekk', spor: 'frist' });
      expect.soft(handlinger(s.u(), 'BH')).toContain(`svare:${krav}`);
      expect(s.avvisning('BH', eget)).toBeNull();
      s.send('BH', eget);
      const u = s.u();
      expect(u.forstaatt).toBe(true);
      expect(u.spor.frist.gjeldendeKrav).toBeNull();
      expect(u.spor.frist.gjeldendeSvar).toBeNull();
      expect(u.spor.frist.svarPaaVarsler).toMatchObject([{ gjelder: krav }]);
      expect(handlinger(u, 'BH')).toContain(`revidere:${krav}`);
      expect(brevet(s)).toContain(tidligere ? brev3 : brev2);
    }
  );

  it('et svar på ett av to frie varsler kan bare erstatte svaret på det samme varselet', () => {
    const { s, varsel: a } = medVarselet();
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const b = s.u().spor.frist.varsler['33.4']!.id;
    for (const id of [a, b]) s.send('BH', paaVarselet(id, { varslet_i_tide: false }));
    const [svarA, svarB] = s.u().spor.frist.svarPaaVarsler;
    const frafall = (erstatter: string) => ({
      type: 'revisjon',
      erstatter,
      svar: svar('frist', b, { varslet_i_tide: true }, {}, null),
    });
    expect(s.avvist('BH', frafall(svarA.id))).toBe('FEIL_SVARREFERANSE');
    s.send('BH', frafall(svarB.id));
    expect(s.u().spor.frist.svarPaaVarsler).toMatchObject([
      { gjelder: a, erstatter: null },
      { gjelder: b, erstatter: null },
      { gjelder: b, erstatter: svarB.id },
    ]);
    expect(s.u().forstaatt).toBe(true);
  });

  it.each(['før', 'etter'])(
    'TE godtar 10 av 20 dager %s et senere fritt varsel og svaret på det (MM-U60 nr. 1)',
    (naar) => {
      const { s, varsel } = medVarselet();
      s.send('TE', FRISTKRAV);
      const krav = s.krav('frist');
      const rad = s.send('BH', {
        type: 'brev',
        svar: [
          svar(
            'frist',
            krav,
            { ...FRIST_FULLT[0], dager: 10 },
            { resultat: 'delvis_godkjent', godkjent_dager: 10 }
          ),
        ],
      });
      const opprinnelig = structuredClone(rad.data);
      const foer = s.u().spor.frist.gjeldendeSvar!;
      const godtaSvar = (id: string) => ({
        type: 'aksept',
        spor: 'frist',
        svar: id,
        regelversjon: KJERNE.regler.versjon,
      });
      if (naar === 'før') s.send('TE', godtaSvar(foer.id));
      const aksept = s.u().spor.frist.enighet;
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
      const fritt = s.u().spor.frist.varsler['33.4']!.id;
      expect(s.avvist('BH', paaVarselet(varsel, { varslet_i_tide: false }))).toBe(
        'KRAVET_BYGGER_PAA_VARSELET'
      );
      s.send('BH', paaVarselet(fritt, { varslet_i_tide: false }));
      const u = s.u();
      expect(u.forstaatt).toBe(true);
      expect(u.spor.frist.gjeldendeSvar).toEqual(foer);
      expect(u.spor.frist.enighet).toEqual(aksept);
      expect(u.spor.frist.svarPaaVarsler).toMatchObject([{ gjelder: fritt, erstatter: null }]);
      if (naar === 'etter') {
        expect(s.avvist('TE', godtaSvar(u.spor.frist.svarPaaVarsler[0]!.id))).toBe(
          'IKKE_GJELDENDE_SVAR'
        );
        s.send('TE', godtaSvar(foer.id));
      }
      expect(s.u().spor.frist.enighet?.grunnlag).toMatchObject({
        svar: foer.id,
        kilde: 'aksept',
        utfall: { frister: [{ dager: 10 }] },
      });
      expect(rad.data).toEqual(opprinnelig);
    }
  );
});

describe('svaret på varselet etter punkt 33.4 som står alene (VS-U96 punkt 32 og 33)', () => {
  it('byggherren får tilbud om å svare på varselet, ikke om å erstatte et svar som ikke finnes', () => {
    const { s, varsel } = medVarselet();
    expect(handlinger(s.u(), 'BH')).toContain(`svare:${varsel}`);
    expect(handlinger(s.u(), 'BH')).not.toContain(`revidere:${varsel}`);
    expect(handlinger(s.u(), 'TE')).not.toContain(`svare:${varsel}`);
  });

  it('byggherren kan si at varselet kom for sent; svaret er et svar i fristen på varselet, ikke på et krav (punkt 32, VS-U79)', () => {
    const { s, varsel } = medVarselet();
    s.send('BH', paaVarselet(varsel, { varslet_i_tide: false }));
    const [svaret] = s.u().spor.frist.svarPaaVarsler;
    expect(svaret.gjelder).toBe(varsel);
    expect(svaret.standpunkter).toEqual([
      expect.objectContaining({
        art: 'rettidighet',
        gjelder: varsel,
        hjemmel: '33.4',
        iTide: false,
      }),
    ]);
    expect(s.u().spor.frist.svar, 'svaret på varselet er ikke et svar på et krav').toEqual([]);
    expect(svaret.beslutningsgrunnlag.sammenfall).toBe(false);
    expect(elementenesSpor(s.u()).get(svaret.id)).toBe('frist');
    const rad = s.journal.at(-1)!;
    expect(rad.data.brevtittel).toBe('Svar på varsel om fristforlengelse i sak KOE-17');
    expect(laast(rad)[1]).toBe(
      `${OVERSKRIFT}\n\nVarselet punkt\u00a033.4 Byggherren gjør gjeldende at varselet i ${brev2} kom for sent. ${DET_ER_TAPT}`
    );
  });

  it('VS-U110: svaret som bare sier at varselet kom i tide, uten en påberopelse å gi opp, avvises', () => {
    const { s, varsel } = medVarselet();
    expect(s.avvist('BH', paaVarselet(varsel, { varslet_i_tide: true }))).toBe('INGEN_INNSIGELSE');
    expect(s.u().spor.frist.svarPaaVarsler).toEqual([]);
  });

  it('et nytt svar på varselet erstatter det forrige og gir opp innsigelsen uttrykkelig (punkt 32 og 33)', () => {
    const { s, varsel } = medVarselet();
    s.send('BH', paaVarselet(varsel, { varslet_i_tide: false }));
    const [svaret] = s.u().spor.frist.svarPaaVarsler;
    expect(handlinger(s.u(), 'BH')).toContain(`revidere:${varsel}`);
    expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${varsel}`);
    expect(s.avvist('BH', paaVarselet(varsel, { varslet_i_tide: true }))).toBe('ALLEREDE_SVART');
    s.send('BH', {
      type: 'revisjon',
      erstatter: svaret.id,
      svar: svar('frist', varsel, { varslet_i_tide: true }, {}, null),
    });
    expect(laast(s.journal.at(-1)!)[1]).toBe(
      `${OVERSKRIFT}\n\nDette er byggherrens nye svar. Byggherrens forrige svar står i ${brev3}.\n\nVarselet punkt\u00a033.4 Byggherren gir opp innsigelsen i ${brev3} og gjør ikke gjeldende at varselet i ${brev2} kom for sent.`
    );
    expect(s.u().spor.frist.svarPaaVarsler.map((x) => x.erstatter)).toEqual([null, svaret.id]);
  });

  it.each([
    ['uten standpunktet til varselet', {}, 'varselet.varslet_i_tide: mangler'],
    [
      'med et felt kjernen ikke leser',
      { varslet_i_tide: false, godtar_justering: true },
      'varselet.godtar_justering',
    ],
    [
      'med et standpunkt som verken er true eller false',
      { varslet_i_tide: 'nei' },
      'varselet.varslet_i_tide: er verken true eller false',
    ],
  ])('svaret %s avvises (punkt 32)', (_, vurderinger, melding) => {
    const { s, varsel } = medVarselet();
    const a = s.avvisning('BH', paaVarselet(varsel, vurderinger));
    expect(a?.regel).toBe('UGYLDIG_VURDERING');
    expect(a?.melding).toContain(melding);
  });

  it('svaret på varselet avvises når kravet bygger på det (VS-U146 punkt 16)', () => {
    const { s, varsel } = medVarselet();
    const kommando = paaVarselet(varsel, { varslet_i_tide: false });
    expect(s.avvist('BH', kommando)).toBeNull();
    s.send('TE', FRISTKRAVET);
    expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${varsel}`);
    expect(s.avvist('BH', kommando)).toBe('KRAVET_BYGGER_PAA_VARSELET');
  });

  it('et nytt svar på varselet avvises når kravet bygger på det (VS-U146 punkt 16)', () => {
    const { s, varsel } = medVarselet();
    s.send('BH', paaVarselet(varsel, { varslet_i_tide: false }));
    const [svaret] = s.u().spor.frist.svarPaaVarsler;
    const nytt = {
      type: 'revisjon',
      erstatter: svaret.id,
      svar: svar('frist', varsel, { varslet_i_tide: true }, {}, null),
    };
    expect(s.avvist('BH', nytt)).toBeNull();
    s.send('TE', FRISTKRAVET);
    expect(handlinger(s.u(), 'BH')).not.toContain(`revidere:${varsel}`);
    expect(s.avvist('BH', nytt)).toBe('KRAVET_BYGGER_PAA_VARSELET');
  });

  it('svaret på varselet med en akseptfrist avvises, fordi det ikke godkjenner dager (HF-U23, punkt 32)', () => {
    const { s, varsel } = medVarselet();
    const medFrist = paaVarselet(varsel, { varslet_i_tide: false });
    (medFrist.svar[0] as Data).akseptfrist = '2026-12-15';
    expect(s.avvist('BH', medFrist)).toBe('AKSEPTFRIST_IKKE_TILLATT');
  });

  it('et svar på kravet uten dagene i standpunktet er ikke forstått, og varselet kan stå alene (FM-50, MM-U2)', () => {
    const rettidighet = {
      id: 'r',
      art: 'rettidighet',
      gjelder: 'v',
      hjemmel: '33.4',
      i_tide: false,
    };
    const dager = { id: 'd', art: 'dager', gjelder: 'f' };
    expect(() => standpunkterISvaret('frist', { standpunkter: [rettidighet, dager] })).toThrow(
      Uforstaatt
    );
    expect(
      standpunkterISvaret('frist', { standpunkter: [rettidighet] }),
      'kontrollsak: svaret på varselet'
    ).toHaveLength(1);
  });

  it('svaret kan ikke gis i vederlaget (VS-U79)', () => {
    const { s, varsel } = medVarselet();
    expect(
      s.avvist('BH', {
        type: 'brev',
        svar: [svar('vederlag', varsel, { varslet_i_tide: false }, {}, null)],
      })
    ).not.toBeNull();
  });
});

describe('innsigelsen i svaret på varselet etter punkt 33.4 står mot svaret på kravet (VS-U96 punkt 7, 9, 10 og 34)', () => {
  /** Varselet i brev 2, svaret på det i brev 3 og kravet i brev 4. */
  // VS-U110: «i tide» i svaret på varselet gir opp en påberopelse i et svar før.
  function medInnsigelsen(oppgitt: boolean) {
    const { s, varsel } = medVarselet();
    s.send('BH', paaVarselet(varsel, { varslet_i_tide: false }));
    if (oppgitt)
      s.send('BH', {
        type: 'revisjon',
        erstatter: s.u().spor.frist.svarPaaVarsler[0]!.id,
        svar: svar('frist', varsel, { varslet_i_tide: true }, {}, null),
      });
    s.send('TE', FRISTKRAVET);
    return s;
  }
  const omVarselet = `varselet i ${brev2}`;

  it('svaret på kravet viser til innsigelsen i svaret på varselet og gjentar den (punkt 9 og 34)', () => {
    const s = medInnsigelsen(false);
    s.send('BH', svarPaaKravet(s, false));
    expect(brevet(s)).toContain(
      `Byggherren gjør gjeldende at ${omVarselet} kom for sent, jf. innsigelsen i ${brev3}`
    );
  });

  it('svaret på kravet gir opp innsigelsen i svaret på varselet uttrykkelig (punkt 10 og 34)', () => {
    const s = medInnsigelsen(false);
    s.send('BH', svarPaaKravet(s, true));
    expect(brevet(s)).toContain(
      `Byggherren gir opp innsigelsen i ${brev3} og gjør ikke gjeldende at ${omVarselet} kom for sent.`
    );
  });

  it('VS-U108: etter at svaret på varselet ga opp innsigelsen, står varselet i tide ikke i svaret på kravet, og svaret viser ikke til noen innsigelse (kontrollsak, punkt 8)', () => {
    const s = medInnsigelsen(true);
    s.send('BH', svarPaaKravet(s, true));
    expect(brevet(s)).not.toContain(
      `Byggherren gjør ikke gjeldende at ${omVarselet} kom for sent.`
    );
    expect(brevet(s)).not.toContain('gir opp innsigelsen');
  });
});

describe('innsigelsen mot varselet etter punkt 33.4 i skjemaet for svaret på kravet (VS-U146 punkt 12 og 13)', () => {
  const lagene = (s: ReturnType<typeof sak>, vurderinger: Data) =>
    skjemaForUtkastet(
      svar('frist', s.krav('frist'), vurderinger) as Svarutkast & { spor: 'frist' },
      s.u(),
      KJERNE.regler
    );
  const varselet = (s: ReturnType<typeof sak>, vurderinger: Data) =>
    lagene(s, vurderinger).standpunkter.find((l) => l.hjemmel === '33.4')!;

  const vilkaarForDager = (s: ReturnType<typeof sak>, v: Data) =>
    lagene(s, { frister: [{}], ...v }).standpunkter.find((p) => p.art === 'dager')!.forutsetninger;

  it('skjemaet viser brevet der byggherren gjorde innsigelsen mot varselet', () => {
    const { s, varsel } = medVarselet();
    s.send('BH', paaVarselet(varsel, { varslet_i_tide: false }));
    s.send('TE', FRISTKRAVET);
    const { dokument } = s.u().spor.frist.svarPaaVarsler[0]!;
    expect(innsigelsenMotFristvarselet(s.u())).toEqual({ gjelder: varsel, dokument });
  });

  it('innsigelsen mot et fritt varsel påvirker dagene først når byggherren gjentar den', () => {
    const { s, varsel } = medVarselet();
    s.send('BH', paaVarselet(varsel, { varslet_i_tide: false }));
    s.send('TE', FRISTKRAVET);
    const v = varselet(s, { frister: [{}] });
    expect(v.besvart, 'byggherren må fortsatt svare på spørsmålet').toBe(false);
    expect(v.forutsetninger).toEqual([]);
    expect(vilkaarForDager(s, {})).not.toContainEqual({ innsigelse: '33.4' });
    expect(vilkaarForDager(s, { frist_varsel_ok: false })).toContainEqual({ innsigelse: '33.4' });
    expect(vilkaarForDager(s, { frist_varsel_ok: true })).not.toContainEqual({
      innsigelse: '33.4',
    });
  });

  it('en ny kravversjon viser til det tidligere brevet uten å overta innsigelsen', () => {
    const { s } = medVarselet();
    s.send('TE', FRISTKRAVET);
    s.send('BH', svarPaaKravet(s, false));
    const brev4 = s.u().spor.frist.svar[0]!.dokument;
    s.send('TE', { ...FRISTKRAVET, utdypning: 'Fem uker.' });
    expect(innsigelsenMotFristvarselet(s.u())?.dokument).toBe(brev4);
    expect(vilkaarForDager(s, {})).not.toContainEqual({ innsigelse: '33.4' });
  });

  it('byggherren svarer ikke for seg på varselet i kravet mens kravet står (VS-U146 punkt 16)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', FRISTKRAVET);
    const krav = s.u().spor.frist.gjeldendeKrav!.id;
    const forSeg = svar('frist', krav, { varslet_i_tide: false }, {}, null);
    expect(s.avvist('BH', { type: 'brev', svar: [forSeg] })).toBe('KRAVET_BYGGER_PAA_VARSELET');
  });

  it('kontrollsak: uten innsigelse regnes det ubesvarte spørsmålet som uten innsigelse (S1-A, punkt 8)', () => {
    const { s } = medVarselet();
    s.send('TE', FRISTKRAVET);
    expect(innsigelsenMotFristvarselet(s.u())).toBeNull();
    expect(vilkaarForDager(s, {})).not.toContainEqual({ innsigelse: '33.4' });
  });

  it('innsigelsen som er gitt opp i et nytt svar på varselet, står ikke (punkt 10 og 33)', () => {
    const { s, varsel } = medVarselet();
    s.send('BH', paaVarselet(varsel, { varslet_i_tide: false }));
    const forrige = s.u().spor.frist.svarPaaVarsler[0]!.id;
    s.send('BH', {
      type: 'revisjon',
      erstatter: forrige,
      svar: svar('frist', varsel, { varslet_i_tide: true }, {}, null),
    });
    s.send('TE', FRISTKRAVET);
    expect(innsigelsenMotFristvarselet(s.u())).toBeNull();
  });
});

describe('forespørselen etter punkt 33.6.2 fastholder innsigelsen i svaret på varselet etter punkt 33.4 (VS-U96 punkt 34, LV-U84 punkt 18)', () => {
  const foresporsel = {
    type: 'foresporsel',
    spor: 'frist',
    hjemmel: '33.6.2',
    gjelder: 'Forsinket levering av tegninger.',
  };

  it('forespørselen sier at byggherren fastholder innsigelsen, med brevet den ble gjort gjeldende i', () => {
    const { s, varsel } = medVarselet();
    s.send('BH', paaVarselet(varsel, { varslet_i_tide: false }));
    s.send('BH', foresporsel);
    expect(brevet(s)).toContain(
      `Byggherren fastholder innsigelsen i ${brev3} om at varselet om fristforlengelse i ${brev2} kom for sent (punkt\u00a033.4). Forespørselen sendes for det tilfellet at innsigelsen ikke fører frem.`
    );
  });

  it('en innsigelse byggherren har gitt opp, fastholdes ikke (kontrollsak)', () => {
    const { s, varsel } = medVarselet();
    s.send('BH', paaVarselet(varsel, { varslet_i_tide: false }));
    const [svaret] = s.u().spor.frist.svarPaaVarsler;
    s.send('BH', {
      type: 'revisjon',
      erstatter: svaret.id,
      svar: svar('frist', varsel, { varslet_i_tide: true }, {}, null),
    });
    s.send('BH', foresporsel);
    expect(brevet(s)).not.toContain('fastholder');
  });
});

describe('byggherrens standpunkt til varselet etter punkt 33.4 før et nytt svar på det (VS-U96 punkt 33 og 34, OV-U123)', () => {
  const standpunktet = (s: ReturnType<typeof sak>) =>
    standpunkteneTilVarslene(s.u(), 'frist').find((x) => x.hjemmel === '33.4');

  it('uten svar på varselet er det ikke noe standpunkt', () => {
    const { s } = medVarselet();
    expect(standpunktet(s)).toBeUndefined();
  });
});

describe('utkastflaten for svaret på varselet etter punkt 33.4 leser det kjernen krever (#2821)', () => {
  const utkast = (gjelder: string, vurderinger: Data): Svarutkast =>
    ({
      spor: 'frist',
      gjelder,
      regelversjon: KJERNE.regler.versjon,
      vurderinger,
      resultat: {},
    }) as Svarutkast;

  const felt = (x: { spoersmaal: string }[]) => x.map((y) => y.spoersmaal);

  it('projeksjonen og avvisningen gir samme felt, også INGEN_INNSIGELSE (VS-U110, #2821)', () => {
    const { s, varsel } = medVarselet();
    const valg: Data[] = [
      {},
      { varslet_i_tide: true },
      { varslet_i_tide: false },
      { varslet_i_tide: false, godtar_justering: true },
    ];
    for (const v of valg) {
      const lag = spoersmaalIVarselsvaret(
        utkast(varsel, v),
        { id: varsel, hjemmel: '33.4' },
        s.u()
      );
      const avvist = s.avvisning('BH', paaVarselet(varsel, v));
      const projeksjon = [...felt(lag.ubesvart), ...felt(lag.ugyldig)];
      if (avvist === null) {
        expect(projeksjon, `${JSON.stringify(v)} godtas`).toEqual([]);
      } else if (avvist.regel === 'INGEN_INNSIGELSE') {
        expect(projeksjon, `${JSON.stringify(v)} INGEN_INNSIGELSE`).toEqual(['varslet_i_tide']);
      } else {
        expect(avvist.regel, JSON.stringify(v)).toBe('UGYLDIG_VURDERING');
        for (const f of projeksjon) expect(avvist.melding).toContain(`varselet.${f}`);
        expect(projeksjon.length).toBeGreaterThan(0);
      }
    }
  });

  it('kontrollsak: et tomt svar krever rettidigheten (VS-U96 punkt 32)', () => {
    const { s, varsel } = medVarselet();
    const lag = spoersmaalIVarselsvaret(utkast(varsel, {}), { id: varsel, hjemmel: '33.4' }, s.u());
    expect(felt(lag.stilt)).toEqual(['varslet_i_tide']);
    expect(felt(lag.ubesvart)).toEqual(['varslet_i_tide']);
    expect(felt(lag.ugyldig)).toEqual([]);
  });

  it('fastholder dagens skille: en rettidighet som verken er true eller false, er ugyldig og ikke ubesvart (#2821, KE-16 i #2867)', () => {
    const { s, varsel } = medVarselet();
    const lag = spoersmaalIVarselsvaret(
      utkast(varsel, { varslet_i_tide: 'ja' }),
      { id: varsel, hjemmel: '33.4' },
      s.u()
    );
    expect(felt(lag.ugyldig)).toEqual(['varslet_i_tide']);
    expect(felt(lag.ubesvart)).toEqual([]);
  });
});
