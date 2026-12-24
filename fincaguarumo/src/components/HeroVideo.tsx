"use client"
import { Suspense } from "react"
import Video from "./Video"
import { useDialog } from "@/app/providers/DialogProvider"
import Loading from "@/app/[locale]/(pages)/loading"

interface HeroVideoProps {
  src: string
  poster?: string
  lqip?: string
}

const HeroVideo = ({ src, poster, lqip }: HeroVideoProps) => {
  const { isBookingDialogOpen } = useDialog()

  return (
    <Suspense fallback={<Loading />}>
      <Video
        src={src}
        autoPlay={!isBookingDialogOpen}
        loop
        muted
        playsInline
        poster={`${poster}?auto=format`}
        {...(lqip && { placeholder: "blur" })}
        {...(lqip && { blurDataURL: lqip })}
        className="object-cover w-full h-full transition-opacity duration-1000"
        critical
      />
    </Suspense>
  )
}

export default HeroVideo
