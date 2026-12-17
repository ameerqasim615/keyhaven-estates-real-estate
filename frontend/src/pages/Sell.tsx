import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Camera, HandCoins } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import PropertyForm, { emptyPropertyForm, toPayload, validatePropertyForm, type PropertyFormValues } from '../components/PropertyForm';

export default function Sell() {
  const { user, toast } = useApp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const submit = async (v: PropertyFormValues) => {
    const err = validatePropertyForm(v);
    if (err) return toast(err, 'error');
    setBusy(true);
    try {
      const r = await api<{ message: string; status: string }>('/api/properties', { method: 'POST', body: JSON.stringify(toPayload(v)) });
      toast(r.message);
      navigate('/dashboard');
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 pt-32 sm:px-6">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr]">
        <section>
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-brassdark">Sell or rent out</p>
          <h1 className="mt-2 font-display text-5xl font-semibold leading-tight">List your property with Keyhaven.</h1>
          <p className="mt-4 leading-relaxed text-ink/65">
            Submit your home below. Our team verifies ownership documents, reviews the listing, and publishes it to thousands of buyers and tenants. User listings start as <strong>pending</strong> until approved.
          </p>
          <ul className="mt-8 space-y-5">
            {[
              { icon: ShieldCheck, t: 'Verified & trusted', d: 'Every listing is document-checked, so buyers enquire with confidence.' },
              { icon: Camera, t: 'Presented beautifully', d: 'Add photo links and features — we present your home like a premium residence.' },
              { icon: HandCoins, t: 'No listing fee', d: 'Submitting is free. You only talk to genuine, registered enquirers.' },
            ].map((s) => (
              <li key={s.t} className="flex gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-parchment text-pine"><s.icon className="h-6 w-6" /></span>
                <div><h2 className="font-display text-xl font-semibold">{s.t}</h2><p className="mt-1 text-ink/60">{s.d}</p></div>
              </li>
            ))}
          </ul>
        </section>
        <section className="card p-7 sm:p-9">
          {user ? (
            <>
              <h2 className="font-display text-3xl font-semibold">Property details</h2>
              <p className="mb-7 mt-1 text-sm text-ink/60">Fields marked * are required. Price in Pakistani rupees.</p>
              <PropertyForm initial={emptyPropertyForm} submitLabel="Submit for review" busy={busy} onSubmit={submit} />
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <ShieldCheck className="h-14 w-14 text-brassdark" />
              <h2 className="mt-5 font-display text-3xl font-semibold">Log in to list your property</h2>
              <p className="mt-2 max-w-sm text-ink/60">A free account lets you track your listing's approval, edit it anytime, and receive inquiries.</p>
              <div className="mt-7 flex gap-3">
                <Link to="/login" state={{ from: '/sell' }} className="btn-primary">Log in</Link>
                <Link to="/register" className="btn-brass">Create account</Link>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
