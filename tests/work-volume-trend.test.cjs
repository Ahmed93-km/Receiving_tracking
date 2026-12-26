/* اختبار v234 — تغيّر حجم العمل (شاشة «كل فرع مقارنة بمتوسطه»)
   بيتحمّل ملفات الحساب والرسم الحقيقية على window مزيّف، وبيتأكد من:
     ١) الشهر = مجموع صفوف الفرع في شهر التقرير، ولو مفيش report_month بناخد شهر work_day
     ٢) الشهر الحالي (اللي لسه مكتملش) مش داخل في المتوسط ولا في المقارنة
     ٣) المتوسط = آخر 6 شهور مكتملة قبل شهر المقارنة، والفرق % على أساسه
     ٤) فرع مالوش صفوف في شهر المقارنة = «بدون بيانات» مش −100%
     ٥) فرع مالوش تاريخ قبل شهر المقارنة = «جديد» مش نسبة غلط
     ٦) مقارنة بلوكات 3 شهور بتظهر بس لما الفرع عنده 6 شهور مكتملة
     ٧) الترتيب بالأكبر فرقًا، والحد (20/30/50) بيغيّر اللي بيتعلّم
     ٨) النوع نقدي / آجل منفصلين
     ٩) الرسم بيرسم عمود لكل شهر، خط متوسط، وبيعلم اللي بره النطاق
    ١٠) جمع/طرح الشهور عبر السنة */
const assert = require("node:assert/strict");
const path = require("node:path");

globalThis.window = globalThis;

const load = function (rel) { require(path.join(__dirname, "..", rel)); };
load("js/reports/work-volume-trend-calc.js");
load("js/reports/work-volume-trend-chart.js");

const trend = globalThis.AlfaWorkVolumeTrend;
const chart = globalThis.AlfaWorkVolumeTrendChart;

/* صف بالشكل اللي شاشة حجم العمل بتبعته */
function row(branchCode, month, cash, ajel, opts) {
  const o = opts || {};
  return {
    branchCode: String(branchCode),
    branchName: o.name || ("فرع " + branchCode),
    day: o.day || (month + "-10"),
    cash: cash,
    ajel: ajel,
    reportMonth: o.reportMonth === undefined ? month : o.reportMonth,
    uploadDay: o.uploadDay || (month + "-11")
  };
}

/* ---------- ١) جمع الشهر + ٢) الشهر الحالي مش داخل + ٣) المتوسط ---------- */
const rows = [
  row(70, "2026-06", 1000, 100),
  row(70, "2026-07", 1100, 120),
  row(70, "2026-08", 900, 90),
  row(70, "2026-09", 1000, 100),
  row(70, "2026-10", 1000, 110),
  row(70, "2026-11", 600, 300),
  /* الشهر الحالي: صفوف جزئية — مالهاش أي تأثير على المتوسط ولا على الفرق */
  row(70, "2026-12", 150, 60),
  row(70, "2026-12", 50, 40),
  /* فرع وقف بياناته قبل شهر المقارنة */
  row(72, "2026-06", 500, 50),
  row(72, "2026-10", 520, 55),
  /* فرع جديد: شهر المقارنة بس */
  row(197, "2026-11", 300, 20)
];

const result = trend.analyse(rows, { metric: "cash", threshold: 30, today: "2026-12-26" });

assert.equal(result.comparisonMonth, "2026-11", "شهر المقارنة لازم يكون آخر شهر مكتمل");
assert.equal(result.monthsCount, 6, "الشهور المكتملة 06..11");
assert.equal(result.currentMonthHasData, true, "فيه بيانات للشهر الحالي");

const b70 = result.branches.find(function (b) { return b.code === "70"; });
assert.equal(b70.value, 600, "قيمة شهر المقارنة = مجموع صفوف الشهر");
assert.equal(b70.baselineCount, 5, "الأساس = 5 شهور مكتملة قبل شهر المقارنة (مفيش 05)");
assert.equal(b70.avg, 1000, "المتوسط = (1000+1100+900+1000+1000) ÷ 5");
assert.equal(b70.diff, -40, "الفرق = (600−1000) ÷ 1000");
assert.equal(b70.flagged, true, "‎−40% أكبر من الحد 30%");

const dec = b70.series.find(function (s) { return s.month === "2026-12"; });
assert.equal(dec.inProgress, true, "الشهر الحالي بيتعلّم إنه لسه");
assert.equal(dec.cash, 200, "صفوف الشهر الحالي بتتجمع عادي للعرض");

/* ---------- ٤) فرع مالوش بيانات في شهر المقارنة ---------- */
const b72 = result.branches.find(function (b) { return b.code === "72"; });
assert.equal(b72.status, "nodata", "مفيش صفوف في شهر المقارنة");
assert.equal(b72.value, null);
assert.equal(b72.diff, null, "مفيش نسبة سالبة كدّابة");
assert.equal(b72.flagged, false);
assert.equal(result.withoutData.length, 1);

/* ---------- ٥) فرع جديد ---------- */
const b197 = result.branches.find(function (b) { return b.code === "197"; });
assert.equal(b197.status, "new", "شهر المقارنة بس ومفيش تاريخ قبله");
assert.equal(b197.diff, null);
assert.equal(result.fresh.length, 1);

