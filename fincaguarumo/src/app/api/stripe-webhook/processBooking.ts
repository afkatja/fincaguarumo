import {
  sendBookingConfirmationEmail,
  saveBookingToSanity,
  saveBookingToSupabase,
  notifyPartialFailure,
  type CustomerDetails,
  type BookingDetails,
} from "./bookingHandlers"
import { executeWithIndividualRetries } from "@/lib/monitoring"
import { RETRY_CONFIG } from "@/lib/monitoring/config"
import { createSupabaseAdmin } from "@/lib/auth"

async function bookingAlreadyExists(sessionId: string): Promise<boolean> {
  try {
    const supabaseAdmin = createSupabaseAdmin()
    const { data } = await supabaseAdmin
      .from("bookings")
      .select("uid")
      .eq("uid", sessionId)
      .single()
    return !!data
  } catch {
    return false
  }
}

export async function processCompletedBooking({
  sessionId,
  customerDetails,
  bookingDetails,
}: {
  sessionId: string
  customerDetails: CustomerDetails
  bookingDetails: BookingDetails
}): Promise<{ successOperations: string[]; failedOperations: string[] }> {
  // Idempotency: if booking already exists in Supabase, skip processing
  // (handles duplicate webhook + confirm route calls for the same session)
  const alreadyExists = await bookingAlreadyExists(sessionId)
  if (alreadyExists) {
    console.log(`Booking ${sessionId} already processed, skipping`)
    return { successOperations: [], failedOperations: [] }
  }

  // Save to Supabase first (single call, not parallel, so we know if it's new)
  const supabaseResult = await saveBookingToSupabase(
    customerDetails,
    bookingDetails,
    sessionId,
  )

  // Only send email and save to Sanity if this is a new booking
  const skipEmail = supabaseResult.alreadyExisted

  const operations = [
    {
      name: "send-booking-to-sanity",
      fn: () => saveBookingToSanity(customerDetails, bookingDetails, sessionId),
      config: RETRY_CONFIG.sanity,
    },
  ]

  if (!skipEmail) {
    operations.unshift({
      name: "send-confirmation-email",
      fn: () => sendBookingConfirmationEmail(customerDetails, bookingDetails),
      config: RETRY_CONFIG.email,
    })
  }

  const results = await executeWithIndividualRetries(operations)

  const failedOperations: string[] = []
  const successOperations: string[] = []

  results.forEach(({ name, result }) => {
    if (result.success) {
      successOperations.push(name)
    } else {
      failedOperations.push(name)
    }
  })

  // Always include Supabase result in the summary
  if (supabaseResult.success) {
    successOperations.push("save-booking-to-supabase")
  } else {
    failedOperations.push("save-booking-to-supabase")
  }

  if (failedOperations.length > 0) {
    await notifyPartialFailure(
      sessionId,
      customerDetails,
      bookingDetails,
      failedOperations.map((op) =>
        op
          .replace(/-/g, " ")
          .replace(/\b\w/g, (l) => l.toUpperCase()),
      ),
    )
  }

  return { successOperations, failedOperations }
}
