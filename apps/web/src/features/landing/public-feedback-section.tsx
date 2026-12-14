import {
  useEffect,
  useState,
  type CSSProperties,
} from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { getPublicFeedbackSummary } from '../../api.js';
import {
  landingCopy,
  type LandingLanguage,
} from './landing-copy.js';
import type {
  PublicFeedbackSummaryDto,
  PublicLandingFeedbackDto,
} from '@sipfas/shared-types';

const columnDurations = [18, 22, 26] as const;

/** Renders public feedback section for the application. */
export function PublicFeedbackSection({
  language,
}: Readonly<{ language: LandingLanguage }>) {
  const [
    summary,
    setSummary,
  ] = useState<PublicFeedbackSummaryDto | null>(null);
  const [failed, setFailed] = useState(false);
  const reducedMotion = useReducedMotion() === true;

  useEffect(() => {
    let active = true;
    void getPublicFeedbackSummary()
      .then((result) => {
        if (active) setSummary(result.data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const copy =
    language === 'id'
      ? {
          eyebrow: 'PENILAIAN MASYARAKAT',
          title: 'Apa kata pelapor setelah fasilitas diperbaiki.',
          body:
            (
              "Penilaian berasal dari laporan SIPFAS yang telah selesai " +
              "ditangani."
            ),
          noRatings: 'Belum ada penilaian dari laporan yang telah selesai.',
          noComments: 'Belum ada komentar yang dipublikasikan.',
          unavailable: 'Penilaian belum dapat dimuat.',
          ratings: 'penilaian',
          scrollLabel: 'Testimoni masyarakat. Area kartu dapat digulir.',
          score: 'dari 5',
        }
      : {
          eyebrow: 'PUBLIC FEEDBACK',
          title: 'What reporters say after the repair is completed.',
          body:
            (
              "Feedback comes from SIPFAS reports that have completed the " +
              "handling process."
            ),
          noRatings: 'No ratings from completed reports yet.',
          noComments: 'No comments have been published yet.',
          unavailable: 'Feedback is temporarily unavailable.',
          ratings: 'ratings',
          scrollLabel: 'Public testimonials. The card area can be scrolled.',
          score: 'out of 5',
        };
  const sectionCopy = landingCopy[language].feedback;

  const testimonials = summary?.testimonials ?? [];
  const displaySummary = summary;
  const hasRatings = (displaySummary?.totalRatings ?? 0) > 0;
  const showColumns = testimonials.length >= 3 && !reducedMotion;
  const animateSingleTestimonial =
    testimonials.length > 0 && testimonials.length < 3 &&
      !reducedMotion;
  const animateAggregate =
    testimonials.length === 0 && hasRatings && !reducedMotion;

  return (
    <section
      id="feedback"
      className="public-feedback-section container motion-reveal"
      aria-labelledby="public-feedback-title"
    >
      <div className="public-feedback-inner">
        <motion.div
          className="public-feedback-heading"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55 }}
        >
          <p className="eyebrow">{sectionCopy.eyebrow}</p>
          <h2 id="public-feedback-title">{sectionCopy.title}</h2>
          <p>{sectionCopy.body}</p>
        </motion.div>
        {failed && !displaySummary ? (
          <p
            className="public-feedback-message"
            role="status"
          >
            {copy.unavailable}
          </p>
        ) : !displaySummary ? (
          <p
            className="public-feedback-message"
            role="status"
          >
            {copy.noRatings}
          </p>
        ) : (
          <>
            <div
              className="public-feedback-aggregate"
              aria-label={
                displaySummary.averageRating === null
                  ? copy.noRatings
                  : `${
                    displaySummary.averageRating.toFixed(1)
                  } ${
                    copy.score
                  }, ${
                    displaySummary.totalRatings
                  } ${
                    copy.ratings
                  }`
              }
            >
              <strong>
                {displaySummary.averageRating === null
                  ? '—'
                  : `${displaySummary.averageRating.toFixed(1)} ${copy.score}`}
              </strong>
              <span>
                {displaySummary.totalRatings} {copy.ratings}
              </span>
            </div>
            {showColumns ? (
              <>
                <div
                  className="public-feedback-columns"
                  aria-label={copy.scrollLabel}
                  tabIndex={0}
                >
                  {[0, 1, 2].map((column) => (
                    <div
                      className="public-feedback-column"
                      key={column}
                      style={
                        {
                          '--feedback-duration':
                            `${columnDurations[column]}s`,
                        } as CSSProperties
                      }
                    >
                      {testimonials
                        .filter((
                          _,
                          index,
                        ) => index % 3 === column)
                        .map((item) => (
                          <FeedbackCard
                            item={item}
                            language={language}
                            key={item.feedbackId}
                          />
                        ))}
                    </div>
                  ))}
                </div>
                <div
                  className="public-feedback-mobile"
                  aria-label={copy.scrollLabel}
                  tabIndex={0}
                >
                  <div className="public-feedback-mobile-track">
                    {testimonials.map((item) => (
                      <FeedbackCard
                        item={item}
                        language={language}
                        key={`${item.feedbackId}-mobile`}
                      />
                    ))}
                  </div>
                </div>
              </>
            ) : testimonials.length > 0 ? (
              animateSingleTestimonial ? (
                <motion.div
                  className={
                    'public-feedback-static public-feedback-single-motion'
                  }
                  animate={{
                    y: [0, -34, 0],
                    scale: [1, 1.018, 1],
                  }}
                  transition={{
                    duration: 3.6,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                >
                  {testimonials.map((item) => (
                    <FeedbackCard
                      item={item}
                      language={language}
                      key={item.feedbackId}
                    />
                  ))}
                </motion.div>
              ) : (
                <div className="public-feedback-static">
                  {testimonials.map((item) => (
                    <FeedbackCard
                      item={item}
                      language={language}
                      key={item.feedbackId}
                    />
                  ))}
                </div>
              )
            ) : hasRatings ? (
              <>
                <motion.div
                  className="public-feedback-summary-motion"
                  {...(animateAggregate
                    ? {
                        animate: {
                          y: [0, -34, 0],
                          scale: [1, 1.018, 1],
                        },
                        transition: {
                          duration: 3.6,
                          repeat: Infinity,
                          ease: 'easeInOut' as const,
                        },
                      }
                    : {})}
                >
                  <AggregateRatingCard
                    summary={displaySummary}
                    language={language}
                  />
                </motion.div>
                <p
                  className="public-feedback-message"
                >{copy.noComments}</p>
              </>
            ) : (
              <p
                className="public-feedback-message"
              >{copy.noRatings}</p>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/** Renders feedback card for public feedback section. */
function FeedbackCard({
  item,
  language,
}: Readonly<{
  item: PublicLandingFeedbackDto;
  language: LandingLanguage
}>) {
  const submittedMonth = new Intl.DateTimeFormat('id-ID', {
    month: 'short',
    year: 'numeric',
  }).format(new Date(item.submittedAt));
  return (
    <article className="public-feedback-card">
      <div className="public-feedback-card-top">
        <span
          className="public-feedback-avatar"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 36 36"
            focusable="false"
          >
            <circle
              cx="18"
              cy="11"
              r="6"
            />
            <path
              d="M6.5 31c.7-6.1 5.6-10 11.5-10s10.8 3.9 11.5 10v1h-23z"
            />
          </svg>
        </span>
        <div className="public-feedback-rating">
          <span
            className="public-feedback-stars"
            aria-label={`${item.rating} dari 5`}
          >
            {'★'.repeat(item.rating)}
            <span className="sr-only"> {item.rating} dari 5</span>
          </span>
          <span className="public-feedback-score">{item.rating}/5</span>
        </div>
      </div>
      {item.comment && <p>“{item.comment}”</p>}
      {item.photoUrl && (
        <img
          className="public-feedback-photo"
          src={item.photoUrl}
          alt={
            language === 'id'
              ? 'Foto kondisi setelah perbaikan'
              : 'Photo of the completed repair'
          }
          loading="lazy"
          decoding="async"
        />
      )}
      <footer>
        <strong>{item.authorLabel}</strong>
        <span>{item.categoryLabel}</span>
        <span className="public-feedback-date">{submittedMonth}</span>
      </footer>
    </article>
  );
}

/** Renders aggregate rating card for public feedback section. */
function AggregateRatingCard({
  summary,
  language,
}: Readonly<{
  summary: PublicFeedbackSummaryDto;
  language: LandingLanguage
}>) {
  const isIndonesian = language === 'id';
  const singleRating =
    summary.totalRatings === 1
      ? (([1, 2, 3, 4, 5] as const).find(
          (rating) => summary.distribution[rating] > 0,
        ) ?? null)
      : null;
  const rating =
    singleRating ??
    Math.max(0, Math.min(5, Math.round(summary.averageRating ?? 0)));
  const score =
    singleRating === null
      ? (summary.averageRating?.toFixed(1) ?? '—')
      : String(singleRating);
  const ratingLabel = `${
    isIndonesian && singleRating === null ? 'Rata-rata ' : ''
  }${
    score
  } ${
    isIndonesian ? 'dari' : 'out of'
  } 5`;

  return (
    <article className="public-feedback-card">
      <div className="public-feedback-card-top">
        <span
          className="public-feedback-avatar"
          aria-hidden="true"
        >
          ★
        </span>
        <div className="public-feedback-rating">
          <span
            className="public-feedback-stars"
            aria-label={ratingLabel}
          >
            {'★'.repeat(rating)}
            <span className="sr-only"> {ratingLabel}</span>
          </span>
          <span className="public-feedback-score">{score}/5</span>
        </div>
      </div>
      <footer>
        <strong>
          {isIndonesian ? 'Penilaian masyarakat' : 'Community rating'}
        </strong>
        <span>
          {summary.totalRatings} {isIndonesian
            ? 'penilaian'
            : 'ratings'}
        </span>
      </footer>
    </article>
  );
}
