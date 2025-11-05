import { compareClaims, enumerateClaims, meetsOrBeats } from '../engine/mexican';

export function buildClaimOptions(previousClaim: number | null): number[] {
  const baseOptions = enumerateClaims().filter((value) => {
    if (value === 41) return false;
    if (previousClaim == null) return true;
    if (value === 21 || value === 31) return true;
    return meetsOrBeats(value, previousClaim);
  });

  const withReserve = new Set<number>([...baseOptions, 21, 31]);
  return Array.from(withReserve).sort((a, b) => compareClaims(a, b));
}
