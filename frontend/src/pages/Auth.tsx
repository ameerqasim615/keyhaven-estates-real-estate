import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../context/AppContext';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto grid max-w-6xl gap-10 px-4 pb-8 pt-32 sm:px-6 lg:grid-cols-2 lg:items-center">
      <section className="relative hidden overflow-hidden rounded-[32px] lg:block">
        <img src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1400&q=80" alt="Beautiful modern home" className="h-[640px] w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-transparent to-transparent" />
        <blockquote className="absolute bottom-8 left-8 right-8 text-cream">
          <p className="font-display text-3xl font-semibold leading-snug">“Keyhaven verified every document before we even visited. The smoothest home purchase we have made.”</p>
          <footer className="mt-3 text-sm text-cream/75">— Fatima & Ahmed, Lahore</footer>
        </blockquote>
      </section>
      <section className="card p-8 sm:p-10">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-brass"><KeyRound className="h-6 w-6" /></span>
        <h1 className="mt-5 font-display text-4xl font-semibold">{title}</h1>
        <p className="mt-2 text-ink/60">{subtitle}</p>
        {children}
      </section>
    </main>
  );
}

export function Login() {
  const { login, toast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const from = (location.state as any)?.from || '/dashboard';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast('Enter a valid email address.', 'error');
    if (!password) return toast('Enter your password.', 'error');
    setBusy(true);
    try {
      const u = await login(email.trim(), password);
      toast(`Welcome back, ${u.name.split(' ')[0]}.`);
      navigate(u.role === 'admin' && from === '/dashboard' ? '/admin' : from, { replace: true });
    } catch (err: any) { toast(err.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to manage listings, favorites and inquiries.">
      <form onSubmit={submit} className="mt-8 space-y-5">
        <div><label className="label" htmlFor="li-email">Email</label>
          <input id="li-email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div><label className="label" htmlFor="li-pass">Password</label>
          <div className="relative">
            <input id="li-pass" type={show ? 'text' : 'password'} autoComplete="current-password" className="input !pr-12" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-ink/50" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div></div>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="mt-6 text-center text-sm text-ink/60">New to Keyhaven? <Link to="/register" className="font-bold text-pine underline">Create an account</Link></p>
    </AuthShell>
  );
}

export function Register() {
  const { register, toast } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return toast('Please enter your full name.', 'error');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return toast('Enter a valid email address.', 'error');
    if (form.password.length < 8) return toast('Password must be at least 8 characters.', 'error');
    if (form.password !== form.confirm) return toast('Passwords do not match.', 'error');
    setBusy(true);
    try {
      const u = await register(form.name.trim(), form.email.trim(), form.password, form.phone || undefined);
      toast(`Welcome to Keyhaven, ${u.name.split(' ')[0]}.`);
      navigate('/dashboard', { replace: true });
    } catch (err: any) { toast(err.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Create your account" subtitle="Save favorites, submit listings and track inquiries — free forever.">
      <form onSubmit={submit} className="mt-8 space-y-5">
        <div><label className="label" htmlFor="rg-name">Full name</label>
          <input id="rg-name" autoComplete="name" className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} required /></div>
        <div><label className="label" htmlFor="rg-email">Email</label>
          <input id="rg-email" type="email" autoComplete="email" className="input" value={form.email} onChange={(e) => set({ email: e.target.value })} required /></div>
        <div><label className="label" htmlFor="rg-phone">Phone (optional)</label>
          <input id="rg-phone" autoComplete="tel" className="input" placeholder="+92 3xx xxxxxxx" value={form.phone} onChange={(e) => set({ phone: e.target.value })} /></div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div><label className="label" htmlFor="rg-pass">Password</label>
            <input id="rg-pass" type="password" autoComplete="new-password" className="input" value={form.password} onChange={(e) => set({ password: e.target.value })} required />
            <p className="mt-1 text-xs text-ink/50">At least 8 characters.</p></div>
          <div><label className="label" htmlFor="rg-confirm">Confirm password</label>
            <input id="rg-confirm" type="password" autoComplete="new-password" className="input" value={form.confirm} onChange={(e) => set({ confirm: e.target.value })} required /></div>
        </div>
        <button className="btn-brass w-full" disabled={busy}>{busy ? 'Creating account…' : 'Create free account'}</button>
      </form>
      <p className="mt-6 text-center text-sm text-ink/60">Already have an account? <Link to="/login" className="font-bold text-pine underline">Log in</Link></p>
    </AuthShell>
  );
}
