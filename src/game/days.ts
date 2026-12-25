import { clamp, lerp } from '../core/math';

/**
 * How one day differs from the next. The first is for finding your feet: there is time to look at each thing, nothing
 * comes the other way, and mistakes are cheap. Each day after that makes fewer allowances.
 * Tuned with tools/playtest/days.mjs, which shows how far players of each standard would get.
 */
export const EASY = {
  /** How much slower she runs on the first day. */
  slower: 0.14,
  /** How much further apart things are. */
  apart: 0.65,
  /** How much less a mistake costs. */
  cheaper: 0.4,
  /** Seconds there will at least be on the clock when a leg begins. */
  spare: 16,
  /** How much of all this is left from one day to the next. */
  keeps: 0.75,
};

/** How much allowance a day makes for someone who is still learning: 1 is all there is, 0 is none. */
export const ease = (day: number) => EASY.keeps ** (day - 1);

/** Cruising speed in metres a second, before the zone has its say. */
export const cruise = (day: number) => (20 + Math.min(14, (day - 1) * 1.9)) * (1 - EASY.slower * ease(day));

/** From 0 to 1: how tightly things are packed, which also goes up towards the end of each stretch. */
export const tight = (day: number, prog: number) => clamp((day - 1) * 0.12 + prog * 0.2);

/** Seconds from one thing to the next. */
export const gap = (day: number, prog: number) => lerp(0.94, 0.54, tight(day, prog)) * (1 + EASY.apart * ease(day));

/** Metres the camera stands above its usual place, to see over her head what she is running into. */
export const lift = (day: number) => 0.7 * ease(day);

/** Seconds a mistake costs, on top of the time it takes to pick herself up. */
const COST = { trip: 1.5, bump: 1, crash: 2.5 };
export const cost = (what: keyof typeof COST, day: number) => COST[what] * (1 - EASY.cheaper * ease(day));

/** Seconds handed over at the end of a leg: fewer every day, but at first never too few to have a chance at the next. */
export const legBonus = (day: number, left: number) => Math.max(4, 9.5 - day * 0.5, EASY.spare * ease(day) - left);
