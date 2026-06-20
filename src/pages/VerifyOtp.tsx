import { useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { authService } from '@/services/authService'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'

export default function VerifyOtp() {
  const [searchParams] = useSearchParams()
  const email = searchParams.get('email') || ''
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (otp.length !== 6) {
      setError('OTP must be 6 digits')
      return
    }
    setLoading(true)
    setError('')
    try {
      const { resetToken } = await authService.verifyOtp(email, otp)
      toast.success('OTP verified')
      navigate(`/reset-password?token=${encodeURIComponent(resetToken)}`)
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      const message = axiosErr.response?.data?.message || 'Invalid or expired OTP'
      setError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  if (!email) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <Card className="mx-auto max-w-sm w-full">
          <CardContent className="pt-6 text-center">
            <p className="text-sm text-muted-foreground">Missing email. Please start again.</p>
            <Button variant="link" className="mt-2" onClick={() => navigate('/forgot-password')}>
              Go back
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface">
      <Card className="mx-auto max-w-sm w-full">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-semibold">Ebee</CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Enter the 6-digit code sent to<br />{email}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-4 bg-destructive/10 text-destructive p-3 rounded-md text-sm">
              {error}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="otp">OTP Code</Label>
              <Input
                id="otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="483291"
                required
                className="text-center text-lg tracking-widest"
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Verifying...' : 'Verify OTP'}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            <a href="/forgot-password" className="text-brand-green hover:underline">Resend OTP</a>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
