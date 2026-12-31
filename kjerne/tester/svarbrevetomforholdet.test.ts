/**
 * Brevet med byggherrens svar på forholdet: innsigelsen mot varselet etter punkt 32.2 (VS-U146 punkt
 * 14, VS-U166 og VS-U167), og et nytt svar når byggherren alt har gitt en endringsordre (GR-U46).
 * Kilden er hva brevet skal si. Ordlyden er et arbeidsvalg, og testene fastholder den.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { KATEGORIER, type Hovedkategori } from '../format/koder.ts';
import { frysBrev } from '../kommandoer/skriving.ts';
import { svaretBlirEndringsordre } from '../frosset/frysing.ts';
import type { Journalrad, MenerOmVarselet } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  KLAR_OVER,
  laast,
  MOTTATT,
  PAABEROPELSE,
  sak,
  svar,
  tilbud,
  VEDERLAG_DELVIS,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

const PAABEROPELSENE = Object.entries(KATEGORIER).flatMap(([h, under]) =>
  under.map((u) => ({
    hovedkategori: h as Hovedkategori,
    underkategori: u,
    ...(u === 'endringsordre' ? { endringsordre: 'EO-3' } : h === 'endring' ? MOTTATT : KLAR_OVER),
  }))
);
const PAALEGG = PAABEROPELSENE.find((p) => p.underkategori === 'irregulaer_endring')!;
const SVIKT = PAABEROPELSENE.find((p) => p.hovedkategori === 'svikt')!;

function paaberopt(innhold: Data = PAALEGG): Sak {
  const s = sak();
  s.send('TE', { ...PAABEROPELSE, innhold });
  return s;
}

/** Teksten i brevet med hele mellomrom, som én streng. */
const tekst = (rad: Journalrad) => laast(rad).join('\n').replaceAll('\u00a0', ' ');

const vurderingen = (resultat: string, mener?: MenerOmVarselet): Data => ({
  resultat,
  ...(mener
    ? { grunnlag_varslet_i_tide: false, mener_om_varselet: mener }
    : { grunnlag_varslet_i_tide: true }),
});

function besvar(s: Sak, resultat: string, mener?: MenerOmVarselet, visTilForrige = false): string {
  const { gjeldendeKrav, gjeldendeSvar } = s.u().spor.forhold;
  const nytt = {
    ...svar('forhold', gjeldendeKrav!.id, vurderingen(resultat, mener)),
    ...(visTilForrige && {
      henvisninger: [
        {
          hjemmel: '32.2',
          hendelse: gjeldendeSvar!.dokument,
          element: gjeldendeSvar!.standpunkter.find((p) => p.art === 'rettidighet')!.id,
        },
      ],
    }),
  };
  return tekst(
    s.send(
      'BH',
      gjeldendeSvar
        ? { type: 'revisjon', erstatter: gjeldendeSvar.id, svar: nytt }
        : { type: 'brev', svar: [nytt] }
    )
  );
}

const I_BREV_1 = 'varselet i brev 1 av 2. oktober 2026';
const GJELDENDE = 'Byggherren gjør gjeldende at ';
const VARSELET = 'varselet etter punkt 32.2';

