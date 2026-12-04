"use client"

import { useTranslations } from "next-intl"
import { useEffect, useState } from "react"
import { Button } from "./ui/button"
import { usePathname, useRouter } from "../navigation"

type Props = {
  redirectTo?: string
  delaySeconds?: number
}

export function RedirectNotice({ delaySeconds = 5 }: Props) {
  const [seconds, setSeconds] = useState(delaySeconds)
  const pathname = usePathname()
  const router = useRouter()

  const t = useTranslations("blogNotice")

  const goToEnglish = () => {
    setTimeout(() => router.replace(pathname, { locale: "en" }), 0)
  }

  useEffect(() => {
    if (seconds <= 0) {
      goToEnglish()
      return
    }
    const id = setTimeout(() => setSeconds(s => s - 1), 1000)
    return () => clearTimeout(id)
  }, [seconds])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="blog-notice-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/60 p-4"
    >
      <div className="max-w-md rounded-lg bg-zinc-50 p-6 text-center shadow-xl dark:bg-neutral-900">
        <h2 id="blog-notice-title" className="mb-2 text-lg font-semibold">
          {t("title")}
        </h2>
        <p className="mb-4 text-sm text-neutral-600 dark:text-neutral-300">
          {t("body")}
        </p>
        <Button onClick={() => goToEnglish()} variant="secondary">
          {t("button")}
        </Button>
      </div>
    </div>
  )
}
