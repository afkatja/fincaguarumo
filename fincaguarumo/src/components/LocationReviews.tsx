import { getTranslations } from "next-intl/server"
import { TReview } from "@/types"
import Review from "./Review"
import Title from "./Title"
import Link from "next/link"
import Icon from "./Icon"
import { LoadMoreReviewsButton } from "./LoadMoreReviewsButton"

/** Display modes for the LocationReviews component */
type LocationReviewsMode = "infinite" | "preview"

/**
 * Displays reviews from GBP API and Sanity CMS.
 *
 * Reviews are pre-fetched and combined server-side (see src/app/reviews/actions.ts)
 * and passed in as the `reviews` prop, so this component renders on the server.
 * Only the "Load more" pagination is a client island (LoadMoreReviewsButton).
 *
 * Supports two display modes:
 * - "infinite": Shows all loaded reviews with a server-driven "Load more" island (reviews page)
 * - "preview": Shows only initialCount reviews with a "Read all reviews" link (home/accommodation pages)
 *
 * @param reviews - Pre-combined, date-sorted reviews (Sanity + GBP)
 * @param initialCount - Number of reviews to show initially (default: 8)
 * @param showMoreLink - Whether to show "Load more" or "Read all reviews" link (default: true)
 * @param mode - Display mode: "infinite" for pagination, "preview" for limited preview
 * @param hasMore - Whether more GBP pages are available
 * @param nextPageToken - Pagination token for the next GBP page
 * @param locationId - GBP location id (for load-more island)
 * @param pageSize - Page size for load-more (default: 8)
 */
export async function LocationReviews({
  reviews = [],
  initialCount = 8,
  showMoreLink = true,
  mode = "infinite",
  hasMore = false,
  nextPageToken,
  locationId,
  pageSize = 8,
}: {
  reviews?: TReview[]
  initialCount?: number
  showMoreLink?: boolean
  mode?: LocationReviewsMode
  hasMore?: boolean
  nextPageToken?: string
  locationId?: string
  pageSize?: number
}) {
  const t = await getTranslations("reviews")
  const isPreviewMode = mode === "preview"

  // In preview mode, only show initialCount; in infinite mode, show all loaded
  const displayedReviews = isPreviewMode
    ? reviews.slice(0, initialCount)
    : reviews

  // In preview mode, show link if there are more reviews than displayed
  const hasMoreToShow = isPreviewMode
    ? reviews.length > initialCount
    : !isPreviewMode && hasMore

  return (
    <div className="py-5 lg:px-40 mt-5">
      <Title
        title="What our guests say"
        Heading="h2"
        titleClassName="text-3xl font-bold text-guarumo-primary dark:text-zinc-50 mt-5 mb-4 px-4"
        icon={{ iconClassName: "fill-guarumo-primary dark:fill-zinc-50" }}
      />
      {displayedReviews.length > 0 && (
        <div className="md:grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {displayedReviews.map((review: TReview) => (
            <Review key={review.id} review={review} />
          ))}
        </div>
      )}
      {hasMoreToShow && showMoreLink && isPreviewMode && (
        <div className="w-full flex justify-center mt-8">
          <Link
            href="/reviews"
            className="w-64 inline-flex items-center justify-center h-full group no-underline"
          >
            {t("readAllReviews")}
            <Icon
              icon="ArrowRight"
              className="h-8 w-8 transition-all group-hover:translate-x-3 stroke-guarumo-accent dark:stroke-zinc-50"
              color="currentColor"
            />
          </Link>
        </div>
      )}
      {!isPreviewMode && showMoreLink && hasMoreToShow && (
        <LoadMoreReviewsButton
          locationId={locationId}
          initialPageToken={nextPageToken}
          pageSize={pageSize}
          hasMore={hasMore}
        />
      )}
    </div>
  )
}
