/** Prøven for #3486: korte byggere for forløpene. Prøvekode, ikke en mal. */
import { randomUUID } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { regnUtSvar } from '../../kjerne/frosset/utregning.ts';
import type { Journalrad, Kravspor, Part, Spor } from '../../kjerne/typer.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { SOM_BREV } from '../../kjerne/tester/brevet.ts';
import { type Data, INNLEGGET, medFristen, sak, svar } from '../../kjerne/tester/brevsak.ts';
import { medKravpostIder } from '../../kjerne/tester/klient.ts';

export type Sak = ReturnType<typeof sak>;

export const paaForholdet = (s: Sak, resultat: string, iTide: boolean | null = true): Data => {
  const krav = s.u().spor.forhold.gjeldendeKrav!;
  const v = {
    resultat,
    ...(iTide === null ? {} : { grunnlag_varslet_i_tide: iTide }),
  };
  // Bare et svar lagt til kan tie om varselet (VS-U119), og da regner kjernen ut svaret selv.
  if (iTide === null) return svar('forhold', krav.id, v, {});
  return svar(
    'forhold',
    krav.id,
    v,
    regnUtSvar('forhold', v, { krav, paaberopelse: krav }, KJERNE.regler) as unknown as Data
  );
};

export const paaKravet = (s: Sak, spor: Kravspor, vurderinger: Data): Data => {
  const u = s.u();
  const krav = u.spor[spor].gjeldendeKrav!;
  const v = medFristen(medKravpostIder(vurderinger, krav) as Data);
  return svar(
    spor,
    krav.id,
    v,
    regnUtSvar(
      spor,
      v,
      { krav, paaberopelse: u.spor.forhold.gjeldendeKrav },
      KJERNE.regler
    ) as unknown as Data
  );
};

export const brev = (...svarene: Data[]): Data => ({ type: 'brev', svar: svarene });
export const revisjon = (erstatter: string, svaret: Data): Data => ({
  type: 'revisjon',
  erstatter,
  svar: svaret,
});
export const aksept = (s: Sak, spor: Spor, id = s.u().spor[spor].sisteSvar!.id): Data => ({
  type: 'aksept',
  spor,
  svar: id,
  regelversjon: KJERNE.regler.versjon,
});

/** Brevet er sendt utenfor løsningen den `dag`. oktober og lagt til. */
const uten = ({ utdypning, utdypninger, ...resten }: Data): Data => resten;
export const lagtTil = (kommando: Data, dag: number): Data => ({
  ...uten(kommando),
  ...(Array.isArray(kommando.svar)
    ? { svar: (kommando.svar as Data[]).map(uten) }
    : kommando.svar && typeof kommando.svar === 'object'
      ? { svar: uten(kommando.svar as Data) }
      : {}),
  ...SOM_BREV,
  sendt: `2026-10-${String(dag).padStart(2, '0')}`,
  dokumentasjon: [randomUUID()],
});

/** Hele brevet slik det leses: den låste teksten med mellomrom i stedet for harde mellomrom. */
export const brevet = (rad: Journalrad): string =>
  ((rad.data.brevtekst ?? []) as { laast: string }[])
    .map((a) => a.laast)
    .join('\n\n')
    .replace(/\u00a0/g, ' ');

/** Sender kommandoen og gir brevet, eller avvisningen. */
export const proev = (s: Sak, part: Part, kommando: Data): string => {
  const a = s.avvisning(part, kommando);
  if (a) return `AVVIST ${a.regel}: ${a.melding}`;
  return brevet(s.send(part, kommando));
};

/** Skriver til fila i `UT`, fordi vitest i repoet skjuler `console.log`. */
export const skrivUt = (t: string, x: unknown): void => {
  const ut = `\n##### ${t}\n${typeof x === 'string' ? x : JSON.stringify(x)}\n`;
  if (process.env.UT) appendFileSync(process.env.UT, ut);
};

export const FORESPORSEL = { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' };

/** Dagen går uten at noe i sporene endres. */
export const dager = (s: Sak, n = 1): void => {
  for (let i = 0; i < n; i++)
    s.send('TE', { ...INNLEGGET, gjelder: s.u().journal.find((h) => h.art === 'dokument')!.id });
};
