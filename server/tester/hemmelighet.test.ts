/**
 * En Key Vault-referanse som App Service ikke har løst, står som tekst i miljøet og skal
 * avvises som oppsettfeil, ikke sendes til Catenda (#2815).
 */
import { describe, expect, it } from 'vitest';
import { catendaFraMiljoe } from '../catenda.ts';

const REFERANSE =
  '@Microsoft.KeyVault(SecretUri=https://hvelv.vault.azure.net/secrets/klient-hemmelig/)';

const catenda = {
  CATENDA_CLIENT_ID: 'klient',
  CATENDA_CLIENT_SECRET: 'hemmelig',
  CATENDA_LOGIN_REDIRECT_URI: 'https://app.example.no/api/auth/catenda/callback',
};
function feilen(oppsett: () => unknown): Error {
  try {
    oppsett();
  } catch (feil) {
    return feil as Error;
  }
  throw new Error('oppsettet ble godtatt');
}

describe('en uløst Key Vault-referanse i miljøet (#2815)', () => {
  it.each([
    [
      'CATENDA_CLIENT_SECRET',
      () => catendaFraMiljoe({ ...catenda, CATENDA_CLIENT_SECRET: REFERANSE }),
    ],
    [
      'CATENDA_CLIENT_SECRET',
      () => catendaFraMiljoe({ ...catenda, CATENDA_CLIENT_SECRET: `  ${REFERANSE.toLowerCase()}` }),
    ],
  ])('i %s avvises med navnet på variabelen og uten verdien', (navn, oppsett) => {
    const { message } = feilen(oppsett);
    expect(message).toBe(`${navn} er en Key Vault-referanse som ikke er løst`);
    expect(message).not.toMatch(/vault\.azure|hvelv|SecretUri/i);
  });

  it('en løst hemmelighet godtas', () => {
    expect(catendaFraMiljoe(catenda).oauth).toBeDefined();
  });
});
