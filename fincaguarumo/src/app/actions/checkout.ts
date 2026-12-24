"use server"

import { headers } from "next/headers"
import { createStripeCheckoutSession } from "@/lib/stripe"
import type { SerializedBookingData } from "@/types"

export async function createCheckoutSession(
  bookingData: SerializedBookingData,
): Promise<{ clientSecret?: string; error?: string }> {
  try {
    const headersList = await headers()
    const origin = headersList.get("origin") || "https://localhost:3000"

    const { clientSecret } = await createStripeCheckoutSession({
      data: bookingData,
      origin,
    })

    return { clientSecret }
  } catch (error) {
    console.error("Error creating checkout session:", error)
    return {
      error:
        error instanceof Error ? error.message : "Failed to create checkout session",
    }
  }
}
