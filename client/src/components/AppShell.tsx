import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import {
  BellRing,
  Calculator,
  Coins,
  Home,
  MoreHorizontal,
  Newspaper,
  RefreshCw,
} from "lucide-react";
import { useMarket } from "@/contexts/MarketContext";
import { relativeMinutes } from "@/lib/market";

type Tab = {
  href: string;
  label: string;
  icon: typeof Home;
};

const TABS: Tab[] = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/prices", label: "الأسعار", icon: Coins },
  { href: "/calculator", label: "الحاسبة", icon: Calculator },
  { href: "/news", label: "الأخبار", icon: Newspaper },
  { href: "/more", label: "المزيد", icon: MoreHorizontal },
];

function SourceStatus() {
  const { data } = useMarket();
  const live = data.source === "live" || data.source === "global-screen";
  const label = live ? "متصل بالمصدر" : "وضع المعاينة";
  return (
    <span className={`source-pill ${live ? "source-pill-live" : "source-pill-demo"}`}>
      <span className="source-dot" />
      {label}
    </span>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { refreshing, refresh, lastSyncedAt, data, alerts } = useMarket();
  const [path] = useLocation();
  const alertBadge = alerts.some((alert) => alert.triggeredAt !== null);

  return (
    <div className="app-viewport">
      <div className="app-frame">
        <header className="app-header">
          <div className="app-header-row">
            <Link href="/" className="brand" aria-label="عبدالله عباس — الرئيسية">
              <span className="brand-mark">
                <span>ع</span>
              </span>
              <span className="brand-copy">
                <strong>عبدالله عباس</strong>
                <small>أسعار السوق</small>
              </span>
            </Link>
            <div className="app-header-actions">
              <SourceStatus />
              <button
                className={`icon-button ${refreshing ? "is-spinning" : ""}`}
                onClick={() => void refresh()}
                disabled={refreshing}
                aria-label="تحديث الأسعار"
                title="تحديث الأسعار"
              >
                <RefreshCw size={16} />
              </button>
              <Link href="/more" className={`icon-button ${alertBadge ? "has-badge" : ""}`} aria-label="التنبيهات">
                <BellRing size={16} />
              </Link>
            </div>
          </div>
          <div className="app-header-sub">
            <span>آخر تحديث {relativeMinutes(lastSyncedAt)} · {data.gold[0] ? data.gold[0].label : "الذهب"} {data.gold[0]?.buy.toFixed(0)} ج.م</span>
          </div>
        </header>

        <main className="app-content">{children}</main>

        <nav className="tab-bar" aria-label="التنقل الرئيسي">
          {TABS.map((tab) => {
            const active = tab.href === "/" ? path === "/" : path.startsWith(tab.href);
            const Icon = tab.icon;
            return (
              <Link key={tab.href} href={tab.href} className={`tab-item ${active ? "tab-item-active" : ""}`}>
                <span className="tab-icon">
                  <Icon size={20} />
                  {tab.href === "/more" && alertBadge ? <span className="tab-badge" /> : null}
                </span>
                <span className="tab-label">{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
