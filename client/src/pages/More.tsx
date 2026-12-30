import { AlertTriangle, Bell, Coins, Globe2, Info, Layers } from "lucide-react";
import { useMarket } from "@/contexts/MarketContext";
import { isLiveSource } from "@/lib/market";
import Alerts from "./Alerts";

function InfoRow({ icon: Icon, title, value }: { icon: typeof Bell; title: string; value: string }) {
  return (
    <div className="info-row">
      <span className="info-icon"><Icon size={17} /></span>
      <div>
        <strong>{title}</strong>
        <small>{value}</small>
      </div>
    </div>
  );
}

export default function More() {
  const { data, lastSyncedAt, refresh, refreshing } = useMarket();
  const live = isLiveSource(data);

  return (
    <div className="page page-more">
      <div className="page-title-row">
        <div>
          <span className="panel-kicker">مركز التحكم</span>
          <h1>المزيد</h1>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <span className="panel-kicker">البيانات</span>
            <h2>حالة المصدر</h2>
          </div>
          <Globe2 className="panel-icon" size={20} />
        </div>
        <div className="info-list">
          <InfoRow
            icon={live ? Coins : AlertTriangle}
            title={live ? "متصل بالمصدر المباشر" : "وضع المعاينة"}
            value={data.sourceLabel}
          />
          <InfoRow icon={Layers} title="آخر تحديث" value={new Date(lastSyncedAt).toLocaleTimeString("ar-EG-u-nu-latn")} />
          <InfoRow icon={Info} title="تحديث الأسعار" value={refreshing ? "جارِ التحديث…" : "اضغط للتحديث"} />
        </div>
        <button className="ghost-button ghost-wide" onClick={() => void refresh()} disabled={refreshing}>
          تحديث الآن
        </button>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <span className="panel-kicker">التنبيهات</span>
            <h2>إدارة التنبيهات</h2>
          </div>
          <Bell className="panel-icon" size={20} />
        </div>
        <p className="panel-note">
          اصنع تنبيهًا سعريًا لأي نوع ذهب، وإدارة التنبيهات وإعدادات التحديث التلقائي من هنا.
        </p>
      </section>
      <Alerts compact />

      <p className="disclaimer">
        الأسعار المعروضة استرشادية وللإبلاغ فقط، وقد تختلف بين التاجر والمكان. لا يُعد هذا التطبيق نصيحة مالية.
      </p>
    </div>
  );
}
