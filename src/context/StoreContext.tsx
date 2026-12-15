import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_CUSTOMER,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_SAVED_PREVIEWS,
  INITIAL_STOCK_MOVEMENTS,
  INITIAL_STORES,
  INITIAL_TICKETS,
  resolveBundledImageUrl,
} from '../data/seedData';
import {
  AppNotification,
  AppPlatformMode,
  AppThemeId,
  CartItem,
  Category,
  Coupon,
  CustomerAddress,
  CustomerProfile,
  DeliveryStatus,
  GraniteProduct,
  Order,
  OrderStatus,
  PaymentMethod,
  SavedPreview,
  StockMovement,
  Store,
  SupportTicket,
} from '../types/granite';
import { APP_THEMES } from '../utils/themes';

const STORAGE_KEY = 'stonecraft_single_store_branches_v3';

interface PersistedState {
  stores: Store[];
  categories: Category[];
  products: GraniteProduct[];
  stockMovements: StockMovement[];
  orders: Order[];
  customer: CustomerProfile;
  cart: CartItem[];
  wishlist: string[];
  compareIds: string[];
  savedPreviews: SavedPreview[];
  notifications: AppNotification[];
  coupons: Coupon[];
  tickets: SupportTicket[];
  activeStoreId: string;
  promoBanner: string;
  appTheme: AppThemeId;
}

const DEFAULT_STATE: PersistedState = {
  stores: INITIAL_STORES,
  categories: INITIAL_CATEGORIES,
  products: INITIAL_PRODUCTS,
  stockMovements: INITIAL_STOCK_MOVEMENTS,
  orders: INITIAL_ORDERS,
  customer: INITIAL_CUSTOMER,
  cart: [
    { productId: 'prod-kashmir-white', quantitySqFt: 120 },
  ],
  wishlist: ['prod-viscount-grey', 'prod-alaska-white'],
  compareIds: ['prod-kashmir-white', 'prod-viscount-grey'],
  savedPreviews: INITIAL_SAVED_PREVIEWS,
  notifications: INITIAL_NOTIFICATIONS,
  coupons: INITIAL_COUPONS,
  tickets: INITIAL_TICKETS,
  activeStoreId: 'store-kaveri',
  promoBanner: 'Direct Quarry Pricing · Use code STONE10 for 10% off slab orders above ₹25,000',
  appTheme: 'bronze',
};

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    const merged: PersistedState = { ...DEFAULT_STATE, ...parsed };
    return {
      ...merged,
      products: (merged.products || DEFAULT_STATE.products).map((p) => ({
        ...p,
        imageUrl: resolveBundledImageUrl(p.imageUrl),
      })),
      orders: (merged.orders || DEFAULT_STATE.orders).map((o) => ({
        ...o,
        items: (o.items || []).map((it) => ({
          ...it,
          imageUrl: resolveBundledImageUrl(it.imageUrl),
        })),
      })),
    };
  } catch {
    return DEFAULT_STATE;
  }
}

interface StoreContextValue extends PersistedState {
  appMode: AppPlatformMode;
  setAppMode: (mode: AppPlatformMode) => void;
  setAppTheme: (theme: AppThemeId) => void;
  activeStoreId: string;
  setActiveStoreId: (storeId: string) => void;
  previewLaunchProductId: string | null;
  setPreviewLaunchProductId: (id: string | null) => void;

  // Customer actions
  updateCustomerProfile: (patch: Partial<CustomerProfile>) => void;
  addCustomerAddress: (addr: Omit<CustomerAddress, 'id'>) => void;
  addToCart: (productId: string, quantitySqFt: number) => { ok: boolean; message: string };
  updateCartQuantity: (productId: string, quantitySqFt: number) => { ok: boolean; message?: string };
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  toggleCompare: (productId: string) => void;
  savePreviewDesign: (preview: Omit<SavedPreview, 'id' | 'createdAt'>) => void;
  deletePreviewDesign: (id: string) => void;
  placeOrder: (params: {
    deliveryAddress: string;
    deliveryPreference: string;
    paymentMethod: PaymentMethod;
    couponCode?: string;
    simulateFailure?: boolean;
  }) => { ok: boolean; orders?: Order[]; error?: string };
  submitSupportTicket: (ticket: { subject: string; message: string; orderNumber?: string }) => void;

