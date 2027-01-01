import { expect, it } from 'vitest';
import { sak, PAABEROPELSE, FRISTKRAV, svar, vederlagskrav } from '../../kjerne/tester/brevsak.ts';
import {
  godta,
  tekst,
  FAST,
  FULLT,
  DELVIS,
  svarVederlag,
  type Sak,
} from '../../kjerne/tester/omleggingsforloep.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { forlengelseneISaken, forserbareDager } from '../../kjerne/spor/frist/utledning.ts';
import { rapporten } from '../../kjerne/utledning/rapport.ts';
import { enighetensVirkning } from '../../kjerne/utledning/predikater.ts';
import { sakslinjen } from '../../kjerne/utledning/visning.ts';
import { fullmaktsverdi } from '../fullmakt.ts';

// Søndag 1. og 8. november teller ikke i verdien av dagene (GFK-U29 punkt 7).
const frister = new Map([
  [1, { dato: '2026-10-31', dagmulktbelagt: true, sats: 5000, tattMed: [], ikkeTattMed: [] }],
]);
const krav = (dager: number) => ({ ...FRISTKRAV, innhold: { frister: [{ frist_id: 1, dager }] } });

function medKrav() {
  const s = sak(
    undefined,
    undefined,
    undefined,
    undefined,
    [{ fristId: 1, nummer: '2', navn: 'Overtakelse' }],
    9
  );
  s.send('TE', PAABEROPELSE);
  const brev = s.send('TE', krav(14));
  expect(brev.tidsstempel).toContain('2026-10-10');
  expect(tekst(brev)).toContain('14 dager');
  return s;
}

function fristsvar(s: Sak, dager: number, krevd = 14) {
  return {
    ...svar(
      'frist',
      s.krav('frist'),
      {
        frist_varsel_ok: true,
        spesifisert_krav_ok: true,
        vilkar_oppfylt: true,
        frister: [{ dager }],
      },
      { resultat: dager === krevd ? 'godkjent' : 'delvis_godkjent', godkjent_dager: dager }
    ),
    spor: 'frist' as const,
  };
}

const godkjent = (s: Sak) => ({
  ...svar('forhold', s.krav('forhold'), { resultat: 'godkjent', grunnlag_varslet_i_tide: true }),
  spor: 'forhold' as const,
});

function medInnsigelse(s: Sak) {
  const begge = [
    {
      ...svar('forhold', s.krav('forhold'), {
        resultat: 'paalegg_frafalt',
        grunnlag_varslet_i_tide: false,
      }),
      spor: 'forhold' as const,
    },
    fristsvar(s, 14),
  ];
  const brev = { type: 'brev', svar: begge };
  expect(s.avvisning('BH', brev)).toBeNull();
  expect(fullmaktsverdi(begge, s.u(), frister, KJERNE.regler)).toMatchObject({
    beloep: 60000,
    frister: [{ fristId: 1, dager: 14, hverdager: 12, verdi: 60000 }],
  });
  return s.send('BH', brev);
}

// Begge parter leser samme sakslinje og prosjektrapport.
function fristen(s: Sak) {
  const u = s.u();
  const rapport = rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-31');
  return {
    liste: sakslinjen(u).frist,
    rapport: rapport.koene[0]!.frist,
    virkning: enighetensVirkning(u, 'frist'),
    forlengelser: forlengelseneISaken(u),
  };
}

const ingen = { tattMed: [], ikkeTattMed: [] };
const betinget14 = {
  tattMed: [{ fristId: 1, dager: 14, grunnlag: 'avtalt_betinget' }],
  ikkeTattMed: [],
};
const avtalt = { tattMed: [{ fristId: 1, dager: 14, grunnlag: 'avtalt' }], ikkeTattMed: [] };

function betingetSvar(s: Sak, faltBort: boolean) {
  const { liste, rapport, virkning, forlengelser } = fristen(s);
  const enighet = { virkning: faltBort ? 'uten_virkning' : 'betinget', frister: [{ dager: 14 }] };
  const u = s.u();
  expect((faltBort ? u.bortfalt : u.spor).frist.subsidiaer).toEqual(['prekludert']);
  expect(forserbareDager(u).map((f) => f.dager)).toEqual(faltBort ? [] : [14]);
  expect(virkning).toBe(faltBort ? null : 'betinget');
  expect(forlengelser).toEqual(faltBort ? ingen : betinget14);
  expect(liste).toMatchObject({ kravet_staar: !faltBort, enighet, svar_betinget: 'avvist' });
  expect(rapport.svar_betinget).toBe('avvist');
  expect(rapport).toMatchObject({
    stilling: faltBort ? 'falt_bort' : 'krevd',
    enigheter: [enighet],
  });
  // Det tidligere svaret vises med vilkåret inntil nytt krav (MM-U45 punkt 8, BF-53 U-6).
  expect
    .soft(liste.svar)
    .toMatchObject({ subsidiaert: true, frister: [{ dager: 14, subsidiaert: true }] });
  expect
    .soft(rapport.svar)
    .toMatchObject({ frister: [{ prinsipalt: { dager: 0 }, subsidiaert: { dager: 14 } }] });
}

