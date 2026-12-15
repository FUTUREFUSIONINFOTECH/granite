import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  FileText,
  Home,
  LayoutDashboard,
  Plus,
  Printer,
  Settings,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BRAND_LOGO_IMAGE } from '../../data/seedData';
import {
  DeliveryStatus,
  GraniteColorFamily,
  GraniteFinish,
  GraniteOrigin,
  GraniteProduct,
  Order,
} from '../../types/granite';
import { formatCurrency } from '../../utils/stoneTexture';
import { StoneImage } from '../common/StoneImage';
import { ThemeColorPicker } from '../common/ThemeColorPicker';

type StoreNavTab =
  | 'overview'
  | 'products'
  | 'inventory'
  | 'orders'
  | 'dispatch'
  | 'delivery'
  | 'reports'
  | 'profile';

export const StoreWebApp: React.FC = () => {
  const {
    stores,
    activeStoreId,
    setActiveStoreId,
    products,
    categories,
    stockMovements,
    orders,
    notifications,
    addProduct,
    updateProduct,
    deleteProduct,
    addCategory,
    adjustStock,
    updateOrderStatus,
    createDispatch,
    updateDeliveryStatus,
    updateStoreProfile,
    markAllNotificationsRead,
  } = useStore();

  const [tab, setTab] = useState<StoreNavTab>('overview');
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<GraniteProduct | null>(null);
  const [stockModalProduct, setStockModalProduct] = useState<GraniteProduct | null>(null);
  const [dispatchOrder, setDispatchOrder] = useState<Order | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Forms
  const [prodForm, setProdForm] = useState({
    name: '',
    sku: '',
    category: 'White Granite',
    origin: 'Indian' as GraniteOrigin,
    colorFamily: 'White' as GraniteColorFamily,
    pattern: 'Natural Mineral Veining',
    finish: 'Polished' as GraniteFinish,
    thicknessMm: 20,
    dimensions: '10 ft × 6 ft',
    pricePerSqFt: 250,
    availableSqFt: 800,
    lowStockThreshold: 200,
    slabBatchCode: 'BATCH-NEW-01',
    description: '',
    baseColor: '#E5E2DA',
    secondaryColor: '#7A7974',
    accentColor: '#403E3B',
  });

  const [newCatName, setNewCatName] = useState('');
  const [stockAdjustForm, setStockAdjustForm] = useState({
    type: 'Stock-In' as 'Stock-In' | 'Stock-Out' | 'Adjustment',
    quantitySqFt: 200,
    note: '',
  });
  const [dispatchForm, setDispatchForm] = useState({
    dispatchedSqFt: 0,
    vehicleNumber: 'KA-01-HG-4821',
    transporterName: 'Southern Heavy Stone Freight',
    driverPhone: '+91 98450 99120',
    assignedDriver: 'Suresh K.',
  });
  const [podInputs, setPodInputs] = useState<Record<string, string>>({});
  const [reportCategoryFilter, setReportCategoryFilter] = useState('All');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const activeStore = useMemo(
    () => stores.find((s) => s.id === activeStoreId) || stores[0],
    [stores, activeStoreId]
  );

  const storeProducts = useMemo(
    () => products.filter((p) => p.storeId === activeStore.id),
    [products, activeStore.id]
  );

  const storeOrders = useMemo(
    () => orders.filter((o) => o.storeId === activeStore.id),
    [orders, activeStore.id]
  );

  const storeMovements = useMemo(
    () => stockMovements.filter((m) => m.storeId === activeStore.id),
    [stockMovements, activeStore.id]
  );

  const storeNotifications = useMemo(
    () =>
      notifications.filter(
        (n) => n.audience === 'store' && (!n.storeId || n.storeId === activeStore.id)
      ),
    [notifications, activeStore.id]
  );

  const metrics = useMemo(() => {
    const activeProds = storeProducts.filter((p) => p.active).length;
    const outOfStock = storeProducts.filter((p) => p.availableSqFt <= 0).length;
    const lowStock = storeProducts.filter(
      (p) => p.availableSqFt > 0 && p.availableSqFt <= p.lowStockThreshold
    ).length;
    const totalInventorySqFt = storeProducts.reduce((s, p) => s + p.availableSqFt, 0);
    const inventoryValuation = storeProducts.reduce(
      (s, p) => s + p.availableSqFt * p.pricePerSqFt,
      0
    );

    const newOrders = storeOrders.filter(
      (o) => o.status === 'Order Placed' || o.status === 'Payment Confirmed'
    ).length;
    const confirmedOrders = storeOrders.filter(
      (o) => o.status === 'Order Confirmed by Store'
    ).length;
    const processingOrders = storeOrders.filter(
      (o) => o.status === 'Processing' || o.status === 'Ready for Dispatch'
    ).length;
    const dispatchedOrders = storeOrders.filter(
      (o) => o.status === 'Dispatched' || o.status === 'In Transit' || o.status === 'Out for Delivery'
    ).length;
    const deliveredOrders = storeOrders.filter((o) => o.status === 'Delivered').length;
    const cancelledOrders = storeOrders.filter((o) => o.status === 'Cancelled').length;

    const totalSales = storeOrders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((s, o) => s + o.totalAmount, 0);
    const pendingPayments = storeOrders
      .filter((o) => o.paymentStatus === 'Pending')
      .reduce((s, o) => s + o.totalAmount, 0);

    return {
      totalProducts: storeProducts.length,
      activeProds,
      outOfStock,
      lowStock,
      totalInventorySqFt,
      inventoryValuation,
      newOrders,
      confirmedOrders,
      processingOrders,
      dispatchedOrders,
      deliveredOrders,
      cancelledOrders,
      totalSales,
      pendingPayments,
    };
  }, [storeProducts, storeOrders]);

  const openAddProduct = () => {
    setEditingProduct(null);
    setProdForm({
      name: '',
      sku: `GR-ST-${Math.floor(100 + Math.random() * 899)}`,
      category: categories[0]?.name || 'White Granite',
      origin: 'Indian',
      colorFamily: 'White',
      pattern: 'Natural Mineral Veining',
      finish: 'Polished',
      thicknessMm: 20,
      dimensions: '10 ft × 6 ft',
      pricePerSqFt: 250,
      availableSqFt: 800,
      lowStockThreshold: 200,
      slabBatchCode: `BATCH-${Math.floor(10 + Math.random() * 89)}A`,
      description: 'Calibrated architectural granite slab ready for residential or commercial projects.',
      baseColor: '#E5E2DA',
      secondaryColor: '#7A7974',
      accentColor: '#403E3B',
    });
    setProductModalOpen(true);
  };

  const openEditProduct = (prod: GraniteProduct) => {
    setEditingProduct(prod);
    setProdForm({
      name: prod.name,
      sku: prod.sku,
      category: prod.category,
      origin: prod.origin,
      colorFamily: prod.colorFamily,
      pattern: prod.pattern,
      finish: prod.finish,
      thicknessMm: prod.thicknessMm,
      dimensions: prod.dimensions,
      pricePerSqFt: prod.pricePerSqFt,
      availableSqFt: prod.availableSqFt,
      lowStockThreshold: prod.lowStockThreshold,
      slabBatchCode: prod.slabBatchCode,
      description: prod.description,
      baseColor: prod.procedural.baseColor,
      secondaryColor: prod.procedural.secondaryColor,
      accentColor: prod.procedural.accentColor,
    });
    setProductModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodForm.name.trim()) return;
    if (editingProduct) {
      updateProduct(editingProduct.id, {
        name: prodForm.name,
        sku: prodForm.sku,
        category: prodForm.category,
        origin: prodForm.origin,
        colorFamily: prodForm.colorFamily,
        pattern: prodForm.pattern,
        finish: prodForm.finish,
        thicknessMm: prodForm.thicknessMm,
        dimensions: prodForm.dimensions,
        pricePerSqFt: prodForm.pricePerSqFt,
        availableSqFt: prodForm.availableSqFt,
        lowStockThreshold: prodForm.lowStockThreshold,
        slabBatchCode: prodForm.slabBatchCode,
        description: prodForm.description,
      });
      showToast(`Updated ${prodForm.name}.`);
    } else {
      addProduct({
        sku: prodForm.sku,
        storeId: activeStore.id,
        name: prodForm.name,
        description: prodForm.description,
        category: prodForm.category,
        origin: prodForm.origin,
        colorFamily: prodForm.colorFamily,
        pattern: prodForm.pattern,
        finish: prodForm.finish,
        thicknessMm: prodForm.thicknessMm,
        dimensions: prodForm.dimensions,
        pricePerSqFt: prodForm.pricePerSqFt,
        availableSqFt: prodForm.availableSqFt,
        lowStockThreshold: prodForm.lowStockThreshold,
        active: true,
        featured: true,
        tags: [prodForm.colorFamily.toLowerCase(), prodForm.finish.toLowerCase()],
        procedural: {
          baseColor: prodForm.baseColor,
          secondaryColor: prodForm.secondaryColor,
          accentColor: prodForm.accentColor,
          veinStyle: 'flowing',
        },
        slabBatchCode: prodForm.slabBatchCode,
      });
      showToast(`Onboarded ${prodForm.name} to catalog.`);
    }
    setProductModalOpen(false);
  };

  const handleExportCsv = () => {
    const header = 'OrderNumber,Date,Customer,Status,PaymentStatus,TotalINR\n';
    const rows = storeOrders
      .map(
        (o) =>
          `${o.orderNumber},${o.createdAt},"${o.customerName}",${o.status},${o.paymentStatus},${o.totalAmount}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeStore.name.replace(/\s+/g, '-').toLowerCase()}-sales-report.csv`;
    a.click();
    showToast('Sales & order report exported as CSV.');
  };

  const navItems: { id: StoreNavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Monitoring Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Products & Categories', icon: Boxes },
    { id: 'inventory', label: 'Inventory & Stock', icon: AlertTriangle },
    { id: 'orders', label: 'Order Management', icon: ClipboardList },
    { id: 'dispatch', label: 'Dispatch Queue', icon: Truck },
    { id: 'delivery', label: 'Home Delivery', icon: Home },
    { id: 'reports', label: 'Reports & Export', icon: BarChart3 },
    { id: 'profile', label: 'Store Profile', icon: Settings },
  ];

  return (
    <div className="min-h-[calc(100vh-110px)] bg-[var(--sc-bg)] text-[var(--sc-ink)] flex flex-col lg:flex-row">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-[var(--sc-hero)] text-white px-4 py-3 rounded-xl shadow-lg text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 text-[var(--sc-accent-light)]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Left Sidebar */}
      <aside className="lg:w-64 shrink-0 bg-[var(--sc-surface)] border-b lg:border-b-0 lg:border-r border-[var(--sc-border)] p-4 space-y-4">
        <div className="flex items-center gap-3 pb-3 border-b border-[var(--sc-border)]">
          <img
            src={BRAND_LOGO_IMAGE}
            alt="Granite Zone"
            className="w-12 h-12 rounded-xl object-cover shadow-sm ring-1 ring-black/10 shrink-0"
          />
          <div>
            <p className="font-editorial text-lg font-semibold text-[var(--sc-ink)] leading-tight">
              Granite Zone
            </p>
            <p className="text-[10px] font-medium uppercase tracking-wider text-[var(--sc-accent)]">
              Staff Portal
            </p>
          </div>
        </div>
        <div className="space-y-1.5 pb-3 border-b border-[var(--sc-border)]">
          <label className="text-[11px] font-medium text-[var(--sc-ink-muted)] block">
            Staff Working Branch
          </label>
          <select
            value={activeStore.id}
            onChange={(e) => setActiveStoreId(e.target.value)}
            className="w-full px-2.5 py-2 text-xs font-semibold bg-[var(--sc-surface-muted)] border border-[var(--sc-border)] rounded-lg"
          >
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.status})
              </option>
            ))}
          </select>
          <p className="text-[11px] text-[var(--sc-ink-muted)]">
            {activeStore.branchCode || 'BRANCH'} · {activeStore.ownerName}
          </p>
        </div>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)]'
                    : 'text-[var(--sc-ink)] hover:bg-[var(--sc-surface-muted)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Monitoring Workspace */}
      <div className="flex-1 p-5 sm:p-8 space-y-6 overflow-x-hidden">
        {/* Top Context Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--sc-border)] pb-4">
          <div>
            <p className="text-xs text-[var(--sc-ink-muted)]">
              {activeStore.name} · {activeStore.city} · Status: {activeStore.status}
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--sc-ink)] mt-0.5">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={openAddProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg hover:bg-[var(--sc-primary-hover)] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Granite Slab</span>
            </button>
          </div>
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            {/* Primary KPI Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                ['Total Sales', formatCurrency(metrics.totalSales)],
                ['Inventory Area', `${metrics.totalInventorySqFt.toLocaleString('en-IN')} sf`],
                ['Active Products', `${metrics.activeProds} / ${metrics.totalProducts}`],
                ['New Orders', String(metrics.newOrders)],
                ['In Dispatch', String(metrics.dispatchedOrders)],
                ['Out of Stock', String(metrics.outOfStock)],
              ].map(([label, val]) => (
                <div key={label} className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-4">
                  <p className="text-[11px] text-[var(--sc-ink-muted)]">{label}</p>
                  <p className="text-lg font-semibold font-mono tabular-nums text-[var(--sc-ink)] mt-1">
                    {val}
                  </p>
                </div>
              ))}
            </div>

            {/* Order Pipeline Breakdown */}
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5">
              <h3 className="text-sm font-semibold text-[var(--sc-ink)] mb-3">
                Order Lifecycle Monitor
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                {[
                  ['New', metrics.newOrders],
                  ['Confirmed', metrics.confirmedOrders],
                  ['Processing', metrics.processingOrders],
                  ['Dispatched', metrics.dispatchedOrders],
                  ['Delivered', metrics.deliveredOrders],
                  ['Cancelled', metrics.cancelledOrders],
                ].map(([stage, count]) => (
                  <div key={String(stage)} className="bg-[var(--sc-surface-muted)] rounded-lg p-3">
                    <span className="text-[var(--sc-ink-muted)] block">{stage}</span>
                    <span className="text-base font-mono font-semibold tabular-nums text-[var(--sc-ink)]">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Alerts & Notifications */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[var(--sc-ink)] flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[var(--sc-accent)]" />
                    <span>Live Store Alerts</span>
                  </h3>
                  <button
                    onClick={() => markAllNotificationsRead('store')}
                    className="text-xs text-[var(--sc-accent)] hover:underline"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="divide-y divide-[var(--sc-border)]">
                  {storeNotifications.length === 0 ? (
                    <p className="text-xs text-[var(--sc-ink-muted)] py-4">No store notifications.</p>
                  ) : (
                    storeNotifications.slice(0, 6).map((n) => (
                      <div key={n.id} className="py-2.5 flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs font-semibold text-[var(--sc-ink)]">{n.title}</p>
                          <p className="text-xs text-[var(--sc-ink-muted)]">{n.message}</p>
                        </div>
                        <span className="text-[11px] text-stone-400 whitespace-nowrap shrink-0">
                          {n.timestamp}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[var(--sc-ink)]">
                  Low &amp; Out-of-Stock Watchlist
                </h3>
                <div className="space-y-2.5">
                  {storeProducts
                    .filter((p) => p.availableSqFt <= p.lowStockThreshold)
                    .map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 py-2 border-b border-[var(--sc-border)] last:border-0"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[var(--sc-ink)]">{p.name}</p>
                          <p className="text-[11px] font-mono text-red-700 dark:text-red-400 tabular-nums">
                            {p.availableSqFt} sq.ft left (Min {p.lowStockThreshold} sf)
                          </p>
                        </div>
                        <button
                          onClick={() => {
                            setStockModalProduct(p);
                            setStockAdjustForm({
                              type: 'Stock-In',
                              quantitySqFt: 400,
                              note: 'Quarry restock',
                            });
                          }}
                          className="px-2.5 py-1.5 text-[11px] font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-md"
                        >
                          + Restock
                        </button>
                      </div>
                    ))}
                  {storeProducts.every((p) => p.availableSqFt > p.lowStockThreshold) && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">
                      All slabs are above low-stock thresholds.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PRODUCTS & CATEGORIES */}
        {tab === 'products' && (
          <div className="space-y-6">
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--sc-border)] text-[var(--sc-ink-muted)]">
                    <th className="py-3 px-4 font-medium">Product</th>
                    <th className="py-3 px-3 font-medium">SKU / Batch</th>
                    <th className="py-3 px-3 font-medium">Category &amp; Finish</th>
                    <th className="py-3 px-3 text-right font-medium">Price / sf</th>
                    <th className="py-3 px-3 text-right font-medium">Available</th>
                    <th className="py-3 px-3 font-medium">Status</th>
                    <th className="py-3 px-4 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--sc-border)]">
                  {storeProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-[var(--sc-surface-muted)]">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <StoneImage product={p} className="w-10 h-10 rounded-md shrink-0" />
                          <div>
                            <p className="font-semibold text-[var(--sc-ink)]">{p.name}</p>
                            <p className="text-[11px] text-[var(--sc-ink-muted)]">
                              {p.thicknessMm}mm · {p.dimensions}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[var(--sc-ink-muted)]">
                        {p.sku}
                        <span className="block text-[10px] text-stone-400">{p.slabBatchCode}</span>
                      </td>
                      <td className="py-3 px-3 text-[var(--sc-ink-muted)]">
                        {p.category} · {p.finish}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                        ₹{p.pricePerSqFt}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {p.availableSqFt} sf
                      </td>
                      <td className="py-3 px-3">
                        <button
                          onClick={() => updateProduct(p.id, { active: !p.active })}
                          className={`text-xs font-medium underline ${
                            p.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-400'
                          }`}
                        >
                          {p.active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => openEditProduct(p)}
                            aria-label="Edit product"
                            className="p-1.5 text-[var(--sc-ink-muted)] hover:text-[var(--sc-ink)]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              deleteProduct(p.id);
                              showToast(`Removed ${p.name}.`);
                            }}
                            aria-label="Delete product"
                            className="p-1.5 text-stone-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Category Manager */}
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-[var(--sc-ink)]">Granite Categories</h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="New category name..."
                    className="px-3 py-1.5 text-xs border border-[var(--sc-border)] rounded-lg"
                  />
                  <button
                    onClick={() => {
                      if (!newCatName.trim()) return;
                      addCategory(newCatName.trim(), 'Custom store granite collection');
                      setNewCatName('');
                      showToast('Category added.');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
                  >
                    Add Category
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-[var(--sc-ink-muted)]">
                {categories.map((c, idx) => (
                  <span key={c.id}>
                    {c.name}
                    {idx < categories.length - 1 ? ' · ' : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* INVENTORY */}
        {tab === 'inventory' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-4">
                <p className="text-xs text-[var(--sc-ink-muted)]">Available Stock</p>
                <p className="text-2xl font-mono font-semibold tabular-nums mt-1">
                  {metrics.totalInventorySqFt.toLocaleString('en-IN')} sq.ft
                </p>
              </div>
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-4">
                <p className="text-xs text-[var(--sc-ink-muted)]">Stock Valuation</p>
                <p className="text-2xl font-mono font-semibold tabular-nums mt-1">
                  {formatCurrency(metrics.inventoryValuation)}
                </p>
              </div>
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-4">
                <p className="text-xs text-[var(--sc-ink-muted)]">Low / Out-of-Stock Alerts</p>
                <p className="text-2xl font-mono font-semibold tabular-nums mt-1 text-[var(--sc-accent)]">
                  {metrics.lowStock + metrics.outOfStock} SKUs
                </p>
              </div>
            </div>

            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--sc-border)] text-[var(--sc-ink-muted)]">
                    <th className="py-3 px-4 font-medium">Slab / Batch</th>
                    <th className="py-3 px-3 text-right font-medium">Available</th>
                    <th className="py-3 px-3 text-right font-medium">Reserved</th>
                    <th className="py-3 px-3 text-right font-medium">Sold</th>
                    <th className="py-3 px-3 text-right font-medium">Valuation</th>
                    <th className="py-3 px-4 text-right font-medium">Stock Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--sc-border)]">
                  {storeProducts.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[var(--sc-ink)]">{p.name}</p>
                        <p className="text-[11px] font-mono text-[var(--sc-ink-muted)]">{p.slabBatchCode}</p>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                        {p.availableSqFt} sf
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[var(--sc-ink-muted)]">
                        {p.reservedSqFt} sf
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[var(--sc-ink-muted)]">
                        {p.soldSqFt} sf
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {formatCurrency(p.availableSqFt * p.pricePerSqFt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => {
                            setStockModalProduct(p);
                            setStockAdjustForm({
                              type: 'Stock-In',
                              quantitySqFt: 250,
                              note: 'Yard batch update',
                            });
                          }}
                          className="px-3 py-1.5 text-xs font-semibold border border-[var(--sc-border)] rounded-lg hover:bg-[var(--sc-surface-muted)]"
                        >
                          Adjust Stock
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Stock Movement Ledger */}
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[var(--sc-ink)]">Stock Movement History</h3>
              <div className="divide-y divide-[var(--sc-border)] text-xs">
                {storeMovements.map((m) => {
                  const prod = products.find((p) => p.id === m.productId);
                  return (
                    <div key={m.id} className="py-2.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-[var(--sc-ink)]">
                          {m.type} · {prod?.name || m.productId} ({m.quantitySqFt} sq.ft)
                        </p>
                        <p className="text-[var(--sc-ink-muted)]">{m.note}</p>
                      </div>
                      <span className="font-mono text-[11px] text-stone-400 whitespace-nowrap">
                        {m.timestamp}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-4">
            {storeOrders.map((ord) => (
              <div
                key={ord.id}
                className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[var(--sc-ink-muted)]">
                      {ord.createdAt} · Customer: {ord.customerName} ({ord.customerPhone})
                    </p>
                    <h3 className="text-base font-semibold font-mono text-[var(--sc-ink)] mt-0.5">
                      {ord.orderNumber}
                    </h3>
                    <p className="text-xs text-[var(--sc-ink-muted)] mt-1">{ord.deliveryAddress}</p>
                  </div>

                  <div className="text-right space-y-1">
                    <p className="text-xs font-semibold text-[var(--sc-accent)]">
                      {ord.status} · {ord.paymentStatus} ({ord.paymentMethod})
                    </p>
                    <p className="text-lg font-mono font-semibold tabular-nums">
                      {formatCurrency(ord.totalAmount)}
                    </p>
                  </div>
                </div>

                <div className="border-t border-b border-[var(--sc-border)] py-3 space-y-1.5 text-xs">
                  {ord.items.map((it) => (
                    <div key={it.sku} className="flex justify-between">
                      <span>
                        {it.productName} ({it.finish}, {it.thicknessMm}mm) × {it.quantitySqFt} sq.ft
                      </span>
                      <span className="font-mono font-medium">
                        {formatCurrency(it.pricePerSqFt * it.quantitySqFt)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={() => setInvoiceOrder(ord)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[var(--sc-border)] rounded-lg hover:bg-[var(--sc-surface-muted)]"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>View / Print Invoice</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {(ord.status === 'Order Placed' || ord.status === 'Payment Confirmed') && (
                      <button
                        onClick={() => {
                          updateOrderStatus(ord.id, 'Order Confirmed by Store', 'Confirmed by Store Manager');
                          showToast(`Confirmed ${ord.orderNumber}.`);
                        }}
                        className="px-3.5 py-1.5 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
                      >
                        Confirm Order
                      </button>
                    )}

                    {ord.status === 'Order Confirmed by Store' && (
                      <button
                        onClick={() => {
                          updateOrderStatus(ord.id, 'Processing', 'Edge finishing and slab inspection started');
                          showToast(`${ord.orderNumber} marked Processing.`);
                        }}
                        className="px-3.5 py-1.5 text-xs font-semibold bg-[var(--sc-accent)] text-white rounded-lg"
                      >
                        Mark Processing
                      </button>
                    )}

                    {(ord.status === 'Order Confirmed by Store' || ord.status === 'Processing') && (
                      <button
                        onClick={() => {
                          const totalSqFt = ord.items.reduce((s, it) => s + it.quantitySqFt, 0);
                          setDispatchForm({
                            dispatchedSqFt: totalSqFt,
                            vehicleNumber: 'KA-01-HG-4821',
                            transporterName: 'Southern Heavy Stone Freight',
                            driverPhone: '+91 98450 99120',
                            assignedDriver: 'Suresh K.',
                          });
                          setDispatchOrder(ord);
                        }}
                        className="px-3.5 py-1.5 text-xs font-semibold border border-[var(--sc-primary)] text-[var(--sc-ink)] rounded-lg hover:bg-[var(--sc-surface-muted)]"
                      >
                        Arrange Dispatch
                      </button>
                    )}

                    {ord.status !== 'Delivered' && ord.status !== 'Cancelled' && (
                      <button
                        onClick={() => {
                          updateOrderStatus(ord.id, 'Cancelled', 'Cancelled by Store & refund initiated');
                          showToast(`Cancelled ${ord.orderNumber}; reserved stock released.`);
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 rounded-lg"
                      >
                        Cancel Order
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* DISPATCH */}
        {tab === 'dispatch' && (
          <div className="space-y-6">
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[var(--sc-ink)]">
                Ready for Dispatch Queue
              </h3>
              {storeOrders.filter(
                (o) =>
                  o.status === 'Order Confirmed by Store' ||
                  o.status === 'Processing' ||
                  o.status === 'Ready for Dispatch'
              ).length === 0 ? (
                <p className="text-xs text-[var(--sc-ink-muted)]">No confirmed orders awaiting dispatch.</p>
              ) : (
                <div className="space-y-3">
                  {storeOrders
                    .filter(
                      (o) =>
                        o.status === 'Order Confirmed by Store' ||
                        o.status === 'Processing' ||
                        o.status === 'Ready for Dispatch'
                    )
                    .map((ord) => {
                      const totalSqFt = ord.items.reduce((s, it) => s + it.quantitySqFt, 0);
                      return (
                        <div
                          key={ord.id}
                          className="flex flex-wrap items-center justify-between gap-4 border border-[var(--sc-border)] rounded-xl p-4"
                        >
                          <div>
                            <p className="text-xs font-mono font-semibold">{ord.orderNumber}</p>
                            <p className="text-xs text-[var(--sc-ink-muted)]">
                              {ord.customerName} · {totalSqFt} sq.ft · {ord.deliveryAddress}
                            </p>
                          </div>
                          <button
                            onClick={() => {
                              setDispatchForm({
                                dispatchedSqFt: totalSqFt,
                                vehicleNumber: 'KA-01-HG-4821',
                                transporterName: 'Southern Heavy Stone Freight',
                                driverPhone: '+91 98450 99120',
                                assignedDriver: 'Suresh K.',
                              });
                              setDispatchOrder(ord);
                            }}
                            className="px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
                          >
                            Dispatch Now
                          </button>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[var(--sc-ink)]">Dispatch History</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--sc-border)] text-[var(--sc-ink-muted)]">
                      <th className="py-2.5 pr-4 font-medium">Order</th>
                      <th className="py-2.5 pr-4 font-medium">Tracking Ref</th>
                      <th className="py-2.5 pr-4 font-medium">Vehicle &amp; Transporter</th>
                      <th className="py-2.5 pr-4 text-right font-medium">Dispatched / Rem.</th>
                      <th className="py-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--sc-border)]">
                    {storeOrders
                      .filter((o) => o.dispatch)
                      .map((o) => (
                        <tr key={o.id}>
                          <td className="py-3 pr-4 font-mono">{o.orderNumber}</td>
                          <td className="py-3 pr-4 font-mono">{o.dispatch!.trackingRef}</td>
                          <td className="py-3 pr-4">
                            {o.dispatch!.vehicleNumber} · {o.dispatch!.transporterName}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums">
                            {o.dispatch!.dispatchedSqFt} / {o.dispatch!.remainingSqFt} sf
                          </td>
                          <td className="py-3 font-medium text-[var(--sc-accent)]">{o.dispatch!.status}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* HOME DELIVERY */}
        {tab === 'delivery' && (
          <div className="space-y-4">
            {storeOrders
              .filter((o) => o.delivery || o.status === 'Dispatched' || o.status === 'Out for Delivery' || o.status === 'Delivered')
              .map((ord) => {
                const del = ord.delivery;
                return (
                  <div
                    key={ord.id}
                    className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-mono font-semibold text-[var(--sc-ink)]">
                          {ord.orderNumber} · {ord.customerName} ({ord.customerPhone})
                        </p>
                        <p className="text-xs text-[var(--sc-ink-muted)] mt-0.5">{ord.deliveryAddress}</p>
                        <p className="text-[11px] text-[var(--sc-ink-muted)] mt-1">
                          Driver: {del?.assignedDriver || 'Assigned'} · Est. Date: {ord.estimatedDelivery} · Charge:{' '}
                          {formatCurrency(ord.deliveryCharge)}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[var(--sc-accent)]">
                        {del?.status || ord.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--sc-border)]">
                      <input
                        type="text"
                        placeholder="Proof of delivery note (e.g. POD signed by site engineer)"
                        value={podInputs[ord.id] || ''}
                        onChange={(e) => setPodInputs({ ...podInputs, [ord.id]: e.target.value })}
                        className="flex-1 min-w-[220px] px-3 py-1.5 text-xs border border-[var(--sc-border)] rounded-lg"
                      />
                      {(
                        [
                          'Ready for Delivery',
                          'Out for Delivery',
                          'Delivered',
                          'Delivery Failed',
                        ] as DeliveryStatus[]
                      ).map((st) => (
                        <button
                          key={st}
                          onClick={() => {
                            updateDeliveryStatus(ord.id, st, podInputs[ord.id]);
                            showToast(`${ord.orderNumber} delivery updated to ${st}.`);
                          }}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                            del?.status === st
                              ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                              : 'border-[var(--sc-border)] text-[var(--sc-ink)] hover:bg-[var(--sc-surface-muted)]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
          </div>
        )}

        {/* REPORTS & ANALYTICS */}
        {tab === 'reports' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-4">
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-[var(--sc-ink-muted)]">Category Filter:</span>
                <select
                  value={reportCategoryFilter}
                  onChange={(e) => setReportCategoryFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-[var(--sc-border)] rounded-lg"
                >
                  <option value="All">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                onClick={handleExportCsv}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Sales CSV</span>
              </button>
            </div>

            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[var(--sc-ink)]">
                Product-Wise Revenue &amp; Sold Volume
              </h3>
              <div className="space-y-3">
                {storeProducts
                  .filter(
                    (p) => reportCategoryFilter === 'All' || p.category === reportCategoryFilter
                  )
                  .map((p) => {
                    const revenue = p.soldSqFt * p.pricePerSqFt;
                    const maxRev = Math.max(
                      ...storeProducts.map((sp) => sp.soldSqFt * sp.pricePerSqFt),
                      1
                    );
                    const pct = Math.round((revenue / maxRev) * 100);
                    return (
                      <div key={p.id} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-[var(--sc-ink)]">
                            {p.name} ({p.soldSqFt.toLocaleString('en-IN')} sq.ft sold)
                          </span>
                          <span className="font-mono font-semibold tabular-nums">
                            {formatCurrency(revenue)}
                          </span>
                        </div>
                        <div className="h-2 bg-[var(--sc-surface-muted)] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[var(--sc-accent)] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* BRANCH PROFILE */}
        {tab === 'profile' && (
          <div className="space-y-5 max-w-2xl">
            <ThemeColorPicker variant="card" />
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-6 space-y-4">
              <h3 className="text-lg font-semibold text-[var(--sc-ink)]">Branch Yard &amp; Staff Details</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">Branch Name</label>
                  <input
                    value={activeStore.name}
                    onChange={(e) => updateStoreProfile(activeStore.id, { name: e.target.value })}
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">Branch Manager / Lead</label>
                  <input
                    value={activeStore.ownerName}
                    onChange={(e) => updateStoreProfile(activeStore.id, { ownerName: e.target.value })}
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">Phone</label>
                  <input
                    value={activeStore.phone}
                    onChange={(e) => updateStoreProfile(activeStore.id, { phone: e.target.value })}
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">City</label>
                  <input
                    value={activeStore.city}
                    onChange={(e) => updateStoreProfile(activeStore.id, { city: e.target.value })}
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[var(--sc-ink-muted)] block mb-1">Yard &amp; Showroom Address</label>
                  <input
                    value={activeStore.address}
                    onChange={(e) => updateStoreProfile(activeStore.id, { address: e.target.value })}
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-lg"
                  />
                </div>
              </div>
              <p className="text-xs text-[var(--sc-ink-muted)]">
                Changes save automatically and reflect immediately on the Customer storefront.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProduct}
            className="bg-[var(--sc-surface)] rounded-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-[var(--sc-border)] pb-3">
              <h3 className="text-lg font-semibold">
                {editingProduct ? `Edit ${editingProduct.name}` : 'Add New Granite Product'}
              </h3>
              <button type="button" onClick={() => setProductModalOpen(false)}>
                <X className="w-5 h-5 text-[var(--sc-ink-muted)]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Granite Name</label>
                <input
                  required
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] rounded-lg"
                />
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">SKU Code</label>
                <input
                  required
                  value={prodForm.sku}
                  onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Category</label>
                <select
                  value={prodForm.category}
                  onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] rounded-lg"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Finish</label>
                <select
                  value={prodForm.finish}
                  onChange={(e) => setProdForm({ ...prodForm, finish: e.target.value as GraniteFinish })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] rounded-lg"
                >
                  {(['Polished', 'Honed', 'Leather', 'Flamed', 'Brushed'] as GraniteFinish[]).map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Colour Family</label>
                <select
                  value={prodForm.colorFamily}
                  onChange={(e) =>
                    setProdForm({ ...prodForm, colorFamily: e.target.value as GraniteColorFamily })
                  }
                  className="w-full px-3 py-2 border border-[var(--sc-border)] rounded-lg"
                >
                  {(['White', 'Black', 'Grey', 'Red', 'Brown', 'Green', 'Gold'] as GraniteColorFamily[]).map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Price per Sq.Ft (₹)</label>
                <input
                  type="number"
                  min={50}
                  value={prodForm.pricePerSqFt}
                  onChange={(e) => setProdForm({ ...prodForm, pricePerSqFt: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Available Stock (Sq.Ft)</label>
                <input
                  type="number"
                  min={0}
                  value={prodForm.availableSqFt}
                  onChange={(e) => setProdForm({ ...prodForm, availableSqFt: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Thickness (mm) &amp; Dimensions</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={prodForm.thicknessMm}
                    onChange={(e) => setProdForm({ ...prodForm, thicknessMm: Number(e.target.value) })}
                    className="w-16 px-2 py-2 border border-[var(--sc-border)] rounded-lg font-mono"
                  />
                  <input
                    value={prodForm.dimensions}
                    onChange={(e) => setProdForm({ ...prodForm, dimensions: e.target.value })}
                    className="flex-1 px-2 py-2 border border-[var(--sc-border)] rounded-lg"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="text-[var(--sc-ink-muted)] block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="px-4 py-2 text-xs font-medium border border-[var(--sc-border)] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
              >
                {editingProduct ? 'Save Changes' : 'Publish Slab'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {stockModalProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-[var(--sc-surface)] rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold">Adjust Stock · {stockModalProduct.name}</h3>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                {(['Stock-In', 'Stock-Out', 'Adjustment'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setStockAdjustForm({ ...stockAdjustForm, type: t })}
                    className={`py-2 font-medium rounded-lg border ${
                      stockAdjustForm.type === t
                        ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                        : 'border-[var(--sc-border)]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Quantity (Sq.Ft)</label>
                <input
                  type="number"
                  value={stockAdjustForm.quantitySqFt}
                  onChange={(e) =>
                    setStockAdjustForm({ ...stockAdjustForm, quantitySqFt: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-[var(--sc-border)] rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Reason / Reference</label>
                <input
                  value={stockAdjustForm.note}
                  onChange={(e) => setStockAdjustForm({ ...stockAdjustForm, note: e.target.value })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setStockModalProduct(null)}
                className="px-4 py-2 text-xs border border-[var(--sc-border)] rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  adjustStock({
                    productId: stockModalProduct.id,
                    type: stockAdjustForm.type,
                    quantitySqFt: stockAdjustForm.quantitySqFt,
                    note: stockAdjustForm.note || 'Manual adjustment',
                    performedBy: activeStore.ownerName,
                  });
                  setStockModalProduct(null);
                  showToast('Inventory updated.');
                }}
                className="px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
              >
                Apply Stock Update
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dispatch Modal */}
      {dispatchOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-[var(--sc-surface)] rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold">
              Dispatch Order · {dispatchOrder.orderNumber}
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">
                  Dispatched Quantity (Sq.Ft — supports partial dispatch)
                </label>
                <input
                  type="number"
                  value={dispatchForm.dispatchedSqFt}
                  onChange={(e) =>
                    setDispatchForm({ ...dispatchForm, dispatchedSqFt: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-[var(--sc-border)] rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Vehicle Number</label>
                <input
                  value={dispatchForm.vehicleNumber}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, vehicleNumber: e.target.value })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Transporter</label>
                <input
                  value={dispatchForm.transporterName}
                  onChange={(e) =>
                    setDispatchForm({ ...dispatchForm, transporterName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[var(--sc-border)] rounded-lg"
                />
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Assigned Delivery Driver</label>
                <input
                  value={dispatchForm.assignedDriver}
                  onChange={(e) =>
                    setDispatchForm({ ...dispatchForm, assignedDriver: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[var(--sc-border)] rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDispatchOrder(null)}
                className="px-4 py-2 text-xs border border-[var(--sc-border)] rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  createDispatch({
                    orderId: dispatchOrder.id,
                    ...dispatchForm,
                  });
                  setDispatchOrder(null);
                  showToast(`Dispatched ${dispatchOrder.orderNumber}. Customer notified.`);
                }}
                className="px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
              >
                Confirm Dispatch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable GST Invoice Modal */}
      {invoiceOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-[var(--sc-surface)] rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--sc-border)] pb-3">
              <div>
                <h3 className="text-lg font-semibold">Tax Invoice · {invoiceOrder.orderNumber}</h3>
                <p className="text-xs text-[var(--sc-ink-muted)]">
                  {activeStore.name} (GST: {activeStore.gstNumber})
                </p>
              </div>
              <button onClick={() => setInvoiceOrder(null)}>
                <X className="w-5 h-5 text-[var(--sc-ink-muted)]" />
              </button>
            </div>
            <div className="text-xs space-y-2">
              <p>
                <strong>Bill To:</strong> {invoiceOrder.customerName} · {invoiceOrder.customerPhone}
              </p>
              <p>
                <strong>Delivery Site:</strong> {invoiceOrder.deliveryAddress}
              </p>
              <div className="border-t border-b border-[var(--sc-border)] py-2 space-y-1">
                {invoiceOrder.items.map((it) => (
                  <div key={it.sku} className="flex justify-between">
                    <span>
                      {it.productName} ({it.quantitySqFt} sq.ft)
                    </span>
                    <span className="font-mono">{formatCurrency(it.pricePerSqFt * it.quantitySqFt)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-semibold text-sm pt-1">
                <span>Total Paid ({invoiceOrder.paymentMethod})</span>
                <span className="font-mono">{formatCurrency(invoiceOrder.totalAmount)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
