import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from 'motion/react';
import { useEffect, useState } from 'react';
import {
  landingCopy,
  type LandingLanguage,
} from './landing-copy';

const HERO_PHRASE_INTERVAL_MS = 2_800;
const HERO_PHRASE_START_DELAY_MS = 1_000;
const HERO_PHRASE_TRANSITION_SECONDS = 0.45;
const HERO_PHRASE_EASE = [0.22, 1, 0.36, 1] as const;

/** Renders animated hero headline for the application. */
export function AnimatedHeroHeadline(
  { language }: Readonly<{ language: LandingLanguage }>,
) {
  const reduceMotion = useReducedMotion();
  const copy = landingCopy[language].hero;
  const [activeIndex, setActiveIndex] = useState(0);
  const isReduced = reduceMotion === true;
  const fallbackIndex = copy.phrases.length - 1;

  useEffect(() => {
    setActiveIndex(isReduced ? fallbackIndex : 0);
  }, [fallbackIndex, isReduced, language]);

  useEffect(() => {
    if (isReduced || copy.phrases.length <= 1) return undefined;

    let timer = window.setTimeout(
      advance,
      HERO_PHRASE_START_DELAY_MS,
    );
    /** Advances animated hero headline data for the caller. */
    function advance() {
      setActiveIndex(
        (current) => (current + 1) % copy.phrases.length,
      );
      timer = window.setTimeout(advance, HERO_PHRASE_INTERVAL_MS);
    }

    return () => window.clearTimeout(timer);
  }, [copy.phrases, isReduced, language]);

  return (
    <h1 className="hero-heading">
      <span className="sr-only">{copy.accessibleTitle}</span>
      <span
        className="hero-heading-visual"
        aria-hidden="true"
      >
        <span className="hero-heading-line">{copy.titleLine1}</span>
        <span className="hero-heading-line">{copy.titleLine2}</span>
        <span className="hero-phrase-slot">
          <AnimatePresence
            mode="wait"
            initial={false}
          >
            <motion.span
              className="hero-phrase"
              key={`${language}-${activeIndex}`}
              initial={{ opacity: 0, y: isReduced ? 0 : 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: isReduced ? 0 : -24 }}
              transition={{
                duration: isReduced
                  ? 0
                  : HERO_PHRASE_TRANSITION_SECONDS,
                ease: HERO_PHRASE_EASE,
              }}
            >
              {copy.phrases[activeIndex]}
            </motion.span>
          </AnimatePresence>
        </span>
      </span>
    </h1>
  );
}
