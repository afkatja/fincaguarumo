import React, { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import DatePicker from "./DatePicker"

interface BookingCalendarProps {
  onSelectDate: (date: Date, type: string) => void
  labels: { checkinDate: string; checkoutDate: string }
  selectedDates: { checkIn?: Date; checkOut?: Date }
  error?: string
  onLoadingChange?: (loading: boolean) => void
  onBlockedDatesChange?: (dates: (Date | string)[]) => void
  blockedDates?: (Date | string)[]
  checkoutBlockedDates?: (Date | string)[]
}

const BookingCalendar = ({
  onSelectDate,
  labels: { checkinDate, checkoutDate } = {
    checkinDate: "Check-in date",
    checkoutDate: "Check-out date",
  },
  selectedDates,
  error,
  onLoadingChange,
  blockedDates,
  checkoutBlockedDates,
  onBlockedDatesChange,
}: BookingCalendarProps) => {
  const t = useTranslations("booking")
  const [loading, setLoading] = useState(false)
  const [activePopover, setActivePopover] = useState<string | null>(null)
  const [localBlockedDates, setLocalBlockedDates] = useState<(Date | string)[]>(
    blockedDates ?? [],
  )
  const [localCheckoutBlockedDates, setLocalCheckoutBlockedDates] = useState<
    (Date | string)[]
  >(checkoutBlockedDates ?? [])
  const [fetchAttempted, setFetchAttempted] = useState(false)

  // Update parent component when loading state changes
  useEffect(() => {
    if (onLoadingChange) {
      onLoadingChange(loading)
    }
  }, [loading, onLoadingChange])

  // Update parent component when blocked dates change
  useEffect(() => {
    if (onBlockedDatesChange) {
      onBlockedDatesChange(localBlockedDates)
    }
  }, [localBlockedDates, onBlockedDatesChange])

  useEffect(() => {
    if (localBlockedDates.length || fetchAttempted) return
    setLoading(true)
    setFetchAttempted(true)

    const fetchData = async () => {
      try {
        const data = await fetch("/api/availability")
        const json = await data.json()

        if (!data.ok) {
          console.error("Error fetching availability:", json.error)
          setLocalBlockedDates([])
          setLocalCheckoutBlockedDates([])
          setLoading(false)
          return
        }

        // json.blockedDates is for the check-in picker;
        // json.checkoutBlockedDates allows checkout on a check-in date.
        setLocalBlockedDates(json.blockedDates || [])
        setLocalCheckoutBlockedDates(json.checkoutBlockedDates || [])
      } catch (error) {
        console.error("Error fetching availability:", error)
        setLocalBlockedDates([])
        setLocalCheckoutBlockedDates([])
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [localBlockedDates, fetchAttempted])

  // Use prop values if provided, otherwise use local state
  const effectiveBlockedDates = blockedDates ?? localBlockedDates
  const effectiveCheckoutBlockedDates =
    checkoutBlockedDates ?? localCheckoutBlockedDates

  return (
    <div data-testid="booking-calendar">
      <div className="space-y-2">
        {error && <div className="text-red-500 text-sm">{error}</div>}
      </div>
      <div className="md:grid md:grid-cols-2 gap-2">
        <DatePicker
          isOpen={activePopover === "check-in"}
          onClose={() => setActivePopover(null)}
          onOpen={() => setActivePopover("check-in")}
          onSelectDate={date => {
            onSelectDate(date, "check-in")
            setActivePopover(null)
          }}
          label={checkinDate}
          selectedDate={selectedDates.checkIn || undefined}
          disabledDates={effectiveBlockedDates}
          loading={loading}
          defaultMonth={selectedDates.checkIn || new Date()}
          triggerTestId="select-check-in"
        />

        <div className="md:ml-4 mt-4 md:mt-0">
          <DatePicker
            label={checkoutDate}
            selectedDate={selectedDates.checkOut || undefined}
            isOpen={activePopover === "check-out"}
            onClose={() => setActivePopover(null)}
            onOpen={() => setActivePopover("check-out")}
            onSelectDate={date => {
              onSelectDate(date, "check-out")
              setActivePopover(null)
            }}
            disabledDates={effectiveCheckoutBlockedDates}
            loading={loading}
            minDate={selectedDates.checkIn}
            defaultMonth={selectedDates.checkIn || new Date()}
            triggerTestId="select-check-out"
          />
        </div>
      </div>
    </div>
  )
}

export default BookingCalendar
export type { BookingCalendarProps }