describe('innsigelsen etter punkt 32.2 i svarbrevet (VS-U146 punkt 14)', () => {
  const medVarsel: Record<MenerOmVarselet, string> = {
    for_sent: `${I_BREV_1} kom for sent.`,
    mangler: `${VARSELET} mangler.`,
    for_sent_og_mangler: `${VARSELET} mangler, og at ${I_BREV_1} uansett kom for sent.`,
  };
  const utenVarsel: Record<MenerOmVarselet, string> = {
    for_sent: `${VARSELET} kom for sent.`,
    mangler: `${VARSELET} mangler.`,
    for_sent_og_mangler: `${VARSELET} mangler og uansett kom for sent.`,
  };
  const innsigelsene: Record<MenerOmVarselet, string> = {
    for_sent: `innsigelsen om for sent varsel etter punkt 32.2`,
    mangler: `innsigelsen om manglende varsel etter punkt 32.2`,
    for_sent_og_mangler: `innsigelsen om manglende eller for sent varsel etter punkt 32.2`,
  };
  const meningene = Object.keys(innsigelsene) as MenerOmVarselet[];

  it.each(PAABEROPELSENE.flatMap((p) => meningene.map((m) => [p.underkategori, m, p] as const)))(
    'i %s sier nettopp det byggherren mener: %s',
    (_, mener, innhold) => {
      const brevet = besvar(paaberopt(innhold), 'avslaatt', mener);
      const plikt =
        innhold.hovedkategori === 'endring' && innhold.underkategori !== 'endringsordre';
      expect(brevet).toContain(GJELDENDE + (plikt ? medVarsel : utenVarsel)[mener]);
      expect(brevet).toContain(
        `Svaret på forholdet gjelder bare dersom ${innsigelsene[mener]} ikke fører frem.`
      );
      if (mener === 'mangler') expect(brevet).not.toContain('for sent');
      if (mener === 'for_sent') expect(brevet).not.toContain('mangler');
    }
  );

  it.each([
    ['for_sent', 'kom for sent', 'kom i tide'],
    ['mangler', 'mangler', 'ble gitt'],
    ['for_sent_og_mangler', 'mangler og uansett kom for sent', 'ble gitt i tide'],
  ] as const)('i et samlet svar står i sammendraget og forutsetningen: %s', (mener, feil, hvis) => {
    const s = paaberopt();
    s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: tilbud(125000),
      utdypning: 'Pelingen.',
    });
    const { forhold, vederlag } = s.u().spor;
    const brevet = tekst(
      s.send('BH', {
        type: 'brev',
        svar: [
          svar('forhold', forhold.gjeldendeKrav!.id, vurderingen('avslaatt', mener)),
          svar('vederlag', vederlag.gjeldendeKrav!.id, ...VEDERLAG_DELVIS),
        ],
      })
    );
    expect(brevet).toContain(`${GJELDENDE}${VARSELET} ${feil}. Hvis varselet ${hvis}: `);
    expect(brevet).toContain(`hvis ${VARSELET} ${hvis} og pålegget innebærer en endring`);
    expect(brevet).toContain(
      `Del 2 gjelder bare dersom ${innsigelsene[mener]} og avslaget i del 1 ikke fører frem.`
    );
  });

  it.each([
    ['for_sent', 'kom for sent'],
    ['mangler', 'manglet'],
    ['for_sent_og_mangler', 'manglet og uansett kom for sent'],
  ] as const)('gjengis i totalentreprenørens senere krav: %s', (mener, feil) => {
    const s = paaberopt();
    besvar(s, 'godkjent', mener);
    const kravet = tekst(
      s.send('TE', {
        type: 'krav',
        spor: 'vederlag',
        innhold: tilbud(125000),
        utdypning: 'Pelingen.',
      })
    );
    expect(kravet).toContain(
      `I brev 2 av 3. oktober 2026 gjorde byggherren gjeldende at totalentreprenørens varsel etter punkt 32.2 ${feil}.`
    );
  });

  it.each([
    [PAALEGG, 'for_sent', `${I_BREV_1} kom for sent (punkt 32.2).`],
    [PAALEGG, 'mangler', `${VARSELET} mangler.`],
    [
      PAALEGG,
      'for_sent_og_mangler',
      `${VARSELET} mangler, og at ${I_BREV_1} uansett kom for sent.`,
    ],
    [SVIKT, 'for_sent', `${VARSELET} kom for sent.`],
  ] as const)('fastholdes i forespørselen om dagene', (innhold, mener, feil) => {
    const s = paaberopt(innhold);
    besvar(s, 'godkjent', mener);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const brevet = tekst(
      s.send('BH', {
        type: 'foresporsel',
        spor: 'frist',
        hjemmel: '33.6.2',
        gjelder: 'Forsinket levering av tegninger.',
      })
    );
    expect(brevet).toContain(
      `Byggherren fastholder innsigelsen i brev 2 av 3. oktober 2026 om at ${feil}`
    );
  });
});

describe('innsigelsen i et nytt svar (VS-U178)', () => {
  it('gjentar ikke en henvisning uten et valg selv ved samme innsigelse', () => {
    const s = paaberopt();
    besvar(s, 'avslaatt', 'mangler');
    const nytt = besvar(s, 'godkjent', 'mangler');
    expect(nytt).toContain(`${VARSELET} mangler.`);
    expect(nytt).toContain('Byggherrens forrige svar står i brev 2 av 3. oktober 2026.');
    expect(nytt).not.toMatch(/viser til brev 2|Der skrev byggherren/);
  });

  it('sier hva det valgte brevet meddelte når byggherren nå mener noe annet', () => {
    const s = paaberopt();
    besvar(s, 'avslaatt', 'for_sent');
    const nytt = besvar(s, 'godkjent', 'mangler', true);
    expect(nytt).toContain(`${VARSELET} mangler.`);
    expect(nytt).toContain('brev 2 av 3. oktober 2026');
    expect(nytt).toContain('Der skrev byggherren at varselet kom for sent.');
  });

  it.each([[['for_sent']], [['mangler']], [['for_sent_og_mangler']], [['for_sent', 'mangler']]] as [
    MenerOmVarselet[],
  ][])('uttrykker ingen innsigelse etter %s uten å beskrive et frafall', (ment) => {
    const s = paaberopt();
    for (const mener of ment) besvar(s, 'godkjent', mener);
    const nytt = besvar(s, 'godkjent');
    expect(nytt).toContain('Byggherren har ingen innsigelse mot varselet.');
    expect(nytt).not.toMatch(/gir opp|frafal|kom i tide|jf. innsigelsen/);
  });

  it('er ikke nevnt når byggherren ikke har hatt noen', () => {
    const s = paaberopt();
    besvar(s, 'avslaatt');
    expect(besvar(s, 'godkjent')).not.toContain('arselet');
  });
});

