import { TReview } from "@/types"
import GuestLikesSummary from "@/components/GuestLikesSummary"
import { LocationReviews } from "@/components/LocationReviews"

const ClientPage = async ({
  reviews,
  hasMore,
  nextPageToken,
  locationId,
}: {
  reviews: TReview[]
  hasMore: boolean
  nextPageToken?: string
  locationId?: string
}) => {
  return (
    <>
      <GuestLikesSummary reviews={reviews} />
      <LocationReviews
        reviews={reviews}
        initialCount={8}
        showMoreLink={true}
        mode="infinite"
        hasMore={hasMore}
        nextPageToken={nextPageToken}
        locationId={locationId}
        pageSize={8}
      />
    </>
  )
}

export default ClientPage
