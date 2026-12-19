import type { Viewport } from "next"
import { draftMode } from "next/headers"
import { NextIntlClientProvider } from "next-intl"

import { Poppins, Comfortaa, Cabin, Didact_Gothic } from "next/font/google"

import "../styles/globals.css"
import "../styles/styles.css"
import "react-day-picker/style.css"

import { locales } from "../../config"

import Footer from "../../components/Footer"
import TransitionProvider, { GlobalLoader } from "./providers"

import { BookingCoreProvider } from "../providers/BookingCoreProvider"
import { ConditionalVillaBookingProvider } from "../providers/ConditionalVillaBookingProvider"
import { DialogProvider } from "../providers/DialogProvider"

import { generateMetadata } from "./meta"
import { i18n } from "../../../languages"
import Header from "../../components/header"
import { cn } from "../../lib/utils"

import dynamic from "next/dynamic"
const BookingDialog = dynamic(
  () => import("../../components/booking/BookingDialog"),
)

export { generateMetadata }

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
}

const poppins = Poppins({
  weight: "500",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-poppins",
})
const comfortaa = Comfortaa({
  weight: "700",
  subsets: ["cyrillic"],
  display: "swap",
  variable: "--font-comfortaa",
})
const cabin = Cabin({
  weight: ["400", "600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-cabin",
})
const didact = Didact_Gothic({
  subsets: ["cyrillic"],
  display: "swap",
  variable: "--font-didact",
  weight: "400",
})
export function generateStaticParams() {
  return locales.map(locale => ({ locale }))
}

export default async function Layout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode
  params?: Promise<Record<string, string>>
}>) {
  const { locale = "en" } = (await params) || {}
  if (!i18n.languages.map(lang => lang.id).includes(locale)) return null

  const draft = await draftMode()

  return (
    <html lang={locale} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
      try {
        if (localStorage.getItem('videoPlayed') === 'true') {
          document.documentElement.dataset.videoPlayed = 'true';
        }
      } catch {}
    `,
          }}
        />
      </head>
      <body
        className={cn(
          locale === "ru"
            ? `${comfortaa.variable} ${didact.variable}`
            : `${poppins.variable} ${cabin.variable}`,
          "min-h-screen",
        )}
      >
        <NextIntlClientProvider locale={locale}>
          <TransitionProvider>
            <GlobalLoader />
            <div className="flex flex-col min-h-[calc(100dvh-var(--header-height))] animation-container transition-opacity ">
              <BookingCoreProvider>
                <ConditionalVillaBookingProvider>
                  <DialogProvider>
                    <Header locale={locale} />
                    <main className="flex-1 flex flex-col relative">
                      {draft?.isEnabled && (
                        <a
                          className="fixed right-0 bottom-0 bg-blue-500 text-zinc-50 p-4 m-4"
                          href="/api/draft-mode/disable"
                        >
                          Disable preview mode
                        </a>
                      )}
                      {children}
                    </main>
                    <BookingDialog
                      dialogOptions={{ title: "Book Now" }}
                      locale={locale}
                      dialogId="global"
                      hideTrigger={true}
                    />
                  </DialogProvider>
                </ConditionalVillaBookingProvider>
              </BookingCoreProvider>
            </div>
          </TransitionProvider>
          <Footer />
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
