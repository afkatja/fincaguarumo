"use client"

import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogTitle,
} from "@/components/ui/dialog"
import { BOOKING_TYPE } from "@/types"
import { getLowestPrice } from "@/lib/pricingEngine"
import BookingDialog from "../../../../components/booking/BookingDialog"
import { useBookingCore } from "../../../providers/BookingCoreProvider"
import { cn } from "@/lib/utils"
import type { AccommodationContent } from "./page"
import { BookingOptions } from "@/components/BookingOptions"

interface BookingFooterIslandProps {
  content: AccommodationContent
  locale: string
  priceFromString: string
  tBookNow: string
  tBookOnOthers: string
  tBookVilla: string
  blockedDates?: (Date | string)[]
  checkoutBlockedDates?: (Date | string)[]
}

export default function BookingFooterIsland({
  content,
  locale,
  priceFromString,
  tBookNow,
  tBookOnOthers,
  tBookVilla,
  blockedDates,
  checkoutBlockedDates,
}: BookingFooterIslandProps) {
  const {
    setBookingType,
    setBasicDetails,
    setBlockedDates,
    setCheckoutBlockedDates,
  } = useBookingCore()

  useEffect(() => {
    setBookingType(BOOKING_TYPE.villa)
    setBasicDetails({
      title: content.title,
      description: content.description,
      location: content.location?.address || "Finca Guarumo",
    })
  }, [content])

  useEffect(() => {
    if (blockedDates) {
      setBlockedDates(blockedDates)
    }
  }, [blockedDates, setBlockedDates])

  useEffect(() => {
    if (checkoutBlockedDates) {
      setCheckoutBlockedDates(checkoutBlockedDates)
    }
  }, [checkoutBlockedDates, setCheckoutBlockedDates])

  if (!content.pricingRules || !content.pricingRules.length) return null
  if (!content?.showBookingDialog) return null

  const lowestPrice = getLowestPrice(content.pricingRules)

  return (
    <footer className="pt-4 pb-6 sticky bottom-0 bg-gradient-dark shadow-sm z-50">
      <div className="w-11/12 mx-auto">
        <p
          className={cn(
            "font-bold text-center mb-4 transition-opacity",
            !lowestPrice && "opacity-0",
          )}
        >
          {priceFromString}
        </p>
        <div className="flex items-center justify-center gap-4 px-6 md:px-0">
          <BookingDialog
            bookingType={BOOKING_TYPE.villa}
            dialogOptions={{
              buttonText: tBookNow,
              title: tBookNow,
              buttonDataId: "booking-button-villa",
            }}
            locale={locale}
            dialogId="villa-bruno"
          />
          {content?.showBookingOptions && (
            <Dialog>
              <DialogTrigger asChild>
                <Button
                  size="lg"
                  variant="outline"
                  name="book-on-others-button"
                >
                  {tBookOnOthers}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-125 md:max-w-175 md:w-175">
                <DialogTitle>{tBookVilla}</DialogTitle>
                <div className="mt-8">
                  <BookingOptions
                    locale={locale}
                    expediaPropertyId={
                      process.env.NEXT_PUBLIC_EXPEDIA_PROPERTY_ID || ""
                    }
                  />
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>
    </footer>
  )
}
