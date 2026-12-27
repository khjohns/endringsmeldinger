/**
 * Byggherrens svar på varselet etter punkt 33.4 før kravet og sperren når kravet bygger på varselet (VS-U163 punkt 2).
 */

import { describe, expect, it } from 'vitest';
import { handlinger } from '../kommandoer/handlinger.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { betegnelse } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { laast, medFristen, PAABEROPELSE, sak, svar, type Data } from './brevsak.ts';

const brev2 = 'brev K201-KOE-017-02 av 3. oktober 2026';
const brev3 = 'brev K201-KOE-017-03 av 4. oktober 2026';
/** Brevet slik blanketten nevner det (BL-20). */
const kort = (brev: string) => brev.replace(/K201-KOE-017-0/, '');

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

function medFristvarselet() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  return { s, varsel: s.u().spor.frist.varsler['33.4']!.id };
}

const varselsvar = (varsel: string, iTide: boolean) => ({
  type: 'brev',
  svar: [svar('frist', varsel, { varslet_i_tide: iTide }, {}, null)],
});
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

describe('svaret på varselet etter punkt 33.4 (VS-U163 punkt 2)', () => {
  it('byggherren får tilbud om å svare på kravet når det selv er varselet', () => {
    const { s, krav } = medFristkravet();
    expect(handlinger(s.u(), 'BH')).toContain('svare:frist');
    expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${krav}`);
    expect(handlinger(s.u(), 'BH')).not.toContain(`revidere:${krav}`);
    expect(handlinger(s.u(), 'TE')).not.toContain(`svare:${krav}`);
    expect(s.avvist('BH', brev('frist', krav, { varslet_i_tide: false }))).toBe(
      'KRAVET_BYGGER_PAA_VARSELET'
    );
  });

  it('svaret på et varsel før kravet gjelder varselet, og det senere kravet venter på svar (VS-U146 punkt 12 og 16)', () => {
    const { s, varsel } = medFristvarselet();
    s.send('BH', varselsvar(varsel, false));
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
    expect(s.u().spor.frist.svar).toEqual([]);
    expect(s.journal.at(-1)!.data.brevtittel).toBe(
      'Svar på varsel om fristforlengelse i sak KOE-17'
    );
    s.send('TE', FRISTKRAVET);
    expect(betegnelse(s.u(), 'frist')).toBe('venter_paa_svar');
    expect(handlinger(s.u(), 'BH')).toContain('svare:frist');
    expect(handlinger(s.u(), 'BH')).not.toContain(`revidere:${varsel}`);
  });

  it('VS-U110: svaret bare på varselet med bare «i tide» uten påberopelse før avvises, og byggherren trenger ikke svare', () => {
    const { s, varsel } = medFristvarselet();
    expect(s.avvist('BH', varselsvar(varsel, true))).toBe('INGEN_INNSIGELSE');
    expect(s.u().spor.frist.svarPaaVarsler).toEqual([]);
  });

  it('VS-U110, kontrollsak: «i tide» som gir opp påberopelsen før, kan sendes', () => {
    const { s, varsel } = medFristvarselet();
    s.send('BH', varselsvar(varsel, false));
    expect(s.u().spor.frist.svarPaaVarsler).toHaveLength(1);
    const [forrige] = s.u().spor.frist.svarPaaVarsler;
    expect(
      s.avvist('BH', {
        type: 'revisjon',
        erstatter: forrige.id,
        svar: varselsvar(varsel, true).svar[0],
      })
    ).toBeNull();
  });

  it('et nytt svar bare på varselet erstatter det forrige og gir opp innsigelsen uttrykkelig (punkt 33 og 38)', () => {
    const { s, varsel } = medFristvarselet();
    s.send('BH', varselsvar(varsel, false));
    expect(s.u().spor.frist.svarPaaVarsler).toHaveLength(1);
    const [forrige] = s.u().spor.frist.svarPaaVarsler;
    expect(s.avvist('BH', varselsvar(varsel, true))).toBe('ALLEREDE_SVART');
    s.send('BH', {
      type: 'revisjon',
      erstatter: forrige.id,
      svar: varselsvar(varsel, true).svar[0],
    });
    expect(s.u().spor.frist.svarPaaVarsler.map((x) => x.erstatter)).toEqual([null, forrige.id]);
    expect(brevet(s).join('\n\n')).toContain(
      `Byggherren gir opp innsigelsen i ${kort(brev3)} og gjør ikke gjeldende at varselet i ${kort(brev2)} kom for sent.`
    );
  });

  it('etter en ny kravversjon avvises fortsatt et eget svar på varselet kravet bygger på (VS-U163 punkt 2)', () => {
    const { s, varsel } = medFristvarselet();
    s.send('BH', varselsvar(varsel, false));
    const [forrige] = s.u().spor.frist.svarPaaVarsler;
    s.send('TE', FRISTKRAVET);
    s.send('TE', { ...FRISTKRAVET, innhold: { frister: [{ navn: 'Sluttfristen', dager: 25 }] } });
    expect(handlinger(s.u(), 'BH')).not.toContain(`revidere:${varsel}`);
    expect(
      s.avvist('BH', {
        type: 'revisjon',
        erstatter: forrige.id,
        svar: varselsvar(varsel, true).svar[0],
      })
    ).toBe('KRAVET_BYGGER_PAA_VARSELET');
    expect(s.u().forstaatt).toBe(true);
  });

  it('en revisjon av varselsvaret avvises etter at kravet er sendt (VS-U163 punkt 2)', () => {
    const { s, varsel } = medFristvarselet();
    s.send('BH', varselsvar(varsel, false));
    const [forrige] = s.u().spor.frist.svarPaaVarsler;
    s.send('TE', FRISTKRAVET);
    expect(
      s.avvist('BH', {
        type: 'revisjon',
        erstatter: forrige.id,
        svar: varselsvar(varsel, true).svar[0],
      })
    ).toBe('KRAVET_BYGGER_PAA_VARSELET');
  });

  it('svaret på kravet viser til innsigelsen i svaret på varselet og gjentar den (VS-U146 punkt 13)', () => {
    const { s, varsel } = medFristvarselet();
    s.send('BH', varselsvar(varsel, false));
    s.send('TE', FRISTKRAVET);
    s.send('BH', svarPaaFristkravet(s, false));
    expect(brevet(s).join('\n\n')).toContain(`kom for sent, jf. innsigelsen i ${kort(brev3)}`);
  });

  it('etter svaret på kravet tilbys ikke svaret bare på varselet, og det avvises (punkt 33)', () => {
    const { s, krav } = medFristkravet();
    s.send('BH', svarPaaFristkravet(s, true));
    expect(handlinger(s.u(), 'BH')).not.toContain(`svare:${krav}`);
    expect(s.avvist('BH', brev('frist', krav, { varslet_i_tide: false }))).toBe(
      'KRAVET_BYGGER_PAA_VARSELET'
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

  it('svaret på et varsel med en akseptfrist avvises, fordi det ikke godkjenner dager (HF-U23)', () => {
    const { s, varsel } = medFristvarselet();
    const k = varselsvar(varsel, false);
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

describe('Deres ref. i en ny kravversjon etter et svar bare på varselet (#2925, LV-U88 punkt 9, VS-U96 punkt 39)', () => {
  const nyKravversjon = {
    ...FRISTKRAVET,
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 25 }] },
  };
  const deresRef = (s: ReturnType<typeof sak>) => s.journal.at(-1)!.data.deres_ref;

  it('har byggherren bare svart på varselet, står ingen kode under Deres ref.', () => {
    const { s, varsel } = medFristvarselet();
    s.send('BH', varselsvar(varsel, false));
    s.send('TE', FRISTKRAVET);
    s.send('TE', nyKravversjon);
    expect(deresRef(s)).toBeUndefined();
  });

  it('har byggherren svart både på varselet og på kravet, står bare koden til svaret på kravet', () => {
    const { s, varsel } = medFristvarselet();
    s.send('BH', varselsvar(varsel, false));
    s.send('TE', FRISTKRAVET);
    s.send('BH', svarPaaFristkravet(s, false));
    const svaretPaaKravet = s.journal.at(-1)!.data.merking;
    s.send('TE', nyKravversjon);
    expect(deresRef(s)).toEqual([svaretPaaKravet]);
  });
});
