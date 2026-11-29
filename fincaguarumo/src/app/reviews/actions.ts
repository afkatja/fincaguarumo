"use server"

import { client } from "@/sanity/lib/client"
import { REVIEWS_QUERY } from "@/sanity/lib/queries"
import { fetchReviewsPage, starRatingToNumber } from "@/lib/gbp/client"
import { GBPReview } from "@/lib/gbp/client"
import { TReview } from "@/types"

function normalizeGBPReview(r: GBPReview): TReview {
  const id = r.name.split("/").pop() || ""
  return {
    id,
    authorAttribution: {
      displayName: r.reviewer.displayName,
      photoURI: r.reviewer.profilePhotoUrl || "",
    },
    publishTime: new Date(r.createTime),
    rating: starRatingToNumber(r.starRating),
    text: r.comment,
    author: {
      displayName: r.reviewer.displayName,
      photoURI: r.reviewer.profilePhotoUrl || "",
    },
    date: r.createTime,
    reviewText: r.comment,
    platform: "google",
    photoUrl: r.reviewer.profilePhotoUrl,
  }
}

function normalizeSanityReview(r: {
  _id?: string
  platform?: string
  author?: string | { name?: string; photoURI?: string } | null
  rating?: number
  date?: string
  reviewText?: string
  photoUrl?: string
}): TReview {
  const authorName =
    typeof r.author === "string" ? r.author : r.author?.name || "Guest"
  return {
    id: r._id,
    authorAttribution: {
      displayName: authorName,
      photoURI: r.photoUrl || "",
    },
    publishTime: r.date ? new Date(r.date) : undefined,
    rating: r.rating,
    text: r.reviewText,
    author: {
      name: authorName,
      photoURI: r.photoUrl || "",
    },
    date: r.date,
    reviewText: r.reviewText,
    platform: (r.platform ?? "google") as TReview["platform"],
    photoUrl: r.photoUrl,
  }
}

function computeAverageRating(reviews: TReview[]): number {
  if (!reviews.length) return 0
  const valid = reviews.filter(r => (r.rating || 0) > 0)
  if (!valid.length) return 0
  const sum = valid.reduce((acc, r) => acc + (r.rating || 0), 0)
  return Math.round((sum / valid.length) * 10) / 10
}

export type ReviewsData = {
  reviews: TReview[]
  nextPageToken?: string
  hasMore: boolean
  totalReviews: number
  averageRating: number
}

export async function loadInitialReviews({
  locationId,
  pageSize = 8,
}: {
  locationId?: string
  pageSize?: number
}): Promise<ReviewsData> {
  let gbp: { reviews: GBPReview[]; nextPageToken?: string } = {
    reviews: [],
    nextPageToken: undefined,
  }
  if (locationId) {
    gbp = await fetchReviewsPage(locationId, pageSize, undefined, false)
  }

  const gbpReviews = (gbp.reviews || []).map(normalizeGBPReview)

  const sanityData =
    await client.fetch<Record<string, unknown>[]>(REVIEWS_QUERY)
  const sanityReviews = (sanityData || []).map(normalizeSanityReview)

  const combined = [...sanityReviews, ...gbpReviews].sort((a, b) => {
    const da = a.date || a.publishTime?.toISOString() || ""
    const db = b.date || b.publishTime?.toISOString() || ""
    return db.localeCompare(da)
  })

  return {
    reviews: combined,
    nextPageToken: gbp.nextPageToken,
    hasMore: !!gbp.nextPageToken,
    totalReviews: combined.length,
    averageRating: computeAverageRating(combined),
  }
}

export async function loadMoreReviews({
  pageToken,
  pageSize = 50,
}: {
  pageToken?: string
  pageSize?: number
}): Promise<{ reviews: TReview[]; nextPageToken?: string }> {
  const locationId = process.env.NEXT_PUBLIC_GBP_LOCATION_ID
  if (!locationId) return { reviews: [], nextPageToken: undefined }
  const data = await fetchReviewsPage(locationId, pageSize, pageToken, false)
  return {
    reviews: (data.reviews || []).map(normalizeGBPReview),
    nextPageToken: data.nextPageToken,
  }
}
