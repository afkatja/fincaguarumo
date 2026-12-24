"use client"
import React, { useEffect, useState, useRef } from "react"
import { Button } from "./ui/button"
import { ChevronDown, ChevronUp } from "lucide-react"
import { useTranslations } from "next-intl"
import { cn } from "../lib/utils"

interface NavSection {
  id: string
  label: string
  element?: HTMLElement | null
}

interface InPageNavigationProps {
  sections: NavSection[]
}

const InPageNavigation: React.FC<InPageNavigationProps> = ({ sections }) => {
  const [activeSection, setActiveSection] = useState<string>("")
  const [isVisible, setIsVisible] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const navRef = useRef<HTMLDivElement>(null)
  const isVisibleRef = useRef(isVisible)
  const activeSectionRef = useRef(activeSection)
  const t = useTranslations("page")

  // Update refs when state changes
  useEffect(() => {
    isVisibleRef.current = isVisible
  }, [isVisible])

  useEffect(() => {
    activeSectionRef.current = activeSection
  }, [activeSection])

  // Define primary sections (always visible) and secondary sections (hidden by default on mobile)
  const primarySections = sections.slice(0, 3) // Quick Info, Reviews, About
  const secondarySections = sections.slice(3) // Details, FAQ, All Reviews

  useEffect(() => {
    // Find section elements
    const sectionElements = sections.map(section => ({
      ...section,
      element: document.getElementById(section.id),
    }))

    const handleScroll = () => {
      const scrollY = window.scrollY
      const windowHeight = window.innerHeight

      // Show/hide navigation based on scroll position
      const shouldShow = scrollY > 300
      if (shouldShow !== isVisibleRef.current) {
        setIsVisible(shouldShow)
      }

      // Determine active section with better accuracy
      let currentSection = ""
      let maxVisibility = 0

      sectionElements.forEach(section => {
        if (section.element) {
          const rect = section.element.getBoundingClientRect()
          const elementTop = rect.top
          const elementBottom = rect.bottom
          const elementHeight = rect.height

          // Calculate how much of the element is visible in the viewport
          const visibleTop = Math.max(0, elementTop)
          const visibleBottom = Math.min(windowHeight, elementBottom)
          const visibleHeight = Math.max(0, visibleBottom - visibleTop)
          const visibilityRatio = visibleHeight / elementHeight

          // Consider section active if it's at least 20% visible and has the highest visibility
          if (visibilityRatio > 0.2 && visibilityRatio > maxVisibility) {
            maxVisibility = visibilityRatio
            currentSection = section.id
          }
        }
      })

      // Fallback to the first section if none are sufficiently visible
      if (!currentSection && scrollY < 200) {
        currentSection = sections[0]?.id || ""
      }

      if (currentSection !== activeSectionRef.current) {
        setActiveSection(currentSection)
      }
    }

    // Throttle scroll events for better performance
    let ticking = false
    const throttledHandleScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          handleScroll()
          ticking = false
        })
        ticking = true
      }
    }

    window.addEventListener("scroll", throttledHandleScroll, { passive: true })
    handleScroll()

    return () => {
      window.removeEventListener("scroll", throttledHandleScroll)
    }
  }, [sections])

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId)
    if (!element) return

    const headerHeight = 80
    const elementPosition = element.getBoundingClientRect().top + window.scrollY
    const offsetPosition = elementPosition - headerHeight

    window.scrollTo({
      top: offsetPosition,
      behavior: "smooth",
    })

    const collapse = () => setIsExpanded(false)
    window.addEventListener("scrollend", collapse, { once: true })
    setTimeout(collapse, 1000)
  }

  if (!sections.length) return null

  return (
    <>
      <div
        ref={navRef}
        className="fixed top-20 left-1/2 -translate-x-1/2 z-40 bg-zinc-50/95 dark:bg-zinc-900/95 backdrop-blur-sm border border-zinc-200 dark:border-zinc-700 rounded-lg shadow-lg px-2 py-2"
        style={{
          pointerEvents: isVisible ? "auto" : "none",
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? "translateY(0)" : "translateY(20px)",
          transition: "opacity 0.4s ease-out, transform 0.4s ease-out",
        }}
      >
        <nav className="flex items-center space-x-1">
          {/* Desktop: Show all sections */}
          {sections.map(section => (
            <Button
              key={section.id}
              onClick={() => scrollToSection(section.id)}
              variant={activeSection === section.id ? "default" : "outline"}
              className={cn(
                "px-3 py-2 text-sm transition-all duration-200 border hidden sm:inline-flex",
                activeSection === section.id &&
                  "bg-guarumo-primary text-zinc-50",
              )}
            >
              {section.label}
            </Button>
          ))}

          {/* Mobile: Show first 2 primary sections + More button */}
          {primarySections.slice(0, 2).map(section => (
            <Button
              key={`mobile-${section.id}`}
              onClick={() => scrollToSection(section.id)}
              variant={activeSection === section.id ? "default" : "outline"}
              className="px-3 py-2 text-sm transition-all duration-200 border sm:hidden"
            >
              {section.label}
            </Button>
          ))}

          {/* More button for mobile */}
          {secondarySections.length > 0 && (
            <Button
              variant={isExpanded ? "default" : "outline"}
              onClick={() => setIsExpanded(!isExpanded)}
              className="px-3 py-2 text-sm transition-all duration-200 border sm:hidden"
            >
              {isExpanded ? (
                <>
                  {t("less")}
                  <ChevronUp className="w-4 h-4 ml-1" />
                </>
              ) : (
                <>
                  {t("more")}
                  <ChevronDown className="w-4 h-4 ml-1" />
                </>
              )}
            </Button>
          )}
        </nav>

        {/* Expanded mobile sections */}
        {isExpanded && (
          <nav className="flex flex-col space-y-1 mt-2 sm:hidden">
            {sections.slice(2).map(section => (
              <Button
                key={`expanded-${section.id}`}
                onClick={() => scrollToSection(section.id)}
                variant={activeSection === section.id ? "default" : "outline"}
                className="px-3 py-2 text-sm transition-all duration-200 border justify-start"
              >
                {section.label}
              </Button>
            ))}
          </nav>
        )}
      </div>
    </>
  )
}

export default InPageNavigation
