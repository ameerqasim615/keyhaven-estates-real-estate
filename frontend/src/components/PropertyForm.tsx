import { useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import type { Property } from '../lib/api';

export interface PropertyFormValues {
  title: string; description: string; listing_type: 'buy' | 'rent'; property_type: string;
  price: string; city: string; area: string; address: string;
  bedrooms: string; bathrooms: string; area_sqft: string;
  images: string[]; features: string; featured?: boolean;
}

export const emptyPropertyForm: PropertyFormValues = {
  title: '', description: '', listing_type: 'buy', property_type: 'house', price: '',
  city: '', area: '', address: '', bedrooms: '3', bathrooms: '2', area_sqft: '',
  images: [], features: '', featured: false,
};

export const fromProperty = (p: Property): PropertyFormValues => ({
  title: p.title, description: p.description, listing_type: p.listing_type, property_type: p.property_type,
  price: String(p.price), city: p.city, area: p.area, address: p.address,
  bedrooms: String(p.bedrooms), bathrooms: String(p.bathrooms), area_sqft: String(p.area_sqft),
  images: p.images.map((i) => i.url), features: p.features.join(', '), featured: p.featured,
});

export function toPayload(v: PropertyFormValues) {
  return {
    title: v.title.trim(), description: v.description.trim(), listing_type: v.listing_type,
    property_type: v.property_type, price: Number(v.price), city: v.city.trim(),
    area: v.area.trim(), address: v.address.trim(), bedrooms: Number(v.bedrooms) || 0,
    bathrooms: Number(v.bathrooms) || 0, area_sqft: Number(v.area_sqft) || 0,
    images: v.images, features: v.features.split(',').map((f) => f.trim()).filter(Boolean),
    featured: !!v.featured,
  };
}

export function validatePropertyForm(v: PropertyFormValues): string | null {
  if (v.title.trim().length < 5) return 'Title must be at least 5 characters.';
  if (!Number.isFinite(Number(v.price)) || Number(v.price) <= 0) return 'Enter a valid price in rupees.';
  if (v.city.trim().length < 2) return 'City is required.';
  if (v.description.trim().length < 20) return 'Please write a description of at least 20 characters.';
  return null;
}

export default function PropertyForm({ initial, submitLabel, busy, showFeatured, onSubmit }: {
  initial: PropertyFormValues; submitLabel: string; busy: boolean; showFeatured?: boolean;
  onSubmit: (v: PropertyFormValues) => void;
}) {
  const [v, setV] = useState(initial);
  const [imgUrl, setImgUrl] = useState('');
  const set = (patch: Partial<PropertyFormValues>) => setV({ ...v, ...patch });
  const addImage = () => {
    const url = imgUrl.trim();
    if (!/^https?:\/\//.test(url)) return;
    set({ images: [...v.images, url] }); setImgUrl('');
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(v); }} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="pf-title">Listing title *</label>
          <input id="pf-title" className="input" placeholder="e.g. Sunlit Family House near Park" value={v.title} onChange={(e) => set({ title: e.target.value })} required />
        </div>
        <div>
          <label className="label" htmlFor="pf-listing">Listing type *</label>
          <select id="pf-listing" className="input" value={v.listing_type} onChange={(e) => set({ listing_type: e.target.value as 'buy' | 'rent' })}>
            <option value="buy">For sale</option><option value="rent">For rent</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="pf-type">Property type *</label>
          <select id="pf-type" className="input capitalize" value={v.property_type} onChange={(e) => set({ property_type: e.target.value })}>
            {['house', 'apartment', 'villa', 'townhouse', 'penthouse', 'plot', 'office'].map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="pf-price">{v.listing_type === 'rent' ? 'Monthly rent (Rs) *' : 'Asking price (Rs) *'}</label>
          <input id="pf-price" type="number" min="1" className="input" placeholder={v.listing_type === 'rent' ? '120000' : '45000000'} value={v.price} onChange={(e) => set({ price: e.target.value })} required />
        </div>
        <div>
          <label className="label" htmlFor="pf-city">City *</label>
          <input id="pf-city" className="input" placeholder="Lahore" value={v.city} onChange={(e) => set({ city: e.target.value })} required />
        </div>
        <div>
          <label className="label" htmlFor="pf-area">Area / neighbourhood</label>
          <input id="pf-area" className="input" placeholder="DHA Phase 6" value={v.area} onChange={(e) => set({ area: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="pf-address">Address</label>
          <input id="pf-address" className="input" placeholder="12-B Main Boulevard" value={v.address} onChange={(e) => set({ address: e.target.value })} />
        </div>
        <div className="grid grid-cols-3 gap-3 sm:col-span-2">
          <div><label className="label" htmlFor="pf-beds">Bedrooms</label>
            <input id="pf-beds" type="number" min="0" max="30" className="input" value={v.bedrooms} onChange={(e) => set({ bedrooms: e.target.value })} /></div>
          <div><label className="label" htmlFor="pf-baths">Bathrooms</label>
            <input id="pf-baths" type="number" min="0" max="30" className="input" value={v.bathrooms} onChange={(e) => set({ bathrooms: e.target.value })} /></div>
          <div><label className="label" htmlFor="pf-sqft">Area (sq ft)</label>
            <input id="pf-sqft" type="number" min="0" className="input" value={v.area_sqft} onChange={(e) => set({ area_sqft: e.target.value })} /></div>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="pf-desc">Description *</label>
          <textarea id="pf-desc" rows={5} className="input resize-none" placeholder="Describe the home, its condition, nearby schools, parks and markets…"
            value={v.description} onChange={(e) => set({ description: e.target.value })} required />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="pf-features">Features (comma separated)</label>
          <input id="pf-features" className="input" placeholder="Private pool, Solar panels, Near park" value={v.features} onChange={(e) => set({ features: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="pf-img">Photo URLs (royalty-free image links)</label>
          <div className="flex gap-2">
            <input id="pf-img" className="input" placeholder="https://images.unsplash.com/…" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} />
            <button type="button" className="btn-ghost shrink-0" onClick={addImage}><ImagePlus className="h-4 w-4" /> Add</button>
          </div>
          {v.images.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-3">
              {v.images.map((url, i) => (
                <div key={url + i} className="relative">
                  <img src={url} alt={`Listing photo ${i + 1}`} className="h-20 w-28 rounded-2xl object-cover" />
                  <button type="button" aria-label="Remove photo" onClick={() => set({ images: v.images.filter((_, j) => j !== i) })}
                    className="absolute -right-2 -top-2 rounded-full bg-red-700 p-1 text-white shadow"><X className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
          )}
        </div>
        {showFeatured && (
          <label className="flex items-center gap-3 text-sm font-semibold sm:col-span-2">
            <input type="checkbox" className="h-5 w-5 accent-[#17402f]" checked={!!v.featured} onChange={(e) => set({ featured: e.target.checked })} />
            Mark as featured on the homepage
          </label>
        )}
      </div>
      <button className="btn-brass w-full sm:w-auto" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
    </form>
  );
}
