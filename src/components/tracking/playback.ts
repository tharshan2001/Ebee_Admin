export interface Point { lat: number; lng: number; heading: number }

interface Report extends Point { at: number }

/** Reports kept to work out how far apart they come. */
const RECENT = 4;
const LONGEST_GAP_MS = 6_000;
/** Further behind than this, after lost signal or a hidden tab, and the truck goes straight there. */
const JUMP_MS = 15_000;

/**
 * Plays a truck's reported positions back a little late, so the next one is already known when the truck
 * reaches the last. Without that delay it would stop at every report and wait.
 */
export class Playback {
  private reports: Report[];
  /** The moment being shown, on the reports' clock. */
  private at: number;
  private last = 0;
  /** Gaps between the latest reports. */
  private gaps: number[] = [];

  constructor(first: Point, at: number) {
    this.reports = [{ ...first, at }];
    this.at = at;
  }

  add(point: Point, at: number) {
    const newest = this.reports[this.reports.length - 1];
    // Sent again, or out of order.
    if (at <= newest.at) return;
    this.reports.push({ ...point, at });
    this.gaps = [...this.gaps, Math.min(at - newest.at, LONGEST_GAP_MS)].slice(-RECENT);
  }

  /** Where the truck is drawn at this time. */
  step(now: number): Point {
    const passed = this.last ? now - this.last : 0;
    this.last = now;
    const { reports } = this;
    const newest = reports[reports.length - 1].at;

    const delay = Math.max(...this.gaps, 1_000) * 1.15 + 250;
    const extra = now - this.at - delay;
    // Too far behind: a little faster. Too close: a little slower. Never a stop.
    if (extra > JUMP_MS) this.at = now - delay;
    else this.at += passed * Math.max(0.75, 1 + extra / 4_000);
    this.at = Math.min(this.at, newest);

    while (reports.length > 1 && reports[1].at <= this.at) reports.shift();
    const [from, to] = reports;
    if (!to) return from;
    const progress = Math.max(0, (this.at - from.at) / (to.at - from.at));
    const turn = ((to.heading - from.heading + 540) % 360) - 180;
    return {
      lat: from.lat + (to.lat - from.lat) * progress,
      lng: from.lng + (to.lng - from.lng) * progress,
      heading: from.heading + turn * progress,
    };
  }
}
