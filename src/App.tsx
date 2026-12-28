import React, { useState } from 'react';
import { Monitor, ShoppingBag, Smartphone, ShieldCheck, Store } from 'lucide-react';
import { StoreProvider, useStore } from './context/StoreContext';
import { CustomerTab, CustomerWebApp } from './components/customer/CustomerWebApp';
import { CustomerMobileApp } from './components/customer/CustomerMobileApp';
import { StoreWebApp } from './components/store/StoreWebApp';
import { StoreMobileApp } from './components/store/StoreMobileApp';
import { AdminWebApp } from './components/admin/AdminWebApp';
import { ThemeColorPicker } from './components/common/ThemeColorPicker';
import { DesktopMonitorFrame } from './components/common/DesktopMonitorFrame';
import { DeveloperContact } from './components/common/DeveloperContact';
import { BRAND_LOGO_IMAGE } from './data/seedData';
import { AppPlatformMode } from './types/granite';

const PlatformShell: React.FC = () => {
  const { appMode, setAppMode, cart, orders } = useStore();
  const [customerTab, setCustomerTab] = useState<CustomerTab>('shop');
  const [cartOpen, setCartOpen] = useState(false);

  const activeOrdersCount = orders.filter(
    (o) => o.status !== 'Delivered' && o.status !== 'Cancelled'
  ).length;

  const platformApps: {
    id: AppPlatformMode;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'customer-web', label: 'Customer Website', shortLabel: 'Website', icon: Monitor },
    { id: 'customer-mobile', label: 'Customer Mobile App', shortLabel: 'Customer App', icon: Smartphone },
    { id: 'store-web', label: 'Store Staff Portal', shortLabel: 'Staff Web', icon: Store },
    { id: 'store-mobile', label: 'Store Staff App', shortLabel: 'Staff App', icon: Smartphone },
    { id: 'admin-web', label: 'Owner Console', shortLabel: 'Owner', icon: ShieldCheck },
  ];

  const handlePrimaryAction = () => {
    if (appMode === 'customer-web') {
      setCartOpen(true);
    } else if (appMode === 'customer-mobile') {
      setAppMode('customer-web');
      setCustomerTab('preview');
    } else {
      setAppMode('customer-web');
      setCustomerTab('shop');
    }
  };

  const isMobileAppMode = appMode === 'customer-mobile' || appMode === 'store-mobile';

  return (
    <div
      className={`flex flex-col bg-[var(--sc-bg)] text-[var(--sc-ink)] transition-colors duration-200 ${
        isMobileAppMode
          ? 'h-[100dvh] overflow-hidden md:h-auto md:min-h-screen md:overflow-visible'
          : 'min-h-screen'
      }`}
    >
      {/* Slim Architectural Platform & Theme Bar */}
      <div className="bg-[var(--sc-topbar)] text-stone-300 border-b border-white/10 px-4 sm:px-8 no-print shrink-0">
        <div className="max-w-7xl mx-auto h-9 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-5 sm:gap-7 h-full">
            {platformApps.map((app) => {
              const Icon = app.icon;
              const active = appMode === app.id;
              return (
                <button
                  key={app.id}
                  onClick={() => setAppMode(app.id)}
                  className={`h-full inline-flex items-center gap-1.5 text-[11px] font-medium tracking-wide border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[var(--sc-accent-light)] text-white'
                      : 'border-transparent text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span className="hidden sm:inline">{app.label}</span>
                  <span className="sm:hidden">{app.shortLabel}</span>
                </button>
              );
            })}
          </div>
          <ThemeColorPicker variant="topbar" />
        </div>
      </div>

      {/* Website Views Framed in Desktop Monitor with Black Stand / Mobile Views in Android Frame */}
      {isMobileAppMode ? (
        <>
          {/* Strict 3-Zone Main Top Navigation Bar */}
          <header className="bg-[var(--sc-surface)]/95 backdrop-blur-md border-b border-[var(--sc-border)] px-4 sm:px-8 h-[68px] sm:h-[78px] flex items-center justify-between gap-6 sticky top-0 z-40 no-print shrink-0">
            {/* Zone 1: Prominent Granite Zone Logo + Wordmark */}
            <button
              onClick={() => {
                setAppMode('customer-web');
                setCustomerTab('shop');
              }}
              className="flex items-center gap-3 shrink-0 text-left"
            >
              <img
                src={BRAND_LOGO_IMAGE}
                alt="Granite Zone Logo"
                className="w-12 h-12 sm:w-[58px] sm:h-[58px] rounded-xl object-cover shadow-md ring-1 ring-black/15 shrink-0"
              />
              <div>
                <span className="font-editorial text-xl sm:text-[26px] font-semibold tracking-tight text-[var(--sc-ink)] leading-none block whitespace-nowrap">
                  Granite Zone
                </span>
                <span className="text-[9px] sm:text-[10px] font-semibold tracking-[0.16em] uppercase text-[var(--sc-accent)] block mt-1 whitespace-nowrap">
                  Premium Granite &amp; Stone
                </span>
              </div>
            </button>

            {/* Zone 2: 4–5 Single-Line Navigation Links */}
            <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[var(--sc-ink-muted)]">
              <button
                onClick={() => setAppMode('customer-web')}
                className="hover:text-[var(--sc-ink)] transition-colors whitespace-nowrap shrink-0"
              >
                Collections
              </button>
              <button
                onClick={() => {
                  setAppMode('customer-web');
                  setCustomerTab('preview');
                }}
                className="hover:text-[var(--sc-ink)] transition-colors whitespace-nowrap shrink-0"
              >
                Room Studio
              </button>
              <button
                onClick={() => setAppMode('customer-mobile')}
                className={`py-1 border-b transition-colors whitespace-nowrap shrink-0 ${
                  appMode === 'customer-mobile'
                    ? 'border-[var(--sc-accent)] text-[var(--sc-ink)] font-semibold'
                    : 'border-transparent hover:text-[var(--sc-ink)]'
                }`}
              >
                Customer App
              </button>
              <button
                onClick={() => setAppMode('store-web')}
                className="hover:text-[var(--sc-ink)] transition-colors whitespace-nowrap shrink-0"
              >
                Staff Portal
              </button>
              <button
                onClick={() => setAppMode('admin-web')}
                className="hover:text-[var(--sc-ink)] transition-colors whitespace-nowrap shrink-0"
              >
                Owner Console
              </button>
            </nav>

            {/* Zone 3: Single Primary Action */}
            <div className="shrink-0">
              <button
                onClick={handlePrimaryAction}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg hover:bg-[var(--sc-primary-hover)] transition-colors whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[var(--sc-accent-light)]" />
                <span className="tabular-nums">
                  {appMode === 'store-mobile' ? `Live Orders (${activeOrdersCount})` : 'Open Storefront'}
                </span>
              </button>
            </div>
          </header>

          <main className="flex-1 min-h-0 overflow-hidden md:overflow-visible md:flex md:flex-col">
            {appMode === 'customer-mobile' && <CustomerMobileApp />}
            {appMode === 'store-mobile' && <StoreMobileApp />}
          </main>
        </>
      ) : (
        <DesktopMonitorFrame>
          {/* Strict 3-Zone Main Top Navigation Bar */}
          <header className="bg-[var(--sc-surface)]/95 backdrop-blur-md border-b border-[var(--sc-border)] px-4 sm:px-8 h-[68px] sm:h-[78px] flex items-center justify-between gap-6 sticky top-0 z-40 no-print shrink-0">
            {/* Zone 1: Prominent Granite Zone Logo + Wordmark */}
            <button
              onClick={() => {
                setAppMode('customer-web');
                setCustomerTab('shop');
              }}
              className="flex items-center gap-3 shrink-0 text-left"
            >
              <img
                src={BRAND_LOGO_IMAGE}
                alt="Granite Zone Logo"
                className="w-12 h-12 sm:w-[58px] sm:h-[58px] rounded-xl object-cover shadow-md ring-1 ring-black/15 shrink-0"
              />
              <div>
                <span className="font-editorial text-xl sm:text-[26px] font-semibold tracking-tight text-[var(--sc-ink)] leading-none block whitespace-nowrap">
                  Granite Zone
                </span>
                <span className="text-[9px] sm:text-[10px] font-semibold tracking-[0.16em] uppercase text-[var(--sc-accent)] block mt-1 whitespace-nowrap">
                  Premium Granite &amp; Stone
                </span>
              </div>
            </button>

            {/* Zone 2: 4–5 Single-Line Navigation Links */}
            <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[var(--sc-ink-muted)]">
              {appMode === 'customer-web' ? (
                <>
                  {(
                    [
                      ['shop', 'Collections'],
                      ['stores', 'Branches'],
                      ['preview', 'Room Preview'],
                      ['orders', 'Orders'],
                      ['profile', 'Account'],
                    ] as const
                  ).map(([tabKey, label]) => (
                    <button
                      key={tabKey}
                      onClick={() => setCustomerTab(tabKey)}
                      className={`py-1 border-b transition-colors whitespace-nowrap shrink-0 ${
                        customerTab === tabKey
                          ? 'border-[var(--sc-accent)] text-[var(--sc-ink)] font-semibold'
                          : 'border-transparent hover:text-[var(--sc-ink)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </>
              ) : (
                <>
                  <button
                    onClick={() => setAppMode('customer-web')}
                    className="hover:text-[var(--sc-ink)] transition-colors whitespace-nowrap shrink-0"
                  >
                    Collections
                  </button>
                  <button
                    onClick={() => {
                      setAppMode('customer-web');
                      setCustomerTab('preview');
                    }}
                    className="hover:text-[var(--sc-ink)] transition-colors whitespace-nowrap shrink-0"
                  >
                    Room Studio
                  </button>
                  <button
                    onClick={() => setAppMode('customer-mobile')}
                    className="py-1 border-b border-transparent hover:text-[var(--sc-ink)] transition-colors whitespace-nowrap shrink-0"
                  >
                    Customer App
                  </button>
                  <button
                    onClick={() => setAppMode('store-web')}
                    className={`py-1 border-b transition-colors whitespace-nowrap shrink-0 ${
                      appMode === 'store-web'
                        ? 'border-[var(--sc-accent)] text-[var(--sc-ink)] font-semibold'
                        : 'border-transparent hover:text-[var(--sc-ink)]'
                    }`}
                  >
                    Staff Portal
                  </button>
                  <button
                    onClick={() => setAppMode('admin-web')}
                    className={`py-1 border-b transition-colors whitespace-nowrap shrink-0 ${
                      appMode === 'admin-web'
                        ? 'border-[var(--sc-accent)] text-[var(--sc-ink)] font-semibold'
                        : 'border-transparent hover:text-[var(--sc-ink)]'
                    }`}
                  >
                    Owner Console
                  </button>
                </>
              )}
            </nav>

            {/* Zone 3: Single Primary Action */}
            <div className="shrink-0">
              <button
                onClick={handlePrimaryAction}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[var(--sc-primary)] text-[var(--sc-primary-fg)] rounded-lg hover:bg-[var(--sc-primary-hover)] transition-colors whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[var(--sc-accent-light)]" />
                <span className="tabular-nums">
                  {appMode === 'customer-web'
                    ? `Bag (${cart.length})`
                    : appMode === 'store-web'
                    ? `Live Orders (${activeOrdersCount})`
                    : 'Open Storefront'}
                </span>
              </button>
            </div>
          </header>

          {/* Mobile Nav Strip for Customer Web on <md screens */}
          {appMode === 'customer-web' && (
            <div className="md:hidden bg-[var(--sc-surface)] border-b border-[var(--sc-border)] px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar no-print shrink-0">
              {(
                [
                  ['shop', 'Collections'],
                  ['stores', 'Branches'],
                  ['preview', 'Room Preview'],
                  ['orders', 'Orders'],
                  ['profile', 'Account'],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  onClick={() => setCustomerTab(tabKey)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 ${
                    customerTab === tabKey
                      ? 'bg-[var(--sc-primary)] text-[var(--sc-primary-fg)]'
                      : 'bg-[var(--sc-surface-muted)] text-[var(--sc-ink-muted)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Active Website Viewport */}
          <main className="flex-1">
            {appMode === 'customer-web' && (
              <CustomerWebApp
                activeTab={customerTab}
                setActiveTab={setCustomerTab}
                cartOpen={cartOpen}
                setCartOpen={setCartOpen}
              />
            )}
            {appMode === 'store-web' && <StoreWebApp />}
            {appMode === 'admin-web' && <AdminWebApp />}
          </main>

          {/* Quiet Editorial Footer */}
          <footer className="border-t border-[var(--sc-border)] bg-[var(--sc-surface)] px-4 sm:px-8 py-6 text-xs text-[var(--sc-ink-muted)] no-print shrink-0">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src={BRAND_LOGO_IMAGE}
                  alt="Granite Zone"
                  className="w-10 h-10 rounded-xl object-cover shadow-sm ring-1 ring-black/10 shrink-0"
                />
                <div>
                  <span className="font-editorial text-base font-semibold text-[var(--sc-ink)] block leading-tight">
                    Granite Zone
                  </span>
                  <span>© 2026 Granite Zone · Premium Granite &amp; Stone · Branches, Staff &amp; Owner Platform</span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-5">
                <button onClick={() => setAppMode('customer-web')} className="hover:text-[var(--sc-ink)]">
                  Customer Website
                </button>
                <button onClick={() => setAppMode('customer-mobile')} className="hover:text-[var(--sc-ink)]">
                  Customer App
                </button>
                <button onClick={() => setAppMode('store-web')} className="hover:text-[var(--sc-ink)]">
                  Staff Portal
                </button>
                <button onClick={() => setAppMode('admin-web')} className="hover:text-[var(--sc-ink)]">
                  Owner Console
                </button>
              </div>
            </div>
          </footer>
        </DesktopMonitorFrame>
      )}

      {/* Common Bottom Contact Bar (outside monitor & phone frames) */}
      <DeveloperContact className={isMobileAppMode ? 'hidden md:block' : ''} />
    </div>
  );
};

export default function App() {
  return (
    <StoreProvider>
      <PlatformShell />
    </StoreProvider>
  );
}
