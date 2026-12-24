/**
 * Byggherrens svar på et varsel etter punkt 34.3.3 første ledd eller 34.4 som står alene (G-9 i
 * BF-14, #2177). Svaret er et vanlig svar i sporet vederlag, og `gjelder` er varselet (VS-U79).
 * Innholdet står i VS-U77 punkt 30–35.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { elementenesSpor, handlinger } from '../kommandoer/handlinger.ts';
import { lagForVarselsvaret } from '../kommandoer/lag.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { sakenNaa } from '../utledning/rettingen.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { UgyldigVurdering } from '../regler/feil.ts';
import { blankettrammeI } from '../format/leser.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { KJERNE } from '../versjon.ts';
import { erSvarPaaVarselet, Journalen } from '../frosset/brevdeler.ts';
import {
  FOELGEN,
  KLAR_OVER,
  laast,
  PAABEROPELSE,
  sak,
  svar,
  tilbud,
  type Data,
  utenFelt,
} from './brevsak.ts';

const sendVarsel = (hjemmel: '34.3.3' | '34.4') => ({
  type: 'send_varsel',
  varsler: [{ hjemmel, arbeid: 'Graving ved kum 4' }],
});

/** Byggherrens svar lagt til med datoen det ble sendt (OV-U98, OV-U105). */
const lagtTil = (sendt: string, svarene: Data[], erstatter?: string) => ({
  type: erstatter ? 'revisjon' : 'brev',
  ...(erstatter ? { erstatter, svar: svarene[0] } : { svar: svarene }),
  sendt,
  korrespondansetype: 'e_post',
  beskrivelse: 'Svar på varselet',
  dokumentasjon: [randomUUID()],
});

const dagen = (s: ReturnType<typeof sak>) => s.journal.at(-1)!.tidsstempel.slice(0, 10);

function medVarsel(hjemmel: '34.3.3' | '34.4') {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', sendVarsel(hjemmel));
  const varsel = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
  return { s, varsel };
}

const vederlagskrav = (kravposter: Data[]) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter },
});

/** Svaret på gjeldende vederlagskrav, med `postsvar` som svaret på hver kravpost, ellers godkjent, og resultatet kjernen regner ut. */
function svarPaaKravet(s: ReturnType<typeof sak>, vurderinger: Data, postsvar?: Data) {
  const u = s.u();
  const k = u.spor.vederlag.gjeldendeKrav!;
  const v = {
    ...vurderinger,
    kravposter: kravposterI(k).map((p) => ({
      gjelder: p.id,
      ...(postsvar ?? { aksepterer: true, vurdering: 'godkjent', godkjent_beloep: p.beloep }),
    })),
  };
  let resultat: Data = {};
  try {
    const r = regnUtSvar(
      'vederlag',
      v,
      { krav: k, paaberopelse: u.spor.forhold.gjeldendeKrav },
      KJERNE.regler
    );
    resultat = { resultat: r.resultat, godkjent_beloep: r.godkjent_beloep };
    if ('subsidiaert_godkjent_beloep' in r)
      resultat.subsidiaert_godkjent_beloep = r.subsidiaert_godkjent_beloep;
    if ('poster' in r) resultat.poster = r.poster;
  } catch (e) {
    if (!(e instanceof UgyldigVurdering)) throw e;
  }
  return { type: 'brev', svar: [svar('vederlag', k.id, v, resultat, null)] };
}

const feltet = {
  '34.1.2': 'hovedkrav_varslet_i_tide',
  '34.1.3': 'produktivitet_varslet_i_tide',
} as const;
/** Svaret på kravet med standpunktet `iTide` til varselet, eller uten det. */
const vurderingene = (hjemmel: '34.1.2' | '34.1.3', iTide?: boolean): Data => ({
  ...(hjemmel === '34.1.3'
    ? {
        hovedkrav_varslet_i_tide: true,
        produktivitet_aksepterer: true,
        produktivitet_vurdering: 'godkjent',
        ...(iTide === false ? { produktivitet_begrenset_beloep: 10000 } : {}),
      }
    : {}),
  ...(iTide === undefined ? {} : { [feltet[hjemmel]]: iTide }),
});

