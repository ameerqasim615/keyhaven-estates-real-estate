import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ShieldCheck, KeyRound, HandCoins, Building2, ArrowRight, BadgeCheck, CalendarCheck, FileCheck2 } from 'lucide-react';
import { api, type Paged, type Property } from '../lib/api';
import { PropertyCard, CardSkeleton, ErrorBox } from '../components/ui';

interface Meta { cities: { city: string; n: number }[]; agents: any[]; stats: { listings: number; users: number; cities: number } }

export default function Home() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'buy' | 'rent'>('buy');
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('');
  const [type, setType] = useState('');
  const [featured, setFeatured] = useState<Property[] | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    api<Paged<Property>>('/api/properties?featured=1&limit=6').then((r) => setFeatured(r.data)).catch((e) => setError(e.message));
    api<Meta>('/api/meta').then(setMeta).catch(() => {});
  };
  useEffect(load, []);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams({ listing_type: tab });
    if (search) p.set('search', search);
    if (city) p.set('city', city);
    if (type) p.set('property_type', type);
    navigate(`/properties?${p.toString()}`);
  };

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden bg-ink text-cream">
        <img src="https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=2000&q=80" alt="Modern villa at dusk"
          className="absolute inset-0 h-full w-full object-cover opacity-45" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-36 sm:px-6 lg:pb-28 lg:pt-44">
          <p className="rise text-xs font-bold uppercase tracking-[0.35em] text-brass">Verified · Transparent · Guided</p>
          <h1 className="rise mt-4 max-w-3xl font-display text-5xl font-semibold leading-[1.05] sm:text-6xl lg:text-7xl" style={{ animationDelay: '.08s' }}>
            Find the home your life has been waiting for.
          </h1>
          <p className="rise mt-5 max-w-xl text-lg text-cream/80" style={{ animationDelay: '.16s' }}>
            Hand-checked villas, apartments and family homes to buy or rent — with honest pricing and an agent beside you at every step.
          </p>

          <form onSubmit={submitSearch} className="rise mt-10 max-w-4xl rounded-[28px] bg-cream p-3 text-ink shadow-2xl" style={{ animationDelay: '.24s' }}>
            <div className="flex gap-2 px-2 pt-1" role="tablist" aria-label="Listing type">
              {(['buy', 'rent'] as const).map((t) => (
                <button type="button" key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                  className={`rounded-full px-5 py-2 text-sm font-bold capitalize transition ${tab === t ? 'bg-ink text-cream' : 'text-ink/60 hover:bg-parchment'}`}>
                  {t === 'buy' ? 'Buy' : 'Rent'}
                </button>
              ))}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
              <input className="input !rounded-2xl" placeholder="Search area, project or keyword…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search keyword" />
              <select className="input !rounded-2xl" value={city} onChange={(e) => setCity(e.target.value)} aria-label="City">
                <option value="">All cities</option>
                {(meta?.cities || []).map((c) => <option key={c.city} value={c.city}>{c.city}</option>)}
              </select>
              <select className="input !rounded-2xl" value={type} onChange={(e) => setType(e.target.value)} aria-label="Property type">
                <option value="">Any type</option>
                {['house', 'apartment', 'villa', 'townhouse', 'penthouse', 'plot', 'office'].map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}
              </select>
              <button className="btn-brass !rounded-2xl !px-7" type="submit"><Search className="h-5 w-5" /> Search</button>
            </div>
          </form>

          <dl className="mt-12 flex flex-wrap gap-x-12 gap-y-6">
            {[
              [meta ? `${meta.stats.listings}+` : '—', 'Verified listings'],
              [meta ? `${meta.stats.cities}` : '—', 'Cities covered'],
              ['100%', 'Document-checked'],
            ].map(([v, l]) => (
              <div key={l}><dt className="sr-only">{l}</dt><dd className="font-display text-4xl font-bold text-brass">{v}</dd><dd className="mt-1 text-sm text-cream/70">{l}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      {/* Buy / Rent / Sell */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { icon: KeyRound, title: 'Buy a home', text: 'Ownership-verified houses, villas and apartments with clear titles and guided transfer.', to: '/properties?listing_type=buy', cta: 'Browse homes for sale' },
            { icon: Building2, title: 'Rent with ease', text: 'Furnished and unfurnished rentals with fair agreements and responsive landlords.', to: '/properties?listing_type=rent', cta: 'Browse rentals' },
            { icon: HandCoins, title: 'Sell with us', text: 'List your property in minutes. Our team reviews, photographs and markets it for you.', to: '/sell', cta: 'List your property' },
          ].map((c) => (
            <article key={c.title} className="card group p-8 transition hover:-translate-y-1">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-parchment text-pine transition group-hover:bg-ink group-hover:text-brass"><c.icon className="h-7 w-7" /></span>
              <h2 className="mt-5 font-display text-2xl font-semibold">{c.title}</h2>
              <p className="mt-2 leading-relaxed text-ink/65">{c.text}</p>
              <Link to={c.to} className="mt-5 inline-flex items-center gap-2 font-bold text-pine hover:gap-3 transition-all">{c.cta} <ArrowRight className="h-4 w-4" /></Link>
            </article>
          ))}
        </div>
      </section>

      {/* Featured */}
      <section className="mx-auto max-w-7xl px-4 pb-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-brassdark">Handpicked for you</p>
            <h2 className="mt-2 font-display text-4xl font-semibold">Featured residences</h2>
          </div>
          <Link to="/properties" className="btn-ghost">View all listings <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="mt-10">
          {error ? <ErrorBox message={error} retry={load} /> : !featured ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <CardSkeleton key={i} />)}</div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((p) => <PropertyCard key={p.id} p={p} />)}
            </div>
          )}
        </div>
      </section>

      {/* Cities */}
      {meta && meta.cities.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="font-display text-4xl font-semibold">Explore by city</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {meta.cities.map((c, i) => (
              <Link key={c.city} to={`/properties?city=${encodeURIComponent(c.city)}`}
                className={`group relative overflow-hidden rounded-3xl p-7 text-cream transition hover:-translate-y-1 ${i % 2 ? 'bg-pine' : 'bg-ink'}`}>
                <p className="font-display text-3xl font-semibold">{c.city}</p>
                <p className="mt-1 text-sm text-cream/70">{c.n} verified listing{c.n === 1 ? '' : 's'}</p>
                <ArrowRight className="mt-6 h-5 w-5 text-brass transition group-hover:translate-x-1.5" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* How it works */}
      <section className="bg-parchment/70 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-brassdark">The Keyhaven way</p>
          <h2 className="mt-2 max-w-2xl font-display text-4xl font-semibold">Every listing checked. Every step guided.</h2>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {[
              { icon: FileCheck2, step: '01', title: 'Documents verified', text: 'Ownership papers and approvals are checked before a listing ever goes live on Keyhaven.' },
              { icon: CalendarCheck, step: '02', title: 'Guided viewings', text: 'Book a viewing through the agent on the listing page. No pressure, no hidden charges.' },
              { icon: BadgeCheck, step: '03', title: 'Transparent closing', text: 'Clear pricing, written agreements and support until keys change hands.' },
            ].map((s) => (
              <article key={s.step} className="relative">
                <span className="font-display text-6xl font-bold text-brass/40">{s.step}</span>
                <s.icon className="mt-3 h-8 w-8 text-pine" />
                <h3 className="mt-3 font-display text-2xl font-semibold">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-ink/65">{s.text}</p>
              </article>
            ))}
          </div>
          <div className="mt-14 flex flex-col items-start justify-between gap-6 rounded-[32px] bg-ink p-8 text-cream sm:p-12 lg:flex-row lg:items-center">
            <div>
              <h3 className="font-display text-3xl font-semibold">Selling a home?</h3>
              <p className="mt-2 max-w-lg text-cream/75">Create a free account, submit your property, and our team will review and publish it after verification.</p>
            </div>
            <Link to="/sell" className="btn-brass shrink-0"><ShieldCheck className="h-5 w-5" /> List your property</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
