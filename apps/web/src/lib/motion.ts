import { Variants, Transition } from 'framer-motion';

// Physics-based spring constants
export const springTransition: Transition = {
  type: 'spring',
  stiffness: 400,
  damping: 25,
};

export const gentleSpring: Transition = {
  type: 'spring',
  stiffness: 260,
  damping: 20,
};

export const snappySpring: Transition = {
  type: 'spring',
  stiffness: 500,
  damping: 30,
};

export const bouncySpring: Transition = {
  type: 'spring',
  stiffness: 450,
  damping: 18,
};

export const smoothEase: Transition = {
  duration: 0.35,
  ease: [0.22, 1, 0.36, 1], // Custom cubic bezier
};

// Fade In Variants
export const fadeInVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.35, ease: 'easeOut' },
  },
  exit: { opacity: 0, transition: { duration: 0.2 } },
};

// Slide Up Variants
export const slideUpVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { ...gentleSpring },
  },
  exit: { opacity: 0, y: -12, transition: { duration: 0.2 } },
};

// Text Split Word Reveal Variants
export const wordRevealContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.1,
    },
  },
};

export const wordRevealChild: Variants = {
  hidden: {
    opacity: 0,
    y: 18,
    filter: 'blur(6px)',
  },
  visible: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: {
      type: 'spring',
      damping: 24,
      stiffness: 300,
    },
  },
};

// Stagger Container Variants
export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.05,
    },
  },
};

// Scale & Pop Variants (for modals and dialogs)
export const modalScaleVariants: Variants = {
  hidden: { opacity: 0, scale: 0.94, y: 12 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { ...springTransition },
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: 8,
    transition: { duration: 0.18, ease: 'easeIn' },
  },
};

// Conflict Shake Animation (for booked/locked slots)
export const conflictShakeVariants: Variants = {
  idle: { x: 0 },
  shake: {
    x: [-6, 6, -5, 5, -2, 2, 0],
    transition: { duration: 0.45, ease: 'easeInOut' },
  },
};

// Favorite Heart Pop Animation
export const heartBurstVariants: Variants = {
  initial: { scale: 1 },
  liked: {
    scale: [1, 1.45, 0.9, 1.1, 1],
    transition: { duration: 0.45, ease: 'easeInOut' },
  },
};

// Card Hover & Lift Variants
export const interactiveCardVariants: Variants = {
  initial: { y: 0, scale: 1 },
  hover: {
    y: -6,
    scale: 1.015,
    transition: { duration: 0.24, ease: 'easeOut' },
  },
  tap: { scale: 0.98 },
};

// Button Press Interactions
export const buttonPressAnimation = {
  whileHover: { scale: 1.02 },
  whileTap: { scale: 0.97 },
  transition: { duration: 0.15 },
};

// Hero Headline Letter-by-Letter Animation Tokens
export const headlineMotionTokens = {
  letterDuration: 0.35,
  letterStaggerDesktop: 0.035, // 35ms between letters
  letterStaggerMobile: 0.028,  // 28ms between letters on mobile
  wordPause: 0.08,             // subtle natural pause
  letterEase: [0.33, 1, 0.68, 1] as const, // easeOutCubic
  initialBlur: '4px',
  initialY: 14,
  caretFadeOutMs: 600,
  startDelayMs: 200,
};

// 3D Card Tilt Calculation Utility (Desktop Cursor Following)
export function calculate3DTilt(
  e: React.MouseEvent<HTMLDivElement>,
  maxTiltDeg = 8
): { rotateX: number; rotateY: number; glareX: number; glareY: number } {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  const centerX = rect.width / 2;
  const centerY = rect.height / 2;

  const rotateX = ((y - centerY) / centerY) * -maxTiltDeg;
  const rotateY = ((x - centerX) / centerX) * maxTiltDeg;

  const glareX = (x / rect.width) * 100;
  const glareY = (y / rect.height) * 100;

  return { rotateX, rotateY, glareX, glareY };
}
