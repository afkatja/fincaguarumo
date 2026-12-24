"use client"
import React, { Suspense, useEffect, useMemo, useRef, useState } from "react"
import { useStripe } from "@stripe/react-stripe-js"
import { useTranslations } from "next-intl"

import PagesLayout from "../pagesLayout"
import icons from "@/components/icons"
import Loading from "../loading"
import { useParams, useSearchParams } from "next/navigation"
import { createNavigation } from "next-intl/navigation"
import AddToCalendar from "@/components/AddToCalendar"
import { useBookingCore, clearCoreBookingDataFromLocalStorage } from "../../../providers/BookingCoreProvider"
import { parsePropertyDate } from "../../../../lib/dateUtils"

const { Success, Info, Error } = icons

enum Status {
  Complete = "complete",
  Success = "succeeded",
  PaymentError = "requires_payment_method",
  Error = "error",
  Processing = "processing",
}

export default function CompletePage() {
  const t = useTranslations("booking")
  const { usePathname, useRouter, redirect } = createNavigation()
  const pathname = usePathname()
  const router = useRouter()
  const { locale } = useParams()
  const searchParams = useSearchParams()

  const stripe = useStripe()

  const { state } = useBookingCore()

  // Booking data persisted in localStorage (may be stale after a Stripe redirect)
  const localBookingData: any = state.data || {
    title: "",
    description: "",
    location: "",
  }

  const [status, setStatus] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const confirmedSessionId = useRef<string | null>(null)

  const [paymentIntent, setPaymentIntent] = useState<
    Record<string, any> | null | undefined
  >(null)
  const [session, setSession] = useState<any>(null)

  // Authoritative booking data from the Stripe session metadata (what was actually paid).
  // Overrides localStorage once the session loads so the page shows the paid booking.
  const bookingData: any = useMemo(() => {
    const base = localBookingData
    if (!session?.metadata) return base
    const m = session.metadata
    return {
      ...base,
      bookingDetails: {
        title: m.title || "",
        description: m.description || "",
        location: m.location || "",
      },
      dates: {
        date: m.date ? parsePropertyDate(m.date) : null,
        checkIn: m.checkIn ? parsePropertyDate(m.checkIn) : null,
        checkOut: m.checkOut ? parsePropertyDate(m.checkOut) : null,
      },
      guests: Number(m.guests) || 1,
      customerDetails: {
        name: m.customerName || "",
        email: m.customerEmail || "",
        phoneNumber: m.customerPhone || "",
      },
    }
  }, [session?.metadata, localBookingData])

  const STATUS_CONTENT_MAP: Record<
    string,
    { text: string; iconColor: string; icon: React.ReactNode }
  > = {
    [Status.Success]: {
      text: t("paymentSuccess"),
      iconColor: "#30B130",
      icon: <Success fill="#30B130" className="mr-4" title="Success" />,
    },
    [Status.Complete]: {
      text: t("paymentSuccess"),
      iconColor: "#30B130",
      icon: <Success fill="#30B130" className="mr-4" title="Success" />,
    },
    [Status.PaymentError]: {
      text: t("paymentFailed"),
      iconColor: "#DF1B41",
      icon: <Error fill="#DF1B41" className="mr-4" title="Error" />,
    },
    [Status.Error]: {
      text: t("paymentErrorMsg"),
      iconColor: "#DF1B41",
      icon: <Error fill="#DF1B41" className="mr-4" title="Error" />,
    },
    [Status.Processing]: {
      text: t("paymentProcessing"),
      iconColor: "#6D6E78",
      icon: <Info fill="#6D6E78" className="mr-4" />,
    },
  }

  useEffect(() => {
    const clientSecret = searchParams.get("payment_intent_client_secret")
    const sessionId = searchParams.get("session_id")

    // If neither parameter is present, we can't fetch payment data
    if (!clientSecret && !sessionId) {
      setIsLoading(false)
      return
    }

    // Handle payment intent with client secret (requires Stripe)
    if (clientSecret && stripe && !paymentIntent) {
      const fetchData = async () => {
        try {
          const { paymentIntent: intent } =
            await stripe.retrievePaymentIntent(clientSecret)
          if (!intent) return
          setPaymentIntent(intent)
          setStatus(intent?.status)
          setIsLoading(false)
        } catch (error) {
          console.error("Error retrieving payment intent:", error)
          setIsLoading(false)
          setStatus(Status.Error)
        }
      }
      fetchData()
    }

    // Handle session-based payment (doesn't require Stripe)
    else if (sessionId && !session) {
      const fetchSessionStatus = async () => {
        try {
          const response = await fetch(
            `/api/session-status?session_id=${sessionId}`,
          )
          if (!response.ok) {
            console.error("Failed to fetch session status")
            setIsLoading(false)
            return
          }
          const data = await response.json()

          setSession(data.session)
          setStatus(data.session?.status)
          setIsLoading(false)
        } catch (error) {
          console.error("Error fetching session status:", error)
          setIsLoading(false)
        }
      }
      fetchSessionStatus()
    }

    // If we have a client secret but stripe isn't loaded yet, keep loading
    else if (clientSecret && !stripe) {
      // Stripe is still loading, keep isLoading true
      return
    }
  }, [searchParams, stripe, paymentIntent, session])

  // Stripe metadata is the single source of truth for what was actually paid.
  // Once a successful session is loaded, clear the stale localStorage booking data
  // for privacy (it is only needed as a pre-redirect fallback).
  useEffect(() => {
    const isSuccessful = status === Status.Success || status === Status.Complete
    if (isSuccessful && session) {
      clearCoreBookingDataFromLocalStorage()
    }
  }, [session, status])

  // Persist the booking once a successful Stripe session is confirmed.
  // The Stripe webhook is the canonical path, but this guarantees the
  // booking is saved and the confirmation email is sent even when the
  // webhook endpoint is not registered in the Stripe Dashboard.
  useEffect(() => {
    const isSuccessful = status === Status.Success || status === Status.Complete
    if (
      isSuccessful &&
      session &&
      confirmedSessionId.current !== session.id
    ) {
      confirmedSessionId.current = session.id
      fetch("/api/booking/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: session.id }),
      })
        .then(async (res) => {
          const data = await res.json()
          if (!res.ok) {
            console.error("Booking confirmation failed:", data)
          } else {
            console.log("Booking confirmed:", data)
          }
        })
        .catch((err) => {
          console.error("Failed to confirm booking:", err)
        })
    }
  }, [session, status])

  useEffect(() => {
    const clientSecret = searchParams.get("payment_intent_client_secret")
    const sessionId = searchParams.get("session_id")

    // Check if this is a reload scenario:
    // - No payment parameters in URL
    // - No booking data available
    // - Payment success flag already set from previous visit
    const isReload = sessionStorage.getItem("payment-success-loaded") === "true"
    const hasPaymentParams = clientSecret || sessionId
    const hasBookingData = state.data && Object.keys(state.data).length > 0

    if (isReload && !hasPaymentParams && !hasBookingData) {
      // This is definitely a reload with no data - redirect to home
      redirect({ href: "/", locale: (locale as string) ?? "en" })
      sessionStorage.removeItem("payment-success-loaded")
      return
    }

    if (!isReload && (hasPaymentParams || hasBookingData)) {
      // First successful visit with data - set the flag
      sessionStorage.setItem("payment-success-loaded", "true")
    }

    // Clear state if we're not on the payment success page
    if (pathname !== `/payment-success`) {
      setSession(null)
      setStatus(null)
      setPaymentIntent(null)
    }
  }, [router, locale, pathname, searchParams, state.data, redirect])

  const getBookingTitle = () => {
    return bookingData.bookingDetails?.title || "Villa Bruno Stay"
  }

  const getBookingLocation = () => {
    return bookingData.bookingDetails?.location || "Finca Guarumo"
  }

  const getBookingDescription = () => {
    return bookingData.bookingDetails?.description || ""
  }

  return (
    <Suspense fallback={<Loading className="absolute" />}>
      {isLoading ? (
        <Loading className="absolute" />
      ) : (
        <PagesLayout
          pageName="paymentComplete"
          title={
            status
              ? t("dearCustomer", {
                  name: bookingData.customerDetails?.name,
                  status: STATUS_CONTENT_MAP[status]?.text,
                })
              : t("processingPayment")
          }
          subtitle={
            status
              ? t("paidAmount", {
                  amount:
                    (paymentIntent?.amount ||
                      (session?.amount_total as number)) / 100,
                  title: getBookingTitle(),
                  location: getBookingLocation(),
                })
              : ""
          }
          description={getBookingDescription()}
        >
          <div className="w-11/12 mx-auto prose dark:prose-invert pb-8">
            <div className="flex">
              {status && (
                <div className="mt-6">{STATUS_CONTENT_MAP[status].icon}</div>
              )}
              {(status === Status.Success || status == Status.Complete) && (
                <p>
                  {t("bookingConfirmed", {
                    title: getBookingTitle(),
                    guests: bookingData.guests,
                    date: new Date(
                      bookingData.dates?.checkIn ?? bookingData.dates?.date,
                    ).toLocaleDateString(locale, {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    }),
                    email: bookingData.customerDetails?.email,
                  })}
                </p>
              )}
              {status === Status.PaymentError && (
                <p>{t("paymentNotSuccessful")}</p>
              )}
              {status === Status.Error && <p>{t("somethingWentWrong")}</p>}
            </div>

            <div className="mt-4">
              <AddToCalendar
                event={{
                  uid: paymentIntent?.id || session?.id,
                  source: "direct",
                  title: getBookingTitle(),
                  description: getBookingDescription(),
                  checkIn:
                    bookingData.dates?.checkIn ?? bookingData.dates?.date,
                  checkOut:
                    bookingData.dates?.checkOut ?? bookingData.dates?.date,
                  url:
                    typeof window !== "undefined" ? window.location.href : "",
                  location: getBookingLocation(),
                }}
              />
            </div>
          </div>
        </PagesLayout>
      )}
    </Suspense>
  )
}
