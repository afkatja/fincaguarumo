"use client"
import { memo } from "react"
import { Dialog } from "@/components/ui/dialog"

import { useDialog } from "../../app/providers/DialogProvider"
import { getInternationalizedValue } from "../../lib/utils"
import BookingDialogContent from "@/components/booking/BookingDialogContent"
import BookingDialogTrigger from "./BookingDialogTrigger"
import { BookingType } from "../../types"
import { bookingEventBus } from "@/app/providers/BookingEventBus"

const BookingDialog = ({
  bookingType,
  dialogOptions,
  dialogId,
  locale,
  hideTrigger = false,
}: {
  bookingType?: BookingType
  dialogOptions: {
    title: string
    buttonText?: string
    buttonClassName?: string
    buttonDataId?: string
  }
  locale: string
  dialogId?: string
  hideTrigger?: boolean
}) => {
  const {
    dialogData,
    currentBookingType,
    isBookingDialogOpen,
    activeDialogId,
  } = useDialog()

  const handleOpenChange = (open: boolean) => {
    if (open) return

    const effectiveBookingType = bookingType ?? currentBookingType

    if (!effectiveBookingType) return

    bookingEventBus.emit({
      type: "DIALOG_CLOSE_REQUESTED",
      payload: {
        bookingType: effectiveBookingType,
        source: "page",
      },
    })
  }

  const buttonText =
    dialogOptions.buttonText ??
    getInternationalizedValue(dialogData?.cta, locale, "Reserve")

  return (
    <Dialog
      open={isBookingDialogOpen && activeDialogId === dialogId}
      onOpenChange={handleOpenChange}
      key={dialogId}
    >
      {!hideTrigger && (
        <BookingDialogTrigger
          bookingType={bookingType ?? currentBookingType ?? "villa"}
          buttonText={buttonText}
          className={dialogOptions.buttonClassName}
          dataId={dialogOptions.buttonDataId}
          dialogId={dialogId}
        />
      )}
      <BookingDialogContent title={dialogOptions.title} locale={locale} />
    </Dialog>
  )
}

export default memo(BookingDialog)
