"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { loadMoreReviews } from "@/app/reviews/actions"
import { TReview } from "@/types"
import Review from "./Review"
import { Button } from "./ui/button"

export function LoadMoreReviewsButton({
  locationId,
  initialPageToken,
  pageSize = 8,
  hasMore,
}: {
  locationId?: string
  initialPageToken?: string
  pageSize?: number
  hasMore: boolean
}) {
  const t = useTranslations("reviews")
  const [loadingMore, setLoadingMore] = useState(false)
  const [extraReviews, setExtraReviews] = useState<TReview[]>([])
  const [pageToken, setPageToken] = useState<string | undefined>(initialPageToken)
  const [moreAvailable, setMoreAvailable] = useState(hasMore)

  const handleLoadMore = async () => {
    if (!moreAvailable || loadingMore || !locationId) return
    setLoadingMore(true)
    try {
      const { reviews, nextPageToken } = await loadMoreReviews({
        pageToken,
        pageSize,
      })
      setExtraReviews(prev => [...prev, ...reviews])
      setPageToken(nextPageToken)
      setMoreAvailable(!!nextPageToken)
    } finally {
      setLoadingMore(false)
    }
  }

  if (!moreAvailable) return null

  return (
    <>
      {extraReviews.map(review => (
        <Review key={review.id} review={review} />
      ))}
      <div className="w-full flex justify-center mt-8">
        <Button
          variant="outline"
          size="lg"
          onClick={handleLoadMore}
          disabled={loadingMore || !moreAvailable}
          className="w-64"
        >
          {loadingMore ? (
            <span className="flex items-center gap-2">
              {t("loadMoreReviews")}
            </span>
          ) : (
            t("loadMoreReviews")
          )}
        </Button>
      </div>
    </>
  )
}
