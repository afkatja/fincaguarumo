import { MailerSend } from "mailersend"
import {
  sendConfirmationEmail,
  computeTotalPrice,
  formatTotalPrice,
  resolveCurrency,
} from "../sendConfirmationEmail"
import { BookingData, BOOKING_TYPE } from "../../types"
import { PricingRule } from "../../lib/pricingEngine"

jest.mock("mailersend", () => {
  return {
    MailerSend: jest.fn(function MailerSendMock() {
      this.email = { send: jest.fn() }
    }),
    EmailParams: jest.fn(function EmailParamsMock() {
      this.setFrom = jest.fn().mockReturnThis()
      this.setTo = jest.fn().mockReturnThis()
      this.setSubject = jest.fn().mockReturnThis()
      this.setTemplateId = jest.fn().mockReturnThis()
      this.setPersonalization = jest.fn().mockReturnThis()
      this.setText = jest.fn().mockReturnThis()
      this.setHtml = jest.fn().mockReturnThis()
    }),
    Sender: jest.fn(),
    Recipient: jest.fn(),
  }
})

const getSendMock = () =>
  (MailerSend as jest.Mock).mock.instances[0]?.email?.send as jest.Mock

const basePricingRules: PricingRule[] = [
  {
    _id: "base-rate",
    title: "Standard Base Rate",
    ruleType: "base_rate",
    basePrice: 115,
    description: "Standard base rate",
    language: "en",
    isActive: true,
  },
  {
    _id: "vat",
    title: "VAT Tax",
    ruleType: "tax",
    percentage: 13,
    description: "13% VAT",
    language: "en",
    isActive: true,
  },
]

const baseCustomerDetails = {
  name: "Jane Doe",
  email: "jane@example.com",
  phoneNumber: "+506 1234 5678",
}

const baseBookingDetails = (
  overrides: Partial<BookingData["bookingDetails"]> = {},
): BookingData["bookingDetails"] => ({
  type: BOOKING_TYPE.villa,
  title: "Villa Bruno",
  description: "",
  duration: 3,
  location: "Puerto Jimenez",
  body: "",
  date: new Date("2026-12-20T12:00:00Z"),
  checkIn: new Date("2026-12-20T12:00:00Z"),
  checkOut: new Date("2026-12-23T12:00:00Z"),
  guests: 2,
  price: 115,
  basePrice: 115,
  totalPrice: 129.95,
  currency: "usd",
  geo: { lat: 0, lng: 0 },
  ...overrides,
})

const makeData = (
  bookingDetailsOverrides: Partial<BookingData["bookingDetails"]> = {},
  pricingRules: PricingRule[] = basePricingRules,
): BookingData => ({
  source: "page",
  customerDetails: { ...baseCustomerDetails },
  bookingDetails: { ...baseBookingDetails(), ...bookingDetailsOverrides },
  pricingRules,
} as BookingData)

const getPersonalizationTotalPrice = (sendMock: jest.Mock): string => {
  const customerConfig = sendMock.mock.calls[0][0]
  const personalization =
    customerConfig.setPersonalization.mock.calls[0][0]
  return personalization[0].data.total_price
}

const getAdminTotalAmount = (sendMock: jest.Mock): string => {
  const adminConfig = sendMock.mock.calls[1][0]
  return adminConfig.setText.mock.calls[0][0]
}

beforeEach(() => {
  process.env.MAILERSEND_TOKEN = "test-token"
  process.env.MAILERSEND_FROM_EMAIL = "noreply@test.com"
  process.env.CONTACT_EMAIL = "admin@test.com"
  getSendMock().mockClear()
})

afterEach(() => {
  delete process.env.MAILERSEND_TOKEN
  delete process.env.MAILERSEND_FROM_EMAIL
  delete process.env.CONTACT_EMAIL
})

describe("resolveCurrency", () => {
  test("defaults to USD when currency is undefined", () => {
    expect(resolveCurrency(undefined)).toBe("USD")
  })

  test("defaults to USD when currency is null", () => {
    expect(resolveCurrency(null as unknown as string)).toBe("USD")
  })

  test("defaults to USD for empty string", () => {
    expect(resolveCurrency("")).toBe("USD")
  })

  test("normalizes lowercase currency to uppercase", () => {
    expect(resolveCurrency("usd")).toBe("USD")
    expect(resolveCurrency("crc")).toBe("CRC")
    expect(resolveCurrency("eur")).toBe("EUR")
  })

  test("keeps uppercase currency unchanged", () => {
    expect(resolveCurrency("USD")).toBe("USD")
    expect(resolveCurrency("CRC")).toBe("CRC")
  })

  test("falls back to USD for invalid / unsupported currencies", () => {
    expect(resolveCurrency("not-a-currency")).toBe("USD")
    expect(resolveCurrency("us")).toBe("USD")
    expect(resolveCurrency("123")).toBe("USD")
  })
})

describe("formatTotalPrice", () => {
  test("formats zero as $0.00 in USD", () => {
    expect(formatTotalPrice(0, "USD")).toBe("$0.00")
  })

  test("formats a standard USD amount with two decimals", () => {
    expect(formatTotalPrice(129.95, "USD")).toBe("$129.95")
    expect(formatTotalPrice(100, "USD")).toBe("$100.00")
  })

  test("formats CRC with the colon symbol and two decimals", () => {
    const formatted = formatTotalPrice(65000, "CRC")
    expect(formatted).toContain("65,000")
    expect(formatted).not.toContain("$")
  })

  test("formats EUR with the euro symbol", () => {
    expect(formatTotalPrice(129.95, "EUR")).toBe("€129.95")
  })
})