describe('svaret på varselet etter punkt 34.3.3 som står alene (VS-U77 punkt 30, VS-U79)', () => {
  it('byggherren får tilbud om å svare på varselet, ikke om å erstatte et svar som ikke finnes (punkt 33)', () => {
    const { s, varsel } = medVarsel('34.3.3');
    const bh = handlinger(s.u(), 'BH');
    expect(bh).toContain(`svare:${varsel}`);
    expect(bh).not.toContain(`revidere:${varsel}`);
    expect(handlinger(s.u(), 'TE')).not.toContain(`svare:${varsel}`);
  });

  it('svaret er et svar i vederlaget med standpunktene til varselet og justeringen, begge med varselet som gjelder (VS-U79)', () => {
    const { s, varsel } = medVarsel('34.3.3');
    s.send(
      'BH',
      lagtTil(dagen(s), [
        svar('vederlag', varsel, { varslet_i_tide: false, godtar_justering: false }, {}, null),
      ])
    );
    const [svaret] = s.u().spor.vederlag.svarPaaVarsler;
    expect(svaret.gjelder).toBe(varsel);
    expect(svaret.standpunkter.map((p) => [p.art, 'gjelder' in p && p.gjelder])).toEqual([
      ['rettidighet', varsel],
      ['justering', varsel],
    ]);
    expect(s.u().spor.vederlag.svar, 'svaret på varselet er ikke et svar på et krav').toEqual([]);
    expect(svaret.beslutningsgrunnlag.sammenfall).toBe(false);
    // VS-U4: innsigelsen prinsipalt og justeringen subsidiært.
    expect(svaret.beslutningsgrunnlag.virkninger.map((v) => v.virkning)).toEqual([1, 2]);
    expect(svaret.beslutningsgrunnlag.linje).toBe(
      'Byggherrens standpunkt: prinsipalt varselet etter punkt 34.3.3 kom for sent, subsidiært justeringen av enhetsprisene bestridt (punkt 34.3.2).'
    );
    expect(handlinger(s.u(), 'BH')).toEqual(expect.arrayContaining([`revidere:${varsel}`]));
    expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${varsel}`);
  });

  it('svaret på varselet etter punkt 34.3.3 må ha standpunktet til justeringen (punkt 30), og kan si uttrykkelig at varselet kom i tide (svar 3 A)', () => {
    const { s, varsel } = medVarsel('34.3.3');
    expect(
      s.avvisning(
        'BH',
        lagtTil(dagen(s), [svar('vederlag', varsel, { varslet_i_tide: false }, {}, null)])
      )?.melding ?? ''
    ).toContain('varselet.godtar_justering');
    expect(
      s.avvist(
        'BH',
        lagtTil(dagen(s), [
          svar('vederlag', varsel, { varslet_i_tide: true, godtar_justering: true }, {}, null),
        ])
      )
    ).toBeNull();
  });

  it('svaret kan ikke gis etter svaret på en ny kravversjon der kravposten beholder varselet fra den forrige uten valg (VS-U96 punkt 23 og 33)', () => {
    const { s, varsel } = medVarsel('34.3.3');
    const post = { beskrivelse: 'Spunt', oppgjoersform: 'enhetspriser', justert: true };
    s.send('TE', vederlagskrav([{ ...post, varsel: { art: 'gitt', varsel } }]));
    s.send('TE', vederlagskrav([{ ...post, betegnelse: 'P1' }]));
    expect(
      kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0].varsel,
      'forutsetning: ingen valg i den nye versjonen'
    ).toBeUndefined();
    expect(handlinger(s.u(), 'BH'), 'kontrollsaken: ikke besvart').toContain(`svare:${varsel}`);
    s.send('BH', svarPaaKravet(s, {}, { aksepterer: true, godtar_justering: true }));
    expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${varsel}`);
  });

  it('svaret kan gis etter kravversjonen med en kravpost som gjelder varselet, til byggherren har svart på den (VS-U96 punkt 33)', () => {
    const { s, varsel } = medVarsel('34.3.3');
    s.send(
      'TE',
      vederlagskrav([
        {
          beskrivelse: 'Spunt',
          oppgjoersform: 'enhetspriser',
          justert: true,
          varsel: { art: 'gitt', varsel },
        },
      ])
    );
    const svaret = (sendt: string) =>
      s.avvist(
        'BH',
        lagtTil(sendt, [
          svar('vederlag', varsel, { varslet_i_tide: false, godtar_justering: false }, {}, null),
        ])
      );
    const foerSvaretPaaKravet = dagen(s);
    expect(handlinger(s.u(), 'BH')).toContain(`svare:${varsel}`);
    expect(svaret(foerSvaretPaaKravet)).toBeNull();
    s.send('BH', svarPaaKravet(s, {}, { aksepterer: true, godtar_justering: true }));
    expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${varsel}`);
    expect(svaret(dagen(s))).toBe('KRAVET_ER_BESVART');
    // OV-U98: et svar lagt til, sendt før byggherren svarte på kravet, prøves mot svarene da.
    expect(dagen(s) > foerSvaretPaaKravet, 'forutsetning: svaret på kravet er sendt senere').toBe(
      true
    );
    expect(svaret(foerSvaretPaaKravet)).toBeNull();
  });
});

describe('svaret på varselet etter punkt 34.4 som står alene (VS-U77 punkt 31, VS-U79)', () => {
  it('byggherren kan gjøre gjeldende at varselet kom for sent, men ikke si at det kom i tide uten en innsigelse å gi opp', () => {
    const { s, varsel } = medVarsel('34.4');
    expect(
      s.avvisning(
        'BH',
        lagtTil(dagen(s), [svar('vederlag', varsel, { varslet_i_tide: true }, {}, null)])
      )?.melding ?? ''
    ).toContain('ingen innsigelse å gi opp');
    expect(
      s.avvisning(
        'BH',
        lagtTil(dagen(s), [svar('vederlag', varsel, { godtar_justering: true }, {}, null)])
      )?.melding ?? ''
    ).toContain('varselet.godtar_justering');
    s.send(
      'BH',
      lagtTil(dagen(s), [svar('vederlag', varsel, { varslet_i_tide: false }, {}, null)])
    );
    const [svaret] = s.u().spor.vederlag.svarPaaVarsler;
    // KA-U64: standpunktet til varselet etter § 34.4 har ingen virkning.
    expect(svaret.beslutningsgrunnlag.virkninger.map((v) => v.virkning)).toEqual(['uten_virkning']);
    // VS-U79: svaret på varselet som står alene, hører til vederlaget, så et brev som viser til
    // det, står i tråden for vederlaget.
    expect(elementenesSpor(s.u()).get(svaret.id)).toBe('vederlag');
  });

  it('et nytt svar på varselet erstatter det forrige og kan gi opp innsigelsen (punkt 31 og 33)', () => {
    const { s, varsel } = medVarsel('34.4');
    s.send(
      'BH',
      lagtTil(dagen(s), [svar('vederlag', varsel, { varslet_i_tide: false }, {}, null)])
    );
    const foerste = s.u().spor.vederlag.svarPaaVarsler[0].id;
    s.send(
      'BH',
      lagtTil(dagen(s), [svar('vederlag', varsel, { varslet_i_tide: true }, {}, null)], foerste)
    );
    const svarene = s.u().spor.vederlag.svarPaaVarsler;
    expect(svarene.map((x) => x.erstatter)).toEqual([null, foerste]);
    expect(s.u().forstaatt).toBe(true);
  });

  it('et nytt svar på varselet etter punkt 34.3.3 lagt til, som ikke sier noe om varselet, fryser justeringen subsidiært når innsigelsen står (VS-U80, VS-U81, VS-U77 punkt 30)', () => {
    const justeringen = (foer: Data) => {
      const { s, varsel } = medVarsel('34.3.3');
      s.send('BH', lagtTil(dagen(s), [svar('vederlag', varsel, foer, {}, null)]));
      const foerste = s.u().spor.vederlag.svarPaaVarsler[0].id;
      const taus = svar('vederlag', varsel, { godtar_justering: true }, {}, null);
      s.send('BH', lagtTil(dagen(s), [taus], foerste));
      expect(s.u().forstaatt).toBe(true);
      const nytt = s.u().spor.vederlag.svarPaaVarsler.at(-1)!;
      return nytt.beslutningsgrunnlag.virkninger.map((v) => [v.art, v.virkning]);
    };
    expect(justeringen({ varslet_i_tide: false, godtar_justering: true })).toEqual([
      ['justering', 2],
    ]);
    expect(
      justeringen({ varslet_i_tide: true, godtar_justering: true }),
      'kontrollsak: byggherren sa at varselet kom i tide'
    ).toEqual([['justering', 1]]);
  });

  it('linjen i et nytt svar på varselet lagt til, som ikke sier noe om varselet, har innsigelsen fra svaret før prinsipalt (VS-U81)', () => {
    const { s, varsel } = medVarsel('34.3.3');
    s.send(
      'BH',
      lagtTil(dagen(s), [
        svar('vederlag', varsel, { varslet_i_tide: false, godtar_justering: false }, {}, null),
      ])
    );
    const foerste = s.u().spor.vederlag.svarPaaVarsler[0].id;
    const taus = svar('vederlag', varsel, { godtar_justering: false }, {}, null);
    s.send('BH', lagtTil(dagen(s), [taus], foerste));
    expect(s.u().spor.vederlag.svarPaaVarsler.at(-1)!.beslutningsgrunnlag.linje).toBe(
      'Byggherrens standpunkt: prinsipalt varselet etter punkt\u00a034.3.3 kom for sent, som gjort gjeldende i et tidligere svar, subsidiært justeringen av enhetsprisene bestridt (punkt\u00a034.3.2).'
    );
  });

  it('et nytt svar på varselet etter punkt 34.3.3 fra løsningen som ikke sier noe om varselet der innsigelsen står, avvises (VS-U80, VS-U77 punkt 9)', () => {
    const nyttSvar = (foer: Data) => {
      const { s, varsel } = medVarsel('34.3.3');
      s.send('BH', lagtTil(dagen(s), [svar('vederlag', varsel, foer, {}, null)]));
      return s.avvisning('BH', {
        type: 'revisjon',
        erstatter: s.u().spor.vederlag.svarPaaVarsler[0].id,
        svar: svar('vederlag', varsel, { godtar_justering: true }, {}, null),
      });
    };
    expect(nyttSvar({ varslet_i_tide: false, godtar_justering: true })?.melding).toContain(
      'varselet.varslet_i_tide: mangler'
    );
    expect(
      nyttSvar({ varslet_i_tide: true, godtar_justering: true }),
      'kontrollsak: uten en innsigelse som står'
    ).toBeNull();
  });

  it('et nytt svar lagt til samme dag som svaret det erstatter, kan gi opp innsigelsen (punkt 31 og 33, OV-U104)', () => {
    const { s, varsel } = medVarsel('34.4');
    s.send('BH', brev(varsel, { varslet_i_tide: false }));
    const foerste = s.u().spor.vederlag.svarPaaVarsler[0].id;
    expect(
      s.avvisning(
        'BH',
        lagtTil(dagen(s), [svar('vederlag', varsel, { varslet_i_tide: true }, {}, null)], foerste)
      )
    ).toBeNull();
  });

  it.each([
    ['står mot kravposten som gjelder varselet, så den kan gis opp der', true],
    ['kontrollsak: uten svaret på varselet er det ingen innsigelse å gi opp', false],
  ])('innsigelsen i svaret på varselet %s (punkt 34)', (_, medSvaret) => {
    const { s, varsel } = medVarsel('34.4');
    if (medSvaret)
      s.send(
        'BH',
        lagtTil(dagen(s), [svar('vederlag', varsel, { varslet_i_tide: false }, {}, null)])
      );
    s.send(
      'TE',
      vederlagskrav([
        {
          beskrivelse: 'Pumping',
          oppgjoersform: 'regningsarbeid',
          varsel: { art: 'gitt', varsel },
        },
      ])
    );
    const krav = s.krav('vederlag');
    const post = (s.u().spor.vederlag.gjeldendeKrav!.innhold.kravposter as { id: string }[])[0].id;
    const oppgitt = lagtTil(dagen(s), [
      svar(
        'vederlag',
        krav,
        { kravposter: [{ gjelder: post, aksepterer: true, varslet_i_tide: true }] },
        {},
        null
      ),
    ]);
    const melding = s.avvisning('BH', oppgitt)?.melding ?? '';
    if (medSvaret) expect(melding).not.toContain('ingen innsigelse å gi opp');
    else expect(melding).toContain('ingen innsigelse å gi opp');
  });
});

/** Byggherrens svar sendt fra løsningen, så brevet får tekst og tittel (LV-U2, LV-U25). */
const brev = (gjelder: string, vurderinger: Data, resultat: Data = {}) => ({
  type: 'brev',
  svar: [svar('vederlag', gjelder, vurderinger, resultat, null)],
});

/** GR-U45: forbeholdet om at forholdet er ubesvart, først i svaret. */
const FORBEHOLDET =
  '1 Forholdet\n\nByggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.';
const BREV_2 = 'brev 2 av 3. oktober 2026';
const BREV_3 = 'brev 3 av 4. oktober 2026';
/** Følgen i svaret etter punkt 34.1.3, med ordene i blanketten. */
const TAPT_3413 =
  'at totalentreprenøren derfor har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet';

describe('innsigelsen i svaret på varselet og et svar på en eldre kravversjon (VS-U77 punkt 34, OV-U103)', () => {
  it.each([
    [
      'står mot kravposten som er trukket i den gjeldende versjonen, så svaret faller ikke sammen med kravet',
      true,
    ],
    ['kontrollsak: uten svaret på varselet faller svaret sammen med kravet', false],
  ])('innsigelsen %s', (_, medSvaret) => {
    const { s, varsel } = medVarsel('34.4');
    if (medSvaret) s.send('BH', brev(varsel, { varslet_i_tide: false }));
    s.send(
      'TE',
      vederlagskrav([
        {
          beskrivelse: 'Pumping',
          oppgjoersform: 'regningsarbeid',
          varsel: { art: 'gitt', varsel },
        },
        { beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid', varsel: { art: 'kravet' } },
      ])
    );
    const v1 = s.krav('vederlag');
    const sendtV1 = dagen(s);
    const poster = (s.u().spor.vederlag.gjeldendeKrav!.innhold.kravposter as { id: string }[]).map(
      (p) => p.id
    );
    s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [{ beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid', betegnelse: 'P2' }],
        trekker: [poster[0]],
      },
    });
    s.send(
      'BH',
      lagtTil(sendtV1, [
        svar(
          'vederlag',
          v1,
          { kravposter: poster.map((gjelder) => ({ gjelder, aksepterer: true })) },
          { resultat: 'godkjent', godkjent_beloep: 0 },
          null
        ),
      ])
    );
    const { svar: svarene, svarUtenforRekken } = s.u().spor.vederlag;
    const svaret = [...svarene, ...svarUtenforRekken].find((x) => x.gjelder === v1)!;
    expect(svaret.beslutningsgrunnlag.sammenfall).toBe(!medSvaret);
  });
});

describe('brevet med svaret på varselet (VS-U77 punkt 30–34, VS-U79)', () => {
  it('etter punkt 34.3.3 gjelder justeringen bare dersom innsigelsen ikke fører frem (punkt 30, VS-U4, LV-U107)', () => {
    const { s, varsel } = medVarsel('34.3.3');
    s.send('BH', brev(varsel, { varslet_i_tide: false, godtar_justering: false }));
    const rad = s.journal.at(-1)!;
    expect(rad.data.brevtittel).toBe('Svar på varsel om justering av enhetsprisene i sak KOE-17');
    expect(laast(rad)).toEqual([
      FORBEHOLDET,
      `2 Varsel om justering av enhetsprisene\n\nByggherren svarer på varselet om justering av enhetsprisene («Graving ved kum 4») i ${BREV_2}.\n\nVarsel om justerte enhetspriser punkt\u00a034.3.3 første ledd Byggherren gjør gjeldende at varselet kom for sent og ${FOELGEN['34.3.3']()}.`,
      'Svaret nedenfor gjelder bare dersom varselet etter punkt\u00a034.3.3 kom i tide.\n\nJustering av enhetsprisene punkt\u00a034.3.2 Byggherren bestrider at enhetsprisene skal justeres.',
    ]);
  });

  it('etter punkt 34.3.3 kan et nytt svar gi opp innsigelsen og godta justeringen, uten vilkår (punkt 30, 33 og svar 3 A)', () => {
    const { s, varsel } = medVarsel('34.3.3');
    s.send('BH', brev(varsel, { varslet_i_tide: false, godtar_justering: false }));
    s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.vederlag.svarPaaVarsler[0].id,
      svar: svar('vederlag', varsel, { varslet_i_tide: true, godtar_justering: true }, {}, null),
    });
    expect(laast(s.journal.at(-1)!)).toEqual([
      FORBEHOLDET,
      `2 Varsel om justering av enhetsprisene\n\nDette er byggherrens nye svar. Byggherrens forrige svar står i ${BREV_3}.\n\nByggherren svarer på varselet om justering av enhetsprisene («Graving ved kum 4») i ${BREV_2}.\n\nVarsel om justerte enhetspriser punkt\u00a034.3.3 første ledd Byggherren gir opp innsigelsen i ${BREV_3} og gjør ikke gjeldende at varselet kom for sent.`,
      'Justering av enhetsprisene punkt\u00a034.3.2 Byggherren godtar at enhetsprisene justeres. Godkjenningen omfatter ikke priser, mengder eller beløp.',
    ]);
  });

  it('etter punkt 34.4 sier brevet at totalentreprenøren ikke varslet før arbeidet ble igangsatt, uten følge, og et nytt svar gir opp innsigelsen uttrykkelig (LV-U109, punkt 31 og 33)', () => {
    const { s, varsel } = medVarsel('34.4');
    s.send('BH', brev(varsel, { varslet_i_tide: false }));
    const rad = s.journal.at(-1)!;
    expect(rad.data.brevtittel).toBe(
      'Svar på varsel før regningsarbeidet settes i gang i sak KOE-17'
    );
    expect(laast(rad)).toEqual([
      FORBEHOLDET,
      `2 Varsel før regningsarbeidet settes i gang\n\nByggherren svarer på varselet om regningsarbeid for arbeidet «Graving ved kum 4» i ${BREV_2}.\n\nVarsel før oppstart punkt\u00a034.4 Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.`,
    ]);
    s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.vederlag.svarPaaVarsler[0].id,
      svar: svar('vederlag', varsel, { varslet_i_tide: true }, {}, null),
    });
    expect(laast(s.journal.at(-1)!)[1]).toContain(
      `Varsel før oppstart punkt\u00a034.4 Byggherren gir opp innsigelsen i ${BREV_3} mot varselet før oppstart av regningsarbeidet.`
    );
  });

  it.each([
    ['viser til innsigelsen i svaret på varselet', true],
    ['kontrollsak: uten svaret på varselet viser det ikke til noe', false],
  ])(
    'svaret på kravposten som gjentar innsigelsen etter punkt 34.3.3, %s (punkt 34)',
    (_, medSvaret) => {
      const { s, varsel } = medVarsel('34.3.3');
      if (medSvaret) s.send('BH', brev(varsel, { varslet_i_tide: false, godtar_justering: false }));
      s.send(
        'TE',
        vederlagskrav([
          {
            beskrivelse: 'Spunt',
            oppgjoersform: 'enhetspriser',
            justert: true,
            varsel: { art: 'gitt', varsel },
          },
        ])
      );
      const post = (s.u().spor.vederlag.gjeldendeKrav!.innhold.kravposter as { id: string }[])[0]
        .id;
      s.send(
        'BH',
        brev(
          s.krav('vederlag'),
          {
            kravposter: [
              { gjelder: post, aksepterer: true, varslet_i_tide: false, godtar_justering: true },
            ],
          },
          { resultat: 'delvis_godkjent', godkjent_beloep: 0 }
        )
      );
      const varselet = laast(s.journal.at(-1)!)[1];
      // LV-U98 punkt 2: følgen står i setningen.
      const om = `Varsel om justerte enhetspriser punkt\u00a034.3.3 første ledd Byggherren gjør gjeldende at varselet i ${BREV_2} kom for sent`;
      expect(varselet).toContain(
        `${om}${medSvaret ? `, jf. innsigelsen i ${BREV_3},` : ''} og ${FOELGEN['34.3.3']()}.`
      );
    }
  );

  it('svaret på kravposten etter punkt 34.4 kan si at innsigelsen i svaret på varselet ikke gjelder den (VS-U137 punkt 5 og 12)', () => {
    const { s, varsel } = medVarsel('34.4');
    s.send('BH', brev(varsel, { varslet_i_tide: false }));
    s.send(
      'TE',
      vederlagskrav([
        {
          beskrivelse: 'Pumping',
          oppgjoersform: 'regningsarbeid',
          varsel: { art: 'gitt', varsel },
        },
      ])
    );
    const post = (s.u().spor.vederlag.gjeldendeKrav!.innhold.kravposter as { id: string }[])[0].id;
    s.send(
      'BH',
      brev(
        s.krav('vederlag'),
        { kravposter: [{ gjelder: post, aksepterer: true, varslet_i_tide: true }] },
        { resultat: 'godkjent', godkjent_beloep: 0 }
      )
    );
    expect(laast(s.journal.at(-1)!)[1]).toContain(
      `Varsel før oppstart punkt\u00a034.4 Byggherrens innsigelse i ${BREV_3} mot varselet før oppstart av regningsarbeidet gjelder ikke P1.`
    );
  });
});

describe('svaret på varselet etter et avslått forhold (VS-U4, OV-U32, LV-U107)', () => {
  it('svaret på varselet gjelder bare dersom avslaget av forholdet ikke fører frem, i brevet som i linjen', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.krav('forhold'), { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }),
      ],
    });
    s.send('TE', sendVarsel('34.3.3'));
    const varsel = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    s.send('BH', brev(varsel, { varslet_i_tide: false, godtar_justering: false }));
    const [forholdet, ...varselsvaret] = laast(s.journal.at(-1)!);
    expect(forholdet).toBe(
      `1 Forholdet\n\nTidligere svar I ${BREV_2} avslo byggherren kravet på endringsordre.`
    );
    expect(varselsvaret).toEqual([
      `2 Varsel om justering av enhetsprisene\n\nDel 2 gjelder bare dersom pålegget innebærer en endring (del 1).\n\nByggherren svarer på varselet om justering av enhetsprisene («Graving ved kum 4») i brev 3 av 4. oktober 2026.\n\nVarsel om justerte enhetspriser punkt\u00a034.3.3 første ledd Byggherren gjør gjeldende at varselet kom for sent og ${FOELGEN['34.3.3'](true)}.`,
      'Svaret nedenfor gjelder bare dersom varselet etter punkt\u00a034.3.3 kom i tide.\n\nJustering av enhetsprisene punkt\u00a034.3.2 Byggherren bestrider at enhetsprisene skal justeres.',
    ]);
    expect(s.u().spor.vederlag.svarPaaVarsler[0].beslutningsgrunnlag.linje).toBe(
      'Byggherrens standpunkt: subsidiært varselet etter punkt\u00a034.3.3 kom for sent, videre subsidiært justeringen av enhetsprisene bestridt (punkt\u00a034.3.2).'
    );
  });
});

describe('leseren kontrollerer svaret på varselet (MM-U2, VS-U79)', () => {
  const svarIRaden = (rad: { data: Data }) => (rad.data.svar as Data[])[0];

  it.each([
    ['et standpunkt etter en annen bestemmelse enn varselet gjør saken ikke forstått', true],
    ['kontrollsak: standpunktet etter bestemmelsen for varselet', false],
  ])('%s', (_, endret) => {
    const { s, varsel } = medVarsel('34.4');
    s.send('BH', brev(varsel, { varslet_i_tide: false }));
    if (endret) (svarIRaden(s.journal.at(-1)!).standpunkter as Data[])[0].hjemmel = '34.3.3';
    expect(s.u().forstaatt).toBe(!endret);
  });

  it.each([
    ['et svar som erstatter et svar som alt er erstattet, gjør saken ikke forstått', true],
    ['kontrollsak: hvert nytt svar erstatter det forrige', false],
  ])('%s (VS-U77 punkt 33)', (_, endret) => {
    const { s, varsel } = medVarsel('34.4');
    s.send('BH', brev(varsel, { varslet_i_tide: false }));
    const foerste = s.u().spor.vederlag.svarPaaVarsler[0].id;
    const nytt = (vurderinger: Data) => ({
      type: 'revisjon',
      erstatter: s.u().spor.vederlag.svarPaaVarsler.at(-1)!.id,
      svar: svar('vederlag', varsel, vurderinger, {}, null),
    });
    s.send('BH', nytt({ varslet_i_tide: true }));
    s.send('BH', nytt({ varslet_i_tide: false }));
    if (endret) svarIRaden(s.journal.at(-1)!).erstatter = foerste;
    expect(s.u().forstaatt).toBe(!endret);
  });

  // #2764, rad 7: utledningen og tekstlaget leser «svar på varselet» likt, og bare et varsel er det.
  it.each([
    [
      'et svar på byggherrens forespørsel er ikke et svar på et varsel, og gjør saken ikke forstått',
      true,
    ],
    ['kontrollsak: svaret gjelder varselet', false],
  ])('%s', (_, endret) => {
    const { s, varsel } = medVarsel('34.4');
    s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' });
    const foresporsel = s.u().spor.frist.foresporsler.at(-1)!.foresporsel;
    s.send('BH', brev(varsel, { varslet_i_tide: false }));
    const besvart = svarIRaden(s.journal.at(-1)!);
    if (endret) besvart.gjelder = foresporsel;
    expect(s.u().forstaatt).toBe(!endret);
    const dokumenter = s.u().journal.flatMap((h) => (h.art === 'dokument' ? [h] : []));
    const j = new Journalen(dokumenter.slice(0, -1), dokumenter.at(-1)!.dokument);
    expect(erSvarPaaVarselet({ gjelder: besvart.gjelder as string, bareVarselet: false }, j)).toBe(
      !endret
    );
  });
});

describe('svaret på varselet etter punkt 34.1.2 eller 34.1.3 som står alene (VS-U87 punkt 32 og 33, #2409)', () => {
  /** Forholdet i brev 1, svikt eller endring (OV-U89 punkt 13), og varselet i brev 2. */
  function medVarselEtter(hjemmel: '34.1.2' | '34.1.3', hovedkategori: 'svikt' | 'endring') {
    const s = sak();
    s.send(
      'TE',
      hovedkategori === 'svikt'
        ? {
            ...PAABEROPELSE,
            innhold: { hovedkategori, underkategori: 'medvirkning', ...KLAR_OVER },
          }
        : PAABEROPELSE
    );
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
    const varsel = s.u().spor.vederlag.varsler[hjemmel]!.id;
    return { s, varsel };
  }

  it.each([
    [
      '34.1.2',
      'Svar på varsel om vederlagsjustering i sak KOE-17',
      'om vederlagsjustering',
      '2 Varsel om vederlagsjustering',
      'Varselet punkt\u00a034.1.2 annet ledd',
      'varselet',
      FOELGEN['34.1.2'](),
    ],
    [
      '34.1.3',
      'Svar på varsel om særskilt vederlagsjustering i sak KOE-17',
      'om særskilt justering for nedsatt produktivitet eller forstyrrelser',
      '2 Varsel om særskilt vederlagsjustering',
      'Særskilt varsel punkt\u00a034.1.3 tredje ledd',
      'det særskilte varselet',
      TAPT_3413,
    ],
  ] as const)(
    'byggherren kan si at varselet etter punkt %s kom for sent, og et nytt svar gir opp innsigelsen uttrykkelig (punkt 32 og 33)',
    (hjemmel, tittel, om, overskrift, ledeteksten, varselet, foelgen) => {
      const { s, varsel } = medVarselEtter(hjemmel, 'svikt');
      expect(handlinger(s.u(), 'BH')).toContain(`svare:${varsel}`);
      s.send('BH', brev(varsel, { varslet_i_tide: false }));
      const [svaret] = s.u().spor.vederlag.svarPaaVarsler;
      expect(svaret.gjelder).toBe(varsel);
      expect(svaret.standpunkter).toEqual([
        expect.objectContaining({ art: 'rettidighet', gjelder: varsel, hjemmel, iTide: false }),
      ]);
      expect(s.u().spor.vederlag.svar, 'svaret på varselet er ikke et svar på et krav').toEqual([]);
      expect(svaret.beslutningsgrunnlag.sammenfall).toBe(false);
      const rad = s.journal.at(-1)!;
      expect(rad.data.brevtittel).toBe(tittel);
      expect(laast(rad)).toEqual([
        FORBEHOLDET,
        `${overskrift}\n\nByggherren svarer på varselet ${om} i ${BREV_2}.\n\n${ledeteksten} Byggherren gjør gjeldende at ${varselet} kom for sent og ${foelgen}.`,
      ]);
      expect(handlinger(s.u(), 'BH')).toContain(`revidere:${varsel}`);
      s.send('BH', {
        type: 'revisjon',
        erstatter: svaret.id,
        svar: svar('vederlag', varsel, { varslet_i_tide: true }, {}, null),
      });
      expect(laast(s.journal.at(-1)!)[1]).toContain(
        `${ledeteksten} Byggherren gir opp innsigelsen i ${BREV_3} og gjør ikke gjeldende at ${varselet} kom for sent.`
      );
    }
  );

  it.each(['34.1.2', '34.1.3'] as const)(
    'VS-U110: svaret på varselet etter punkt %s som bare sier at varselet kom i tide, avvises',
    (hjemmel) => {
      const { s, varsel } = medVarselEtter(hjemmel, 'svikt');
      expect(s.avvist('BH', brev(varsel, { varslet_i_tide: true }))).toBe('INGEN_INNSIGELSE');
    }
  );

  it.each([
    ['uten standpunktet til varselet', {}, 'varselet.varslet_i_tide'],
    [
      'med standpunktet til justeringen',
      { varslet_i_tide: false, godtar_justering: true },
      'varselet.godtar_justering',
    ],
  ])('svaret %s avvises (punkt 32)', (_, vurderinger, felt) => {
    const { s, varsel } = medVarselEtter('34.1.3', 'svikt');
    expect(s.avvisning('BH', brev(varsel, vurderinger))?.melding ?? '').toContain(felt);
  });

  it.each([
    ['34.1.2', 'VARSLINGSPLIKT_GJELDER_IKKE'],
    ['34.1.3', null],
  ] as const)(
    'der saken gjelder en endring, tilbys og godtas svaret på varselet etter punkt %s bare når punktet krever varsel (OV-U89 punkt 13, #2464)',
    (hjemmel, kode) => {
      const { s, varsel } = medVarselEtter(hjemmel, 'endring');
      expect(s.avvist('BH', brev(varsel, { varslet_i_tide: false }))).toBe(kode);
      expect(handlinger(s.u(), 'BH').includes(`svare:${varsel}`)).toBe(kode === null);
    }
  );

  it.each([
    ['34.1.2', tilbud(125000)],
    [
      '34.1.3',
      tilbud(125000, { saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } } }),
    ],
  ] as const)(
    'svaret på varselet etter punkt %s kan gis etter vederlagskravet, til byggherren har svart på det (VS-U96 punkt 33)',
    (hjemmel, innhold) => {
      const { s, varsel } = medVarselEtter(hjemmel, 'svikt');
      s.send('TE', { type: 'krav', spor: 'vederlag', innhold });
      expect(handlinger(s.u(), 'BH')).toContain(`svare:${varsel}`);
      expect(s.avvist('BH', brev(varsel, { varslet_i_tide: false }))).toBeNull();
      s.send('BH', svarPaaKravet(s, vurderingene(hjemmel, true)));
      expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${varsel}`);
      expect(s.avvist('BH', brev(varsel, { varslet_i_tide: false }))).toBe('KRAVET_ER_BESVART');
    }
  );

  it('hodet i svaret på kravet nevner varselet etter punkt 34.1.3 én gang, også når det er vurdert etter punkt 34.1.2 (VS-U98, BL-14)', () => {
    const { s } = medVarselEtter('34.1.3', 'svikt');
    s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: tilbud(125000, {
        saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } },
      }),
    });
    const r = s.send(
      'BH',
      svarPaaKravet(s, { ...vurderingene('34.1.3', false), hovedkrav_varslet_i_tide: false })
    );
    const [svarer] = blankettrammeI(r)!.viser_til;
    expect(svarer!.linjer.map((l) => l.map((x) => ('tekst' in x ? x.tekst : '')).join(''))).toEqual(
      [
        'Varsel om særskilt vederlagsjustering i K201-KOE-017-02 av 3. oktober 2026',
        'Krav om vederlagsjustering i K201-KOE-017-03 av 4. oktober 2026',
      ]
    );
  });

  it('svaret på det særskilte varselet etter punkt 34.1.3 kan gis etter svaret på et vederlagskrav uten den særskilte justeringen (VS-U96 punkt 33)', () => {
    const { s, varsel } = medVarselEtter('34.1.3', 'svikt');
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    s.send('BH', svarPaaKravet(s, vurderingene('34.1.2', true)));
    expect(handlinger(s.u(), 'BH')).toContain(`svare:${varsel}`);
    expect(s.avvist('BH', brev(varsel, { varslet_i_tide: false }))).toBeNull();
  });

  it('det nye svaret på varselet etter punkt 34.1.2 kan sendes til byggherren har svart på vederlagskravet (VS-U96 punkt 33)', () => {
    const { s, varsel } = medVarselEtter('34.1.2', 'svikt');
    s.send('BH', brev(varsel, { varslet_i_tide: false }));
    const [svaret] = s.u().spor.vederlag.svarPaaVarsler;
    const nytt = {
      type: 'revisjon',
      erstatter: svaret.id,
      svar: svar('vederlag', varsel, { varslet_i_tide: true }, {}, null),
    };
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    expect(handlinger(s.u(), 'BH')).toContain(`revidere:${varsel}`);
    expect(s.avvist('BH', nytt)).toBeNull();
    s.send('BH', svarPaaKravet(s, vurderingene('34.1.2', false)));
    expect(handlinger(s.u(), 'BH')).not.toContain(`revidere:${varsel}`);
    expect(s.avvist('BH', nytt)).toBe('KRAVET_ER_BESVART');
  });
});

