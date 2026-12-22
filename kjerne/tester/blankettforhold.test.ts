/**
 * Brevene i blankettform (#3161, #3168): påberopelsen og svaret på forholdet, og det sporene har
 * felles. Forventningene er eksemplene i `docs/design/prototyper/brevblankett.html` og BL-1 til
 * BL-27. Vederlaget og fristen får her en kort utgave av blanketten, så forutsetningene, sammendraget
 * og kildene prøves gjennom skrivingen og leseren. Innholdet i sporene prøves med #3162 og #3163.
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  type Blankettdel,
  felt,
  ledd,
  type Sporsblankett,
  standpunktsledd,
} from '../frosset/blankettdeler.ts';
import type { Sporsbrevtekst } from '../frosset/brevdeler.ts';
import { gjengi, lagBrevtekst } from '../frosset/brevtekst.ts';
import { punkteneMedBegrunnelse } from '../frosset/tekst.ts';
import { brevtekstI } from '../format/leser.ts';
import { BREVTEKSTEN_I_FRISTEN } from '../spor/frist/tekst.ts';
import { BREVTEKSTEN_I_VEDERLAGET } from '../spor/vederlag/tekst.ts';
import type {
  Avsnitt,
  Blankett,
  Blankettledd,
  Blankettrute,
  Dokument,
  Journalrad,
  Kilde,
  Krav,
  Standpunkt,
  Svar,
} from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { delen, kr, rad, t } from './blankettbrev.ts';
import { SOM_BREV } from './brevet.ts';
import {
  BESKRIVELSE,
  type Data,
  FRISTKRAV,
  gjeldendeKrav,
  INNLEGGET,
  PAABEROPELSE,
  iOrdinaerForm,
  VEDERLAG_DELVIS,
  sak,
  svar,
  TITTEL,
  tilbud,
  utenFelt,
  vederlagssvar,
} from './brevsak.ts';

const SVIKT = {
  type: 'krav',
  spor: 'forhold',
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'medvirkning',
    klar_over_forholdet: '2026-09-07',
  },
  utdypning: 'Østfløyen skulle være ryddet 7. september.',
};
const VEDERLAGSKRAV = { type: 'krav', spor: 'vederlag', innhold: tilbud(180000) };

type Sak = ReturnType<typeof sak>;
const brevet = (r: Journalrad) => gjengi(brevtekstI(r)!);
const delene = (r: Journalrad) => brevtekstI(r)!;
const erBlankett = (r: Journalrad) => delene(r).every((a) => a.oppbygning?.art === 'blankett');
const forutsetningene = (r: Journalrad) =>
  delene(r).flatMap((a) =>
    (a.oppbygning as Blankett).ruter.flatMap((x) => (x.art === 'forutsetning' ? [x.deler] : []))
  );
const henvisningene = (r: Journalrad) => {
  const ut: { tekst: string; kilde: Kilde; erklaering?: string }[] = [];
  const samle = (x: unknown) => {
    if (Array.isArray(x)) x.forEach(samle);
    else if (x && typeof x === 'object') {
      if ('kilde' in x) ut.push(x as (typeof ut)[number]);
      else Object.values(x).forEach(samle);
    }
  };
  samle(delene(r).map((a) => a.oppbygning));
  return ut;
};

const paaForholdet = (s: Sak, v: Data, begrunnelse?: string | null) =>
  svar('forhold', s.krav('forhold'), v, {}, begrunnelse);
const avslag = (s: Sak) => ({ type: 'brev', svar: [paaForholdet(s, { resultat: 'avslaatt' })] });
/** Punkt 34.1.2 gjelder ved svikt, ikke ved en endring, der `varsletITide` er `null`. */
const paaVederlaget = (s: Sak, varsletITide: boolean | null = true) =>
  vederlagssvar(
    s,
    { P1: { vurdering: 'delvis', godkjent_beloep: 140000, aksepterer: true } },
    varsletITide === null ? {} : { hovedkrav_varslet_i_tide: varsletITide }
  );
const paaFristen = (s: Sak, varsletITide = true) =>
  svar(
    'frist',
    s.krav('frist'),
    { frist_varsel_ok: varsletITide, spesifisert_krav_ok: true, vilkar_oppfylt: true, dager: 20 },
    varsletITide
      ? { resultat: 'godkjent', godkjent_dager: 20 }
      : { resultat: 'avslaatt', godkjent_dager: 0 }
  );

// ---------- Den korte utgaven av vederlaget og fristen ----------

const rettidigheten = (s: Svar, hjemmel: string) =>
  s.standpunkter.find(
    (p): p is Extract<Standpunkt, { art: 'rettidighet' }> =>
      p.art === 'rettidighet' && p.hjemmel === hjemmel
  );

