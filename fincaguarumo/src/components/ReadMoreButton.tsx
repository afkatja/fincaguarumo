"use client"
import { useTranslations } from "next-intl"
import { Button } from "./ui/button"
import { ArrowDown } from "lucide-react"

interface ReadMoreButtonProps {
  sectionId: string
}

export function ReadMoreButton({ sectionId }: ReadMoreButtonProps) {
  const t = useTranslations("reviews")

  return (
    <Button
      variant="outline"
      onClick={() =>
        document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" })
      }
      className="group inline-flex max-w-3xl mt-6"
    >
      {t("readMoreReviews")}
      <ArrowDown className="w-4 h-4 stroke-guarumo-primary dark:stroke-zinc-50" />
    </Button>
  )
}
