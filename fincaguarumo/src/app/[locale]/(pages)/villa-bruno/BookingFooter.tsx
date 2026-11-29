"use client"
import { useEffect } from "react"
import { createCurrencyFormatter } from "@/lib/currency"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogTitle,
} from "@/components/ui/dialog"
import { BOOKING_TYPE } from "@/types"
import { getLowestPrice } from "@/lib/pricingEngine"
import BookingDialog from "../BookingDialog"
import { useBookingCore } from "../../../providers/BookingCoreProvider"
import { cn } from "@/lib/utils"
import type { AccommodationContent } from "./page"
import { BookingOptions } from "@/components/BookingOptions"

export default function BookingFooter({
  content,
  locale,
}: {
  content: AccommodationContent
  locale: string
}) {
  const { setBookingType, setBasicDetails } = useBookingCore()
  const t = useTranslations("booking")

  useEffect(() => {
    setBookingType(BOOKING_TYPE.villa)
    setBasicDetails({
      title: content.title,
      description: content.description,
      location: content.location?.address || "Finca Guarumo",
    })
  }, [content])

  if (!content.pricingRules || !content.pricingRules.length) return null
  if (!content?.showBookingDialog) return null

  const lowestPrice = getLowestPrice(content.pricingRules)
  const currency = createCurrencyFormatter({
    locale,
    currency: "USD",
    minimumFractionDigits: 0,
  })

  return (
    <footer className="pt-4 pb-6 sticky bottom-0 bg-gradient-dark shadow-sm z-50">
      <div className="w-11/12 mx-auto">
        <p
          className={cn(
            "font-bold text-center mb-4 transition-opacity",
            !lowestPrice && "opacity-0",
          )}
        >
          {t("priceFrom", {
            price: currency(lowestPrice),
            guests: 1,
            guestsLabel: t("person"),
          })}
        </p>
        <div className="flex items-center justify-center gap-4 px-6 md:px-0">
          <BookingDialog
            bookingType={BOOKING_TYPE.villa}
            dialogOptions={{
              buttonText: t("bookNow") || "Book now",
              title: t("bookNow") || "Book now",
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
                  {t("bookOnOthers") || "Book on other platforms"}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-125 md:max-w-175 md:w-175">
                <DialogTitle>
                  {t("bookVilla") || "Book your stay"}
                </DialogTitle>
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