const kortBlankett = (
  hjemmel: '34.1.2' | '33.4',
  punkt: string,
  overskrift: string,
  verdi: Blankettledd
): Sporsblankett => ({
  krav: (k, b) => [
    {
      gjelder: k.id,
      punkt,
      overskrift,
      ruter: [
        ...(k.erstatter ? [felt(b.erstatter(k))] : []),
        felt([verdi], 'Krevd'),
        ...b.heleBegrunnelsen(k.id, punkt),
      ],
      sammendrag: { krav: [verdi] },
    },
  ],
  svar: (s, b) => {
    const varselet = rettidigheten(s, hjemmel);
    const om = varselet && b.rettidigheten(varselet, ['varselet'], 'at kravet derfor er tapt');
    return [
      ...(varselet && om
        ? [
            {
              gjelder: s.id,
              punkt: hjemmel,
              overskrift:
                hjemmel === '33.4' ? 'Varsel om fristforlengelse' : 'Innsigelser mot hele kravet',
              ruter: [felt(om, 'Varselet', `punkt ${hjemmel}`), ...b.begrunnelse(s.id, hjemmel)],
              ...(varselet.iTide
                ? {}
                : {
                    innsigelse: {
                      del: { gjelder: s.id, punkt: hjemmel },
                      foer: `innsigelsen om for sent varsel etter punkt ${hjemmel}`,
                      etter: ' ikke fører frem',
                      hvis: 'varselet kom i tide',
                    },
                  }),
            } satisfies Blankettdel,
          ]
        : []),
      {
        gjelder: s.id,
        punkt,
        overskrift,
        ruter: [felt(standpunktsledd('Svaret på kravet.')), ...b.begrunnelse(s.id, 'P1')],
        sammendrag: {
          krav: [verdi],
          svar: ledd('140 000 kr', b.forholdet.length ? ` ${b.hvis()}` : ''),
        },
      },
    ];
  },
  utsagn: (u, b) => {
    if (u.art === 'varsel' && u.hjemmel === hjemmel)
      return [
        {
          gjelder: u.id,
          punkt: 'varsel',
          overskrift: 'Varsel',
          ruter: [felt(ledd('Totalentreprenøren varsler krav.'))],
        },
      ];
    if (u.art === 'foresporsel' && hjemmel === '33.4')
      return [
        {
          gjelder: u.id,
          punkt: 'foresporselen',
          overskrift: 'Forespørselen',
          ruter: [
            felt(ledd('Byggherren ber om dagene.')),
            ...b.heleBegrunnelsen(u.id, 'foresporselen'),
          ],
        },
      ];
    return null;
  },
});

const vederlaget: Sporsbrevtekst = BREVTEKSTEN_I_VEDERLAGET;
const fristen: Sporsbrevtekst = BREVTEKSTEN_I_FRISTEN;
const medAlleSporene = () => {
  const foer = [vederlaget.blankett, fristen.blankett];
  beforeEach(() => {
    vederlaget.blankett = kortBlankett('34.1.2', 'vederlaget', 'Vederlagsjustering', kr(180000));
    fristen.blankett = kortBlankett('33.4', 'fristen', 'Fristforlengelse', t('20 dager'));
  });
  afterEach(() => {
    [vederlaget.blankett, fristen.blankett] = foer;
  });
};

// ---------- Forholdet alene ----------