describe('innsigelsen i svaret på varselet etter punkt 34.1.2 eller 34.1.3 står mot svaret på kravet (VS-U87 punkt 9, 10, 12 og 34, #2429)', () => {
  /** Forholdet (svikt) i brev 1 og varselet i brev 2, med svaret på varselet i brev 3 når `forSent`. */
  function medInnsigelsen(hjemmel: '34.1.2' | '34.1.3', forSent: boolean) {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
    const varsel = s.u().spor.vederlag.varsler[hjemmel]!.id;
    if (forSent) s.send('BH', brev(varsel, { varslet_i_tide: false }));
    s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: tilbud(
        125000,
        hjemmel === '34.1.3'
          ? { saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } } }
          : {}
      ),
    });
    return s;
  }

  // Varselet i tide står ikke (VS-U108).
  const ledeteksten = {
    '34.1.2': 'Varselet punkt\u00a034.1.2 annet ledd',
    '34.1.3': 'Særskilt varsel punkt\u00a034.1.3 tredje ledd',
  } as const;
  const omVarselet = {
    '34.1.2': `varselet i ${BREV_2}`,
    '34.1.3': `det særskilte varselet i ${BREV_2}`,
  } as const;
  const foelgen = { '34.1.2': FOELGEN['34.1.2'](), '34.1.3': TAPT_3413 } as const;
  const brevet = (s: ReturnType<typeof sak>) => laast(s.journal.at(-1)!).join('\n\n');

  it.each(['34.1.2', '34.1.3'] as const)(
    'etter punkt %s avvises et svar fra løsningen på kravet som ikke sier noe om varselet, mens innsigelsen i svaret på varselet står (punkt 9; utregningen krever standpunktet)',
    (hjemmel) => {
      const s = medInnsigelsen(hjemmel, true);
      const avvisning = s.avvisning('BH', svarPaaKravet(s, vurderingene(hjemmel)));
      expect(avvisning?.regel).toBe('UGYLDIG_VURDERING');
      expect(avvisning?.melding).toContain(`${feltet[hjemmel]}: mangler (punkt ${hjemmel})`);
      expect(
        s.avvisning('BH', svarPaaKravet(s, vurderingene(hjemmel, false))),
        'kontrollsak'
      ).toBeNull();
    }
  );

  it.each(['34.1.2', '34.1.3'] as const)(
    'etter punkt %s viser svaret på kravet til innsigelsen i svaret på varselet og gjentar den (punkt 9 og 34)',
    (hjemmel) => {
      const s = medInnsigelsen(hjemmel, true);
      s.send('BH', svarPaaKravet(s, vurderingene(hjemmel, false)));
      expect(brevet(s)).toContain(
        `${ledeteksten[hjemmel]} Byggherren gjør gjeldende at ${omVarselet[hjemmel]} kom for sent, jf. innsigelsen i ${BREV_3}, og ${foelgen[hjemmel]}.`
      );
    }
  );

  it.each([
    ['34.1.2', true],
    ['34.1.2', false],
    ['34.1.3', true],
    ['34.1.3', false],
  ] as const)(
    'etter punkt %s gir svaret på kravet opp innsigelsen i svaret på varselet uttrykkelig (punkt 10 og 12; %s; kontrollsak uten innsigelse, der varselet i tide ikke står i brevet etter VS-U108)',
    (hjemmel, forSent) => {
      const s = medInnsigelsen(hjemmel, forSent);
      s.send('BH', svarPaaKravet(s, vurderingene(hjemmel, true)));
      if (forSent)
        expect(brevet(s)).toContain(
          `${ledeteksten[hjemmel]} Byggherren gir opp innsigelsen i ${BREV_3} og gjør ikke gjeldende at ${omVarselet[hjemmel]} kom for sent.`
        );
      else {
        expect(brevet(s)).not.toContain(ledeteksten[hjemmel]);
        expect(brevet(s)).not.toContain('gjør ikke gjeldende');
        expect(brevet(s)).not.toContain('gir opp innsigelsen');
      }
    }
  );

  it('etter at svaret på kravet har gitt opp innsigelsen, viser svaret på neste kravversjon ikke til den (punkt 10 og 12)', () => {
    const s = medInnsigelsen('34.1.2', true);
    s.send('BH', svarPaaKravet(s, vurderingene('34.1.2', true)));
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(130000) });
    s.send('BH', svarPaaKravet(s, vurderingene('34.1.2', false)));
    expect(brevet(s)).toContain(
      `Byggherren gjør gjeldende at ${omVarselet['34.1.2']} kom for sent og ${foelgen['34.1.2']}.`
    );
    expect(brevet(s)).not.toContain('jf. innsigelsen');
  });

  it('en gjentakelse i svaret på kravet står mot neste kravversjon med brevet innsigelsen først ble gjort gjeldende i (punkt 6 og 34)', () => {
    const s = medInnsigelsen('34.1.2', true);
    s.send('BH', svarPaaKravet(s, vurderingene('34.1.2', false)));
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(130000) });
    s.send('BH', svarPaaKravet(s, vurderingene('34.1.2', false)));
    expect(brevet(s)).toContain(`jf. innsigelsen i ${BREV_3}`);
  });

  it('svaret på kravet gir opp innsigelsen i svaret på varselet (punkt 10, VS-U89)', () => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    const varsel = s.u().spor.vederlag.varsler['34.1.2']!.id;
    s.send('BH', brev(varsel, { varslet_i_tide: false }));
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(125000) });
    s.send('BH', svarPaaKravet(s, vurderingene('34.1.2', true)));
    expect(brevet(s)).toContain(
      `Byggherren gir opp innsigelsen i ${BREV_3} og gjør ikke gjeldende at ${omVarselet['34.1.2']} kom for sent.`
    );
    expect(brevet(s)).not.toContain('punkt\u00a05');
  });

  /** Et nytt svar på samme krav, som erstatter det gjeldende svaret. */
  const nyttSvar = (s: ReturnType<typeof sak>, vurderinger: Data) => ({
    type: 'revisjon',
    erstatter: s.u().spor.vederlag.gjeldendeSvar!.id,
    svar: svarPaaKravet(s, vurderinger).svar[0],
  });

  it.each(['34.1.2', '34.1.3'] as const)(
    'etter punkt %s viser et nytt svar på samme krav til svaret innsigelsen først sto i, når den gjentas og når den gis opp (VS-U96 punkt 6, 9 og 10, VS-U108, #3207)',
    (hjemmel) => {
      const s = medInnsigelsen(hjemmel, false);
      s.send('BH', svarPaaKravet(s, vurderingene(hjemmel, false)));
      expect(brevet(s), 'kontrollsak: det første svaret').not.toContain('jf. innsigelsen');
      const brev4 = 'brev 4 av 5. oktober 2026';
      const gjentatt = `${ledeteksten[hjemmel]} Byggherren gjør gjeldende at ${omVarselet[hjemmel]} kom for sent, jf. innsigelsen i ${brev4}, og ${foelgen[hjemmel]}.`;
      s.send('BH', nyttSvar(s, vurderingene(hjemmel, false)));
      expect(brevet(s)).toContain(gjentatt);
      s.send('BH', nyttSvar(s, vurderingene(hjemmel, false)));
      expect(brevet(s), 'den andre gjentakelsen').toContain(gjentatt);
      s.send('BH', nyttSvar(s, vurderingene(hjemmel, true)));
      expect(brevet(s)).toContain(
        `${ledeteksten[hjemmel]} Byggherren gir opp innsigelsen i ${brev4} og gjør ikke gjeldende at ${omVarselet[hjemmel]} kom for sent.`
      );
      s.send('BH', nyttSvar(s, vurderingene(hjemmel, true)));
      expect(brevet(s), 'etter at den er gitt opp').not.toContain(ledeteksten[hjemmel]);
    }
  );

  it('et svar lagt til på samme krav som ikke sier noe om varselet etter punkt 34.1.2, leses med innsigelsen fra svaret før, så kravet er avslått prinsipalt (VS-U96 punkt 9 og 12, VS-U119, #3207)', () => {
    // Det tause svaret oppgir resultatet uten innsigelsen, og kjernen svarer med sitt eget.
    const avvisningen = (iTideFoer: boolean) => {
      const s = medInnsigelsen('34.1.2', false);
      s.send('BH', svarPaaKravet(s, vurderingene('34.1.2', iTideFoer)));
      const taust = svarPaaKravet(s, vurderingene('34.1.2', true)).svar[0]!;
      const uten = utenFelt(taust.vurderinger as Data, 'hovedkrav_varslet_i_tide');
      const foerste = s.u().spor.vederlag.gjeldendeSvar!.id;
      return s.avvisning('BH', lagtTil(dagen(s), [{ ...taust, vurderinger: uten }], foerste));
    };
    expect(avvisningen(false)?.melding).toBe(
      'Serveren regner ut resultat=avslaatt, godkjent_beloep=0.'
    );
    expect(avvisningen(true), 'kontrollsak: varselet kom i tide').toBeNull();
  });

  it('gjaldt to kravversjoner samme dag, leses et svar lagt til på den første med innsigelsen i svaret på den andre, som gjelder det samme varselet (VS-U137 punkt 1 og 5)', () => {
    const s = medInnsigelsen('34.1.2', false);
    const foerste = s.krav('vederlag');
    const kravet = (beloep: number) => ({
      type: 'krav',
      spor: 'vederlag',
      innhold: tilbud(beloep),
    });
    const taust = svarPaaKravet(s, vurderingene('34.1.2', true)).svar[0]!;
    s.send('TE', kravet(130000), true);
    s.send('BH', svarPaaKravet(s, vurderingene('34.1.2', false)));
    const dagenForSvaret = dagen(s);
    s.send('TE', kravet(140000));
    const vurderinger = utenFelt(taust.vurderinger as Data, 'hovedkrav_varslet_i_tide');
    const paa = (gjelder: string) =>
      s.avvisning('BH', lagtTil(dagenForSvaret, [{ ...taust, gjelder, vurderinger }]));
    expect(paa(foerste)?.melding).toBe('Serveren regner ut resultat=avslaatt, godkjent_beloep=0.');
  });

  it('en innsigelse som først står i svaret på kravet, gis opp i svaret på den neste versjonen, og brevet sier det (VS-U137 punkt 3, VS-U108)', () => {
    const s = medInnsigelsen('34.1.2', false);
    s.send('BH', svarPaaKravet(s, vurderingene('34.1.2', false)));
    const { brevnummer } = s.journal.at(-1)!.data as { brevnummer: number };
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(130000) });
    s.send('BH', svarPaaKravet(s, vurderingene('34.1.2', true)));
    expect(brevet(s)).toContain(`Byggherren gir opp innsigelsen i brev ${brevnummer} av`);
  });
});

