import { describe, vi } from 'vitest';
import { kompatibiliteten } from '../../kjerne/tester/kompatibilitet.ts';
import { GRENSER, SQLSERVER_TILKOBLING, testbasen } from './bane.ts';

vi.setConfig(GRENSER);

describe.skipIf(!SQLSERVER_TILKOBLING)('mot testbasen', () => kompatibiliteten(testbasen));
