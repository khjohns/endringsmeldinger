// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  namespace App {
    interface Error {
      message: string;
      /** Hva som hindret prosjektet i å bli hentet, for feilsiden (#3386). */
      art?: 'prosjektet' | 'prosjektet-nett' | 'prosjektet-finnes-ikke';
    }
    // interface Locals {}
    // interface PageData {}
    interface PageState {
      /** TE kommer til saken fra skjemaet for ny sak, og saken viser kvitteringen (#1414). */
      nySakSendt?: boolean;
      /** BH kommer til EO-saken fra skjemaet for endringsordren, med kvitteringen (#3000). */
      endringsordreSendt?: boolean;
      /** Nøkkelen til en arbeidsflate i den åpne saken (#2179). */
      vardenArbeid?: string;
    }
    // interface Platform {}
  }
}

export {};
