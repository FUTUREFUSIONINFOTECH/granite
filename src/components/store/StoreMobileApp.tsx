import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  FileText,
  Layers,
  LayoutDashboard,
  Maximize2,
  Minus,
  Plus,
  Printer,
  Search,
  Settings,
  Smartphone,
  Store as StoreIcon,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BRAND_LOGO_IMAGE, BRANCH_SCENE_IMAGES, HERO_SHOWROOM_IMAGE } from '../../data/seedData';
import {
  DeliveryStatus,
  GraniteColorFamily,
  GraniteFinish,
  GraniteOrigin,
  GraniteProduct,
  Order,
} from '../../types/granite';
import { formatCurrency } from '../../utils/stoneTexture';
import { AndroidPhoneFrame } from '../common/AndroidPhoneFrame';
import { StoneImage } from '../common/StoneImage';
import { ThemeColorPicker } from '../common/ThemeColorPicker';

type StoreMobileTab = 'dashboard' | 'catalog' | 'stock' | 'orders' | 'dispatch';
type DispatchSubTab = 'queue' | 'delivery' | 'history';
type OrderFilter =
  | 'All'
  | 'New'
  | 'Confirmed'
  | 'Processing'
  | 'Dispatched'
  | 'Delivered'
  | 'Cancelled';