describe("computeTotalPrice", () => {
  const villaDetails = baseBookingDetails()

  test("uses the charged totalPrice when available (USD)", () => {
    expect(computeTotalPrice({ bookingDetails: villaDetails, pricingRules: [] })).toBe(129.95)
  })

  test("uses the charged totalPrice when available (CRC)", () => {
    const crc = baseBookingDetails({ currency: "crc", totalPrice: 65000 })
    expect(computeTotalPrice({ bookingDetails: crc, pricingRules: [] })).toBe(65000)
  })

  test("falls back to the pricing engine when totalPrice is 0 (villa)", () => {
    const noTotal = baseBookingDetails({ totalPrice: 0 })
    const total = computeTotalPrice({ bookingDetails: noTotal, pricingRules: basePricingRules })
    // Fallback base price 115 + 1 extra guest fee (20) = 135, +13% VAT = 152.55, x 3 nights = 457.65
    expect(total).not.toBe(0)
    expect(total).toBeCloseTo(457.65, 2)
  })

  test("falls back to the pricing engine when totalPrice is missing (tour)", () => {
    const tour = baseBookingDetails({
      type: BOOKING_TYPE.tour,
      totalPrice: 0,
      checkIn: null,
      checkOut: null,
      guests: 4,
    })
    const total = computeTotalPrice({ bookingDetails: tour, pricingRules: basePricingRules })
    // Tour: 115 * 4 guests * 1.13 VAT = 519.8
    expect(total).not.toBe(0)
    expect(total).toBeCloseTo(519.8, 2)
  })

  test("rounds floating point totals to 2 decimal places", () => {
    const fp = baseBookingDetails({ totalPrice: 28.249999999999996 })
    expect(computeTotalPrice({ bookingDetails: fp, pricingRules: [] })).toBe(28.25)
  })

  test("returns 0 when there are no guests (no data to compute)", () => {
    const noGuests = baseBookingDetails({ totalPrice: 0, guests: 0 })
    expect(computeTotalPrice({ bookingDetails: noGuests, pricingRules: [] })).toBe(0)
  })

  test("returns 0 when guests is missing", () => {
    const noGuests = baseBookingDetails({ totalPrice: 0, guests: undefined as unknown as number })
    expect(computeTotalPrice({ bookingDetails: noGuests, pricingRules: [] })).toBe(0)
  })
})

describe("sendConfirmationEmail", () => {
  test("sends a villa confirmation email with the correct USD total price", async () => {
    const sendMock = getSendMock()
    const data = makeData({ currency: "usd", totalPrice: 129.95 })

    const result = await sendConfirmationEmail(data)

    expect(result.success).toBe(true)
    expect(sendMock).toHaveBeenCalledTimes(2)
    expect(getPersonalizationTotalPrice(sendMock)).toBe("$129.95")
    expect(getAdminTotalAmount(sendMock)).toContain("$129.95")
  })

  test("sends a villa confirmation email with the correct CRC total price", async () => {
    const sendMock = getSendMock()
    const data = makeData({ currency: "crc", totalPrice: 65000 })

    const result = await sendConfirmationEmail(data)

    expect(result.success).toBe(true)
    const total = getPersonalizationTotalPrice(sendMock)
    expect(total).not.toBe("$0.00")
    expect(total).toContain("65,000")
    expect(getAdminTotalAmount(sendMock)).toContain("65,000")
  })

  test("never shows $0.00 when totalPrice is 0 but guests exist (falls back to pricing engine)", async () => {
    const sendMock = getSendMock()
    const data = makeData({ currency: "usd", totalPrice: 0 }, [])

    const result = await sendConfirmationEmail(data)

    expect(result.success).toBe(true)
    const total = getPersonalizationTotalPrice(sendMock)
    expect(total).not.toBe("$0.00")
    expect(getAdminTotalAmount(sendMock)).not.toContain("Total Amount: $0.00")
  })

  test("handles a tour booking in USD", async () => {
    const sendMock = getSendMock()
    const data = makeData({
      type: BOOKING_TYPE.tour,
      currency: "usd",
      totalPrice: 519.8,
      checkIn: null,
      checkOut: null,
      guests: 4,
    })

    const result = await sendConfirmationEmail(data)

    expect(result.success).toBe(true)
    expect(getPersonalizationTotalPrice(sendMock)).toBe("$519.80")
  })

  test("defaults to USD and does not crash on an invalid currency", async () => {
    const sendMock = getSendMock()
    const data = makeData({ currency: "not-a-currency", totalPrice: 100 })

    const result = await sendConfirmationEmail(data)

    expect(result.success).toBe(true)
    expect(getPersonalizationTotalPrice(sendMock)).toBe("$100.00")
    expect(getAdminTotalAmount(sendMock)).toContain("$100.00")
  })

  test("returns failure and does not throw when mailerSend fails", async () => {
    const sendMock = getSendMock()
    sendMock.mockRejectedValueOnce(new Error("MailerSend down"))
    const data = makeData({ currency: "usd", totalPrice: 129.95 })

    const result = await sendConfirmationEmail(data)

    expect(result.success).toBe(false)
    expect(result.error).toBeDefined()
  })
})