describe('innsigelsen når påberopelsen bygger på flere varsler (VS-U166)', () => {
  it('gjelder alle varslene', () => {
    const s = paaberopt();
    const foerste = s.u().spor.forhold.gjeldendeKrav!;
    const rad = s.rad('TE', {
      krav: [
        {
          id: randomUUID(),
          spor: 'forhold',
          erstatter: foerste.id,
          ...PAALEGG,
          varsler: [
            ...foerste.varsler!,
            {
              id: randomUUID(),
              hjemmel: '32.2',
              henvisning: { hendelse: 'nytt', dato: '2026-10-03' },
            },
          ],
        },
      ],
    });
    const krav = (rad.data.krav as Data[])[0]!;
    ((krav.varsler as Data[])[1]!.henvisning as Data).hendelse = rad.event_id;
    frysBrev(rad, s.journal.slice(0, -1), KJERNE);
    expect(s.u().begrensninger).toEqual([]);
    expect(besvar(s, 'godkjent', 'for_sent')).toContain(
      `${GJELDENDE}varslene i brev 1 av 2. oktober 2026 og brev 2 av 3. oktober 2026 kom for sent.`
    );
  });
});

describe('et nytt svar etter endringsordren (GR-U46)', () => {
  const enEndringsordre = 'Svaret er en endringsordre etter NS 8407 punkt 32.3';
  const staar =
    'Endringsordren i brev 2 av 3. oktober 2026 står. Svaret er ikke en ny endringsordre.';
  const gitt = 'I brev 2 av 3. oktober 2026 ga byggherren endringsordre for forholdet.';

  function medEndringsordre() {
    const s = paaberopt();
    const foerste = besvar(s, 'godkjent');
    return { s, foerste, id: s.u().spor.forhold.gjeldendeSvar!.id };
  }
  const utvid = (s: Sak) =>
    s.send('TE', { ...PAABEROPELSE, utdypning: 'Pålegget gjelder også akse C.' });

  it('er den første godkjenningen fortsatt endringsordren', () => {
    const { foerste } = medEndringsordre();
    expect(foerste).toContain(enEndringsordre);
    expect(foerste).not.toContain('ny endringsordre');
  });

  it('viser en ny godkjenning av en utvidet beskrivelse til endringsordren', () => {
    const { s, id } = medEndringsordre();
    utvid(s);
    const brevet = besvar(s, 'godkjent');
    expect(brevet).toContain(staar);
    expect(brevet).not.toContain(enEndringsordre);
    expect(brevet).not.toContain('akse C');
    expect(s.u().endringsordre).toBe(id);
  });

  it.each([
    ['avslaatt', undefined, 'Byggherren avslår kravet på endringsordre'],
    ['paalegg_frafalt', undefined, 'Byggherren frafaller pålegget'],
    ['godkjent', 'mangler', 'Byggherren er enig i at pålegget innebærer en endring.'],
  ] as const)('sier det nye svaret %s %s at endringsordren ble gitt', (resultat, mener, naa) => {
    const { s, id } = medEndringsordre();
    const brevet = besvar(s, resultat, mener);
    expect(brevet).toContain(gitt);
    expect(brevet).toContain(naa);
    expect(brevet).not.toContain(enEndringsordre);
    expect(s.u().endringsordre).toBe(id);
  });

  it('står endringsordren og brevet den ble gitt i, etter et avslag og en ny versjon av påberopelsen (MM-U50)', () => {
    const { s, foerste, id } = medEndringsordre();
    const godkjenningen = s.journal.at(-1)!;
    const lagret = structuredClone(godkjenningen);
    besvar(s, 'avslaatt');
    utvid(s);
    const u = s.u();
    expect(u.begrensninger).toEqual([]);
    expect(u.endringsordre).toBe(id);
    expect(godkjenningen).toEqual(lagret);
    expect(tekst(godkjenningen)).toBe(foerste);
  });

  it('viser også til den når byggherren har svart noe annet i mellomtiden', () => {
    const { s } = medEndringsordre();
    besvar(s, 'avslaatt');
    expect(besvar(s, 'godkjent')).toContain(staar);
  });

  it('er den første godkjenningen etter en innsigelse endringsordren', () => {
    const s = paaberopt();
    besvar(s, 'godkjent', 'for_sent');
    expect(besvar(s, 'godkjent')).toContain(enEndringsordre);
  });

  it('gjengir et senere krav at endringsordren står', () => {
    const { s } = medEndringsordre();
    utvid(s);
    besvar(s, 'godkjent');
    const kravet = tekst(
      s.send('TE', {
        type: 'krav',
        spor: 'vederlag',
        innhold: tilbud(125000),
        utdypning: 'Pelingen.',
      })
    );
    expect(kravet).toContain(
      'I brev 4 av 5. oktober 2026 svarte byggherren at den tidligere endringsordren står.'
    );
  });

  it('varsler skjemaet bare før endringsordren er gitt', () => {
    const blir = (foer: string | null) =>
      svaretBlirEndringsordre(vurderingen('godkjent'), PAALEGG, KJERNE.regler, foer);
    expect(blir(null)).toBe(true);
    expect(blir(medEndringsordre().id)).toBe(false);
  });
});
