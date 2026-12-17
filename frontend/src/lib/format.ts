export function formatPrice(price: number, listingType: 'buy' | 'rent'): string {
  if (listingType === 'rent') return `Rs ${price.toLocaleString('en-PK')}/mo`;
  if (price >= 10_000_000) {
    const crore = price / 10_000_000;
    return `Rs ${crore % 1 === 0 ? crore.toFixed(0) : crore.toFixed(2)} Crore`;
  }
  if (price >= 100_000) return `Rs ${(price / 100_000).toFixed(price % 100_000 === 0 ? 0 : 1)} Lakh`;
  return `Rs ${price.toLocaleString('en-PK')}`;
}
export const titleCase = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
export const formatDate = (iso: string) => new Date(iso.replace(' ', 'T') + (iso.includes('Z') ? '' : 'Z')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const FALLBACK_IMG = 'https://images.unsplash.com/photo-1568605114967-8130f3a36994?auto=format&fit=crop&w=1400&q=80';
