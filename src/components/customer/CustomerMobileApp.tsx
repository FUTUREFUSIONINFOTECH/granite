import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Columns2,
  CreditCard,
  Eye,
  Heart,
  HelpCircle,
  Home,
  MapPin,
  Maximize2,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Store as StoreIcon,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BRAND_LOGO_IMAGE, BRANCH_SCENE_IMAGES, HERO_SHOWROOM_IMAGE } from '../../data/seedData';
import {
  GraniteFinish,
  GraniteProduct,
  Order,
  OrderStatus,
  PaymentMethod,
} from '../../types/granite';
import { formatCurrency } from '../../utils/stoneTexture';
import { AndroidPhoneFrame } from '../common/AndroidPhoneFrame';
import { StoneImage } from '../common/StoneImage';
import { ThemeColorPicker } from '../common/ThemeColorPicker';
import { RoomPreviewStudio } from '../preview/RoomPreviewStudio';

type MobileTab = 'shop' | 'stores' | 'preview' | 'orders' | 'profile';
type MobileProfileSection =
  | 'account'
  | 'wishlist'
  | 'previews'
  | 'payments'
  | 'notifications'
  | 'support';

const ORDER_STEPS: OrderStatus[] = [
  'Order Placed',
  'Payment Confirmed',
  'Order Confirmed by Store',
  'Processing',
  'Ready for Dispatch',
  'Dispatched',
  'In Transit',
  'Out for Delivery',
  'Delivered',
];

const QUICK_COLOR_FILTERS = ['All', 'White', 'Black', 'Grey', 'Brown', 'Red', 'Gold', 'Green'];

