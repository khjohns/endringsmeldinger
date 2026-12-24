/**
 * Byggherrens svar bare på varselet når kravet selv er varselet etter punkt 33.4, 34.3.3 første
 * ledd eller 34.4 (#2456, K2). Svaret har kravversjonen i `gjelder` og `bare_varselet: true`
 * (svaret på spørsmål 3 i #2456), og standpunktene viser til varselet som i svaret på kravet.
 * Innholdet står i VS-U96 punkt 31, 33, 34, 38 og 39.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { handlinger } from '../kommandoer/handlinger.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { betegnelse } from '../utledning/visning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { KJERNE } from '../versjon.ts';
import { laast, medFristen, PAABEROPELSE, sak, svar, type Data } from './brevsak.ts';

const brev2 = 'brev K201-KOE-017-02 av 3. oktober 2026';
const brev3 = 'brev K201-KOE-017-03 av 4. oktober 2026';
/** Brevet slik blanketten nevner det (BL-20). */
const kort = (brev: string) => brev.replace(/K201-KOE-017-0/, '');
const IKKE_TATT_STILLING = 'Byggherren har ikke tatt stilling til kravet.';

/** Fristkravet uten varsel før: kravet er varselet etter § 33.4 (VS-U96 punkt 7). */
const FRISTKRAVET = {
  type: 'krav',
  spor: 'frist',
  innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
  utdypning: 'Pelingen tar fire uker lenger.',
};

function medFristkravet() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', FRISTKRAVET);
  return { s, krav: s.u().spor.frist.gjeldendeKrav!.id };
}

const bareVarselet = (spor: string, gjelder: string, v: Data) => ({
  ...svar(spor, gjelder, v, {}, null),
  bare_varselet: true,
});
const brev = (spor: string, gjelder: string, v: Data) => ({
  type: 'brev',
  svar: [bareVarselet(spor, gjelder, v)],
});