  // Store actions
  registerStore: (store: Omit<Store, 'id' | 'status' | 'verified' | 'rating' | 'joinedDate' | 'totalRevenue' | 'commissionRate'>) => Store;
  updateStoreProfile: (storeId: string, patch: Partial<Store>) => void;
  addProduct: (product: Omit<GraniteProduct, 'id' | 'reservedSqFt' | 'soldSqFt' | 'rating' | 'reviewCount'>) => void;
  updateProduct: (productId: string, patch: Partial<GraniteProduct>) => void;
  deleteProduct: (productId: string) => void;
  addCategory: (name: string, description: string) => void;
  adjustStock: (params: {
    productId: string;
    type: 'Stock-In' | 'Stock-Out' | 'Adjustment';
    quantitySqFt: number;
    note: string;
    performedBy: string;
  }) => void;
  updateOrderStatus: (orderId: string, newStatus: OrderStatus, note?: string) => void;
  createDispatch: (params: {
    orderId: string;
    dispatchedSqFt: number;
    vehicleNumber: string;
    transporterName: string;
    driverPhone: string;
    assignedDriver: string;
  }) => void;
  updateDeliveryStatus: (orderId: string, status: DeliveryStatus, proofOfDelivery?: string) => void;

  // Admin actions
  setStoreApprovalStatus: (storeId: string, status: Store['status']) => void;
  resolveTicket: (ticketId: string, resolutionNote: string) => void;
  toggleCoupon: (code: string) => void;
  addCoupon: (coupon: Coupon) => void;
  setPromoBanner: (text: string) => void;