function revisjon(s: Sak) {
  const nytt = godkjent(s);
  const brev = { type: 'revisjon', erstatter: s.u().spor.forhold.gjeldendeSvar!.id, svar: nytt };
  expect(s.avvisning('BH', brev)).toBeNull();
  return { brev, verdi: fullmaktsverdi([nytt], s.u(), frister, KJERNE.regler) };
}

it('C1 – 14 betingede dager faller bort og kommer ikke tilbake 13. oktober (GR-U34, GR-U39, GFK-U54)', () => {
  const s = medKrav();
  const sendt = { krav: { frister: [{ dager: 14 }] }, svar: null };
  expect(fristen(s)).toMatchObject({
    liste: sendt,
    rapport: sendt,
    virkning: null,
    forlengelser: ingen,
  });
  const svarbrev = medInnsigelse(s);
  expect(svarbrev.tidsstempel).toContain('2026-10-11');
  expect(tekst(svarbrev)).toMatch(/32\.2.*kom for sent/);
  expect(tekst(svarbrev)).toMatch(/frafaller pålegget/i);
  expect(tekst(svarbrev)).toContain('14 dager');
  // VS-U169 og LV-U122. Vilkåret for dagene skal bare stå én gang.
  const vilkaar =
    /hvis varselet etter punkt 32\.2 kom i tide|del 2 gjelder bare dersom innsigelsen|forholdet gir grunnlag for kravet/gi;
  expect.soft(tekst(svarbrev).match(vilkaar) ?? []).toHaveLength(1);
  expect(s.u().forholdAvklart).toBe(false);
  betingetSvar(s, false);

  const sendtSvar = structuredClone(svarbrev);
  const aksept = godta(s, 'forhold');
  expect(aksept.tidsstempel).toContain('2026-10-12');
  expect(tekst(aksept)).toMatch(/godtar.*innsigelse etter punkt 32\.2/);
  expect(tekst(aksept)).toMatch(/Kravet om fristforlengelse.*10\. oktober 2026 faller bort/);
  betingetSvar(s, true);

  expect(s.journal.find((r) => r.event_id === svarbrev.event_id)).toEqual(sendtSvar);
  const foer = structuredClone(s.journal);
  const { brev, verdi } = revisjon(s);
  expect(verdi).toMatchObject({
    beloep: null,
    gulv: 0,
    frister: [],
    deler: [
      { spor: 'vederlag', kilde: 'kravet', beloep: null, ukjent: 'krav_ikke_sendt' },
      { spor: 'frist', kilde: 'kravet', beloep: null, ukjent: 'krav_ikke_sendt' },
    ],
  });
  const endret = s.send('BH', brev);
  expect(endret.tidsstempel).toContain('2026-10-13');
  expect(tekst(endret)).toContain('Byggherren har ingen innsigelse mot varselet.');
  expect(tekst(endret)).not.toMatch(/gir opp innsigelsen|frafaller innsigelsen/);
  expect(tekst(endret)).not.toContain('14 dager');
  expect(s.u().forholdAvklart).toBe(true);
  betingetSvar(s, true);
  expect(s.journal.slice(0, foer.length)).toEqual(foer);
});

it('C1 – bare fristen krever hele fullmaktskjeden inntil nytt krav er sendt (GFK-U54)', () => {
  const s = medKrav();
  medInnsigelse(s);
  godta(s, 'forhold');
  s.send('TE', vederlagskrav([FAST]));
  expect(revisjon(s).verdi).toMatchObject({
    beloep: null,
    gulv: 125000,
    frister: [],
    deler: [
      { spor: 'vederlag', beloep: 125000, ukjent: null },
      { spor: 'frist', beloep: null, ukjent: 'krav_ikke_sendt' },
    ],
  });
  s.send('TE', krav(7));
  expect(revisjon(s).verdi).toMatchObject({
    beloep: 155000,
    gulv: 155000,
    frister: [{ fristId: 1, dager: 7, hverdager: 6, verdi: 30000 }],
  });
  const nytt = { krav: { frister: [{ dager: 7 }] }, svar: null };
  expect(fristen(s)).toMatchObject({
    liste: nytt,
    rapport: nytt,
    virkning: null,
    forlengelser: ingen,
  });
});

