import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, Building2, Users, Inbox, Search, Check, X, Pencil, Trash2, Plus, Eye, ShieldCheck, Heart } from 'lucide-react';
import { api, qs, type Inquiry, type Paged, type Property, type User } from '../lib/api';
import { formatPrice, formatDate, titleCase, FALLBACK_IMG } from '../lib/format';
import { StatusBadge, ConfirmDialog, ErrorBox, Spinner, Pagination, EmptyState } from '../components/ui';
import PropertyForm, { emptyPropertyForm, fromProperty, toPayload, validatePropertyForm, type PropertyFormValues } from '../components/PropertyForm';
import { useApp } from '../context/AppContext';

type Tab = 'overview' | 'properties' | 'users' | 'inquiries';

export default function Admin() {
  const { user, toast } = useApp();
  const [tab, setTab] = useState<Tab>('overview');
  const [stats, setStats] = useState<any>(null);
  const [error, setError] = useState('');

  const loadStats = () => api<any>('/api/admin/stats').then(setStats).catch((e) => setError(e.message));
  useEffect(() => { loadStats(); }, []);

  const nav: { id: Tab; label: string; icon: any; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'properties', label: 'Properties', icon: Building2, badge: stats?.stats.pending },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'inquiries', label: 'Inquiries', icon: Inbox, badge: stats?.stats.new_inquiries },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 pt-28 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-[250px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-brass"><ShieldCheck className="h-6 w-6" /></span>
              <div><p className="font-display text-lg font-semibold leading-tight">Admin</p><p className="text-xs text-ink/55">{user?.email}</p></div>
            </div>
            <nav className="mt-6 flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible" aria-label="Admin sections">
              {nav.map((n) => (
                <button key={n.id} onClick={() => setTab(n.id)} aria-current={tab === n.id ? 'page' : undefined}
                  className={`flex shrink-0 items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold transition ${tab === n.id ? 'bg-ink text-cream' : 'text-ink/65 hover:bg-parchment'}`}>
                  <n.icon className="h-5 w-5" /> {n.label}
                  {!!n.badge && <span className="ml-auto rounded-full bg-brass px-2 py-0.5 text-[11px] font-extrabold text-ink">{n.badge}</span>}
                </button>
              ))}
            </nav>
          </div>
        </aside>

        <section className="min-w-0">
          {error && tab === 'overview' ? <ErrorBox message={error} retry={loadStats} /> : (
            <>
              {tab === 'overview' && <Overview stats={stats} go={setTab} />}
              {tab === 'properties' && <AdminProperties refreshStats={loadStats} />}
              {tab === 'users' && <AdminUsers refreshStats={loadStats} />}
              {tab === 'inquiries' && <AdminInquiries refreshStats={loadStats} />}
            </>
          )}
        </section>
      </div>
    </main>
  );
}

