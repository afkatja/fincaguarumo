import { getTranslations } from "next-intl/server"
import { Link } from "@/navigation"
import RichText from "@/components/RichText"
import Title from "@/components/Title"
import Icon from "@/components/Icon"
import { ReviewSummary } from "@/components/ReviewSummary"
import { LocationReviews } from "@/components/LocationReviews"
import { QuickInfoBar } from "@/components/QuickInfoBar"
import { ContentPreview } from "@/components/ContentPreview"
import { CollapsibleSection } from "@/components/CollapsibleSection"
import InPageNavigation from "@/components/InPageNavigation"
import FAQ from "@/components/FAQ"
import ActivityBlocks from "./ActivityBlocks"
import WhyChooseVillaBruno from "./WhyChooseVillaBruno"
import Logistics from "./Logistics"
import BookingFooter from "./BookingFooter"
import { getLowestPrice } from "@/lib/pricingEngine"
import { TReview, ActivityBlock, WhyChooseData } from "@/types"
import type { AccommodationContent } from "./page"

export default async function AccommodationClientPage({
  content,
  locale,
  activityBlocks,
  whyChoose,
  reviews,
}: {
  content: AccommodationContent
  locale: string
  activityBlocks?: ActivityBlock[]
  whyChoose?: WhyChooseData | null
  reviews?: TReview[]
}) {
  const t = await getTranslations("page")
  const r = await getTranslations("reviews")

  const navigationSections = [
    { id: "quick-info", label: t("quickInfo") || "Quick Info" },
    { id: "reviews-summary", label: t("reviews") || "Reviews" },
    { id: "about", label: t("about") || "About" },
    { id: "full-content", label: t("details") || "Details" },
    { id: "logistics", label: t("logistics") || "Logistics" },
    { id: "thing-to-do", label: t("thingsToDo") || "Things to do" },
    { id: "faq", label: t("FAQ") || "FAQ" },
    { id: "reviews", label: t("allReviews") || "More Reviews" },
  ]

  const guests = 1
  const lowestPrice = content.pricingRules
    ? getLowestPrice(content.pricingRules)
    : 0

  return (
    <>
      <InPageNavigation sections={navigationSections} />

      <div id="quick-info" className="w-11/12 mx-auto my-6">
        <CollapsibleSection
          title="Quick Info"
          defaultExpanded={true}
          className="bg-linear-to-r from-guarumo-primary/10 to-guarumo-accent/10 dark:bg-none"
        >
          <QuickInfoBar content={content} price={lowestPrice} guests={guests} />
        </CollapsibleSection>
      </div>

      <div id="reviews-summary" className="w-11/12 mx-auto my-8">
        <CollapsibleSection title="Reviews" defaultExpanded={false}>
          <Title
            title={r("whatGuestsLoveMost")}
            Heading="h2"
            titleClassName="text-3xl font-bold text-guarumo-primary dark:text-zinc-50 my-5 text-center"
            icon={{
              iconClassName: "fill-guarumo-primary dark:fill-zinc-50",
            }}
          />
          <ReviewSummary
            reviews={reviews}
            highlightFeatures={content.highlightFeatures}
            readMoreSection="reviews"
          />
        </CollapsibleSection>
      </div>

      <div id="about" className="w-11/12 mx-auto mb-6">
        <CollapsibleSection
          title="About this accommodation"
          defaultExpanded={false}
        >
          <ContentPreview summary={content.summary} />
        </CollapsibleSection>
      </div>

      <div id="full-content">
        <RichText body={content?.body} />
      </div>

      {content.logistics && content.logistics.length > 0 && (
        <div className="max-w-5xl mx-auto my-6">
          <Title
            title={t("logistics") || "Logistics"}
            Heading="h2"
            titleClassName="text-3xl font-bold text-guarumo-primary dark:text-zinc-50"
            icon={{ title: "Guarumo" }}
          />
          <Logistics logistics={content.logistics} locale={locale} />
        </div>
      )}

      {(activityBlocks && activityBlocks.length > 0) || whyChoose ? (
        <div className="w-11/12 mx-auto my-6" id="thing-to-do">
          <Title
            title={t("thingsToDo") || "Things to do"}
            Heading="h2"
            titleClassName="text-3xl font-bold text-guarumo-primary dark:text-zinc-50"
            icon={{ title: "Guarumo" }}
          />
          {activityBlocks && activityBlocks.length > 0 && (
            <ActivityBlocks blocks={activityBlocks} locale={locale} />
          )}

          {whyChoose && <WhyChooseVillaBruno data={whyChoose} locale={locale} />}
        </div>
      ) : null}

      <div id="faq" className="mx-auto mt-3 mb-8 flex flex-col py-5 max-w-5xl">
        <Title
          title={t("FAQ") || "FAQ"}
          Heading="h2"
          titleClassName="text-3xl font-bold text-guarumo-primary dark:text-zinc-50"
          icon={{ title: "Guarumo" }}
        />
        <div className="md:grid md:col-span-2 items-center gap-2 mt-4">
          {content?.faq && content?.faq.length > 0 && (
            <FAQ faqs={content.faq} />
          )}
        </div>
        <div className="w-full flex justify-end">
          <Link
            href={`/faq`}
            className="w-80 inline-flex items-center justify-end h-full group no-underline mt-8 mr-4"
          >
            {t("moreFAQ") || "More FAQ"}
            <Icon
              icon="ArrowRight"
              className="h-8 w-8 transition-all group-hover:translate-x-3 stroke-guarumo-accent dark:stroke-zinc-50"
              color="currentColor"
            />
          </Link>
        </div>
      </div>

      <div id="reviews" className="w-11/12 mx-auto mt-3 mb-8">
        <LocationReviews
          reviews={reviews}
          initialCount={4}
          mode="preview"
        />
      </div>

      <BookingFooter content={content} locale={locale} />
    </>
  )
}