describe('påberopelsen og svaret på forholdet (eksempel 7, BL-23)', () => {
  it('påberopelsen har grunnlaget, datoen og beskrivelsen i ett punkt, uten beløp og dager', () => {
    const r = sak().send('TE', SVIKT);
    expect(erBlankett(r)).toBe(true);
    expect(brevet(r)).toBe(
      [
        '1 Forholdet',
        'Totalentreprenøren påberoper manglende medvirkning eller leveranser fra byggherren etter NS 8407 punkt\u00a022, jf. punkt\u00a033.1 b og 34.1.2.',
        'Totalentreprenøren ble klar over forholdet 7. september 2026',
        'Totalentreprenørens beskrivelse',
        SVIKT.utdypning,
      ].join('\n\n')
    );
  });

  it.each([
    [
      'godkjent',
      'Byggherren har risikoen for forholdet (NS 8407 punkt\u00a022, jf. punkt\u00a034.1.2).',
    ],
    [
      'avslaatt',
      'Byggherren bestrider å ha risikoen for forholdet (NS 8407 punkt\u00a022, jf. punkt\u00a034.1.2).',
    ],
  ])('svaret «%s» sier bare hvem som har risikoen, og begrunnelsen', (resultat, setningen) => {
    const s = sak();
    s.send('TE', SVIKT);
    const r = s.send('BH', {
      type: 'brev',
      svar: [paaForholdet(s, { resultat }, 'Flyttingen er forsinket.')],
    });
    expect(brevet(r)).toBe(
      ['1 Forholdet', setningen, 'Byggherrens begrunnelse', 'Flyttingen er forsinket.'].join('\n\n')
    );
  });

  it('for sent varsel etter punkt 32.2 står først, og svaret på forholdet sier hva det forutsetter (LV-U107)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const v = paaForholdet(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false }, null);
    const r = s.send('BH', {
      type: 'brev',
      svar: [{ ...v, utdypninger: { '32.2': 'Varselet kom sent.', forhold: 'Vi er enige.' } }],
    });
    expect(brevet(r)).toBe(
      [
        '1 Forholdet',
        'Varselet punkt\u00a032.2 Byggherren gjør gjeldende at varselet i brev 1 av 2. oktober 2026 kom for sent.',
        'Byggherrens begrunnelse',
        'Varselet kom sent.',
        'Svaret på forholdet gjelder bare dersom innsigelsen om for sent varsel etter punkt\u00a032.2 ikke fører frem.',
        'Byggherrens svar Byggherren er enig i at pålegget innebærer en endring.',
        'Byggherrens begrunnelse',
        'Vi er enige.',
      ].join('\n\n')
    );
    expect(punkteneMedBegrunnelse(delene(r))).toEqual([
      { punkt: '32.2', foerstIPunktet: 'Varselet punkt\u00a032.2' },
      { punkt: 'forhold', foerstIPunktet: 'Byggherrens svar' },
    ]);
  });

  it('et nytt svar viser til det forrige, og gir opp innsigelsen med det første brevet som kilde (LV-U73, #3168)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const sent = { resultat: 'avslaatt', grunnlag_varslet_i_tide: false };
    const foerste = s.send('BH', { type: 'brev', svar: [paaForholdet(s, sent)] });
    const revisjon = (v: Data) => ({
      type: 'revisjon',
      erstatter: s.u().spor.forhold.gjeldendeSvar!.id,
      svar: paaForholdet(s, v),
    });
    const gjentatt = s.send('BH', revisjon(sent));
    expect(brevet(gjentatt)).toContain(
      'varselet i brev 1 av 2. oktober 2026 kom for sent, jf. innsigelsen i brev 2 av 3. oktober 2026.'
    );
    const oppgitt = s.send('BH', revisjon({ ...sent, grunnlag_varslet_i_tide: true }));
    expect(brevet(oppgitt)).toContain(
      'Dette er byggherrens nye svar. Byggherrens forrige svar står i brev 3 av 4. oktober 2026.'
    );
    expect(brevet(oppgitt)).toContain(
      'Byggherren gir opp innsigelsen i brev 2 av 3. oktober 2026 og gjør ikke gjeldende at varselet i brev 1 av 2. oktober 2026 kom for sent.'
    );
    const innsigelsen = ((foerste.data.svar as Data[])[0].standpunkter as Data[]).find(
      (p) => p.art === 'rettidighet'
    )!;
    for (const r of [gjentatt, oppgitt])
      expect(henvisningene(r)).toContainEqual({
        art: 'brevhenvisning',
        tekst: 'brev 2 av 3. oktober 2026',
        kilde: { dokument: foerste.event_id, element: innsigelsen.id },
        standpunkt: true,
      });
  });

  it('endringsordren siterer beskrivelsen fra ruten i påberopelsen (GR-U14, #3161)', () => {
    const s = sak();
    const paaberopelsen = s.send('TE', PAABEROPELSE);
    expect(
      delene(paaberopelsen)[0]!.utdypning,
      'forutsetning: teksten står i ruten'
    ).toBeUndefined();
    const r = s.send('BH', {
      type: 'brev',
      svar: [paaForholdet(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true })],
    });
    expect(brevet(r)).toContain(
      `slik pålegget er beskrevet i totalentreprenørens krav i brev 1 av 2. oktober 2026: «${BESKRIVELSE}».`
    );
  });

  it('et samlet brev beholder den ordinære formen til alle sporene i det har blankettform', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', VEDERLAGSKRAV);
    s.send('TE', FRISTKRAV);
    const r = iOrdinaerForm(() =>
      s.send('BH', {
        type: 'brev',
        svar: [
          svar('forhold', s.krav('forhold'), {
            resultat: 'avslaatt',
            grunnlag_varslet_i_tide: true,
          }),
          svar('vederlag', s.krav('vederlag'), ...VEDERLAG_DELVIS),
          paaFristen(s),
        ],
      })
    );
    expect(delene(r).some((a) => a.oppbygning?.art === 'blankett')).toBe(false);
  });
});

