/** Screen pixels to a metre of ground, at the middle of Sri Lanka. */
export function pixelsPerMetre(zoom: number): number {
  return 2 ** zoom / 77_400;
}

/** Slightly over life size, and still on its side of the road. */
export const OVERSIZE = 1.3;
/** Picture width by zoom where life size would be too small to see, in pixels. */
const SMALLEST = [[7, 44], [11, 60], [14, 78]] as const;
/** The picture's width in metres of truck. The truck is 4.5 m long. */
export const FRAME_METRES = 6.9;

/** How wide to draw the truck's picture, in pixels. */
export function truckSize(zoom: number): number {
  const next = SMALLEST.findIndex(([z]) => z >= zoom);
  let smallest: number = SMALLEST[SMALLEST.length - 1][1];
  if (next === 0) smallest = SMALLEST[0][1];
  else if (next > 0) {
    const [z0, s0] = SMALLEST[next - 1], [z1, s1] = SMALLEST[next];
    smallest = s0 + ((zoom - z0) / (z1 - z0)) * (s1 - s0);
  }
  return Math.max(smallest, FRAME_METRES * pixelsPerMetre(zoom) * OVERSIZE);
}
