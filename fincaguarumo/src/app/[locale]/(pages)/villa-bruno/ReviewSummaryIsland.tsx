import Image from "next/image"
import { TReview } from "@/types"
import { Badge } from "@/components/ui/badge"
import { DynamicLucideIcon } from "@/components/DynamicLucideIcon"
import { starIcons } from "@/lib/reviewIcons"
import { normalizeRatingTo5Stars } from "@/lib/ratingUtils"

interface ReviewSummaryIslandProps {
  reviews?: TReview[]
  highlightFeatures?: Array<{
    title: string
    description?: string
    icon?: string
  }>
  tWhatGuestsLoveMost: string
  tWildlifeNature: string
  tEcoFriendly: string
  tPeacefulSetting: string
  tBeautifulClean: string
  tGreatLocation: string
  tExcellentService: string
  tComfortable: string
  tBasedOnReviews: (count: number) => string
  tRecentGuestComments: string
  tGuest: string
}

const themeList = [
  {
    key: "tWildlifeNature",
    keywords: ["wildlife", "animals", "monkeys", "birds", "nature"],
  },
  {
    key: "tEcoFriendly",
    keywords: ["solar", "eco", "sustainable", "green", "environment"],
  },
  {
    key: "tPeacefulSetting",
    keywords: ["quiet", "peaceful", "serene", "relaxing", "tranquil"],
  },
  {
    key: "tBeautifulClean",
    keywords: ["clean", "beautiful", "amazing", "stunning", "perfect"],
  },
  {
    key: "tGreatLocation",
    keywords: ["location", "access", "convenient", "close", "near"],
  },
  {
    key: "tExcellentService",
    keywords: ["host", "staff", "service", "helpful", "friendly"],
  },
  {
    key: "tComfortable",
    keywords: ["comfortable", "cozy", "bed", "amenities", "facilities"],
  },
] as const

