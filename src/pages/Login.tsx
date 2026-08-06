import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react'
import { EyeIcon, EyeOffIcon } from '@animateicons/react/lucide';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/lib/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import loginVector from '@/assets/loginvector.png';

const REASON_MESSAGES: Record<string, string> = {
  session_expired: 'Your session has expired. Please sign in again.',
  forbidden: 'Access denied.',
  network_error: 'Unable to connect to the server. Please check your connection and try again.',
};

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { login, isLoading, error, clearError } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reason = params.get('reason');
    if (reason) {
      const msg = REASON_MESSAGES[reason];
      if (msg) toast.warning(msg);
      params.delete('reason');
      const newUrl = params.toString() ? `?${params.toString()}` : window.location.pathname;
      window.history.replaceState(null, '', newUrl);
    }
  }, []);

  useEffect(() => {
    if (error) {
      toast.error(error);
      clearError();
    }
  }, [error, clearError]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      console.error('[Login] Login failed:', err);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <div className="flex w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-xl">
        {/* Left side - Image */}
        <div className="hidden w-1/2 items-center justify-center bg-gradient-to-br from-brand-green/10 to-brand-green/5 p-8 md:flex">
          <img
            src={loginVector}
            alt="Login illustration"
            className="h-auto w-full max-w-[400px] object-contain"
          />
        </div>

        {/* Right side - Form */}
        <div className="flex w-full flex-col justify-center p-8 md:w-1/2 md:p-12">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-8 text-center">
              <h1 className="text-3xl font-bold text-foreground">Ebee</h1>
              <p className="mt-2 text-sm text-muted-foreground">Sign in to your account</p>
            </div>

            <div className="relative">
              {isLoading && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/80 rounded-xl">
                  <Loader2 className="h-8 w-8 animate-spin text-brand-green" />
                  <p className="mt-3 text-sm text-muted-foreground">Signing in...</p>
                </div>
              )}

              <form onSubmit={handleSubmit} className={`space-y-5 ${isLoading ? 'pointer-events-none opacity-50' : ''}`}>
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-medium">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@ebee.com"
                    required
                    className="h-11"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-sm font-medium">Password</Label>
                    <Link to="/forgot-password" className="text-xs text-brand-green hover:underline">
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      className="h-11 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Button type="submit" className="w-full h-11" disabled={isLoading}>
                  {isLoading ? 'Signing in...' : 'Sign in'}
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
