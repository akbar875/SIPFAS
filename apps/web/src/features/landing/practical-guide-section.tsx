import {
  Camera,
  FileText,
  MapPin,
  PlayCircle,
  Route,
} from 'lucide-react';
import { useRef, type PointerEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  landingCopy,
  type LandingLanguage,
} from './landing-copy';

const icons = {
  photo: Camera,
  location: MapPin,
  condition: FileText,
  tracking: Route,
} as const;

type GuideItem = {
  number: string;
  key: keyof typeof icons;
  title: string;
  description: string;
  hint: string;
};

/** Renders spotlight info card for practical guide section. */
function SpotlightInfoCard({
  item,
  index,
}: Readonly<{ item: GuideItem; index: number }>) {
  const cardRef = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();
  const Icon = icons[item.key];

  /** Handles pointer move interactions in practical guide section. */
  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    if (
      event.pointerType === 'touch' ||
      reduceMotion ||
      !window.matchMedia(
        '(hover: hover) and (pointer: fine)',
      ).matches
    )
      return;
    const card = cardRef.current;
    if (!card) return;
    const bounds = card.getBoundingClientRect();
    card.style.setProperty(
      '--spotlight-x',
      `${event.clientX - bounds.left}px`,
    );
    card.style.setProperty(
      '--spotlight-y',
      `${event.clientY - bounds.top}px`,
    );
  }

  return (
    <motion.article
      ref={cardRef}
      className="spotlight-card guide-card"
      onPointerMove={handlePointerMove}
      initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      whileTap={{ scale: reduceMotion ? 1 : 0.985 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        duration: reduceMotion ? 0 : 0.35,
        delay: reduceMotion ? 0 : index * 0.04,
      }}
    >
      <div className="guide-card-top">
        <span className="guide-card-number">{item.number}</span>
        <span className="guide-card-icon">
          <Icon
            aria-hidden="true"
            strokeWidth={1.7}
          />
        </span>
      </div>
      <h3>{item.title}</h3>
      <p>{item.description}</p>
      <span className="guide-card-hint">{item.hint}</span>
    </motion.article>
  );
}

/** Renders practical guide section for the application. */
export function PracticalGuideSection({
  language,
}: Readonly<{ language: LandingLanguage }>) {
  const copy = landingCopy[language].guide;
  const videoCopy =
    language === 'id'
      ? {
          eyebrow: 'VIDEO TUTORIAL',
          title: 'Lihat cara membuat laporan dari awal sampai selesai.',
          description:
            'Tutorial singkat ini menjelaskan enam langkah pengisian laporan ' +
            'dan cara menyimpan kode tracking.',
          label: 'Putar video tutorial cara membuat laporan',
        }
      : {
          eyebrow: 'VIDEO TUTORIAL',
          title: 'See how to submit a report from start to finish.',
          description:
            'This short Indonesian-language tutorial covers the six report ' +
            'steps and how to save the tracking code.',
          label: 'Play the report submission tutorial',
        };

  return (
    <section
      id="panduan-singkat"
      className="practical-guide-section"
      aria-labelledby="practical-guide-title"
    >
      <div className="practical-guide-inner">
        <div
          className="section-heading practical-guide-heading motion-reveal"
        >
          <p className="eyebrow">{copy.eyebrow}</p>
          <h2 id="practical-guide-title">{copy.title}</h2>
          <p>{copy.description}</p>
        </div>
        <div className="guide-video-layout motion-reveal">
          <div className="guide-video-copy">
            <span
              className="guide-video-icon"
              aria-hidden="true"
            >
              <PlayCircle strokeWidth={1.7} />
            </span>
            <p className="eyebrow">{videoCopy.eyebrow}</p>
            <h3>{videoCopy.title}</h3>
            <p>{videoCopy.description}</p>
          </div>
          <div className="guide-video-frame">
            <video
              controls
              playsInline
              preload="metadata"
              poster="/assets/tutorial-membuat-laporan-poster.jpg"
              aria-label={videoCopy.label}
            >
              <source
                src="/assets/tutorial-membuat-laporan.webm"
                type="video/webm"
              />
              <track
                default
                kind="captions"
                src="/assets/tutorial-membuat-laporan.vtt"
                srcLang="id"
                label="Bahasa Indonesia"
              />
              {language === 'id'
                ? 'Browser Anda belum mendukung pemutaran video.'
                : 'Your browser does not support video playback.'}
            </video>
          </div>
        </div>
        <div className="practical-guide-grid">
          {copy.items.map((item, index) => (
            <SpotlightInfoCard
              item={item}
              index={index}
              key={item.number}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
