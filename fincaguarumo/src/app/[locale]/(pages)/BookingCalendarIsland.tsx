"use client"

import React from "react"
import BookingCalendar from "@/components/BookingCalendar"
import { useTranslations } from "next-intl"

interface BookingCalendarIslandProps {
  selectedDates: { checkIn?: Date; checkOut?: Date }
  onSelectDate: (date: Date, type: string) => void
  locale: string
  error?: string
  onLoadingChange?: (loading: boolean) => void
  blockedDates?: (Date | string)[]
  checkoutBlockedDates?: (Date | string)[]
  className?: string
}

/**
 * React Island for the booking calendar.
 * 
 * This client component receives availability data as props from a parent
 * server component, enabling server-side data fetching with client-side interactivity.
 * 
 * The parent server component should fetch availability using fetchAvailability()
 * and pass the blockedDates and checkoutBlockedDates as props to this component.
 * 
 * When blockedDates are provided, BookingCalendar uses them instead of fetching
 * its own data from /api/availability, enabling server-side data fetching.
 */
export const BookingCalendarIsland = ({
  selectedDates,
  onSelectDate,
  locale,
  error,
  onLoadingChange,
  blockedDates,
  checkoutBlockedDates,
  className,
}: BookingCalendarIslandProps) => {
  const t = useTranslations("booking")

  // Use prop values if provided, otherwise fall back to empty arrays
  // This allows the parent server component to pass pre-fetched data
  const effectiveBlockedDates = blockedDates ?? []
  const effectiveCheckoutBlockedDates = checkoutBlockedDates ?? []

  return (
    <BookingCalendar
      onSelectDate={onSelectDate}
      labels={{
        checkinDate: t("checkinDate", { defaultValue: "Check-in date" }),
        checkoutDate: t("checkoutDate", { defaultValue: "Check-out date" }),
      }}
      selectedDates={selectedDates}
      error={error}
      onLoadingChange={onLoadingChange}
      blockedDates={effectiveBlockedDates}
      checkoutBlockedDates={effectiveCheckoutBlockedDates}
      className={className}
    />
  )
}