// ---------- Det sporene har felles ----------

describe('forholdet i brevene om vederlaget og fristen', () => {
  medAlleSporene();

  it('kravet sier hvor forholdet er påberopt, og hva byggherren svarte, med brevene som kilder (eksempel 3)', () => {
    const s = sak();
    const paaberopelsen = s.send('TE', SVIKT);
    const svaret = s.send('BH', avslag(s));
    const r = s.send('TE', { ...VEDERLAGSKRAV, forbehold: 'Kravet gjelder ikke følgekostnader.' });
    expect(brevet(r)).toBe(
      [
        '1 Forholdet',
        'Påberopt i Brev 1 av 2. oktober 2026',
        'Forholdet Manglende medvirkning eller leveranser fra byggherren (NS 8407 punkt\u00a022)',
        'Tidligere svar I brev 2 av 3. oktober 2026 bestred byggherren å ha risikoen for forholdet.',
        '2 Vederlagsjustering',
        'Krevd 180 000 kr',
        '3 Forbehold',
        'Totalentreprenørens forbehold',
        'Kravet gjelder ikke følgekostnader.',
      ].join('\n\n')
    );
    expect(henvisningene(r).map((h) => h.kilde)).toEqual([
      { dokument: paaberopelsen.event_id, element: s.krav('forhold') },
      { dokument: svaret.event_id, element: (svaret.data.svar as Data[])[0].id },
    ]);
    expect(
      henvisningene(r).some((h) => h.erklaering),
      'brevet bare opplyser (BL-19)'
    ).toBe(false);
  });

  it('en ny kravversjon viser til kravet den erstatter, også etter et innlegg (eksempel 9, BL-24)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('BH', avslag(s));
    const foerste = s.send('TE', VEDERLAGSKRAV);
    const forrige = gjeldendeKrav(s.u(), 'vederlag').id;
    s.send('BH', {
      type: 'innlegg',
      gjelder: foerste.event_id,
      tittel: 'Spørsmål',
      utdypning: 'Kan dere sende mengdene?',
    });
    const r = s.send('TE', { ...VEDERLAGSKRAV, innhold: tilbud(48000) });
    expect(brevet(r)).toContain(
      [
        '1 Forholdet',
        'I brev 2 av 3. oktober 2026 bestred byggherren å ha risikoen for forholdet.',
        '2 Vederlagsjustering',
        'Kravet erstatter totalentreprenørens krav i brev 3 av 4. oktober 2026.',
      ].join('\n\n')
    );
    expect(henvisningene(r).at(-1)!.kilde).toEqual({
      dokument: foerste.event_id,
      element: forrige,
    });
  });

  it('forbeholdet om ubesvart forhold står først og gjelder svarene (eksempel 2, BL-10, GR-U45)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('TE', VEDERLAGSKRAV);
    const r = s.send('BH', { type: 'brev', svar: [paaVederlaget(s)] });
    expect(brevet(r)).toContain(
      '1 Forholdet\n\nByggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.\n\n2 Vederlagsjustering'
    );
    expect(forutsetningene(r)).toEqual([[2]]);
    expect(brevet(r)).not.toContain('ikke svart');
  });

  it('et tidligere avslag og en innsigelse mot hele kravet står foran tallene, med én forutsetning (eksempel 3)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    const avslaget = s.send('BH', avslag(s));
    s.send('TE', VEDERLAGSKRAV);
    const r = s.send('BH', { type: 'brev', svar: [paaVederlaget(s, false)] });
    expect(brevet(r)).toContain(
      [
        '1 Forholdet',
        'Byggherrens svar Byggherren avslår kravet om vederlagsjustering. I brev 2 av 3. oktober 2026 bestred byggherren å ha risikoen for forholdet. Byggherren mener derfor at det ikke er grunnlag for kravet.',
        '2 Innsigelser mot hele kravet',
        'Varselet punkt\u00a034.1.2 Byggherren gjør gjeldende at varselet kom for sent og at kravet derfor er tapt.',
        '3 Vederlagsjustering',
        'Del 3 gjelder bare dersom byggherren har risikoen for forholdet (del 1) og innsigelsen om for sent varsel etter punkt\u00a034.1.2 (del 2) ikke fører frem.',
        'Svaret på kravet.',
      ].join('\n\n')
    );
    expect(forutsetningene(r)).toEqual([[3]]);
    expect(henvisningene(r)[0]!.kilde).toEqual({
      dokument: avslaget.event_id,
      element: (avslaget.data.svar as Data[])[0].id,
    });
  });

  it('svaret på fristen sier avslaget etter det tidligere svaret (eksempel 11)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('BH', avslag(s));
    s.send('TE', FRISTKRAV);
    const r = s.send('BH', { type: 'brev', svar: [paaFristen(s, false)] });
    expect(brevet(r)).toContain(
      'I brev 2 av 3. oktober 2026 bestred byggherren å ha risikoen for forholdet. Byggherren avslår derfor kravet om fristforlengelse.\n\n2 Varsel om fristforlengelse'
    );
    expect(forutsetningene(r)).toEqual([[3]]);
  });

  it('en tidligere godkjenning gir ingen forutsetning (eksempel 1)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [paaForholdet(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true })],
    });
    s.send('TE', VEDERLAGSKRAV);
    const r = s.send('BH', { type: 'brev', svar: [paaVederlaget(s, null)] });
    expect(brevet(r)).toContain(
      '1 Forholdet\n\nTidligere svar I brev 2 av 3. oktober 2026 ga byggherren endringsordre for forholdet.\n\n2 Vederlagsjustering'
    );
    expect(forutsetningene(r)).toEqual([]);
  });

  it('et samlet svar har sammendraget øverst, følgen ved avslaget og forutsetningen én gang (eksempel 5, BL-11)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('TE', VEDERLAGSKRAV);
    s.send('TE', FRISTKRAV);
    const r = s.send('BH', {
      type: 'brev',
      svar: [paaFristen(s), paaVederlaget(s), paaForholdet(s, { resultat: 'avslaatt' }, 'Nei.')],
    });
    expect(brevet(r)).toContain(
      [
        'Sammendrag',
        [
          'Del\tTotalentreprenørens krav\tByggherrens svar',
          '1 Forholdet\tManglende medvirkning eller leveranser fra byggherren (punkt\u00a022)\tByggherren bestrider å ha risikoen for forholdet.',
          '2 Vederlagsjustering\t180 000 kr\t140 000 kr hvis byggherren har risikoen',
          '3 Fristforlengelse\t20 dager\t140 000 kr hvis byggherren har risikoen',
        ].join('\n'),
        '1 Forholdet',
        'Byggherrens svar Byggherren bestrider å ha risikoen for forholdet (NS 8407 punkt\u00a022, jf. punkt\u00a034.1.2) og avslår derfor kravene om vederlagsjustering og fristforlengelse.',
        'Byggherrens begrunnelse',
        'Nei.',
        'Del 2 og 3 gjelder bare dersom avslaget i del 1 ikke fører frem.',
        '2 Vederlagsjustering',
      ].join('\n\n')
    );
    expect(forutsetningene(r)).toEqual([[2, 3]]);
  });

  it('forbeholdet om ubesvart forhold står foran sammendraget, som har tallene (GR-U45, BL-10)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('TE', VEDERLAGSKRAV);
    s.send('TE', FRISTKRAV);
    const r = s.send('BH', { type: 'brev', svar: [paaVederlaget(s), paaFristen(s)] });
    expect(delene(r).flatMap((a) => a.overskrift ?? [])).toEqual([
      '1 Forholdet',
      'Sammendrag',
      '2 Vederlagsjustering',
      '3 Fristforlengelse',
      '4 Forbehold',
    ]);
    expect(forutsetningene(r)).toEqual([[2, 3]]);
  });

  // VS-U119, BL-20: et svar lagt til som ikke sier noe om varselet, er ikke kilden til innsigelsen.
  it.each(['TE', 'BH'] as const)(
    'innsigelsen etter punkt 32.2 har brevet den sto i som kilde når svaret etter er taust (%s)',
    (part) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      const foerste = s.send('BH', {
        type: 'brev',
        svar: [paaForholdet(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: false })],
      });
      s.send('TE', { ...INNLEGGET, gjelder: foerste.event_id });
      const dagen = s.journal.at(-1)!.tidsstempel.slice(0, 10);
      const tidligere = (foerste.data.svar as Data[])[0].id as string;
      s.send('BH', {
        type: 'revisjon',
        erstatter: tidligere,
        svar: paaForholdet(s, { resultat: 'avslaatt' }, null),
        sendt: dagen,
        korrespondansetype: 'e_post',
        beskrivelse: 'Svar på påberopelsen',
        dokumentasjon: ['7f1c2d3e-0000-4000-8000-000000003168'],
      });
      // Et svar lagt til etterpå, sendt før det tause, endrer ikke hva det tause ble lest med.
      s.send('BH', {
        type: 'revisjon',
        erstatter: s.u().spor.forhold.gjeldendeSvar!.id,
        svar: paaForholdet(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }, null),
        sendt: foerste.tidsstempel.slice(0, 10),
        korrespondansetype: 'e_post',
        beskrivelse: 'Svar på påberopelsen',
        dokumentasjon: ['7f1c2d3e-0000-4000-8000-000000003169'],
      });
      const kravet = s.send('TE', VEDERLAGSKRAV);
      const r =
        part === 'TE' ? kravet : s.send('BH', { type: 'brev', svar: [paaVederlaget(s, null)] });
      const innsigelsen = ((foerste.data.svar as Data[])[0].standpunkter as Data[]).find(
        (p) => p.art === 'rettidighet'
      )!;
      expect(erBlankett(r)).toBe(true);
      expect(brevet(r)).toContain(
        'I brev 2 av 3. oktober 2026 gjorde byggherren gjeldende at totalentreprenørens varsel etter punkt\u00a032.2 kom for sent. I byggherrens e-post av'
      );
      expect(henvisningene(r).map((h) => h.kilde)).toContainEqual({
        dokument: foerste.event_id,
        element: innsigelsen.id,
      });
    }
  );

  // VS-U96 punkt 39, BL-23: et svar bare på varselet er ikke et svar på kravet.
  describe('når byggherren bare svarer på varselet, avslår brevet ikke kravet (VS-U96 punkt 39)', () => {
    const kravSomVarsel = utenFelt(FRISTKRAV, 'varsel');
    const paaVarselet = (s: Sak) => ({
      ...svar('frist', s.krav('frist'), { varslet_i_tide: false }, {}, null),
      bare_varselet: true,
    });
    it('i samme brev som avslaget av forholdet', () => {
      const s = sak();
      s.send('TE', SVIKT);
      s.send('TE', kravSomVarsel);
      const r = s.send('BH', {
        type: 'brev',
        svar: [paaForholdet(s, { resultat: 'avslaatt' }), paaVarselet(s)],
      });
      expect(erBlankett(r)).toBe(true);
      expect(brevet(r)).toContain('Byggherren bestrider å ha risikoen for forholdet (');
      expect(brevet(r)).not.toMatch(/avslår/);
    });
    it('etter avslaget i et tidligere brev', () => {
      const s = sak();
      s.send('TE', SVIKT);
      s.send('BH', avslag(s));
      s.send('TE', kravSomVarsel);
      const r = s.send('BH', { type: 'brev', svar: [paaVarselet(s)] });
      expect(erBlankett(r)).toBe(true);
      expect(brevet(r)).toContain(
        'I brev 2 av 3. oktober 2026 bestred byggherren å ha risikoen for forholdet.'
      );
      expect(brevet(r)).not.toMatch(/avslår/);
    });
  });

  it('numrene følger delene i brevet når vederlaget ikke er med (BL-17)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('TE', FRISTKRAV);
    const r = s.send('BH', {
      type: 'brev',
      svar: [paaForholdet(s, { resultat: 'avslaatt' }), paaFristen(s, false)],
    });
    expect(delene(r).flatMap((a) => a.overskrift ?? [])).toEqual([
      'Sammendrag',
      '1 Forholdet',
      '2 Varsel om fristforlengelse',
      '3 Fristforlengelse',
      '4 Forbehold',
    ]);
    // Innsigelsen i sporet har en forutsetning til, som nevner både del 1 og del 2.
    expect(forutsetningene(r)).toEqual([[2, 3], [3]]);
    expect(brevet(r)).toContain('3 Fristforlengelse\t20 dager');
  });

  it('henvisningen til et svar gitt utenfor løsningen står med forbeholdet først (GR-U34 punkt 6, GR-U45)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('TE', VEDERLAGSKRAV);
    const r = s.send('BH', {
      type: 'brev',
      svar: [paaVederlaget(s)],
      svart_utenfor_loesningen: {
        dokumenttype: 'e_post',
        dato: '2026-10-02',
        identifikasjon: 'Svar',
      },
    });
    const [forholdet] = delene(r);
    expect(forholdet!.gjelder).toBe((r.data.utsagn as Data[])[0].id);
    expect(forholdet!.laast).toBe(
      [
        '1 Forholdet',
        'For byggherrens standpunkt til totalentreprenørens påberopelse av manglende medvirkning eller leveranser fra byggherren i brev 1 av 2. oktober 2026 vises det til byggherrens e-post av 2. oktober 2026.',
        'Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet.',
        'Henvisningen og forbeholdet endrer ikke byggherrens tidligere meddelte standpunkt til forholdet.',
      ].join('\n\n')
    );
  });

  it('varselet alene viser til påberopelsen (eksempel 8)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    const r = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    expect(brevet(r)).toBe(
      '1 Forholdet\n\nI brev 1 av 2. oktober 2026 påberopte totalentreprenøren manglende medvirkning eller leveranser fra byggherren.\n\n2 Varsel\n\nTotalentreprenøren varsler krav.'
    );
  });

  it('forespørselen fastholder innsigelsen med standpunktet som kilde (eksempel 12, BL-19)', () => {
    const s = sak();
    s.send('TE', SVIKT);
    const avslaget = s.send('BH', avslag(s));
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const r = s.send('BH', {
      type: 'foresporsel',
      spor: 'frist',
      hjemmel: '33.6.2',
    });
    expect(brevet(r)).toBe(
      '1 Forespørselen\n\nByggherren ber om dagene.\n\n2 Forbehold\n\nByggherren fastholder standpunktet i brev 2 av 3. oktober 2026 om at byggherren ikke har risikoen for forholdet. Forespørselen sendes for det tilfellet at innsigelsen ikke fører frem.'
    );
    expect(henvisningene(r)).toEqual([
      {
        art: 'brevhenvisning',
        tekst: 'brev 2 av 3. oktober 2026',
        kilde: { dokument: avslaget.event_id, element: (avslaget.data.svar as Data[])[0].id },
        erklaering: 'fastholder',
      },
    ]);
  });
});