export const StoreMobileApp: React.FC = () => {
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

  const [tab, setTab] = useState<StoreMobileTab>('dashboard');
  const [dispatchSubTab, setDispatchSubTab] = useState<DispatchSubTab>('queue');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('All');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [showAllLedger, setShowAllLedger] = useState(false);
  const [phoneFrame, setPhoneFrame] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Bottom Sheets / Overlays
  const [productSheetOpen, setProductSheetOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<GraniteProduct | null>(null);
  const [stockSheetProduct, setStockSheetProduct] = useState<GraniteProduct | null>(null);
  const [dispatchSheetOrder, setDispatchSheetOrder] = useState<Order | null>(null);
  const [invoiceSheetOrder, setInvoiceSheetOrder] = useState<Order | null>(null);
  const [reportsSheetOpen, setReportsSheetOpen] = useState(false);
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);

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
    setTimeout(() => setToast(null), 2600);
  };

  const activeStore = useMemo(
    () => stores.find((s) => s.id === activeStoreId) || stores[0],
    [stores, activeStoreId]
  );

  const storeProducts = useMemo(
    () => products.filter((p) => p.storeId === activeStore.id),
    [products, activeStore.id]
  );

  const filteredCatalog = useMemo(() => {
    if (!catalogSearch.trim()) return storeProducts;
    const q = catalogSearch.toLowerCase();
    return storeProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.slabBatchCode.toLowerCase().includes(q)
    );
  }, [storeProducts, catalogSearch]);

  const storeOrders = useMemo(
    () => orders.filter((o) => o.storeId === activeStore.id),
    [orders, activeStore.id]
  );

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'All') return storeOrders;
    if (orderFilter === 'New') {
      return storeOrders.filter(
        (o) => o.status === 'Order Placed' || o.status === 'Payment Confirmed'
      );
    }
    if (orderFilter === 'Confirmed') {
      return storeOrders.filter((o) => o.status === 'Order Confirmed by Store');
    }
    if (orderFilter === 'Processing') {
      return storeOrders.filter(
        (o) => o.status === 'Processing' || o.status === 'Ready for Dispatch'
      );
    }
    if (orderFilter === 'Dispatched') {
      return storeOrders.filter(
        (o) =>
          o.status === 'Dispatched' ||
          o.status === 'In Transit' ||
          o.status === 'Out for Delivery'
      );
    }
    return storeOrders.filter((o) => o.status === orderFilter);
  }, [storeOrders, orderFilter]);

  const storeMovements = useMemo(
    () => stockMovements.filter((m) => m.storeId === activeStore.id),
    [stockMovements, activeStore.id]
  );

  const storeNotifs = useMemo(
    () =>
      notifications.filter(
        (n) => n.audience === 'store' && (!n.storeId || n.storeId === activeStore.id)
      ),
    [notifications, activeStore.id]
  );

  const unreadNotifs = storeNotifs.filter((n) => !n.read).length;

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

    const newOrdersList = storeOrders.filter(
      (o) => o.status === 'Order Placed' || o.status === 'Payment Confirmed'
    );
    const confirmedOrders = storeOrders.filter(
      (o) => o.status === 'Order Confirmed by Store'
    ).length;
    const processingOrders = storeOrders.filter(
      (o) => o.status === 'Processing' || o.status === 'Ready for Dispatch'
    ).length;
    const dispatchedOrders = storeOrders.filter(
      (o) =>
        o.status === 'Dispatched' ||
        o.status === 'In Transit' ||
        o.status === 'Out for Delivery'
    ).length;
    const deliveredOrders = storeOrders.filter((o) => o.status === 'Delivered').length;

    const totalSales = storeOrders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((s, o) => s + o.totalAmount, 0);

    return {
      totalProducts: storeProducts.length,
      activeProds,
      outOfStock,
      lowStock,
      totalInventorySqFt,
      inventoryValuation,
      newOrders: newOrdersList.length,
      newOrdersList,
      confirmedOrders,
      processingOrders,
      dispatchedOrders,
      deliveredOrders,
      totalSales,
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
    setProductSheetOpen(true);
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
    setProductSheetOpen(true);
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
        procedural: {
          ...editingProduct.procedural,
          baseColor: prodForm.baseColor,
          secondaryColor: prodForm.secondaryColor,
          accentColor: prodForm.accentColor,
        },
      });
      showToast(`Updated ${prodForm.name}`);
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
      showToast(`Published ${prodForm.name} to catalog`);
    }
    setProductSheetOpen(false);
  };

  const openDispatchSheet = (ord: Order) => {
    const totalSqFt = ord.items.reduce((s, it) => s + it.quantitySqFt, 0);
    setDispatchForm({
      dispatchedSqFt: totalSqFt,
      vehicleNumber: 'KA-01-HG-4821',
      transporterName: 'Southern Heavy Stone Freight',
      driverPhone: '+91 98450 99120',
      assignedDriver: 'Suresh K.',
    });
    setDispatchSheetOrder(ord);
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
    showToast('Sales report exported as CSV');
  };

  const branchPhoto = BRANCH_SCENE_IMAGES[activeStore.id] || HERO_SHOWROOM_IMAGE;

  const mobileContent = (
    <div className="relative flex flex-col h-full bg-[var(--sc-bg)] text-[var(--sc-ink)] overflow-hidden">
      {/* Clean Modern App Top Bar */}
      <header className="h-[60px] shrink-0 px-3.5 bg-[var(--sc-surface)]/95 backdrop-blur-md border-b border-[var(--sc-border)] flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={BRAND_LOGO_IMAGE}
            alt="Granite Zone"
            className="w-10 h-10 rounded-xl object-cover shadow-sm ring-1 ring-black/15 shrink-0"
          />
          <div className="min-w-0">
            <select
              value={activeStore.id}
              onChange={(e) => setActiveStoreId(e.target.value)}
              aria-label="Select Working Branch"
              className="bg-transparent text-xs font-semibold text-[var(--sc-ink)] focus:outline-none max-w-[165px] truncate block cursor-pointer"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id} className="bg-[var(--sc-surface)] text-[var(--sc-ink)]">
                  {s.name}
                </option>
              ))}
            </select>
            <p className="text-[10px] text-[var(--sc-ink-muted)] truncate leading-none mt-0.5">
              Granite Zone · {activeStore.branchCode || 'BRANCH'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setProfileSheetOpen(true)}
            aria-label="Branch settings"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[var(--sc-ink-muted)] hover:bg-[var(--sc-surface-muted)]"
          >
            <Settings className="w-[18px] h-[18px]" />
          </button>
          <button
            onClick={openAddProduct}
            className="h-9 px-3 flex items-center gap-1 text-[11px] font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--sc-accent-light)]" />
            <span>Slab</span>
          </button>
        </div>
      </header>

      {/* Scrollable Staff Workspace */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-4 py-4 pb-6 space-y-4">
        {toast && (
          <div className="sticky top-0 z-30 flex items-center gap-2 px-3.5 py-2.5 bg-[var(--sc-hero)] text-white text-xs font-medium rounded-xl shadow-md">
            <CheckCircle2 className="w-4 h-4 text-[var(--sc-accent-light)] shrink-0" />
            <span className="truncate">{toast}</span>
          </div>
        )}

        {/* TAB 1: BRANCH HOME & ACTION CENTER */}
        {tab === 'dashboard' && (
          <>
            {/* Architectural Branch Banner Card */}
            <div className="relative rounded-2xl overflow-hidden h-32 bg-[var(--sc-hero)]">
              <img
                src={branchPhoto}
                alt={activeStore.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/20 p-4 flex flex-col justify-between text-white">
                <div className="flex items-center justify-between text-[10px] text-stone-200">
                  <span className="uppercase tracking-wider text-[var(--sc-accent-light)] font-semibold">
                    {activeStore.city}
                  </span>
                  <button
                    onClick={() => setReportsSheetOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white/15 backdrop-blur-md rounded-lg text-white font-medium hover:bg-white/25"
                  >
                    <BarChart3 className="w-3 h-3" />
                    <span>Reports</span>
                  </button>
                </div>
                <div>
                  <h3 className="font-editorial text-lg font-semibold leading-tight truncate">
                    {activeStore.name}
                  </h3>
                  <p className="text-[11px] text-stone-300 truncate mt-0.5">
                    Manager: {activeStore.ownerName}
                  </p>
                </div>
              </div>
            </div>

            {/* Clean 2-Card Primary KPI Hero (No repetitive 6-box grid) */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5">
                <p className="text-[11px] text-[var(--sc-ink-muted)]">Branch Sales</p>
                <p className="text-lg font-mono font-semibold tabular-nums text-[var(--sc-ink)] mt-0.5">
                  {formatCurrency(metrics.totalSales)}
                </p>
                <p className="text-[10px] text-[var(--sc-accent)] font-medium mt-1">
                  {storeOrders.length} total orders
                </p>
              </div>
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5">
                <p className="text-[11px] text-[var(--sc-ink-muted)]">Yard Stock</p>
                <p className="text-lg font-mono font-semibold tabular-nums text-[var(--sc-ink)] mt-0.5">
                  {metrics.totalInventorySqFt.toLocaleString('en-IN')} sf
                </p>
                <p className="text-[10px] text-[var(--sc-ink-muted)] mt-1">
                  {metrics.activeProds}/{metrics.totalProducts} SKUs active
                </p>
              </div>
            </div>

            {/* Compact 4-Stage Pipeline Bar */}
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--sc-ink)]">Order Pipeline</p>
                <button
                  onClick={() => {
                    setOrderFilter('All');
                    setTab('orders');
                  }}
                  className="text-[11px] font-semibold text-[var(--sc-accent)]"
                >
                  View All
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    ['New', metrics.newOrders, 'New'],
                    ['Cutting', metrics.confirmedOrders + metrics.processingOrders, 'Processing'],
                    ['Transit', metrics.dispatchedOrders, 'Dispatched'],
                    ['Done', metrics.deliveredOrders, 'Delivered'],
                  ] as [string, number, OrderFilter][]
                ).map(([stage, count, filterKey]) => (
                  <button
                    key={stage}
                    onClick={() => {
                      setOrderFilter(filterKey);
                      setTab('orders');
                    }}
                    className="bg-[var(--sc-surface-muted)] rounded-xl py-2.5 px-2 text-center hover:opacity-90 transition-opacity"
                  >
                    <span className="text-sm font-mono font-semibold tabular-nums text-[var(--sc-ink)] block">
                      {count}
                    </span>
                    <span className="text-[10px] text-[var(--sc-ink-muted)]">{stage}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Actionable Priority Feed: New Orders Ready to Confirm */}
            {metrics.newOrdersList.length > 0 && (
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-[var(--sc-ink)]">
                  Pending Confirmation ({metrics.newOrdersList.length})
                </p>
                <div className="divide-y divide-[var(--sc-border)]">
                  {metrics.newOrdersList.map((ord) => (
                    <div key={ord.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">
                          {ord.customerName} ·{' '}
                          <span className="font-mono">{formatCurrency(ord.totalAmount)}</span>
                        </p>
                        <p className="text-[11px] text-[var(--sc-ink-muted)] truncate">
                          {ord.orderNumber} · {ord.items[0]?.productName}
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          updateOrderStatus(
                            ord.id,
                            'Order Confirmed by Store',
                            'Confirmed via Store Staff App'
                          );
                          showToast(`Confirmed ${ord.orderNumber}`);
                        }}
                        className="h-8 px-3 text-[11px] font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl shrink-0"
                      >
                        Confirm
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Low Stock Slabs with Thumbnails */}
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--sc-ink)]">Low Stock Watchlist</p>
                <span className="text-[11px] font-mono text-[var(--sc-accent)]">
                  {metrics.lowStock + metrics.outOfStock} SKUs
                </span>
              </div>
              {storeProducts.filter((p) => p.availableSqFt <= p.lowStockThreshold).length === 0 ? (
                <p className="text-xs text-emerald-700 dark:text-emerald-400">
                  All stocked slabs are healthy.
                </p>
              ) : (
                <div className="divide-y divide-[var(--sc-border)]">
                  {storeProducts
                    .filter((p) => p.availableSqFt <= p.lowStockThreshold)
                    .map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2.5 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <StoneImage product={p} className="w-10 h-10 rounded-xl shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{p.name}</p>
                            <p className="text-[11px] font-mono text-red-700 dark:text-red-400 tabular-nums">
                              {p.availableSqFt} sf left (min {p.lowStockThreshold})
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setStockSheetProduct(p);
                            setStockAdjustForm({
                              type: 'Stock-In',
                              quantitySqFt: 400,
                              note: 'Mobile quarry restock',
                            });
                          }}
                          className="h-8 px-3 text-[11px] font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl shrink-0"
                        >
                          + Restock
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Compact Branch Alerts (top 3) */}
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-[var(--sc-accent)]" />
                  <span>Yard Alerts ({unreadNotifs})</span>
                </p>
                {storeNotifs.length > 0 && (
                  <button
                    onClick={() => {
                      markAllNotificationsRead('store');
                      showToast('Branch alerts marked read');
                    }}
                    className="text-[11px] font-medium text-[var(--sc-accent)]"
                  >
                    Mark read
                  </button>
                )}
              </div>
              {storeNotifs.length === 0 ? (
                <p className="text-xs text-[var(--sc-ink-muted)]">No branch notifications.</p>
              ) : (
                storeNotifs.slice(0, 3).map((n) => (
                  <div
                    key={n.id}
                    className={`text-xs border-t border-[var(--sc-border)] pt-2 first:border-0 first:pt-0 ${
                      n.read ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex justify-between gap-2">
                      <p className="font-semibold truncate">{n.title}</p>
                      <span className="text-[10px] font-mono text-[var(--sc-ink-muted)] shrink-0">
                        {n.timestamp.split(',')[0]}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--sc-ink-muted)] line-clamp-2 mt-0.5">
                      {n.message}
                    </p>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* TAB 2: CATALOG (Clean Photo-Forward Staff List) */}
        {tab === 'catalog' && (
          <div className="space-y-3.5">
            <div className="flex gap-2">
              <div className="relative flex-1 bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl flex items-center px-3">
                <Search className="w-4 h-4 text-[var(--sc-ink-muted)] shrink-0" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search SKU, slab, batch..."
                  className="w-full py-2.5 pl-2.5 bg-transparent text-xs focus:outline-none"
                />
              </div>
              <button
                onClick={openAddProduct}
                className="px-3.5 bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] text-xs font-semibold rounded-2xl flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Slab</span>
              </button>
            </div>

            <div className={`grid gap-3 ${phoneFrame ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
              {filteredCatalog.map((p) => (
                <div
                  key={p.id}
                  className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3 flex items-center gap-3"
                >
                  <StoneImage product={p} className="w-16 h-16 rounded-xl shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-[var(--sc-ink)] truncate">{p.name}</p>
                      <span className="font-mono text-xs font-semibold tabular-nums shrink-0 text-[var(--sc-accent)]">
                        ₹{p.pricePerSqFt}/sf
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--sc-ink-muted)] truncate mt-0.5">
                      {p.finish} · {p.thicknessMm}mm · {p.availableSqFt} sf
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      <button
                        onClick={() => updateProduct(p.id, { active: !p.active })}
                        className={`text-[11px] font-semibold ${
                          p.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-400'
                        }`}
                      >
                        {p.active ? 'Listed Live' : 'Hidden'}
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openEditProduct(p)}
                          className="h-7 px-2.5 flex items-center gap-1 text-[11px] font-semibold border border-[var(--sc-border)] rounded-lg"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => {
                            deleteProduct(p.id);
                            showToast(`Removed ${p.name}`);
                          }}
                          aria-label="Delete product"
                          className="h-7 w-7 flex items-center justify-center border border-[var(--sc-border)] text-[var(--sc-ink-muted)] hover:text-red-600 rounded-lg"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Compact Category Bar */}
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-2.5">
              <p className="text-xs font-semibold text-[var(--sc-ink)]">Add Stone Category</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="e.g. Flamed Outdoor Granite"
                  className="flex-1 px-3 py-2 text-xs border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                />
                <button
                  onClick={() => {
                    if (!newCatName.trim()) return;
                    addCategory(newCatName.trim(), 'Custom branch granite collection');
                    setNewCatName('');
                    showToast('Category added');
                  }}
                  className="px-3.5 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl shrink-0"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: STOCK & YARD STEPPER */}
        {tab === 'stock' && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3">
                <p className="text-[10px] text-[var(--sc-ink-muted)]">Available</p>
                <p className="text-xs font-mono font-semibold tabular-nums mt-0.5">
                  {metrics.totalInventorySqFt.toLocaleString('en-IN')} sf
                </p>
              </div>
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3">
                <p className="text-[10px] text-[var(--sc-ink-muted)]">Valuation</p>
                <p className="text-xs font-mono font-semibold tabular-nums mt-0.5 truncate">
                  {formatCurrency(metrics.inventoryValuation)}
                </p>
              </div>
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3">
                <p className="text-[10px] text-[var(--sc-ink-muted)]">Low / Out</p>
                <p className="text-xs font-mono font-semibold tabular-nums text-[var(--sc-accent)] mt-0.5">
                  {metrics.lowStock + metrics.outOfStock} SKUs
                </p>
              </div>
            </div>

            {storeProducts.map((p) => (
              <div
                key={p.id}
                className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <StoneImage product={p} className="w-12 h-12 rounded-xl shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{p.name}</p>
                      <p className="text-[11px] font-mono text-[var(--sc-ink-muted)] truncate">
                        {p.slabBatchCode} · ₹{p.pricePerSqFt}/sf
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setStockSheetProduct(p);
                      setStockAdjustForm({
                        type: 'Stock-In',
                        quantitySqFt: 250,
                        note: 'Mobile yard batch update',
                      });
                    }}
                    className="h-8 px-2.5 text-[11px] font-semibold border border-[var(--sc-border)] rounded-xl shrink-0"
                  >
                    Adjust
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--sc-border)]">
                  <div className="flex items-center gap-4 text-[11px]">
                    <span>
                      <span className="text-[var(--sc-ink-muted)]">Avail </span>
                      <strong className="font-mono tabular-nums">{p.availableSqFt} sf</strong>
                    </span>
                    <span>
                      <span className="text-[var(--sc-ink-muted)]">Resv </span>
                      <span className="font-mono tabular-nums">{p.reservedSqFt} sf</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => {
                        adjustStock({
                          productId: p.id,
                          type: 'Stock-Out',
                          quantitySqFt: 50,
                          note: 'Mobile yard quick deduct',
                          performedBy: 'Store Staff App',
                        });
                        showToast(`-50 sq.ft from ${p.name}`);
                      }}
                      aria-label="Deduct 50 sq.ft"
                      className="h-8 w-8 flex items-center justify-center border border-[var(--sc-border)] rounded-xl"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        adjustStock({
                          productId: p.id,
                          type: 'Stock-In',
                          quantitySqFt: 100,
                          note: 'Mobile yard quick stock-in',
                          performedBy: 'Store Staff App',
                        });
                        showToast(`+100 sq.ft added to ${p.name}`);
                      }}
                      aria-label="Add 100 sq.ft"
                      className="h-8 w-8 flex items-center justify-center bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {/* Trimmed Stock Movement Ledger (avoids excessive page height) */}
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--sc-ink)]">Recent Stock Movements</p>
                {storeMovements.length > 4 && (
                  <button
                    onClick={() => setShowAllLedger(!showAllLedger)}
                    className="text-[11px] font-semibold text-[var(--sc-accent)]"
                  >
                    {showAllLedger ? 'Show Less' : `View All (${storeMovements.length})`}
                  </button>
                )}
              </div>
              <div className="divide-y divide-[var(--sc-border)] text-xs">
                {(showAllLedger ? storeMovements : storeMovements.slice(0, 4)).map((m) => {
                  const prod = products.find((p) => p.id === m.productId);
                  return (
                    <div key={m.id} className="py-2 space-y-0.5">
                      <div className="flex justify-between gap-2">
                        <span className="font-semibold truncate">
                          {m.type} · {prod?.name || m.productId} ({m.quantitySqFt} sf)
                        </span>
                        <span className="font-mono text-[10px] text-[var(--sc-ink-muted)] shrink-0">
                          {m.timestamp}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--sc-ink-muted)]">{m.note}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-3.5">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {(
                ['All', 'New', 'Confirmed', 'Processing', 'Dispatched', 'Delivered', 'Cancelled'] as OrderFilter[]
              ).map((st) => (
                <button
                  key={st}
                  onClick={() => setOrderFilter(st)}
                  className={`h-8 px-3 text-xs font-medium rounded-xl whitespace-nowrap shrink-0 ${
                    orderFilter === st
                      ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)]'
                      : 'bg-[var(--sc-surface)] border border-[var(--sc-border)] text-[var(--sc-ink)]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-6 text-center text-xs text-[var(--sc-ink-muted)]">
                No orders in {orderFilter} stage.
              </div>
            ) : (
              filteredOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-mono font-semibold text-[var(--sc-ink)]">
                        {ord.orderNumber}
                      </p>
                      <p className="text-[11px] text-[var(--sc-ink-muted)]">
                        {ord.customerName} · {ord.customerPhone}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--sc-accent)] text-right">
                      {ord.status}
                    </span>
                  </div>

                  <p className="text-[11px] text-[var(--sc-ink-muted)]">{ord.deliveryAddress}</p>

                  <div className="border-t border-b border-[var(--sc-border)] py-2 space-y-1 text-[11px]">
                    {ord.items.map((it) => (
                      <div key={it.sku} className="flex justify-between gap-2">
                        <span className="truncate">
                          {it.productName} ({it.finish}) × {it.quantitySqFt} sf
                        </span>
                        <span className="font-mono font-medium shrink-0">
                          {formatCurrency(it.pricePerSqFt * it.quantitySqFt)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--sc-ink-muted)]">
                      {ord.paymentMethod} · {ord.paymentStatus}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrency(ord.totalAmount)}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      onClick={() => setInvoiceSheetOrder(ord)}
                      className="h-9 px-3 text-[11px] font-medium border border-[var(--sc-border)] rounded-xl flex items-center gap-1"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Invoice</span>
                    </button>

                    {(ord.status === 'Order Placed' || ord.status === 'Payment Confirmed') && (
                      <button
                        onClick={() => {
                          updateOrderStatus(
                            ord.id,
                            'Order Confirmed by Store',
                            'Confirmed via Store Staff App'
                          );
                          showToast(`Confirmed ${ord.orderNumber}`);
                        }}
                        className="h-9 px-3 text-[11px] font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl"
                      >
                        Confirm Order
                      </button>
                    )}

                    {ord.status === 'Order Confirmed by Store' && (
                      <button
                        onClick={() => {
                          updateOrderStatus(
                            ord.id,
                            'Processing',
                            'Edge finishing & slab inspection started'
                          );
                          showToast(`${ord.orderNumber} marked Processing`);
                        }}
                        className="h-9 px-3 text-[11px] font-semibold bg-[var(--sc-accent)] text-white rounded-xl"
                      >
                        Mark Processing
                      </button>
                    )}

                    {ord.status === 'Processing' && (
                      <button
                        onClick={() => {
                          updateOrderStatus(ord.id, 'Ready for Dispatch', 'Packed on A-Frame rack');
                          showToast(`${ord.orderNumber} Ready for Dispatch`);
                        }}
                        className="h-9 px-3 text-[11px] font-semibold bg-[var(--sc-accent)] text-white rounded-xl"
                      >
                        Ready for Dispatch
                      </button>
                    )}

                    {(ord.status === 'Order Confirmed by Store' ||
                      ord.status === 'Processing' ||
                      ord.status === 'Ready for Dispatch') && (
                      <button
                        onClick={() => openDispatchSheet(ord)}
                        className="h-9 px-3 text-[11px] font-semibold border border-[var(--sc-primary)] text-[var(--sc-ink)] rounded-xl"
                      >
                        Arrange Dispatch
                      </button>
                    )}

                    {ord.status !== 'Delivered' && ord.status !== 'Cancelled' && (
                      <button
                        onClick={() => {
                          updateOrderStatus(
                            ord.id,
                            'Cancelled',
                            'Cancelled by Store & refund initiated'
                          );
                          showToast(`Cancelled ${ord.orderNumber}; stock released`);
                        }}
                        className="h-9 px-2.5 text-[11px] font-medium text-red-700 dark:text-red-400 rounded-xl"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 5: DISPATCH & DELIVERY */}
        {tab === 'dispatch' && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-3 gap-1.5 bg-[var(--sc-surface)] border border-[var(--sc-border)] p-1 rounded-xl">
              {(
                [
                  ['queue', 'Queue'],
                  ['delivery', 'Delivery'],
                  ['history', 'History'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setDispatchSubTab(key)}
                  className={`h-8 text-[11px] font-semibold rounded-lg transition-colors ${
                    dispatchSubTab === key
                      ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)]'
                      : 'text-[var(--sc-ink-muted)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {dispatchSubTab === 'queue' && (
              <div className="space-y-2.5">
                {storeOrders.filter(
                  (o) =>
                    o.status === 'Order Confirmed by Store' ||
                    o.status === 'Processing' ||
                    o.status === 'Ready for Dispatch'
                ).length === 0 ? (
                  <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-6 text-center text-xs text-[var(--sc-ink-muted)]">
                    No confirmed orders awaiting dispatch.
                  </div>
                ) : (
                  storeOrders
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
                          className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-2.5"
                        >
                          <div className="flex justify-between text-xs">
                            <span className="font-mono font-semibold">{ord.orderNumber}</span>
                            <span className="text-[var(--sc-accent)] font-semibold">{totalSqFt} sq.ft</span>
                          </div>
                          <p className="text-[11px] text-[var(--sc-ink-muted)]">
                            {ord.customerName} · {ord.deliveryAddress}
                          </p>
                          <button
                            onClick={() => openDispatchSheet(ord)}
                            className="w-full min-h-[42px] text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl"
                          >
                            Arrange Full / Partial Dispatch
                          </button>
                        </div>
                      );
                    })
                )}
              </div>
            )}

            {dispatchSubTab === 'delivery' && (
              <div className="space-y-3">
                {storeOrders
                  .filter(
                    (o) =>
                      o.delivery ||
                      o.status === 'Dispatched' ||
                      o.status === 'Out for Delivery' ||
                      o.status === 'Delivered'
                  )
                  .map((ord) => {
                    const del = ord.delivery;
                    return (
                      <div
                        key={ord.id}
                        className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-2.5"
                      >
                        <div className="flex justify-between text-xs">
                          <span className="font-mono font-semibold">{ord.orderNumber}</span>
                          <span className="font-semibold text-[var(--sc-accent)]">
                            {del?.status || ord.status}
                          </span>
                        </div>
                        <p className="text-xs font-medium">
                          {ord.customerName} ({ord.customerPhone})
                        </p>
                        <p className="text-[11px] text-[var(--sc-ink-muted)]">{ord.deliveryAddress}</p>
                        <p className="text-[11px] text-[var(--sc-ink-muted)]">
                          Driver: {del?.assignedDriver || 'Assigned'} · Est: {ord.estimatedDelivery} ·{' '}
                          {formatCurrency(ord.deliveryCharge)}
                        </p>

                        <input
                          type="text"
                          placeholder="Proof of delivery note (e.g. POD signed by site engineer)"
                          value={podInputs[ord.id] || ''}
                          onChange={(e) => setPodInputs({ ...podInputs, [ord.id]: e.target.value })}
                          className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                        />

                        <div className="grid grid-cols-2 gap-1.5">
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
                                showToast(`${ord.orderNumber} marked ${st}`);
                              }}
                              className={`min-h-[38px] px-2 text-[11px] font-semibold rounded-xl border ${
                                del?.status === st
                                  ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                                  : 'border-[var(--sc-border)] text-[var(--sc-ink)]'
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

            {dispatchSubTab === 'history' && (
              <div className="space-y-2.5">
                {storeOrders.filter((o) => o.dispatch).length === 0 ? (
                  <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-6 text-center text-xs text-[var(--sc-ink-muted)]">
                    No dispatched loads recorded yet.
                  </div>
                ) : (
                  storeOrders
                    .filter((o) => o.dispatch)
                    .map((o) => (
                      <div
                        key={o.id}
                        className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-1 text-xs"
                      >
                        <div className="flex justify-between">
                          <span className="font-mono font-semibold">{o.orderNumber}</span>
                          <span className="font-mono text-[var(--sc-accent)]">{o.dispatch!.trackingRef}</span>
                        </div>
                        <p className="text-[11px] text-[var(--sc-ink-muted)]">
                          {o.dispatch!.vehicleNumber} · {o.dispatch!.transporterName}
                        </p>
                        <div className="flex justify-between text-[11px] pt-1">
                          <span className="font-mono">
                            Dispatched: {o.dispatch!.dispatchedSqFt} sf · Rem: {o.dispatch!.remainingSqFt} sf
                          </span>
                          <span className="font-semibold text-[var(--sc-accent)]">{o.dispatch!.status}</span>
                        </div>
                      </div>
                    ))
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* SHEET 1: Add / Edit Slab */}
      {productSheetOpen && (
        <div className="absolute inset-0 z-40 bg-black/55 flex flex-col justify-end">
          <form
            onSubmit={handleSaveProduct}
            className="bg-[var(--sc-surface)] rounded-t-3xl max-h-[88%] flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3.5 border-b border-[var(--sc-border)] flex items-center justify-between shrink-0">
              <p className="text-sm font-semibold">
                {editingProduct ? `Edit ${editingProduct.name}` : 'Add New Granite Slab'}
              </p>
              <button
                type="button"
                onClick={() => setProductSheetOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Granite Name</label>
                <input
                  required
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">SKU Code</label>
                  <input
                    required
                    value={prodForm.sku}
                    onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">Batch Code</label>
                  <input
                    value={prodForm.slabBatchCode}
                    onChange={(e) => setProdForm({ ...prodForm, slabBatchCode: e.target.value })}
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">Category</label>
                  <select
                    value={prodForm.category}
                    onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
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
                    onChange={(e) =>
                      setProdForm({ ...prodForm, finish: e.target.value as GraniteFinish })
                    }
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                  >
                    {(['Polished', 'Honed', 'Leather', 'Flamed', 'Brushed'] as GraniteFinish[]).map(
                      (f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">Colour Family</label>
                  <select
                    value={prodForm.colorFamily}
                    onChange={(e) =>
                      setProdForm({
                        ...prodForm,
                        colorFamily: e.target.value as GraniteColorFamily,
                      })
                    }
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                  >
                    {(
                      ['White', 'Black', 'Grey', 'Red', 'Brown', 'Green', 'Gold'] as GraniteColorFamily[]
                    ).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">Origin</label>
                  <select
                    value={prodForm.origin}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, origin: e.target.value as GraniteOrigin })
                    }
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                  >
                    <option value="Indian">Indian</option>
                    <option value="Imported">Imported</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">Price / Sq.Ft (₹)</label>
                  <input
                    type="number"
                    min={50}
                    value={prodForm.pricePerSqFt}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, pricePerSqFt: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">Available Stock (sf)</label>
                  <input
                    type="number"
                    min={0}
                    value={prodForm.availableSqFt}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, availableSqFt: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">Thickness (mm)</label>
                  <input
                    type="number"
                    value={prodForm.thicknessMm}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, thicknessMm: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">Dimensions</label>
                  <input
                    value={prodForm.dimensions}
                    onChange={(e) => setProdForm({ ...prodForm, dimensions: e.target.value })}
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                />
              </div>
            </div>
            <div className="p-3.5 border-t border-[var(--sc-border)] flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setProductSheetOpen(false)}
                className="flex-1 min-h-[44px] text-xs font-semibold border border-[var(--sc-border)] rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl"
              >
                {editingProduct ? 'Save Changes' : 'Publish Slab'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SHEET 2: Detailed Stock Adjustment */}
      {stockSheetProduct && (
        <div className="absolute inset-0 z-40 bg-black/55 flex flex-col justify-end">
          <div className="bg-[var(--sc-surface)] rounded-t-3xl p-4 space-y-3.5">
            <div className="flex items-center justify-between border-b border-[var(--sc-border)] pb-2.5">
              <p className="text-sm font-semibold">Adjust Stock · {stockSheetProduct.name}</p>
              <button onClick={() => setStockSheetProduct(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {(['Stock-In', 'Stock-Out', 'Adjustment'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setStockAdjustForm({ ...stockAdjustForm, type: t })}
                  className={`min-h-[38px] font-semibold rounded-xl border ${
                    stockAdjustForm.type === t
                      ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                      : 'border-[var(--sc-border)]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Quantity (Sq.Ft)</label>
                <input
                  type="number"
                  value={stockAdjustForm.quantitySqFt}
                  onChange={(e) =>
                    setStockAdjustForm({
                      ...stockAdjustForm,
                      quantitySqFt: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Reason / Batch Note</label>
                <input
                  value={stockAdjustForm.note}
                  onChange={(e) => setStockAdjustForm({ ...stockAdjustForm, note: e.target.value })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                />
              </div>
            </div>
            <button
              onClick={() => {
                adjustStock({
                  productId: stockSheetProduct.id,
                  type: stockAdjustForm.type,
                  quantitySqFt: stockAdjustForm.quantitySqFt,
                  note: stockAdjustForm.note || 'Mobile stock adjustment',
                  performedBy: activeStore.ownerName,
                });
                setStockSheetProduct(null);
                showToast('Inventory updated');
              }}
              className="w-full min-h-[44px] text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl"
            >
              Apply Stock Update
            </button>
          </div>
        </div>
      )}

      {/* SHEET 3: Full / Partial Dispatch */}
      {dispatchSheetOrder && (
        <div className="absolute inset-0 z-40 bg-black/55 flex flex-col justify-end">
          <div className="bg-[var(--sc-surface)] rounded-t-3xl p-4 space-y-3 max-h-[86%] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--sc-border)] pb-2.5">
              <p className="text-sm font-semibold">Dispatch · {dispatchSheetOrder.orderNumber}</p>
              <button onClick={() => setDispatchSheetOrder(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">
                  Dispatched Sq.Ft (supports partial dispatch)
                </label>
                <input
                  type="number"
                  value={dispatchForm.dispatchedSqFt}
                  onChange={(e) =>
                    setDispatchForm({
                      ...dispatchForm,
                      dispatchedSqFt: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Vehicle Number</label>
                <input
                  value={dispatchForm.vehicleNumber}
                  onChange={(e) =>
                    setDispatchForm({ ...dispatchForm, vehicleNumber: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Transporter Name</label>
                <input
                  value={dispatchForm.transporterName}
                  onChange={(e) =>
                    setDispatchForm({ ...dispatchForm, transporterName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">Driver Name</label>
                  <input
                    value={dispatchForm.assignedDriver}
                    onChange={(e) =>
                      setDispatchForm({ ...dispatchForm, assignedDriver: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-[var(--sc-ink-muted)] block mb-1">Driver Phone</label>
                  <input
                    value={dispatchForm.driverPhone}
                    onChange={(e) =>
                      setDispatchForm({ ...dispatchForm, driverPhone: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                  />
                </div>
              </div>
            </div>
            <button
              onClick={() => {
                createDispatch({
                  orderId: dispatchSheetOrder.id,
                  ...dispatchForm,
                });
                setDispatchSheetOrder(null);
                showToast(`Dispatched ${dispatchSheetOrder.orderNumber}`);
              }}
              className="w-full min-h-[44px] text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl"
            >
              Confirm Dispatch
            </button>
          </div>
        </div>
      )}

      {/* SHEET 4: GST Tax Invoice */}
      {invoiceSheetOrder && (
        <div className="absolute inset-0 z-40 bg-black/55 flex flex-col justify-end">
          <div className="bg-[var(--sc-surface)] rounded-t-3xl p-4 space-y-3 max-h-[86%] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-[var(--sc-border)] pb-2.5">
              <div>
                <p className="text-sm font-semibold">Tax Invoice · {invoiceSheetOrder.orderNumber}</p>
                <p className="text-[11px] text-[var(--sc-ink-muted)]">
                  {activeStore.name} · GST {activeStore.gstNumber}
                </p>
              </div>
              <button onClick={() => setInvoiceSheetOrder(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs space-y-2">
              <p>
                <strong>Bill To:</strong> {invoiceSheetOrder.customerName} ({invoiceSheetOrder.customerPhone})
              </p>
              <p>
                <strong>Site:</strong> {invoiceSheetOrder.deliveryAddress}
              </p>
              <div className="border-t border-b border-[var(--sc-border)] py-2 space-y-1.5">
                {invoiceSheetOrder.items.map((it) => (
                  <div key={it.sku} className="flex justify-between">
                    <span>
                      {it.productName} ({it.quantitySqFt} sf)
                    </span>
                    <span className="font-mono">{formatCurrency(it.pricePerSqFt * it.quantitySqFt)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-semibold text-sm pt-1">
                <span>Total Paid ({invoiceSheetOrder.paymentMethod})</span>
                <span className="font-mono">{formatCurrency(invoiceSheetOrder.totalAmount)}</span>
              </div>
            </div>
            <button
              onClick={() => window.print()}
              className="w-full min-h-[44px] text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl flex items-center justify-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Print Tax Invoice</span>
            </button>
          </div>
        </div>
      )}

      {/* SHEET 5: Reports & CSV Export */}
      {reportsSheetOpen && (
        <div className="absolute inset-0 z-40 bg-black/55 flex flex-col justify-end">
          <div className="bg-[var(--sc-surface)] rounded-t-3xl max-h-[85%] flex flex-col overflow-hidden">
            <div className="px-4 py-3.5 border-b border-[var(--sc-border)] flex items-center justify-between shrink-0">
              <p className="text-sm font-semibold">Sales &amp; Volume Report</p>
              <button onClick={() => setReportsSheetOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              <select
                value={reportCategoryFilter}
                onChange={(e) => setReportCategoryFilter(e.target.value)}
                className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
              >
                <option value="All">All Granite Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>

              <div className="space-y-2.5">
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
                        <div className="flex justify-between">
                          <span className="font-medium truncate pr-2">
                            {p.name} ({p.soldSqFt.toLocaleString('en-IN')} sf)
                          </span>
                          <span className="font-mono font-semibold shrink-0">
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
            <div className="p-3.5 border-t border-[var(--sc-border)] shrink-0">
              <button
                onClick={handleExportCsv}
                className="w-full min-h-[44px] text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Export Sales CSV</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SHEET 6: Branch Profile & Theme */}
      {profileSheetOpen && (
        <div className="absolute inset-0 z-40 bg-black/55 flex flex-col justify-end">
          <div className="bg-[var(--sc-surface)] rounded-t-3xl p-4 space-y-3 max-h-[85%] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-[var(--sc-border)] pb-2.5">
              <p className="text-sm font-semibold">Branch Yard Profile &amp; Theme</p>
              <button onClick={() => setProfileSheetOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <ThemeColorPicker variant="card" />
            <div>
              <label className="text-[var(--sc-ink-muted)] block mb-1">Branch Name</label>
              <input
                value={activeStore.name}
                onChange={(e) => updateStoreProfile(activeStore.id, { name: e.target.value })}
                className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Branch Manager</label>
                <input
                  value={activeStore.ownerName}
                  onChange={(e) => updateStoreProfile(activeStore.id, { ownerName: e.target.value })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                />
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Phone</label>
                <input
                  value={activeStore.phone}
                  onChange={(e) => updateStoreProfile(activeStore.id, { phone: e.target.value })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">City</label>
                <input
                  value={activeStore.city}
                  onChange={(e) => updateStoreProfile(activeStore.id, { city: e.target.value })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                />
              </div>
              <div>
                <label className="text-[var(--sc-ink-muted)] block mb-1">Branch Code</label>
                <input
                  value={activeStore.branchCode || ''}
                  onChange={(e) => updateStoreProfile(activeStore.id, { branchCode: e.target.value })}
                  className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl font-mono"
                />
              </div>
            </div>
            <div>
              <label className="text-[var(--sc-ink-muted)] block mb-1">Yard &amp; Showroom Address</label>
              <input
                value={activeStore.address}
                onChange={(e) => updateStoreProfile(activeStore.id, { address: e.target.value })}
                className="w-full px-3 py-2 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
              />
            </div>
            <button
              onClick={() => {
                setProfileSheetOpen(false);
                showToast('Branch details synced across platform');
              }}
              className="w-full min-h-[44px] text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Sleek 5-Tab Thumb Bottom Navigation */}
      <nav className="h-16 shrink-0 bg-[var(--sc-surface)]/95 backdrop-blur-md border-t border-[var(--sc-border)] grid grid-cols-5 items-center z-20">
        {(
          [
            ['dashboard', 'Home', LayoutDashboard, 0],
            ['catalog', 'Catalog', Layers, 0],
            ['stock', 'Stock', Boxes, 0],
            ['orders', 'Orders', ClipboardList, metrics.newOrders],
            ['dispatch', 'Dispatch', Truck, 0],
          ] as const
        ).map(([key, label, Icon, badge]) => {
          const active = tab === key;
          return (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`min-h-[44px] flex flex-col items-center justify-center relative ${
                active ? 'text-[var(--sc-accent)]' : 'text-[var(--sc-ink-muted)]'
              }`}
            >
              <div className="relative">
                <Icon className="w-[19px] h-[19px]" />
                {badge > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-1 rounded-full bg-[var(--sc-accent)] text-white text-[9px] font-mono flex items-center justify-center">
                    {badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium mt-0.5">{label}</span>
              {active && <span className="w-4 h-0.5 bg-[var(--sc-accent)] rounded-full mt-0.5" />}
            </button>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="h-full md:flex-1 w-full flex flex-col overflow-hidden md:overflow-visible bg-[var(--sc-bg)]">
      {/* Mobile Viewport Full-Height App (<md) */}
      <div className="md:hidden h-full w-full overflow-hidden">{mobileContent}</div>

      {/* Desktop Studio Presentation */}
      <div
        className={`hidden md:flex w-full max-w-7xl mx-auto px-6 py-4 gap-8 items-center justify-center ${
          phoneFrame ? 'flex-1' : 'h-[calc(100dvh-100px)] overflow-hidden'
        }`}
      >
        {phoneFrame ? (
          <>
            <AndroidPhoneFrame>{mobileContent}</AndroidPhoneFrame>

            {/* Clean Branch Companion Panel */}
            <div className="hidden lg:flex flex-col justify-between w-[350px] h-[770px] py-2 shrink-0">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--sc-accent)]">
                    Granite Zone Staff App
                  </p>
                  <button
                    onClick={() => setPhoneFrame(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl hover:bg-[var(--sc-surface-muted)]"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Expand View</span>
                  </button>
                </div>

                <div className="flex items-center gap-4">
                  <img
                    src={BRAND_LOGO_IMAGE}
                    alt="Granite Zone"
                    className="w-20 h-20 rounded-2xl object-cover shadow-lg ring-1 ring-black/15 shrink-0"
                  />
                  <div>
                    <h2 className="font-editorial text-2xl font-semibold text-[var(--sc-ink)] leading-tight">
                      Granite Zone Staff
                    </h2>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--sc-accent)] mt-1">
                      Branch Yard &amp; Dispatch
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[var(--sc-ink-muted)] leading-relaxed">
                  Manage slab pricing, yard inventory adjustments, instant order confirmations, GST invoices, and A-frame delivery POD from the showroom floor.
                </p>

                <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-4 space-y-2.5">
                  <p className="text-xs font-semibold text-[var(--sc-ink)]">Switch Working Branch</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {stores.map((st) => (
                      <button
                        key={st.id}
                        onClick={() => setActiveStoreId(st.id)}
                        className={`px-2.5 py-2 text-[11px] font-medium rounded-xl border text-left truncate ${
                          activeStore.id === st.id
                            ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                            : 'border-[var(--sc-border)] text-[var(--sc-ink-muted)]'
                        }`}
                      >
                        {st.name.split(' ')[0]} · {st.branchCode || 'BR'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <ThemeColorPicker variant="card" />
            </div>
          </>
        ) : (
          <div className="w-full h-full flex flex-col gap-3 overflow-hidden">
            <div className="flex items-center justify-between shrink-0">
              <p className="text-xs font-medium text-[var(--sc-ink-muted)]">
                Granite Zone Staff Companion · Expanded Touch Layout
              </p>
              <button
                onClick={() => setPhoneFrame(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl hover:bg-[var(--sc-surface-muted)]"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Android Frame</span>
              </button>
            </div>
            <div className="flex-1 min-h-0 rounded-2xl border border-[var(--sc-border)] overflow-hidden bg-[var(--sc-surface)]">
              {mobileContent}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
