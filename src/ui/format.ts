/** Display formatters. The simulation works in SI; the UI shows both units. */

export const M_PER_FT = 0.3048;
export const FT_PER_M = 3.280839895;

/** Metres per second, two decimals. */
export const formatMetres = (metresPerSecond: number): string =>
  `${metresPerSecond.toFixed(2)} m/s`;

/** Feet per minute for a line speed in metres per second. */
export const formatFeetPerMinute = (metresPerSecond: number): string =>
  `${Math.round(metresPerSecond * FT_PER_M * 60)} ft/min`;

/** A length in metres written as feet, one decimal. */
export const formatFeet = (metres: number): string => `${(metres * FT_PER_M).toFixed(1)} ft`;

/** A length in metres, two decimals. */
export const formatM = (metres: number): string => `${metres.toFixed(2)} m`;

/** A speed in metres per second. */
export const formatSpeed = (metresPerSecond: number): string =>
  `${metresPerSecond.toFixed(2)} m/s`;
