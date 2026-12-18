import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Sparkles, Loader2, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

const DEMO_ACCOUNTS = [
  { label: 'HR Partner', email: 'hr@workzen.ai', role: 'HR' },
  { label: 'Employee', email: 'employee@workzen.ai', role: 'EMPLOYEE' },
  { label: 'Admin', email: 'admin@workzen.ai', role: 'ADMIN' },
];

export function LoginPage() {
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('hr@workzen.ai');
  const [password, setPassword] = useState('WorkZen@2026');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);

  const routeByRole = (role) => {
    if (role === 'ADMIN') navigate('/admin');
    else if (role === 'HR') navigate('/hr/workspace');
    else navigate('/employee');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = isRegister
        ? await register({ email, password, fullName })
        : await login(email, password);
      showToast(`Welcome back, ${user.fullName}!`);
      routeByRole(user.role);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#070B14] text-white">
      <div className="mx-auto flex w-full max-w-md flex-col justify-center px-6 py-12">
        <Link
          to="/"
          className="mb-8 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to WorkZen
        </Link>

        <div className="rounded-3xl border border-slate-800 bg-[#0B1220] p-8 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold">
                {isRegister ? 'Create WorkZen Account' : 'Sign in to WorkZen'}
              </h1>
              <p className="text-xs text-slate-400">Resolve faster. Understand deeper. Prevent smarter.</p>
            </div>
          </div>

          {!isRegister && (
            <div className="mt-6">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Quick Demo Accounts (Password: WorkZen@2026)
              </p>
              <div className="grid grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword('WorkZen@2026');
                    }}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                      email === acc.email
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {isRegister && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">Full Name</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Work Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {isRegister ? 'Create Account' : 'Sign In'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-400">
            {isRegister ? 'Already have an account?' : 'New to ApexNova?'}{' '}
            <button
              type="button"
              onClick={() => setIsRegister((r) => !r)}
              className="font-semibold text-emerald-400 hover:underline"
            >
              {isRegister ? 'Sign in' : 'Register as Employee'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