export const CustomerMobileApp: React.FC = () => {
  const {
    products,
    stores,
    categories,
    cart,
    wishlist,
    compareIds,
    orders,
    customer,
    savedPreviews,
    notifications,
    coupons,
    tickets,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    toggleWishlist,
    toggleCompare,
    deletePreviewDesign,
    placeOrder,
    updateCustomerProfile,
    addCustomerAddress,
    submitSupportTicket,
    markNotificationRead,
    markAllNotificationsRead,
    setPreviewLaunchProductId,
  } = useStore();

  const [tab, setTab] = useState<MobileTab>('shop');
  const [profileSection, setProfileSection] = useState<MobileProfileSection>('account');

  // Catalog Filters
  const [search, setSearch] = useState('');
  const [selectedColor, setSelectedColor] = useState('All');
  const [selectedFinish, setSelectedFinish] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedStoreFilter, setSelectedStoreFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  // Detail & Compare Sheets
  const [sheetProduct, setSheetProduct] = useState<GraniteProduct | null>(null);
  const [detailQty, setDetailQty] = useState(80);
  const [compareSheetOpen, setCompareSheetOpen] = useState(false);

  // Cart & Full Checkout Flow
  const [cartSheetOpen, setCartSheetOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<'bag' | 'payment' | 'receipt'>('bag');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | undefined>(undefined);
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    customer.addresses.find((a) => a.isDefault)?.id || customer.addresses[0]?.id || ''
  );
  const [deliveryPreference, setDeliveryPreference] = useState(
    'A-Frame rack with crane unload (8 AM - 12 PM)'
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [latestCreatedOrders, setLatestCreatedOrders] = useState<Order[]>([]);

  // Address & Support Forms
  const [newAddressOpen, setNewAddressOpen] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: '',
    recipientName: customer.name,
    phone: customer.phone,
    line1: '',
    city: '',
    state: 'Karnataka',
    pincode: '',
  });
  const [ticketForm, setTicketForm] = useState({ subject: '', orderNumber: '', message: '' });

  const [toast, setToast] = useState<string | null>(null);
  const [phoneViewportFrame, setPhoneViewportFrame] = useState(true);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const approvedStores = useMemo(
    () => stores.filter((s) => s.status === 'Active'),
    [stores]
  );

  const filtered = useMemo(() => {
    const approvedIds = new Set(approvedStores.map((s) => s.id));
    let list = products.filter((p) => p.active && approvedIds.has(p.storeId));
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.colorFamily.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    if (selectedColor !== 'All') list = list.filter((p) => p.colorFamily === selectedColor);
    if (selectedFinish !== 'All') list = list.filter((p) => p.finish === selectedFinish);
    if (selectedStoreFilter !== 'All') list = list.filter((p) => p.storeId === selectedStoreFilter);
    if (selectedCategory !== 'All') list = list.filter((p) => p.category === selectedCategory);

    if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.pricePerSqFt - b.pricePerSqFt);
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.pricePerSqFt - a.pricePerSqFt);
    } else {
      list = [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
    }
    return list;
  }, [
    products,
    approvedStores,
    search,
    selectedColor,
    selectedFinish,
    selectedStoreFilter,
    selectedCategory,
    sortBy,
  ]);

  const activeFilterCount =
    (selectedColor !== 'All' ? 1 : 0) +
    (selectedFinish !== 'All' ? 1 : 0) +
    (selectedStoreFilter !== 'All' ? 1 : 0) +
    (selectedCategory !== 'All' ? 1 : 0) +
    (sortBy !== 'featured' ? 1 : 0);

  const compareProducts = useMemo(
    () => products.filter((p) => compareIds.includes(p.id)),
    [products, compareIds]
  );

  const cartDetails = useMemo(() => {
    const items = cart
      .map((c) => {
        const prod = products.find((p) => p.id === c.productId);
        return prod ? { ...c, product: prod } : null;
      })
      .filter(Boolean) as { productId: string; quantitySqFt: number; product: GraniteProduct }[];

    const subtotal = items.reduce((s, it) => s + it.product.pricePerSqFt * it.quantitySqFt, 0);
    const coupon = appliedCoupon
      ? coupons.find(
          (c) =>
            c.active &&
            c.code.toUpperCase() === appliedCoupon.toUpperCase() &&
            subtotal >= c.minSubtotal
        )
      : undefined;
    const discount = coupon
      ? coupon.type === 'percent'
        ? Math.round((subtotal * coupon.value) / 100)
        : coupon.value
      : 0;
    const deliveryCharge = subtotal === 0 ? 0 : subtotal >= 75000 ? 0 : 2400;
    const total = Math.max(0, subtotal - discount + deliveryCharge);
    return { items, subtotal, discount, deliveryCharge, total, coupon };
  }, [cart, products, appliedCoupon, coupons]);

  const myOrders = useMemo(
    () => orders.filter((o) => o.customerId === customer.id),
    [orders, customer.id]
  );

  const custNotifs = useMemo(
    () => notifications.filter((n) => n.audience === 'customer'),
    [notifications]
  );
  const unreadCount = custNotifs.filter((n) => !n.read).length;

  const activeBranchObj =
    selectedStoreFilter === 'All'
      ? null
      : approvedStores.find((s) => s.id === selectedStoreFilter) || null;

  const handleOpenPreview = (productId: string) => {
    setPreviewLaunchProductId(productId);
    setSheetProduct(null);
    setCompareSheetOpen(false);
    setTab('preview');
  };

  const handleApplyCoupon = () => {
    const found = coupons.find(
      (c) => c.active && c.code.toUpperCase() === couponInput.trim().toUpperCase()
    );
    if (!found) {
      showToast('Invalid or inactive coupon code.');
      return;
    }
    if (cartDetails.subtotal < found.minSubtotal) {
      showToast(`Min order ₹${found.minSubtotal.toLocaleString('en-IN')} needed for ${found.code}.`);
      return;
    }
    setAppliedCoupon(found.code);
    showToast(`Coupon ${found.code} applied.`);
  };

  const handleCheckout = () => {
    setPaymentError(null);
    const addr = customer.addresses.find((a) => a.id === selectedAddressId) || customer.addresses[0];
    const res = placeOrder({
      deliveryAddress: addr
        ? `${addr.line1}, ${addr.city}, ${addr.state} ${addr.pincode}`
        : 'Bengaluru Delivery Site',
      deliveryPreference,
      paymentMethod,
      couponCode: appliedCoupon,
      simulateFailure,
    });
    if (!res.ok) {
      setPaymentError(res.error || 'Payment failed. Please retry.');
      return;
    }
    setLatestCreatedOrders(res.orders || []);
    setAppliedCoupon(undefined);
    setCouponInput('');
    setCheckoutStep('receipt');
  };

  const resetAllFilters = () => {
    setSearch('');
    setSelectedColor('All');
    setSelectedFinish('All');
    setSelectedCategory('All');
    setSelectedStoreFilter('All');
    setSortBy('featured');
  };

  const mobileContent = (
    <div className="relative flex flex-col h-full bg-[var(--sc-bg)] text-[var(--sc-ink)] overflow-hidden">
      {/* Clean Sticky Mobile Top App Bar */}
      <header className="h-[60px] shrink-0 px-3.5 bg-[var(--sc-surface)]/95 backdrop-blur-md border-b border-[var(--sc-border)] flex items-center justify-between z-20">
        {sheetProduct ? (
          <button
            onClick={() => setSheetProduct(null)}
            className="min-h-[44px] flex items-center gap-2 text-xs font-semibold text-[var(--sc-ink)]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="truncate max-w-[190px]">{sheetProduct.name}</span>
          </button>
        ) : (
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={BRAND_LOGO_IMAGE}
              alt="Granite Zone"
              className="w-10 h-10 rounded-xl object-cover shadow-sm ring-1 ring-black/15 shrink-0"
            />
            <div className="min-w-0">
              <span className="font-editorial text-[19px] font-semibold tracking-tight text-[var(--sc-ink)] block leading-none truncate">
                Granite Zone
              </span>
              <button
                onClick={() => setTab('stores')}
                className="text-[10px] text-[var(--sc-ink-muted)] hover:text-[var(--sc-accent)] truncate block mt-0.5 text-left"
              >
                {activeBranchObj ? activeBranchObj.name : `${approvedStores.length} Store Branches`}
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => {
              setSheetProduct(null);
              setTab('profile');
              setProfileSection('notifications');
            }}
            aria-label="Customer alerts"
            className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--sc-ink)] hover:bg-[var(--sc-surface-muted)]"
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute top-2.5 right-2.5 w-1.5 h-1.5 rounded-full bg-[var(--sc-accent)]" />
            )}
          </button>

          <button
            onClick={() => {
              setCheckoutStep('bag');
              setPaymentError(null);
              setCartSheetOpen(true);
            }}
            className="min-h-[38px] px-3 flex items-center gap-1.5 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[var(--sc-accent-light)]" />
            <span className="font-mono tabular-nums">{cartDetails.items.length}</span>
          </button>
        </div>
      </header>

      {/* Main Scrollable Feed */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-4 py-4 pb-6 space-y-5">
        {toast && (
          <div className="sticky top-0 z-30 flex items-center gap-2 px-3.5 py-2.5 bg-[var(--sc-hero)] text-white text-xs font-medium rounded-xl shadow-md">
            <CheckCircle2 className="w-4 h-4 text-[var(--sc-accent-light)] shrink-0" />
            <span className="truncate">{toast}</span>
          </div>
        )}

        {/* TAB 1: CURATED GRANITE SHOP */}
        {tab === 'shop' && !sheetProduct && (
          <>
            {/* Clean Unified Search + Filter Input */}
            <div className="flex items-center gap-2 bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-1.5 pl-3.5">
              <Search className="w-4 h-4 text-[var(--sc-ink-muted)] shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Kashmir White, Galaxy..."
                className="flex-1 text-xs bg-transparent text-[var(--sc-ink)] placeholder:text-[var(--sc-ink-muted)] focus:outline-none min-w-0"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="p-1 text-[var(--sc-ink-muted)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={() => setFilterSheetOpen(true)}
                aria-label="Filter slabs"
                className={`h-9 px-3 rounded-xl flex items-center gap-1.5 text-[11px] font-semibold shrink-0 transition-colors ${
                  activeFilterCount > 0
                    ? 'bg-[var(--sc-accent)] text-white'
                    : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{activeFilterCount > 0 ? `Filters (${activeFilterCount})` : 'Filter'}</span>
              </button>
            </div>

            {/* Visual Room Preview Feature Card */}
            <div className="relative rounded-2xl overflow-hidden h-36 bg-[var(--sc-hero)]">
              <img
                src={HERO_SHOWROOM_IMAGE}
                alt="Interactive Room Preview Showcase"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15 p-4 flex flex-col justify-end text-white">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-medium tracking-wider uppercase text-[var(--sc-accent-light)]">
                      3D Room Studio
                    </p>
                    <p className="font-editorial text-xl font-semibold leading-tight mt-0.5">
                      See Granite in Your Space
                    </p>
                  </div>
                  <button
                    onClick={() => setTab('preview')}
                    className="h-9 px-3.5 bg-white text-stone-950 text-[11px] font-semibold rounded-xl whitespace-nowrap shrink-0 hover:bg-stone-100 transition-colors"
                  >
                    Try Preview
                  </button>
                </div>
              </div>
            </div>

            {/* Clean Color Tone Tabs (Zero extra box borders) */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {QUICK_COLOR_FILTERS.map((col) => {
                const active = selectedColor === col;
                return (
                  <button
                    key={col}
                    onClick={() => setSelectedColor(col)}
                    className={`h-8 px-3.5 text-xs font-medium rounded-xl whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)]'
                        : 'bg-[var(--sc-surface)] text-[var(--sc-ink-muted)] border border-[var(--sc-border)]'
                    }`}
                  >
                    {col === 'All' ? 'All Stones' : col}
                  </button>
                );
              })}
            </div>

            {/* Active Branch Filter Banner */}
            {activeBranchObj && (
              <div className="flex items-center justify-between px-3.5 py-2 bg-[var(--sc-surface-muted)] rounded-xl text-xs">
                <span className="text-[var(--sc-ink)] font-medium truncate">
                  Branch: {activeBranchObj.name}
                </span>
                <button
                  onClick={() => setSelectedStoreFilter('All')}
                  className="text-[var(--sc-accent)] font-semibold shrink-0 ml-2"
                >
                  Show All
                </button>
              </div>
            )}

            {/* Minimal Catalog Section Header */}
            <div className="flex items-center justify-between pt-0.5">
              <p className="text-xs font-semibold text-[var(--sc-ink)]">
                Curated Slabs
                <span className="ml-1.5 font-normal text-[var(--sc-ink-muted)] tabular-nums">
                  ({filtered.length})
                </span>
              </p>
              {compareProducts.length > 0 && (
                <button
                  onClick={() => setCompareSheetOpen(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--sc-accent)] hover:underline"
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  <span>Compare ({compareProducts.length})</span>
                </button>
              )}
            </div>

            {/* Breathable, Photo-Forward Product Grid (Clean 3-line cards, zero clutter) */}
            {filtered.length === 0 ? (
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-8 text-center space-y-2.5">
                <p className="text-xs font-medium text-[var(--sc-ink)]">No granite slabs match these filters.</p>
                <button
                  onClick={resetAllFilters}
                  className="px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div
                className={`grid gap-3.5 ${
                  phoneViewportFrame ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
                }`}
              >
                {filtered.map((prod) => {
                  const wished = wishlist.includes(prod.id);
                  const out = prod.availableSqFt <= 0;
                  return (
                    <div
                      key={prod.id}
                      className="group bg-[var(--sc-surface)] rounded-2xl overflow-hidden border border-[var(--sc-border)] flex flex-col justify-between transition-transform duration-150"
                    >
                      <div>
                        <div className="relative aspect-square bg-[var(--sc-surface-muted)] overflow-hidden">
                          <button
                            onClick={() => {
                              setSheetProduct(prod);
                              setDetailQty(Math.min(80, Math.max(10, prod.availableSqFt)));
                            }}
                            className="w-full h-full block"
                          >
                            <StoneImage
                              product={prod}
                              className="w-full h-full transition-transform duration-300 group-hover:scale-105"
                            />
                          </button>
                          <button
                            onClick={() => toggleWishlist(prod.id)}
                            aria-label="Save to wishlist"
                            className={`absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-colors ${
                              wished
                                ? 'bg-[var(--sc-accent)] text-white'
                                : 'bg-black/35 text-white hover:bg-black/55'
                            }`}
                          >
                            <Heart className="w-3.5 h-3.5" fill={wished ? 'currentColor' : 'none'} />
                          </button>
                        </div>

                        <button
                          onClick={() => {
                            setSheetProduct(prod);
                            setDetailQty(Math.min(80, Math.max(10, prod.availableSqFt)));
                          }}
                          className="p-3 pb-1.5 text-left block w-full"
                        >
                          <p className="text-[10px] text-[var(--sc-ink-muted)] truncate">
                            {prod.finish} · {prod.thicknessMm}mm
                          </p>
                          <p className="text-[13px] font-semibold text-[var(--sc-ink)] truncate mt-0.5">
                            {prod.name}
                          </p>
                        </button>
                      </div>

                      <div className="px-3 pb-3 pt-1 flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-semibold text-[var(--sc-ink)] tabular-nums">
                          ₹{prod.pricePerSqFt}
                          <span className="text-[10px] font-sans font-normal text-[var(--sc-ink-muted)]">
                            /sf
                          </span>
                        </span>
                        <button
                          onClick={() => {
                            const res = addToCart(prod.id, Math.min(40, prod.availableSqFt));
                            showToast(res.message);
                          }}
                          disabled={out}
                          className="h-8 px-2.5 text-[11px] font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl disabled:opacity-40 whitespace-nowrap"
                        >
                          {out ? 'Sold Out' : '+ Bag'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* PRODUCT DETAIL PAGE (PDP) */}
        {tab === 'shop' && sheetProduct && (
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden border border-[var(--sc-border)] aspect-[4/3]">
              <StoneImage product={sheetProduct} className="w-full h-full" />
              <div className="absolute top-3 right-3 flex gap-2">
                <button
                  onClick={() => toggleCompare(sheetProduct.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold backdrop-blur-md ${
                    compareIds.includes(sheetProduct.id)
                      ? 'bg-[var(--sc-accent)] text-white'
                      : 'bg-black/45 text-white'
                  }`}
                >
                  {compareIds.includes(sheetProduct.id) ? 'Comparing' : '+ Compare'}
                </button>
                <button
                  onClick={() => toggleWishlist(sheetProduct.id)}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center backdrop-blur-md ${
                    wishlist.includes(sheetProduct.id)
                      ? 'bg-[var(--sc-accent)] text-white'
                      : 'bg-black/45 text-white'
                  }`}
                >
                  <Heart
                    className="w-4 h-4"
                    fill={wishlist.includes(sheetProduct.id) ? 'currentColor' : 'none'}
                  />
                </button>
              </div>
            </div>

            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-4 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] text-[var(--sc-ink-muted)]">
                    {sheetProduct.category} · {sheetProduct.origin} · {sheetProduct.sku}
                  </p>
                  <h3 className="text-xl font-semibold text-[var(--sc-ink)] mt-0.5">
                    {sheetProduct.name}
                  </h3>
                </div>
                <p className="text-lg font-mono font-semibold text-[var(--sc-accent)] tabular-nums shrink-0">
                  ₹{sheetProduct.pricePerSqFt}
                  <span className="text-xs font-sans font-normal text-[var(--sc-ink-muted)]">/sf</span>
                </p>
              </div>

              <p className="text-xs text-[var(--sc-ink-muted)] leading-relaxed">
                {sheetProduct.description}
              </p>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[var(--sc-border)] text-xs">
                <div>
                  <span className="text-[11px] text-[var(--sc-ink-muted)] block">Finish &amp; Pattern</span>
                  <span className="font-medium">
                    {sheetProduct.finish} · {sheetProduct.pattern}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--sc-ink-muted)] block">Slab Dimensions</span>
                  <span className="font-mono font-medium">
                    {sheetProduct.thicknessMm}mm · {sheetProduct.dimensions}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--sc-ink-muted)] block">Stocking Branch</span>
                  <span className="font-medium">
                    {stores.find((s) => s.id === sheetProduct.storeId)?.name}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--sc-ink-muted)] block">Availability</span>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {sheetProduct.availableSqFt} sf ({sheetProduct.slabBatchCode})
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[var(--sc-border)]">
                <span className="text-xs font-medium text-[var(--sc-ink)]">Required Area (sq.ft)</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setDetailQty((q) => Math.max(10, q - 20))}
                    className="w-9 h-9 border border-[var(--sc-border)] rounded-xl flex items-center justify-center"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={10}
                    max={Math.max(10, sheetProduct.availableSqFt)}
                    value={detailQty}
                    onChange={(e) => setDetailQty(Math.max(10, Number(e.target.value)))}
                    className="w-16 text-center text-xs font-mono font-semibold py-1.5 border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                  />
                  <button
                    onClick={() =>
                      setDetailQty((q) => Math.min(Math.max(10, sheetProduct.availableSqFt), q + 20))
                    }
                    className="w-9 h-9 border border-[var(--sc-border)] rounded-xl flex items-center justify-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  onClick={() => handleOpenPreview(sheetProduct.id)}
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold border border-[var(--sc-border)] rounded-xl"
                >
                  <Eye className="w-4 h-4" />
                  <span>Preview Room</span>
                </button>
                <button
                  onClick={() => {
                    const res = addToCart(sheetProduct.id, detailQty);
                    showToast(res.message);
                    if (res.ok) {
                      setSheetProduct(null);
                      setCartSheetOpen(true);
                    }
                  }}
                  disabled={sheetProduct.availableSqFt <= 0}
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl disabled:opacity-40"
                >
                  <ShoppingBag className="w-4 h-4 text-[var(--sc-accent-light)]" />
                  <span>Add · {formatCurrency(sheetProduct.pricePerSqFt * detailQty)}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: STORE BRANCHES WITH PHOTO SHOWCASE */}
        {tab === 'stores' && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold text-[var(--sc-ink)]">Granite Zone Branches</h3>
              <p className="text-xs text-[var(--sc-ink-muted)] mt-0.5">
                Order directly from the showroom or stockyard nearest your site.
              </p>
            </div>
            <div className={`grid gap-3.5 ${phoneViewportFrame ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
              {approvedStores.map((st) => {
                const count = products.filter((p) => p.storeId === st.id && p.active).length;
                const branchImg = BRANCH_SCENE_IMAGES[st.id] || HERO_SHOWROOM_IMAGE;
                return (
                  <div
                    key={st.id}
                    className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl overflow-hidden"
                  >
                    <div className="relative h-28 bg-[var(--sc-hero)]">
                      <img
                        src={branchImg}
                        alt={st.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-3.5 flex flex-col justify-end text-white">
                        <div className="flex items-center justify-between text-[10px] text-stone-200">
                          <span>
                            {st.branchCode || 'BRANCH'} · {st.city}
                          </span>
                          <span className="font-mono font-semibold text-white">
                            ★ {st.rating.toFixed(1)}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold leading-tight mt-0.5">{st.name}</h4>
                      </div>
                    </div>

                    <div className="p-3.5 space-y-2.5">
                      <p className="text-xs text-[var(--sc-ink-muted)] leading-relaxed">
                        {st.description}
                      </p>
                      <p className="text-[11px] text-[var(--sc-ink-muted)]">
                        {st.address} · Manager: {st.ownerName}
                      </p>
                      <div className="flex items-center justify-between pt-2 border-t border-[var(--sc-border)]">
                        <span className="text-xs font-medium text-[var(--sc-ink-muted)] tabular-nums">
                          {count} slab varieties ready
                        </span>
                        <button
                          onClick={() => {
                            setSelectedStoreFilter(st.id);
                            setTab('shop');
                          }}
                          className="h-9 px-3.5 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl"
                        >
                          Browse Branch
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: ROOM STUDIO */}
        {tab === 'preview' && (
          <RoomPreviewStudio compact onAddToCartSuccess={(m) => showToast(m)} />
        )}

        {/* TAB 4: ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-3.5">
            <h3 className="text-lg font-semibold text-[var(--sc-ink)]">Live Orders</h3>
            {myOrders.length === 0 ? (
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-8 text-center space-y-2.5">
                <Package className="w-7 h-7 text-[var(--sc-ink-muted)] mx-auto" />
                <p className="text-xs text-[var(--sc-ink-muted)]">No orders placed yet.</p>
                <button
                  onClick={() => setTab('shop')}
                  className="px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl"
                >
                  Explore Granite Slabs
                </button>
              </div>
            ) : (
              myOrders.map((ord) => {
                const stepIdx = ORDER_STEPS.indexOf(ord.status);
                return (
                  <div
                    key={ord.id}
                    className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-mono font-semibold text-[var(--sc-ink)]">
                          {ord.orderNumber}
                        </span>
                        <p className="text-[11px] text-[var(--sc-ink-muted)]">
                          {ord.storeName} · {ord.createdAt}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-semibold text-[var(--sc-accent)] block">
                          {ord.status}
                        </span>
                        <span className="text-xs font-mono font-semibold tabular-nums">
                          {formatCurrency(ord.totalAmount)}
                        </span>
                      </div>
                    </div>

                    {ord.status !== 'Cancelled' ? (
                      <div className="space-y-1">
                        <div className="grid grid-cols-9 gap-1">
                          {ORDER_STEPS.map((st, idx) => (
                            <div
                              key={st}
                              className={`h-1.5 rounded-full ${
                                idx <= stepIdx ? 'bg-[var(--sc-accent)]' : 'bg-stone-200 dark:bg-stone-700'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="flex justify-between text-[10px] text-[var(--sc-ink-muted)]">
                          <span>Stage {Math.max(1, stepIdx + 1)} of 9</span>
                          <span>
                            {ord.paymentStatus} · {ord.paymentMethod}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-red-700 dark:text-red-400">
                        Order Cancelled · {ord.paymentStatus}
                      </p>
                    )}

                    <div className="space-y-1.5 border-t border-[var(--sc-border)] pt-2">
                      {ord.items.map((it) => (
                        <div key={it.sku} className="flex justify-between text-xs">
                          <span className="text-[var(--sc-ink)] truncate pr-2">
                            {it.productName} ({it.quantitySqFt} sf · {it.finish})
                          </span>
                          <span className="font-mono font-medium shrink-0">
                            {formatCurrency(it.quantitySqFt * it.pricePerSqFt)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="bg-[var(--sc-surface-muted)] rounded-xl p-3 text-[11px] space-y-1">
                      <p className="text-[var(--sc-ink)] flex items-center gap-1.5 font-medium">
                        <Truck className="w-3.5 h-3.5 text-[var(--sc-accent)]" />
                        <span>Est. Delivery: {ord.estimatedDelivery}</span>
                      </p>
                      <p className="text-[var(--sc-ink-muted)]">{ord.deliveryAddress}</p>
                      {ord.dispatch && (
                        <p className="font-mono text-[var(--sc-ink)]">
                          {ord.dispatch.vehicleNumber} · {ord.dispatch.trackingRef}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 5: ACCOUNT HUB */}
        {tab === 'profile' && (
          <div className="space-y-4">
            <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-base font-semibold text-[var(--sc-ink)]">{customer.name}</p>
                <p className="text-[11px] text-[var(--sc-ink-muted)]">
                  {customer.phone} · {customer.email}
                </p>
              </div>
              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                Verified
              </span>
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  ['account', 'Profile'],
                  ['wishlist', `Saved (${wishlist.length})`],
                  ['previews', `Rooms (${savedPreviews.length})`],
                  ['payments', 'Payments'],
                  ['notifications', `Alerts (${unreadCount})`],
                  ['support', 'Support'],
                ] as const
              ).map(([secKey, label]) => (
                <button
                  key={secKey}
                  onClick={() => setProfileSection(secKey)}
                  className={`h-8 px-3 text-xs font-medium rounded-xl whitespace-nowrap shrink-0 ${
                    profileSection === secKey
                      ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)]'
                      : 'bg-[var(--sc-surface)] border border-[var(--sc-border)] text-[var(--sc-ink)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {profileSection === 'account' && (
              <div className="space-y-3">
                <ThemeColorPicker variant="card" />
                <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-4 space-y-2.5">
                  <p className="text-xs font-semibold text-[var(--sc-ink)]">Personal Information</p>
                  <input
                    type="text"
                    value={customer.name}
                    onChange={(e) => updateCustomerProfile({ name: e.target.value })}
                    placeholder="Full Name"
                    className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                  />
                  <input
                    type="email"
                    value={customer.email}
                    onChange={(e) => updateCustomerProfile({ email: e.target.value })}
                    placeholder="Email"
                    className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                  />
                  <input
                    type="text"
                    value={customer.phone}
                    onChange={(e) => updateCustomerProfile({ phone: e.target.value })}
                    placeholder="Mobile"
                    className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                  />
                </div>

                <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-[var(--sc-ink)]">Delivery Sites</p>
                    <button
                      onClick={() => setNewAddressOpen(!newAddressOpen)}
                      className="text-xs font-semibold text-[var(--sc-accent)]"
                    >
                      {newAddressOpen ? 'Close' : '+ Add Site'}
                    </button>
                  </div>

                  {newAddressOpen && (
                    <div className="bg-[var(--sc-surface-muted)] p-3 rounded-xl space-y-2">
                      <input
                        placeholder="Label (e.g. Whitefield Villa)"
                        value={addrForm.label}
                        onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg bg-[var(--sc-surface)]"
                      />
                      <input
                        placeholder="Street / Site Address"
                        value={addrForm.line1}
                        onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg bg-[var(--sc-surface)]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          placeholder="City"
                          value={addrForm.city}
                          onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                          className="px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg bg-[var(--sc-surface)]"
                        />
                        <input
                          placeholder="Pincode"
                          value={addrForm.pincode}
                          onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })}
                          className="px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg bg-[var(--sc-surface)]"
                        />
                      </div>
                      <button
                        onClick={() => {
                          if (!addrForm.label || !addrForm.line1) return;
                          addCustomerAddress({
                            ...addrForm,
                            isDefault: false,
                          });
                          setNewAddressOpen(false);
                          setAddrForm({ ...addrForm, label: '', line1: '', city: '', pincode: '' });
                          showToast('Delivery site added.');
                        }}
                        className="w-full py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
                      >
                        Save Address
                      </button>
                    </div>
                  )}

                  {customer.addresses.map((addr) => (
                    <div key={addr.id} className="border-t border-[var(--sc-border)] pt-2.5 first:border-0 first:pt-0 space-y-0.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[var(--sc-accent)]" />
                          {addr.label}
                        </span>
                        {addr.isDefault && (
                          <span className="text-[10px] text-emerald-700 dark:text-emerald-400">Default</span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--sc-ink-muted)]">{addr.line1}</p>
                      <p className="text-[11px] text-[var(--sc-ink-muted)]">
                        {addr.city}, {addr.state} {addr.pincode}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {profileSection === 'wishlist' && (
              <div className="space-y-2.5">
                {products
                  .filter((p) => wishlist.includes(p.id))
                  .map((prod) => (
                    <div
                      key={prod.id}
                      className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3 flex items-center gap-3"
                    >
                      <StoneImage product={prod} className="w-14 h-14 rounded-xl shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate">{prod.name}</p>
                        <p className="text-[11px] font-mono text-[var(--sc-ink-muted)]">
                          ₹{prod.pricePerSqFt}/sf · {prod.finish}
                        </p>
                        <div className="flex gap-3 mt-1">
                          <button
                            onClick={() => handleOpenPreview(prod.id)}
                            className="text-[11px] font-semibold text-[var(--sc-accent)]"
                          >
                            Preview
                          </button>
                          <button
                            onClick={() => {
                              const res = addToCart(prod.id, Math.min(60, prod.availableSqFt));
                              showToast(res.message);
                            }}
                            className="text-[11px] font-semibold text-[var(--sc-ink)]"
                          >
                            + Add Bag
                          </button>
                        </div>
                      </div>
                      <button
                        onClick={() => toggleWishlist(prod.id)}
                        aria-label="Remove from saved"
                        className="p-2 text-[var(--sc-ink-muted)]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
              </div>
            )}

            {profileSection === 'previews' && (
              <div className="space-y-3">
                {savedPreviews.map((prev) => (
                  <div
                    key={prev.id}
                    className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-2"
                  >
                    {prev.thumbnailDataUrl && (
                      <img
                        src={prev.thumbnailDataUrl}
                        alt={prev.title}
                        className="w-full aspect-[16/9] object-cover rounded-xl"
                      />
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[var(--sc-ink)]">{prev.title}</p>
                        <p className="text-[11px] text-[var(--sc-ink-muted)]">
                          {prev.productName} · {prev.lighting}
                        </p>
                      </div>
                      <button
                        onClick={() => deletePreviewDesign(prev.id)}
                        className="p-1 text-[var(--sc-ink-muted)]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      onClick={() => handleOpenPreview(prev.productId)}
                      className="text-xs font-semibold text-[var(--sc-accent)]"
                    >
                      Open in Studio →
                    </button>
                  </div>
                ))}
              </div>
            )}

            {profileSection === 'payments' && (
              <div className="space-y-2.5">
                {myOrders.map((o) => (
                  <div
                    key={o.id}
                    className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-mono font-semibold text-[var(--sc-ink)]">{o.transactionId}</p>
                      <p className="text-[11px] text-[var(--sc-ink-muted)]">
                        {o.orderNumber} · {o.paymentMethod}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-semibold tabular-nums">
                        {formatCurrency(o.totalAmount)}
                      </p>
                      <p className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                        {o.paymentStatus}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {profileSection === 'notifications' && (
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold">Alerts ({unreadCount} unread)</p>
                  <button
                    onClick={() => markAllNotificationsRead('customer')}
                    className="text-[11px] font-semibold text-[var(--sc-accent)]"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="divide-y divide-[var(--sc-border)]">
                  {custNotifs.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => markNotificationRead(n.id)}
                      className={`w-full text-left py-2.5 block ${n.read ? 'opacity-60' : ''}`}
                    >
                      <p className="text-xs font-semibold text-[var(--sc-ink)]">{n.title}</p>
                      <p className="text-[11px] text-[var(--sc-ink-muted)]">{n.message}</p>
                      <p className="text-[10px] text-[var(--sc-ink-muted)] mt-0.5">{n.timestamp}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {profileSection === 'support' && (
              <div className="space-y-3">
                <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-4 space-y-2.5">
                  <p className="text-xs font-semibold text-[var(--sc-ink)]">Support Request</p>
                  <input
                    placeholder="Subject (e.g. Bullnose edge finish query)"
                    value={ticketForm.subject}
                    onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                  />
                  <input
                    placeholder="Order Number (optional)"
                    value={ticketForm.orderNumber}
                    onChange={(e) => setTicketForm({ ...ticketForm, orderNumber: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                  />
                  <textarea
                    placeholder="Message..."
                    rows={2}
                    value={ticketForm.message}
                    onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                  />
                  <button
                    onClick={() => {
                      if (!ticketForm.subject || !ticketForm.message) return;
                      submitSupportTicket(ticketForm);
                      setTicketForm({ subject: '', orderNumber: '', message: '' });
                      showToast('Support ticket submitted.');
                    }}
                    className="w-full py-2.5 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl"
                  >
                    Submit Ticket
                  </button>
                </div>

                {tickets.map((t) => (
                  <div
                    key={t.id}
                    className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-3.5 space-y-1 text-xs"
                  >
                    <div className="flex justify-between font-semibold">
                      <span className="flex items-center gap-1">
                        <HelpCircle className="w-3.5 h-3.5 text-[var(--sc-accent)]" />
                        {t.subject}
                      </span>
                      <span className="text-[11px] text-[var(--sc-ink-muted)]">{t.status}</span>
                    </div>
                    <p className="text-[var(--sc-ink-muted)]">{t.message}</p>
                    {t.resolutionNote && (
                      <p className="text-emerald-700 dark:text-emerald-400 font-medium pt-1">
                        Resolution: {t.resolutionNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* FILTER & SORT BOTTOM SHEET */}
      {filterSheetOpen && (
        <div className="absolute inset-0 z-30 bg-black/50 backdrop-blur-[1px] flex flex-col justify-end">
          <div className="bg-[var(--sc-surface)] rounded-t-3xl p-4 max-h-[85%] overflow-y-auto space-y-4">
            <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold">Refine Granite Slabs</h4>
              <button
                onClick={resetAllFilters}
                className="text-xs font-semibold text-[var(--sc-accent)]"
              >
                Reset
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <p className="text-xs font-semibold text-[var(--sc-ink)] mb-1.5">Sort By</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['featured', 'Featured'],
                      ['price-asc', 'Low → High'],
                      ['price-desc', 'High → Low'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      onClick={() => setSortBy(val)}
                      className={`py-2 text-xs font-medium rounded-xl border ${
                        sortBy === val
                          ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                          : 'border-[var(--sc-border)] text-[var(--sc-ink)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[var(--sc-ink)] mb-1.5">Category</p>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] rounded-xl bg-[var(--sc-surface-muted)]"
                >
                  <option value="All">All Granite Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <p className="text-xs font-semibold text-[var(--sc-ink)] mb-1.5">Surface Finish</p>
                <div className="flex flex-wrap gap-1.5">
                  {(['All', 'Polished', 'Honed', 'Leather', 'Flamed', 'Brushed'] as (
                    | 'All'
                    | GraniteFinish
                  )[]).map((f) => (
                    <button
                      key={f}
                      onClick={() => setSelectedFinish(f)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-xl border ${
                        selectedFinish === f
                          ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                          : 'border-[var(--sc-border)] text-[var(--sc-ink)]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[var(--sc-ink)] mb-1.5">Store Branch</p>
                <select
                  value={selectedStoreFilter}
                  onChange={(e) => setSelectedStoreFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] rounded-xl bg-[var(--sc-surface-muted)]"
                >
                  <option value="All">All Store Branches</option>
                  {approvedStores.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} ({st.city})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              onClick={() => setFilterSheetOpen(false)}
              className="w-full min-h-[46px] bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] text-xs font-semibold rounded-xl"
            >
              Show {filtered.length} Slabs
            </button>
          </div>
        </div>
      )}

      {/* COMPARE BOTTOM SHEET */}
      {compareSheetOpen && (
        <div className="absolute inset-0 z-30 bg-black/50 backdrop-blur-[1px] flex flex-col justify-end">
          <div className="bg-[var(--sc-surface)] rounded-t-3xl p-4 max-h-[85%] overflow-y-auto space-y-4">
            <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold">Compare Slabs ({compareProducts.length})</h4>
              <button
                onClick={() => setCompareSheetOpen(false)}
                className="text-xs font-medium text-[var(--sc-ink-muted)]"
              >
                Close
              </button>
            </div>
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
              {compareProducts.map((p) => (
                <div
                  key={p.id}
                  className="shrink-0 w-52 border border-[var(--sc-border)] rounded-2xl p-3 space-y-2"
                >
                  <StoneImage product={p} className="w-full aspect-[4/3] rounded-xl" />
                  <p className="text-xs font-semibold text-[var(--sc-ink)] truncate">{p.name}</p>
                  <div className="space-y-1 text-[11px] text-[var(--sc-ink-muted)]">
                    <p>
                      Price:{' '}
                      <span className="font-mono font-semibold text-[var(--sc-ink)]">
                        ₹{p.pricePerSqFt}/sf
                      </span>
                    </p>
                    <p>Finish: {p.finish}</p>
                    <p>Thickness: {p.thicknessMm}mm</p>
                    <p>Stock: {p.availableSqFt} sq.ft</p>
                  </div>
                  <button
                    onClick={() => handleOpenPreview(p.id)}
                    className="w-full py-2 text-[11px] font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl"
                  >
                    Preview in Room
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CART & CHECKOUT BOTTOM SHEET */}
      {cartSheetOpen && (
        <div className="absolute inset-0 z-30 bg-black/50 backdrop-blur-[1px] flex flex-col justify-end">
          <div className="bg-[var(--sc-surface)] rounded-t-3xl p-4 max-h-[88%] overflow-y-auto space-y-4">
            <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold">
                {checkoutStep === 'bag'
                  ? `Shopping Bag (${cartDetails.items.length})`
                  : checkoutStep === 'payment'
                  ? 'Checkout & Payment'
                  : 'Order Receipt'}
              </h4>
              <button
                onClick={() => {
                  setCartSheetOpen(false);
                  setCheckoutStep('bag');
                  setPaymentError(null);
                }}
                className="text-xs font-medium text-[var(--sc-ink-muted)] px-2 py-1"
              >
                Close
              </button>
            </div>

            {checkoutStep === 'bag' && (
              <>
                {cartDetails.items.length === 0 ? (
                  <div className="py-8 text-center space-y-2">
                    <ShoppingBag className="w-7 h-7 text-stone-300 mx-auto" />
                    <p className="text-xs text-[var(--sc-ink-muted)]">Your stone bag is empty.</p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2.5">
                      {cartDetails.items.map(({ product, quantitySqFt }) => (
                        <div
                          key={product.id}
                          className="flex items-center justify-between gap-2.5 border border-[var(--sc-border)] rounded-xl p-2.5"
                        >
                          <StoneImage product={product} className="w-12 h-12 rounded-lg shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <p className="text-xs font-semibold truncate">{product.name}</p>
                              <button
                                onClick={() => removeFromCart(product.id)}
                                className="text-stone-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-[11px] text-[var(--sc-ink-muted)] font-mono">
                              {quantitySqFt} sf × ₹{product.pricePerSqFt}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => updateCartQuantity(product.id, quantitySqFt - 20)}
                              className="w-7 h-7 flex items-center justify-center border border-[var(--sc-border)] rounded-lg"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => {
                                const res = updateCartQuantity(product.id, quantitySqFt + 20);
                                if (!res.ok && res.message) showToast(res.message);
                              }}
                              className="w-7 h-7 flex items-center justify-center border border-[var(--sc-border)] rounded-lg"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder="Coupon (STONE10)"
                        className="flex-1 px-3 py-2 text-xs border border-[var(--sc-border)] rounded-xl uppercase"
                      />
                      <button
                        onClick={handleApplyCoupon}
                        className="px-4 py-2 text-xs font-semibold border border-[var(--sc-border)] rounded-xl"
                      >
                        Apply
                      </button>
                    </div>
                  </>
                )}
              </>
            )}

            {checkoutStep === 'payment' && (
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold block mb-1">Delivery Address</label>
                  <select
                    value={selectedAddressId}
                    onChange={(e) => setSelectedAddressId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] rounded-xl"
                  >
                    {customer.addresses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label} — {a.line1}, {a.city}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold block mb-1">Unload Preference</label>
                  <input
                    type="text"
                    value={deliveryPreference}
                    onChange={(e) => setDeliveryPreference(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] rounded-xl"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold block mb-1.5">Payment Method</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['UPI', 'Debit Card', 'Credit Card', 'Net Banking'] as PaymentMethod[]).map(
                      (m) => (
                        <button
                          key={m}
                          onClick={() => setPaymentMethod(m)}
                          className={`min-h-[42px] text-xs font-medium rounded-xl border flex items-center justify-center gap-1.5 ${
                            paymentMethod === m
                              ? 'border-[var(--sc-accent)] bg-[var(--sc-accent-soft)] text-[var(--sc-ink)]'
                              : 'border-[var(--sc-border)] text-[var(--sc-ink)]'
                          }`}
                        >
                          <CreditCard className="w-3.5 h-3.5 text-[var(--sc-accent)]" />
                          <span>{m}</span>
                        </button>
                      )
                    )}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-[11px] text-[var(--sc-ink-muted)]">
                  <input
                    type="checkbox"
                    checked={simulateFailure}
                    onChange={(e) => setSimulateFailure(e.target.checked)}
                  />
                  <span>Simulate payment gateway retry</span>
                </label>

                {paymentError && (
                  <div className="p-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800">
                    {paymentError}
                  </div>
                )}
              </div>
            )}

            {checkoutStep === 'receipt' && (
              <div className="space-y-3">
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1">
                  <p className="text-xs font-semibold text-emerald-900">
                    Payment Successful &amp; Slabs Reserved
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    Branch team has been notified for dispatch preparation.
                  </p>
                </div>
                {latestCreatedOrders.map((o) => (
                  <div key={o.id} className="border border-[var(--sc-border)] rounded-xl p-3 text-xs space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="font-mono">{o.orderNumber}</span>
                      <span className="font-mono">{formatCurrency(o.totalAmount)}</span>
                    </div>
                    <p className="text-[var(--sc-ink-muted)] font-mono text-[11px]">Txn: {o.transactionId}</p>
                  </div>
                ))}
                <button
                  onClick={() => {
                    setCartSheetOpen(false);
                    setCheckoutStep('bag');
                    setTab('orders');
                  }}
                  className="w-full min-h-[46px] bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] text-xs font-semibold rounded-xl"
                >
                  Track Live Order Status
                </button>
              </div>
            )}

            {cartDetails.items.length > 0 && checkoutStep !== 'receipt' && (
              <div className="pt-3 border-t border-[var(--sc-border)] space-y-2.5">
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-[var(--sc-ink-muted)]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(cartDetails.subtotal)}
                    </span>
                  </div>
                  {cartDetails.discount > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>Discount ({cartDetails.coupon?.code})</span>
                      <span className="font-mono tabular-nums">
                        -{formatCurrency(cartDetails.discount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[var(--sc-ink-muted)]">
                    <span>A-Frame Delivery</span>
                    <span className="font-mono tabular-nums">
                      {cartDetails.deliveryCharge === 0
                        ? 'Free'
                        : formatCurrency(cartDetails.deliveryCharge)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-sm text-[var(--sc-ink)] pt-1 border-t border-[var(--sc-border)]">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">
                      {formatCurrency(cartDetails.total)}
                    </span>
                  </div>
                </div>

                {checkoutStep === 'bag' ? (
                  <button
                    onClick={() => setCheckoutStep('payment')}
                    className="w-full min-h-[48px] bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] text-xs font-semibold rounded-xl"
                  >
                    Proceed to Checkout
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() => setCheckoutStep('bag')}
                      className="px-4 min-h-[48px] text-xs font-semibold border border-[var(--sc-border)] rounded-xl"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleCheckout}
                      className="flex-1 min-h-[48px] bg-[var(--sc-accent)] text-white text-xs font-semibold rounded-xl"
                    >
                      Pay {formatCurrency(cartDetails.total)}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sleek 5-Tab Thumb Bottom Navigation */}
      <nav className="h-16 shrink-0 bg-[var(--sc-surface)]/95 backdrop-blur-md border-t border-[var(--sc-border)] grid grid-cols-5 items-center z-20">
        {(
          [
            ['shop', 'Home', Home],
            ['stores', 'Branches', StoreIcon],
            ['preview', 'Studio', Eye],
            ['orders', 'Orders', Package],
            ['profile', 'Account', User],
          ] as const
        ).map(([key, label, Icon]) => {
          const active = tab === key;
          return (
            <button
              key={key}
              onClick={() => {
                setSheetProduct(null);
                setTab(key);
              }}
              className={`min-h-[44px] flex flex-col items-center justify-center relative ${
                active ? 'text-[var(--sc-accent)]' : 'text-[var(--sc-ink-muted)]'
              }`}
            >
              <Icon className="w-[19px] h-[19px]" />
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
      {/* Real Mobile Viewport (<md): Zero nested borders or double scroll */}
      <div className="md:hidden h-full w-full overflow-hidden">{mobileContent}</div>

      {/* Desktop Studio Presentation */}
      <div
        className={`hidden md:flex w-full max-w-7xl mx-auto px-6 py-4 gap-8 items-center justify-center ${
          phoneViewportFrame ? 'flex-1' : 'h-[calc(100dvh-100px)] overflow-hidden'
        }`}
      >
        {phoneViewportFrame ? (
          <>
            <AndroidPhoneFrame>{mobileContent}</AndroidPhoneFrame>

            {/* Clean Architectural Companion Rail on Desktop */}
            <div className="hidden lg:flex flex-col justify-between w-[350px] h-[770px] py-2 shrink-0">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--sc-accent)]">
                    Granite Zone Mobile App
                  </p>
                  <button
                    onClick={() => setPhoneViewportFrame(false)}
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
                      Granite Zone
                    </h2>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--sc-accent)] mt-1">
                      Premium Granite &amp; Stone
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[var(--sc-ink-muted)] leading-relaxed">
                  Curated granite photography, instant Room Studio previews, branch stock filtering, and live 9-stage A-frame delivery tracking.
                </p>

                {/* Live Quick Branch Switcher */}
                <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-4 space-y-2.5">
                  <p className="text-xs font-semibold text-[var(--sc-ink)]">Quick Branch Filter</p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => {
                        setSelectedStoreFilter('All');
                        setTab('shop');
                      }}
                      className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border ${
                        selectedStoreFilter === 'All'
                          ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                          : 'border-[var(--sc-border)] text-[var(--sc-ink-muted)]'
                      }`}
                    >
                      All Branches
                    </button>
                    {approvedStores.map((st) => (
                      <button
                        key={st.id}
                        onClick={() => {
                          setSelectedStoreFilter(st.id);
                          setTab('shop');
                        }}
                        className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border ${
                          selectedStoreFilter === st.id
                            ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] border-[var(--sc-primary)]'
                            : 'border-[var(--sc-border)] text-[var(--sc-ink-muted)]'
                        }`}
                      >
                        {st.name.split(' ')[0]}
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
                Granite Zone Customer App · Expanded Touch Layout
              </p>
              <button
                onClick={() => setPhoneViewportFrame(true)}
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
