import { describe, vi } from 'vitest';
import { bufferen } from '../../kjerne/tester/bufferprove.ts';
import { GRENSER, SQLSERVER_TILKOBLING, testbasen } from './bane.ts';

vi.setConfig(GRENSER);

describe.skipIf(!SQLSERVER_TILKOBLING)('mot testbasen', () => bufferen(testbasen));
