import { motion, AnimatePresence } from 'motion/react'
import { X, ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { TourStep } from '@/lib/onboarding/tourSteps'

interface TourPanelProps {
  isActive: boolean
  step: TourStep | null
  stepIndex: number
  totalSteps: number
  isLastStep: boolean
  isFirstStep: boolean
  onNext: () => void
  onBack: () => void
  onSkip: () => void
  highlightRect?: DOMRect | null
}

export function TourPanel({
  isActive,
  step,
  stepIndex,
  totalSteps,
  isLastStep,
  isFirstStep,
  onNext,
  onBack,
  onSkip,
}: TourPanelProps) {
  if (!step) return null

  const panelPosition = step.panelPosition || 'center'

  const positionClasses: Record<string, string> = {
    center: 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2',
    top: 'fixed top-4 left-1/2 -translate-x-1/2',
    bottom: 'fixed bottom-4 left-1/2 -translate-x-1/2',
    left: 'fixed left-4 top-1/2 -translate-y-1/2',
    right: 'fixed right-4 top-1/2 -translate-y-1/2',
  }

  return (
    <AnimatePresence>
      {isActive && step ? (
        <motion.div
          key={step.id}
          className={`fixed z-50 w-full max-w-sm ${positionClasses[panelPosition]}`}
          initial={{ opacity: 0, scale: 0.9, y: panelPosition === 'center' ? 0 : 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 10 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          <div className="bg-white rounded-xl shadow-2xl border border-gray-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <span className="text-xs font-medium text-muted-foreground">
                Step {stepIndex + 1} of {totalSteps}
              </span>
              <button
                onClick={onSkip}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-gray-100"
                aria-label="Skip tour"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-5 pb-4">
              <h3 className="font-heading text-lg font-semibold text-foreground mb-1.5">
                {step.title}
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {step.description}
              </p>
            </div>
            <div className="flex items-center justify-between px-5 py-3 bg-gray-50 border-t border-gray-100">
              <Button
                variant="ghost"
                size="sm"
                onClick={onSkip}
                className="text-xs text-muted-foreground"
              >
                Skip tour
              </Button>
              <div className="flex items-center gap-2">
                {!isFirstStep && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onBack}
                    className="gap-1"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back
                  </Button>
                )}
                <Button
                  size="sm"
                  onClick={onNext}
                  className="gap-1 bg-brand-green hover:bg-brand-green/90"
                >
                  {isLastStep ? (
                    <>
                      Done
                      <Check className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      Next
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