describe('kilden til en henvisning (BL-20, #3168)', () => {
  medAlleSporene();

  it('korrespondanse uten brevnummer nevnes med parten, typen og datoen, og får ikke noe nummer', () => {
    const s = sak();
    const lagtTil = s.rad('TE', {
      krav: [{ id: 'k-utenfor', spor: 'forhold', ...SVIKT.innhold }],
      opplysninger: [{ id: 'o-utenfor', hva: 'sendt', dato: '2026-09-30' }],
      ...SOM_BREV,
    });
    const r = s.send('TE', VEDERLAGSKRAV);
    expect(brevet(r)).toContain('Påberopt i Totalentreprenørens brev av 30. september 2026');
    expect(henvisningene(r)[0]!.kilde.dokument).toBe(lagtTil.event_id);
  });

  it('to brev med samme nummer i saken gir den fulle merkingen', () => {
    const s = sak();
    s.send('TE', SVIKT);
    const andre = s.send('BH', avslag(s));
    andre.data.brevnummer = 1;
    andre.data.merking = 'K201-KOE-017-01';
    const r = s.send('TE', VEDERLAGSKRAV);
    expect(brevet(r)).toContain('Påberopt i Brev K201-KOE-017-01 av 2. oktober 2026');
  });

  it('et like svar på nytt er ikke «fastholder», og det sendte brevet beholder kilden etter et nytt svar', () => {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('BH', avslag(s));
    s.send('TE', VEDERLAGSKRAV);
    const r = s.send('BH', { type: 'brev', svar: [paaVederlaget(s)] });
    const foer = structuredClone(delene(r));
    const nytt = s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.forhold.gjeldendeSvar!.id,
      svar: paaForholdet(s, { resultat: 'avslaatt' }),
    });
    expect(brevet(nytt)).not.toMatch(/fastholder|endrer/);
    expect(henvisningene(nytt).every((h) => h.erklaering === undefined)).toBe(true);
    expect(s.u().forstaatt).toBe(true);
    expect(delene(s.journal.find((x) => x.event_id === r.event_id)!)).toEqual(foer);
  });
});

