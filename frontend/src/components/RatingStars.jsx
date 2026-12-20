import "../styles/rating-stars.css";

/** Shared rating display and picker for member and coach dashboards. */
export default function RatingStars({
    value = 0,
    interactive = false,
    disabled = false,
    onChange,
    label = "Rating",
    getStarLabel = (star) => `${star} out of 5`,
    className = "",
}) {
    const score = Math.max(0, Math.min(5, Number(value) || 0));

    return (
        <span
            className={`club-rating-stars ${interactive ? "club-rating-stars--interactive" : ""} ${className}`.trim()}
            role={interactive ? "group" : undefined}
            aria-label={label}
        >
            {[1, 2, 3, 4, 5].map((star) =>
                interactive ? (
                    <button
                        key={star}
                        type="button"
                        className={`club-rating-star ${star <= score ? "is-selected" : ""}`}
                        aria-label={getStarLabel(star)}
                        aria-pressed={score === star}
                        disabled={disabled}
                        onClick={() => onChange?.(star)}
                    >
                        ★
                    </button>
                ) : (
                    <span
                        key={star}
                        className={`club-rating-star ${star <= Math.round(score) ? "is-selected" : ""}`}
                        aria-hidden="true"
                    >
                        {star <= Math.round(score) ? "★" : "☆"}
                    </span>
                ),
            )}
        </span>
    );
}
