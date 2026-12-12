import { Easing, FadeIn, FadeInDown, FadeOut, ReduceMotion, type WithSpringConfig } from 'react-native-reanimated';

/**
 * Motion tokens. One vocabulary for the whole app so every screen moves alike:
 * - durations: micro (press, check), quick (state change), screen (transitions), rise (the authored sunrise entrance)
 * - easing: `out` is the strong ease-out for arrivals; `rise` is the slow-start exponential the brand is built on
 * - springs: `press` when a finger is down, `settle` for selections, `pop` for earned moments (check marks, numerals)
 * Every animation follows the OS reduce-motion setting (ReduceMotion.System); with it on, entrances become plain fades
 * or nothing, and confetti is not drawn.
 */
export const duration = { micro: 180, quick: 240, screen: 280, rise: 520, count: 900 } as const;
export const stagger = 70;

export const easing = {
  out: Easing.bezier(0.23, 1, 0.32, 1),
  rise: Easing.out(Easing.exp),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
} as const;

export const spring = {
  press: { damping: 20, stiffness: 420, mass: 0.6 },
  settle: { damping: 18, stiffness: 220, mass: 0.8 },
  pop: { damping: 11, stiffness: 240, mass: 0.7 },
} as const satisfies Record<string, WithSpringConfig>;

/** Pressed scale for anything tappable. Never below 0.95, never 0. */
export const PRESS_SCALE = 0.97;

/** Staggered rise-in: content rises into place like a sunrise. Item i waits i * stagger. */
export const rise = (i = 0) =>
  FadeInDown.delay(60 + i * stagger).duration(duration.rise).easing(easing.rise).reduceMotion(ReduceMotion.System);

/** Plain fade for things that should not travel (status changes, overlays). */
export const fadeIn = (delay = 0) => FadeIn.delay(delay).duration(duration.quick).easing(easing.out).reduceMotion(ReduceMotion.System);
export const fadeOut = FadeOut.duration(duration.micro).reduceMotion(ReduceMotion.System);