  // Notifications & Reset
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (audience: 'customer' | 'store' | 'admin') => void;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function nowFormatted(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [appMode, setAppMode] = useState<AppPlatformMode>('customer-web');
  const [previewLaunchProductId, setPreviewLaunchProductId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  useEffect(() => {
    const themeObj = APP_THEMES.find((t) => t.id === state.appTheme) || APP_THEMES[0];
    document.documentElement.setAttribute('data-theme', themeObj.id);
    document.documentElement.classList.toggle('dark', themeObj.isDark);
  }, [state.appTheme]);

  const updateCustomerProfile = (patch: Partial<CustomerProfile>) => {
    setState((prev) => ({
      ...prev,
      customer: { ...prev.customer, ...patch },
    }));
  };

  const addCustomerAddress = (addr: Omit<CustomerAddress, 'id'>) => {
    setState((prev) => {
      const nextAddresses = addr.isDefault
        ? prev.customer.addresses.map((a) => ({ ...a, isDefault: false }))
        : prev.customer.addresses;
      return {
        ...prev,
        customer: {
          ...prev.customer,
          addresses: [...nextAddresses, { ...addr, id: `addr-${Date.now()}` }],
        },
      };
    });
  };

  const addToCart = (productId: string, quantitySqFt: number) => {
    const product = state.products.find((p) => p.id === productId);
    if (!product || !product.active) {
      return { ok: false, message: 'This granite product is currently unavailable.' };
    }
    if (product.availableSqFt <= 0) {
      return { ok: false, message: `${product.name} is currently out of stock.` };
    }
    const existing = state.cart.find((c) => c.productId === productId);
    const desired = (existing?.quantitySqFt || 0) + quantitySqFt;
    if (desired > product.availableSqFt) {
      return {
        ok: false,
        message: `Only ${product.availableSqFt} sq.ft available in ${product.slabBatchCode}.`,
      };
    }
    setState((prev) => ({
      ...prev,
      cart: existing
        ? prev.cart.map((c) => (c.productId === productId ? { ...c, quantitySqFt: desired } : c))
        : [...prev.cart, { productId, quantitySqFt }],
    }));
    return { ok: true, message: `Added ${quantitySqFt} sq.ft of ${product.name} to bag.` };
  };

  const updateCartQuantity = (productId: string, quantitySqFt: number) => {
    if (quantitySqFt <= 0) {
      setState((prev) => ({
        ...prev,
        cart: prev.cart.filter((c) => c.productId !== productId),
      }));
      return { ok: true };
    }
    const product = state.products.find((p) => p.id === productId);
    if (!product) return { ok: false, message: 'Product not found.' };
    if (quantitySqFt > product.availableSqFt) {
      return {
        ok: false,
        message: `Maximum available stock is ${product.availableSqFt} sq.ft.`,
      };
    }
    setState((prev) => ({
      ...prev,
      cart: prev.cart.map((c) => (c.productId === productId ? { ...c, quantitySqFt } : c)),
    }));
    return { ok: true };
  };

  const removeFromCart = (productId: string) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.filter((c) => c.productId !== productId),
    }));
  };

  const clearCart = () => {
    setState((prev) => ({ ...prev, cart: [] }));
  };

  const toggleWishlist = (productId: string) => {
    setState((prev) => {
      const exists = prev.wishlist.includes(productId);
      return {
        ...prev,
        wishlist: exists
          ? prev.wishlist.filter((id) => id !== productId)
          : [...prev.wishlist, productId],
      };
    });
  };

  const toggleCompare = (productId: string) => {
    setState((prev) => {
      const exists = prev.compareIds.includes(productId);
      if (exists) {
        return { ...prev, compareIds: prev.compareIds.filter((id) => id !== productId) };
      }
      const next = [...prev.compareIds, productId].slice(-3);
      return { ...prev, compareIds: next };
    });
  };

  const savePreviewDesign = (preview: Omit<SavedPreview, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      savedPreviews: [
        {
          ...preview,
          id: `prev-${Date.now()}`,
          createdAt: nowFormatted(),
        },
        ...prev.savedPreviews,
      ],
    }));
  };

  const deletePreviewDesign = (id: string) => {
    setState((prev) => ({
      ...prev,
      savedPreviews: prev.savedPreviews.filter((p) => p.id !== id),
    }));
  };

  const placeOrder = ({
    deliveryAddress,
    deliveryPreference,
    paymentMethod,
    couponCode,
    simulateFailure,
  }: {
    deliveryAddress: string;
    deliveryPreference: string;
    paymentMethod: PaymentMethod;
    couponCode?: string;
    simulateFailure?: boolean;
  }) => {
    if (state.cart.length === 0) {
      return { ok: false, error: 'Your shopping bag is empty.' };
    }

    // Validate stock before checkout
    for (const item of state.cart) {
      const prod = state.products.find((p) => p.id === item.productId);
      if (!prod || prod.availableSqFt < item.quantitySqFt) {
        return {
          ok: false,
          error: `Insufficient stock for ${prod?.name || 'selected granite'}. Available: ${prod?.availableSqFt ?? 0} sq.ft.`,
        };
      }
    }

    if (simulateFailure) {
      return {
        ok: false,
        error: `${paymentMethod} gateway declined transaction (Bank timeout). No amount was debited — please retry.`,
      };
    }

    // Group cart items by store so each store gets its own clean order
    const byStore = new Map<string, CartItem[]>();
    for (const item of state.cart) {
      const prod = state.products.find((p) => p.id === item.productId)!;
      const list = byStore.get(prod.storeId) || [];
      list.push(item);
      byStore.set(prod.storeId, list);
    }

    const totalCartSubtotal = state.cart.reduce((acc, item) => {
      const p = state.products.find((pr) => pr.id === item.productId);
      return acc + (p ? p.pricePerSqFt * item.quantitySqFt : 0);
    }, 0);

    const matchedCoupon = couponCode
      ? state.coupons.find(
          (c) => c.active && c.code.toUpperCase() === couponCode.trim().toUpperCase() && totalCartSubtotal >= c.minSubtotal
        )
      : undefined;

    const totalDiscount = matchedCoupon
      ? matchedCoupon.type === 'percent'
        ? Math.round((totalCartSubtotal * matchedCoupon.value) / 100)
        : matchedCoupon.value
      : 0;

    const createdOrders: Order[] = [];
    const newMovements: StockMovement[] = [];
    const newNotifications: AppNotification[] = [];
    const timestamp = nowFormatted();
    const estDate = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);

    let storeIdx = 0;
    byStore.forEach((items, storeId) => {
      storeIdx += 1;
      const store = state.stores.find((s) => s.id === storeId)!;
      const orderItems = items.map((ci) => {
        const p = state.products.find((pr) => pr.id === ci.productId)!;
        return {
          productId: p.id,
          productName: p.name,
          sku: p.sku,
          storeId: store.id,
          storeName: store.name,
          quantitySqFt: ci.quantitySqFt,
          pricePerSqFt: p.pricePerSqFt,
          finish: p.finish,
          thicknessMm: p.thicknessMm,
          imageUrl: p.imageUrl,
        };
      });

      const subtotal = orderItems.reduce((s, it) => s + it.pricePerSqFt * it.quantitySqFt, 0);
      const proportion = totalCartSubtotal > 0 ? subtotal / totalCartSubtotal : 0;
      const discount = Math.round(totalDiscount * proportion);
      const deliveryCharge = subtotal >= 75000 ? 0 : 2400;
      const totalAmount = Math.max(0, subtotal - discount + deliveryCharge);
      const orderNum = `SC-2026-${Math.floor(8850 + Math.random() * 1100 + storeIdx)}`;
      const orderId = `ord-${Date.now()}-${storeIdx}`;
      const txnId = `TXN-${paymentMethod.slice(0, 3).toUpperCase()}-${Math.floor(10000000 + Math.random() * 89999999)}`;

      const order: Order = {
        id: orderId,
        orderNumber: orderNum,
        customerId: state.customer.id,
        customerName: state.customer.name,
        customerPhone: state.customer.phone,
        customerEmail: state.customer.email,
        storeId: store.id,
        storeName: store.name,
        items: orderItems,
        subtotal,
        discount,
        couponCode: matchedCoupon?.code,
        deliveryCharge,
        totalAmount,
        deliveryAddress,
        deliveryPreference,
        status: 'Payment Confirmed',
        paymentMethod,
        paymentStatus: 'Successful',
        transactionId: txnId,
        createdAt: timestamp,
        estimatedDelivery: estDate,
        timeline: [
          { status: 'Order Placed', timestamp, note: 'Order placed online' },
          {
            status: 'Payment Confirmed',
            timestamp,
            note: `${paymentMethod} payment ₹${totalAmount.toLocaleString('en-IN')} verified (${txnId})`,
          },
        ],
      };

      createdOrders.push(order);

      orderItems.forEach((it) => {
        newMovements.push({
          id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: it.productId,
          storeId: store.id,
          type: 'Reserved',
          quantitySqFt: it.quantitySqFt,
          note: `Reserved for Order #${orderNum} (${state.customer.name})`,
          timestamp,
          performedBy: 'Checkout System',
        });
      });

      newNotifications.push(
        {
          id: `notif-cust-${Date.now()}-${storeIdx}`,
          audience: 'customer',
          title: `Order Placed · ${orderNum}`,
          message: `${store.name} received your order for ₹${totalAmount.toLocaleString('en-IN')}. Payment confirmed.`,
          category: 'order',
          read: false,
          timestamp,
        },
        {
          id: `notif-store-${Date.now()}-${storeIdx}`,
          audience: 'store',
          storeId: store.id,
          title: `New Order Received · ${orderNum}`,
          message: `${state.customer.name} ordered ${orderItems.reduce((a, b) => a + b.quantitySqFt, 0)} sq.ft (₹${totalAmount.toLocaleString('en-IN')} paid).`,
          category: 'order',
          read: false,
          timestamp,
        }
      );
    });

    setState((prev) => {
      const updatedProducts = prev.products.map((p) => {
        const bought = prev.cart.find((c) => c.productId === p.id);
        if (!bought) return p;
        const nextAvail = Math.max(0, p.availableSqFt - bought.quantitySqFt);
        if (nextAvail <= p.lowStockThreshold) {
          newNotifications.push({
            id: `notif-low-${p.id}-${Date.now()}`,
            audience: 'store',
            storeId: p.storeId,
            title: nextAvail === 0 ? `Out of Stock · ${p.name}` : `Low Stock Alert · ${p.name}`,
            message: `${p.name} (${p.sku}) now has ${nextAvail} sq.ft remaining.`,
            category: 'stock',
            read: false,
            timestamp,
          });
        }
        return {
          ...p,
          availableSqFt: nextAvail,
          reservedSqFt: p.reservedSqFt + bought.quantitySqFt,
        };
      });

      return {
        ...prev,
        products: updatedProducts,
        orders: [...createdOrders, ...prev.orders],
        stockMovements: [...newMovements, ...prev.stockMovements],
        notifications: [...newNotifications, ...prev.notifications],
        cart: [],
      };
    });

    return { ok: true, orders: createdOrders };
  };

  const submitSupportTicket = (ticket: { subject: string; message: string; orderNumber?: string }) => {
    setState((prev) => ({
      ...prev,
      tickets: [
        {
          id: `tkt-${Date.now()}`,
          customerName: prev.customer.name,
          orderNumber: ticket.orderNumber,
          subject: ticket.subject,
          message: ticket.message,
          status: 'Open',
          createdAt: nowFormatted(),
        },
        ...prev.tickets,
      ],
      notifications: [
        {
          id: `notif-tkt-${Date.now()}`,
          audience: 'admin',
          title: 'New Customer Support Ticket',
          message: `${prev.customer.name}: ${ticket.subject}`,
          category: 'system',
          read: false,
          timestamp: nowFormatted(),
        },
        ...prev.notifications,
      ],
    }));
  };

  const registerStore = (
    storeInput: Omit<Store, 'id' | 'status' | 'verified' | 'rating' | 'joinedDate' | 'totalRevenue' | 'commissionRate'>
  ): Store => {
    const newBranch: Store = {
      ...storeInput,
      id: `branch-${Date.now()}`,
      branchCode: storeInput.branchCode || `SC-BR-${Math.floor(10 + Math.random() * 89)}`,
      status: 'Active',
      verified: true,
      rating: 4.8,
      joinedDate: new Date().toISOString().slice(0, 10),
      totalRevenue: 0,
      commissionRate: 0,
    };
    setState((prev) => ({
      ...prev,
      stores: [...prev.stores, newBranch],
      notifications: [
        {
          id: `notif-branch-${Date.now()}`,
          audience: 'admin',
          title: 'New Store Branch Added',
          message: `${newBranch.name} (${newBranch.city}) is now active for staff & customers.`,
          category: 'system',
          read: false,
          timestamp: nowFormatted(),
        },
        ...prev.notifications,
      ],
    }));
    return newBranch;
  };

  const updateStoreProfile = (storeId: string, patch: Partial<Store>) => {
    setState((prev) => ({
      ...prev,
      stores: prev.stores.map((s) => (s.id === storeId ? { ...s, ...patch } : s)),
    }));
  };

  const addProduct = (
    product: Omit<GraniteProduct, 'id' | 'reservedSqFt' | 'soldSqFt' | 'rating' | 'reviewCount'>
  ) => {
    const newProd: GraniteProduct = {
      ...product,
      id: `prod-${Date.now()}`,
      reservedSqFt: 0,
      soldSqFt: 0,
      rating: 4.8,
      reviewCount: 1,
    };
    setState((prev) => ({
      ...prev,
      products: [newProd, ...prev.products],
      stockMovements: [
        {
          id: `mov-${Date.now()}`,
          productId: newProd.id,
          storeId: newProd.storeId,
          type: 'Stock-In',
          quantitySqFt: newProd.availableSqFt,
          note: `Initial onboarding stock for ${newProd.slabBatchCode}`,
          timestamp: nowFormatted(),
          performedBy: 'Store Manager',
        },
        ...prev.stockMovements,
      ],
    }));
  };

  const updateProduct = (productId: string, patch: Partial<GraniteProduct>) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === productId ? { ...p, ...patch } : p)),
    }));
  };

  const deleteProduct = (productId: string) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== productId),
      cart: prev.cart.filter((c) => c.productId !== productId),
    }));
  };

  const addCategory = (name: string, description: string) => {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    setState((prev) => ({
      ...prev,
      categories: [
        ...prev.categories,
        { id: `cat-${Date.now()}`, name, slug, description, active: true },
      ],
    }));
  };

  const adjustStock = ({
    productId,
    type,
    quantitySqFt,
    note,
    performedBy,
  }: {
    productId: string;
    type: 'Stock-In' | 'Stock-Out' | 'Adjustment';
    quantitySqFt: number;
    note: string;
    performedBy: string;
  }) => {
    setState((prev) => {
      const prod = prev.products.find((p) => p.id === productId);
      if (!prod) return prev;

      const delta = type === 'Stock-Out' ? -Math.abs(quantitySqFt) : quantitySqFt;
      const nextAvail = Math.max(0, prod.availableSqFt + delta);

      const newMov: StockMovement = {
        id: `mov-${Date.now()}`,
        productId,
        storeId: prod.storeId,
        type,
        quantitySqFt: Math.abs(quantitySqFt),
        note,
        timestamp: nowFormatted(),
        performedBy,
      };

      const extraNotifs: AppNotification[] = [];
      if (nextAvail <= prod.lowStockThreshold) {
        extraNotifs.push({
          id: `notif-stk-${Date.now()}`,
          audience: 'store',
          storeId: prod.storeId,
          title: nextAvail === 0 ? `Out of Stock · ${prod.name}` : `Low Stock Alert · ${prod.name}`,
          message: `Available stock updated to ${nextAvail} sq.ft.`,
          category: 'stock',
          read: false,
          timestamp: nowFormatted(),
        });
      }

      return {
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId ? { ...p, availableSqFt: nextAvail } : p
        ),
        stockMovements: [newMov, ...prev.stockMovements],
        notifications: [...extraNotifs, ...prev.notifications],
      };
    });
  };

  const updateOrderStatus = (orderId: string, newStatus: OrderStatus, note?: string) => {
    const ts = nowFormatted();
    setState((prev) => {
      const order = prev.orders.find((o) => o.id === orderId);
      if (!order) return prev;

      let updatedProducts = prev.products;
      const extraMovements: StockMovement[] = [];
      let paymentStatus = order.paymentStatus;

      if (newStatus === 'Cancelled' && order.status !== 'Cancelled') {
        paymentStatus = order.paymentStatus === 'Successful' ? 'Refund Initiated' : order.paymentStatus;
        updatedProducts = prev.products.map((p) => {
          const item = order.items.find((it) => it.productId === p.id);
          if (!item) return p;
          extraMovements.push({
            id: `mov-rel-${Date.now()}-${p.id}`,
            productId: p.id,
            storeId: order.storeId,
            type: 'Released',
            quantitySqFt: item.quantitySqFt,
            note: `Released reserved stock from cancelled Order #${order.orderNumber}`,
            timestamp: ts,
            performedBy: 'Store Manager',
          });
          return {
            ...p,
            availableSqFt: p.availableSqFt + item.quantitySqFt,
            reservedSqFt: Math.max(0, p.reservedSqFt - item.quantitySqFt),
          };
        });
      }

      if (newStatus === 'Delivered' && order.status !== 'Delivered') {
        updatedProducts = prev.products.map((p) => {
          const item = order.items.find((it) => it.productId === p.id);
          if (!item) return p;
          return {
            ...p,
            reservedSqFt: Math.max(0, p.reservedSqFt - item.quantitySqFt),
            soldSqFt: p.soldSqFt + item.quantitySqFt,
          };
        });
      }

      const custNotif: AppNotification = {
        id: `notif-ord-${Date.now()}`,
        audience: 'customer',
        title: `${newStatus} · ${order.orderNumber}`,
        message: note || `Order status updated to ${newStatus} by ${order.storeName}.`,
        category: newStatus === 'Cancelled' ? 'payment' : 'order',
        read: false,
        timestamp: ts,
      };

      return {
        ...prev,
        products: updatedProducts,
        stockMovements: [...extraMovements, ...prev.stockMovements],
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: newStatus,
                paymentStatus,
                timeline: [
                  ...o.timeline,
                  { status: newStatus, timestamp: ts, note: note || `Updated to ${newStatus}` },
                ],
              }
            : o
        ),
        notifications: [custNotif, ...prev.notifications],
      };
    });
  };

  const createDispatch = ({
    orderId,
    dispatchedSqFt,
    vehicleNumber,
    transporterName,
    driverPhone,
    assignedDriver,
  }: {
    orderId: string;
    dispatchedSqFt: number;
    vehicleNumber: string;
    transporterName: string;
    driverPhone: string;
    assignedDriver: string;
  }) => {
    const ts = nowFormatted();
    setState((prev) => {
      const order = prev.orders.find((o) => o.id === orderId);
      if (!order) return prev;
      const totalOrdered = order.items.reduce((s, it) => s + it.quantitySqFt, 0);
      const remaining = Math.max(0, totalOrdered - dispatchedSqFt);
      const trackingRef = `TRK-${Math.floor(10000 + Math.random() * 89999)}`;
      const dispatchRec = {
        id: `disp-${Date.now()}`,
        orderId,
        storeId: order.storeId,
        dispatchedSqFt,
        remainingSqFt: remaining,
        dispatchDate: ts.slice(0, 10),
        vehicleNumber,
        transporterName,
        trackingRef,
        driverPhone,
        status: remaining === 0 ? ('Full Dispatch' as const) : ('Partial Dispatch' as const),
      };
      const deliveryRec = {
        id: `del-${Date.now()}`,
        orderId,
        storeId: order.storeId,
        customerName: order.customerName,
        deliveryAddress: order.deliveryAddress,
        deliveryPhone: order.customerPhone,
        deliveryCharge: order.deliveryCharge,
        estimatedDate: order.estimatedDelivery,
        assignedDriver,
        status: 'Ready for Delivery' as const,
        updatedAt: ts,
      };

      const custNotif: AppNotification = {
        id: `notif-disp-${Date.now()}`,
        audience: 'customer',
        title: `Dispatched · ${order.orderNumber}`,
        message: `${dispatchedSqFt} sq.ft dispatched via ${vehicleNumber} (${trackingRef}).`,
        category: 'dispatch',
        read: false,
        timestamp: ts,
      };

      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'Dispatched',
                dispatch: dispatchRec,
                delivery: deliveryRec,
                timeline: [
                  ...o.timeline,
                  {
                    status: 'Dispatched',
                    timestamp: ts,
                    note: `${dispatchRec.status} (${dispatchedSqFt} sq.ft) via ${transporterName} · ${vehicleNumber}`,
                  },
                ],
              }
            : o
        ),
        notifications: [custNotif, ...prev.notifications],
      };
    });
  };

  const updateDeliveryStatus = (
    orderId: string,
    deliveryStatus: DeliveryStatus,
    proofOfDelivery?: string
  ) => {
    const ts = nowFormatted();
    setState((prev) => {
      const order = prev.orders.find((o) => o.id === orderId);
      if (!order) return prev;

      let nextOrderStatus: OrderStatus = order.status;
      if (deliveryStatus === 'Out for Delivery') nextOrderStatus = 'Out for Delivery';
      if (deliveryStatus === 'Delivered') nextOrderStatus = 'Delivered';

      let updatedProducts = prev.products;
      if (deliveryStatus === 'Delivered' && order.status !== 'Delivered') {
        updatedProducts = prev.products.map((p) => {
          const item = order.items.find((it) => it.productId === p.id);
          if (!item) return p;
          return {
            ...p,
            reservedSqFt: Math.max(0, p.reservedSqFt - item.quantitySqFt),
            soldSqFt: p.soldSqFt + item.quantitySqFt,
          };
        });
      }

      const custNotif: AppNotification = {
        id: `notif-del-${Date.now()}`,
        audience: 'customer',
        title: `${deliveryStatus} · ${order.orderNumber}`,
        message: proofOfDelivery
          ? `Delivery completed: ${proofOfDelivery}`
          : `Delivery status updated to ${deliveryStatus}.`,
        category: 'delivery',
        read: false,
        timestamp: ts,
      };

      return {
        ...prev,
        products: updatedProducts,
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          const baseTimeline =
            nextOrderStatus !== o.status
              ? [
                  ...o.timeline,
                  {
                    status: nextOrderStatus,
                    timestamp: ts,
                    note: proofOfDelivery || `Delivery status: ${deliveryStatus}`,
                  },
                ]
              : o.timeline;
          return {
            ...o,
            status: nextOrderStatus,
            timeline: baseTimeline,
            delivery: o.delivery
              ? {
                  ...o.delivery,
                  status: deliveryStatus,
                  proofOfDelivery: proofOfDelivery || o.delivery.proofOfDelivery,
                  updatedAt: ts,
                }
              : {
                  id: `del-${Date.now()}`,
                  orderId,
                  storeId: o.storeId,
                  customerName: o.customerName,
                  deliveryAddress: o.deliveryAddress,
                  deliveryPhone: o.customerPhone,
                  deliveryCharge: o.deliveryCharge,
                  estimatedDate: o.estimatedDelivery,
                  assignedDriver: 'Fleet Partner',
                  status: deliveryStatus,
                  proofOfDelivery,
                  updatedAt: ts,
                },
          };
        }),
        notifications: [custNotif, ...prev.notifications],
      };
    });
  };

  const setStoreApprovalStatus = (storeId: string, status: Store['status']) => {
    setState((prev) => ({
      ...prev,
      stores: prev.stores.map((s) =>
        s.id === storeId ? { ...s, status, verified: status === 'Active' } : s
      ),
    }));
  };

  const resolveTicket = (ticketId: string, resolutionNote: string) => {
    setState((prev) => ({
      ...prev,
      tickets: prev.tickets.map((t) =>
        t.id === ticketId ? { ...t, status: 'Resolved', resolutionNote } : t
      ),
    }));
  };

  const toggleCoupon = (code: string) => {
    setState((prev) => ({
      ...prev,
      coupons: prev.coupons.map((c) => (c.code === code ? { ...c, active: !c.active } : c)),
    }));
  };

  const addCoupon = (coupon: Coupon) => {
    setState((prev) => ({
      ...prev,
      coupons: [coupon, ...prev.coupons],
    }));
  };

  const setPromoBanner = (promoBanner: string) => {
    setState((prev) => ({ ...prev, promoBanner }));
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const markAllNotificationsRead = (audience: 'customer' | 'store' | 'admin') => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.audience === audience ? { ...n, read: true } : n
      ),
    }));
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(DEFAULT_STATE);
  };

  return (
    <StoreContext.Provider
      value={{
        ...state,
        appMode,
        setAppMode,
        setAppTheme: (appTheme) => setState((prev) => ({ ...prev, appTheme })),
        setActiveStoreId: (activeStoreId) => setState((prev) => ({ ...prev, activeStoreId })),
        previewLaunchProductId,
        setPreviewLaunchProductId,
        updateCustomerProfile,
        addCustomerAddress,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        toggleWishlist,
        toggleCompare,
        savePreviewDesign,
        deletePreviewDesign,
        placeOrder,
        submitSupportTicket,
        registerStore,
        updateStoreProfile,
        addProduct,
        updateProduct,
        deleteProduct,
        addCategory,
        adjustStock,
        updateOrderStatus,
        createDispatch,
        updateDeliveryStatus,
        setStoreApprovalStatus,
        resolveTicket,
        toggleCoupon,
        addCoupon,
        setPromoBanner,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
