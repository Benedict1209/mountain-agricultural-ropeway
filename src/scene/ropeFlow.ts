/**
 * UV x-offset of the haul-rope marker texture after `ropeTravel` metres of
 * signed rope travel, for a texture tile that spans `tileLength` metres of
 * loop. Positive rope travel moves the pattern forward along the tube
 * (negative unwrapped offset, wrapped into [0, 1) to avoid float drift).
 */
export function haulRopeFlowOffset(ropeTravel: number, tileLength: number): number {
  const raw = -ropeTravel / tileLength;
  return ((raw % 1) + 1) % 1;
}
