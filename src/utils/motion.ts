import type { Transition, Variants } from 'motion/react';

/**
 * Shared motion vocabulary. Every animation in the app pulls durations,
 * easings and springs from here instead of hardcoding values, so the whole
 * UI moves with one rhythm.
 *
 * Rules of thumb applied throughout:
 * - only transform + opacity are animated (never layout properties)
 * - `MotionConfig reducedMotion="user"` at the root disables transforms for
 *   users who ask for reduced motion; opacity fades remain
 * - looping motion only exists where the state is genuinely live
 *   (processing / loading)
 */

export const motionTokens = {
  duration: {
    instant: 0.08,
    fast: 0.18,
    normal: 0.35,
    slow: 0.6,
  },
  easing: {
    smooth: [0.22, 1, 0.36, 1] as const,
    sharp: [0.4, 0, 0.2, 1] as const,
  },
  distance: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
  },
  scale: {
    press: 0.985,
    pop: 1.015,
  },
};

export const springs: Record<'snappy' | 'gentle' | 'instant' | 'bouncy', Transition> = {
  snappy: { type: 'spring', stiffness: 300, damping: 30 },
  gentle: { type: 'spring', stiffness: 120, damping: 14 },
  instant: { type: 'spring', stiffness: 600, damping: 35 },
  bouncy: { type: 'spring', stiffness: 400, damping: 12 },
};

/** Default enter/exit for content that swaps inside a panel. */
export const stageTransition = {
  initial: { opacity: 0, y: motionTokens.distance.md },
  animate: { opacity: 1, y: 0, transition: springs.gentle },
  exit: {
    opacity: 0,
    y: -motionTokens.distance.sm,
    transition: { duration: motionTokens.duration.fast, ease: motionTokens.easing.sharp },
  },
};

/** Single element that fades and rises into place. */
export const fadeRise: Variants = {
  hidden: { opacity: 0, y: motionTokens.distance.md },
  visible: { opacity: 1, y: 0, transition: springs.gentle },
  exit: { opacity: 0, y: -motionTokens.distance.sm, transition: { duration: motionTokens.duration.fast } },
};

/** Container that staggers its children's `fadeRise`. */
export const staggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.055, delayChildren: 0.04 },
  },
};
