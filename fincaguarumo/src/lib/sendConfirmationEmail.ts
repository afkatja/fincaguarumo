import { NextResponse } from "next/server"
import { MailerSend, EmailParams, Sender, Recipient } from "mailersend"
import { formatForEmail, calculateDuration } from "./dateUtils"
import { BOOKING_TYPE, BookingData } from "../types"
import { calculateEffectivePrice } from "./pricingEngine"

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

export async function sendConfirmationEmail({
  customerDetails,
  bookingDetails,
  pricingRules,
}: BookingData): Promise<{ success: boolean; error?: string }> {
  if (!customerDetails || !bookingDetails) {
    throw new Error("Missing customer or booking details")
  }

  // Use pricing engine for consistent calculations, fallback to 0 if missing data
  const rawTotalPrice =
    bookingDetails.totalPrice ||
    (bookingDetails.basePrice && bookingDetails.guests && pricingRules
      ? (() => {
          const duration =
            bookingDetails.type === BOOKING_TYPE.tour
              ? 1
              : calculateDuration(
                  bookingDetails.checkIn,
                  bookingDetails.checkOut,
                )

          const result = calculateEffectivePrice({
            pricingRules,
            guests: bookingDetails.guests,
            duration,
            checkInDate: bookingDetails.checkIn || bookingDetails.date,
            bookingType: bookingDetails.type,
          })

          return Math.round(result.total * 100) / 100
        })()
      : 0)

  const currency = bookingDetails.currency || "USD"
  const displayTotalPrice = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rawTotalPrice)

  // Format phone number with Costa Rica country code if not already present
  const phoneNumber =
    customerDetails.phoneNumber &&
    !customerDetails.phoneNumber.startsWith("+")
      ? `+506 ${customerDetails.phoneNumber}`
      : customerDetails.phoneNumber

  try {
    const getBookingType = () => {
      return bookingDetails.type === BOOKING_TYPE.villa ? "Villa" : "Tour"
    }

    const getBookingDetails = () => {
      const commonDetails = `
        <li>Date: ${safeFormatForEmail(bookingDetails.date)}</li>
        <li>Number of Guests: ${bookingDetails.guests}</li>
        <li>Total Amount: ${displayTotalPrice}</li>      `

      if (bookingDetails.type === BOOKING_TYPE.villa) {
        return `
          <li>Check-in: ${safeFormatForEmail(bookingDetails.checkIn)}</li>
          <li>Check-out: ${safeFormatForEmail(bookingDetails.checkOut)}</li>
          ${commonDetails}
        `
      }

      return `
        <li>Tour: ${bookingDetails.title}</li>
        <li>Location: ${bookingDetails.location}</li>
        ${commonDetails}
      `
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
