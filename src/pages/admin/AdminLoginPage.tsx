import React, {useState} from 'react';
import {useNavigate, Link} from 'react-router-dom';
import {
  ShieldCheck,
  KeyRound,
  Mail,
  Phone,
  Lock,
  UserCheck,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import {useAuth, type AuthUser} from '../../context/AuthContext';
import type {Tenant} from '../../types/models';
import {useToast} from '../../components/ToastContext';

export function AdminLoginPage() {
  const {setupRequired, setSession} = useAuth();
  const {showToast} = useToast();
  const navigate = useNavigate();

  const [authTab, setAuthTab] = useState<'password' | 'otp'>('password');
  const [submitting, setSubmitting] = useState(false);

  // Setup / Email+Password fields
  const [name, setName] = useState('Manikanta Wheels Owner');
  const [email, setEmail] = useState('owner@tyremafia.in');
  const [phone, setPhone] = useState('7729026218');
  const [password, setPassword] = useState('');

  // OTP fields
  const [otpPhone, setOtpPhone] = useState('7729026218');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  const handleFirstRunSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      showToast('Validation Error', 'Password must be at least 6 characters', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          name,
          email,
          phone,
          password,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        token?: string;
        user?: AuthUser;
        tenant?: Tenant;
        allTenants?: {id: string; slug: string; brandName: string; subtitle?: string}[];
      };
      if (!res.ok || !data.token || !data.user || !data.tenant) {
        showToast('Setup Failed', data.error || 'Unable to complete setup', 'error');
        return;
      }
      setSession(data.token, data.user, data.tenant, data.allTenants || []);
      showToast('Owner Account Claimed', `Welcome to ${data.tenant.brandName} Admin`);
      navigate('/admin');
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Setup error', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email, password}),
      });
      const data = (await res.json()) as {
        error?: string;
        token?: string;
        user?: AuthUser;
        tenant?: Tenant;
        allTenants?: {id: string; slug: string; brandName: string; subtitle?: string}[];
      };
      if (!res.ok || !data.token || !data.user || !data.tenant) {
        showToast('Login Failed', data.error || 'Invalid credentials', 'error');
        return;
      }
      setSession(data.token, data.user, data.tenant, data.allTenants || []);
      showToast('Signed In', `Welcome back, ${data.user.name}`);
      navigate('/admin');
    } catch (err) {
      showToast('Login Error', err instanceof Error ? err.message : 'Login error', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async () => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({phone: otpPhone}),
      });
      const data = (await res.json()) as {error?: string; devOtpPreview?: string};
      if (!res.ok) {
        showToast('OTP Error', data.error || 'Could not send OTP', 'error');
        return;
      }
      setOtpSent(true);
      if (data.devOtpPreview) {
        setDevOtpHint(data.devOtpPreview);
        setOtpCode(data.devOtpPreview);
      }
      showToast('OTP Dispatched', `Verification code sent to +91 ${otpPhone}`);
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Failed to request OTP', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({phone: otpPhone, otp: otpCode}),
      });
      const data = (await res.json()) as {
        error?: string;
        token?: string;
        user?: AuthUser;
        tenant?: Tenant;
        allTenants?: {id: string; slug: string; brandName: string; subtitle?: string}[];
      };
      if (!res.ok || !data.token || !data.user || !data.tenant) {
        showToast('OTP Failed', data.error || 'Invalid OTP code', 'error');
        return;
      }
      setSession(data.token, data.user, data.tenant, data.allTenants || []);
      showToast('Phone Verified', `Welcome, ${data.user.name}`);
      navigate('/admin');
    } catch (err) {
      showToast('Verification Error', err instanceof Error ? err.message : 'Error', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-[#111827] flex flex-col justify-center items-center p-4">
      <div className="max-w-md w-full bg-white border border-[#e5e7eb] rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#ffd60a] text-black flex items-center justify-center font-display italic font-extrabold text-lg">
              CP
            </span>
            <div>
              <div className="font-bold text-sm leading-tight">CouponHub · Business Portal</div>
              <div className="text-[11px] text-[#6b7280]">Tyre Mafia Siddipet (Manikanta Wheels)</div>
            </div>
          </div>
          <Link
            to="/o/tyre-mafia-siddipet/new-year-special-offer"
            className="text-xs font-semibold text-[#6b7280] hover:text-[#111827] underline"
          >
            Customer Offer
          </Link>
        </div>

        {setupRequired ? (
          /* First-Run Admin Claim Flow (No Hardcoded Default Password) */
          <form onSubmit={handleFirstRunSetup}>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 mb-4 flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900 leading-relaxed">
                <strong className="block font-bold">First-Run Owner Claim</strong>
                Set your owner email and password to claim administrative access for{' '}
                <b>Tyre Mafia Siddipet</b>. Your password is hashed on the server.
              </div>
            </div>

            <label className="block text-xs font-semibold text-[#6b7280] mt-2.5 mb-1">
              Owner Name
            </label>
            <div className="relative">
              <UserCheck className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#e5e7eb] text-[13px] outline-none focus:border-neutral-900"
              />
            </div>

            <label className="block text-xs font-semibold text-[#6b7280] mt-2.5 mb-1">
              Owner Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#e5e7eb] text-[13px] outline-none focus:border-neutral-900"
              />
            </div>

            <label className="block text-xs font-semibold text-[#6b7280] mt-2.5 mb-1">
              Owner Mobile (10-digit for OTP login)
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
              <input
                type="tel"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#e5e7eb] text-[13px] outline-none focus:border-neutral-900"
              />
            </div>

            <label className="block text-xs font-semibold text-[#6b7280] mt-2.5 mb-1">
              Create Owner Password (min 6 chars) *
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5" />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Choose a strong password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#e5e7eb] text-[13px] outline-none focus:border-neutral-900"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-4 py-2.5 px-4 rounded-lg bg-[#111827] hover:bg-neutral-800 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Claiming Owner Account...</span>
                </>
              ) : (
                <>
                  <span>Claim Owner Access &amp; Open Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        ) : (
          /* Standard Login Flow (Email + Password OR Phone OTP) */
          <div>
            <div className="grid grid-cols-2 gap-1.5 bg-[#f3f4f6] p-1 rounded-lg mb-4">
              <button
                type="button"
                onClick={() => setAuthTab('password')}
                className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                  authTab === 'password'
                    ? 'bg-white text-[#111827] shadow-2xs'
                    : 'text-[#6b7280] hover:text-[#111827]'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Email &amp; Password</span>
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('otp')}
                className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                  authTab === 'otp'
                    ? 'bg-white text-[#111827] shadow-2xs'
                    : 'text-[#6b7280] hover:text-[#111827]'
                }`}
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Mobile OTP</span>
              </button>
            </div>

            {authTab === 'password' ? (
              <form onSubmit={handlePasswordLogin}>
                <label className="block text-xs font-semibold text-[#6b7280] mt-2 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] text-[13px] outline-none focus:border-neutral-900"
                />

                <label className="block text-xs font-semibold text-[#6b7280] mt-2.5 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] text-[13px] outline-none focus:border-neutral-900"
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full mt-4 py-2.5 px-4 rounded-lg bg-[#111827] hover:bg-neutral-800 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <span>Sign In to Dashboard</span>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp}>
                <label className="block text-xs font-semibold text-[#6b7280] mt-2 mb-1">
                  Registered Mobile Number (10 digits)
                </label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    maxLength={10}
                    required
                    value={otpPhone}
                    onChange={(e) => setOtpPhone(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg border border-[#e5e7eb] text-[13px] outline-none focus:border-neutral-900"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleRequestOtp()}
                    className="px-3 py-2 rounded-lg bg-neutral-100 hover:bg-neutral-200 border border-[#e5e7eb] text-xs font-semibold cursor-pointer"
                  >
                    {otpSent ? 'Resend OTP' : 'Send OTP'}
                  </button>
                </div>

                {devOtpHint && (
                  <div className="mt-2.5 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                    Preview Sandbox OTP Code: <b className="font-mono">{devOtpHint}</b>
                  </div>
                )}

                {otpSent && (
                  <>
                    <label className="block text-xs font-semibold text-[#6b7280] mt-3 mb-1">
                      Enter 6-Digit OTP
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] text-[13px] font-mono tracking-widest outline-none focus:border-neutral-900"
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full mt-4 py-2.5 px-4 rounded-lg bg-[#111827] hover:bg-neutral-800 text-white font-semibold text-xs cursor-pointer"
                    >
                      Verify OTP &amp; Sign In
                    </button>
                  </>
                )}
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
