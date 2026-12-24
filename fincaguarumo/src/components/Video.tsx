"use client"
import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import ImageFallback from "./imageFallback"

const playPauseVideo = (videoElement: HTMLVideoElement) => {
  const options = {
    root: null,
    rootMargin: "0px",
    threshold: [0, 0.5, 1], // finer control
  }

  const callback: IntersectionObserverCallback = entries => {
    entries.forEach(entry => {
      if (entry.intersectionRatio >= 0.5) {
        ;(entry.target as HTMLVideoElement).play()
      } else {
        ;(entry.target as HTMLVideoElement).pause()
      }
    })
  }

  const observer = new IntersectionObserver(callback, options)
  observer.observe(videoElement)

  return observer
}

const Video = ({
  src,
  loop,
  autoPlay,
  poster,
  blurDataURL,
  critical = false,
  className,
  ...props
}: {
  src: string
  loop: boolean
  autoPlay: boolean
  poster?: string
  blurDataURL?: string
  critical?: boolean
  className?: string
  [prop: string]: any
}) => {
  const ref = useRef<HTMLVideoElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const [showVideo, setShowVideo] = useState(false)
  const [videoVisible, setVideoVisible] = useState(false)

  useEffect(() => {
    if (critical) {
      setShowVideo(true)
      return
    }
    const el = wrapperRef.current
    if (!el) return
    let observer: IntersectionObserver | null = null
    observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShowVideo(true)
          observer?.disconnect()
        }
      },
      { rootMargin: "200px" },
    )
    observer.observe(el)
    return () => observer?.disconnect()
  }, [critical])

  useEffect(() => {
    const vid = ref?.current
    if (vid && autoPlay && showVideo) {
      const observer = playPauseVideo(vid)
      return () => observer.disconnect()
    } else if (vid && !autoPlay) {
      // Explicitly pause the video when autoPlay becomes false
      vid.pause()
    }
  }, [autoPlay, showVideo])

  return (
    <div
      ref={wrapperRef}
      className={`relative aspect-video overflow-hidden ${className}`}
    >
      {poster ? (
        <Image
          src={poster}
          alt="hero"
          width={1920}
          height={780}
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 1200px"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
            videoVisible ? "opacity-0" : "opacity-100"
          }`}
          priority={critical}
          fetchPriority={critical ? "high" : "auto"}
          {...(blurDataURL && { placeholder: "blur" })}
          {...(blurDataURL && { blurDataURL })}
        />
      ) : (
        <ImageFallback shouldHideFallback={videoVisible} />
      )}
      {showVideo && (
        <video
          ref={ref}
          src={src}
          autoPlay={autoPlay}
          loop={loop}
          preload={critical ? "metadata" : "none"}
          poster={poster}
          playsInline
          onPlaying={() => setVideoVisible(true)}
          onLoadedData={() => setVideoVisible(true)}
          className={`h-full object-cover transition-opacity duration-700 ${videoVisible ? "opacity-100" : "opacity-0"}`}
          {...props}
        />
      )}
    </div>
  )
}

export default Video
