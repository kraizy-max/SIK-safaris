import React, { useMemo, useState } from 'react';
import { MessageSquareQuote, Star, Trash2, CheckCircle2, LogIn } from 'lucide-react';
import { TravelerProfile, TripBooking, TripReview } from '../types/safari';

interface ReviewsSectionProps {
  reviews: TripReview[];
  bookings: TripBooking[];
  traveler: TravelerProfile | null;
  isOwner: boolean;
  onOpenSignIn: () => void;
  onSubmitReview: (payload: {
    bookingId: string;
    rating: number;
    comment: string;
  }) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
}

export function ReviewsSection({
  reviews,
  bookings,
  traveler,
  isOwner,
  onOpenSignIn,
  onSubmitReview,
  onDeleteReview,
}: ReviewsSectionProps) {
  const [selectedTripFilter, setSelectedTripFilter] = useState<string>('all');
  const [selectedBookingId, setSelectedBookingId] = useState<string>('');
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const confirmedBookings = useMemo(() => {
    if (!traveler) return [];
    const emailLower = traveler.email.trim().toLowerCase();
    return bookings.filter(
      (b) =>
        b.status === 'Confirmed' &&
        (isOwner || b.travelerEmail.trim().toLowerCase() === emailLower)
    );
  }, [bookings, traveler, isOwner]);

  const activeBookingId = useMemo(() => {
    if (selectedBookingId && confirmedBookings.some((b) => b.id === selectedBookingId)) {
      return selectedBookingId;
    }
    return confirmedBookings[0]?.id ?? '';
  }, [selectedBookingId, confirmedBookings]);

  const existingReviewForSelected = useMemo(
    () => reviews.find((r) => r.bookingId === activeBookingId),
    [reviews, activeBookingId]
  );

  const uniqueTripsInReviews = useMemo(() => {
    const map = new Map<string, string>();
    reviews.forEach((r) => {
      if (!map.has(r.tripId)) {
        map.set(r.tripId, r.tripTitle);
      }
    });
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    if (selectedTripFilter === 'all') return reviews;
    return reviews.filter((r) => r.tripId === selectedTripFilter);
  }, [reviews, selectedTripFilter]);

  const averageRating = useMemo(() => {
    if (filteredReviews.length === 0) return 0;
    const sum = filteredReviews.reduce((acc, item) => acc + item.rating, 0);
    return Math.round((sum / filteredReviews.length) * 10) / 10;
  }, [filteredReviews]);

  const handleBookingChange = (nextBookingId: string) => {
    setSelectedBookingId(nextBookingId);
    const existing = reviews.find((r) => r.bookingId === nextBookingId);
    if (existing) {
      setRating(existing.rating);
      setComment(existing.comment);
    } else {
      setRating(5);
      setComment('');
    }
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!activeBookingId) {
      setErrorMsg('Select one of your confirmed trips before submitting a review.');
      return;
    }
    if (comment.trim().length < 3) {
      setErrorMsg('Please share a brief comment about your trip experience.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitReview({
        bookingId: activeBookingId,
        rating,
        comment: comment.trim(),
      });
      setSuccessMsg(
        existingReviewForSelected
          ? 'Your trip review has been updated.'
          : 'Thank you! Your trip rating and review are now live.'
      );
      if (!existingReviewForSelected) {
        setComment('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to post review right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const travelerEmailLower = traveler?.email.trim().toLowerCase() ?? '';

  return (
    <section
      id="reviews-section"
      aria-labelledby="reviews-section-heading"
      className="py-12 md:py-16 border-t border-[#DCE3D9] dark:border-[#242D22] bg-[#F6F8F5] dark:bg-[#0F140E]"
    >
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 space-y-8">
        {/* Header & Rating Summary */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#2E502B] dark:text-[#9FC999]">
              Traveler Feedback
            </p>
            <h2
              id="reviews-section-heading"
              className="font-display text-2xl sm:text-3xl font-bold text-[#181D17] dark:text-[#EEF2EC] tracking-tight"
            >
              Verified Trip Ratings &amp; Reviews
            </h2>
            <p className="text-sm text-[#4C5849] dark:text-[#A4B0A0] max-w-2xl">
              Star ratings and field notes written by signed-in travelers from their confirmed East
              Africa safaris, beach escapes, and Trip Organiser expeditions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {reviews.length > 0 && (
              <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] text-sm">
                <Star className="w-4 h-4 fill-[#D97706] text-[#D97706]" aria-hidden="true" />
                <span className="font-display font-bold text-[#181D17] dark:text-[#EEF2EC] tabular-nums">
                  {averageRating.toFixed(1)}
                </span>
                <span className="text-xs text-[#5A6657] dark:text-[#A4B0A0] tabular-nums">
                  ({filteredReviews.length}{' '}
                  {filteredReviews.length === 1 ? 'review' : 'reviews'})
                </span>
              </div>
            )}

            {uniqueTripsInReviews.length > 0 && (
              <label className="sr-only" htmlFor="review-trip-filter">
                Filter reviews by trip
              </label>
            )}
            {uniqueTripsInReviews.length > 0 && (
              <select
                id="review-trip-filter"
                value={selectedTripFilter}
                onChange={(e) => setSelectedTripFilter(e.target.value)}
                className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] text-xs font-medium text-[#181D17] dark:text-[#EEF2EC] focus:outline-none focus:ring-2 focus:ring-[#2E502B]/30"
              >
                <option value="all">All Reviewed Trips ({reviews.length})</option>
                {uniqueTripsInReviews.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Post a Review (Confirmed Bookings) */}
          <div className="lg:col-span-5 bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <MessageSquareQuote className="w-4 h-4 text-[#2E502B] dark:text-[#9FC999]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#181D17] dark:text-[#EEF2EC]">
                Rate a Completed Trip
              </h3>
            </div>

            {!traveler ? (
              <div className="space-y-3 pt-1">
                <p className="text-xs text-[#4C5849] dark:text-[#A4B0A0] leading-relaxed">
                  Sign in with your SIK Safaris traveler account to rate your confirmed trips and
                  share feedback linked to your trip booking.
                </p>
                <button
                  type="button"
                  onClick={onOpenSignIn}
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-[#2B302A] hover:bg-[#181D17] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign In to Leave a Review</span>
                </button>
              </div>
            ) : confirmedBookings.length === 0 ? (
              <div className="rounded-xl border border-[#DCE3D9] dark:border-[#2E382B] bg-[#F8FAF7] dark:bg-[#1E261C] p-4 space-y-1.5">
                <p className="text-xs font-semibold text-[#181D17] dark:text-[#EEF2EC]">
                  No confirmed bookings ready to review yet
                </p>
                <p className="text-xs text-[#5A6657] dark:text-[#A4B0A0] leading-relaxed">
                  Once your trip payment is confirmed by SIK Safaris or your Trip Organiser, that
                  trip unlocks here for a 1–5 star rating and traveler review.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="review-booking-select"
                    className="block text-xs font-semibold text-[#181D17] dark:text-[#CBD5C8]"
                  >
                    Confirmed Trip
                  </label>
                  <select
                    id="review-booking-select"
                    value={activeBookingId}
                    onChange={(e) => handleBookingChange(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#F8FAF7] dark:bg-[#1E261C] border border-[#DCE3D9] dark:border-[#2E382B] text-xs font-medium text-[#181D17] dark:text-[#EEF2EC] focus:outline-none focus:ring-2 focus:ring-[#2E502B]/30"
                  >
                    {confirmedBookings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.packageTitle} · {b.departureDate} ({b.reference})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[#181D17] dark:text-[#CBD5C8]">
                    Star Rating
                  </span>
                  <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Trip star rating">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = (hoverRating || rating) >= star;
                      return (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
                          aria-checked={rating === star}
                          role="radio"
                          className="p-1.5 rounded-lg hover:bg-[#F3F6F1] dark:hover:bg-[#1E261C] transition-colors cursor-pointer"
                        >
                          <Star
                            className={`w-6 h-6 transition-colors ${
                              active
                                ? 'fill-[#D97706] text-[#D97706]'
                                : 'text-[#C5CEC2] dark:text-[#394536]'
                            }`}
                          />
                        </button>
                      );
                    })}
                    <span className="ml-2 text-xs font-semibold text-[#4C5849] dark:text-[#A4B0A0] tabular-nums">
                      {rating} / 5
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="review-comment-input"
                    className="block text-xs font-semibold text-[#181D17] dark:text-[#CBD5C8]"
                  >
                    Your Experience
                  </label>
                  <textarea
                    id="review-comment-input"
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share how the guide, camp/transport, organisation, and route matched your expectations..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAF7] dark:bg-[#1E261C] border border-[#DCE3D9] dark:border-[#2E382B] text-xs text-[#181D17] dark:text-[#EEF2EC] placeholder:text-[#738070] focus:outline-none focus:ring-2 focus:ring-[#2E502B]/30 resize-y"
                  />
                </div>

                {errorMsg && (
                  <p className="text-xs font-medium text-[#B91C1C]" role="alert">
                    {errorMsg}
                  </p>
                )}
                {successMsg && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2E502B] dark:text-[#9FC999]">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{successMsg}</span>
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[42px] px-4 rounded-xl bg-[#2E502B] hover:bg-[#1F3A1D] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {submitting
                    ? 'Saving Review...'
                    : existingReviewForSelected
                    ? 'Update Trip Review'
                    : 'Publish Trip Review'}
                </button>
              </form>
            )}
          </div>

          {/* Right Column: Reviews Feed */}
          <div className="lg:col-span-7 space-y-3">
            {filteredReviews.length === 0 ? (
              <div className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl p-8 text-center space-y-2">
                <Star className="w-6 h-6 text-[#9AA697] mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#181D17] dark:text-[#EEF2EC]">
                  No reviews yet
                </p>
                <p className="text-xs text-[#5A6657] dark:text-[#A4B0A0] max-w-md mx-auto">
                  Confirmed travelers can post star ratings and trip comments here, and they will
                  also appear inside each trip&apos;s details view.
                </p>
              </div>
            ) : (
              filteredReviews.map((rev) => {
                const canDelete =
                  isOwner ||
                  (travelerEmailLower !== '' &&
                    rev.travelerEmail.trim().toLowerCase() === travelerEmailLower);

                return (
                  <article
                    key={rev.id}
                    className="bg-white dark:bg-[#151B14] border border-[#DCE3D9] dark:border-[#2A3327] rounded-2xl p-4 sm:p-5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-display text-sm font-bold text-[#181D17] dark:text-[#EEF2EC]">
                            {rev.travelerName}
                          </span>
                          <span className="text-xs text-[#9AA697]" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs font-semibold text-[#2E502B] dark:text-[#9FC999] truncate">
                            {rev.tripTitle}
                          </span>
                          {rev.organizerName && (
                            <>
                              <span className="text-xs text-[#9AA697]" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-xs text-[#5A6657] dark:text-[#A4B0A0]">
                                {rev.organizerName}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-0.5" aria-label={`${rev.rating} out of 5 stars`}>
                            {[1, 2, 3, 4, 5].map((n) => (
                              <Star
                                key={n}
                                className={`w-3.5 h-3.5 ${
                                  n <= rev.rating
                                    ? 'fill-[#D97706] text-[#D97706]'
                                    : 'text-[#DCE3D9] dark:text-[#2E382B]'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-[11px] text-[#738070] dark:text-[#A4B0A0] tabular-nums">
                            {new Date(rev.createdAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </span>
                        </div>
                      </div>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => {
                            void onDeleteReview(rev.id);
                          }}
                          aria-label={`Delete review by ${rev.travelerName}`}
                          className="p-2 rounded-lg text-[#738070] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <p className="text-sm text-[#323A30] dark:text-[#CBD5C8] leading-relaxed">
                      {rev.comment}
                    </p>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
