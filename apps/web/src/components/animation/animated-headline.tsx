'use client';

import * as React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { headlineMotionTokens } from '@/lib/motion';

interface LetterData {
  char: string;
  globalIndex: number;
  isLastPeriod: boolean;
  isGradient: boolean;
}

interface WordData {
  text: string;
  isGradient: boolean;
  letters: LetterData[];
}

interface LineData {
  words: WordData[];
  isGradientLine?: boolean;
}

const LINE_1_WORDS = ['Trusted', 'help,', 'right', 'in', 'your'];
const LINE_2_WORDS = ['neighbourhood.'];

export function AnimatedHeadline({ className = '' }: { className?: string }) {
  const prefersReducedMotion = useReducedMotion();

  // Session storage check: plays once per session
  const [hasPlayed, setHasPlayed] = React.useState<boolean>(false);
  const [fontsLoaded, setFontsLoaded] = React.useState<boolean>(false);
  const [visibleCount, setVisibleCount] = React.useState<number>(0);
  const [showCaret, setShowCaret] = React.useState<boolean>(true);
  const [caretRemoved, setCaretRemoved] = React.useState<boolean>(false);

  // Gradient background measurement
  const gradientWordRef = React.useRef<HTMLSpanElement>(null);
  const letterRefs = React.useRef<Map<number, HTMLSpanElement>>(new Map());
  const [gradientStyles, setGradientStyles] = React.useState<Map<number, React.CSSProperties>>(new Map());

  // Build the structured lines and words
  const { lines, totalLetters } = React.useMemo(() => {
    let count = 0;
    const l1Words: WordData[] = LINE_1_WORDS.map((w) => {
      const letters: LetterData[] = w.split('').map((char) => ({
        char,
        globalIndex: count++,
        isLastPeriod: false,
        isGradient: false,
      }));
      return { text: w, isGradient: false, letters };
    });

    const l2Words: WordData[] = LINE_2_WORDS.map((w) => {
      const letters: LetterData[] = w.split('').map((char, idx, arr) => ({
        char,
        globalIndex: count++,
        isLastPeriod: idx === arr.length - 1 && char === '.',
        isGradient: true,
      }));
      return { text: w, isGradient: true, letters };
    });

    const linesData: LineData[] = [
      { words: l1Words, isGradientLine: false },
      { words: l2Words, isGradientLine: true },
    ];

    return { lines: linesData, totalLetters: count };
  }, []);

  // Check sessionStorage on mount
  React.useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const stored = sessionStorage.getItem('bw_headline_animated');
        if (stored === 'true') {
          setHasPlayed(true);
          setVisibleCount(totalLetters);
          setShowCaret(false);
          setCaretRemoved(true);
        }
      }
    } catch {
      // Ignore storage access error
    }
  }, [totalLetters]);

  // Wait for web fonts (Plus Jakarta Sans & Sora) to load
  React.useEffect(() => {
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => {
        setFontsLoaded(true);
      });
    } else {
      setFontsLoaded(true);
    }
  }, []);

  // Measure letter offsets for the continuous gradient in "neighbourhood."
  const measureGradientSlices = React.useCallback(() => {
    if (!gradientWordRef.current) return;
    const parentRect = gradientWordRef.current.getBoundingClientRect();
    const totalWidth = parentRect.width;

    if (totalWidth <= 0) return;

    const newStyles = new Map<number, React.CSSProperties>();
    letterRefs.current.forEach((el, index) => {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const leftOffset = rect.left - parentRect.left;

      newStyles.set(index, {
        backgroundImage: 'linear-gradient(to right, #4F46E5, #6366F1, #F59E0B)',
        backgroundSize: `${totalWidth}px 100%`,
        backgroundPosition: `-${leftOffset}px 0`,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        color: 'transparent',
        display: 'inline-block',
      });
    });

    setGradientStyles(newStyles);
  }, []);

  // Recalculate gradient slices on resize and font load
  React.useEffect(() => {
    measureGradientSlices();

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', measureGradientSlices);
      return () => window.removeEventListener('resize', measureGradientSlices);
    }
  }, [measureGradientSlices, fontsLoaded]);

  // Typing animation driver
  React.useEffect(() => {
    if (hasPlayed || prefersReducedMotion || !fontsLoaded) {
      if (hasPlayed || prefersReducedMotion) {
        setVisibleCount(totalLetters);
        setShowCaret(false);
        setCaretRemoved(true);
      }
      return;
    }

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
    const stagger = isMobile
      ? headlineMotionTokens.letterStaggerMobile * 1000
      : headlineMotionTokens.letterStaggerDesktop * 1000;

    let timer: NodeJS.Timeout;

    // Start within ~200ms of font readiness
    const startTimeout = setTimeout(() => {
      let current = 0;
      timer = setInterval(() => {
        current++;
        setVisibleCount(current);

        if (current >= totalLetters) {
          clearInterval(timer);

          // Mark session as played
          try {
            sessionStorage.setItem('bw_headline_animated', 'true');
          } catch {}

          // Fade out caret ~600ms after the last letter lands
          setTimeout(() => {
            setShowCaret(false);
            // Remove from DOM after fade transition completes
            setTimeout(() => {
              setCaretRemoved(true);
            }, 350);
          }, headlineMotionTokens.caretFadeOutMs);
        }
      }, stagger);
    }, headlineMotionTokens.startDelayMs);

    return () => {
      clearTimeout(startTimeout);
      clearInterval(timer);
    };
  }, [hasPlayed, prefersReducedMotion, fontsLoaded, totalLetters]);

  return (
    <h1
      className={className}
      aria-label="Trusted help, right in your neighbourhood."
    >
      {lines.map((line, lineIndex) => (
        <span
          key={lineIndex}
          className={`block ${lineIndex > 0 ? 'mt-1 sm:mt-2' : ''}`}
        >
          {line.words.map((word, wordIndex) => {
            const isGradientWord = word.isGradient;

            return (
              <span
                key={wordIndex}
                ref={isGradientWord ? gradientWordRef : undefined}
                className={`inline-block whitespace-nowrap mr-[0.28em] last:mr-0 ${
                  isGradientWord
                    ? 'text-transparent bg-clip-text bg-gradient-to-r from-brand-600 via-indigo-600 to-accent-500'
                    : ''
                }`}
                style={{
                  WebkitBoxDecorationBreak: 'clone',
                  boxDecorationBreak: 'clone',
                }}
              >
                {word.letters.map((letter) => {
                  const isVisible = hasPlayed || prefersReducedMotion || letter.globalIndex < visibleCount;
                  const isCurrentActive = letter.globalIndex === visibleCount - 1;
                  const gradientSlice = gradientStyles.get(letter.globalIndex);

                  return (
                    <span
                      key={letter.globalIndex}
                      ref={(el) => {
                        if (el && isGradientWord) {
                          letterRefs.current.set(letter.globalIndex, el);
                        }
                      }}
                      aria-hidden="true"
                      className="inline-block relative"
                      style={{
                        ...(isGradientWord && gradientSlice ? gradientSlice : {}),
                      }}
                    >
                      <motion.span
                        initial={
                          hasPlayed || prefersReducedMotion
                            ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                            : { opacity: 0, y: 14, filter: 'blur(4px)' }
                        }
                        animate={
                          isVisible
                            ? letter.isLastPeriod
                              ? {
                                  opacity: 1,
                                  y: 0,
                                  filter: 'blur(0px)',
                                  scale: [1, 1.25, 1],
                                }
                              : {
                                  opacity: 1,
                                  y: 0,
                                  filter: 'blur(0px)',
                                  scale: 1,
                                }
                            : {
                                opacity: 0,
                                y: 14,
                                filter: 'blur(4px)',
                              }
                        }
                        transition={
                          hasPlayed || prefersReducedMotion
                            ? { duration: 0 }
                            : letter.isLastPeriod
                            ? { duration: 0.38, ease: headlineMotionTokens.letterEase }
                            : { duration: 0.35, ease: headlineMotionTokens.letterEase }
                        }
                        className="inline-block"
                      >
                        {letter.char}
                      </motion.span>

                      {/* Blinking Caret right after current active letter */}
                      {!caretRemoved && isCurrentActive && (
                        <span
                          className={`absolute -right-[3px] top-[12%] bottom-[12%] w-[2.5px] bg-brand-600 dark:bg-brand-400 rounded-full transition-opacity duration-300 pointer-events-none ${
                            showCaret ? 'animate-pulse opacity-100' : 'opacity-0'
                          }`}
                          style={{
                            height: '76%',
                          }}
                        />
                      )}
                    </span>
                  );
                })}
              </span>
            );
          })}
        </span>
      ))}
    </h1>
  );
}

