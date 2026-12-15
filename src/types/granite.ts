export type AppPlatformMode =
  | 'customer-web'
  | 'customer-mobile'
  | 'store-web'
  | 'store-mobile'
  | 'admin-web';

export type AppThemeId =
  | 'bronze'
  | 'emerald'
  | 'sapphire'
  | 'terracotta'
  | 'amethyst'
  | 'ocean'
  | 'noir';

export type GraniteFinish = 'Polished' | 'Honed' | 'Leather' | 'Flamed' | 'Brushed';

export type GraniteOrigin = 'Indian' | 'Imported';

export type GraniteColorFamily = 'White' | 'Black' | 'Grey' | 'Red' | 'Brown' | 'Green' | 'Gold';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  active: boolean;
}

export interface Store {
  id: string;
  branchCode?: string;
  isMainBranch?: boolean;
  name: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  gstNumber: string;
  status: 'Active' | 'Inactive';
  verified: boolean;
  rating: number;
  joinedDate: string;
  totalRevenue: number;
  commissionRate: number;
  description: string;
}

export interface StoneProceduralConfig {
  baseColor: string;
  secondaryColor: string;
  accentColor: string;
  veinStyle: 'speckled' | 'flowing' | 'crystalline' | 'flecked' | 'banded';
}

export interface GraniteProduct {
  id: string;
  sku: string;
  storeId: string;
  name: string;
  description: string;
  category: string;
  origin: GraniteOrigin;
  colorFamily: GraniteColorFamily;
  pattern: string;
  finish: GraniteFinish;
  thicknessMm: number;
  dimensions: string;
  pricePerSqFt: number;
  availableSqFt: number;
  reservedSqFt: number;
  soldSqFt: number;
  lowStockThreshold: number;
  active: boolean;
  featured: boolean;
  tags: string[];
  imageUrl?: string;
  procedural: StoneProceduralConfig;
  rating: number;
  reviewCount: number;
  slabBatchCode: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  storeId: string;
  type: 'Stock-In' | 'Stock-Out' | 'Reserved' | 'Adjustment' | 'Released';
  quantitySqFt: number;
  note: string;
  timestamp: string;
  performedBy: string;
}

export type OrderStatus =
  | 'Order Placed'
  | 'Payment Confirmed'
  | 'Order Confirmed by Store'
  | 'Processing'
  | 'Ready for Dispatch'
  | 'Dispatched'
  | 'In Transit'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'UPI' | 'Debit Card' | 'Credit Card' | 'Net Banking';

export type PaymentStatus = 'Pending' | 'Successful' | 'Failed' | 'Refund Initiated' | 'Refunded';

export type DeliveryStatus =
  | 'Delivery Pending'
  | 'Ready for Delivery'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Delivery Failed';

export interface OrderItem {
  productId: string;
  productName: string;
  sku: string;
  storeId: string;
  storeName: string;
  quantitySqFt: number;
  pricePerSqFt: number;
  finish: GraniteFinish;
  thicknessMm: number;
  imageUrl?: string;
}

export interface OrderTimelineEvent {
  status: OrderStatus;
  timestamp: string;
  note: string;
}

export interface DispatchRecord {
  id: string;
  orderId: string;
  storeId: string;
  dispatchedSqFt: number;
  remainingSqFt: number;
  dispatchDate: string;
  vehicleNumber: string;
  transporterName: string;
  trackingRef: string;
  driverPhone: string;
  status: 'Partial Dispatch' | 'Full Dispatch';
}

export interface DeliveryRecord {
  id: string;
  orderId: string;
  storeId: string;
  customerName: string;
  deliveryAddress: string;
  deliveryPhone: string;
  deliveryCharge: number;
  estimatedDate: string;
  assignedDriver: string;
  status: DeliveryStatus;
  proofOfDelivery?: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  storeId: string;
  storeName: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  deliveryCharge: number;
  totalAmount: number;
  deliveryAddress: string;
  deliveryPreference: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  transactionId: string;
  createdAt: string;
  estimatedDelivery: string;
  timeline: OrderTimelineEvent[];
  dispatch?: DispatchRecord;
  delivery?: DeliveryRecord;
}

export type PreviewEnvironment =
  | 'Living Room'
  | 'Hall'
  | 'Bedroom'
  | 'Kitchen'
  | 'Bathroom'
  | 'Staircase'
  | 'Office'
  | 'Commercial Shop'
  | 'Showroom'
  | 'Custom Space';

export type PreviewSurface =
  | 'Floor'
  | 'Kitchen Countertop'
  | 'Kitchen Wall'
  | 'Bathroom Wall'
  | 'Bathroom Floor'
  | 'Staircase'
  | 'Selected Wall Areas'
  | 'Customizable Surfaces';

export interface SavedPreview {
  id: string;
  title: string;
  environment: PreviewEnvironment;
  surface: PreviewSurface;
  productId: string;
  productName: string;
  comparedProductId?: string;
  lighting: 'Daylight' | 'Warm Evening' | 'Gallery Spot';
  groutVisible: boolean;
  slabScale: number;
  createdAt: string;
  thumbnailDataUrl?: string;
}

export interface CustomerAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  otpVerified: boolean;
  addresses: CustomerAddress[];
}

export interface AppNotification {
  id: string;
  audience: 'customer' | 'store' | 'admin';
  storeId?: string;
  title: string;
  message: string;
  category: 'order' | 'payment' | 'stock' | 'dispatch' | 'delivery' | 'promo' | 'system';
  read: boolean;
  timestamp: string;
}

export interface Coupon {
  code: string;
  description: string;
  type: 'percent' | 'flat';
  value: number;
  minSubtotal: number;
  active: boolean;
}

export interface SupportTicket {
  id: string;
  customerName: string;
  orderNumber?: string;
  subject: string;
  message: string;
  status: 'Open' | 'In Review' | 'Resolved';
  createdAt: string;
  resolutionNote?: string;
}

export interface CartItem {
  productId: string;
  quantitySqFt: number;
}