describe('utkastflaten for svaret på et varsel leser det kjernen krever (#2821)', () => {
  const utkast = (spor: string, gjelder: string, vurderinger: Data): Svarutkast =>
    ({
      spor,
      gjelder,
      regelversjon: KJERNE.regler.versjon,
      vurderinger,
      resultat: {},
    }) as Svarutkast;

  const felt = (x: { spoersmaal: string }[]) => x.map((y) => y.spoersmaal);

  it('et tomt svar på varselet etter punkt 34.3.3 krever justeringen og ikke rettidigheten (VS-U77 punkt 30, VS-U87 punkt 32)', () => {
    const { s, varsel } = medVarsel('34.3.3');
    const lag = lagForVarselsvaret(
      utkast('vederlag', varsel, {}),
      { id: varsel, hjemmel: '34.3.3' },
      sakenNaa(s.u())
    );
    expect(felt(lag.stilt)).toEqual(['varslet_i_tide', 'godtar_justering']);
    expect(felt(lag.ubesvart)).toEqual(['godtar_justering']);
    expect(felt(lag.ugyldig)).toEqual([]);
    // Kontrollsak: med justeringen besvart godtas svaret, også uten standpunktet til varselet.
    const besvart = utkast('vederlag', varsel, { godtar_justering: true });
    expect(
      felt(lagForVarselsvaret(besvart, { id: varsel, hjemmel: '34.3.3' }, sakenNaa(s.u())).ubesvart)
    ).toEqual([]);
    expect(s.avvisning('BH', brev(varsel, { godtar_justering: true }))).toBeNull();
  });

  it('kontrollsak: et tomt svar på varselet etter punkt 34.1.2 krever rettidigheten (VS-U87 punkt 32)', () => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    const varsel = s.u().spor.vederlag.varsler['34.1.2']!.id;
    const lag = lagForVarselsvaret(
      utkast('vederlag', varsel, {}),
      { id: varsel, hjemmel: '34.1.2' },
      sakenNaa(s.u())
    );
    expect(felt(lag.ubesvart)).toEqual(['varslet_i_tide']);
    expect(felt(lag.ugyldig)).toEqual([]);
  });

  it('et svar etter punkt 34.1.2 med justeringen og uten rettidigheten gir begge feltene (VS-U87 punkt 32, #2821)', () => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    const varsel = s.u().spor.vederlag.varsler['34.1.2']!.id;
    const lag = lagForVarselsvaret(
      utkast('vederlag', varsel, { godtar_justering: true }),
      { id: varsel, hjemmel: '34.1.2' },
      sakenNaa(s.u())
    );
    expect(felt(lag.ubesvart)).toEqual(['varslet_i_tide']);
    expect(felt(lag.ugyldig)).toEqual(['godtar_justering']);
  });

  it('en rettidighet som verken er true eller false, er ugyldig uten å være avvist etter VS-U110 (#2821)', () => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
    const varsel = s.u().spor.vederlag.varsler['34.1.2']!.id;
    const lag = lagForVarselsvaret(
      utkast('vederlag', varsel, { varslet_i_tide: 'ja' }),
      { id: varsel, hjemmel: '34.1.2' },
      sakenNaa(s.u())
    );
    expect(felt(lag.ugyldig)).toEqual(['varslet_i_tide']);
    expect(felt(lag.ubesvart), 'fastholder dagens skille, KE-16 i #2867').toEqual([]);
    expect(lag.utenInnsigelse).toBe(false);
  });

  it('projeksjonen og avvisningen gir samme felt for hjemlene og valgene, også INGEN_INNSIGELSE (VS-U110, #2821)', () => {
    const saker = [
      ...(['34.1.2', '34.1.3'] as const).map((hjemmel) => {
        const s = sak();
        s.send('TE', {
          ...PAABEROPELSE,
          innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
        });
        s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
        return {
          s,
          varsel: s.u().spor.vederlag.varsler[hjemmel]!.id,
          hjemmel,
          spor: 'vederlag' as const,
        };
      }),
      ...(['34.3.3', '34.4'] as const).map((hjemmel) => {
        const { s, varsel } = medVarsel(hjemmel);
        return { s, varsel, hjemmel, spor: 'vederlag' as const };
      }),
    ];
    const valg: Data[] = [
      {},
      { varslet_i_tide: true },
      { varslet_i_tide: false },
      { varslet_i_tide: false, godtar_justering: true },
      { godtar_justering: true },
      { godtar_justering: false },
    ];
    for (const { s, varsel, hjemmel, spor } of saker) {
      for (const v of valg) {
        const lag = lagForVarselsvaret(
          utkast(spor, varsel, v),
          { id: varsel, hjemmel },
          sakenNaa(s.u())
        );
        const avvist = s.avvisning('BH', brev(varsel, v));
        const projeksjon = [...felt(lag.ubesvart), ...felt(lag.ugyldig)];
        expect(lag.utenInnsigelse, `${hjemmel} ${JSON.stringify(v)} VS-U110`).toBe(
          avvist?.regel === 'INGEN_INNSIGELSE'
        );
        if (avvist === null) {
          expect(projeksjon, `${hjemmel} ${JSON.stringify(v)} godtas`).toEqual([]);
        } else if (avvist.regel === 'INGEN_INNSIGELSE') {
          expect(projeksjon, `${hjemmel} ${JSON.stringify(v)} INGEN_INNSIGELSE`).toEqual([
            'varslet_i_tide',
          ]);
        } else {
          expect(avvist.regel, `${hjemmel} ${JSON.stringify(v)}`).toBe('UGYLDIG_VURDERING');
          for (const f of projeksjon)
            expect(avvist.melding, `${hjemmel} ${JSON.stringify(v)} felt ${f}`).toContain(
              `varselet.${f}`
            );
          expect(projeksjon.length, `${hjemmel} ${JSON.stringify(v)}`).toBeGreaterThan(0);
        }
      }
    }
  });
});
