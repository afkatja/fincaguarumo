import { NextResponse } from "next/server"
import { MailerSend, EmailParams, Sender, Recipient } from "mailersend"
import { formatForEmail, calculateDuration } from "./dateUtils"
import { BOOKING_TYPE, BookingData } from "../types"
import { calculateEffectivePrice, PricingRule } from "./pricingEngine"

const mailerSend = new MailerSend({
  apiKey: process.env.MAILERSEND_TOKEN || "",
})

/**
 * Safely format a date for email display, returning "TBD" for invalid or null dates
 */
const safeFormatForEmail = (date: Date | null): string => {
  if (!date || isNaN(date.getTime())) {
    return "TBD"
  }
  return formatForEmail(date)
}

/**
 * Resolve the currency used for email formatting.
 * Defaults to USD and normalizes to uppercase. Falls back to USD for anything
 * that isn't a 3-letter ISO 4217 code so Intl.NumberFormat never throws a
 * RangeError on an unsupported/invalid currency.
 */
export function resolveCurrency(currency: string | undefined): string {
  if (!currency) return "USD"
  const normalized = currency.toUpperCase()
  return /^[A-Z]{3}$/.test(normalized) ? normalized : "USD"
}

/**
 * Compute the total price to display in the confirmation email.
 *
 * Priority:
 * 1. The amount actually charged (bookingDetails.totalPrice) — source of truth.
 * 2. A pricing-engine computation when we know the guest count. The pricing
 *    engine falls back to a default base price when no rules exist, so this
 *    never silently returns 0 for a real booking with guests.
 * 3. Zero only when there is genuinely no data to work with.
 *
 * The result is always rounded to 2 decimal places (currency minor unit).
 */
export function computeTotalPrice({
  bookingDetails,
  pricingRules,
}: {
  bookingDetails: BookingData["bookingDetails"]
  pricingRules: PricingRule[]
}): number {
  if (
    typeof bookingDetails.totalPrice === "number" &&
    Number.isFinite(bookingDetails.totalPrice) &&
    bookingDetails.totalPrice > 0
  ) {
    return Math.round(bookingDetails.totalPrice * 100) / 100
  }

  if (
    typeof bookingDetails.guests === "number" &&
    Number.isFinite(bookingDetails.guests) &&
    bookingDetails.guests > 0
  ) {
    const duration =
      bookingDetails.type === BOOKING_TYPE.tour
        ? 1
        : calculateDuration(bookingDetails.checkIn, bookingDetails.checkOut)

    const result = calculateEffectivePrice({
      pricingRules,
      guests: bookingDetails.guests,
      duration,
      checkInDate: bookingDetails.checkIn || bookingDetails.date,
      bookingType: bookingDetails.type,
    })

    return Math.round(result.total * 100) / 100
  }

  return 0
}

/**
 * Format a numeric amount as a localized currency string for email display.
 */
