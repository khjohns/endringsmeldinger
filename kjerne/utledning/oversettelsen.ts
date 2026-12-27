/**
 * Oversettelsen av svaret på forholdet i det nye formatet til den tolkede formen kjernen leser
 * (#3524). Midlertidig (#3541).
 */

import { beslutningsgrunnlag } from '../frosset/frysing.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import type { Dokument, Krav, Standpunkt, Svar } from '../typer.ts';
import { dokumenterI } from '../format/leser.ts';
import { varseletForForholdssvaret } from '../spor/forhold/utledning.ts';
import { standpunktId } from '../spor/forhold/format.ts';
import { innsigelserAaSvarePaa } from './innsigelser.ts';
import type { Utledning } from './typer.ts';

/** Dokumentet med svaret på forholdet i den tolkede formen. `foer` er saken før brevet. */
export function oversettForholdet(d: Dokument, foer: Utledning, regler: Regelsett): Dokument {
  if (!d.svar.some((s) => s.uoversatt)) return d;
  return { ...d, svar: d.svar.map((s) => (s.uoversatt ? oversatt(s, foer, regler) : s)) };
}

function oversatt(svar: Svar, foer: Utledning, regler: Regelsett): Svar {
  const s = { ...svar };
  delete s.uoversatt;
  const paaberopelsen = kravetMedId(foer, s.gjelder);
  // Et svar uten påberopelsen det viser til, får sin egen grunn i `kontrollerSvarene`.
  const varselet = varseletForForholdssvaret(foer, paaberopelsen) ?? s.gjelder;
  const lest = s.standpunkter.map(
    (p): Standpunkt => (p.art === 'rettidighet' ? { ...p, gjelder: varselet } : p)
  );
  const standpunkter: Standpunkt[] = frafallerInnsigelsen(lest, foer, s.gjelder)
    ? [
        {
          id: standpunktId(s.id, 'rettidighet'),
          art: 'rettidighet',
          gjelder: varselet,
          hjemmel: '32.2',
          iTide: true,
        },
        ...lest,
      ]
    : lest;
  // MM-U9: plikten og regelversjonen er de som gjaldt da brevet ble sendt.
  const { varslingsplikt, regelversjon } = s.beslutningsgrunnlag;
  const brevetsRegler: Regelsett = {
    ...regler,
    versjon: regelversjon,
    gjelderVarslingsplikten: () => varslingsplikt === true,
  };
  const innholdet = { spor: s.spor, standpunkter, utregning: {} };
  return {
    ...s,
    standpunkter,
    beslutningsgrunnlag: beslutningsgrunnlag(
      innholdet,
      paaberopelsen,
      brevetsRegler,
      0,
      paaberopelsen
    ),
  };
}

/**
 * VS-U146 punkt 12: et nytt svar uten innsigelsen frafaller den. Der varslingsplikten ikke gjelder,
 * sier svaret ikke noe om varselet, så frafallet leses av innsigelsen som sto før brevet, også når varselet er
 * byttet eller datoen rettet etter den.
 */
const frafallerInnsigelsen = (
  standpunkter: readonly Standpunkt[],
  foer: Utledning,
  gjelder: string
): boolean =>
  !standpunkter.some((p) => p.art === 'rettidighet') &&
  innsigelserAaSvarePaa(foer, 'forhold', gjelder).length > 0;

function kravetMedId(u: Utledning, id: string): Krav | null {
  for (const d of dokumenterI(u.journal)) for (const k of d.krav) if (k.id === id) return k;
  return null;
}