it.each([7, 14])(
  'ubesvart forhold – %i av 14 dager er betinget frem til godkjenning (#3496, VS-U169, GR-U39)',
  (dager) => {
    const s = medKrav();
    const sendt = s.send('BH', { type: 'brev', svar: [fristsvar(s, dager)] });
    const foer = structuredClone(sendt);
    expect(tekst(sendt).match(/forholdet gir grunnlag for kravet/gi)).toHaveLength(1);
    const betinget = fristen(s);
    expect(betinget.virkning).toBe(dager === 14 ? 'betinget' : null);
    expect
      .soft(betinget.liste.svar)
      .toMatchObject({ subsidiaert: true, frister: [{ dager, subsidiaert: true }] });
    expect.soft(betinget.rapport.svar?.frister[0]?.subsidiaert?.dager).toBe(dager);
    expect(betinget.rapport.svar?.frister[0]?.prinsipalt).toEqual({ resultat: null, dager: null });
    expect(betinget.liste.svar_betinget).toBe('ubesvart');
    expect(betinget.rapport.svar_betinget).toBe('ubesvart');
    const u = s.u();
    const dagene = u.spor.frist.gjeldendeSvar!.standpunkter.find((p) => p.art === 'dager')!;
    expect(dagene).toMatchObject({ vurdert: dager });
    expect(betinget.rapport.svar!.frister[0]!.id).toBe(dagene.gjelder);
    expect(forserbareDager(u).map((f) => f.dager)).toEqual(dager === 14 ? [] : [7]);
    expect.soft(betinget.forlengelser).toEqual(
      dager === 14
        ? betinget14
        : {
            tattMed: [],
            ikkeTattMed: [{ fristId: 1, dager: 7, grunnlag: 'subsidiaert_til_forholdet' }],
          }
    );

    s.send('BH', { type: 'brev', svar: [godkjent(s)] });
    const etter = fristen(s);
    expect(etter.liste.svar_betinget).toBeUndefined();
    expect(etter.rapport.svar_betinget).toBeUndefined();
    expect(etter.rapport.svar!.frister[0]!.id).toBe(dagene.gjelder);
    expect(s.u().spor.frist.gjeldendeSvar!.standpunkter).toContainEqual(dagene);
    expect(etter.virkning).toBe(dager === 14 ? 'virksom' : null);
    expect(etter.liste.svar).toMatchObject({
      subsidiaert: false,
      frister: [{ dager, subsidiaert: false }],
    });
    expect(etter.rapport.svar).toMatchObject({
      frister: [{ prinsipalt: { dager }, subsidiaert: null }],
    });
    expect(etter.forlengelser).toEqual(
      dager === 14
        ? avtalt
        : {
            tattMed: [{ fristId: 1, dager: 7, grunnlag: 'godkjent' }],
            ikkeTattMed: [],
          }
    );
    expect(s.journal.find((r) => r.event_id === sendt.event_id)).toEqual(foer);
  }
);

it.each([
  [DELVIS, 100000],
  [FULLT, 125000],
] as const)(
  'ubesvart forhold – vederlag %j er betinget i liste og rapport (#3496)',
  (post, beloep) => {
    const s = medKrav();
    s.send('TE', vederlagskrav([FAST]));
    svarVederlag(s, { P1: post });
    const u = s.u();
    const rapport = rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-31');
    expect(sakslinjen(u).vederlag).toMatchObject({
      svar_betinget: 'ubesvart',
      svar: { subsidiaert: true, beloep },
    });
    expect(rapport.koene[0]!.vederlag).toMatchObject({
      svar_betinget: 'ubesvart',
      svar: { prinsipalt: { beloep: null }, subsidiaert: { beloep } },
    });
  }
);