export function formatTotalPrice(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

export async function sendConfirmationEmail({
  customerDetails,
  bookingDetails,
  pricingRules,
}: BookingData): Promise<{ success: boolean; error?: string }> {
  if (!customerDetails || !bookingDetails) {
    throw new Error("Missing customer or booking details")
  }

  const currency = resolveCurrency(bookingDetails.currency)
  const rawTotalPrice = computeTotalPrice({ bookingDetails, pricingRules })
  const displayTotalPrice = formatTotalPrice(rawTotalPrice, currency)

  const phoneNumber = customerDetails.phoneNumber

  try {
    const getBookingType = () => {
      return bookingDetails.type === BOOKING_TYPE.villa ? "Villa" : "Tour"
    }

    const getBookingDetails = () => {
      const commonDetails = `
        <li>Number of Guests: ${bookingDetails.guests}</li>
        <li>Total Amount: ${displayTotalPrice}</li>
      `

      if (bookingDetails.type === BOOKING_TYPE.villa) {
        return `
        <li>Check-in: ${safeFormatForEmail(bookingDetails.checkIn)}</li>
        <li>Check-out: ${safeFormatForEmail(bookingDetails.checkOut)}</li>
        ${commonDetails}
        `
      } else {
        return `
          <li>Tour: ${bookingDetails.title}</li>
          <li>Location: ${bookingDetails.location}</li>
          <li>Date: ${safeFormatForEmail(bookingDetails.date)}</li>
          ${commonDetails}
          `
      }
    }

    const customerMsg = {
      to: customerDetails.email,
      from: {
        email: process.env.MAILERSEND_FROM_EMAIL!,
        name: "Finca Guarumo",
      },
      subject:
        bookingDetails.type === BOOKING_TYPE.villa
          ? "Your reservation at Villa Bruno is confirmed!"
          : `Your Finca Guarumo ${getBookingType()} Booking Confirmation`,
      text: `Dear ${customerDetails.name},

            Thank you for booking your ${getBookingType().toLowerCase()} with Finca Guarumo!

            Booking Details:
            ${
              bookingDetails.type === BOOKING_TYPE.villa
                ? `- Check-in: ${safeFormatForEmail(bookingDetails.checkIn)}
                  - Check-out: ${safeFormatForEmail(bookingDetails.checkOut)}`
                : `- Tour: ${bookingDetails.title}
            - Location: ${bookingDetails.location}`
            }
            - Date: ${safeFormatForEmail(bookingDetails.date)}
            - Number of Guests: ${bookingDetails.guests}
            - Total Amount: ${displayTotalPrice}

            We look forward to welcoming you!

            Best regards,
            Finca Guarumo Team`,
      html: `
        <h1>${getBookingType()} Booking Confirmation</h1>
        <p>Dear ${customerDetails.name},</p>
        <p>Thank you for booking your ${getBookingType().toLowerCase()} with Finca Guarumo!</p>
        <h2>Booking Details:</h2>
        <ul>
          ${getBookingDetails()}
        </ul>
        <p>We look forward to welcoming you!</p>
        <p>Best regards,<br>Finca Guarumo Team</p>
      `,
    }

    const adminMsg = {
      to: process.env.CONTACT_EMAIL!,
      from: {
        email: process.env.MAILERSEND_FROM_EMAIL!,
        name: "Finca Guarumo Booking System",
      },
      subject: `New ${getBookingType()} Booking Received`,
      text: `New ${getBookingType().toLowerCase()} booking received:

            Customer Details:
            - Name: ${customerDetails.name}
            - Email: ${customerDetails.email}
            - Phone: ${phoneNumber}

            Booking Details:
            ${
              bookingDetails.type === BOOKING_TYPE.villa
                ? `- Check-in: ${safeFormatForEmail(bookingDetails.checkIn)}
              - Check-out: ${safeFormatForEmail(bookingDetails.checkOut)}`
                : `- Tour: ${bookingDetails.title}
              - Location: ${bookingDetails.location}
              - Date: ${safeFormatForEmail(bookingDetails.date)}`
            }
              - Number of Guests: ${bookingDetails.guests}
              - Total Amount: ${displayTotalPrice}`,
      html: `
              <h1>New ${getBookingType()} Booking Received</h1>
              <h2>Customer Details:</h2>
              <ul>
                <li>Name: ${customerDetails.name}</li>
                <li>Email: ${customerDetails.email}</li>
                <li>Phone: ${phoneNumber}</li>
              </ul>
              <h2>Booking Details:</h2>
              <ul>
                ${getBookingDetails()}
              </ul>
            `,
    }

    const customerEmailConfig = new EmailParams(customerMsg)
      .setFrom(new Sender(process.env.MAILERSEND_FROM_EMAIL!, "Finca Guarumo"))
      .setTo([new Recipient(customerDetails.email, customerDetails.name)])
      .setSubject(`Your Finca Guarumo ${getBookingType()} Booking Confirmation`)
      .setTemplateId(
        bookingDetails.type === BOOKING_TYPE.villa
          ? "z3m5jgry77m4dpyo"
          : "zr6ke4ne3234on12",
      )
      .setPersonalization([
        {
          email: customerDetails.email!,
          data: {
            account_name: "Finca Guarumo",
            account_slogan: "Forest of birds",
            account_website: "https://fincaguarumo.com",
            account_email: process.env.MAILERSEND_FROM_EMAIL!,
            account_phone: process.env.CONTACT_PHONE!,
            account_address: "Calle La Balsa, Puerto Jimenez, Costa Rica",
            account_logo: "https://fincaguarumo.com/logo.jpg",
            account_logo_single: "https://fincaguarumo.com/logo-single.png",
            name: customerDetails.name,
            total_price: `${displayTotalPrice}`,
            guests_number: bookingDetails.guests,
            support_email: process.env.CONTACT_EMAIL!,
            ...(bookingDetails.type === BOOKING_TYPE.villa
              ? {
                  checkin: bookingDetails.checkIn,
                  checkout: bookingDetails.checkOut,
                }
              : {
                  tour_name: bookingDetails.title,
                  location: bookingDetails.location,
                  date: bookingDetails.date,
                }),
          },
        },
      ])
    // .setText(customerMsg.text)
    // .setHtml(customerMsg.html)

    const adminEmailConfig = new EmailParams()
      .setFrom(
        new Sender(
          process.env.MAILERSEND_FROM_EMAIL!,
          "Finca Guarumo Booking System",
        ),
      )
      .setTo([new Recipient(process.env.CONTACT_EMAIL!, "Finca Guarumo")])
      .setSubject(`New ${getBookingType()} Booking Received`)
      .setText(adminMsg.text)
      .setHtml(adminMsg.html)

    // Validate required environment variables
    if (!process.env.MAILERSEND_TOKEN) {
      throw new Error("MAILERSEND_TOKEN is not configured")
    }
    if (!process.env.MAILERSEND_FROM_EMAIL) {
      throw new Error("MAILERSEND_FROM_EMAIL is not configured")
    }
    if (!process.env.CONTACT_EMAIL) {
      throw new Error("CONTACT_EMAIL is not configured")
    }

    try {
      await Promise.all([
        mailerSend.email.send(customerEmailConfig),
        mailerSend.email.send(adminEmailConfig),
      ])
    } catch (error: any) {
      console.error("Detailed MAILERSEND Error:", {
        error,
      })
      throw error
    }

    return { success: true }
  } catch (error: any) {
    console.error("MAILERSEND Error:", error, {
      error,
    })
    return {
      success: false,
      error: error.response?.body || error.message || "Failed to send email",
    }
  }
}
