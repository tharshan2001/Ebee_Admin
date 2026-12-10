import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <h2 className="type-page-title text-foreground">Page not found</h2>
      <p className="text-sm text-muted-foreground">There is nothing at this address.</p>
      <Button render={<Link to="/" />} nativeButton={false}>Go to the dashboard</Button>
    </div>
  )
}
