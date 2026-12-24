import Stripe from "stripe"
import { SerializedBookingData } from "../types"
import { calculateEffectivePrice } from "./pricingEngine"
import { calculateDuration } from "./dateUtils"

export const stripe = new Stripe(process.env.STRIPE_API_KEY ?? "")

export interface CreateCheckoutSessionInput {
  data: SerializedBookingData
  origin: string
}

export async function createStripeCheckoutSession({
  data,
  origin,
}: CreateCheckoutSessionInput): Promise<{ clientSecret: string }> {
  const { customerDetails, bookingDetails, pricingRules } = data

  const customer = await stripe.customers.create({
    name: customerDetails.name,
    email: customerDetails.email,
  })

  const baseUrl = origin.startsWith("http")
    ? origin
    : `https://${origin.replace("//", "")}`

  let finalPrice: number

  if (bookingDetails.type === "villa") {
    const villaPricingRules = pricingRules || []
    const checkInDate = bookingDetails.checkIn
      ? new Date(bookingDetails.checkIn)
      : undefined
    const checkOutDate = bookingDetails.checkOut
      ? new Date(bookingDetails.checkOut)
      : undefined

    const duration = calculateDuration(
      checkInDate || null,
      checkOutDate || null,
    )

    const result = calculateEffectivePrice({
      pricingRules: villaPricingRules,
      guests: bookingDetails.guests,
      duration,
      checkInDate,
      bookingType: "villa",
    })

    finalPrice = result.total
  } else {
    finalPrice = bookingDetails.totalPrice
  }

  const session = await stripe.checkout.sessions.create({
    ui_mode: "elements",
    customer: customer.id,
    line_items: [
      {
        price_data: {
          currency: bookingDetails.currency || "usd",
          product_data: {
            name: bookingDetails.title,
            description: bookingDetails.description,
          },
          unit_amount: Math.round(finalPrice * 100),
        },
        quantity: 1,
      },
    ],
    metadata: {
      customerName: customerDetails.name,
      customerEmail: customerDetails.email,
      customerPhone: customerDetails.phoneNumber,
      type: bookingDetails.type,
      date: bookingDetails.date,
      guests: String(bookingDetails.guests),
      price: String(bookingDetails.price),
      checkIn: bookingDetails.checkIn,
      checkOut: bookingDetails.checkOut,
      title: bookingDetails.title,
      location: bookingDetails.location,
      body: "",
      duration: String(bookingDetails.duration),
      description: bookingDetails.description,
      currency: bookingDetails.currency,
      totalPrice: String(bookingDetails.totalPrice),
      geo: JSON.stringify(bookingDetails.geo),
    },
    adaptive_pricing: {
      enabled: true,
    },
    currency: bookingDetails.currency || "usd",
    mode: "payment",
    return_url: `${baseUrl}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
  })

  if (!session.client_secret) {
    throw new Error("Failed to create checkout session: no client secret")
  }

  return { clientSecret: session.client_secret }
}
