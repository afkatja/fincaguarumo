"use client"
import React, { useEffect, useRef, useState } from "react"

const VideoOpenZip = ({ children }: { children: React.ReactNode }) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [hasPlayed, setHasPlayed] = useState(() => {
    if (typeof document === "undefined") return false
    return document.documentElement.dataset.videoPlayed === "true"
  })

  useEffect(() => {
    if (hasPlayed) return

    const video = videoRef.current
    if (!video) return

    const handleEnded = () => {
      setTimeout(() => {
        if (typeof window !== "undefined") {
          localStorage.setItem("videoPlayed", "true")
        }
        setHasPlayed(true)
      }, 1000)
    }

    video.addEventListener("ended", handleEnded)
    return () => {
      video.removeEventListener("ended", handleEnded)
      video.pause()
    }
  }, [hasPlayed])

  return (
    <>
      <div className="overflow-hidden flex-1">{children}</div>
      <div
        className={
          hasPlayed
            ? "hidden"
            : "hidden lg-flex fixed inset-0 z-50 bg-gradient-dark flex-col justify-center items-center transition-opacity duration-1000"
        }
      >
        <video
          ref={videoRef}
          poster="/images/hero-bg.jpg"
          className="w-full h-full object-cover"
          muted
          playsInline
          autoPlay
        >
          <source src="/assets/title.webm" type="video/webm" />
          <source src="/assets/title.mp4" type="video/mp4" />
          Your browser does not support the video tag.
        </video>
      </div>
    </>
  )
}

export default VideoOpenZip
