/*
 * تحديث حي لصفحات الأسعار المبنية على السيرفر (بدون React).
 * يجيب نفس /api/market-prices كل دقيقة (ويتوقف لو التاب مخفي)، ويحدّث:
 *   [data-price="sell"|"buy"|"change"]  → سعر المؤشر الخاص بالصفحة
 *   [data-row-key="bucket:label:sell"]  → خلايا جدول الأسعار
 *   [data-updated]                      → وقت آخر تحديث
 */
(function () {
  "use strict";

  var body = document.body;
  if (!body) return;

  var slugBucket = body.getAttribute("data-bucket");
  var slugRow = body.getAttribute("data-row");
  var INTERVAL_MS = 60000;

  function format(value) {
    return Number(value).toLocaleString("en-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }

  function findRow(payload) {
    var rows = (payload && payload[slugBucket]) || [];
    for (var i = 0; i < rows.length; i += 1) {
      if (rows[i] && rows[i].label === slugRow) return rows[i];
    }
    return null;
  }

  function apply(payload) {
    if (!payload || !payload.gold) return;
    var row = findRow(payload);
    if (row) {
      setText(document.querySelector('[data-price="sell"]'), format(row.sell));
      setText(document.querySelector('[data-price="buy"]'), format(row.buy));
      setText(document.querySelector('[data-price="change"]'), format(row.change));
      var change = document.querySelector('[data-price="change"]');
      if (change && change.parentElement) {
        change.parentElement.classList.toggle("up", Boolean(row.up));
        change.parentElement.classList.toggle("down", !row.up);
      }
    }

    var buckets = { gold: payload.gold, silver: payload.silver, currencies: payload.currencies };
    Object.keys(buckets).forEach(function (bucket) {
      (buckets[bucket] || []).forEach(function (item) {
        var key = bucket + ":" + item.label + ":";
        [
          ["sell", item.sell],
          ["buy", item.buy],
        ].forEach(function (pair) {
          var cell = document.querySelector('[data-row-key="' + key + pair[0] + '"]');
          if (cell) setText(cell, format(pair[1]));
        });
      });
    });

    if (payload.updatedAt) {
      var stamp = new Date(payload.updatedAt);
      if (!isNaN(stamp.getTime())) {
        setText(
          document.querySelector("[data-updated]"),
          new Intl.DateTimeFormat("ar-EG", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" }).format(stamp)
        );
      }
    }
  }

  function load() {
    if (document.visibilityState === "hidden") return;
    fetch("/api/market-prices", { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      })
      .then(apply)
      .catch(function () {
        /* لو الشبكة وقعت: الصفحة تفضل بآخر سعر معروض */
      });
  }

  if (document.visibilityState === "visible") load();
  setInterval(load, INTERVAL_MS);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") load();
  });
})();
