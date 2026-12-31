/**
 * Forespørselen og svaret etter § 33.6.2 i brevene.
 * Saken i minnet er `sak()` i `brevsak.ts`.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { lesJournal, standpunkterISvaret } from '../format/leser.ts';
import type { Journalrad } from '../typer.ts';
import { partensTekster } from '../format/blanketten.ts';
import { vilkaarForFriststandpunkt } from '../spor/frist/format.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { begrunnelsenKanAvvisesSomSvar, foresporselForFristsvar } from '../spor/frist/utledning.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  type Data,
  FRISTKRAV,
  FRIST_FULLT,
  I_SAKEN,
  PAABEROPELSE,
  fristforlengelse,
  laast,
  medFristen,
  sak,
  svar,
  tekst,
  VARSLER_OG_KREVER_FRIST,
  somSvar,
} from './brevsak.ts';

describe('forespørselen og svaret etter § 33.6.2 (VS-U17, VS-U19, VS-U27, VS-U29, LV-U18)', () => {
  const foresporsel = {
    type: 'foresporsel',
    spor: 'frist',
    hjemmel: '33.6.2',
    gjelder: 'Forsinket levering av tegninger.',
  };
  const begrunnelseB = 'Omfanget av omprosjekteringen er ikke kjent ennå.';
  const id = (rad: Journalrad) => (rad.data.utsagn as Data[])[0].id as string;
  const medForesporsel = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const f = s.send('BH', foresporsel);
    return { s, f: id(f), rad: f };
  };
  const medBegrunnelse = () => {
    const { s, f, rad } = medForesporsel();
    const b = s.send('TE', {
      type: 'foresporselssvar',
      svarer_paa: [{ hendelse: rad.event_id, element: f, dato: '2026-10-03' }],
      utdypning: begrunnelseB,
    });
    return { s, f, b: id(b), rad: b };
  };
  const fristsvar = (s: ReturnType<typeof sak>, vurderinger: Data, resultat: Data) =>
    s.send('BH', { type: 'brev', svar: [svar('frist', s.krav('frist'), vurderinger, resultat)] });

  it('forespørselen ber om dagene eller begrunnelsen og sier fristen og følgen, i delen «1 Forespørselen», uten dager og uten oppgitt dato (U-3 i BF-47, LV-U84 punkt 18, BL-26)', () => {
    const { rad } = medForesporsel();
    expect(tekst(rad).map((a) => a.overskrift)).toEqual(['1 Forespørselen']);
    expect(laast(rad)).toEqual([
      `1 Forespørselen\n\nByggherren ber etter NS 8407 punkt\u00a033.6.2 totalentreprenøren angi og begrunne det antall dager totalentreprenøren krever som fristforlengelse som følge av forholdet ${I_SAKEN}.\n\nForsinket levering av tegninger.\n\nHar totalentreprenøren ikke grunnlag for å beregne kravet, skal totalentreprenøren i stedet begrunne hvorfor grunnlaget ikke foreligger.\n\nTotalentreprenøren skal svare uten ugrunnet opphold etter mottak av forespørselen. Svarer ikke totalentreprenøren innen denne fristen, tapes kravet på fristforlengelse.`,
    ]);
    expect(rad.data.opplysninger).toBeUndefined();
  });

  describe('forbeholdet når byggherren har innsigelser (LV-U76, LV-U77)', () => {
    const utenOverskrift = (a: { laast: string; overskrift?: string }) =>
      a.laast.slice(`${a.overskrift}\n\n`.length);
    const setningenEtterLvU18 = (rad: Journalrad) => utenOverskrift(tekst(rad)[0]);
    const forbeholdet = (rad: Journalrad) => {
      const punkt = tekst(rad)[1];
      expect(punkt?.overskrift, 'U-3 i BF-47: forbeholdet står i del 2').toBe('2 Forbehold');
      return utenOverskrift(punkt);
    };
    const forholdssvar = (s: ReturnType<typeof sak>, vurderinger: Data) =>
      s.send('BH', { type: 'brev', svar: [svar('forhold', s.krav('forhold'), vurderinger)] });
    it('LV-U77: preklusjonen etter § 32.2 og avslaget står i rekkefølgen etter OV-U32', () => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      forholdssvar(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: false });
      const rad = s.send('BH', foresporsel);
      expect(forbeholdet(rad)).toBe(
        [
          'Byggherren fastholder innsigelsen i brev 2 av 3. oktober 2026 om at varselet i brev 1 av 2. oktober 2026 kom for sent (punkt\u00a032.2).',
          'Byggherren fastholder avslaget i brev 2 av 3. oktober 2026 av kravet på endringsordre.',
          'Forespørselen sendes for det tilfellet at innsigelsene ikke fører frem.',
        ].join(' ')
      );
    });

    it('LV-U77: et avslått forhold fastholdes også uten påberopelsen etter § 33.4', () => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      forholdssvar(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
      const rad = s.send('BH', foresporsel);
      expect(forbeholdet(rad)).toBe(
        'Byggherren fastholder avslaget i brev 2 av 3. oktober 2026 av kravet på endringsordre. Forespørselen sendes for det tilfellet at innsigelsen ikke fører frem.'
      );
    });

    it('LV-U77: preklusjonen etter § 32.2 i svaret på en tidligere påberopelsesversjon står, også når den nye versjonen er ubesvart (arbeidsvalget 15.10 i #500)', () => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      forholdssvar(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: false });
      s.send('TE', PAABEROPELSE);
      const rad = s.send('BH', foresporsel);
      expect(forbeholdet(rad)).toBe(
        'Byggherren fastholder innsigelsen i brev 2 av 3. oktober 2026 om at varselet i brev 1 av 2. oktober 2026 kom for sent (punkt\u00a032.2). Forespørselen sendes for det tilfellet at innsigelsen ikke fører frem.'
      );
    });

    it('LV-U49: brevene med varslene forbeholdet sier kom for sent, står under «Deres ref.»', () => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      forholdssvar(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: false });
      expect(s.send('BH', foresporsel).data.deres_ref).toEqual(['K201-KOE-017-01']);
      const k = sak();
      k.send('TE', PAABEROPELSE);
      expect(
        k.send('BH', foresporsel).data.deres_ref,
        'kontrollsak: uten innsigelser viser forespørselen ikke til et brev'
      ).toBeUndefined();
    });

    it('LV-U77: et avslag og en preklusjon byggherren har gitt opp i et nytt svar på forholdet, står ikke i forespørselen', () => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      forholdssvar(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: false });
      s.send('BH', {
        type: 'revisjon',
        erstatter: s.u().spor.forhold.gjeldendeSvar!.id,
        svar: svar('forhold', s.krav('forhold'), {
          resultat: 'godkjent',
          grunnlag_varslet_i_tide: true,
        }),
      });
      const rad = s.send('BH', foresporsel);
      expect(
        tekst(rad).map((a) => a.overskrift),
        'U-3 i BF-47: uten innsigelser har brevet bare punktet med forespørselen'
      ).toEqual(['1 Forespørselen']);
      expect(setningenEtterLvU18(rad)).not.toContain('fastholder');
    });
  });

  describe('et nytt fristkrav etter at kravet som svarte på forespørselen er trukket (VS-U88 punkt 9, OV-U144 punkt 3)', () => {
    const vurderingen = {
      spesifisert_krav_ok: true,
      frist_varsel_ok: true,
      vilkar_oppfylt: true,
      dager: 20,
    };
    /** Svaret på fristkravet, fra løsningen eller lagt til med `sendt`. */
    const svaret = (s: ReturnType<typeof sak>, vurderinger: Data, sendt: string | null = null) => {
      const { gjeldendeKrav: krav } = s.u().spor.frist;
      const v = medFristen(vurderinger);
      const kontekst = {
        krav: krav!,
        paaberopelse: s.u().spor.forhold.gjeldendeKrav,
        foresporsel: foresporselForFristsvar(s.u()),
        lagtTil: sendt !== null,
      };
      const utregning = regnUtSvar('frist', v, kontekst, KJERNE.regler) as unknown as Data;
      return {
        type: 'brev',
        ...(sendt ? { sendt, ...SOM_BREV, dokumentasjon: [randomUUID()] } : {}),
        svar: [svar('frist', krav!.id, v, utregning, sendt ? null : undefined)],
      };
    };
    /** Det nye kravet etter innsigelsen i brev 4. `dag` er dagen etter at det ble sendt. */
    const medNyttKrav = (svarteITide = false) => {
      const { s } = medForesporsel();
      const krevDager = () => s.send('TE', FRISTKRAV);
      const kommando = somSvar(s, FRISTKRAV);
      const [krav] = s.send('TE', kommando).data.krav as Data[];
      expect(krav.svarer_paa, 'VS-U163 punkt 4').toEqual(kommando.innhold.svarer_paa);
      s.send('BH', svaret(s, { ...vurderingen, foresporsel_svar_ok: svarteITide }));
      s.send('TE', { type: 'trekk', spor: 'frist' });
      const dag = krevDager().tidsstempel.slice(0, 10);
      return { s, dag };
    };

    it('nytt krav og gjentatt innsigelse etter 33.6.2 gir ingen automatisk henvisning', () => {
      const { s } = medNyttKrav();
      const rad = s.send('BH', svaret(s, { ...vurderingen, foresporsel_svar_ok: false }));
      expect(laast(rad).join(' ')).not.toContain('jf. innsigelsen i brev 4');
      expect(tidligereSvar(s.u())).toMatchObject([
        { standpunkt: { hjemmel: '33.6.2', iTide: false } },
        { standpunkt: { hjemmel: '33.6.2', iTide: false } },
      ]);
    });

    it('brev med nytt standpunkt etter 33.6.2 viser ikke automatisk til tidligere svar', () => {
      const { s } = medNyttKrav();
      const rad = s.send('BH', svaret(s, { ...vurderingen, foresporsel_svar_ok: true }));
      expect(laast(rad).join(' ')).toContain(
        'Byggherren har ingen innsigelse etter punkt\u00a033.6.2'
      );
      expect(laast(rad).join(' ')).not.toContain('brev 4 av');
      expect(tidligereSvar(s.u())).toMatchObject([
        { standpunkt: { hjemmel: '33.6.2', iTide: false } },
        { standpunkt: { hjemmel: '33.6.2', iTide: true } },
      ]);
    });
  });

  it('VS-U163: forespørselen kan sendes når TE har krevd dager, og bare BH kan sende den', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    expect(s.avvist('TE', foresporsel)).toBe('FEIL_PART');
    s.send('TE', FRISTKRAV);
    expect(laast(s.send('BH', foresporsel)).join(' ')).toContain('allerede krevd 20 dager');
  });

  it('verken et fristkrav i et dokument eller et krav fra løsningen stopper forespørselen (VS-U163)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', {
      type: 'registrert_brev',
      innhold: [{ avsender: 'TE', art: 'krav', spor: 'frist' }],
      ...SOM_BREV,
      sendt: '2026-10-01',
      dokumentasjon: [randomUUID()],
    });
    expect(s.avvist('BH', foresporsel)).toBeNull();
    s.send('TE', FRISTKRAV);
    expect(s.avvist('BH', foresporsel), 'kontrollsak').toBeNull();
  });

  it('VS-U163: brevet opplyser om dagene som er krevd', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', FRISTKRAV);
    expect(laast(s.send('BH', foresporsel)).join(' ')).toContain('allerede krevd 20 dager');
  });

  it('KA-U84: innsigelsen etter § 33.6.2 følger etter innsigelsen etter § 33.4', () => {
    const { s } = medForesporsel();
    s.send('TE', somSvar(s, FRISTKRAV));
    const rad = fristsvar(
      s,
      {
        ...FRIST_FULLT[0],
        frist_varsel_ok: false,
        foresporsel_svar_ok: false,
      },
      { resultat: 'avslaatt', godkjent_dager: 0 }
    );
    expect(s.u().spor.frist.gjeldendeSvar!.utregning.frister).toMatchObject([
      {
        innsigelser: [{ hjemmel: '33.4' }, { hjemmel: '33.6.2' }],
        alternativer: [
          { ved: 'tap', dager: 0 },
          { ved: 'ellers', dager: 20 },
        ],
      },
    ]);
    expect(
      laast(rad)
        .join('\n\n')
        .match(/^Del .* gjelder bare dersom .*$/gm)
    ).toEqual([
      'Del 3 gjelder bare dersom innsigelsen om for sent varsel etter punkt\u00a033.4 (del 2) ikke fører frem.',
      'Del 4 gjelder bare dersom innsigelsen om for sent varsel etter punkt\u00a033.4 (del 2) ikke fører frem og innsigelsen om for sent svar på forespørselen etter punkt\u00a033.6.2 (del 3) ikke fører frem.',
    ]);
  });

  it('VG-A-01: brevet sier at svaret på forespørselen etter § 33.6.2 kom for sent, ikke «prekludert» (HF-U11, MM-U23)', () => {
    const { s } = medForesporsel();
    s.send('TE', somSvar(s, FRISTKRAV));
    const rad = fristsvar(
      s,
      {
        ...FRIST_FULLT[0],
        frist_varsel_ok: true,
        foresporsel_svar_ok: false,
      },
      { resultat: 'avslaatt', godkjent_dager: 0 }
    );
    expect(laast(rad).join(' ')).toMatch(/33.6.2.*kom for sent/);
    expect(laast(rad).join(' ')).not.toContain('prekludert');
  });

  it('KA-U86: etter innsigelsen etter § 33.6.2 alene er også en bekreftet hindring subsidiær', () => {
    const vurdering = { ...FRIST_FULLT[0], frist_varsel_ok: true };
    const foranHindringen = (iTide: boolean) => {
      const { s } = medForesporsel();
      s.send('TE', somSvar(s, FRISTKRAV));
      const rad = fristsvar(
        s,
        { ...vurdering, foresporsel_svar_ok: iTide },
        iTide
          ? { resultat: 'godkjent', godkjent_dager: 20 }
          : { resultat: 'avslaatt', godkjent_dager: 0 }
      );
      const sendt = s.u().spor.frist.gjeldendeSvar!;
      expect(sendt.dokument).toBe(rad.event_id);
      const hindring = sendt.standpunkter.find((p) => p.art === 'hindring')!;
      expect(hindring.oppfylt).toBe(true);
      return vilkaarForFriststandpunkt(
        sendt.standpunkter,
        hindring,
        false,
        sendt.beslutningsgrunnlag.uten_virkning
      );
    };
    expect(foranHindringen(false)).toMatchObject([
      { art: 'rettidighet', hjemmel: '33.6.2', iTide: false },
    ]);
    expect(foranHindringen(true)).toBeNull();
  });

  it('et svar som gjør gjeldende at svaret på forespørselen etter § 33.6.2 kom for sent, godtas uten begrunnelse (KA-U46 punkt 1, VS-U17)', () => {
    const { s } = medForesporsel();
    s.send('TE', somSvar(s, FRISTKRAV));
    const vurdert = (vurderinger: Data) => ({
      ...FRIST_FULLT[0],
      ...vurderinger,
    });
    const resultat = { resultat: 'avslaatt', godkjent_dager: 0 };
    const brevet = (vurderinger: Data) => ({
      type: 'brev',
      svar: [svar('frist', s.krav('frist'), vurdert(vurderinger), resultat, null)],
    });
    expect(
      s.avvisning('BH', brevet({ frist_varsel_ok: true, foresporsel_svar_ok: false }))
    ).toBeNull();
    expect(
      s.avvisning(
        'BH',
        brevet({ frist_varsel_ok: false, foresporsel_svar_ok: false, vilkar_oppfylt: false })
      )
    ).toBeNull();
  });

  it('VG-A-01: den frosne brevteksten leses med samme ordlyd (MM-U9)', () => {
    const { s } = medForesporsel();
    s.send('TE', somSvar(s, FRISTKRAV));
    const rad = fristsvar(
      s,
      {
        ...FRIST_FULLT[0],
        frist_varsel_ok: false,
        foresporsel_svar_ok: true,
      },
      { resultat: 'avslaatt', godkjent_dager: 0 }
    );
    const gammel = structuredClone(rad.data.brevtekst);
    expect(gammel).toBeDefined();
    expect(s.u().spor.frist.gjeldendeSvar!.utregning.frister).toMatchObject([
      { godkjent_dager: 0 },
    ]);
    expect(lesJournal(s.journal, KJERNE.leserformat).at(-1)).toMatchObject({
      art: 'dokument',
      dokument: { brevtekst: gammel },
    });
  });

  it('kravet som svarer på forespørselen, sier det (LV-U18 setning 3), og byggherren kan påberope punkt 33.6.1 (VS-U154)', () => {
    const { s } = medForesporsel();
    const krav = s.send('TE', somSvar(s, FRISTKRAV));
    expect(laast(krav)).toEqual([
      '1 Fristforlengelse\n\nTotalentreprenøren varsler krav om fristforlengelse etter NS 8407 punkt\u00a033.4. Totalentreprenøren krever fristforlengelse. Kravet er svar på byggherrens forespørsel (NS 8407 punkt\u00a033.6.2 annet ledd bokstav a).\n\nFrist\tKrevd\nSluttfristen\t20 dager\n\nTotalentreprenørens begrunnelse',
    ]);
    expect(krav.data.deres_ref, 'LV-U84 punkt 19: brevet viser til forespørselen').toContain(
      'K201-KOE-017-02'
    );
    const kravId = s.krav('frist');
    expect(
      s.avvist('BH', {
        type: 'brev',
        svar: [
          svar(
            'frist',
            kravId,
            {
              ...FRIST_FULLT[0],
              foresporsel_svar_ok: true,
              spesifisert_krav_ok: false,
              dager_maatte_forstaa: 0,
            },
            { resultat: 'avslaatt', godkjent_dager: 0 }
          ),
        ],
      })
    ).toBeNull();
  });

  it('VS-U154: byggherren svarer på spesifiseringen også når kravet svarer på forespørselen', () => {
    const { s } = medForesporsel();
    s.send('TE', somSvar(s, FRISTKRAV));
    const svaret = (spesifisering: Record<string, unknown>) => ({
      type: 'brev',
      svar: [
        svar(
          'frist',
          s.krav('frist'),
          { ...FRIST_FULLT[0], foresporsel_svar_ok: true, ...spesifisering },
          { resultat: 'godkjent', godkjent_dager: 20 }
        ),
      ],
    });
    expect(s.avvist('BH', svaret({ spesifisert_krav_ok: true }))).toBeNull();
    expect(
      s.avvist('BH', svaret({ spesifisert_krav_ok: undefined })),
      'kontrollsak: uten spørsmålet'
    ).toBe('UGYLDIG_VURDERING');
  });

  it('VS-U17: «svaret kom for sent» etter § 33.6.2 tredje ledd avslår kravet prinsipalt, med forespørselen svaret gjelder', () => {
    const { s } = medForesporsel();
    s.send('TE', somSvar(s, FRISTKRAV));
    const kravId = s.krav('frist');
    const rad = fristsvar(
      s,
      { ...FRIST_FULLT[0], foresporsel_svar_ok: false },
      { resultat: 'avslaatt', godkjent_dager: 0 }
    );
    const standpunkter = (rad.data.svar as Data[])[0].standpunkter as Data[];
    expect(standpunkter.find((p) => p.hjemmel === '33.6.2')).toMatchObject({
      art: 'rettidighet',
      gjelder: kravId,
      i_tide: false,
    });
    expect(laast(rad).join('\n\n')).toContain(
      '2 Svaret på forespørselen\n\nSvaret punkt\u00a033.6.2 Byggherren gjør gjeldende at totalentreprenørens svar på forespørselen i brev 2 av 3. oktober 2026 kom for sent. Byggherren mener derfor at kravet om fristforlengelse er tapt.'
    );
    expect((rad.data.svar as Data[])[0]).not.toHaveProperty('utregning');
    expect(s.u().spor.frist.gjeldendeSvar!.utregning).toMatchObject({
      frister: [{ resultat: 'avslaatt' }],
    });
  });

  it('VS-U24: rettidigheten etter § 33.6.2 foran rettidigheten etter § 33.4 er ikke forstått', () => {
    const { s } = medForesporsel();
    s.send('TE', somSvar(s, FRISTKRAV));
    const rad = fristsvar(
      s,
      { ...FRIST_FULLT[0], foresporsel_svar_ok: false },
      { resultat: 'avslaatt', godkjent_dager: 0 }
    );
    const svar = (rad.data.svar as Data[])[0];
    const standpunkter = svar.standpunkter as Data[];
    expect(
      standpunkter.filter((p) => p.art === 'rettidighet').map((p) => p.hjemmel),
      'kontrollsak: begge hjemlene står, § 33.4 først'
    ).toEqual(['33.4', '33.6.2']);
    expect(() => standpunkterISvaret('frist', svar)).not.toThrow();
    const ombyttet = [standpunkter[1], standpunkter[0], ...standpunkter.slice(2)];
    expect(() => standpunkterISvaret('frist', { ...svar, standpunkter: ombyttet })).toThrow(
      /bare § 33.4 og deretter § 33.6.2 er lov/
    );
  });

  it('begrunnelsen etter annet ledd b sier at grunnlaget mangler, med totalentreprenørens tekst (LV-U84 punkt 19, eksempel 12 B)', () => {
    const { rad, b } = medBegrunnelse();
    expect(tekst(rad).map((a) => [a.gjelder, a.laast])).toEqual([
      [
        b,
        '1 Grunnlaget for å beregne kravet\n\nTotalentreprenøren har ikke grunnlag for å beregne kravet om fristforlengelse (NS 8407 punkt\u00a033.6.2 annet ledd bokstav b).\n\nTotalentreprenørens begrunnelse',
      ],
    ]);
    expect(
      tekst(rad)
        .flatMap(partensTekster)
        .map((t) => t.tekst)
    ).toEqual([begrunnelseB]);
    expect(rad.data.deres_ref, 'LV-U84 punkt 19: svaret viser til forespørselen').toEqual([
      'K201-KOE-017-02',
    ]);
  });

  describe('titlene på forespørselen og begrunnelsen (LV-U25, LV-U27, #2379)', () => {
    const lestTittel = (journal: Journalrad[]) => {
      const lest = lesJournal(journal, KJERNE.leserformat).at(-1)!;
      return lest.art === 'dokument' ? lest.dokument.brevtittel : lest.art;
    };

    it('forespørselen har tittelen i U-3 i BF-47 med sakens kode, og leseren gir den', () => {
      const { s, rad } = medForesporsel();
      expect(rad.data.brevtittel).toBe('Forespørsel om spesifisert krav i sak KOE-17');
      expect(rad.data.traadtittel).toBe('Forespørsel om spesifisert krav');
      expect(lestTittel(s.journal)).toBe('Forespørsel om spesifisert krav i sak KOE-17');
    });

    it('begrunnelsen etter annet ledd b har en tittel med sakens kode, og leseren gir den', () => {
      const { s, rad } = medBegrunnelse();
      expect(rad.data.brevtittel).toBe('Svar på forespørselen om spesifisert krav i sak KOE-17');
      expect(lestTittel(s.journal)).toBe('Svar på forespørselen om spesifisert krav i sak KOE-17');
    });

    it('MM-U50: en forespørsel sendt uten tittel leses som før, uten tittel', () => {
      const { s, rad } = medForesporsel();
      const uten = { ...rad, data: { ...rad.data } };
      delete uten.data.brevtittel;
      delete uten.data.tittelopplysninger;
      delete uten.data.traadtittel;
      expect(lestTittel([...s.journal.slice(0, -1), uten])).toBeNull();
    });
  });

  it('KA-U1, VS-U27: én begrunnelse per forespørsel fra appen, bare fra TE', () => {
    const { s, f, rad } = medForesporsel();
    const valgt = { hendelse: rad.event_id, element: f, dato: '2026-10-03' };
    const kommando = { type: 'foresporselssvar', svarer_paa: [valgt], utdypning: begrunnelseB };
    const foer = structuredClone(s.journal);
    expect(s.avvist('BH', kommando)).toBe('FEIL_PART');
    const ukjent = { ...valgt, element: randomUUID() };
    expect(s.avvist('TE', { ...kommando, svarer_paa: [ukjent] })).toBe('INGEN_FORESPORSEL');
    expect(s.journal).toEqual(foer);
    s.send('TE', kommando);
    expect(s.avvist('TE', kommando)).toBe('FORESPORSEL_BESVART');
    expect(s.avvist('TE', { ...kommando, svarer_paa: [ukjent] })).toBe('INGEN_FORESPORSEL');
  });

  it('et krav etter begrunnelsen svarer ikke på forespørselen, og § 33.6.1 gjelder (femte ledd)', () => {
    const { s } = medBegrunnelse();
    const krav = s.send('TE', FRISTKRAV);
    expect(laast(krav).at(-1)).toBe(fristforlengelse(2, 20, VARSLER_OG_KREVER_FRIST));
  });

  it('VS-U88 punkt 8: svaret på det første kravet etter begrunnelsen påberoper at den kom for sent, uten en innsigelse først', () => {
    const { s, b } = medBegrunnelse();
    s.send('TE', FRISTKRAV);
    const rad = fristsvar(
      s,
      { ...FRIST_FULLT[0], foresporsel_svar_ok: false },
      { resultat: 'avslaatt', godkjent_dager: 0 }
    );
    const p = ((rad.data.svar as Data[])[0].standpunkter as Data[]).find(
      (x) => x.hjemmel === '33.6.2'
    );
    expect(p).toMatchObject({ gjelder: b, i_tide: false });
    expect(laast(rad).join('\n\n')).toContain(
      'Byggherren gjør gjeldende at totalentreprenørens svar på forespørselen i brev 2 av 3. oktober 2026 kom for sent.'
    );
  });

  describe('VS-U95: standpunktet om at begrunnelsen ikke er et svar etter § 33.6.2 annet ledd', () => {
    const ikkeSvar = () => {
      const v: Data = { ...FRIST_FULLT[0], begrunnelse_ikke_svar: true };
      return v;
    };
    const medKravEtterBegrunnelsen = () => {
      const m = medBegrunnelse();
      m.s.send('TE', FRISTKRAV);
      return m;
    };

    it('VS-U95, VS-U88 punkt 8 og 9: standpunktet står i svaret på det første kravet etter begrunnelsen, registreres og vises uten utledet virkning', () => {
      const { s, b } = medKravEtterBegrunnelsen();
      const rad = fristsvar(s, ikkeSvar(), { resultat: 'godkjent', godkjent_dager: 20 });
      const svaret = (rad.data.svar as Data[])[0];
      const standpunkter = svaret.standpunkter as Data[];
      const p = standpunkter.find((x) => x.art === 'ikke_svar')!;
      expect(p).toMatchObject({ gjelder: b, hjemmel: '33.6.2' });
      expect(
        standpunkter.filter((x) => x.hjemmel === '33.6.2'),
        'ett standpunkt etter § 33.6.2 (VS-U88 punkt 8)'
      ).toHaveLength(1);
      expect(svaret).not.toHaveProperty('utregning');
      expect(s.u().spor.frist.gjeldendeSvar!.utregning).toEqual({
        frister: [
          expect.objectContaining({
            resultat: 'godkjent',
            godkjent_dager: 20,
            innsigelser: [],
            alternativer: [{ ved: 'ellers', dager: 20 }],
          }),
        ],
      });
      expect(laast(rad).join('\n\n')).toContain(
        '2 Svaret på forespørselen\n\nSvaret punkt\u00a033.6.2 Byggherren gjør gjeldende at totalentreprenørens begrunnelse i brev 3 av 4. oktober 2026 ikke er et svar på forespørselen etter punkt\u00a033.6.2 annet ledd.'
      );
      expect(rad.data.deres_ref, 'LV-U49: brevet med begrunnelsen').toEqual([
        'K201-KOE-017-03',
        'K201-KOE-017-04',
      ]);
      expect(s.u().forstaatt).toBe(true);
    });

    it('VS-U95: kontrollsak, at begrunnelsen kom for sent, gir laget etter § 33.6.2 tredje ledd', () => {
      const { s } = medKravEtterBegrunnelsen();
      const rad = fristsvar(
        s,
        { ...FRIST_FULLT[0], foresporsel_svar_ok: false },
        { resultat: 'avslaatt', godkjent_dager: 0 }
      );
      const svaret = (rad.data.svar as Data[])[0];
      const r = (svaret.standpunkter as Data[]).find((x) => x.hjemmel === '33.6.2')!;
      expect(s.u().spor.frist.gjeldendeSvar!.utregning.frister).toMatchObject([
        { innsigelser: [{ id: r.id }] },
      ]);
      expect(svaret).not.toHaveProperty('utregning');
      expect(
        (s.u().spor.frist.gjeldendeSvar!.utregning as { frister: Data[] }).frister[0].resultat
      ).toBe('avslaatt');
    });

    const etterInnsigelsenMotVarselet = (standpunktet: Data) => {
      const { s } = medKravEtterBegrunnelsen();
      const rad = fristsvar(
        s,
        { ...FRIST_FULLT[0], frist_varsel_ok: false, ...standpunktet },
        { resultat: 'avslaatt', godkjent_dager: 0 }
      );
      const svaret = (rad.data.svar as Data[])[0];
      const p = (svaret.standpunkter as Data[]).find((x) => x.hjemmel === '33.6.2');
      expect(p, 'svaret har standpunktet etter § 33.6.2').toBeDefined();
      const lest = s.u().spor.frist.gjeldendeSvar!;
      const punkt = lest.standpunkter.find((x) => x.id === p!.id)!;
      expect(
        vilkaarForFriststandpunkt(
          lest.standpunkter,
          punkt,
          false,
          lest.beslutningsgrunnlag.uten_virkning
        )
      ).toMatchObject([{ art: 'rettidighet', hjemmel: '33.4', iTide: false }]);
      const punktene = laast(rad);
      expect(punktene[1]).toMatch(/^2 Varsel om fristforlengelse\n\nVarselet /);
      return rad;
    };

    it('etter innsigelsen etter § 33.4 står standpunktet om at begrunnelsen ikke er et svar (VS-U95, LV-U107)', () => {
      const rad = etterInnsigelsenMotVarselet({ begrunnelse_ikke_svar: true });
      expect(laast(rad)[2]).toBe(
        [
          '3 Svaret på forespørselen',
          'Del 3 og 4 gjelder bare dersom innsigelsen om for sent varsel etter punkt\u00a033.4 (del 2) ikke fører frem.',
          'Svaret punkt\u00a033.6.2 Byggherren gjør gjeldende at totalentreprenørens begrunnelse i brev 3 av 4. oktober 2026 ikke er et svar på forespørselen etter punkt\u00a033.6.2 annet ledd.',
        ].join('\n\n')
      );
    });

    it('uten innsigelse etter 33.6.2 går brevet rett til fristforlengelsen (VS-U146 punkt 16, V4)', () => {
      const rad = etterInnsigelsenMotVarselet({ foresporsel_svar_ok: true });
      expect(laast(rad).join('\n')).not.toContain('33.6.2');
      expect(laast(rad)[2].split('\n\n').slice(0, 2)).toEqual([
        '3 Fristforlengelse',
        'Del 3 gjelder bare dersom innsigelsen om for sent varsel etter punkt\u00a033.4 (del 2) ikke fører frem.',
      ]);
      expect(rad.data.deres_ref).toEqual(['K201-KOE-017-04']);
    });

    it('LV-U89, LV-U85 punkt 1 og 2: uten innsigelsen etter § 33.4 står standpunktet uten lag foran hindringen i første lag', () => {
      const { s } = medKravEtterBegrunnelsen();
      const rad = fristsvar(
        s,
        { ...ikkeSvar(), vilkar_oppfylt: false },
        { resultat: 'avslaatt', godkjent_dager: 0 }
      );
      expect(
        laast(rad)
          .slice(1, -1)
          .map((p) => p.split('\n\n').slice(0, 2))
      ).toEqual([
        [
          '2 Svaret på forespørselen',
          expect.stringContaining('gjør gjeldende at totalentreprenørens begrunnelse'),
        ],
        ['3 Vilkår for fristforlengelse', expect.stringMatching(/^Årsakssammenheng /)],
        [
          '4 Fristforlengelse',
          'Del 4 gjelder bare dersom forholdet har hindret fremdriften (del 3).',
        ],
      ]);
    });

    it('VS-U88 punkt 8: standpunktet står i stedet for påberopelsen av at begrunnelsen kom for sent, ikke ved siden av', () => {
      const { s } = medKravEtterBegrunnelsen();
      const brev = (vurderinger: Data) => ({
        type: 'brev',
        svar: [
          svar('frist', s.krav('frist'), vurderinger, { resultat: 'godkjent', godkjent_dager: 20 }),
        ],
      });
      expect(s.avvist('BH', brev(ikkeSvar())), 'kontrollsak').toBeNull();
      // Regelsettet avviser kombinasjonen før formatet, med feltet og grunnen.
      expect(
        JSON.stringify(s.avvisning('BH', brev({ ...ikkeSvar(), foresporsel_svar_ok: true })))
      ).toContain('tar da ikke stilling til om den kom for sent');
      expect(
        s.avvist('BH', brev({ ...FRIST_FULLT[0], begrunnelse_ikke_svar: false })),
        'uten standpunktet etter § 33.6.2 mangler svaret spørsmålet'
      ).toBe('UGYLDIG_VURDERING');
    });

    it('VS-U95: standpunktet gjelder bare en begrunnelse, ikke et krav som svarer på forespørselen', () => {
      const { s } = medForesporsel();
      s.send('TE', FRISTKRAV);
      const vurderinger = {
        ...FRIST_FULLT[0],
        begrunnelse_ikke_svar: true,
      };
      expect(
        s.avvist('BH', {
          type: 'brev',
          svar: [
            svar('frist', s.krav('frist'), vurderinger, {
              resultat: 'godkjent',
              godkjent_dager: 20,
            }),
          ],
        })
      ).toBe('UGYLDIG_VURDERING');
    });

    it('VS-U95: en lest rad der standpunktet viser til noe annet enn begrunnelsen, gjør saken ikke forstått', () => {
      const { s } = medKravEtterBegrunnelsen();
      const rad = fristsvar(s, ikkeSvar(), { resultat: 'godkjent', godkjent_dager: 20 });
      expect(s.u().forstaatt, 'kontrollsak').toBe(true);
      const p = ((rad.data.svar as Data[])[0].standpunkter as Data[]).find(
        (x) => x.art === 'ikke_svar'
      )!;
      p.gjelder = s.krav('frist');
      expect(s.u().forstaatt).toBe(false);
      expect(
        s
          .u()
          .begrensninger.map((x) => x.grunn)
          .join()
      ).toContain('standpunktet om at begrunnelsen ikke er et svar, viser ikke til en begrunnelse');
    });

    it('VS-U146 endrer VS-U95: standpunktet krever en begrunnelse, også ved en senere kravversjon', () => {
      const { s } = medKravEtterBegrunnelsen();
      expect(begrunnelsenKanAvvisesSomSvar(s.u())).toBe(true);
      const forrige = s.krav('frist');
      s.send('TE', {
        ...FRISTKRAV,
        innhold: { frister: [{ navn: 'Sluttfristen', dager: 25 }] },
      });
      expect(s.u().spor.frist.gjeldendeKrav!.erstatter, 'forutsetning: en ny kravversjon').toBe(
        forrige
      );
      expect(begrunnelsenKanAvvisesSomSvar(s.u()), 'en senere kravversjon').toBe(true);
      const { s: svarer } = medForesporsel();
      svarer.send('TE', FRISTKRAV);
      expect(begrunnelsenKanAvvisesSomSvar(svarer.u()), 'kravet svarer på forespørselen').toBe(
        false
      );
    });

    it('VS-U146 punkt 12: standpunktet kan gis på nytt på en senere kravversjon uten å avkorte dagene', () => {
      const { s } = medKravEtterBegrunnelsen();
      fristsvar(
        s,
        { ...FRIST_FULLT[0], foresporsel_svar_ok: false },
        { resultat: 'avslaatt', godkjent_dager: 0 }
      );
      const forrige = s.krav('frist');
      s.send('TE', {
        ...FRISTKRAV,
        innhold: { frister: [{ navn: 'Sluttfristen', dager: 25 }] },
      });
      expect(s.u().spor.frist.gjeldendeKrav!.erstatter, 'forutsetning: en ny kravversjon').toBe(
        forrige
      );
      const brev = (
        vurderinger: Data,
        resultat: Data = { resultat: 'godkjent', godkjent_dager: 25 }
      ) => ({
        type: 'brev',
        svar: [svar('frist', s.krav('frist'), vurderinger, resultat)],
      });
      const dager = { ...FRIST_FULLT[0], dager: 25 };
      expect(
        s.avvist(
          'BH',
          brev(
            { ...dager, foresporsel_svar_ok: false },
            { resultat: 'avslaatt', godkjent_dager: 0 }
          )
        ),
        'kontrollsak: svaret gjentar påberopelsen'
      ).toBeNull();
      const nytt = s.send('BH', brev({ ...dager, begrunnelse_ikke_svar: true }));
      expect(s.u().begrensninger).toEqual([]);
      const [lest] = nytt.data.svar as Data[];
      expect(lest.standpunkter).toContainEqual(expect.objectContaining({ art: 'ikke_svar' }));
      expect(lest).not.toHaveProperty('utregning');
      expect(s.u().spor.frist.gjeldendeSvar!.utregning).toMatchObject({
        frister: [{ godkjent_dager: 25 }],
      });
    });

    it('VS-U178: senere svar meddeler gjentatt innsigelse eller nytt standpunkt etter § 33.6.2 og § 33.4', () => {
      const tekstPaaV2 = (v: Data, resultat: Data) => {
        const { s } = medKravEtterBegrunnelsen();
        fristsvar(
          s,
          { ...FRIST_FULLT[0], frist_varsel_ok: false, foresporsel_svar_ok: false },
          { resultat: 'avslaatt', godkjent_dager: 0 }
        );
        s.send('TE', {
          ...FRISTKRAV,
          innhold: { frister: [{ navn: 'Sluttfristen', dager: 25 }] },
        });
        return laast(fristsvar(s, { ...FRIST_FULLT[0], dager: 25, ...v }, resultat)).join('\n\n');
      };
      const gjentatt = tekstPaaV2(
        { frist_varsel_ok: false, foresporsel_svar_ok: false },
        { resultat: 'avslaatt', godkjent_dager: 0 }
      );
      expect(gjentatt).not.toContain('jf. innsigelsen i brev 5');
      expect(gjentatt).toContain('33.6.2');
      expect(gjentatt).toContain('33.4');
      const oppgitt = tekstPaaV2(
        { frist_varsel_ok: true, foresporsel_svar_ok: true },
        { resultat: 'godkjent', godkjent_dager: 25 }
      );
      expect(oppgitt.match(/Byggherren har ingen innsigelse/g)).toHaveLength(2);
    });

    it('Et lagret svar med standpunktet kan ikke vise til en fremtidig kravversjon', () => {
      const { s } = medKravEtterBegrunnelsen();
      const rad = fristsvar(s, ikkeSvar(), { resultat: 'godkjent', godkjent_dager: 20 });
      const svaret = (rad.data.svar as Data[])[0];
      s.send('TE', {
        ...FRISTKRAV,
        innhold: { frister: [{ navn: 'Sluttfristen', dager: 25 }] },
      });
      expect(s.u().forstaatt, 'kontrollsak').toBe(true);
      svaret.gjelder = s.krav('frist');
      expect(s.u().forstaatt).toBe(false);
      expect(
        s
          .u()
          .begrensninger.map((x) => x.grunn)
          .join()
      ).toContain('standpunktet om at begrunnelsen ikke er et svar, viser ikke til en begrunnelse');
    });

    it('VS-U88 punkt 8: en lest rad med både standpunktet og rettidigheten etter § 33.6.2 er ikke forstått', () => {
      const { s } = medKravEtterBegrunnelsen();
      const rad = fristsvar(
        s,
        { ...FRIST_FULLT[0], foresporsel_svar_ok: false },
        { resultat: 'avslaatt', godkjent_dager: 0 }
      );
      const svaret = (rad.data.svar as Data[])[0];
      const standpunkter = svaret.standpunkter as Data[];
      const r = standpunkter.find((x) => x.hjemmel === '33.6.2')!;
      const med = [
        ...standpunkter.slice(0, 2),
        {
          id: randomUUID(),
          art: 'ikke_svar',
          gjelder: r.gjelder,
          foresporsler: r.foresporsler,
          hjemmel: '33.6.2',
        },
        ...standpunkter.slice(2),
      ];
      expect(() => standpunkterISvaret('frist', svaret), 'kontrollsak').not.toThrow();
      expect(() => standpunkterISvaret('frist', { ...svaret, standpunkter: med })).toThrow(
        /to standpunkter etter § 33.6.2/
      );
    });
  });

  it('standpunktet etter § 33.6.2 gir TEs brev med begrunnelsen under Deres ref., men ikke forespørselen (LV-U49, D-1 i BF-07, arbeidsvalget A i #1497)', () => {
    const { s } = medBegrunnelse();
    s.send('TE', FRISTKRAV);
    const rad = fristsvar(
      s,
      { ...FRIST_FULLT[0], foresporsel_svar_ok: false },
      { resultat: 'avslaatt', godkjent_dager: 0 }
    );
    expect(rad.data.deres_ref).toEqual(['K201-KOE-017-03', 'K201-KOE-017-04']);
  });

  it('VS-U163: byggherren kan sende en ny forespørsel, også før TE har svart', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    expect(s.avvist('BH', foresporsel), 'kontrollsak: ingen forespørsel').toBeNull();
    const { s: medF } = medForesporsel();
    expect(medF.avvist('BH', foresporsel)).toBeNull();
  });

  it('VS-U163: to forespørsler leses hver for seg', () => {
    const andre = {
      utsagn: [
        {
          id: randomUUID(),
          art: 'foresporsel',
          hjemmel: '33.6.2',
          gjelder: 'Forsinket levering av tegninger.',
        },
      ],
    };
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.rad('BH', andre);
    expect(s.u().forstaatt, 'kontrollsak: én forespørsel').toBe(true);
    const { s: medF } = medForesporsel();
    medF.rad('BH', andre);
    const u = medF.u();
    expect(u.forstaatt).toBe(true);
    expect(u.spor.frist.foresporsler).toHaveLength(2);
  });

  it('VS-U163 og LV-U49: valgt forespørsel står i kravet og i Deres ref.', () => {
    const { s, f } = medForesporsel();
    const kommando = somSvar(s, FRISTKRAV);
    const [krav] = s.send('TE', kommando).data.krav as Data[];
    expect(krav.svarer_paa).toEqual(kommando.innhold.svarer_paa);
    expect(krav.gjelder).toBeUndefined();
    expect(s.u().spor.frist.foresporsler).toMatchObject([
      {
        foresporsel: f,
        svar: krav.id,
        medKrav: true,
        sendt: expect.any(String),
        svardato: expect.any(String),
      },
    ]);
    expect(s.journal.at(-1)!.data.deres_ref).toEqual(['K201-KOE-017-02']);
    // VS-U17: etter begrunnelsen er kravet ikke svaret på forespørselen.
    const { s: medB } = medBegrunnelse();
    const senere = (medB.send('TE', FRISTKRAV).data.krav as Data[])[0];
    expect(senere.gjelder).toBeUndefined();
    expect(senere.svarer_paa).toBeUndefined();
  });

  it('VS-U163: en rad uten henvisning er et krav, og en feil henvisning avvises', () => {
    const { s } = medForesporsel();
    const h = somSvar(s, FRISTKRAV).innhold.svarer_paa[0];
    const [krav] = s.send('TE', FRISTKRAV).data.krav as Data[];
    expect(s.u().forstaatt).toBe(true);
    expect(s.u().spor.frist.foresporsler[0].svar).toBeNull();
    krav.svarer_paa = [{ ...h, element: s.krav('forhold') }];
    expect(s.u().forstaatt).toBe(false);
    expect(s.u().begrensninger.map((b) => b.grunn)).toContain(
      'Henvisningen må gjelde byggherrens forespørsel i saken med datoen den ble sendt.'
    );
  });

  it('KA-U1: et fristkrav kan ikke svare på nytt etter begrunnelsen', () => {
    const { s } = medBegrunnelse();
    const kommando = somSvar(s, FRISTKRAV);
    expect(s.avvist('TE', kommando)).toBe('FORESPORSEL_BESVART');
    const [krav] = s.send('TE', FRISTKRAV).data.krav as Data[];
    expect(s.u().forstaatt).toBe(true);
    krav.svarer_paa = kommando.innhold.svarer_paa;
    expect(s.u().begrensninger.map((b) => b.grunn)).toContain(
      'fristkravet viser ikke til en ubesvart forespørsel før kravet'
    );
  });

  it('VS-U163: etter TEs begrunnelse kan byggherren be om dagene på nytt', () => {
    const { s } = medBegrunnelse();
    expect(s.avvist('BH', foresporsel)).toBeNull();
    s.send('BH', foresporsel);
    expect(s.u().spor.frist.foresporsler.map((f) => f.svar)).toEqual([expect.any(String), null]);
  });

  it('meldingene som stopper forespørselen, sier påberopelsen og skriver partene fullt ut (språkfila, #1953, #1955)', () => {
    const uten = sak();
    expect(uten.avvisning('BH', foresporsel)).toEqual({
      regel: 'PAABEROPELSE_IKKE_SENDT',
      melding: 'Påberopelsen må være sendt før du kan sende forespørselen.',
    });
    expect(uten.avvisning('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] })).toEqual({
      regel: 'PAABEROPELSE_IKKE_SENDT',
      melding: 'Påberopelsen må være sendt før du kan varsle.',
    });
    expect(uten.avvisning('TE', FRISTKRAV)).toEqual({
      regel: 'PAABEROPELSE_IKKE_SENDT',
      melding: 'Påberopelsen må være sendt før du kan sende krav.',
    });
    const { s } = medForesporsel();
    expect(s.avvisning('TE', foresporsel)).toEqual({
      regel: 'FEIL_PART',
      melding: 'Bare byggherren kan gjøre dette.',
    });
    expect(s.avvisning('BH', { ...foresporsel, gjelder: '  ' })).toMatchObject({
      regel: 'UGYLDIG_FORM',
      melding: expect.stringContaining('gjelder'),
    });
  });
});
