"use client"
import { useState, useRef, useEffect } from "react"
import {
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { RemoveScroll } from "react-remove-scroll"
import dynamic from "next/dynamic"
const ProgressiveBookingForm = dynamic(
  () => import("@/components/booking/ProgressiveBookingForm"),
)
import Payment from "../../app/[locale]/(pages)/(payment)/Payment"
import { useBookingCore } from "../../app/providers/BookingCoreProvider"
import { useDialog } from "../../app/providers/DialogProvider"
import {
  bookingEventBus,
  BookingEvent,
} from "../../app/providers/BookingEventBus"
import { createCheckoutSession } from "@/app/actions/checkout"
import type { SerializedBookingData } from "@/types"

interface BookingDialogContentProps {
  title?: string
  locale: string
}

const BookingDialogContent = ({
  title: titleProp,
  locale,
}: BookingDialogContentProps) => {
  const [paymentStep, setPaymentStep] = useState(false)
  const [clientSecret, setClientSecret] = useState<string | null>(null)
  const { state } = useBookingCore()
  const { blockedDates, checkoutBlockedDates } = state.data
  const scrollableRef = useRef<HTMLDivElement>(null)
  const { closeBookingDialog } = useDialog()

  useEffect(() => {
    const handleBookingEvent = (event: BookingEvent) => {
      if (event.type === "DIALOG_CLOSE_REQUESTED") {
        setPaymentStep(false)
        setClientSecret(null)
      }
    }

    const unsubscribe = bookingEventBus.subscribe(handleBookingEvent)
    return unsubscribe
  }, [])

  const title = state.data.bookingDetails.title || titleProp
  const description =
    state.data.bookingDetails.description ||
    "Please fill in your booking details below."

  const handleSubmit = async () => {
    try {
      const serialized: SerializedBookingData = {
        source: state.data.source === "page" ? "page" : null,
        customerDetails: state.data.customerDetails,
        bookingDetails: {
          type: state.data.bookingType!,
          title: state.data.bookingDetails.title,
          description: state.data.bookingDetails.description,
          duration: 1,
          location: state.data.bookingDetails.location,
          body: "",
          date: state.data.dates.date?.toISOString() ?? null,
          checkIn: state.data.dates.checkIn?.toISOString() ?? null,
          checkOut: state.data.dates.checkOut?.toISOString() ?? null,
          guests: state.data.guests,
          price: state.data.baseUnitPrice,
          basePrice: state.data.baseUnitPrice,
          totalPrice: state.data.totalPrice,
          currency: state.data.currency,
          geo: { lat: 0, lng: 0 },
        },
        pricingRules: state.data.pricingRules,
      }

      const { clientSecret, error } = await createCheckoutSession(serialized)
      if (error) {
        console.error("Checkout session error:", error)
        return
      }
      if (clientSecret) {
        setClientSecret(clientSecret)
        setPaymentStep(true)
      }
    } catch (error) {
      console.error("Checkout session error:", error)
    }
  }

  return (
    <DialogContent className="min-h-125 sm:max-w-125 dark:bg-linear-to-br dark:from-zinc-700 dark:to-sky-900">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <RemoveScroll shards={[scrollableRef]}>
        {!paymentStep ? (
          <ProgressiveBookingForm
            onCancel={() => {
              setPaymentStep(false)
              closeBookingDialog()
            }}
            locale={locale}
            onSubmit={handleSubmit}
            blockedDates={blockedDates}
            checkoutBlockedDates={checkoutBlockedDates}
          />
        ) : (
          <Payment clientSecret={clientSecret!} />
        )}
      </RemoveScroll>
    </DialogContent>
  )
}

export default BookingDialogContent
