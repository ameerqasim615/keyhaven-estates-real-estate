import { Navigate, Route, Routes, useLocation, Link } from 'react-router-dom';
import { Navbar, Footer } from './components/layout';
import { Spinner } from './components/ui';
import { useApp } from './context/AppContext';
import Home from './pages/Home';
import Properties from './pages/Properties';
import PropertyDetail from './pages/PropertyDetail';
import Sell from './pages/Sell';
import Dashboard from './pages/Dashboard';
import Admin from './pages/Admin';
import { Login, Register } from './pages/Auth';
import type { ReactNode } from 'react';

function Protected({ children, adminOnly = false }: { children: ReactNode; adminOnly?: boolean }) {
  const { user, authLoading } = useApp();
  const location = useLocation();
  if (authLoading) return <main className="pt-32"><Spinner label="Checking your session…" /></main>;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (adminOnly && user.role !== 'admin') {
    return (
      <main className="mx-auto max-w-2xl px-4 pt-40 text-center">
        <h1 className="font-display text-5xl font-semibold">Admins only</h1>
        <p className="mt-3 text-ink/65">Your account ({user.email}) does not have administrator access. This is also enforced by the API on the server.</p>
        <Link to="/dashboard" className="btn-primary mt-7">Go to my dashboard</Link>
      </main>
    );
  }
  return <>{children}</>;
}

function NotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 pt-40 text-center">
      <p className="font-display text-8xl font-bold text-brass">404</p>
      <h1 className="mt-2 font-display text-4xl font-semibold">This address doesn't exist</h1>
      <p className="mt-3 text-ink/65">The page you are looking for may have been sold, rented, or never listed.</p>
      <Link to="/properties" className="btn-brass mt-7">Browse listings</Link>
    </main>
  );
}

export default function App() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <Navbar />
      <div className="flex-1 pb-4">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/properties" element={<Properties />} />
          <Route path="/properties/:slug" element={<PropertyDetail />} />
          <Route path="/sell" element={<Sell />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
          <Route path="/admin" element={<Protected adminOnly><Admin /></Protected>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
      <Footer />
    </div>
  );
}