export function ReviewSummaryIsland({
  reviews = [],
  highlightFeatures,
  tWhatGuestsLoveMost,
  tWildlifeNature,
  tEcoFriendly,
  tPeacefulSetting,
  tBeautifulClean,
  tGreatLocation,
  tExcellentService,
  tComfortable,
  tBasedOnReviews,
  tRecentGuestComments,
  tGuest,
}: ReviewSummaryIslandProps) {
  const stableAllReviews = [...reviews] as TReview[]

  const totalReviews = stableAllReviews.length
  const validRatings = stableAllReviews.filter(review => {
    const rating = review?.rating || 0
    return rating > 0
  })

  if (!validRatings.length) return null

  const normalizedRatings = validRatings.map(review =>
    normalizeRatingTo5Stars(review?.rating || 0, review.platform || "google"),
  )

  const averageRating =
    normalizedRatings.reduce((sum, rating) => sum + rating, 0) /
    normalizedRatings.length
  const roundedRating = Math.round(averageRating * 10) / 10

  const ratingDistribution = [5, 4, 3, 2, 1].map(stars => ({
    stars,
    count: normalizedRatings.filter(rating => rating === stars).length,
    percentage:
      (normalizedRatings.filter(rating => rating === stars).length /
        normalizedRatings.length) *
      100,
  }))

  const reviewTexts = stableAllReviews
    .filter(review => {
      const text = review?.text || review?.reviewText || ""
      return text.length > 50
    })
    .map(review => (review?.text || review?.reviewText || "").toLowerCase())

  const themeCounts = themeList.map(({ key, keywords }) => {
    const count = reviewTexts.filter(text =>
      keywords.some(keyword => text.includes(keyword)),
    ).length
    return { key, count }
  })

  const commonThemes = themeCounts
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 4)
    .map(({ key }) => {
      switch (key) {
        case "tWildlifeNature":
          return tWildlifeNature
        case "tEcoFriendly":
          return tEcoFriendly
        case "tPeacefulSetting":
          return tPeacefulSetting
        case "tBeautifulClean":
          return tBeautifulClean
        case "tGreatLocation":
          return tGreatLocation
        case "tExcellentService":
          return tExcellentService
        case "tComfortable":
          return tComfortable
        default:
          return ""
      }
    })

  const summaryStats = {
    totalReviews,
    averageRating: roundedRating,
    ratingDistribution,
    commonThemes,
    recentReviews: stableAllReviews.slice(0, 3),
  }

  const renderStars = (rating: number) => {
    return Array.from({ length: rating }, (_, i) => (
      <Image
        key={i}
        src={starIcons.filled}
        alt={"Filled star"}
        width={17}
        height={17}
        loading="lazy"
      />
    ))
  }

  return (
    <div className="flex flex-wrap">
      <div className="md:grid md:grid-cols-2 gap-4">
        <div className="md:flex flex-wrap items-start gap-4">
          <div className="flex-1 flex flex-wrap gap-2">
            <div className="flex items-center gap-1 mb-2">
              {renderStars(summaryStats.averageRating)}
            </div>
            <div className="text-3xl font-bold text-guarumo-primary dark:text-zinc-50">
              {summaryStats.averageRating}
            </div>
            <p className="flex-none w-full text-sm text-gray-600 dark:text-gray-400">
              {tBasedOnReviews(summaryStats.totalReviews)}
            </p>
          </div>

          <div className="space-y-2 flex-3 shrink-0 mt-4 pt-4 md:ml-6 md:pl-6 md:mt-0 md:pt-0">
            {summaryStats.ratingDistribution.map(
              ({ stars, count, percentage }) => (
                <div key={stars} className="flex items-center gap-2">
                  <span className="text-sm text-gray-600 dark:text-gray-400 w-8">
                    {stars}★
                  </span>
                  <div className="flex-1 bg-gray-200 dark:bg-zinc-700 rounded-full h-2">
                    <div
                      className="bg-yellow-400 h-2 rounded-full"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <span className="text-sm text-gray-600 dark:text-gray-400 w-8 text-right">
                    {count}
                  </span>
                </div>
              ),
            )}
          </div>
        </div>

        <div className="mt-4 pt-4 md:ml-6 md:pl-6 md:mt-0 md:pt-0">
          <h4 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
            {tWhatGuestsLoveMost}
          </h4>
          <div className="flex flex-wrap gap-1">
            {highlightFeatures &&
              highlightFeatures.length > 0 &&
              highlightFeatures.slice(0, 4).map((feature, index) => (
                <Badge
                  key={`feature-${index}`}
                  variant="secondary"
                  className="text-xs bg-guarumo-primary/20 text-guarumo-primary dark:text-zinc-50 border-guarumo-primary/30"
                >
                  {feature.icon && (
                    <DynamicLucideIcon
                      icon={feature.icon}
                      className="h-3 w-3 mr-1"
                    />
                  )}
                  {feature.title}
                </Badge>
              ))}
            {summaryStats.commonThemes.map((theme, index) => (
              <Badge
                key={`theme-${index}`}
                variant="secondary"
                className="text-xs bg-guarumo-accent/20 text-guarumo-accent dark:text-zinc-50 border-guarumo-accent/30"
              >
                {theme}
              </Badge>
            ))}
          </div>

          {summaryStats.recentReviews.length > 0 && (
            <div className="mt-6 pt-6 border-t border-zinc-200 dark:border-zinc-700">
              <h4 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 mb-3">
                {tRecentGuestComments}
              </h4>
              <div className="space-y-2">
                {summaryStats.recentReviews.slice(0, 2).map((review, index) => {
                  const text = review?.text || review?.reviewText || ""
                  const truncatedText =
                    text.length > 150 ? text.substring(0, 150) + "..." : text
                  const author =
                    review?.authorAttribution?.displayName ||
                    review?.author?.name ||
                    tGuest

                  return (
                    <div
                      key={index}
                      className="text-sm text-zinc-600 dark:text-zinc-400 italic"
                    >
                      "{truncatedText}"
                      <span className="ml-2 font-normal not-italic">
                        - {author}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