/** Svaret på gjeldende fristkrav med standpunktet `iTide` etter § 33.4. */
function svarPaaFristkravet(s: ReturnType<typeof sak>, iTide: boolean) {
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

const brevet = (s: ReturnType<typeof sak>) => laast(s.journal.at(-1)!);

describe('svaret bare på varselet etter punkt 33.4 når kravet er varselet (VS-U96 punkt 38 og 39)', () => {
  it('byggherren får tilbud om å svare bare på varselet i kravet, ved siden av svaret på kravet', () => {
    const { s, krav } = medFristkravet();
    expect(handlinger(s.u(), 'BH')).toEqual(
      expect.arrayContaining([`svare:${krav}`, 'svare:frist'])
    );
    expect(handlinger(s.u(), 'BH')).not.toContain(`revidere:${krav}`);
    expect(handlinger(s.u(), 'TE')).not.toContain(`svare:${krav}`);
  });

  it('svaret gjelder bare varselet, standpunktet viser til kravet, og kravet venter fortsatt på svar (punkt 38 og 39)', () => {
    const { s, krav } = medFristkravet();
    s.send('BH', brev('frist', krav, { varslet_i_tide: false }));
    const u = s.u();
    expect(u.spor.frist.svarPaaVarsler).toHaveLength(1);
    const [svaret] = u.spor.frist.svarPaaVarsler;
    expect(svaret.gjelder).toBe(krav);
    expect(svaret.bareVarselet).toBe(true);
    expect(svaret.standpunkter).toEqual([
      expect.objectContaining({ art: 'rettidighet', gjelder: krav, hjemmel: '33.4', iTide: false }),
    ]);
    expect(u.spor.frist.svar, 'svaret bare på varselet er ikke et svar på kravet').toEqual([]);
    expect(betegnelse(u, 'frist')).toBe('venter_paa_svar');
    expect(handlinger(u, 'BH')).toEqual(
      expect.arrayContaining([`revidere:${krav}`, 'svare:frist'])
    );
    expect(handlinger(u, 'BH')).not.toContain(`svare:${krav}`);
    expect(s.journal.at(-1)!.data.brevtittel).toBe(
      'Svar på varsel om fristforlengelse i sak KOE-17'
    );
    expect(brevet(s)[1]).toBe(
      `2 Varsel om fristforlengelse\n\nByggherren svarer bare på varselet i totalentreprenørens krav om fristforlengelse i ${kort(brev2)}. ${IKKE_TATT_STILLING}\n\nVarselet punkt\u00a033.4 Byggherren gjør gjeldende at varselet i ${kort(brev2)} kom for sent. Byggherren mener derfor at kravet om fristforlengelse er tapt.`
    );
  });

  it('VS-U110: svaret bare på varselet med bare «i tide» uten påberopelse før avvises, og byggherren trenger ikke svare', () => {
    const { s, krav } = medFristkravet();
    expect(s.avvist('BH', brev('frist', krav, { varslet_i_tide: true }))).toBe('INGEN_INNSIGELSE');
    expect(s.u().spor.frist.svarPaaVarsler).toEqual([]);
  });

  it('VS-U110, kontrollsak: «i tide» som gir opp påberopelsen før, kan sendes', () => {
    const { s, krav } = medFristkravet();
    s.send('BH', brev('frist', krav, { varslet_i_tide: false }));
    expect(s.u().spor.frist.svarPaaVarsler).toHaveLength(1);
    const [forrige] = s.u().spor.frist.svarPaaVarsler;
    expect(
      s.avvist('BH', {
        type: 'revisjon',
        erstatter: forrige.id,
        svar: bareVarselet('frist', krav, { varslet_i_tide: true }),
      })
    ).toBeNull();
  });

  it('et nytt svar bare på varselet erstatter det forrige og gir opp innsigelsen uttrykkelig (punkt 33 og 38)', () => {
    const { s, krav } = medFristkravet();
    s.send('BH', brev('frist', krav, { varslet_i_tide: false }));
    expect(s.u().spor.frist.svarPaaVarsler).toHaveLength(1);
    const [forrige] = s.u().spor.frist.svarPaaVarsler;
    expect(s.avvist('BH', brev('frist', krav, { varslet_i_tide: true }))).toBe('ALLEREDE_SVART');
    s.send('BH', {
      type: 'revisjon',
      erstatter: forrige.id,
      svar: bareVarselet('frist', krav, { varslet_i_tide: true }),
    });
    expect(s.u().spor.frist.svarPaaVarsler.map((x) => x.erstatter)).toEqual([null, forrige.id]);
    expect(brevet(s).join('\n\n')).toContain(
      `Byggherren gir opp innsigelsen i ${kort(brev3)} og gjør ikke gjeldende at varselet i ${kort(brev2)} kom for sent.`
    );
  });

  it('etter en ny kravversjon er det nye svaret bare på varselet en revisjon av det forrige (punkt 33 og 38, LV-U73)', () => {
    const { s, krav } = medFristkravet();
    s.send('BH', brev('frist', krav, { varslet_i_tide: false }));
    expect(s.u().spor.frist.svarPaaVarsler).toHaveLength(1);
    const [forrige] = s.u().spor.frist.svarPaaVarsler;
    s.send('TE', { ...FRISTKRAVET, innhold: { frister: [{ navn: 'Sluttfristen', dager: 25 }] } });
    const v2 = s.u().spor.frist.gjeldendeKrav!.id;
    expect(v2).not.toBe(krav);
    expect(handlinger(s.u(), 'BH')).toContain(`revidere:${v2}`);
    expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${v2}`);
    expect(s.avvist('BH', brev('frist', v2, { varslet_i_tide: true }))).toBe('ALLEREDE_SVART');
    s.send('BH', {
      type: 'revisjon',
      erstatter: forrige.id,
      svar: bareVarselet('frist', v2, { varslet_i_tide: true }),
    });
    expect(s.u().forstaatt).toBe(true);
    expect(s.u().spor.frist.svarPaaVarsler.map((x) => [x.gjelder, x.erstatter])).toEqual([
      [krav, null],
      [v2, forrige.id],
    ]);
    expect(brevet(s).join('\n\n')).toContain('Dette er byggherrens nye svar.');
  });

  it('en revisjon av svaret bare på varselet uten feltet er en revisjon av svaret på kravet, som ikke finnes', () => {
    const { s, krav } = medFristkravet();
    s.send('BH', brev('frist', krav, { varslet_i_tide: false }));
    expect(s.u().spor.frist.svarPaaVarsler).toHaveLength(1);
    const [forrige] = s.u().spor.frist.svarPaaVarsler;
    expect(
      s.avvist('BH', {
        type: 'revisjon',
        erstatter: forrige.id,
        svar: svar('frist', krav, { varslet_i_tide: true }, {}, null),
      })
    ).not.toBeNull();
  });

  it('svaret på kravet viser til innsigelsen i svaret bare på varselet og gjentar den (punkt 34)', () => {
    const { s, krav } = medFristkravet();
    s.send('BH', brev('frist', krav, { varslet_i_tide: false }));
    s.send('BH', svarPaaFristkravet(s, false));
    expect(brevet(s).join('\n\n')).toContain(`kom for sent, jf. innsigelsen i ${kort(brev3)}`);
  });

  it('etter svaret på kravet tilbys ikke svaret bare på varselet, og det avvises (punkt 33)', () => {
    const { s, krav } = medFristkravet();
    s.send('BH', svarPaaFristkravet(s, true));
    expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${krav}`);
    expect(s.avvist('BH', brev('frist', krav, { varslet_i_tide: false }))).toBe(
      'KRAVET_ER_BESVART'
    );
  });

  it('med et varsel etter punkt 33.4 før kravet er kravet ikke varselet, og svaret bare på varselet avvises (punkt 38, kontrollsak)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    s.send('TE', FRISTKRAVET);
    const krav = s.u().spor.frist.gjeldendeKrav!.id;
    expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${krav}`);
    expect(s.avvist('BH', brev('frist', krav, { varslet_i_tide: false }))).toBe('INGEN_VARSEL');
  });

  it('svaret bare på varselet med en akseptfrist avvises, fordi det ikke godkjenner dager (HF-U23)', () => {
    const { s, krav } = medFristkravet();
    const k = brev('frist', krav, { varslet_i_tide: false });
    (k.svar[0] as Data).akseptfrist = '2026-10-20';
    expect(s.avvist('BH', k)).toBe('AKSEPTFRIST_IKKE_TILLATT');
  });

  it('svaret bare på varselet i forholdet avvises (punkt 38 gjelder 33.4, 34.3.3 og 34.4)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const krav = s.u().spor.forhold.gjeldendeKrav!.id;
    expect(s.avvist('BH', brev('forhold', krav, { varslet_i_tide: false }))).not.toBeNull();
  });
});

const vederlagskrav = (kravposter: Data[]) => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: { kravposter },
  utdypning: 'Totalentreprenørens begrunnelse for kravet.',
});
const REGNINGSARBEID = {
  beskrivelse: 'Pumping',
  oppgjoersform: 'regningsarbeid',
  varsel: { art: 'kravet' },
};
const JUSTERT = {
  beskrivelse: 'Graving',
  oppgjoersform: 'enhetspriser',
  justert: true,
  varsel: { art: 'kravet' },
};
const FAST = { beskrivelse: 'Rigg', oppgjoersform: 'tilbud', beloep: 10000 };

function medVederlagskravet(kravposter: Data[] = [REGNINGSARBEID, JUSTERT, FAST]) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav(kravposter));
  const k = s.u().spor.vederlag.gjeldendeKrav!;
  return { s, krav: k.id, poster: kravposterI(k).map((p) => p.id) };
}

describe('svaret bare på varselet etter punkt 34.3.3 og 34.4 per kravpost (VS-U96 punkt 38 og 39)', () => {
  it('byggherren svarer bare på varselet for postene, og svaret er ikke et svar på kravet', () => {
    const { s, krav, poster } = medVederlagskravet();
    expect(handlinger(s.u(), 'BH')).toEqual(
      expect.arrayContaining([`svare:${krav}`, 'svare:vederlag'])
    );
    s.send(
      'BH',
      brev('vederlag', krav, {
        kravposter: [
          { gjelder: poster[0], varslet_i_tide: false },
          { gjelder: poster[1], varslet_i_tide: false, godtar_justering: true },
        ],
      })
    );
    const u = s.u();
    expect(u.spor.vederlag.svar).toEqual([]);
    expect(betegnelse(u, 'vederlag')).toBe('venter_paa_svar');
    const [svaret] = u.spor.vederlag.svarPaaVarsler;
    expect(svaret.bareVarselet).toBe(true);
    expect(svaret.standpunkter.map((p) => [p.art, 'gjelder' in p ? p.gjelder : null])).toEqual([
      ['rettidighet', poster[0]],
      ['rettidighet', poster[1]],
      ['justering', poster[1]],
    ]);
    expect(s.journal.at(-1)!.data.brevtittel).toBe(
      'Svar på varslene i krav om vederlagsjustering i sak KOE-17'
    );
    const [, svaretPaaVarslene] = brevet(s);
    const [overskrift, innledning, p1, regning, p2, varselet, vilkaaret, justeringen] =
      svaretPaaVarslene.split('\n\n');
    expect(overskrift).toBe('2 Varsel for kravpostene');
    expect(innledning).toBe(
      `Byggherren svarer bare på varselet i totalentreprenørens krav om justering av vederlaget i brev 2 av 3. oktober 2026. ${IKKE_TATT_STILLING}`
    );
    expect(p1).toMatch(/^P1\t/);
    // LV-U109: standpunktet etter punkt 34.4 står uten følge.
    expect(regning).toBe(
      'Varsel før oppstart punkt\u00a034.4 Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt.'
    );
    expect(p2).toMatch(/^P2\t/);
    expect(varselet).toContain('Byggherren gjør gjeldende at varselet kom for sent og at');
    // Punkt 30, VS-U4, LV-U107: justeringen gjelder bare dersom innsigelsen etter § 34.3.3 ikke
    // fører frem.
    expect(vilkaaret).toBe(
      'Svaret nedenfor for P2 gjelder bare dersom varselet etter punkt\u00a034.3.3 kom i tide.'
    );
    expect(justeringen).toContain('Byggherren godtar at enhetsprisene justeres.');
  });

  it('VS-U110: med en innsigelse for én kravpost kan svaret sendes, og «i tide» for den andre står ikke i brevet (VS-U108)', () => {
    const { s, krav, poster } = medVederlagskravet();
    s.send(
      'BH',
      brev('vederlag', krav, {
        kravposter: [
          { gjelder: poster[0], varslet_i_tide: false },
          { gjelder: poster[1], varslet_i_tide: true, godtar_justering: true },
        ],
      })
    );
    const tekst = brevet(s).join('\n');
    expect(tekst).toMatch(
      /P1\t[^\n]*\n\nVarsel før oppstart punkt.34\.4 Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt\./
    );
    expect(tekst).toMatch(/P2\t[^\n]*\n\nJustering av enhetsprisene [^\n]*Byggherren godtar at/);
    expect(tekst).not.toContain('Varsel om justerte enhetspriser');
    expect(tekst).not.toContain('gjør ikke gjeldende');
  });

  it('VS-U110: svaret med standpunktet til justeringen etter punkt 34.3.3 kan sendes uten innsigelse mot varselet', () => {
    const { s, krav, poster } = medVederlagskravet();
    s.send(
      'BH',
      brev('vederlag', krav, {
        kravposter: [{ gjelder: poster[1], varslet_i_tide: true, godtar_justering: true }],
      })
    );
    const tekst = brevet(s).join('\n');
    expect(tekst).toMatch(/P2\t[^\n]*\n\nJustering av enhetsprisene [^\n]*Byggherren godtar at/);
    expect(tekst).not.toContain('Varsel om justerte enhetspriser');
    expect(tekst).not.toContain('gjør ikke gjeldende');
  });

  it('linja leser innsigelsen som står, for justeringen til hver kravpost (punkt 36 og 38, VS-U81)', () => {
    const { s, krav, poster } = medVederlagskravet([
      REGNINGSARBEID,
      JUSTERT,
      { ...JUSTERT, beskrivelse: 'Spunting' },
    ]);
    s.send(
      'BH',
      brev('vederlag', krav, {
        kravposter: [{ gjelder: poster[1], varslet_i_tide: false, godtar_justering: true }],
      })
    );
    expect(s.u().spor.vederlag.svarPaaVarsler).toHaveLength(1);
    const [forrige] = s.u().spor.vederlag.svarPaaVarsler;
    // Svaret lagt til tier om varselet for P2 og sier at innsigelsen ikke gjelder P3 (VS-U137 punkt 12).
    s.send('BH', {
      type: 'revisjon',
      erstatter: forrige.id,
      svar: bareVarselet('vederlag', krav, {
        kravposter: [
          { gjelder: poster[0], varslet_i_tide: false },
          { gjelder: poster[1], godtar_justering: true },
          { gjelder: poster[2], varslet_i_tide: true, godtar_justering: false },
        ],
      }),
      sendt: s.journal.at(-1)!.tidsstempel.slice(0, 10),
      korrespondansetype: 'e_post',
      beskrivelse: 'Svar på varselet',
      dokumentasjon: [randomUUID()],
    });
    const { linje } = s.u().spor.vederlag.svarPaaVarsler.at(-1)!.beslutningsgrunnlag;
    expect(linje).toContain('kom for sent, som gjort gjeldende i et tidligere svar');
    expect(linje).toContain(
      'innsigelsen mot varselet etter punkt\u00a034.3.3 gjelder ikke kravposten'
    );
    expect(linje).not.toContain('kom i tide');
  });

  it('en kravpost uten varselplikt eller som viser til et varsel i saken, er ikke med (punkt 38 og 23)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.4', arbeid: 'Pumping' }] });
    const varsel = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    s.send(
      'TE',
      vederlagskrav([{ ...REGNINGSARBEID, varsel: { art: 'gitt', varsel } }, JUSTERT, FAST])
    );
    const k = s.u().spor.vederlag.gjeldendeKrav!;
    const [p1, p2, p3] = kravposterI(k).map((p) => p.id);
    for (const gjelder of [p1, p3]) {
      const a = s.avvisning(
        'BH',
        brev('vederlag', k.id, { kravposter: [{ gjelder, varslet_i_tide: false }] })
      );
      expect(a?.regel).toBe('UGYLDIG_VURDERING');
      expect(a?.melding).toContain('kravet er ikke selv varselet for kravposten');
    }
    s.send(
      'BH',
      brev('vederlag', k.id, {
        kravposter: [{ gjelder: p2, varslet_i_tide: true, godtar_justering: true }],
      })
    );
    expect(s.u().spor.vederlag.svarPaaVarsler).toHaveLength(1);
  });

  it('uten kravpost som kravet er varselet for, tilbys ikke svaret og avvises (punkt 38, kontrollsak)', () => {
    const { s, krav, poster } = medVederlagskravet([FAST]);
    expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${krav}`);
    expect(
      s.avvist(
        'BH',
        brev('vederlag', krav, { kravposter: [{ gjelder: poster[0], varslet_i_tide: false }] })
      )
    ).toBe('INGEN_VARSEL');
  });

  it('svaret uten standpunkt til noen kravpost avvises (punkt 38)', () => {
    const { s, krav } = medVederlagskravet();
    expect(s.avvisning('BH', brev('vederlag', krav, { kravposter: [] }))?.regel).toBe(
      'UGYLDIG_VURDERING'
    );
  });

  it('svaret på kravet etter svaret bare på varselet stenger svaret bare på varselet (punkt 33)', () => {
    const { s, krav, poster } = medVederlagskravet([REGNINGSARBEID]);
    s.send(
      'BH',
      brev('vederlag', krav, { kravposter: [{ gjelder: poster[0], varslet_i_tide: false }] })
    );
    expect(handlinger(s.u(), 'BH')).toContain(`revidere:${krav}`);
    const v = {
      kravposter: [{ gjelder: poster[0], aksepterer: true, varslet_i_tide: false }],
    };
    const u = s.u();
    const r = regnUtSvar(
      'vederlag',
      v,
      { krav: u.spor.vederlag.gjeldendeKrav!, paaberopelse: u.spor.forhold.gjeldendeKrav },
      KJERNE.regler
    );
    s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          krav,
          v,
          { resultat: r.resultat, godkjent_beloep: r.godkjent_beloep },
          null
        ),
      ],
    });
    expect(handlinger(s.u(), 'BH')).not.toContain(`revidere:${krav}`);
    expect(
      s.avvist(
        'BH',
        brev('vederlag', krav, { kravposter: [{ gjelder: poster[0], varslet_i_tide: true }] })
      )
    ).toBe('ALLEREDE_SVART');
  });
});

describe('Deres ref. i en ny kravversjon etter et svar bare på varselet (#2925, LV-U88 punkt 9, VS-U96 punkt 39)', () => {
  const nyKravversjon = {
    ...FRISTKRAVET,
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 25 }] },
  };
  const deresRef = (s: ReturnType<typeof sak>) => s.journal.at(-1)!.data.deres_ref;

  it('har byggherren bare svart på varselet, står ingen kode under Deres ref.', () => {
    const { s, krav } = medFristkravet();
    s.send('BH', brev('frist', krav, { varslet_i_tide: false }));
    s.send('TE', nyKravversjon);
    expect(deresRef(s)).toBeUndefined();
  });

  it('har byggherren svart både på varselet og på kravet, står bare koden til svaret på kravet', () => {
    const { s, krav } = medFristkravet();
    s.send('BH', brev('frist', krav, { varslet_i_tide: false }));
    s.send('BH', svarPaaFristkravet(s, false));
    const svaretPaaKravet = s.journal.at(-1)!.data.merking;
    s.send('TE', nyKravversjon);
    expect(deresRef(s)).toEqual([svaretPaaKravet]);
  });
});
