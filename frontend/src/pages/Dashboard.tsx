import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Home, Inbox, Pencil, Plus, Trash2, Eye } from 'lucide-react';
import { api, type Inquiry, type Property } from '../lib/api';
import { formatPrice, formatDate, FALLBACK_IMG } from '../lib/format';
import { PropertyCard, EmptyState, ErrorBox, Spinner, StatusBadge, ConfirmDialog } from '../components/ui';
import PropertyForm, { fromProperty, toPayload, validatePropertyForm, type PropertyFormValues } from '../components/PropertyForm';
import { useApp } from '../context/AppContext';

type Tab = 'listings' | 'favorites' | 'inquiries';

export default function Dashboard() {
  const { user, toast } = useApp();
  const [tab, setTab] = useState<Tab>('listings');
  const [listings, setListings] = useState<Property[] | null>(null);
  const [favorites, setFavorites] = useState<Property[] | null>(null);
  const [inquiries, setInquiries] = useState<Inquiry[] | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Property | null>(null);
  const [deleting, setDeleting] = useState<Property | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setError('');
    Promise.all([
      api<{ data: Property[] }>('/api/me/properties'),
      api<{ data: Property[] }>('/api/me/favorites'),
      api<{ data: Inquiry[] }>('/api/me/inquiries'),
    ]).then(([a, b, c]) => { setListings(a.data); setFavorites(b.data); setInquiries(c.data); })
      .catch((e) => setError(e.message));
  };
  useEffect(load, []);

  const saveEdit = async (v: PropertyFormValues) => {
    if (!editing) return;
    const err = validatePropertyForm(v);
    if (err) return toast(err, 'error');
    setBusy(true);
    try {
      const r = await api<{ message: string }>(`/api/properties/${editing.id}`, { method: 'PUT', body: JSON.stringify(toPayload(v)) });
      toast(r.message); setEditing(null); load();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      const r = await api<{ message: string }>(`/api/properties/${deleting.id}`, { method: 'DELETE' });
      toast(r.message); setDeleting(null); load();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  const tabs: { id: Tab; label: string; icon: any; count?: number }[] = [
    { id: 'listings', label: 'My listings', icon: Home, count: listings?.length },
    { id: 'favorites', label: 'Favorites', icon: Heart, count: favorites?.length },
    { id: 'inquiries', label: 'My inquiries', icon: Inbox, count: inquiries?.length },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 pt-32 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-brassdark">Your dashboard</p>
          <h1 className="mt-2 font-display text-5xl font-semibold">Assalam o alaikum, {user?.name.split(' ')[0]}</h1>
          <p className="mt-2 text-ink/60">{user?.email} · <span className="capitalize">{user?.role}</span> account</p>
        </div>
        <Link to="/sell" className="btn-brass"><Plus className="h-5 w-5" /> New listing</Link>
      </div>

      <div className="mt-9 flex flex-wrap gap-2" role="tablist" aria-label="Dashboard sections">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition ${tab === t.id ? 'bg-ink text-cream' : 'bg-white text-ink/65 hover:bg-parchment'}`}>
            <t.icon className="h-4 w-4" /> {t.label}{t.count !== undefined && <span className="rounded-full bg-brass px-2 py-0.5 text-[11px] font-extrabold text-ink">{t.count}</span>}
          </button>
        ))}
      </div>

      <section className="mt-8">
        {error ? <ErrorBox message={error} retry={load} /> : !listings ? <Spinner label="Loading your dashboard…" /> : (
          <>
            {tab === 'listings' && (listings.length === 0 ? (
              <EmptyState title="No listings yet" text="Submit your first property and track its approval right here."
                action={<Link to="/sell" className="btn-brass"><Plus className="h-4 w-4" /> List a property</Link>} />
            ) : (
              <div className="space-y-4">
                {listings.map((p) => (
                  <article key={p.id} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                    <img src={p.images[0]?.url || FALLBACK_IMG} alt={p.title} onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }}
                      className="h-32 w-full rounded-2xl object-cover sm:h-24 sm:w-36" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><h3 className="font-display text-xl font-semibold">{p.title}</h3><StatusBadge status={p.status} /></div>
                      <p className="mt-1 text-sm text-ink/60">{p.area ? `${p.area}, ` : ''}{p.city} · {p.listing_type === 'buy' ? 'For sale' : 'For rent'} · Listed {formatDate(p.created_at)}</p>
                      <p className="mt-1 font-display text-lg font-bold text-pine">{formatPrice(p.price, p.listing_type)}</p>
                      {p.status === 'pending' && <p className="mt-1 text-sm text-amber-700">Waiting for admin review — it will appear publicly once approved.</p>}
                      {p.status === 'rejected' && <p className="mt-1 text-sm text-red-700">This listing was not approved. Edit it and contact our team to re-submit.</p>}
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Link to={`/properties/${p.slug}`} className="btn-ghost !px-3.5" aria-label="View listing"><Eye className="h-4 w-4" /></Link>
                      <button className="btn-ghost !px-3.5" onClick={() => setEditing(p)} aria-label="Edit listing"><Pencil className="h-4 w-4" /></button>
                      <button className="btn-ghost !px-3.5 !text-red-700" onClick={() => setDeleting(p)} aria-label="Delete listing"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </article>
                ))}
              </div>
            ))}

            {tab === 'favorites' && (favorites && favorites.length === 0 ? (
              <EmptyState title="No favorites saved" text="Tap the heart on any listing to keep it here for later."
                action={<Link to="/properties" className="btn-primary">Browse listings</Link>} />
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {favorites?.map((p) => <PropertyCard key={p.id} p={p} onFavChange={(id, fav) => { if (!fav) setFavorites((f) => (f || []).filter((x) => x.id !== id)); }} />)}
              </div>
            ))}

            {tab === 'inquiries' && (inquiries && inquiries.length === 0 ? (
              <EmptyState title="No inquiries sent" text="When you contact an agent about a home, your message will be tracked here."
                action={<Link to="/properties" className="btn-primary">Find a home</Link>} />
            ) : (
              <div className="space-y-4">
                {inquiries?.map((i) => (
                  <article key={i.id} className="card p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-xl font-semibold">
                        {i.property_slug ? <Link className="hover:underline" to={`/properties/${i.property_slug}`}>{i.property_title}</Link> : 'General inquiry'}
                      </h3>
                      <StatusBadge status={i.status} />
                    </div>
                    <p className="mt-2 leading-relaxed text-ink/70">“{i.message}”</p>
                    <p className="mt-3 text-sm text-ink/50">Sent {formatDate(i.created_at)} · {i.email}{i.phone ? ` · ${i.phone}` : ''}</p>
                  </article>
                ))}
              </div>
            ))}
          </>
        )}
      </section>

      {editing && (
        <div className="fixed inset-0 z-[80] overflow-y-auto bg-ink/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Edit listing">
          <div className="card mx-auto my-10 w-full max-w-3xl p-7 sm:p-9 rise">
            <div className="mb-6 flex items-start justify-between gap-4">
              <h2 className="font-display text-3xl font-semibold">Edit listing</h2>
              <button className="btn-ghost !px-4" onClick={() => setEditing(null)}>Close</button>
            </div>
            <PropertyForm initial={fromProperty(editing)} submitLabel="Save changes" busy={busy} onSubmit={saveEdit} />
          </div>
        </div>
      )}

      <ConfirmDialog open={!!deleting} title="Delete this listing?"
        text={`“${deleting?.title}” will be permanently removed, including its photos and favorites. This cannot be undone.`}
        busy={busy} onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />
    </main>
  );
}
