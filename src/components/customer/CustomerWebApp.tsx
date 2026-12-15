import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Columns2,
  CreditCard,
  Eye,
  Heart,
  HelpCircle,
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Store as StoreIcon,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BRAND_LOGO_IMAGE, HERO_SHOWROOM_IMAGE, KITCHEN_SCENE_IMAGE } from '../../data/seedData';
import {
  GraniteFinish,
  GraniteProduct,
  Order,
  OrderStatus,
  PaymentMethod,
} from '../../types/granite';
import { formatCurrency } from '../../utils/stoneTexture';
import { StoneImage } from '../common/StoneImage';
import { ThemeColorPicker } from '../common/ThemeColorPicker';
import { RoomPreviewStudio } from '../preview/RoomPreviewStudio';

export type CustomerTab = 'shop' | 'stores' | 'preview' | 'orders' | 'profile';

interface CustomerWebAppProps {
  activeTab: CustomerTab;
  setActiveTab: (tab: CustomerTab) => void;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
}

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

export const CustomerWebApp: React.FC<CustomerWebAppProps> = ({
  activeTab,
  setActiveTab,
  cartOpen,
  setCartOpen,
}) => {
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
    promoBanner,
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

  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>('All');
  const [selectedFinish, setSelectedFinish] = useState<string>('All');
  const [selectedStoreFilter, setSelectedStoreFilter] = useState<string>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  const [detailProduct, setDetailProduct] = useState<GraniteProduct | null>(null);
  const [detailQty, setDetailQty] = useState(100);
  const [compareOpen, setCompareOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Checkout state
  const [checkoutStep, setCheckoutStep] = useState<'bag' | 'payment' | 'receipt'>('bag');
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    customer.addresses.find((a) => a.isDefault)?.id || customer.addresses[0]?.id || ''
  );
  const [deliveryPreference, setDeliveryPreference] = useState('A-Frame rack with crane unload (8 AM - 12 PM)');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | undefined>(undefined);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [latestCreatedOrders, setLatestCreatedOrders] = useState<Order[]>([]);

  // Profile sub-tab
  const [profileSection, setProfileSection] = useState<
    'account' | 'wishlist' | 'previews' | 'payments' | 'notifications' | 'support'
  >('account');
  const [newAddressOpen, setNewAddressOpen] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: '',
    recipientName: customer.name,
    phone: customer.phone,
    line1: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [ticketForm, setTicketForm] = useState({ subject: '', orderNumber: '', message: '' });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const approvedStores = useMemo(
    () => stores.filter((s) => s.status === 'Active'),
    [stores]
  );

  const filteredProducts = useMemo(() => {
    const approvedIds = new Set(approvedStores.map((s) => s.id));
    let list = products.filter((p) => p.active && approvedIds.has(p.storeId));
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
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
    searchQuery,
    selectedColor,
    selectedFinish,
    selectedStoreFilter,
    selectedCategory,
    sortBy,
  ]);

  const compareProducts = useMemo(
    () => products.filter((p) => compareIds.includes(p.id)),
    [products, compareIds]
  );

  const cartDetails = useMemo(() => {
    const items = cart
      .map((ci) => {
        const prod = products.find((p) => p.id === ci.productId);
        return prod ? { ...ci, product: prod } : null;
      })
      .filter(Boolean) as { productId: string; quantitySqFt: number; product: GraniteProduct }[];

    const subtotal = items.reduce((s, it) => s + it.product.pricePerSqFt * it.quantitySqFt, 0);
    const coupon = appliedCoupon
      ? coupons.find(
          (c) => c.active && c.code.toUpperCase() === appliedCoupon.toUpperCase() && subtotal >= c.minSubtotal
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

  const customerOrders = useMemo(
    () => orders.filter((o) => o.customerId === customer.id),
    [orders, customer.id]
  );

  const customerNotifications = useMemo(
    () => notifications.filter((n) => n.audience === 'customer'),
    [notifications]
  );

  const handleOpenPreviewForProduct = (productId: string) => {
    setPreviewLaunchProductId(productId);
    setDetailProduct(null);
    setActiveTab('preview');
  };

  const handleQuickAdd = (prod: GraniteProduct, qty = 60) => {
    const actualQty = Math.min(qty, prod.availableSqFt);
    const res = addToCart(prod.id, actualQty);
    showToast(res.message);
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
      showToast(`Minimum order ₹${found.minSubtotal.toLocaleString('en-IN')} required for ${found.code}.`);
      return;
    }
    setAppliedCoupon(found.code);
    showToast(`Coupon ${found.code} applied.`);
  };

  const handleCompletePayment = () => {
    setPaymentError(null);
    const addr = customer.addresses.find((a) => a.id === selectedAddressId) || customer.addresses[0];
    const addressStr = addr
      ? `${addr.line1}, ${addr.city}, ${addr.state} ${addr.pincode}`
      : 'Bengaluru Delivery Site';

    const res = placeOrder({
      deliveryAddress: addressStr,
      deliveryPreference,
      paymentMethod,
      couponCode: appliedCoupon,
      simulateFailure,
    });

    if (!res.ok) {
      setPaymentError(res.error || 'Payment could not be completed.');
      return;
    }
    setLatestCreatedOrders(res.orders || []);
    setAppliedCoupon(undefined);
    setCouponInput('');
    setCheckoutStep('receipt');
  };

  return (
    <div className="min-h-screen bg-[var(--sc-bg)] text-[var(--sc-ink)]">
      {/* Slim Dismissible Promo Strip (<= 40px) */}
      {!bannerDismissed && promoBanner && (
        <div className="bg-[var(--sc-hero)] text-stone-100 h-9 px-4 flex items-center justify-between text-xs">
          <div className="w-6" />
          <p className="truncate font-medium tracking-wide">{promoBanner}</p>
          <button
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="p-1 text-stone-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 bg-[var(--sc-hero)] text-white px-4 py-3 rounded-xl shadow-lg text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 text-[var(--sc-accent-light)] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* SHOP TAB */}
        {activeTab === 'shop' && (
          <div className="space-y-12">
            {/* Hero Showcase — Unified Architectural Split */}
            <section className="grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-3xl overflow-hidden border border-[var(--sc-border)] bg-[var(--sc-hero)] text-[#FAF9F6]">
              <div className="lg:col-span-5 p-7 sm:p-10 lg:p-12 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <img
                      src={BRAND_LOGO_IMAGE}
                      alt="Granite Zone Crest"
                      className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover shadow-xl ring-1 ring-white/20 shrink-0"
                    />
                    <div>
                      <p className="text-[11px] font-semibold tracking-[0.18em] text-[var(--sc-accent-light)] uppercase">
                        Granite Zone
                      </p>
                      <p className="text-xs text-stone-300 mt-0.5">
                        Premium Granite &amp; Stone Gallery
                      </p>
                    </div>
                  </div>
                  <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-white leading-[1.06]">
                    Natural Granite Slabs, Previewed Inside Your Space
                  </h1>
                  <p className="text-sm sm:text-[15px] text-stone-300 leading-relaxed max-w-md">
                    Order calibrated 18mm–30mm granite slabs directly from our Granite Zone branches and stockyards. Visualize real finishes inside 10 rooms before checkout.
                  </p>
                </div>

                <div className="pt-8 flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => setActiveTab('preview')}
                    className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold bg-[var(--sc-accent-light)] text-[var(--sc-ink)] rounded-xl hover:bg-[#D4AD82] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Launch Room Preview</span>
                  </button>
                  <a
                    href="#granite-catalog"
                    className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold border border-stone-700 text-stone-100 rounded-xl hover:bg-[var(--sc-surface)]/10 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Browse Slabs</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              <div className="lg:col-span-7 relative min-h-[300px] lg:min-h-[440px]">
                <img
                  src={HERO_SHOWROOM_IMAGE}
                  alt="Luxury living hall featuring bookmatched granite floor"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent flex items-end p-6 sm:p-8">
                  <div className="text-white flex flex-wrap items-end justify-between w-full gap-4">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[var(--sc-accent-light)]">
                        Featured Architectural Pairing
                      </p>
                      <p className="text-lg sm:text-xl font-semibold mt-0.5">
                        Viscount Grey Bookmatch · Living Hall &amp; Console
                      </p>
                    </div>
                    <button
                      onClick={() => handleOpenPreviewForProduct('prod-viscount-grey')}
                      className="px-4 py-2 bg-[var(--sc-surface)] text-[var(--sc-ink)] text-xs font-semibold rounded-xl hover:bg-[var(--sc-surface-muted)] transition-colors whitespace-nowrap shrink-0"
                    >
                      Visualize This Look
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Unified Hairline-Divided Proof Bar */}
            <section className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--sc-border)]">
              <div className="p-5">
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--sc-ink)]">
                  {products.filter((p) => p.active).length}
                </p>
                <p className="text-xs text-[var(--sc-ink-muted)] mt-1">Calibrated Granite Collections</p>
              </div>
              <div className="p-5">
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--sc-ink)]">
                  {approvedStores.length}
                </p>
                <p className="text-xs text-[var(--sc-ink-muted)] mt-1">Active Store Branches</p>
              </div>
              <div className="p-5">
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--sc-ink)]">
                  10 Spaces
                </p>
                <p className="text-xs text-[var(--sc-ink-muted)] mt-1">Interactive Room Visualization</p>
              </div>
              <div className="p-5">
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--sc-ink)]">
                  5–7 Days
                </p>
                <p className="text-xs text-[var(--sc-ink-muted)] mt-1">A-Frame Home &amp; Site Delivery</p>
              </div>
            </section>

            {/* Catalog Section */}
            <section id="granite-catalog" className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--sc-border)] pb-4">
                <div>
                  <p className="text-xs font-medium text-[var(--sc-accent)] uppercase tracking-wider">
                    Curated Inventory
                  </p>
                  <h2 className="text-3xl font-semibold text-[var(--sc-ink)] mt-1">
                    Granite Slabs &amp; Finishes
                  </h2>
                </div>

                {compareProducts.length > 0 && (
                  <button
                    onClick={() => setCompareOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[var(--sc-accent)] text-white rounded-lg hover:bg-[#76512E] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Columns2 className="w-3.5 h-3.5" />
                    <span>Compare Selected ({compareProducts.length})</span>
                  </button>
                )}
              </div>

              {/* Search & Filter Controls */}
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="relative lg:col-span-2">
                    <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search Kashmir White, Galaxy, countertop..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-[var(--sc-surface-muted)] border border-[var(--sc-border)] rounded-lg focus:outline-none focus:border-[var(--sc-accent)]"
                    />
                  </div>

                  <select
                    value={selectedColor}
                    onChange={(e) => setSelectedColor(e.target.value)}
                    className="px-3 py-2 text-xs bg-[var(--sc-surface-muted)] border border-[var(--sc-border)] rounded-lg"
                  >
                    <option value="All">All Colours</option>
                    {['White', 'Black', 'Grey', 'Red', 'Brown', 'Green', 'Gold'].map((c) => (
                      <option key={c} value={c}>
                        {c} Granite
                      </option>
                    ))}
                  </select>

                  <select
                    value={selectedFinish}
                    onChange={(e) => setSelectedFinish(e.target.value)}
                    className="px-3 py-2 text-xs bg-[var(--sc-surface-muted)] border border-[var(--sc-border)] rounded-lg"
                  >
                    <option value="All">All Finishes</option>
                    {(['Polished', 'Honed', 'Leather', 'Flamed', 'Brushed'] as GraniteFinish[]).map((f) => (
                      <option key={f} value={f}>
                        {f} Finish
                      </option>
                    ))}
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="px-3 py-2 text-xs bg-[var(--sc-surface-muted)] border border-[var(--sc-border)] rounded-lg"
                  >
                    <option value="featured">Sort: Featured</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                  </select>
                </div>

                {/* Category & Store Filters */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    <button
                      onClick={() => setSelectedCategory('All')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                        selectedCategory === 'All'
                          ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)]'
                          : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] hover:bg-stone-200'
                      }`}
                    >
                      All Categories
                    </button>
                    {categories.slice(0, 7).map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => setSelectedCategory(cat.name)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                          selectedCategory === cat.name
                            ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)]'
                            : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink)] hover:bg-stone-200'
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-stone-400" />
                    <select
                      value={selectedStoreFilter}
                      onChange={(e) => setSelectedStoreFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs bg-[var(--sc-surface-muted)] border border-[var(--sc-border)] rounded-lg"
                    >
                      <option value="All">All Store Branches</option>
                      {approvedStores.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* 3-Column Product Grid */}
              {filteredProducts.length === 0 ? (
                <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-xl p-12 text-center">
                  <p className="text-sm font-medium text-stone-800">
                    No granite slabs matched your filters.
                  </p>
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedColor('All');
                      setSelectedFinish('All');
                      setSelectedStoreFilter('All');
                      setSelectedCategory('All');
                    }}
                    className="mt-3 px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredProducts.map((prod) => {
                    const store = stores.find((s) => s.id === prod.storeId);
                    const isWished = wishlist.includes(prod.id);
                    const isCompared = compareIds.includes(prod.id);
                    const outOfStock = prod.availableSqFt <= 0;

                    return (
                      <article
                        key={prod.id}
                        className="group bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                      >
                        <div className="relative aspect-[4/3] bg-[var(--sc-surface-muted)] overflow-hidden">
                          <button
                            onClick={() => {
                              setDetailProduct(prod);
                              setDetailQty(Math.min(100, Math.max(10, prod.availableSqFt)));
                            }}
                            className="w-full h-full block text-left"
                          >
                            <StoneImage
                              product={prod}
                              className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                          </button>

                          <div className="absolute top-3 right-3 flex items-center gap-1.5">
                            <button
                              onClick={() => toggleWishlist(prod.id)}
                              aria-label="Toggle wishlist"
                              className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-sm transition-colors ${
                                isWished
                                  ? 'bg-[var(--sc-accent)] text-white'
                                  : 'bg-[var(--sc-surface)]/85 text-[var(--sc-ink)] hover:bg-[var(--sc-surface)]'
                              }`}
                            >
                              <Heart className="w-4 h-4" fill={isWished ? 'currentColor' : 'none'} />
                            </button>
                          </div>
                        </div>

                        <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                          <div>
                            <div className="flex items-center justify-between gap-2 text-xs text-[var(--sc-ink-muted)]">
                              <span className="truncate">
                                {prod.colorFamily} · {prod.finish} · {prod.thicknessMm}mm
                              </span>
                              <span
                                className={`font-medium shrink-0 ${
                                  outOfStock ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
                                }`}
                              >
                                {outOfStock ? 'Out of Stock' : `${prod.availableSqFt} sq.ft`}
                              </span>
                            </div>

                            <button
                              onClick={() => {
                                setDetailProduct(prod);
                                setDetailQty(Math.min(100, Math.max(10, prod.availableSqFt)));
                              }}
                              className="text-left mt-1.5 block"
                            >
                              <h3 className="text-base font-semibold text-[var(--sc-ink)] group-hover:text-[var(--sc-accent)] transition-colors">
                                {prod.name}
                              </h3>
                            </button>

                            <p className="text-xs text-[var(--sc-ink-muted)] mt-1">
                              {store?.name} · {prod.dimensions}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-[var(--sc-border)] space-y-3">
                            <div className="flex items-baseline justify-between">
                              <span className="text-lg font-semibold font-mono tabular-nums text-[var(--sc-ink)]">
                                ₹{prod.pricePerSqFt}
                                <span className="text-xs font-sans font-normal text-[var(--sc-ink-muted)]">
                                  {' '}
                                  / sq.ft
                                </span>
                              </span>

                              <button
                                onClick={() => toggleCompare(prod.id)}
                                className={`text-xs font-medium transition-colors ${
                                  isCompared
                                    ? 'text-[var(--sc-accent)] underline'
                                    : 'text-[var(--sc-ink-muted)] hover:text-[var(--sc-ink)]'
                                }`}
                              >
                                {isCompared ? 'In Compare' : '+ Compare'}
                              </button>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <button
                                onClick={() => handleOpenPreviewForProduct(prod.id)}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[var(--sc-border)] rounded-lg text-[var(--sc-ink)] hover:bg-[var(--sc-surface-muted)] transition-colors whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Preview</span>
                              </button>
                              <button
                                onClick={() => handleQuickAdd(prod, 60)}
                                disabled={outOfStock}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg hover:bg-[var(--sc-primary-hover)] disabled:opacity-40 transition-colors whitespace-nowrap"
                              >
                                <ShoppingBag className="w-3.5 h-3.5" />
                                <span>{outOfStock ? 'Sold Out' : 'Add to Bag'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Craftsmanship / Kitchen Spotlight */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl overflow-hidden">
              <div className="lg:col-span-6 min-h-[260px]">
                <img
                  src={KITCHEN_SCENE_IMAGE}
                  alt="Modern architectural kitchen island and natural stone floor"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center space-y-4">
                <p className="text-xs font-medium tracking-wider text-[var(--sc-accent)] uppercase">
                  Room Visualization Studio
                </p>
                <h2 className="text-3xl font-semibold text-[var(--sc-ink)]">
                  See How Every Slab Transforms Kitchens, Living Halls &amp; Staircases
                </h2>
                <p className="text-sm text-[var(--sc-ink-muted)] leading-relaxed">
                  Compare two granite textures side by side, toggle grout joints, switch between daylight and evening warmth, or upload your own room photograph.
                </p>
                <div className="pt-2">
                  <button
                    onClick={() => setActiveTab('preview')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[var(--sc-accent)] text-white rounded-xl hover:bg-[#76512E] transition-colors"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Open Interactive Preview</span>
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* STORES TAB */}
        {activeTab === 'stores' && (
          <div className="space-y-6">
            <div className="border-b border-[var(--sc-border)] pb-4">
              <p className="text-xs font-medium tracking-wider text-[var(--sc-accent)] uppercase">
                Granite Zone Showroom &amp; Yard Network
              </p>
              <h2 className="text-3xl font-semibold text-[var(--sc-ink)] mt-1">
                Our Store Branches &amp; Stockyards
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {approvedStores.map((store) => {
                const storeProducts = products.filter((p) => p.storeId === store.id && p.active);
                return (
                  <div
                    key={store.id}
                    className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-6 space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-[var(--sc-ink-muted)]">
                        <span>
                          {store.branchCode || 'BRANCH'} · {store.city}
                          {store.isMainBranch ? ' · Flagship' : ''}
                        </span>
                        <span className="font-mono font-medium text-[var(--sc-ink)]">
                          ★ {store.rating.toFixed(1)}
                        </span>
                      </div>
                      <h3 className="text-xl font-semibold text-[var(--sc-ink)]">{store.name}</h3>
                      <p className="text-sm text-[var(--sc-ink-muted)] leading-relaxed">{store.description}</p>
                      <p className="text-xs text-[var(--sc-ink-muted)] pt-1">
                        {store.address} · Manager: {store.ownerName}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[var(--sc-border)] flex items-center justify-between">
                      <span className="text-xs text-[var(--sc-ink-muted)] tabular-nums">
                        {storeProducts.length} granite slabs stocked here
                      </span>
                      <button
                        onClick={() => {
                          setSelectedStoreFilter(store.id);
                          setActiveTab('shop');
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg hover:bg-[var(--sc-primary-hover)] transition-colors"
                      >
                        <StoreIcon className="w-3.5 h-3.5" />
                        <span>Browse Branch Slabs</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* PREVIEW TAB */}
        {activeTab === 'preview' && (
          <RoomPreviewStudio onAddToCartSuccess={(msg) => showToast(msg)} />
        )}

        {/* ORDERS & TRACKING TAB */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            <div className="border-b border-[var(--sc-border)] pb-4">
              <p className="text-xs font-medium tracking-wider text-[var(--sc-accent)] uppercase">
                Order Tracking &amp; Logistics
              </p>
              <h2 className="text-3xl font-semibold text-[var(--sc-ink)] mt-1">
                My Orders &amp; Live Dispatch Progress
              </h2>
            </div>

            {customerOrders.length === 0 ? (
              <div className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-12 text-center space-y-3">
                <Package className="w-8 h-8 text-stone-400 mx-auto" />
                <p className="text-sm font-medium text-[var(--sc-ink)]">You have not placed any orders yet.</p>
                <button
                  onClick={() => setActiveTab('shop')}
                  className="px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
                >
                  Explore Granite Catalog
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {customerOrders.map((ord) => {
                  const currentStepIdx = ORDER_STEPS.indexOf(ord.status);
                  return (
                    <div
                      key={ord.id}
                      className="bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-6 space-y-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--sc-border)] pb-4">
                        <div>
                          <p className="text-xs text-[var(--sc-ink-muted)]">
                            {ord.storeName} · Placed {ord.createdAt}
                          </p>
                          <h3 className="text-lg font-semibold font-mono text-[var(--sc-ink)] mt-0.5">
                            {ord.orderNumber}
                          </h3>
                        </div>

                        <div className="text-right">
                          <p className="text-xs font-medium text-[var(--sc-accent)]">
                            {ord.status} · Payment {ord.paymentStatus} ({ord.paymentMethod})
                          </p>
                          <p className="text-lg font-semibold font-mono tabular-nums text-[var(--sc-ink)]">
                            {formatCurrency(ord.totalAmount)}
                          </p>
                        </div>
                      </div>

                      {/* 9-stage Progress Bar */}
                      {ord.status !== 'Cancelled' ? (
                        <div className="overflow-x-auto pb-2">
                          <div className="min-w-[680px] grid grid-cols-9 gap-1.5">
                            {ORDER_STEPS.map((step, idx) => {
                              const done = idx <= currentStepIdx;
                              return (
                                <div key={step} className="space-y-1.5">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      done ? 'bg-[var(--sc-accent)]' : 'bg-stone-200'
                                    }`}
                                  />
                                  <p
                                    className={`text-[10px] leading-tight ${
                                      done ? 'font-semibold text-[var(--sc-ink)]' : 'text-stone-400'
                                    }`}
                                  >
                                    {step}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800">
                          Order Cancelled · Payment Status: {ord.paymentStatus}
                        </div>
                      )}

                      {/* Ordered items & logistics */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        <div className="lg:col-span-7 space-y-2">
                          {ord.items.map((it) => (
                            <div
                              key={it.sku}
                              className="flex items-center justify-between gap-4 py-2 border-b border-[var(--sc-border)] last:border-0"
                            >
                              <div>
                                <p className="text-sm font-medium text-[var(--sc-ink)]">{it.productName}</p>
                                <p className="text-xs text-[var(--sc-ink-muted)]">
                                  {it.sku} · {it.finish} · {it.thicknessMm}mm · {it.quantitySqFt} sq.ft × ₹
                                  {it.pricePerSqFt}
                                </p>
                              </div>
                              <p className="text-sm font-semibold font-mono tabular-nums">
                                {formatCurrency(it.quantitySqFt * it.pricePerSqFt)}
                              </p>
                            </div>
                          ))}
                        </div>

                        <div className="lg:col-span-5 bg-[var(--sc-surface-muted)] rounded-xl p-4 space-y-2 text-xs">
                          <p className="font-semibold text-[var(--sc-ink)] flex items-center gap-1.5">
                            <Truck className="w-3.5 h-3.5 text-[var(--sc-accent)]" />
                            <span>Delivery &amp; Dispatch Details</span>
                          </p>
                          <p className="text-[var(--sc-ink-muted)]">{ord.deliveryAddress}</p>
                          <p className="text-[var(--sc-ink-muted)]">
                            Est. Delivery: <span className="font-mono text-[var(--sc-ink)]">{ord.estimatedDelivery}</span>
                          </p>
                          {ord.dispatch && (
                            <p className="text-[var(--sc-ink)] font-mono">
                              Vehicle: {ord.dispatch.vehicleNumber} · Ref: {ord.dispatch.trackingRef}
                            </p>
                          )}
                          {ord.delivery?.proofOfDelivery && (
                            <p className="text-emerald-700 dark:text-emerald-400 font-medium">
                              POD: {ord.delivery.proofOfDelivery}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <aside className="lg:col-span-3 bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-4 space-y-1">
              <div className="pb-3 mb-2 border-b border-[var(--sc-border)]">
                <p className="text-sm font-semibold text-[var(--sc-ink)]">{customer.name}</p>
                <p className="text-xs text-[var(--sc-ink-muted)]">{customer.email}</p>
              </div>
              {(
                [
                  ['account', 'Personal & Addresses'],
                  ['wishlist', `Wishlist (${wishlist.length})`],
                  ['previews', `Saved Previews (${savedPreviews.length})`],
                  ['payments', 'Payment History'],
                  ['notifications', `Notifications (${customerNotifications.filter((n) => !n.read).length})`],
                  ['support', 'Support & Help'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setProfileSection(key)}
                  className={`w-full text-left px-3 py-2.5 text-xs font-medium rounded-lg transition-colors ${
                    profileSection === key
                      ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)]'
                      : 'text-[var(--sc-ink)] hover:bg-[var(--sc-surface-muted)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </aside>

            <div className="lg:col-span-9 bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-2xl p-6 space-y-6">
              {profileSection === 'account' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-xl font-semibold text-[var(--sc-ink)]">Customer Account</h3>
                    <p className="text-xs text-[var(--sc-ink-muted)] mt-0.5">
                      OTP Verified Mobile · Manage contact info, theme color, and site delivery addresses
                    </p>
                  </div>

                  <ThemeColorPicker variant="card" />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="text-xs font-medium text-[var(--sc-ink-muted)] block mb-1">Full Name</label>
                      <input
                        type="text"
                        value={customer.name}
                        onChange={(e) => updateCustomerProfile({ name: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[var(--sc-ink-muted)] block mb-1">Email</label>
                      <input
                        type="email"
                        value={customer.email}
                        onChange={(e) => updateCustomerProfile({ email: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[var(--sc-ink-muted)] block mb-1">
                        Mobile (OTP Verified)
                      </label>
                      <input
                        type="text"
                        value={customer.phone}
                        onChange={(e) => updateCustomerProfile({ phone: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[var(--sc-border)] space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-[var(--sc-ink)]">Saved Delivery Addresses</h4>
                      <button
                        onClick={() => setNewAddressOpen(!newAddressOpen)}
                        className="text-xs font-semibold text-[var(--sc-accent)] hover:underline"
                      >
                        {newAddressOpen ? 'Close' : '+ Add Address'}
                      </button>
                    </div>

                    {newAddressOpen && (
                      <div className="p-4 bg-[var(--sc-surface-muted)] rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          placeholder="Label (e.g. Hennur Villa Site)"
                          value={addrForm.label}
                          onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                          className="px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg bg-[var(--sc-surface)]"
                        />
                        <input
                          placeholder="Street / Site Address"
                          value={addrForm.line1}
                          onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })}
                          className="px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg bg-[var(--sc-surface)]"
                        />
                        <input
                          placeholder="City"
                          value={addrForm.city}
                          onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                          className="px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg bg-[var(--sc-surface)]"
                        />
                        <div className="flex gap-2">
                          <input
                            placeholder="Pincode"
                            value={addrForm.pincode}
                            onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })}
                            className="flex-1 px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg bg-[var(--sc-surface)]"
                          />
                          <button
                            onClick={() => {
                              if (!addrForm.label || !addrForm.line1) return;
                              addCustomerAddress({
                                ...addrForm,
                                state: addrForm.state || 'Karnataka',
                                isDefault: false,
                              });
                              setNewAddressOpen(false);
                              setAddrForm({ ...addrForm, label: '', line1: '', city: '', pincode: '' });
                              showToast('Delivery address saved.');
                            }}
                            className="px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {customer.addresses.map((addr) => (
                        <div key={addr.id} className="border border-[var(--sc-border)] rounded-xl p-4 space-y-1">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold text-[var(--sc-ink)] flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-[var(--sc-accent)]" />
                              <span>{addr.label}</span>
                            </p>
                            {addr.isDefault && (
                              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">Default</span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--sc-ink-muted)]">{addr.line1}</p>
                          <p className="text-xs text-[var(--sc-ink-muted)]">
                            {addr.city}, {addr.state} {addr.pincode}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {profileSection === 'wishlist' && (
                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-[var(--sc-ink)]">Saved Wishlist</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {products
                      .filter((p) => wishlist.includes(p.id))
                      .map((prod) => (
                        <div
                          key={prod.id}
                          className="flex items-center gap-3 p-3 border border-[var(--sc-border)] rounded-xl"
                        >
                          <StoneImage product={prod} className="w-16 h-16 rounded-lg shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold truncate">{prod.name}</p>
                            <p className="text-xs text-[var(--sc-ink-muted)] font-mono">
                              ₹{prod.pricePerSqFt}/sq.ft · {prod.finish}
                            </p>
                            <div className="flex gap-3 mt-1.5">
                              <button
                                onClick={() => handleOpenPreviewForProduct(prod.id)}
                                className="text-xs font-medium text-[var(--sc-accent)] hover:underline"
                              >
                                Preview
                              </button>
                              <button
                                onClick={() => handleQuickAdd(prod, 60)}
                                className="text-xs font-medium text-[var(--sc-ink)] hover:underline"
                              >
                                Add to Bag
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {profileSection === 'previews' && (
                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-[var(--sc-ink)]">Saved Room Previews</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {savedPreviews.map((prev) => (
                      <div key={prev.id} className="border border-[var(--sc-border)] rounded-xl p-4 space-y-2">
                        {prev.thumbnailDataUrl && (
                          <img
                            src={prev.thumbnailDataUrl}
                            alt={prev.title}
                            className="w-full aspect-[16/9] object-cover rounded-lg border border-[var(--sc-border)]"
                          />
                        )}
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-[var(--sc-ink)]">{prev.title}</p>
                            <p className="text-xs text-[var(--sc-ink-muted)]">
                              {prev.productName} · {prev.lighting} · {prev.createdAt}
                            </p>
                          </div>
                          <button
                            onClick={() => deletePreviewDesign(prev.id)}
                            aria-label="Delete preview"
                            className="p-1.5 text-stone-400 hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <button
                          onClick={() => handleOpenPreviewForProduct(prev.productId)}
                          className="text-xs font-semibold text-[var(--sc-accent)] hover:underline"
                        >
                          Open in Room Studio →
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {profileSection === 'payments' && (
                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-[var(--sc-ink)]">Payment Transactions</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[var(--sc-border)] text-[var(--sc-ink-muted)]">
                          <th className="py-2.5 pr-4 font-medium">Transaction ID</th>
                          <th className="py-2.5 pr-4 font-medium">Order</th>
                          <th className="py-2.5 pr-4 font-medium">Method</th>
                          <th className="py-2.5 pr-4 font-medium">Status</th>
                          <th className="py-2.5 text-right font-medium">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--sc-border)]">
                        {customerOrders.map((o) => (
                          <tr key={o.id}>
                            <td className="py-3 pr-4 font-mono">{o.transactionId}</td>
                            <td className="py-3 pr-4 font-mono">{o.orderNumber}</td>
                            <td className="py-3 pr-4">{o.paymentMethod}</td>
                            <td className="py-3 pr-4 font-medium text-emerald-700 dark:text-emerald-400">
                              {o.paymentStatus}
                            </td>
                            <td className="py-3 text-right font-mono tabular-nums font-semibold">
                              {formatCurrency(o.totalAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {profileSection === 'notifications' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-semibold text-[var(--sc-ink)]">Notifications</h3>
                    <button
                      onClick={() => markAllNotificationsRead('customer')}
                      className="text-xs font-medium text-[var(--sc-accent)] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--sc-border)]">
                    {customerNotifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => markNotificationRead(n.id)}
                        className={`py-3.5 cursor-pointer flex items-start justify-between gap-4 ${
                          n.read ? 'opacity-65' : ''
                        }`}
                      >
                        <div>
                          <p className="text-sm font-medium text-[var(--sc-ink)] flex items-center gap-2">
                            <Bell className="w-3.5 h-3.5 text-[var(--sc-accent)]" />
                            <span>{n.title}</span>
                          </p>
                          <p className="text-xs text-[var(--sc-ink-muted)] mt-0.5">{n.message}</p>
                        </div>
                        <span className="text-[11px] text-stone-400 whitespace-nowrap shrink-0">
                          {n.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {profileSection === 'support' && (
                <div className="space-y-6">
                  <h3 className="text-xl font-semibold text-[var(--sc-ink)]">Support &amp; Help</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[var(--sc-surface-muted)] p-4 rounded-xl">
                    <input
                      placeholder="Subject (e.g. Slab edge chamfer query)"
                      value={ticketForm.subject}
                      onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
                      className="px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg bg-[var(--sc-surface)]"
                    />
                    <input
                      placeholder="Order Number (optional)"
                      value={ticketForm.orderNumber}
                      onChange={(e) => setTicketForm({ ...ticketForm, orderNumber: e.target.value })}
                      className="px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg bg-[var(--sc-surface)]"
                    />
                    <textarea
                      placeholder="Describe your request..."
                      value={ticketForm.message}
                      onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })}
                      rows={2}
                      className="sm:col-span-2 px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg bg-[var(--sc-surface)]"
                    />
                    <div className="sm:col-span-2 flex justify-end">
                      <button
                        onClick={() => {
                          if (!ticketForm.subject || !ticketForm.message) return;
                          submitSupportTicket(ticketForm);
                          setTicketForm({ subject: '', orderNumber: '', message: '' });
                          showToast('Support ticket submitted to Store & Admin team.');
                        }}
                        className="px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
                      >
                        Submit Ticket
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {tickets.map((t) => (
                      <div key={t.id} className="border border-[var(--sc-border)] rounded-xl p-4 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[var(--sc-ink)] flex items-center gap-1.5">
                            <HelpCircle className="w-3.5 h-3.5 text-[var(--sc-accent)]" />
                            <span>{t.subject}</span>
                          </span>
                          <span className="text-[var(--sc-ink-muted)]">{t.status}</span>
                        </div>
                        <p className="text-xs text-[var(--sc-ink-muted)]">{t.message}</p>
                        {t.resolutionNote && (
                          <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium pt-1">
                            Resolution: {t.resolutionNote}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Product Detail Modal */}
      {detailProduct && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--sc-surface)] rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto grid grid-cols-1 md:grid-cols-12 overflow-hidden">
            <div className="md:col-span-6 bg-[var(--sc-surface-muted)] min-h-[280px]">
              <StoneImage product={detailProduct} className="w-full h-full" />
            </div>
            <div className="md:col-span-6 p-6 space-y-5 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-[var(--sc-ink-muted)]">
                      {detailProduct.category} · {detailProduct.origin} · {detailProduct.sku}
                    </p>
                    <h3 className="text-2xl font-semibold text-[var(--sc-ink)] mt-0.5">
                      {detailProduct.name}
                    </h3>
                  </div>
                  <button
                    onClick={() => setDetailProduct(null)}
                    className="p-1.5 text-[var(--sc-ink-muted)] hover:text-[var(--sc-ink)]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <p className="text-sm text-[var(--sc-ink-muted)] leading-relaxed">{detailProduct.description}</p>

                <div className="grid grid-cols-2 gap-3 pt-2 text-xs border-t border-[var(--sc-border)]">
                  <div>
                    <span className="text-[var(--sc-ink-muted)] block">Finish &amp; Pattern</span>
                    <span className="font-medium text-[var(--sc-ink)]">
                      {detailProduct.finish} · {detailProduct.pattern}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--sc-ink-muted)] block">Thickness &amp; Size</span>
                    <span className="font-medium font-mono text-[var(--sc-ink)]">
                      {detailProduct.thicknessMm}mm · {detailProduct.dimensions}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--sc-ink-muted)] block">Batch &amp; Store</span>
                    <span className="font-medium text-[var(--sc-ink)]">
                      {stores.find((s) => s.id === detailProduct.storeId)?.name}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--sc-ink-muted)] block">Available Stock</span>
                    <span className="font-semibold font-mono text-emerald-700 dark:text-emerald-400">
                      {detailProduct.availableSqFt} sq.ft
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--sc-border)] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-semibold font-mono tabular-nums">
                    ₹{detailProduct.pricePerSqFt}
                    <span className="text-xs font-sans font-normal text-[var(--sc-ink-muted)]"> / sq.ft</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--sc-ink-muted)]">Area (sq.ft):</span>
                    <input
                      type="number"
                      min={10}
                      max={Math.max(10, detailProduct.availableSqFt)}
                      value={detailQty}
                      onChange={(e) => setDetailQty(Math.max(10, Number(e.target.value)))}
                      className="w-24 px-2.5 py-1.5 text-xs font-mono border border-[var(--sc-border)] rounded-lg text-right"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => handleOpenPreviewForProduct(detailProduct.id)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold border border-[var(--sc-border)] rounded-xl hover:bg-[var(--sc-surface-muted)]"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Preview in Room</span>
                  </button>
                  <button
                    onClick={() => {
                      const res = addToCart(detailProduct.id, detailQty);
                      showToast(res.message);
                      if (res.ok) {
                        setDetailProduct(null);
                        setCartOpen(true);
                      }
                    }}
                    disabled={detailProduct.availableSqFt <= 0}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl hover:bg-[var(--sc-primary-hover)] disabled:opacity-40"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Buy / Add to Bag</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compare Granites Modal */}
      {compareOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--sc-surface)] rounded-2xl max-w-4xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--sc-border)] pb-3">
              <h3 className="text-xl font-semibold text-[var(--sc-ink)]">Compare Granite Designs</h3>
              <button onClick={() => setCompareOpen(false)} className="p-1 text-[var(--sc-ink-muted)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {compareProducts.map((p) => (
                <div key={p.id} className="border border-[var(--sc-border)] rounded-xl p-4 space-y-3">
                  <StoneImage product={p} className="w-full aspect-[4/3] rounded-lg" />
                  <h4 className="font-semibold text-sm">{p.name}</h4>
                  <div className="space-y-1.5 text-xs text-[var(--sc-ink-muted)]">
                    <p>Price: <span className="font-mono font-semibold text-[var(--sc-ink)]">₹{p.pricePerSqFt}/sq.ft</span></p>
                    <p>Finish: {p.finish}</p>
                    <p>Thickness: {p.thicknessMm}mm</p>
                    <p>Dimensions: {p.dimensions}</p>
                    <p>Origin: {p.origin}</p>
                    <p>Stock: {p.availableSqFt} sq.ft</p>
                  </div>
                  <button
                    onClick={() => {
                      setCompareOpen(false);
                      handleOpenPreviewForProduct(p.id);
                    }}
                    className="w-full py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg"
                  >
                    Preview in Room
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Shopping Bag & Online Payment Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end">
          <div className="bg-[var(--sc-surface)] w-full max-w-md h-full flex flex-col justify-between overflow-y-auto">
            <div className="p-5 border-b border-[var(--sc-border)] flex items-center justify-between sticky top-0 bg-[var(--sc-surface)] z-10">
              <h3 className="text-lg font-semibold text-[var(--sc-ink)]">
                {checkoutStep === 'bag'
                  ? `Shopping Bag (${cartDetails.items.length})`
                  : checkoutStep === 'payment'
                  ? 'Checkout & Online Payment'
                  : 'Order & Payment Receipt'}
              </h3>
              <button
                onClick={() => {
                  setCartOpen(false);
                  setCheckoutStep('bag');
                  setPaymentError(null);
                }}
                className="p-1.5 text-[var(--sc-ink-muted)] hover:text-[var(--sc-ink)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 flex-1 space-y-5">
              {checkoutStep === 'bag' && (
                <>
                  {cartDetails.items.length === 0 ? (
                    <div className="text-center py-12 space-y-3">
                      <ShoppingBag className="w-8 h-8 text-stone-300 mx-auto" />
                      <p className="text-sm text-[var(--sc-ink-muted)]">Your stone bag is empty.</p>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-3">
                        {cartDetails.items.map(({ product, quantitySqFt }) => (
                          <div
                            key={product.id}
                            className="flex gap-3 p-3 border border-[var(--sc-border)] rounded-xl"
                          >
                            <StoneImage product={product} className="w-16 h-16 rounded-lg shrink-0" />
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex justify-between gap-2">
                                <p className="text-xs font-semibold truncate">{product.name}</p>
                                <button
                                  onClick={() => removeFromCart(product.id)}
                                  className="text-stone-400 hover:text-red-600"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <p className="text-[11px] text-[var(--sc-ink-muted)]">
                                ₹{product.pricePerSqFt}/sq.ft · Max {product.availableSqFt} sq.ft
                              </p>
                              <div className="flex items-center justify-between pt-1">
                                <div className="flex items-center border border-[var(--sc-border)] rounded-lg">
                                  <button
                                    onClick={() => updateCartQuantity(product.id, quantitySqFt - 20)}
                                    className="px-2 py-1 text-[var(--sc-ink-muted)] hover:bg-[var(--sc-surface-muted)]"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="px-2.5 text-xs font-mono tabular-nums">
                                    {quantitySqFt} sf
                                  </span>
                                  <button
                                    onClick={() => {
                                      const res = updateCartQuantity(product.id, quantitySqFt + 20);
                                      if (!res.ok && res.message) showToast(res.message);
                                    }}
                                    className="px-2 py-1 text-[var(--sc-ink-muted)] hover:bg-[var(--sc-surface-muted)]"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                                <span className="text-xs font-semibold font-mono tabular-nums">
                                  {formatCurrency(product.pricePerSqFt * quantitySqFt)}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Coupon Input */}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value)}
                          placeholder="Coupon code (try STONE10)"
                          className="flex-1 px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg uppercase"
                        />
                        <button
                          onClick={handleApplyCoupon}
                          className="px-4 py-2 text-xs font-semibold border border-[var(--sc-border)] rounded-lg hover:bg-[var(--sc-surface-muted)]"
                        >
                          Apply
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}

              {checkoutStep === 'payment' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-[var(--sc-ink)] block mb-1.5">
                      Delivery Site Address
                    </label>
                    <select
                      value={selectedAddressId}
                      onChange={(e) => setSelectedAddressId(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg"
                    >
                      {customer.addresses.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label} — {a.line1}, {a.city}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[var(--sc-ink)] block mb-1.5">
                      Unload &amp; Delivery Preference
                    </label>
                    <input
                      type="text"
                      value={deliveryPreference}
                      onChange={(e) => setDeliveryPreference(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[var(--sc-border)] rounded-lg"
                    />
                  </div>

                  <div className="space-y-2 pt-2">
                    <label className="text-xs font-semibold text-[var(--sc-ink)] block">
                      Select Online Payment Option
                    </label>
                    {(['UPI', 'Debit Card', 'Credit Card', 'Net Banking'] as PaymentMethod[]).map(
                      (method) => (
                        <button
                          key={method}
                          onClick={() => setPaymentMethod(method)}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium rounded-xl border transition-colors ${
                            paymentMethod === method
                              ? 'border-[var(--sc-accent)] bg-[var(--sc-accent)]/8 text-[var(--sc-ink)]'
                              : 'border-[var(--sc-border)] text-[var(--sc-ink)]'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <CreditCard className="w-4 h-4 text-[var(--sc-accent)]" />
                            <span>{method}</span>
                          </span>
                          <span>{paymentMethod === method ? 'Selected' : ''}</span>
                        </button>
                      )
                    )}
                  </div>

                  <label className="flex items-center gap-2 text-[11px] text-[var(--sc-ink-muted)] pt-1">
                    <input
                      type="checkbox"
                      checked={simulateFailure}
                      onChange={(e) => setSimulateFailure(e.target.checked)}
                    />
                    <span>Test payment gateway failure &amp; retry flow</span>
                  </label>

                  {paymentError && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800">
                      {paymentError}
                    </div>
                  )}
                </div>
              )}

              {checkoutStep === 'receipt' && (
                <div className="space-y-4">
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1">
                    <p className="text-sm font-semibold text-emerald-900">
                      Payment Successful &amp; Order Confirmed
                    </p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">
                      Store owners have received your order notification and reserved your slabs.
                    </p>
                  </div>
                  {latestCreatedOrders.map((o) => (
                    <div key={o.id} className="border border-[var(--sc-border)] rounded-xl p-4 space-y-2 text-xs">
                      <div className="flex justify-between font-semibold">
                        <span className="font-mono">{o.orderNumber}</span>
                        <span className="font-mono">{formatCurrency(o.totalAmount)}</span>
                      </div>
                      <p className="text-[var(--sc-ink-muted)]">Store: {o.storeName}</p>
                      <p className="text-[var(--sc-ink-muted)] font-mono">Txn: {o.transactionId}</p>
                    </div>
                  ))}
                  <button
                    onClick={() => {
                      setCartOpen(false);
                      setCheckoutStep('bag');
                      setActiveTab('orders');
                    }}
                    className="w-full py-2.5 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl"
                  >
                    Track Live Order Status
                  </button>
                </div>
              )}
            </div>

            {cartDetails.items.length > 0 && checkoutStep !== 'receipt' && (
              <div className="p-5 border-t border-[var(--sc-border)] bg-[var(--sc-surface-muted)] space-y-3 sticky bottom-0">
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-[var(--sc-ink-muted)]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatCurrency(cartDetails.subtotal)}</span>
                  </div>
                  {cartDetails.discount > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>Coupon ({cartDetails.coupon?.code})</span>
                      <span className="font-mono tabular-nums">
                        -{formatCurrency(cartDetails.discount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[var(--sc-ink-muted)]">
                    <span>A-Frame Delivery</span>
                    <span className="font-mono tabular-nums">
                      {cartDetails.deliveryCharge === 0
                        ? 'Free (≥ ₹75k)'
                        : formatCurrency(cartDetails.deliveryCharge)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold text-[var(--sc-ink)] pt-1 border-t border-[var(--sc-border)]">
                    <span>Total Payable</span>
                    <span className="font-mono tabular-nums">{formatCurrency(cartDetails.total)}</span>
                  </div>
                </div>

                {checkoutStep === 'bag' ? (
                  <button
                    onClick={() => setCheckoutStep('payment')}
                    className="w-full py-3 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-xl hover:bg-[var(--sc-primary-hover)] transition-colors"
                  >
                    Proceed to Checkout
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() => setCheckoutStep('bag')}
                      className="px-4 py-3 text-xs font-semibold border border-[var(--sc-border)] bg-[var(--sc-surface)] rounded-xl"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleCompletePayment}
                      className="flex-1 py-3 text-xs font-semibold bg-[var(--sc-accent)] text-white rounded-xl hover:bg-[#76512E]"
                    >
                      Pay {formatCurrency(cartDetails.total)} via {paymentMethod}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