describe('partens tekster i blanketten (BL-8, LV-U71)', () => {
  medAlleSporene();

  it('en begrunnelse for et punkt brevet ikke har, avvises', () => {
    const s = sak();
    s.send('TE', SVIKT);
    const v = {
      ...paaForholdet(s, { resultat: 'avslaatt' }, null),
      utdypninger: { '32.2': 'Tekst.' },
    };
    expect(s.avvisning('BH', { type: 'brev', svar: [v] })).toEqual({
      regel: 'UGYLDIG_FORM',
      melding: 'Brevet har ikke punktet utdypningen gjelder («32.2»).',
    });
  });

  it('løsningens ord får harde mellomrom, og partens tekst står som den er skrevet', () => {
    const r = sak().send('TE', { ...SVIKT, utdypning: 'Se punkt 3 i referatet.' });
    expect(brevet(r)).toContain('Se punkt 3 i referatet.');
    expect(delene(r)[0]!.laast).toContain('punkt\u00a033.1');
  });

  it('skjemaet får ett sted per kravpost og per innsigelse med et alternativt tall, og ett per frist (BL-1, BL-5)', () => {
    const innsigelsen: Blankettrute[] = [
      {
        art: 'post',
        gjelder: 'kravpost',
        rad: {
          ...rad('P4', { tekst: [t('P4')] }, { tekst: [t('Produktivitet')] }),
          ruter: [
            {
              art: 'felt',
              ledetekst: 'Særskilt varsel',
              tillegg: 'punkt\u00a034.1.3 tredje ledd',
              tekst: [t('For sent.')],
            },
            {
              art: 'tallrad',
              ledetekst: 'Godkjent beløp',
              vilkaar: 'hvis varselet kom i tide',
              verdi: [kr(30000)],
            },
          ],
        },
      },
    ];
    const tabellen = (gjelder: 'kravpost' | 'frist', noekler: string[]): Blankettrute => ({
      art: 'tabell',
      gjelder,
      kolonner: [{ overskrift: 'Navn' }],
      rader: noekler.map((n) => rad(n, { tekst: [t(n)] })),
    });
    const punktene = (a: Avsnitt[]) =>
      punkteneMedBegrunnelse(a).map((p) => [p.punkt, p.foerstIPunktet]);
    expect(
      punktene([
        delen('s', 'forholdet', '1 Forholdet', [felt([t('Ubesvart.')])]),
        delen('s', 'vederlaget', '2 Vederlagsjustering', [tabellen('kravpost', ['P1', 'P4'])]),
        delen('s', 'postene', '3 De enkelte kravpostene', innsigelsen),
      ])
    ).toEqual([
      ['P1', 'P1'],
      ['P4:34.1.3', 'P4 Produktivitet: Særskilt varsel punkt\u00a034.1.3 tredje ledd'],
      ['P4', 'P4 Produktivitet'],
    ]);
    expect(
      punktene([delen('s', 'fristen', '1 Fristforlengelse', [tabellen('frist', ['f-1', 'f-2'])])])
    ).toEqual([
      ['f-1', 'f-1'],
      ['f-2', 'f-2'],
    ]);
  });
});

