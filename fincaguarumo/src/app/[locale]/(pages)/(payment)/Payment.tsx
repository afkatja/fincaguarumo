"use client"

import { useMemo } from "react"
import Image from "next/image"
import { loadStripe } from "@stripe/stripe-js"
import { CheckoutElementsProvider } from "@stripe/react-stripe-js/checkout"
import CheckoutForm from "./CheckoutForm"
import Loading from "../loading"

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ""

const stripePromise = loadStripe(publishableKey)

interface PaymentProps {
  clientSecret: string
}

const Payment = ({ clientSecret }: PaymentProps) => {
  const appearance = {
    theme: "stripe" as const,
    variables: {
      fontFamily: "Poppins, sans-serif",
      colorPrimary: "#034b35",
      colorBackground: "#d1d5dc",
      colorText: "#1e2939",
      colorTextSecondary: "#1e2939",
      iconColor: "#1e2939",
    },
    rules: {},
  }

  const options = useMemo(
    () => ({
      clientSecret,
      elementsOptions: { appearance },
      adaptivePricing: { allowed: true },
    }),
    [clientSecret],
  )

  if (!stripePromise)
    return (
      <div data-testid="booking-payment">
        <Loading className="absolute top-0" />
      </div>
    )

  return (
    <div data-testid="booking-payment">
      <CheckoutElementsProvider options={options} stripe={stripePromise}>
        <CheckoutForm />
      </CheckoutElementsProvider>
      <Image
        src="/images/stripe-badge.png"
        width={450}
        height={50}
        alt="stripe badge"
        className="w-full h-auto"
      />
    </div>
  )
}

export default Payment
