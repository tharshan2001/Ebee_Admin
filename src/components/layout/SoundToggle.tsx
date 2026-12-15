import { Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { playSound } from '@/lib/sound/engine'
import { useSoundStore } from '@/stores/soundStore'

/** Mutes or unmutes interface sounds. Remembered between visits. */
export default function SoundToggle() {
  const enabled = useSoundStore((s) => s.enabled)
  const setEnabled = useSoundStore((s) => s.setEnabled)

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      data-sound="none"
      aria-pressed={enabled}
      aria-label={enabled ? 'Mute interface sounds' : 'Turn on interface sounds'}
      title={enabled ? 'Mute interface sounds' : 'Turn on interface sounds'}
      onClick={() => {
        setEnabled(!enabled)
        if (!enabled) playSound('swoosh')
      }}
    >
      {enabled ? <Volume2 /> : <VolumeX />}
    </Button>
  )
}