describe('totalentreprenørens samlede brev (eksempel 10, BL-25)', () => {
  medAlleSporene();

  // Et brev med krav i flere spor kan ikke sendes ennå (#3155), så teksten lages direkte.
  it('har sammendraget med bare totalentreprenørens kolonne, og «Forholdet» én gang', () => {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('TE', VEDERLAGSKRAV);
    s.send('TE', FRISTKRAV);
    const krav = s.u().spor;
    const kravene: Krav[] = [
      krav.frist.gjeldendeKrav!,
      krav.forhold.gjeldendeKrav!,
      krav.vederlag.gjeldendeKrav!,
    ];
    const nytt: Dokument = {
      id: 'samlet',
      avsender: 'TE',
      lagtTilAv: 'TE',
      registrert: '2026-10-05T10:00:00Z',
      opplysninger: [],
      dokumentasjon: [],
      krav: kravene,
      svar: [],
      utsagn: [],
      brevtekst: null,
      brevtittel: null,
      brevhode: null,
      rammetekst: null,
      brevnummer: null,
      merking: null,
      deresRef: [],
    } as unknown as Dokument;
    const tekst = lagBrevtekst(
      nytt,
      [],
      {
        sakskode: { kode: 'koe', loepenummer: 24 },
        tittel: TITTEL,
        svarPaaPaaberopelsen: null,
        datoopplysninger: [],
        rettetDato: {},
        sisteKunnskapsdato: null,
        subsidiaer: { vederlag: [], frist: [] },
        avklartVedFrafall: false,
        innsigelseneFoer: { forhold: [], vederlag: [], frist: [] },
        kravpostvarsler: {},
        varseletISvaret: {},
        utenRegistrertVarsel: [],
        utenVirkning: [],
        varsletFoer: {},
        paaberopelse: krav.forhold.gjeldendeKrav!,
      },
      KJERNE.regler
    );
    expect(tekst.flatMap((a) => a.overskrift ?? [])).toEqual([
      'Sammendrag',
      '1 Forholdet',
      '2 Vederlagsjustering',
      '3 Fristforlengelse',
    ]);
    expect(tekst[0]!.laast).toBe(
      [
        'Sammendrag',
        [
          'Del\tTotalentreprenørens påberopelse og krav',
          '1 Forholdet\tManglende medvirkning eller leveranser fra byggherren (punkt\u00a022)',
          '2 Vederlagsjustering\t180 000 kr',
          '3 Fristforlengelse\t20 dager',
        ].join('\n'),
      ].join('\n\n')
    );
    expect(blankettenI(tekst, 'forhold').ruter[0]).toMatchObject({ art: 'felt' });
  });
});

const blankettenI = (tekst: Avsnitt[], punkt: string) =>
  tekst.find((a) => a.punkt === punkt)!.oppbygning as Blankett;
