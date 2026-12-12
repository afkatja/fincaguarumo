import { NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"
import { extractBookingDetails, type CustomerDetails } from "./bookingHandlers"
import { processCompletedBooking } from "./processBooking"
import { sendErrorEmail } from "@/lib/sendErrorEmail"

export const runtime = "nodejs"

export async function POST(request: NextRequest) {
  console.log("WEBHOOK RECEIVED - START")

  if (!process.env.STRIPE_API_KEY) {
    console.error("ERROR: Stripe API key not configured")
    return NextResponse.json(
      { error: "Stripe API key not configured" },
      { status: 500 },
    )
  }
  if (
    !process.env.STRIPE_WEBHOOK_SECRET &&
    !process.env.STRIPE_WEBHOOK_SECRET_LOCAL
  ) {
    return NextResponse.json(
      { error: "Stripe Webhook secret not configured" },
      { status: 500 },
    )
  }
  const stripeInstance = new Stripe(process.env.STRIPE_API_KEY)
  console.log({ env: process.env.NODE_ENV })

  const endpointSecret =
    process.env.NODE_ENV === "development"
      ? process.env.STRIPE_WEBHOOK_SECRET_LOCAL
      : process.env.STRIPE_WEBHOOK_SECRET

  console.log("WEBHOOK secret check:", {
    nodeEnv: process.env.NODE_ENV,
    usingLocalSecret: process.env.NODE_ENV === "development",
    hasEndpointSecret: !!endpointSecret,
  })

  // Read the raw request body exactly as Stripe sent it.
  // Must use request.text() — do not parse as JSON first.
  const body = await request.text()
  if (!endpointSecret) {
    console.error("Stripe webhook secret is not set.")
    return NextResponse.json(
      { error: "Webhook secret is not configured" },
      { status: 500 },
    )
  }

  // Get the signature sent by Stripe
  const signature = request.headers.get("stripe-signature") as string
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 })
  }
  let event: Stripe.Event
  try {
    event = stripeInstance.webhooks.constructEvent(
      body,
      signature,
      endpointSecret,
    )
  } catch (err: any) {
    console.error(`⚠️  Webhook signature verification failed.`, err.message)
    return NextResponse.json(
      { error: "Webhook failed", details: err.message },
      { status: 400 },
    )
  }

  try {
    // Handle the event
    switch (event.type) {
      case "checkout.session.completed": {
        const { id, metadata } = event.data.object
        console.log(`Checkout session completed: ${id}`)

        // Extract booking details from metadata
        const customerDetails: CustomerDetails = {
          name: metadata?.customerName || "",
          email: metadata?.customerEmail || "",
          phoneNumber: metadata?.customerPhone || "",
        }

        const bookingDetails = extractBookingDetails(metadata)

        // Validate dates before proceeding
        // Tours use a single `date`; villas require checkIn + checkOut
        const isTour = bookingDetails.type === "tour"
        const dateValid = isTour
          ? bookingDetails.date && !isNaN(bookingDetails.date.getTime())
          : bookingDetails.checkIn &&
            !isNaN(bookingDetails.checkIn.getTime()) &&
            bookingDetails.checkOut &&
            !isNaN(bookingDetails.checkOut.getTime())

        if (!dateValid) {
          console.error("Invalid dates in booking details:", {
            type: bookingDetails.type,
            date: bookingDetails.date,
            checkIn: bookingDetails.checkIn,
            checkOut: bookingDetails.checkOut,
            dateValid,
            metadata: {
              date: metadata?.date,
              checkIn: metadata?.checkIn,
              checkOut: metadata?.checkOut,
            },
          })
          await sendErrorEmail({
            subject: "Invalid Dates in Booking Webhook",
            error: "Date parsing failed",
            details: `Session ID: ${id}, Customer: ${customerDetails.email}, Type: ${bookingDetails.type}, Invalid dates - Date: ${metadata?.date}, Check-in: ${metadata?.checkIn}, Check-out: ${metadata?.checkOut}`,
          })
          return NextResponse.json(
            { error: "Invalid booking dates" },
            { status: 400 },
          )
        }

        const { successOperations, failedOperations } =
          await processCompletedBooking({
            sessionId: id,
            customerDetails,
            bookingDetails,
          })

        console.log(
          `🎯 Webhook processing complete: ${successOperations.length} succeeded, ${failedOperations.length} failed`,
        )
        break
      }
      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session
        console.log(`Checkout session expired: ${session.id}`)

        // Extract booking metadata from expired session
        const { metadata } = session
        if (metadata?.checkIn && metadata?.checkOut) {
          console.log("Checkout session expired, no booking was created:", {
            sessionId: session.id,
            checkIn: metadata.checkIn,
            checkOut: metadata.checkOut,
          })
        }
        // Always return success for this event to prevent webhook retries
        return NextResponse.json({
          received: true,
          eventType: "checkout.session.expired",
        })
      }
      default:
        // Unexpected event type
        console.log(`Unhandled event type ${event.type}.`)
        return NextResponse.json({
          received: true,
          eventType: "unknown",
        })
    }
  } catch (error: any) {
    console.error("Error processing webhook event:", error.message)
    return NextResponse.json(
      { error: "Handler error", details: error.message },
      { status: 500 },
    )
  }
  // Return a 200 response to acknowledge receipt of the event
  return NextResponse.json({ received: true })
}
