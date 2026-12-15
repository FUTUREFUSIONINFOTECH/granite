import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  MessageSquare,
  Plus,
  RotateCcw,
  ShieldCheck,
  Tag,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BRAND_LOGO_IMAGE } from '../../data/seedData';
import { formatCurrency } from '../../utils/stoneTexture';
import { ThemeColorPicker } from '../common/ThemeColorPicker';

export const AdminWebApp: React.FC = () => {
  const {
    stores,
    products,
    orders,
    coupons,
    tickets,
    promoBanner,
    registerStore,
    setStoreApprovalStatus,
    updateStoreProfile,
    resolveTicket,
    toggleCoupon,
    addCoupon,
    setPromoBanner,
    resetDemoData,
  } = useStore();

  const [section, setSection] = useState<'overview' | 'branches' | 'orders' | 'offers' | 'tickets'>(
    'overview'
  );
  const [branchFilter, setBranchFilter] = useState<string>('All');
  const [addBranchOpen, setAddBranchOpen] = useState(false);
  const [newBranchForm, setNewBranchForm] = useState({
    name: '',
    branchCode: '',
    ownerName: '',
    city: '',
    phone: '',
    email: '',
    address: '',
    description: '',
  });
  const [bannerDraft, setBannerDraft] = useState(promoBanner);
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});
  const [couponDraft, setCouponDraft] = useState({ code: '', value: 12, minSubtotal: 30000 });
  const [editingManagerId, setEditingManagerId] = useState<string | null>(null);
  const [managerNameDraft, setManagerNameDraft] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const ownerMetrics = useMemo(() => {
    const totalRevenue = orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((s, o) => s + o.totalAmount, 0);
    const activeBranches = stores.filter((s) => s.status === 'Active').length;
    const totalStockSqFt = products.reduce((s, p) => s + p.availableSqFt, 0);
    const openTickets = tickets.filter((t) => t.status !== 'Resolved').length;
    return {
      totalRevenue,
      activeBranches,
      totalBranches: stores.length,
      totalStockSqFt,
      openTickets,
    };
  }, [orders, stores, products, tickets]);

  const filteredOrders = useMemo(() => {
    if (branchFilter === 'All') return orders;
    return orders.filter((o) => o.storeId === branchFilter);
  }, [orders, branchFilter]);

  const handleAddBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchForm.name.trim()) return;
    registerStore({
      branchCode: newBranchForm.branchCode.trim() || `SC-BR-${stores.length + 1}`,
      isMainBranch: false,
      name: newBranchForm.name.trim(),
      ownerName: newBranchForm.ownerName.trim() || 'Branch Supervisor',
      email: newBranchForm.email.trim() || 'branch@granitezone.in',
      phone: newBranchForm.phone.trim() || '+91 98450 11223',
      city: newBranchForm.city.trim() || 'Bengaluru',
      address: newBranchForm.address.trim() || 'Granite Stockyard & Showroom',
      gstNumber: '29AABCS4821F1Z5',
      description:
        newBranchForm.description.trim() ||
        'Granite Zone branch showroom & slab yard.',
    });
    setNewBranchForm({
      name: '',
      branchCode: '',
      ownerName: '',
      city: '',
      phone: '',
      email: '',
      address: '',
      description: '',
    });
    setAddBranchOpen(false);
    showToast('New store branch created and live for customers & staff.');
  };

  return (
    <div className="min-h-[calc(100vh-110px)] bg-[var(--sc-bg)] text-[var(--sc-ink)] p-5 sm:p-8 max-w-7xl mx-auto space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-[var(--sc-hero)] text-white px-4 py-3 rounded-xl shadow-lg text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 text-[var(--sc-accent-light)]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Owner Console Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--sc-border)] pb-4">
        <div className="flex items-center gap-4">
          <img
            src={BRAND_LOGO_IMAGE}
            alt="Granite Zone"
            className="w-16 h-16 rounded-2xl object-cover shadow-md ring-1 ring-black/15 shrink-0"
          />
          <div>
            <p className="text-xs font-medium tracking-wider text-[var(--sc-accent)] uppercase">
              Store Owner Administration
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--sc-ink)] mt-0.5">
              Granite Zone Owner Console &amp; Branch Network
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setSection('branches');
              setAddBranchOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg hover:bg-[var(--sc-primary-hover)]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Branch</span>
          </button>
          <button
            onClick={() => {
              resetDemoData();
              showToast('Store & branch demo data restored.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg hover:bg-[var(--sc-surface-muted)]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Data</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-1.5 bg-[var(--sc-surface)] border border-[var(--sc-border)] p-1.5 rounded-xl w-fit">
        {(
          [
            ['overview', 'Owner Overview'],
            ['branches', `Branches (${ownerMetrics.totalBranches})`],
            ['orders', 'All Branch Orders'],
            ['offers', 'Offers & Banners'],
            ['tickets', `Customer Support (${ownerMetrics.openTickets})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setSection(key)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              section === key
                ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)]'
                : 'text-[var(--sc-ink)] hover:bg-[var(--sc-surface-muted)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {section === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-4">
              <p className="text-xs text-[var(--sc-ink-muted)]">Total Store Revenue</p>
              <p className="text-xl font-mono font-semibold tabular-nums mt-1">
                {formatCurrency(ownerMetrics.totalRevenue)}
              </p>
            </div>
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-4">
              <p className="text-xs text-[var(--sc-ink-muted)]">Active Branches</p>
              <p className="text-xl font-mono font-semibold tabular-nums mt-1 text-[var(--sc-accent)]">
                {ownerMetrics.activeBranches} / {ownerMetrics.totalBranches}
              </p>
            </div>
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-4">
              <p className="text-xs text-[var(--sc-ink-muted)]">Total Yard Stock</p>
              <p className="text-xl font-mono font-semibold tabular-nums mt-1">
                {ownerMetrics.totalStockSqFt.toLocaleString('en-IN')} sf
              </p>
            </div>
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-4">
              <p className="text-xs text-[var(--sc-ink-muted)]">Total Orders</p>
              <p className="text-xl font-mono font-semibold tabular-nums mt-1">
                {orders.length}
              </p>
            </div>
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-4">
              <p className="text-xs text-[var(--sc-ink-muted)]">Listed Slab SKUs</p>
              <p className="text-xl font-mono font-semibold tabular-nums mt-1">
                {products.length}
              </p>
            </div>
          </div>

          <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[var(--sc-ink)] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--sc-accent)]" />
              <span>Branch-by-Branch Performance &amp; Stock Overview</span>
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--sc-border)] text-[var(--sc-ink-muted)]">
                    <th className="py-2.5 pr-4 font-medium">Branch</th>
                    <th className="py-2.5 pr-4 font-medium">Code</th>
                    <th className="py-2.5 pr-4 font-medium">Manager</th>
                    <th className="py-2.5 pr-4 font-medium">Status</th>
                    <th className="py-2.5 pr-4 text-right font-medium">Stock (sf)</th>
                    <th className="py-2.5 text-right font-medium">Branch Sales</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--sc-border)]">
                  {stores.map((b) => {
                    const branchStock = products
                      .filter((p) => p.storeId === b.id)
                      .reduce((s, p) => s + p.availableSqFt, 0);
                    const branchSales = orders
                      .filter((o) => o.storeId === b.id && o.status !== 'Cancelled')
                      .reduce((s, o) => s + o.totalAmount, 0);
                    return (
                      <tr key={b.id}>
                        <td className="py-3 pr-4 font-semibold">
                          {b.name}
                          <span className="block text-[11px] font-normal text-[var(--sc-ink-muted)]">
                            {b.city}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-mono text-[var(--sc-ink-muted)]">
                          {b.branchCode || '—'}
                        </td>
                        <td className="py-3 pr-4 text-[var(--sc-ink-muted)]">{b.ownerName}</td>
                        <td className="py-3 pr-4 font-medium text-[var(--sc-accent)]">{b.status}</td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums">
                          {branchStock.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 text-right font-mono tabular-nums font-semibold">
                          {formatCurrency(branchSales)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <ThemeColorPicker variant="card" />
        </div>
      )}

      {/* BRANCH MANAGEMENT */}
      {section === 'branches' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[var(--sc-ink-muted)]">
              Manage all branches belonging to Granite Zone. Customers can order directly from active branches.
            </p>
            <button
              onClick={() => setAddBranchOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add New Branch</span>
            </button>
          </div>

          {stores.map((br) => {
            const branchSkus = products.filter((p) => p.storeId === br.id).length;
            return (
              <div
                key={br.id}
                className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 max-w-2xl">
                  <p className="text-xs text-[var(--sc-ink-muted)] flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[var(--sc-accent)]" />
                    <span>
                      {br.branchCode || 'BRANCH'} · {br.city} · Manager: {br.ownerName} · {branchSkus} slab SKUs
                    </span>
                  </p>
                  <h3 className="text-base font-semibold text-[var(--sc-ink)]">
                    {br.name}
                    {br.isMainBranch && (
                      <span className="ml-2 text-[11px] font-medium text-[var(--sc-accent)]">
                        (Main Branch)
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-[var(--sc-ink-muted)]">
                    {br.address} · {br.phone}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[var(--sc-ink-muted)] mr-2">
                    Status: <strong className="text-[var(--sc-ink)]">{br.status}</strong>
                  </span>
                  {br.status === 'Inactive' ? (
                    <button
                      onClick={() => {
                        setStoreApprovalStatus(br.id, 'Active');
                        showToast(`${br.name} activated for customers and staff.`);
                      }}
                      className="px-3.5 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
                    >
                      Activate Branch
                    </button>
                  ) : (
                    !br.isMainBranch && (
                      <button
                        onClick={() => {
                          setStoreApprovalStatus(br.id, 'Inactive');
                          showToast(`${br.name} set to Inactive.`);
                        }}
                        className="px-3.5 py-2 text-xs font-medium border border-[var(--sc-border)] text-[var(--sc-ink)] rounded-lg hover:bg-[var(--sc-surface-muted)]"
                      >
                        Deactivate
                      </button>
                    )
                  )}
                  {editingManagerId === br.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        value={managerNameDraft}
                        onChange={(e) => setManagerNameDraft(e.target.value)}
                        placeholder="Manager name"
                        className="px-2.5 py-1.5 text-xs border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg w-36"
                      />
                      <button
                        onClick={() => {
                          if (managerNameDraft.trim()) {
                            updateStoreProfile(br.id, { ownerName: managerNameDraft.trim() });
                            showToast(`Updated manager for ${br.name}.`);
                          }
                          setEditingManagerId(null);
                        }}
                        className="px-2.5 py-1.5 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingManagerId(null)}
                        className="px-2.5 py-1.5 text-xs border border-[var(--sc-border)] rounded-lg hover:bg-[var(--sc-surface-muted)]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setEditingManagerId(br.id);
                        setManagerNameDraft(br.ownerName);
                      }}
                      className="px-3 py-2 text-xs font-medium border border-[var(--sc-border)] rounded-lg hover:bg-[var(--sc-surface-muted)]"
                    >
                      Assign Manager
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ALL BRANCH ORDERS */}
      {section === 'orders' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-[var(--sc-ink-muted)]">
              Filter Orders by Branch:
            </span>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-lg"
            >
              <option value="All">All Branches ({orders.length})</option>
              {stores.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--sc-border)] text-[var(--sc-ink-muted)]">
                  <th className="py-3 px-4 font-medium">Order</th>
                  <th className="py-3 px-3 font-medium">Customer</th>
                  <th className="py-3 px-3 font-medium">Fulfilling Branch</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-3 font-medium">Payment</th>
                  <th className="py-3 px-4 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--sc-border)]">
                {filteredOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 px-4 font-mono font-semibold">{o.orderNumber}</td>
                    <td className="py-3 px-3">{o.customerName}</td>
                    <td className="py-3 px-3 text-[var(--sc-ink-muted)]">{o.storeName}</td>
                    <td className="py-3 px-3 font-medium text-[var(--sc-accent)]">{o.status}</td>
                    <td className="py-3 px-3">
                      {o.paymentStatus} ({o.paymentMethod})
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      {formatCurrency(o.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* OFFERS & BANNERS */}
      {section === 'offers' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[var(--sc-ink)] flex items-center gap-2">
              <Tag className="w-4 h-4 text-[var(--sc-accent)]" />
              <span>Storefront Announcement Banner</span>
            </h3>
            <input
              value={bannerDraft}
              onChange={(e) => setBannerDraft(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg"
            />
            <button
              onClick={() => {
                setPromoBanner(bannerDraft);
                showToast('Storefront announcement updated.');
              }}
              className="px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
            >
              Update Live Banner
            </button>
          </div>

          <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[var(--sc-ink)]">Store Discount Coupons</h3>
            <div className="flex gap-2 text-xs">
              <input
                placeholder="Code (e.g. FESTIVE12)"
                value={couponDraft.code}
                onChange={(e) =>
                  setCouponDraft({ ...couponDraft, code: e.target.value.toUpperCase() })
                }
                className="flex-1 px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg font-mono uppercase"
              />
              <input
                type="number"
                placeholder="%"
                value={couponDraft.value}
                onChange={(e) => setCouponDraft({ ...couponDraft, value: Number(e.target.value) })}
                className="w-20 px-2 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg font-mono"
              />
              <button
                onClick={() => {
                  if (!couponDraft.code.trim()) return;
                  addCoupon({
                    code: couponDraft.code.trim(),
                    description: `${couponDraft.value}% off orders above ₹${couponDraft.minSubtotal.toLocaleString('en-IN')}`,
                    type: 'percent',
                    value: couponDraft.value,
                    minSubtotal: couponDraft.minSubtotal,
                    active: true,
                  });
                  setCouponDraft({ code: '', value: 12, minSubtotal: 30000 });
                  showToast('Coupon published.');
                }}
                className="px-4 py-2 font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
              >
                Add
              </button>
            </div>
            <div className="space-y-2">
              {coupons.map((c) => (
                <div
                  key={c.code}
                  className="flex items-center justify-between text-xs border border-[var(--sc-border)] rounded-lg p-3"
                >
                  <div>
                    <span className="font-mono font-semibold">{c.code}</span>
                    <p className="text-[var(--sc-ink-muted)]">{c.description}</p>
                  </div>
                  <button
                    onClick={() => toggleCoupon(c.code)}
                    className={`font-medium underline ${
                      c.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-400'
                    }`}
                  >
                    {c.active ? 'Active' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUPPORT TICKETS */}
      {section === 'tickets' && (
        <div className="space-y-4">
          {tickets.map((t) => (
            <div
              key={t.id}
              className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--sc-ink)] flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-[var(--sc-accent)]" />
                  <span>
                    {t.subject} · {t.customerName}
                  </span>
                </span>
                <span className="font-medium text-[var(--sc-accent)]">{t.status}</span>
              </div>
              <p className="text-xs text-[var(--sc-ink-muted)]">{t.message}</p>
              {t.status !== 'Resolved' ? (
                <div className="flex gap-2">
                  <input
                    placeholder="Enter resolution message..."
                    value={resolutionNotes[t.id] || ''}
                    onChange={(e) =>
                      setResolutionNotes({ ...resolutionNotes, [t.id]: e.target.value })
                    }
                    className="flex-1 px-3 py-1.5 text-xs border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg"
                  />
                  <button
                    onClick={() => {
                      resolveTicket(
                        t.id,
                        resolutionNotes[t.id] || 'Resolved by Granite Zone Owner desk.'
                      );
                      showToast('Ticket marked resolved.');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    <span>Resolve</span>
                  </button>
                </div>
              ) : (
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                  Resolution: {t.resolutionNote}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add New Store Branch Modal (Owner Only) */}
      {addBranchOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddBranch}
            className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--sc-border)] pb-3">
              <h3 className="text-lg font-semibold">Add New Granite Zone Branch</h3>
              <button type="button" onClick={() => setAddBranchOpen(false)}>
                <X className="w-5 h-5 text-[var(--sc-ink-muted)]" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <input
                required
                placeholder="Branch Name (e.g. Mysore Road Showroom)"
                value={newBranchForm.name}
                onChange={(e) => setNewBranchForm({ ...newBranchForm, name: e.target.value })}
                className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Branch Code (e.g. SC-MYS-05)"
                  value={newBranchForm.branchCode}
                  onChange={(e) =>
                    setNewBranchForm({ ...newBranchForm, branchCode: e.target.value })
                  }
                  className="px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg font-mono"
                />
                <input
                  placeholder="City / Zone"
                  value={newBranchForm.city}
                  onChange={(e) => setNewBranchForm({ ...newBranchForm, city: e.target.value })}
                  className="px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg"
                />
              </div>
              <input
                placeholder="Branch Manager Name"
                value={newBranchForm.ownerName}
                onChange={(e) =>
                  setNewBranchForm({ ...newBranchForm, ownerName: e.target.value })
                }
                className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="Branch Phone"
                  value={newBranchForm.phone}
                  onChange={(e) => setNewBranchForm({ ...newBranchForm, phone: e.target.value })}
                  className="px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg"
                />
                <input
                  placeholder="Branch Email"
                  value={newBranchForm.email}
                  onChange={(e) => setNewBranchForm({ ...newBranchForm, email: e.target.value })}
                  className="px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg"
                />
              </div>
              <input
                placeholder="Showroom & Stockyard Address"
                value={newBranchForm.address}
                onChange={(e) => setNewBranchForm({ ...newBranchForm, address: e.target.value })}
                className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg"
              />
              <textarea
                rows={2}
                placeholder="Branch notes (e.g. stocked slab categories, yard capacity)"
                value={newBranchForm.description}
                onChange={(e) =>
                  setNewBranchForm({ ...newBranchForm, description: e.target.value })
                }
                className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAddBranchOpen(false)}
                className="px-4 py-2 text-xs border border-[var(--sc-border)] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
              >
                Create Branch
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
