import { describe, expect, it } from 'vitest';
import { params } from '../src/config/parameters';
import { mountainHeight, onTerraceFlat, pathPoint, surfaceHeight } from '../src/simulation/terrain';

describe('mountain terrain', () => {
  it('is a genuine hill inside the stated 10-15 ft height band', () => {
    let max = 0;
    let at = { x: 0, y: 0 };
    for (let x = -1; x <= 10; x += 0.05) {
      for (let y = -5; y <= 5; y += 0.05) {
        const h = mountainHeight(x, y);
        if (h > max) {
          max = h;
          at = { x, y };
        }
      }
    }
    console.log(`mountain max ${max.toFixed(3)} m (${(max / 0.3048).toFixed(1)} ft) at ${at.x.toFixed(2)}, ${at.y.toFixed(2)}`);
    expect(max).toBeGreaterThan(3.05);
    expect(max).toBeLessThan(4.57);
  });

  it('keeps the upper terminal deck clear of the terrain', () => {
    const deck = params.terminal.upper;
    const corners = [
      [deck.x - deck.deckLength / 2, -deck.deckWidth / 2],
      [deck.x + deck.deckLength / 2, -deck.deckWidth / 2],
      [deck.x - deck.deckLength / 2, deck.deckWidth / 2],
      [deck.x + deck.deckLength / 2, deck.deckWidth / 2],
      [deck.x, 0],
    ];
    const values = corners.map(([x, y]) => mountainHeight(x, y));
    console.log(`upper deck terrain: ${values.map((v) => v.toFixed(2)).join(', ')} vs deck ${deck.deckElevation}`);
    for (const v of values) expect(v).toBeLessThan(deck.deckElevation + 0.08);
  });

  it('has terraced approach ground for the crops', () => {
    let flats = 0;
    for (let x = 0; x <= 9; x += 0.1) {
      for (let y = -4.5; y <= 4.5; y += 0.1) {
        if (onTerraceFlat(x, y)) flats++;
      }
    }
    console.log(`terrace flat samples: ${flats}`);
    expect(flats).toBeGreaterThan(200);
  });

  it('keeps the maintenance path on the surface', () => {
    for (let i = 0; i <= 20; i++) {
      const p = pathPoint(i / 20);
      expect(p.z).toBeCloseTo(surfaceHeight(p.x, p.y), 9);
    }
  });

  it('leaves the site ground flat away from the hill', () => {
    expect(mountainHeight(-11, 0)).toBe(0);
    expect(mountainHeight(-8, 2)).toBe(0);
    expect(mountainHeight(0, 0)).toBe(0);
  });
});
