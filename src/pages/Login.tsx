import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';

const REASON_MESSAGES: Record<string, string> = {
  session_expired: 'Your session has expired. Please sign in again.',
  forbidden: 'Access denied.',
  network_error: 'Unable to connect to the server. Please check your connection and try again.',
};

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [reasonDismissed, setReasonDismissed] = useState(false);
  const { login, isLoading, error, clearError } = useAuth();
  const navigate = useNavigate();

  const urlParams = new URLSearchParams(window.location.search);
  const urlReason = urlParams.get('reason');
  const reasonMessage = !reasonDismissed && urlReason && REASON_MESSAGES[urlReason] ? REASON_MESSAGES[urlReason] : null;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reason = params.get('reason');
    if (reason && REASON_MESSAGES[reason]) {
      params.delete('reason');
      const newUrl = params.toString() ? `?${params.toString()}` : window.location.pathname;
      window.history.replaceState(null, '', newUrl);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('[Login] Submitting login form');
    try {
      await login(email, password);
      console.log('[Login] Login successful, navigating to /');
      navigate('/');
    } catch (err) {
      console.error('[Login] Login failed:', err);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface">
      <Card className="mx-auto max-w-sm w-full">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-semibold">Ebee</CardTitle>
          <CardDescription className="text-sm text-muted-foreground">Sign in to your account</CardDescription>
        </CardHeader>
        <CardContent className="relative">
          {isLoading && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/80 rounded-b-xl">
              <Loader2 className="h-8 w-8 animate-spin text-brand-green" />
              <p className="mt-3 text-sm text-muted-foreground">Signing in...</p>
            </div>
          )}

          {reasonMessage && (
            <div className="mb-4 flex items-center justify-between bg-amber-50 text-amber-800 border border-amber-200 p-3 rounded-md text-sm">
              <span>{reasonMessage}</span>
              <button onClick={() => setReasonDismissed(true)} className="ml-2 text-amber-800 hover:text-amber-600 font-bold">×</button>
            </div>
          )}
          {error && (
            <div className="mb-4 flex items-center justify-between bg-destructive/10 text-destructive p-3 rounded-md text-sm">
              <span>{error}</span>
              <button onClick={clearError} className="ml-2 text-destructive hover:text-destructive/80 font-bold">×</button>
            </div>
          )}

          <form onSubmit={handleSubmit} className={`space-y-4 ${isLoading ? 'pointer-events-none opacity-50' : ''}`}>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@ebee.com"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? 'Signing in...' : 'Sign in'}
            </Button>
            <p className="text-center text-sm">
              <Link to="/forgot-password" className="text-brand-green hover:underline">Forgot password?</Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
