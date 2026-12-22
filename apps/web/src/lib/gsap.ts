import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export { gsap, ScrollTrigger };

/**
 * Animate a numeric counter from 0 to target value
 */
export function animateCounter(
  element: HTMLElement | null,
  targetValue: number,
  options?: {
    duration?: number;
    prefix?: string;
    suffix?: string;
    decimals?: number;
  }
) {
  if (!element) return;
  const { duration = 2, prefix = '', suffix = '', decimals = 0 } = options || {};
  const obj = { val: 0 };

  return gsap.to(obj, {
    val: targetValue,
    duration,
    ease: 'power3.out',
    onUpdate: () => {
      const formatted = decimals > 0 
        ? obj.val.toFixed(decimals)
        : Math.floor(obj.val).toLocaleString('en-IN');
      element.innerText = `${prefix}${formatted}${suffix}`;
    },
  });
}

/**
 * Text Split Reveal animation
 */
export function animateTextReveal(target: string | Element, delay = 0) {
  if (typeof window === 'undefined') return;
  return gsap.fromTo(
    target,
    { opacity: 0, y: 30, filter: 'blur(6px)' },
    {
      opacity: 1,
      y: 0,
      filter: 'blur(0px)',
      duration: 0.8,
      stagger: 0.05,
      ease: 'power3.out',
      delay,
    }
  );
}

