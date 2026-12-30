import { useState } from "react";
import { ChevronLeft, Newspaper, RefreshCw } from "lucide-react";
import { useNews } from "@/hooks/useNews";
import { relativeMinutes } from "@/lib/market";
import type { NewsItem } from "@shared/news";

function impactClass(impact: NewsItem["impact"]) {
  if (impact === "صاعد") return "tag-up";
  if (impact === "هابط") return "tag-down";
  return "";
}

export default function News() {
  const { items, loading, reload } = useNews();
  const [open, setOpen] = useState<NewsItem | null>(null);

  return (
    <div className="page page-news">
      <div className="page-title-row">
        <div>
          <span className="panel-kicker">متابعة السوق</span>
          <h1>أخبار الذهب</h1>
        </div>
        <button className="icon-button" onClick={() => void reload()} disabled={loading} aria-label="تحديث الأخبار">
          <RefreshCw size={16} className={loading ? "is-spinning" : ""} />
        </button>
      </div>

      {loading && items.length === 0 ? (
        <div className="skeleton-list" aria-hidden="true">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="skeleton-row">
              <span className="skeleton skeleton-icon" />
              <div className="skeleton-body">
                <span className="skeleton skeleton-line skeleton-short" />
                <span className="skeleton skeleton-line skeleton-long" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <Newspaper size={28} />
          <p>لا توجد أخبار متاحة حاليًا</p>
        </div>
      ) : (
        <article className="news-list news-list-full">
          {items.map((item) => (
            <button key={item.id} className="news-card" onClick={() => setOpen(item)}>
              <div className="news-card-head">
                <span className={`news-tag ${impactClass(item.impact)}`}>{item.tag}</span>
                <span className="news-time">{relativeMinutes(Date.now() - item.offsetMinutes * 60000)}</span>
              </div>
              <h2>{item.title}</h2>
              <p>{item.summary}</p>
              <div className="news-card-foot">
                <span>{item.source}</span>
                <ChevronLeft size={15} />
              </div>
            </button>
          ))}
        </article>
      )}

      {open && (
        <div className="sheet-backdrop" onClick={() => setOpen(null)} role="presentation">
          <div className="sheet" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <div className="sheet-grab" />
            <div className="sheet-head">
              <div>
                <span className={`news-tag ${impactClass(open.impact)}`}>{open.tag}</span>
                <h2 className="sheet-title">{open.title}</h2>
              </div>
              <button className="icon-button" onClick={() => setOpen(null)} aria-label="إغلاق">
                <ChevronLeft size={18} />
              </button>
            </div>
            <div className="sheet-body">
              <p>{open.summary}</p>
              <ul className="sheet-points">
                <li>التأثير المتوقع: {open.impact ?? "محايد"}</li>
                <li>المصدر: {open.source}</li>
                <li>نُشرت قبل {relativeMinutes(Date.now() - open.offsetMinutes * 60000)}</li>
              </ul>
            </div>
            <div className="sheet-foot">
              <button className="primary-button" onClick={() => setOpen(null)}>أغلق</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
