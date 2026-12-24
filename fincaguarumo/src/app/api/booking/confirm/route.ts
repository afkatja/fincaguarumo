import { NextRequest, NextResponse } from "next/server"
import Stripe from "stripe"
import { processCompletedBooking } from "../../stripe-webhook/processBooking"
import { extractBookingDetails, type CustomerDetails } from "../../stripe-webhook/bookingHandlers"

const stripe = new Stripe(process.env.STRIPE_API_KEY ?? "")

export async function POST(request: NextRequest) {
  try {
    const { session_id } = await request.json()
    if (!session_id) {
      return NextResponse.json(
        { error: "Missing session_id" },
        { status: 400 },
      )
    }

    const session = await stripe.checkout.sessions.retrieve(session_id)
    if (session.payment_status !== "paid" || session.status !== "complete") {
      return NextResponse.json(
        { error: "Checkout session not completed" },
        { status: 400 },
      )
    }

    const id = session.id
    const { metadata } = session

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

    return NextResponse.json({
      received: true,
      sessionId: id,
      successOperations,
      failedOperations,
    })
  } catch (error: any) {
    console.error("Error confirming booking:", error.message)
    return NextResponse.json(
      { error: "Handler error", details: error.message },
      { status: 500 },
    )
  }
}
