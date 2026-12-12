import fetchAvailability from "@/lib/availability"
import BookingCalendarIsland from "./BookingCalendarIsland"

interface BookingCalendarAvailabilityProps {
  selectedDates: { checkIn?: Date; checkOut?: Date }
  onSelectDate: (date: Date, type: string) => void
  locale: string
  error?: string
  onLoadingChange?: (loading: boolean) => void
}

/**
 * Server Component for the booking calendar availability island.
 * 
 * This server component fetches availability on the server and passes
 * the blocked dates as props to the client-side BookingCalendarIsland component.
 * 
 * The BookingCalendarIsland client component then uses these props instead of
 * fetching its own data from /api/availability, enabling server-side data
 * fetching with client-side interactivity.
 * 
 * Usage: Import this component in a page or layout and pass the required props.
 * The server will fetch availability data and pass it down to the client island.
 */
export default function BookingCalendarAvailability({
  selectedDates,
  onSelectDate,
  locale,
  error,
  onLoadingChange,
}: BookingCalendarAvailabilityProps) {
  // Fetch availability on the server - this runs only on the server
  const { blockedDates, checkoutBlockedDates } = await fetchAvailability()

  return (
    <BookingCalendarIsland
      selectedDates={selectedDates}
      onSelectDate={onSelectDate}
      locale={locale}
      error={error}
      onLoadingChange={onLoadingChange}
      blockedDates={blockedDates as (Date | string)[]}
      checkoutBlockedDates={checkoutBlockedDates as (Date | string)[]}
    />
  )
}