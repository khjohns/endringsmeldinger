/**
 * En hemmelighet fra miljøet. App Service lar en Key Vault-referanse som ikke er løst, stå
 * som tekst i variabelen, og den skal aldri sendes ut som hemmelighet (#2815). Feilen har
 * navnet på variabelen, ikke verdien.
 */
export function hemmelighetFraMiljoe(miljoe: NodeJS.ProcessEnv, navn: string): string | undefined {
  const verdi = miljoe[navn];
  if (verdi !== undefined && /^\s*@Microsoft\.KeyVault\(/i.test(verdi)) {
    throw new Error(`${navn} er en Key Vault-referanse som ikke er løst`);
  }
  return verdi;
}
