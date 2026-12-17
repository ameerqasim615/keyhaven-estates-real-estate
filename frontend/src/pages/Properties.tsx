import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { api, qs, type Paged, type Property } from '../lib/api';
import { PropertyCard, CardSkeleton, ErrorBox, EmptyState, Pagination } from '../components/ui';

export default function Properties() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<Paged<Property> | null>(null);
  const [error, setError] = useState('');
  const [cities, setCities] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  const get = (k: string) => params.get(k) || '';
  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };

  const load = () => {
    setError(''); setData(null);
    const q = qs({
      search: get('search'), city: get('city'), listing_type: get('listing_type'), property_type: get('property_type'),
      min_price: get('min_price'), max_price: get('max_price'), bedrooms: get('bedrooms'),
      sort: get('sort') || 'newest', page: get('page') || 1, limit: 9,
    });
    api<Paged<Property>>(`/api/properties${q}`).then(setData).catch((e) => setError(e.message));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [params.toString()]);
  useEffect(() => { api<any>('/api/meta').then((m) => setCities(m.cities.map((c: any) => c.city))).catch(() => {}); }, []);

  const heading = get('listing_type') === 'buy' ? 'Homes for sale' : get('listing_type') === 'rent' ? 'Homes for rent' : 'All listings';
  const activeFilters = ['city', 'property_type', 'min_price', 'max_price', 'bedrooms'].filter((k) => get(k)).length;

  const filters = (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
      <div>
        <label className="label" htmlFor="f-city">City</label>
        <select id="f-city" className="input" value={get('city')} onChange={(e) => set({ city: e.target.value })}>
          <option value="">All cities</option>
          {cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="f-type">Property type</label>
        <select id="f-type" className="input capitalize" value={get('property_type')} onChange={(e) => set({ property_type: e.target.value })}>
          <option value="">Any type</option>
          {['house', 'apartment', 'villa', 'townhouse', 'penthouse', 'plot', 'office'].map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="f-min">Min price (Rs)</label>
          <input id="f-min" type="number" min="0" className="input" placeholder="0" value={get('min_price')} onChange={(e) => set({ min_price: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="f-max">Max price (Rs)</label>
          <input id="f-max" type="number" min="0" className="input" placeholder="Any" value={get('max_price')} onChange={(e) => set({ max_price: e.target.value })} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="f-beds">Min bedrooms</label>
        <select id="f-beds" className="input" value={get('bedrooms')} onChange={(e) => set({ bedrooms: e.target.value })}>
          <option value="">Any</option>
          {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}+</option>)}
        </select>
      </div>
      {activeFilters > 0 && (
        <button className="btn-ghost w-full" onClick={() => set({ city: '', property_type: '', min_price: '', max_price: '', bedrooms: '' })}>
          <X className="h-4 w-4" /> Clear filters ({activeFilters})
        </button>
      )}
    </div>
  );

  return (
    <main className="mx-auto max-w-7xl px-4 pb-4 pt-32 sm:px-6">
      <p className="text-xs font-bold uppercase tracking-[0.3em] text-brassdark">Keyhaven listings</p>
      <h1 className="mt-2 font-display text-5xl font-semibold">{heading}</h1>
      <p className="mt-3 max-w-2xl text-ink/65">Every home below is document-checked before publishing. Use filters to narrow by city, type, price and bedrooms.</p>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <div className="flex rounded-full bg-white p-1 shadow-sm" role="tablist" aria-label="Buy or rent">
          {[['', 'All'], ['buy', 'Buy'], ['rent', 'Rent']].map(([v, l]) => (
            <button key={l} role="tab" aria-selected={get('listing_type') === v} onClick={() => set({ listing_type: v })}
              className={`rounded-full px-5 py-2 text-sm font-bold transition ${get('listing_type') === v ? 'bg-ink text-cream' : 'text-ink/60 hover:bg-parchment'}`}>{l}</button>
          ))}
        </div>
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink/40" />
          <input className="input !rounded-full !pl-12" placeholder="Search title, area or keyword…" value={get('search')}
            onChange={(e) => set({ search: e.target.value })} aria-label="Search listings" />
        </div>
        <select className="input !w-auto !rounded-full" value={get('sort') || 'newest'} onChange={(e) => set({ sort: e.target.value })} aria-label="Sort listings">
          <option value="newest">Newest first</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="beds">Most bedrooms</option>
          <option value="area">Largest area</option>
        </select>
        <button className="btn-ghost lg:hidden" onClick={() => setShowFilters(!showFilters)}>
          <SlidersHorizontal className="h-4 w-4" /> Filters{activeFilters ? ` (${activeFilters})` : ''}
        </button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside className={`${showFilters ? 'block' : 'hidden'} lg:block`}>
          <div className="card sticky top-24 p-6">
            <h2 className="mb-5 flex items-center gap-2 font-display text-xl font-semibold"><SlidersHorizontal className="h-5 w-5 text-brassdark" /> Refine</h2>
            {filters}
          </div>
        </aside>
        <section aria-live="polite">
          {error ? <ErrorBox message={error} retry={load} /> : !data ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{[1, 2, 3, 4, 5, 6].map((i) => <CardSkeleton key={i} />)}</div>
          ) : data.data.length === 0 ? (
            <EmptyState title="No homes match your search" text="Try a different city, widen the price range, or clear the filters to see every verified listing."
              action={<button className="btn-primary" onClick={() => setParams(new URLSearchParams(), { replace: true })}>Clear everything</button>} />
          ) : (
            <>
              <p className="mb-5 text-sm font-medium text-ink/60">Showing <strong className="text-ink">{data.data.length}</strong> of <strong className="text-ink">{data.total}</strong> homes · Page {data.page} of {data.pages}</p>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {data.data.map((p) => <PropertyCard key={p.id} p={p} />)}
              </div>
              <Pagination page={data.page} pages={data.pages} onChange={(p) => { set({ page: String(p) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
            </>
          )}
        </section>
      </div>
    </main>
  );
}
