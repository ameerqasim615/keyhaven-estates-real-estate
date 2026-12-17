import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { KeyRound, Menu, X, LayoutDashboard, ShieldCheck, LogOut, Phone, Mail, MapPin } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Navbar() {
  const { user, logout } = useApp();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 24);
    fn(); window.addEventListener('scroll', fn); return () => window.removeEventListener('scroll', fn);
  }, []);
  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-4 py-2 text-sm font-semibold transition ${isActive ? 'bg-ink text-cream' : 'text-ink/75 hover:bg-parchment hover:text-ink'}`;
  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition ${scrolled ? 'bg-cream/92 shadow-[0_8px_30px_-18px_rgba(16,35,28,0.5)] backdrop-blur' : 'bg-cream/70 backdrop-blur'}`}>
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5" aria-label="Keyhaven Estates home">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-brass"><KeyRound className="h-6 w-6" /></span>
          <span className="leading-none">
            <span className="block font-display text-[22px] font-bold tracking-tight">Keyhaven</span>
            <span className="block text-[10px] font-bold uppercase tracking-[0.32em] text-brassdark">Estates</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          <NavLink to="/" end className={linkCls}>Home</NavLink>
          <NavLink to="/properties?listing_type=buy" className={linkCls}>Buy</NavLink>
          <NavLink to="/properties?listing_type=rent" className={linkCls}>Rent</NavLink>
          <NavLink to="/sell" className={linkCls}>Sell with us</NavLink>
          <NavLink to="/properties" className={linkCls}>All listings</NavLink>
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {user ? (
            <>
              {user.role === 'admin' && <Link to="/admin" className="btn-ghost"><ShieldCheck className="h-4 w-4" /> Admin</Link>}
              <Link to="/dashboard" className="btn-ghost"><LayoutDashboard className="h-4 w-4" /> {user.name.split(' ')[0]}</Link>
              <button className="btn-primary" onClick={() => { logout(); navigate('/'); }}><LogOut className="h-4 w-4" /> Logout</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-ghost">Log in</Link>
              <Link to="/register" className="btn-brass">Create account</Link>
            </>
          )}
        </div>
        <button className="rounded-full p-2.5 hover:bg-parchment lg:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}>
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
      {open && (
        <nav className="border-t border-ink/10 bg-cream px-4 py-4 lg:hidden" aria-label="Mobile">
          <div className="flex flex-col gap-1">
            {[['/', 'Home'], ['/properties?listing_type=buy', 'Buy'], ['/properties?listing_type=rent', 'Rent'], ['/sell', 'Sell with us'], ['/properties', 'All listings']].map(([to, label]) => (
              <Link key={label} to={to} onClick={() => setOpen(false)} className="rounded-xl px-4 py-3 font-semibold hover:bg-parchment">{label}</Link>
            ))}
            {user ? (
              <>
                <Link to="/dashboard" onClick={() => setOpen(false)} className="rounded-xl px-4 py-3 font-semibold hover:bg-parchment">My dashboard</Link>
                {user.role === 'admin' && <Link to="/admin" onClick={() => setOpen(false)} className="rounded-xl px-4 py-3 font-semibold hover:bg-parchment">Admin dashboard</Link>}
                <button onClick={() => { setOpen(false); logout(); navigate('/'); }} className="rounded-xl px-4 py-3 text-left font-semibold text-red-700 hover:bg-red-50">Logout</button>
              </>
            ) : (
              <div className="mt-2 flex gap-2">
                <Link to="/login" onClick={() => setOpen(false)} className="btn-ghost flex-1">Log in</Link>
                <Link to="/register" onClick={() => setOpen(false)} className="btn-brass flex-1">Create account</Link>
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-24 bg-ink text-cream">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cream/10 text-brass"><KeyRound className="h-6 w-6" /></span>
            <span className="font-display text-2xl font-bold">Keyhaven</span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/65">Verified homes, transparent pricing and guided viewings across Pakistan's finest neighbourhoods.</p>
        </div>
        <nav aria-label="Explore">
          <h3 className="text-xs font-bold uppercase tracking-[0.25em] text-brass">Explore</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-cream/75">
            <li><Link className="hover:text-brass" to="/properties?listing_type=buy">Homes for sale</Link></li>
            <li><Link className="hover:text-brass" to="/properties?listing_type=rent">Homes for rent</Link></li>
            <li><Link className="hover:text-brass" to="/sell">Sell your property</Link></li>
            <li><Link className="hover:text-brass" to="/register">Create account</Link></li>
          </ul>
        </nav>
        <nav aria-label="Cities">
          <h3 className="text-xs font-bold uppercase tracking-[0.25em] text-brass">Cities</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-cream/75">
            {['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi'].map((c) => (
              <li key={c}><Link className="hover:text-brass" to={`/properties?city=${c}`}>{c}</Link></li>
            ))}
          </ul>
        </nav>
        <div>
          <h3 className="text-xs font-bold uppercase tracking-[0.25em] text-brass">Contact</h3>
          <ul className="mt-4 space-y-3 text-sm text-cream/75">
            <li className="flex gap-2"><MapPin className="h-4 w-4 shrink-0 text-brass" /> 14-B Main Boulevard, Gulberg, Lahore</li>
            <li className="flex gap-2"><Phone className="h-4 w-4 shrink-0 text-brass" /> +92 300 0000002</li>
            <li className="flex gap-2"><Mail className="h-4 w-4 shrink-0 text-brass" /> hello@keyhaven.demo</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-cream/10 py-6 text-center text-xs text-cream/45">
        © {new Date().getFullYear()} Keyhaven Estates — portfolio demo with sample listings. Not a real brokerage.
      </div>
    </footer>
  );
}
