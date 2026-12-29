import { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { getTourPages } from '@/lib/onboarding/tourSteps'
import type { TourStep } from '@/lib/onboarding/tourSteps'
import { TourOverlay } from '@/components/onboarding/TourOverlay'
import { TourPanel } from '@/components/onboarding/TourPanel'

interface TourContextType {
  isActive: boolean
  currentStep: TourStep | null
  currentStepIndex: number
  totalStepsForPage: number
  isLastStep: boolean
  isFirstStep: boolean
  signalPageReady: () => void
  nextStep: () => void
  prevStep: () => void
  endTour: () => void
}

const TourContext = createContext<TourContextType | undefined>(undefined)

export function useTourContext() {
  const ctx = useContext(TourContext)
  if (!ctx) throw new Error('useTourContext must be used within TourProvider')
  return ctx
}

export function TourProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const atSignIn = location.pathname === '/login'

  const [isActive, setIsActive] = useState(false)
  const [currentPageIndex, setCurrentPageIndex] = useState(0)
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const [highlightRect, setHighlightRect] = useState<DOMRect | null>(null)

  const startedRef = useRef(false)

  const tourPages = useMemo(() => {
    if (!user) return []
    return getTourPages(user.role)
  }, [user])

  const currentTourPage = tourPages[currentPageIndex]
  const steps = currentTourPage?.steps ?? []
  const currentStep = steps[currentStepIndex] ?? null
  const isLastStep = currentTourPage ? currentStepIndex >= steps.length - 1 : false
  const isFirstStep = currentTourPage ? currentStepIndex <= 0 : false

  const userId = user?.id

  useEffect(() => {
    // The sign-in page is still opening its door
    if (!isAuthenticated || atSignIn || startedRef.current) return
    if (userId && localStorage.getItem(`ebee-tour-completed:${userId}`) === 'true') return
    startedRef.current = true
    setIsActive(true)
    setCurrentPageIndex(0)
    setCurrentStepIndex(0)
  }, [isAuthenticated, atSignIn, userId])

  const navPathRef = useRef<string | null>(null)
  const tourPagesRef = useRef(tourPages)
  tourPagesRef.current = tourPages

  useEffect(() => {
    if (!isActive || !startedRef.current) return
    const page = tourPagesRef.current[currentPageIndex]
    if (!page) return
    if (location.pathname === page.path) {
      navPathRef.current = null
      return
    }
    if (navPathRef.current === page.path) return
    navPathRef.current = page.path
    navigate(page.path, { replace: true })
  }, [isActive, currentPageIndex, location.pathname, navigate])

  const signalPageReady = useCallback(() => {}, [])

  const updateHighlightRect = useCallback(() => {
    if (!currentStep?.highlight) {
      setHighlightRect(null)
      return
    }
    const el = document.querySelector(currentStep.highlight)
    if (el) {
      const r = el.getBoundingClientRect()
      setHighlightRect(prev => {
        if (prev && prev.x === r.left && prev.y === r.top && prev.width === r.width && prev.height === r.height) {
          return prev
        }
        return r
      })
    } else {
      setHighlightRect(null)
    }
  }, [currentStep])

  useEffect(() => {
    if (!isActive) return
    updateHighlightRect()
    window.addEventListener('resize', updateHighlightRect)
    window.addEventListener('scroll', updateHighlightRect, true)
    const observer = new MutationObserver(updateHighlightRect)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-tour', 'style', 'class'] })
    return () => {
      window.removeEventListener('resize', updateHighlightRect)
      window.removeEventListener('scroll', updateHighlightRect, true)
      observer.disconnect()
    }
  }, [isActive, updateHighlightRect])

  const nextStep = useCallback(() => {
    if (!currentTourPage) return
    if (isLastStep) {
      const nextIndex = currentPageIndex + 1
      if (nextIndex >= tourPages.length) {
        if (userId) localStorage.setItem(`ebee-tour-completed:${userId}`, 'true')
        setIsActive(false)
        setCurrentPageIndex(0)
        setCurrentStepIndex(0)
        startedRef.current = false
      } else {
        setCurrentPageIndex(nextIndex)
        setCurrentStepIndex(0)
        setHighlightRect(null)
      }
    } else {
      setCurrentStepIndex(prev => prev + 1)
      setHighlightRect(null)
    }
  }, [currentTourPage, isLastStep, currentPageIndex, tourPages.length, userId])

  const prevStep = useCallback(() => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(prev => prev - 1)
      setHighlightRect(null)
    }
  }, [currentStepIndex])

  const endTour = useCallback(() => {
    if (userId) localStorage.setItem(`ebee-tour-completed:${userId}`, 'true')
    setIsActive(false)
    setCurrentPageIndex(0)
    setCurrentStepIndex(0)
    startedRef.current = false
    setHighlightRect(null)
  }, [userId])

  const spotlightSelector = currentStep?.highlight

  const ctxValue = useMemo(() => ({
    isActive,
    currentStep,
    currentStepIndex,
    totalStepsForPage: steps.length,
    isLastStep,
    isFirstStep,
    signalPageReady,
    nextStep,
    prevStep,
    endTour,
  }), [isActive, currentStep, currentStepIndex, steps.length, isLastStep, isFirstStep, signalPageReady, nextStep, prevStep, endTour])

  return (
    <TourContext.Provider value={ctxValue}>
      {children}
      <TourOverlay highlightSelector={spotlightSelector} isActive={isActive} />
      <TourPanel
        isActive={isActive}
        step={currentStep}
        stepIndex={currentStepIndex}
        totalSteps={steps.length}
        isLastStep={isLastStep}
        isFirstStep={isFirstStep}
        onNext={nextStep}
        onBack={prevStep}
        onSkip={endTour}
      />
    </TourContext.Provider>
  )
}
