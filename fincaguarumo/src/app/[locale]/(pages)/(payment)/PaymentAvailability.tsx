import fetchAvailability from "@/lib/availability"

// Note: For payment, we need to create the checkout session on the server.
// We'll use a simple server action or API route approach.
// The server component fetches the clientSecret and passes it to the Payment client component.

import type { Metadata } from "next"
import BookingCalendarIsland from "../BookingCalendarIsland"

// For payment, we'll create a simple server component that
// renders the Payment component with a clientSecret prop.
// The clientSecret can be obtained via a server-side fetch.

interface PaymentAvailabilityProps {
  customerDetails: {
    name: string
    email: string
    phoneNumber: string
  }
  bookingType: "villa" | "tour"
  selectedDates: { checkIn?: Date; checkOut?: Date } // for villa
  locale: string
  error?: string
  onLoadingChange?: (loading: boolean) => void
}

/**
 * Server Component for the payment availability island.
 * 
 * This server component handles the creation of the Stripe checkout session
 * on the server and passes the clientSecret to the client-side Payment component.
 * 
 * By fetching the clientSecret on the server, we avoid exposing the
 * session creation logic to the client and reduce the client bundle size.
 */
export default function PaymentAvailability({
  customerDetails,
  bookingType,
  selectedDates,
  locale,
  error,
  onLoadingChange,
}: PaymentAvailabilityProps) {
  // In a real implementation, this would call an API route or server action
  // to create the Stripe checkout session and return the clientSecret.
  // For now, we'll use a placeholder approach.

  // TODO: Implement actual server-side checkout session creation
  // const clientSecret = await createStripeCheckoutSession({ ... })

  // For now, render the Payment component without a clientSecret
  // The Payment component will fall back to fetching from /api/create-checkout-session
  return null // Placeholder - will be replaced with actual implementation
}