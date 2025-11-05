import { buildClaimOptions } from './claimOptions';
import { compareClaims } from '../engine/mexican';

describe('buildClaimOptions', () => {
  test('includes 21 and 31 when there is no previous claim', () => {
    const options = buildClaimOptions(null);
    expect(options).toEqual(expect.arrayContaining([21, 31]));
    expect(options).not.toContain(41);
  });

  test('always includes reversible claims (21/31) even if previous claim outranks them', () => {
    const options = buildClaimOptions(64);
    expect(options).toEqual(expect.arrayContaining([21, 31]));
    expect(options).not.toContain(41);
  });

  test('responding to Mexican keeps 21 and 31 available', () => {
    const options = buildClaimOptions(21);
    expect(options).toEqual(expect.arrayContaining([21, 31]));
    expect(options).not.toContain(41);
  });

  test('options are sorted by rank', () => {
    const options = buildClaimOptions(43);
    const sorted = [...options].sort((a, b) => compareClaims(a, b));
    expect(options).toEqual(sorted);
  });
});