it.each([3, 7])(
  'etter godtatt 32.2 følger %i av 7 nye dager reglene for uavklart forhold (VS-U168, GR-U39)',
  (dager) => {
    const s = medKrav();
    medInnsigelse(s);
    godta(s, 'forhold');
    const foer = structuredClone(s.journal);
    s.send('TE', krav(7));
    expect(s.u().preklusjonGodtatt).toBe(true);
    expect(s.u().forholdAvklart).toBe(false);
    const sendt = s.send('BH', { type: 'brev', svar: [fristsvar(s, dager, 7)] });
    expect(s.u().forstaatt).toBe(true);
    const { liste, rapport, virkning, forlengelser } = fristen(s);
    expect(liste.svar).toMatchObject({ subsidiaert: true, frister: [{ dager }] });
    expect(rapport.svar).toMatchObject({
      frister: [{ prinsipalt: { resultat: null, dager: null }, subsidiaert: { dager } }],
    });
    expect(virkning).toBe(dager === 7 ? 'betinget' : null);
    expect(forserbareDager(s.u()).map((f) => f.dager)).toEqual(dager === 7 ? [] : [4]);
    expect(forlengelser).toEqual(
      dager === 7
        ? { tattMed: [{ fristId: 1, dager: 7, grunnlag: 'avtalt_betinget' }], ikkeTattMed: [] }
        : {
            tattMed: [],
            ikkeTattMed: [{ fristId: 1, dager: 3, grunnlag: 'subsidiaert_til_forholdet' }],
          }
    );
    // TE godtok innsigelsen 12. oktober. Den står ikke lenger til avgjørelse for det nye
    // kravet. De nye dagene forutsetter at forholdet gir grunnlag for kravet (VS-U168–169).
    expect.soft(tekst(sendt).match(/forholdet gir grunnlag for kravet/gi) ?? []).toHaveLength(1);
    expect.soft(tekst(sendt)).not.toMatch(/Del 2 gjelder bare dersom innsigelsen.*32\.2/i);
    expect.soft(tekst(sendt)).not.toMatch(/ennå ikke svart|14 dager/);
    const frosset = structuredClone(sendt);
    s.send('BH', revisjon(s).brev);
    const etter = fristen(s);
    expect(etter.virkning).toBe(dager === 7 ? 'virksom' : null);
    expect(etter.rapport.svar).toMatchObject({
      frister: [{ prinsipalt: { dager }, subsidiaert: null }],
    });
    expect(etter.forlengelser).toEqual({
      tattMed: [{ fristId: 1, dager, grunnlag: dager === 7 ? 'avtalt' : 'godkjent' }],
      ikkeTattMed: [],
    });
    expect(s.journal.slice(0, foer.length)).toEqual(foer);
    expect(s.journal.at(-2)).toEqual(frosset);
  }
);

it.each(['ubesvart', 'avslått', 'etter trekk', 'fritt varsel etter krav'])(
  'svar på varselet alene gir ukjent fullmakt og ingen betingede dager – %s (VS-U146 punkt 16)',
  (tilfelle) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    if (tilfelle === 'avslått') {
      s.send('BH', {
        type: 'brev',
        svar: [
          svar('forhold', s.krav('forhold'), {
            resultat: 'avslaatt',
            grunnlag_varslet_i_tide: true,
          }),
        ],
      });
    }
    if (tilfelle === 'fritt varsel etter krav') s.send('TE', FRISTKRAV);
    if (tilfelle === 'etter trekk') s.send('TE', FRISTKRAV);
    else s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const gjelder =
      tilfelle === 'etter trekk' ? s.krav('frist') : s.u().spor.frist.varsler['33.4']!.id;
    const utkast = {
      ...svar('frist', gjelder, { varslet_i_tide: false }, {}, null),
      spor: 'frist' as const,
    };
    const brev = { type: 'brev', svar: [utkast] };
    if (tilfelle === 'etter trekk') {
      expect(s.avvist('BH', brev)).toBe('KRAVET_BYGGER_PAA_VARSELET');
      s.send('TE', { type: 'trekk', spor: 'frist' });
    }
    expect(s.avvisning('BH', brev)).toBeNull();
    expect(fullmaktsverdi([utkast], s.u(), frister, KJERNE.regler)).toMatchObject({
      beloep: null,
      gulv: 0,
      frister: [],
      deler: [{ spor: 'frist', kilde: 'svaret', beloep: null, ukjent: 'bare_varselet' }],
    });
    s.send('BH', brev);
    expect(s.u().forstaatt).toBe(true);
    expect(s.u().spor.frist.svarPaaVarsler).toMatchObject([{ gjelder }]);
    expect(s.u().spor.frist.gjeldendeSvar).toBeNull();
    const { liste, rapport } = fristen(s);
    for (const flate of [liste, rapport]) {
      expect(flate.svar).toBeNull();
      expect(flate.svar_betinget).toBeUndefined();
    }
  }
);