/* ---------- ٦) بلوكات 3 شهور ---------- */
assert.ok(b70.blocks, "6 شهور مكتملة = فيه مقارنة بلوكات");
assert.equal(b70.blocks.size, 3);
assert.equal(b70.blocks.recentAvg, 866.7, "آخر 3 شهور: (600+1000+1000) ÷ 3");
assert.equal(b70.blocks.previousAvg, 1000, "الـ3 اللي قبلهم: (900+1100+1000) ÷ 3");
assert.equal(b70.blocks.diff, -13.3);
assert.equal(b72.blocks, null, "فرع مالوش 6 شهور مكتملة مفيش له بلوكات");
assert.equal(b197.blocks, null);

/* ---------- ٧) الترتيب والحد ---------- */
assert.equal(result.flagged.length, 1);
assert.equal(result.branches[0].code, "70", "الأكبر فرقًا الأول");
assert.equal(result.branches[result.branches.length - 1].code, "197", "اللي مفيش له نسبة آخر واحد");
const wide = trend.analyse(rows, { metric: "cash", threshold: 50, today: "2026-12-26" });
assert.equal(wide.flagged.length, 0, "‎−40% مش أكبر من 50%");
const narrow = trend.analyse(rows, { metric: "cash", threshold: 20, today: "2026-12-26" });
assert.equal(narrow.flagged.length, 1);

/* ---------- ٨) النوع الآجل منفصل ---------- */
const ajel = trend.analyse(rows, { metric: "ajel", threshold: 30, today: "2026-12-26" });
const ajel70 = ajel.branches.find(function (b) { return b.code === "70"; });
assert.equal(ajel70.value, 300, "آجل شهر المقارنة");
assert.equal(ajel70.avg, 104, "متوسط الآجل (100+120+90+100+110) ÷ 5");
assert.equal(ajel70.diff, 188.5, "الآجل طلع 188.5% والنقدي نزل — منفصلين");
assert.equal(ajel70.flagged, true);

/* ---------- شهر من work_day لو report_month فاضي ---------- */
const legacy = trend.analyse([
  row(70, "2026-09", 400, 0, { reportMonth: "" }),
  row(70, "2026-10", 500, 0, { reportMonth: "" }),
  row(70, "2026-11", 450, 0, { reportMonth: "" })
], { metric: "cash", threshold: 30, today: "2026-12-26" });
const legacy70 = legacy.branches[0];
assert.equal(legacy70.baselineCount, 2, "الشهور اتقريت من work_day");
assert.equal(legacy70.avg, 450);
assert.equal(legacy70.diff, 0);

/* ---------- يوم واحد فيه أكتر من صف لنفس الفرع ---------- */
const sameDay = trend.analyse([
  row(70, "2026-10", 100, 0, { day: "2026-10-05" }),
  row(70, "2026-10", 150, 0, { day: "2026-10-05" }),
  row(70, "2026-11", 300, 0)
], { metric: "cash", threshold: 30, today: "2026-12-26" });
assert.equal(sameDay.branches[0].series[0].cash, 250, "الصفوف بتتجمع");
assert.equal(sameDay.branches[0].series[0].days, 1, "اليوم بيتحسب مرة واحدة");

/* ---------- ٩) الرسم ---------- */
const svg = chart.build(b70.series, { metric: "cash", avg: b70.avg, threshold: 30 });
assert.ok(svg.indexOf("<svg") === 0, "رسم SVG مضمّن");
assert.ok(svg.indexOf("المتوسط") !== -1, "خط المتوسط مكتوب عليه");
assert.equal((svg.match(/<rect/g) || []).length, b70.series.length + 1, "عمود لكل شهر + نطاق المتوسط");
assert.ok(svg.indexOf(chart.colors.down) !== -1, "اللي بره النطاق (نقص) بيتعلم بلون مختلف");
assert.ok(svg.indexOf("لسه") !== -1, "الشهر اللي لسه مكتملش بيتكتب عليه");
assert.equal(chart.build([], { avg: 0 }), "", "مفيش شهور = مفيش رسم");

/* ---------- ١٠) جمع/طرح الشهور ---------- */
assert.equal(trend.addMonths("2026-01", -1), "2025-12");
assert.equal(trend.addMonths("2026-12", 1), "2027-01");
assert.equal(trend.addMonths("2026-06", -6), "2025-12");
assert.equal(trend.addMonths("2026-11", 0), "2026-11");
assert.equal(trend.monthText("2026-11"), "11/2026");
assert.equal(trend.monthShort("2026-11"), "11/26");

/* ---------- مفيش بيانات خالص ---------- */
const empty = trend.analyse([], { metric: "cash", threshold: 30, today: "2026-12-26" });
assert.equal(empty.hasData, false);
assert.equal(empty.comparisonMonth, "");
assert.equal(empty.flagged.length, 0);

/* ---------- بيانات الشهر الحالي بس ---------- */
const onlyCurrent = trend.analyse([row(70, "2026-12", 500, 0)], { metric: "cash", threshold: 30, today: "2026-12-26" });
assert.equal(onlyCurrent.monthsCount, 0, "مفيش شهر مكتمل");
assert.equal(onlyCurrent.comparisonMonth, "");
assert.equal(onlyCurrent.branches[0].status, "nodata");
assert.equal(onlyCurrent.currentMonthHasData, true);

console.log("PASS work-volume-trend: monthly average, deviation, blocks, nodata, chart, thresholds");
console.log("NOT CHECKED: browser rendering, print window, database read (RLS), CSS layout");
