import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bath, BedDouble, CalendarDays, Check, ChevronLeft, Heart, MapPin, Phone, Mail, Ruler, Send, Share2, Star } from 'lucide-react';
import { api, type Property } from '../lib/api';
import { formatPrice, titleCase, formatDate, FALLBACK_IMG } from '../lib/format';
import { PropertyCard, ErrorBox, Spinner, StatusBadge } from '../components/ui';
import { useApp } from '../context/AppContext';

export default function PropertyDetail() {
  const { slug } = useParams();
  const { user, toast } = useApp();
  const [p, setP] = useState<Property | null>(null);
  const [error, setError] = useState('');
  const [imgIdx, setImgIdx] = useState(0);
  const [fav, setFav] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [sending, setSending] = useState(false);

  const load = () => {
    setError(''); setP(null); setImgIdx(0);
    api<{ data: Property }>(`/api/properties/${slug}`)
      .then((r) => { setP(r.data); setFav(!!r.data.is_favorite); document.title = `${r.data.title} — Keyhaven Estates`; })
      .catch((e) => setError(e.message));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [slug]);
  useEffect(() => { if (user) setForm((f) => ({ ...f, name: f.name || user.name, email: f.email || user.email })); }, [user]);

  if (error) return <main className="mx-auto max-w-4xl px-4 pt-36"><ErrorBox message={error} retry={load} /><p className="mt-6 text-center"><Link className="font-bold text-pine underline" to="/properties">Back to all listings</Link></p></main>;
  if (!p) return <main className="pt-32"><Spinner label="Loading property…" /></main>;

  const images = p.images.length ? p.images : [{ url: FALLBACK_IMG, alt: p.title }];
  const toggleFav = async () => {
    if (!user) { toast('Log in to save favorites.', 'error'); return; }
    try { const r = await api<{ favorite: boolean; message: string }>(`/api/favorites/${p.id}`, { method: 'POST' }); setFav(r.favorite); toast(r.message); }
    catch (e: any) { toast(e.message, 'error'); }
  };
  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.href); toast('Listing link copied.'); }
    catch { toast('Copy the address bar link to share.', 'error'); }
  };
  const sendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return toast('Please enter your name.', 'error');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return toast('Enter a valid email address.', 'error');
    if (form.message.trim().length < 5) return toast('Please write a short message (at least 5 characters).', 'error');
    setSending(true);
    try {
      const r = await api<{ message: string }>('/api/inquiries', { method: 'POST', body: JSON.stringify({ ...form, property_id: p.id }) });
      toast(r.message);
      setForm((f) => ({ ...f, message: '' }));
    } catch (err: any) { toast(err.message, 'error'); } finally { setSending(false); }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 pt-28 sm:px-6">
      <Link to="/properties" className="inline-flex items-center gap-1 text-sm font-bold text-pine hover:underline"><ChevronLeft className="h-4 w-4" /> All listings</Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.28em] text-brassdark">{titleCase(p.property_type)} · {p.listing_type === 'buy' ? 'For sale' : 'For rent'}</p>
          <h1 className="mt-1 font-display text-4xl font-semibold sm:text-5xl">{p.title}</h1>
          <p className="mt-2 flex items-center gap-1.5 text-ink/65"><MapPin className="h-5 w-5 text-moss" /> {p.address || `${p.area}, ${p.city}`}</p>
        </div>
        <div className="flex items-center gap-2">
          {p.status !== 'approved' && <StatusBadge status={p.status} />}
          <button className="btn-ghost" onClick={share}><Share2 className="h-4 w-4" /> Share</button>
          <button className="btn-ghost" onClick={toggleFav}><Heart className={`h-4 w-4 ${fav ? 'fill-red-500 text-red-500' : ''}`} /> {fav ? 'Saved' : 'Save'}</button>
        </div>
      </div>

      {/* Gallery */}
      <section className="mt-8 grid gap-3 lg:grid-cols-[2fr_1fr]" aria-label="Property gallery">
        <div className="relative overflow-hidden rounded-[28px] bg-parchment">
          <img key={images[imgIdx].url} src={images[imgIdx].url} alt={images[imgIdx].alt || p.title}
            onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }}
            className="aspect-[16/10] w-full object-cover rise" />
          {p.featured && <span className="badge absolute left-4 top-4 bg-brass text-ink"><Star className="h-3 w-3" /> Featured</span>}
          <div className="absolute bottom-4 left-4 rounded-full bg-ink/90 px-5 py-2.5 font-display text-2xl font-bold text-cream">
            {formatPrice(p.price, p.listing_type)}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 lg:grid-cols-1">
          {images.map((im, i) => (
            <button key={im.url + i} onClick={() => setImgIdx(i)} aria-label={`View photo ${i + 1}`}
              className={`overflow-hidden rounded-3xl ring-offset-2 transition ${i === imgIdx ? 'ring-4 ring-brass' : 'opacity-75 hover:opacity-100'}`}>
              <img src={im.url} alt={im.alt || p.title} loading="lazy" onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }}
                className="aspect-[16/10] h-full w-full bg-parchment object-cover lg:aspect-[16/7]" />
            </button>
          ))}
        </div>
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
        <section>
          <div className="card grid grid-cols-2 gap-6 p-7 sm:grid-cols-4">
            {[
              { icon: BedDouble, v: p.bedrooms || '—', l: 'Bedrooms' },
              { icon: Bath, v: p.bathrooms || '—', l: 'Bathrooms' },
              { icon: Ruler, v: p.area_sqft ? p.area_sqft.toLocaleString() : '—', l: 'Sq ft' },
              { icon: CalendarDays, v: formatDate(p.created_at), l: 'Listed' },
            ].map((s) => (
              <div key={s.l}><s.icon className="h-6 w-6 text-moss" /><p className="mt-2 font-display text-2xl font-bold">{s.v}</p><p className="text-sm text-ink/55">{s.l}</p></div>
            ))}
          </div>
          <h2 className="mt-10 font-display text-3xl font-semibold">About this home</h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-ink/75">{p.description}</p>
          {p.features.length > 0 && (
            <>
              <h2 className="mt-10 font-display text-3xl font-semibold">Features & amenities</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 font-medium shadow-sm">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-parchment text-pine"><Check className="h-4 w-4" /></span>{f}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {/* Agent + inquiry */}
        <aside className="space-y-6">
          <div className="card p-7">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-brassdark">Listed by</p>
            <div className="mt-4 flex items-center gap-4">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ink font-display text-2xl font-bold text-brass">
                {(p.agent_name || p.owner_name || 'K')[0]}
              </span>
              <div>
                <p className="font-display text-xl font-semibold">{p.agent_name || p.owner_name || 'Keyhaven Estates'}</p>
                <p className="text-sm text-ink/55">Keyhaven verified agent</p>
              </div>
            </div>
            {p.agent_phone && <a href={`tel:${p.agent_phone}`} className="btn-ghost mt-5 w-full"><Phone className="h-4 w-4" /> {p.agent_phone}</a>}
            {p.agent_email && <a href={`mailto:${p.agent_email}`} className="btn-ghost mt-2 w-full"><Mail className="h-4 w-4" /> {p.agent_email}</a>}
          </div>

          <form onSubmit={sendInquiry} className="card p-7" aria-label="Contact agent">
            <h2 className="font-display text-2xl font-semibold">Ask about this home</h2>
            <p className="mt-1 text-sm text-ink/60">Send an inquiry and our team will reply shortly.</p>
            <div className="mt-5 space-y-4">
              <div><label className="label" htmlFor="iq-name">Your name *</label>
                <input id="iq-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
              <div><label className="label" htmlFor="iq-email">Email *</label>
                <input id="iq-email" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
              <div><label className="label" htmlFor="iq-phone">Phone (optional)</label>
                <input id="iq-phone" className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div><label className="label" htmlFor="iq-msg">Message *</label>
                <textarea id="iq-msg" rows={4} className="input resize-none" placeholder="Assalam o alaikum, I would like to schedule a viewing…"
                  value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required /></div>
              <button className="btn-brass w-full" disabled={sending}><Send className="h-4 w-4" /> {sending ? 'Sending…' : 'Send inquiry'}</button>
            </div>
          </form>
        </aside>
      </div>

      {p.similar && p.similar.length > 0 && (
        <section className="mt-20">
          <h2 className="font-display text-4xl font-semibold">Similar homes</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {p.similar.map((s) => <PropertyCard key={s.id} p={s} />)}
          </div>
        </section>
      )}
    </main>
  );
}