function Overview({ stats, go }: { stats: any; go: (t: Tab) => void }) {
  if (!stats) return <Spinner label="Loading statistics…" />;
  const s = stats.stats;
  const cards = [
    { label: 'Total users', value: s.users, icon: Users, tab: 'users' as Tab },
    { label: 'Total listings', value: s.properties, icon: Building2, tab: 'properties' as Tab },
    { label: 'Pending approval', value: s.pending, icon: ShieldCheck, tab: 'properties' as Tab },
    { label: 'Live listings', value: s.approved, icon: Check, tab: 'properties' as Tab },
    { label: 'Inquiries', value: s.inquiries, icon: Inbox, tab: 'inquiries' as Tab },
    { label: 'Favorites saved', value: s.favorites, icon: Heart, tab: 'overview' as Tab },
  ];
  return (
    <div>
      <h1 className="font-display text-4xl font-semibold">Overview</h1>
      <p className="mt-1 text-ink/60">Real counts straight from the D1 database.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <button key={c.label} onClick={() => go(c.tab)} className="card p-6 text-left transition hover:-translate-y-0.5">
            <c.icon className="h-7 w-7 text-moss" />
            <p className="mt-3 font-display text-4xl font-bold">{c.value}</p>
            <p className="mt-1 text-sm font-medium text-ink/55">{c.label}</p>
          </button>
        ))}
      </div>
      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <div className="card p-7">
          <h2 className="font-display text-2xl font-semibold">Listings by city</h2>
          <ul className="mt-5 space-y-3">
            {stats.by_city.map((c: any) => (
              <li key={c.city} className="flex items-center gap-3">
                <span className="w-28 shrink-0 font-semibold">{c.city}</span>
                <span className="h-3 flex-1 overflow-hidden rounded-full bg-parchment">
                  <span className="block h-full rounded-full bg-gradient-to-r from-moss to-brass" style={{ width: `${Math.max(8, (c.n / Math.max(...stats.by_city.map((x: any) => x.n))) * 100)}%` }} />
                </span>
                <span className="font-bold">{c.n}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-7">
          <h2 className="font-display text-2xl font-semibold">Recent activity</h2>
          {stats.recent.length === 0 ? <p className="mt-4 text-ink/55">No activity recorded yet.</p> : (
            <ul className="mt-5 space-y-3 text-sm">
              {stats.recent.map((a: any) => (
                <li key={a.id} className="flex items-center justify-between gap-3 border-b border-ink/5 pb-3 last:border-0">
                  <span><strong>{a.user_name || 'Guest'}</strong> · {titleCase(a.action.replace('.', ' '))}{a.entity_id ? ` #${a.entity_id}` : ''}</span>
                  <span className="shrink-0 text-ink/45">{formatDate(a.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Toolbar({ search, setSearch, children, placeholder }: any) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <div className="relative min-w-[200px] flex-1">
        <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink/40" />
        <input className="input !rounded-full !pl-12" placeholder={placeholder} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={placeholder} />
      </div>
      {children}
    </div>
  );
}

function AdminProperties({ refreshStats }: { refreshStats: () => void }) {
  const { toast } = useApp();
  const [data, setData] = useState<Paged<Property> | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Property | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Property | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setError('');
    api<Paged<Property>>(`/api/admin/properties${qs({ search, status, page, limit: 10 })}`).then(setData).catch((e) => setError(e.message));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [search, status, page]);

  const setPropStatus = async (p: Property, s: string) => {
    try {
      const r = await api<{ message: string }>(`/api/admin/properties/${p.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: s }) });
      toast(r.message); load(); refreshStats();
    } catch (e: any) { toast(e.message, 'error'); }
  };

  const save = async (v: PropertyFormValues) => {
    const err = validatePropertyForm(v);
    if (err) return toast(err, 'error');
    setBusy(true);
    try {
      if (editing === 'new') {
        const r = await api<{ message: string }>('/api/properties', { method: 'POST', body: JSON.stringify(toPayload(v)) });
        toast(r.message);
      } else if (editing) {
        const r = await api<{ message: string }>(`/api/properties/${editing.id}`, { method: 'PUT', body: JSON.stringify(toPayload(v)) });
        toast(r.message);
      }
      setEditing(null); load(); refreshStats();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      const r = await api<{ message: string }>(`/api/properties/${deleting.id}`, { method: 'DELETE' });
      toast(r.message); setDeleting(null); load(); refreshStats();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="font-display text-4xl font-semibold">Properties</h1><p className="mt-1 text-ink/60">Approve, reject, edit or delete any listing.</p></div>
        <button className="btn-brass" onClick={() => setEditing('new')}><Plus className="h-5 w-5" /> Add property</button>
      </div>
      <div className="mt-7">
        <Toolbar search={search} setSearch={(v: string) => { setSearch(v); setPage(1); }} placeholder="Search title or city…">
          <select className="input !w-auto !rounded-full" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
            <option value="">All statuses</option>
            {['pending', 'approved', 'rejected', 'sold', 'rented'].map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
          </select>
        </Toolbar>
      </div>
      {error ? <ErrorBox message={error} retry={load} /> : !data ? <Spinner /> : data.data.length === 0 ? (
        <EmptyState title="No properties found" text="Nothing matches this search or filter." />
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="border-b border-ink/10 bg-parchment/60"><tr>
                <th className="th">Property</th><th className="th">Price</th><th className="th">Owner</th><th className="th">Status</th><th className="th">Actions</th>
              </tr></thead>
              <tbody>
                {data.data.map((p) => (
                  <tr key={p.id} className="border-b border-ink/5 last:border-0 hover:bg-cream/60">
                    <td className="td">
                      <div className="flex items-center gap-3">
                        <img src={p.images[0]?.url || FALLBACK_IMG} alt="" onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }} className="h-12 w-16 shrink-0 rounded-xl object-cover" />
                        <div className="min-w-0"><p className="truncate font-semibold">{p.title}</p><p className="text-xs text-ink/55">{p.city} · {titleCase(p.property_type)} · {p.listing_type === 'buy' ? 'Sale' : 'Rent'}</p></div>
                      </div>
                    </td>
                    <td className="td whitespace-nowrap font-semibold">{formatPrice(p.price, p.listing_type)}</td>
                    <td className="td">{p.owner_name}</td>
                    <td className="td"><StatusBadge status={p.status} /></td>
                    <td className="td">
                      <div className="flex gap-1.5">
                        {p.status !== 'approved' && <button title="Approve" aria-label={`Approve ${p.title}`} className="rounded-full bg-emerald-100 p-2 text-emerald-800 hover:bg-emerald-200" onClick={() => setPropStatus(p, 'approved')}><Check className="h-4 w-4" /></button>}
                        {p.status === 'pending' && <button title="Reject" aria-label={`Reject ${p.title}`} className="rounded-full bg-red-100 p-2 text-red-800 hover:bg-red-200" onClick={() => setPropStatus(p, 'rejected')}><X className="h-4 w-4" /></button>}
                        <Link title="View" aria-label={`View ${p.title}`} to={`/properties/${p.slug}`} className="rounded-full bg-parchment p-2 hover:bg-sage/40"><Eye className="h-4 w-4" /></Link>
                        <button title="Edit" aria-label={`Edit ${p.title}`} className="rounded-full bg-parchment p-2 hover:bg-sage/40" onClick={() => setEditing(p)}><Pencil className="h-4 w-4" /></button>
                        <button title="Delete" aria-label={`Delete ${p.title}`} className="rounded-full bg-red-50 p-2 text-red-700 hover:bg-red-100" onClick={() => setDeleting(p)}><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}

      {editing && (
        <div className="fixed inset-0 z-[80] overflow-y-auto bg-ink/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={editing === 'new' ? 'Add property' : 'Edit property'}>
          <div className="card mx-auto my-10 w-full max-w-3xl p-7 sm:p-9 rise">
            <div className="mb-6 flex items-start justify-between gap-4">
              <h2 className="font-display text-3xl font-semibold">{editing === 'new' ? 'Add property' : 'Edit property'}</h2>
              <button className="btn-ghost !px-4" onClick={() => setEditing(null)}>Close</button>
            </div>
            <PropertyForm initial={editing === 'new' ? emptyPropertyForm : fromProperty(editing)}
              submitLabel={editing === 'new' ? 'Publish property' : 'Save changes'} busy={busy} showFeatured onSubmit={save} />
          </div>
        </div>
      )}
      <ConfirmDialog open={!!deleting} title="Delete this property?"
        text={`“${deleting?.title}” and its photos, features and favorites will be permanently deleted.`}
        busy={busy} onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />
    </div>
  );
}

function AdminUsers({ refreshStats }: { refreshStats: () => void }) {
  const { user: me, toast } = useApp();
  const [data, setData] = useState<Paged<User> | null>(null);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setError('');
    api<Paged<User>>(`/api/admin/users${qs({ search, role, page, limit: 10 })}`).then(setData).catch((e) => setError(e.message));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [search, role, page]);

  const patch = async (u: User, patchBody: any) => {
    try {
      const r = await api<{ message: string }>(`/api/admin/users/${u.id}`, { method: 'PATCH', body: JSON.stringify(patchBody) });
      toast(r.message); load();
    } catch (e: any) { toast(e.message, 'error'); load(); }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      const r = await api<{ message: string }>(`/api/admin/users/${deleting.id}`, { method: 'DELETE' });
      toast(r.message); setDeleting(null); load(); refreshStats();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <div>
      <h1 className="font-display text-4xl font-semibold">Users</h1>
      <p className="mt-1 text-ink/60">Change roles, deactivate accounts, or remove users.</p>
      <div className="mt-7">
        <Toolbar search={search} setSearch={(v: string) => { setSearch(v); setPage(1); }} placeholder="Search name or email…">
          <select className="input !w-auto !rounded-full capitalize" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} aria-label="Filter by role">
            <option value="">All roles</option><option value="admin">Admin</option><option value="agent">Agent</option><option value="user">User</option>
          </select>
        </Toolbar>
      </div>
      {error ? <ErrorBox message={error} retry={load} /> : !data ? <Spinner /> : data.data.length === 0 ? (
        <EmptyState title="No users found" text="Nothing matches this search or filter." />
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="border-b border-ink/10 bg-parchment/60"><tr>
                <th className="th">User</th><th className="th">Role</th><th className="th">Listings</th><th className="th">Joined</th><th className="th">Active</th><th className="th">Actions</th>
              </tr></thead>
              <tbody>
                {data.data.map((u) => (
                  <tr key={u.id} className="border-b border-ink/5 last:border-0 hover:bg-cream/60">
                    <td className="td">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink font-display font-bold text-brass">{u.name[0]}</span>
                        <div><p className="font-semibold">{u.name}{u.id === me?.id && <span className="ml-2 text-xs font-bold text-brassdark">(you)</span>}</p><p className="text-xs text-ink/55">{u.email}</p></div>
                      </div>
                    </td>
                    <td className="td">
                      <select className="input !w-auto !rounded-full !py-1.5 capitalize" value={u.role} disabled={u.id === me?.id}
                        onChange={(e) => patch(u, { role: e.target.value })} aria-label={`Role for ${u.name}`}>
                        <option value="user">User</option><option value="agent">Agent</option><option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="td">{u.listings ?? 0}</td>
                    <td className="td whitespace-nowrap">{u.created_at ? formatDate(u.created_at) : '—'}</td>
                    <td className="td">
                      <button disabled={u.id === me?.id} onClick={() => patch(u, { is_active: u.is_active ? 0 : 1 })}
                        className={`badge ${u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'} disabled:opacity-60`}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="td">
                      <button title="Delete user" aria-label={`Delete ${u.name}`} disabled={u.id === me?.id}
                        className="rounded-full bg-red-50 p-2 text-red-700 hover:bg-red-100 disabled:opacity-40" onClick={() => setDeleting(u)}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
      <ConfirmDialog open={!!deleting} title="Delete this user?"
        text={`${deleting?.name} (${deleting?.email}) and all of their listings and favorites will be permanently deleted.`}
        busy={busy} onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />
    </div>
  );
}

function AdminInquiries({ refreshStats }: { refreshStats: () => void }) {
  const { toast } = useApp();
  const [data, setData] = useState<Paged<Inquiry> | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<Inquiry | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setError('');
    api<Paged<Inquiry>>(`/api/admin/inquiries${qs({ search, status, page, limit: 10 })}`).then(setData).catch((e) => setError(e.message));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [search, status, page]);

  const setStatusOf = async (i: Inquiry, s: string) => {
    try {
      const r = await api<{ message: string }>(`/api/admin/inquiries/${i.id}`, { method: 'PATCH', body: JSON.stringify({ status: s }) });
      toast(r.message); load(); refreshStats();
    } catch (e: any) { toast(e.message, 'error'); }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      const r = await api<{ message: string }>(`/api/admin/inquiries/${deleting.id}`, { method: 'DELETE' });
      toast(r.message); setDeleting(null); load(); refreshStats();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  return (
    <div>
      <h1 className="font-display text-4xl font-semibold">Inquiries</h1>
      <p className="mt-1 text-ink/60">Messages from buyers and tenants about your listings.</p>
      <div className="mt-7">
        <Toolbar search={search} setSearch={(v: string) => { setSearch(v); setPage(1); }} placeholder="Search name, email or message…">
          <select className="input !w-auto !rounded-full capitalize" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
            <option value="">All statuses</option><option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option>
          </select>
        </Toolbar>
      </div>
      {error ? <ErrorBox message={error} retry={load} /> : !data ? <Spinner /> : data.data.length === 0 ? (
        <EmptyState title="No inquiries found" text="Nothing matches this search or filter." />
      ) : (
        <>
          <div className="space-y-4">
            {data.data.map((i) => (
              <article key={i.id} className="card p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-xl font-semibold">{i.name}</h3>
                    <p className="text-sm text-ink/55">{i.email}{i.phone ? ` · ${i.phone}` : ''} · {formatDate(i.created_at)}</p>
                    {i.property_title && (
                      <p className="mt-1 text-sm">About: {i.property_slug
                        ? <Link className="font-bold text-pine hover:underline" to={`/properties/${i.property_slug}`}>{i.property_title}</Link>
                        : i.property_title}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={i.status} />
                    <select className="input !w-auto !rounded-full !py-1.5 capitalize" value={i.status}
                      onChange={(e) => setStatusOf(i, e.target.value)} aria-label={`Status for inquiry from ${i.name}`}>
                      <option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option>
                    </select>
                    <button title="Delete inquiry" aria-label="Delete inquiry" className="rounded-full bg-red-50 p-2.5 text-red-700 hover:bg-red-100" onClick={() => setDeleting(i)}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-3 leading-relaxed text-ink/75">“{i.message}”</p>
              </article>
            ))}
          </div>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </>
      )}
      <ConfirmDialog open={!!deleting} title="Delete this inquiry?"
        text={`The message from ${deleting?.name} will be permanently deleted.`}
        busy={busy} onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />
    </div>
  );
}
