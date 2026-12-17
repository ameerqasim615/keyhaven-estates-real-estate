import { Link } from 'react-router-dom';
import { Bath, BedDouble, Heart, MapPin, Ruler, Star, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';
import type { Property } from '../lib/api';
import { formatPrice, titleCase, FALLBACK_IMG } from '../lib/format';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { useState } from 'react';

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    approved: 'bg-emerald-100 text-emerald-800', pending: 'bg-amber-100 text-amber-800',
    rejected: 'bg-red-100 text-red-800', sold: 'bg-ink text-cream', rented: 'bg-ink text-cream',
    new: 'bg-sky-100 text-sky-800', contacted: 'bg-amber-100 text-amber-800', closed: 'bg-stone-200 text-stone-700',
  };
  return <span className={`badge ${styles[status] || 'bg-stone-200 text-stone-700'}`}>{titleCase(status)}</span>;
}

export function PropertyCard({ p, onFavChange }: { p: Property; onFavChange?: (id: number, fav: boolean) => void }) {
  const { user, toast } = useApp();
  const [fav, setFav] = useState(!!p.is_favorite);
  const [busy, setBusy] = useState(false);
  const toggleFav = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!user) { toast('Log in to save favorites.', 'error'); return; }
    setBusy(true);
    try {
      const r = await api<{ favorite: boolean; message: string }>(`/api/favorites/${p.id}`, { method: 'POST' });
      setFav(r.favorite); onFavChange?.(p.id, r.favorite); toast(r.message);
    } catch (err: any) { toast(err.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <article className="card group overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-20px_rgba(16,35,28,0.45)]">
      <Link to={`/properties/${p.slug}`} className="block">
        <div className="relative aspect-[16/10] overflow-hidden bg-parchment">
          <img src={p.images[0]?.url || FALLBACK_IMG} alt={p.images[0]?.alt || p.title} loading="lazy"
            onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }}
            className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
          <div className="absolute left-3 top-3 flex gap-2">
            <span className="badge bg-ink/90 text-cream">{p.listing_type === 'buy' ? 'For Sale' : 'For Rent'}</span>
            {p.featured && <span className="badge bg-brass text-ink"><Star className="h-3 w-3" /> Featured</span>}
          </div>
          <button onClick={toggleFav} disabled={busy} aria-label={fav ? 'Remove from favorites' : 'Save to favorites'}
            className="absolute right-3 top-3 rounded-full bg-white/90 p-2.5 shadow transition hover:scale-110">
            <Heart className={`h-5 w-5 ${fav ? 'fill-red-500 text-red-500' : 'text-ink'}`} />
          </button>
          <div className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3.5 py-1.5 font-display text-lg font-bold text-ink shadow">
            {formatPrice(p.price, p.listing_type)}
          </div>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brassdark">{titleCase(p.property_type)} · {p.city}</p>
          <h3 className="mt-1 font-display text-xl font-semibold leading-snug">{p.title}</h3>
          <p className="mt-1 flex items-center gap-1 text-sm text-ink/60"><MapPin className="h-4 w-4 shrink-0" /> {p.area}{p.area ? ', ' : ''}{p.city}</p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-ink/10 pt-4 text-sm font-medium text-ink/75">
            {p.bedrooms > 0 && <span className="flex items-center gap-1.5"><BedDouble className="h-4 w-4 text-moss" /> {p.bedrooms} Beds</span>}
            {p.bathrooms > 0 && <span className="flex items-center gap-1.5"><Bath className="h-4 w-4 text-moss" /> {p.bathrooms} Baths</span>}
            {p.area_sqft > 0 && <span className="flex items-center gap-1.5"><Ruler className="h-4 w-4 text-moss" /> {p.area_sqft.toLocaleString()} sq ft</span>}
          </div>
        </div>
      </Link>
    </article>
  );
}

export function CardSkeleton() {
  return <div className="card overflow-hidden"><div className="skeleton aspect-[16/10]" /><div className="space-y-3 p-5"><div className="skeleton h-4 w-1/3 rounded" /><div className="skeleton h-6 w-4/5 rounded" /><div className="skeleton h-4 w-1/2 rounded" /></div></div>;
}

export function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="card flex flex-col items-center gap-3 p-10 text-center" role="alert">
      <AlertTriangle className="h-10 w-10 text-brassdark" />
      <p className="max-w-md text-ink/70">{message}</p>
      {retry && <button className="btn-primary" onClick={retry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 p-12 text-center">
      <p className="font-display text-2xl font-semibold">{title}</p>
      <p className="max-w-md text-ink/60">{text}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
      <button className="btn-ghost !px-3" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
        <button key={n} onClick={() => onChange(n)} aria-current={n === page ? 'page' : undefined}
          className={`h-10 w-10 rounded-full text-sm font-bold transition ${n === page ? 'bg-ink text-cream' : 'bg-white text-ink hover:bg-parchment'}`}>{n}</button>
      ))}
      <button className="btn-ghost !px-3" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
    </nav>
  );
}

export function ConfirmDialog({ open, title, text, confirmLabel = 'Delete', busy, onConfirm, onCancel }: {
  open: boolean; title: string; text: string; confirmLabel?: string; busy?: boolean;
  onConfirm: () => void; onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <div className="card w-full max-w-md p-7 rise">
        <h3 className="font-display text-2xl font-semibold">{title}</h3>
        <p className="mt-2 text-sm text-ink/65">{text}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button className="btn-ghost" onClick={onCancel} disabled={busy}>Cancel</button>
          <button className="inline-flex items-center gap-2 rounded-full bg-red-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-800 disabled:opacity-50" onClick={onConfirm} disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return <div className="flex items-center justify-center gap-3 py-16 text-ink/60"><span className="h-6 w-6 animate-spin rounded-full border-[3px] border-ink/20 border-t-brass" /> {label}</div>;
}
