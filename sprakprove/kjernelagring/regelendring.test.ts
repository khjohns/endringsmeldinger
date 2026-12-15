import { describe, vi } from 'vitest';
import { regelendringen } from '../../kjerne/tester/regelendring.ts';
import { GRENSER, SQLSERVER_TILKOBLING, testbasen } from './bane.ts';

vi.setConfig(GRENSER);

describe.skipIf(!SQLSERVER_TILKOBLING)('mot testbasen', () => regelendringen(testbasen));
