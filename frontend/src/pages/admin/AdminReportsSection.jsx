import { useState, useEffect, useMemo, useCallback } from "react";
import DashboardIcon from "../../components/DashboardIcon";
import DashboardMetric from "../../components/DashboardMetric";
import { fetchAdminReports } from "../../services/adminApi";

const t = (lang, en, ar) => (lang === "ar" ? ar : en);

const SPORT_AR = {
    Football: "كرة القدم",
    Basketball: "كرة السلة",
    Tennis: "التنس",
    Padel: "بادل",
    Volleyball: "الكرة الطائرة",
    Badminton: "الريشة الطائرة",
    Squash: "الإسكواش",
    Futsal: "كرة الصالات",
};

const sportLabel = (name, lang) => (lang === "ar" ? SPORT_AR[name] || name : name);

const fmtMoney = (n) =>
    `EGP ${Number(n || 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const fmtDate = (val, lang = "en") => {
    if (!val) return "—";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const fmtDateTime = (val, lang = "en") => {
    if (!val) return "—";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const fmtMaintenanceDateTime = (val, lang = "en") => {
    if (typeof val === "string" && /(?:Z|[+-]\d{2}:?\d{2})$/i.test(val)) return fmtDateTime(val, lang);
    const match = String(val || "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!match) return fmtDateTime(val, lang);
    const [, year, month, day, hour, minute] = match;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    return `${date.toLocaleDateString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
        day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
    })}, ${hour}:${minute}`;
};

const computeMinMaxAvg = (numbers) => {
    if (!numbers.length) return { count: 0, sum: 0, min: 0, max: 0, avg: 0 };
    let min = numbers[0];
    let max = numbers[0];
    let sum = 0;
    for (const num of numbers) {
        if (num < min) min = num;
        if (num > max) max = num;
        sum += num;
    }
    return { count: numbers.length, sum, min, max, avg: sum / numbers.length };
};

const STATUS_META = {
    available: { cls: "adm-badge--green", en: "Available", ar: "متاح" },
    active: { cls: "adm-badge--green", en: "Active", ar: "نشط" },
    confirmed: { cls: "adm-badge--green", en: "Confirmed", ar: "مؤكد" },
    completed: { cls: "adm-badge--green", en: "Completed", ar: "مكتمل" },
    scheduled: { cls: "adm-badge--blue", en: "Scheduled", ar: "مجدول" },
    upcoming: { cls: "adm-badge--blue", en: "Upcoming", ar: "قادم" },
    in_progress: { cls: "adm-badge--amber", en: "In Progress", ar: "قيد التنفيذ" },
    maintenance: { cls: "adm-badge--amber", en: "Maintenance", ar: "صيانة" },
    pending: { cls: "adm-badge--amber", en: "Pending", ar: "قيد الانتظار" },
    closed: { cls: "adm-badge--red", en: "Closed", ar: "مغلق" },
    rejected: { cls: "adm-badge--red", en: "Rejected", ar: "مرفوض" },
    expired: { cls: "adm-badge--gray", en: "Expired", ar: "منتهي" },
    cancelled: { cls: "adm-badge--gray", en: "Cancelled", ar: "ملغي" },
};

const WALLET_TYPE_LABELS = {
    topup: { en: "Top-up", ar: "شحن رصيد" },
    withdrawal: { en: "Withdrawal", ar: "سحب" },
    booking_fee: { en: "Booking Fee", ar: "رسوم حجز" },
    booking_refund: { en: "Booking Refund", ar: "استرداد حجز" },
    membership_fee: { en: "Membership Fee", ar: "رسوم عضوية" },
    tournament_fee: { en: "Tournament Fee", ar: "رسوم بطولة" },
    earning: { en: "Coach Earning", ar: "أرباح مدرب" },
};

const ROLE_LABELS = {
    member: { en: "Member", ar: "عضو" },
    coach: { en: "Coach", ar: "مدرب" },
    admin: { en: "Admin", ar: "مشرف" },
};

function ReportStatusBadge({ status, lang }) {
    const key = String(status || "").toLowerCase();
    const meta = STATUS_META[key] || { cls: "adm-badge--gray", en: status || "—", ar: status || "—" };
    return <span className={`adm-badge ${meta.cls}`}>{t(lang, meta.en, meta.ar)}</span>;
}

function BarBreakdownCard({ title, subtitle, entries, maxVal, emptyText, renderMeta, fillGradient }) {
    return (
        <div className="adm-card">
            <div className="adm-card-head">
                <div>
                    <h3 className="adm-card-title">{title}</h3>
                    <p className="adm-card-sub">{subtitle}</p>
                </div>
            </div>
            {entries.length === 0 ? (
                <p className="adm-empty">{emptyText}</p>
            ) : (
                <div className="adm-bar-list">
                    {entries.map((item) => (
                        <div key={item.key} className="adm-bar-row">
                            <div className="adm-bar-meta">{renderMeta(item)}</div>
                            <div className="adm-bar-track">
                                <div
                                    className="adm-bar-fill"
                                    style={{
                                        width: `${Math.max(8, (item.barValue / Math.max(maxVal, 1)) * 100)}%`,
                                        ...(fillGradient ? { background: fillGradient } : {}),
                                    }}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function GroupRows({ group, colSpan, renderRow }) {
    return (
        <>
            {group.label && (
                <tr className="adm-table-group-row">
                    <td colSpan={colSpan}>{group.label}</td>
                </tr>
            )}
            {group.rows.map(renderRow)}
        </>
    );
}

const DATASET_CONFIG = {
    courts: {
        label: { en: "Court Pricing & Usage", ar: "الملاعب والأسعار والاستخدام" },
        defaultGroupBy: "sport",
        defaultSortBy: "price_per_hour",
        defaultSortDir: "desc",
        groupOptions: [
            { value: "none", en: "Group by: None", ar: "بدون تجميع" },
            { value: "sport", en: "Group by: Sport", ar: "تجميع حسب: الرياضة" },
            { value: "status", en: "Group by: Status", ar: "تجميع حسب: الحالة" },
        ],
        sortOptions: [
            { value: "price_per_hour", en: "Sort: Hourly Rate", ar: "فرز: السعر بالساعة" },
            { value: "booking_count", en: "Sort: Total Bookings", ar: "فرز: عدد الحجوزات" },
            { value: "maintenance_count", en: "Sort: Maintenance Count", ar: "فرز: مرات الصيانة" },
            { value: "court_name", en: "Sort: Court Name", ar: "فرز: اسم الملعب" },
            { value: "sport_name", en: "Sort: Sport", ar: "فرز: الرياضة" },
        ],
    },
    bookings: {
        label: { en: "Court Bookings", ar: "حجوزات الملاعب" },
        defaultGroupBy: "sport",
        defaultSortBy: "play_date",
        defaultSortDir: "desc",
        groupOptions: [
            { value: "none", en: "Group by: None", ar: "بدون تجميع" },
            { value: "sport", en: "Group by: Sport", ar: "تجميع حسب: الرياضة" },
            { value: "court", en: "Group by: Court", ar: "تجميع حسب: الملعب" },
            { value: "status", en: "Group by: Status", ar: "تجميع حسب: الحالة" },
        ],
        sortOptions: [
            { value: "play_date", en: "Sort: Play Date", ar: "فرز: تاريخ اللعب" },
            { value: "final_price", en: "Sort: Final Price", ar: "فرز: السعر النهائي" },
            { value: "member_name", en: "Sort: Member Name", ar: "فرز: اسم العضو" },
            { value: "court_name", en: "Sort: Court Name", ar: "فرز: الملعب" },
            { value: "status", en: "Sort: Status", ar: "فرز: الحالة" },
        ],
    },
    maintenance: {
        label: { en: "Maintenance History", ar: "سجل الصيانة" },
        defaultGroupBy: "court",
        defaultSortBy: "start_date",
        defaultSortDir: "desc",
        groupOptions: [
            { value: "none", en: "Group by: None", ar: "بدون تجميع" },
            { value: "court", en: "Group by: Court", ar: "تجميع حسب: الملعب" },
            { value: "sport", en: "Group by: Sport", ar: "تجميع حسب: الرياضة" },
            { value: "status", en: "Group by: Status", ar: "تجميع حسب: الحالة" },
        ],
        sortOptions: [
            { value: "start_date", en: "Sort: Start Date", ar: "فرز: تاريخ البداية" },
            { value: "duration_hours", en: "Sort: Duration (Hours)", ar: "فرز: المدة (ساعات)" },
            { value: "court_name", en: "Sort: Court Name", ar: "فرز: الملعب" },
            { value: "status", en: "Sort: Status", ar: "فرز: الحالة" },
        ],
    },
    memberships: {
        label: { en: "Membership Subscriptions", ar: "اشتراكات العضوية" },
        defaultGroupBy: "plan",
        defaultSortBy: "start_date",
        defaultSortDir: "desc",
        groupOptions: [
            { value: "none", en: "Group by: None", ar: "بدون تجميع" },
            { value: "plan", en: "Group by: Plan", ar: "تجميع حسب: الخطة" },
            { value: "status", en: "Group by: Status", ar: "تجميع حسب: الحالة" },
        ],
        sortOptions: [
            { value: "start_date", en: "Sort: Start Date", ar: "فرز: تاريخ البدء" },
            { value: "end_date", en: "Sort: End Date", ar: "فرز: تاريخ الانتهاء" },
            { value: "price", en: "Sort: Plan Price", ar: "فرز: سعر الخطة" },
            { value: "member_name", en: "Sort: Member Name", ar: "فرز: اسم العضو" },
        ],
    },
    training: {
        label: { en: "Training Programs", ar: "البرامج التدريبية" },
        defaultGroupBy: "sport",
        defaultSortBy: "enrolled_count",
        defaultSortDir: "desc",
        groupOptions: [
            { value: "none", en: "Group by: None", ar: "بدون تجميع" },
            { value: "sport", en: "Group by: Sport", ar: "تجميع حسب: الرياضة" },
            { value: "coach", en: "Group by: Coach", ar: "تجميع حسب: المدرب" },
            { value: "status", en: "Group by: Status", ar: "تجميع حسب: الحالة" },
        ],
        sortOptions: [
            { value: "enrolled_count", en: "Sort: Enrolled Count", ar: "فرز: عدد المسجلين" },
            { value: "price", en: "Sort: Program Price", ar: "فرز: سعر البرنامج" },
            { value: "start_date", en: "Sort: Start Date", ar: "فرز: تاريخ البداية" },
            { value: "title", en: "Sort: Title", ar: "فرز: اسم البرنامج" },
        ],
    },
    ratings: {
        label: { en: "Coach Ratings", ar: "تقييمات المدربين" },
        defaultGroupBy: "coach",
        defaultSortBy: "score",
        defaultSortDir: "desc",
        groupOptions: [
            { value: "none", en: "Group by: None", ar: "بدون تجميع" },
            { value: "coach", en: "Group by: Coach", ar: "تجميع حسب: المدرب" },
            { value: "sport", en: "Group by: Sport", ar: "تجميع حسب: الرياضة" },
        ],
        sortOptions: [
            { value: "score", en: "Sort: Rating Score", ar: "فرز: التقييم" },
            { value: "created_at", en: "Sort: Date", ar: "فرز: التاريخ" },
            { value: "coach_name", en: "Sort: Coach Name", ar: "فرز: المدرب" },
            { value: "member_name", en: "Sort: Member Name", ar: "فرز: العضو" },
        ],
    },
    tournaments: {
        label: { en: "Tournaments", ar: "البطولات" },
        defaultGroupBy: "sport",
        defaultSortBy: "start_date",
        defaultSortDir: "desc",
        groupOptions: [
            { value: "none", en: "Group by: None", ar: "بدون تجميع" },
            { value: "sport", en: "Group by: Sport", ar: "تجميع حسب: الرياضة" },
            { value: "status", en: "Group by: Status", ar: "تجميع حسب: الحالة" },
        ],
        sortOptions: [
            { value: "start_date", en: "Sort: Start Date", ar: "فرز: تاريخ البداية" },
            { value: "prize", en: "Sort: Prize Pool", ar: "فرز: قيمة الجائزة" },
            { value: "entry_fee", en: "Sort: Entry Fee", ar: "فرز: رسوم الاشتراك" },
            { value: "registered_teams", en: "Sort: Registered Teams", ar: "فرز: الفرق المسجلة" },
            { value: "name", en: "Sort: Tournament Name", ar: "فرز: اسم البطولة" },
        ],
    },
    wallet: {
        label: { en: "Wallet Transactions", ar: "حركات المحفظة" },
        defaultGroupBy: "type",
        defaultSortBy: "created_at",
        defaultSortDir: "desc",
        groupOptions: [
            { value: "none", en: "Group by: None", ar: "بدون تجميع" },
            { value: "type", en: "Group by: Activity Type", ar: "تجميع حسب: نوع العملية" },
            { value: "role", en: "Group by: User Role", ar: "تجميع حسب: الدور" },
        ],
        sortOptions: [
            { value: "created_at", en: "Sort: Date", ar: "فرز: التاريخ" },
            { value: "amount", en: "Sort: Amount", ar: "فرز: المبلغ" },
            { value: "user_name", en: "Sort: User Name", ar: "فرز: اسم المستخدم" },
            { value: "type", en: "Sort: Activity Type", ar: "فرز: نوع العملية" },
        ],
    },
};

export default function AdminReportsSection({ courts = [], plans = [], lang = "en" }) {
    const [tab, setTab] = useState("managerial");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [reportData, setReportData] = useState(null);

    const [dataset, setDataset] = useState("courts");
    const [groupBy, setGroupBy] = useState("sport");
    const [sortBy, setSortBy] = useState("price_per_hour");
    const [sortDir, setSortDir] = useState("desc");

    const loadReports = useCallback(async () => {
        setLoading(true);
        setLoadError("");
        try {
            const data = await fetchAdminReports();
            setReportData(data);
        } catch (err) {
            setLoadError(err.message || t(lang, "Could not load live report data.", "تعذر تحميل بيانات التقارير."));
        } finally {
            setLoading(false);
        }
    }, [lang]);

    useEffect(() => {
        let active = true;
        fetchAdminReports()
            .then((data) => {
                if (!active) return;
                setReportData(data);
                setLoadError("");
            })
            .catch((err) => {
                if (!active) return;
                setLoadError(err.message || t(lang, "Could not load live report data.", "تعذر تحميل بيانات التقارير."));
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [lang]);

    const handleDatasetChange = (next) => {
        const cfg = DATASET_CONFIG[next];
        setDataset(next);
        setGroupBy(cfg.defaultGroupBy);
        setSortBy(cfg.defaultSortBy);
        setSortDir(cfg.defaultSortDir);
    };

    const overview = reportData?.overview || {};
    const courtRows = useMemo(
        () =>
            reportData?.courts?.length
                ? reportData.courts
                : courts.map((c) => ({
                      court_id: c.court_id,
                      court_name: c.name,
                      sport_name: c.sport_name,
                      price_per_hour: c.price_per_hour,
                      status: c.status,
                      maintenance_count: 0,
                      booking_count: 0,
                  })),
        [reportData, courts]
    );
    const bookingRows = useMemo(() => reportData?.bookings || [], [reportData]);
    const maintenanceRows = useMemo(() => reportData?.maintenance || [], [reportData]);
    const membershipRows = useMemo(() => reportData?.memberships || [], [reportData]);
    const trainingRows = useMemo(() => reportData?.training || [], [reportData]);
    const ratingRows = useMemo(() => reportData?.ratings || [], [reportData]);
    const tournamentRows = useMemo(() => reportData?.tournaments || [], [reportData]);
    const walletRows = useMemo(() => reportData?.wallet || [], [reportData]);

    // ─── Managerial Aggregates (Min / Max / Avg / Total) ───
    const availableCourtRows = useMemo(
        () => courtRows.filter((c) => String(c.status || "").toLowerCase() === "available"),
        [courtRows]
    );
    const courtPriceStats = useMemo(
        () => computeMinMaxAvg(availableCourtRows.map((c) => Number(c.price_per_hour || 0))),
        [availableCourtRows]
    );
    const bookingRevenueStats = useMemo(() => {
        const active = bookingRows.filter((b) => b.status !== "cancelled");
        return computeMinMaxAvg(active.map((b) => Number(b.final_price || 0)));
    }, [bookingRows]);
    const bookingDiscountStats = useMemo(() => {
        const confirmed = bookingRows.filter((b) => String(b.status || "").toLowerCase() === "confirmed");
        return computeMinMaxAvg(confirmed.map((b) => Number(b.discount_applied || 0)));
    }, [bookingRows]);
    const maintenanceDurationStats = useMemo(
        () => computeMinMaxAvg(maintenanceRows.map((m) => Number(m.duration_hours || 0))),
        [maintenanceRows]
    );
    const planPriceStats = useMemo(
        () => computeMinMaxAvg(plans.map((p) => Number(p.price || 0))),
        [plans]
    );
    const planDiscountStats = useMemo(
        () => computeMinMaxAvg(plans.map((p) => Number(p.discount_percentage || 0))),
        [plans]
    );
    const trainingPriceStats = useMemo(
        () => computeMinMaxAvg(trainingRows.map((p) => Number(p.price || 0))),
        [trainingRows]
    );
    const trainingEnrolledTotal = useMemo(
        () => trainingRows.reduce((sum, p) => sum + Number(p.enrolled_count || 0), 0),
        [trainingRows]
    );
    const ratingStats = useMemo(
        () => computeMinMaxAvg(ratingRows.map((r) => Number(r.score || 0))),
        [ratingRows]
    );
    const tournamentPrizeStats = useMemo(
        () => computeMinMaxAvg(tournamentRows.map((tr) => Number(tr.prize || 0))),
        [tournamentRows]
    );
    const tournamentFeeStats = useMemo(
        () => computeMinMaxAvg(tournamentRows.map((tr) => Number(tr.entry_fee || 0))),
        [tournamentRows]
    );
    const walletAmountStats = useMemo(
        () => computeMinMaxAvg(walletRows.map((w) => Number(w.amount || 0))),
        [walletRows]
    );

    const activeSubsCount = useMemo(
        () => membershipRows.filter((m) => m.status === "active").length,
        [membershipRows]
    );
    const totalMembers = Number(overview.member_count || 0);
    const totalCoaches = Number(overview.coach_count || 0);
    const totalAdmins = Number(overview.admin_count || 0);
    const totalReferees = Number(overview.referee_count || 0);

    // ─── Visual Breakdowns ───
    const sportCourtBreakdown = useMemo(() => {
        const groups = {};
        for (const c of courtRows) {
            const key = c.sport_name || "Other";
            if (!groups[key]) groups[key] = [];
            groups[key].push(Number(c.price_per_hour || 0));
        }
        const entries = Object.entries(groups)
            .map(([sport, prices]) => ({ key: sport, sport, ...computeMinMaxAvg(prices), barValue: 0 }))
            .map((e) => ({ ...e, barValue: e.avg }))
            .sort((a, b) => b.avg - a.avg);
        return { entries, maxVal: Math.max(...entries.map((e) => e.barValue), 1) };
    }, [courtRows]);

    const sportBookingBreakdown = useMemo(() => {
        const groups = {};
        for (const b of bookingRows) {
            if (b.status === "cancelled") continue;
            const key = b.sport_name || "Other";
            if (!groups[key]) groups[key] = [];
            groups[key].push(Number(b.final_price || 0));
        }
        const entries = Object.entries(groups)
            .map(([sport, amounts]) => {
                const stats = computeMinMaxAvg(amounts);
                return { key: sport, sport, ...stats, barValue: stats.sum };
            })
            .sort((a, b) => b.barValue - a.barValue);
        return { entries, maxVal: Math.max(...entries.map((e) => e.barValue), 1) };
    }, [bookingRows]);

    const courtMaintBreakdown = useMemo(() => {
        const entries = courtRows
            .filter((c) => Number(c.maintenance_count) > 0)
            .map((c) => ({
                key: String(c.court_id || c.court_name),
                name: c.court_name,
                count: Number(c.maintenance_count),
                barValue: Number(c.maintenance_count),
            }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 6);
        return { entries, maxVal: Math.max(...entries.map((e) => e.barValue), 1) };
    }, [courtRows]);

    const trainingSportBreakdown = useMemo(() => {
        const groups = {};
        const activeTrainingRows = trainingRows.filter(
            (p) => String(p.status || "").toLowerCase() !== "cancelled"
        );
        for (const p of activeTrainingRows) {
            const key = p.sport_name || "Other";
            if (!groups[key]) groups[key] = { programs: 0, enrolled: 0, capacity: 0 };
            groups[key].programs += 1;
            groups[key].enrolled += Number(p.enrolled_count || 0);
            groups[key].capacity += Number(p.capacity || 0);
        }
        const entries = Object.entries(groups)
            .map(([sport, g]) => ({ key: sport, sport, ...g, barValue: g.enrolled }))
            .sort((a, b) => b.enrolled - a.enrolled);
        return { entries, maxVal: Math.max(...entries.map((e) => e.barValue), 1) };
    }, [trainingRows]);

    const walletTypeBreakdown = useMemo(() => {
        const groups = {};
        for (const w of walletRows) {
            const key = w.type || "other";
            if (!groups[key]) groups[key] = [];
            groups[key].push(Number(w.amount || 0));
        }
        const entries = Object.entries(groups)
            .map(([type, amounts]) => {
                const stats = computeMinMaxAvg(amounts);
                return { key: type, type, ...stats, barValue: stats.sum };
            })
            .sort((a, b) => b.barValue - a.barValue);
        return { entries, maxVal: Math.max(...entries.map((e) => e.barValue), 1) };
    }, [walletRows]);

    const tournamentSportBreakdown = useMemo(() => {
        const groups = {};
        for (const tr of tournamentRows) {
            const key = tr.sport_name || "Other";
            if (!groups[key]) groups[key] = { prizes: [], fees: [] };
            groups[key].prizes.push(Number(tr.prize || 0));
            groups[key].fees.push(Number(tr.entry_fee || 0));
        }
        const entries = Object.entries(groups)
            .map(([sport, g]) => {
                const prizeStats = computeMinMaxAvg(g.prizes);
                const feeStats = computeMinMaxAvg(g.fees);
                return { key: sport, sport, count: g.prizes.length, prizeStats, feeStats, barValue: prizeStats.sum };
            })
            .sort((a, b) => b.barValue - a.barValue);
        return { entries, maxVal: Math.max(...entries.map((e) => e.barValue), 1) };
    }, [tournamentRows]);

    // ─── Detailed Report Grouping & Sorting ───
    const groupedTableData = useMemo(() => {
        const dir = sortDir === "asc" ? 1 : -1;
        const cmpText = (a, b) => String(a || "").localeCompare(String(b || "")) * dir;
        const cmpNum = (a, b) => (Number(a || 0) - Number(b || 0)) * dir;
        const cmpDate = (a, b) => (new Date(a || 0) - new Date(b || 0)) * dir;

        const buildGroups = (rows, keyGetter, labelGetter) => {
            if (groupBy === "none") return [{ key: "all", label: null, rows }];
            const map = new Map();
            for (const row of rows) {
                const k = keyGetter(row) || "—";
                if (!map.has(k)) map.set(k, []);
                map.get(k).push(row);
            }
            return Array.from(map.entries()).map(([k, grpRows]) => ({
                key: k,
                label: labelGetter(k, grpRows),
                rows: grpRows,
            }));
        };

        const statusLabel = (s) => {
            const m = STATUS_META[String(s || "").toLowerCase()];
            return m ? t(lang, m.en, m.ar) : s || "—";
        };

        switch (dataset) {
            case "courts": {
                const sorted = [...courtRows].sort((a, b) => {
                    if (sortBy === "court_name") return cmpText(a.court_name, b.court_name);
                    if (sortBy === "sport_name") return cmpText(a.sport_name, b.sport_name);
                    return cmpNum(a[sortBy], b[sortBy]);
                });
                return buildGroups(
                    sorted,
                    (r) => (groupBy === "sport" ? r.sport_name : r.status),
                    (k, rows) => {
                        const stats = computeMinMaxAvg(rows.map((r) => Number(r.price_per_hour || 0)));
                        const name = groupBy === "sport" ? sportLabel(k, lang) : statusLabel(k);
                        return `${name} (${rows.length}) · ${t(lang, "Avg", "المتوسط")}: ${fmtMoney(stats.avg)} · ${t(lang, "Min", "الأدنى")}: ${fmtMoney(stats.min)} · ${t(lang, "Max", "الأعلى")}: ${fmtMoney(stats.max)}`;
                    }
                );
            }
            case "bookings": {
                const sorted = [...bookingRows].sort((a, b) => {
                    if (sortBy === "play_date") return cmpDate(a.play_date, b.play_date);
                    if (sortBy === "final_price") return cmpNum(a.final_price, b.final_price);
                    return cmpText(a[sortBy], b[sortBy]);
                });
                return buildGroups(
                    sorted,
                    (r) => (groupBy === "sport" ? r.sport_name : groupBy === "court" ? r.court_name : r.status),
                    (k, rows) => {
                        const stats = computeMinMaxAvg(rows.map((r) => Number(r.final_price || 0)));
                        const name = groupBy === "sport" ? sportLabel(k, lang) : groupBy === "status" ? statusLabel(k) : k;
                        return `${name} (${rows.length}) · ${t(lang, "Total", "الإجمالي")}: ${fmtMoney(stats.sum)} · ${t(lang, "Avg", "المتوسط")}: ${fmtMoney(stats.avg)}`;
                    }
                );
            }
            case "maintenance": {
                const sorted = [...maintenanceRows].sort((a, b) => {
                    if (sortBy === "start_date") return cmpDate(a.start_date, b.start_date);
                    if (sortBy === "duration_hours") return cmpNum(a.duration_hours, b.duration_hours);
                    return cmpText(a[sortBy], b[sortBy]);
                });
                return buildGroups(
                    sorted,
                    (r) => (groupBy === "court" ? r.court_name : groupBy === "sport" ? r.sport_name : r.status),
                    (k, rows) => {
                        const name = groupBy === "sport" ? sportLabel(k, lang) : groupBy === "status" ? statusLabel(k) : k;
                        return `${name} · ${rows.length}`;
                    }
                );
            }
            case "memberships": {
                const sorted = [...membershipRows].sort((a, b) => {
                    if (sortBy === "start_date" || sortBy === "end_date") return cmpDate(a[sortBy], b[sortBy]);
                    if (sortBy === "price") return cmpNum(a.price, b.price);
                    return cmpText(a[sortBy], b[sortBy]);
                });
                return buildGroups(
                    sorted,
                    (r) => (groupBy === "plan" ? r.plan_name : r.status),
                    (k, rows) => {
                        const stats = computeMinMaxAvg(rows.map((r) => Number(r.price || 0)));
                        const name = groupBy === "status" ? statusLabel(k) : k;
                        return `${name} (${rows.length}) · ${t(lang, "Total", "الإجمالي")}: ${fmtMoney(stats.sum)}`;
                    }
                );
            }
            case "training": {
                const sorted = [...trainingRows].sort((a, b) => {
                    if (sortBy === "start_date") return cmpDate(a.start_date, b.start_date);
                    if (sortBy === "price" || sortBy === "enrolled_count") return cmpNum(a[sortBy], b[sortBy]);
                    return cmpText(a[sortBy], b[sortBy]);
                });
                return buildGroups(
                    sorted,
                    (r) => (groupBy === "sport" ? r.sport_name : groupBy === "coach" ? r.coach_name : r.status),
                    (k, rows) => {
                        const enrolled = rows.reduce((s, r) => s + Number(r.enrolled_count || 0), 0);
                        const name = groupBy === "sport" ? sportLabel(k, lang) : groupBy === "status" ? statusLabel(k) : k;
                        return `${name} (${rows.length}) · ${enrolled} ${t(lang, "enrolled", "مسجل")}`;
                    }
                );
            }
            case "ratings": {
                const sorted = [...ratingRows].sort((a, b) => {
                    if (sortBy === "score") return cmpNum(a.score, b.score);
                    if (sortBy === "created_at") return cmpDate(a.created_at, b.created_at);
                    return cmpText(a[sortBy], b[sortBy]);
                });
                return buildGroups(
                    sorted,
                    (r) => (groupBy === "coach" ? r.coach_name : r.sport_name),
                    (k, rows) => {
                        const stats = computeMinMaxAvg(rows.map((r) => Number(r.score || 0)));
                        const name = groupBy === "sport" ? sportLabel(k, lang) : k;
                        return `${name} (${rows.length}) · ${t(lang, "Avg", "المتوسط")}: ${stats.avg.toFixed(1)} / 5`;
                    }
                );
            }
            case "tournaments": {
                const sorted = [...tournamentRows].sort((a, b) => {
                    if (sortBy === "start_date") return cmpDate(a.start_date, b.start_date);
                    if (["prize", "entry_fee", "registered_teams"].includes(sortBy)) return cmpNum(a[sortBy], b[sortBy]);
                    return cmpText(a[sortBy], b[sortBy]);
                });
                return buildGroups(
                    sorted,
                    (r) => (groupBy === "sport" ? r.sport_name : r.status),
                    (k, rows) => {
                        const stats = computeMinMaxAvg(rows.map((r) => Number(r.prize || 0)));
                        const name = groupBy === "sport" ? sportLabel(k, lang) : groupBy === "status" ? statusLabel(k) : k;
                        return `${name} (${rows.length}) · ${t(lang, "Total prizes", "إجمالي الجوائز")}: ${fmtMoney(stats.sum)}`;
                    }
                );
            }
            case "wallet": {
                const sorted = [...walletRows].sort((a, b) => {
                    if (sortBy === "created_at") return cmpDate(a.created_at, b.created_at);
                    if (sortBy === "amount") return cmpNum(a.amount, b.amount);
                    return cmpText(a[sortBy], b[sortBy]);
                });
                return buildGroups(
                    sorted,
                    (r) => (groupBy === "type" ? r.type : r.user_role),
                    (k, rows) => {
                        const stats = computeMinMaxAvg(rows.map((r) => Number(r.amount || 0)));
                        const name =
                            groupBy === "type"
                                ? t(lang, WALLET_TYPE_LABELS[k]?.en || k, WALLET_TYPE_LABELS[k]?.ar || k)
                                : groupBy === "role"
                                  ? t(lang, ROLE_LABELS[k]?.en || k, ROLE_LABELS[k]?.ar || k)
                                : t(lang, ROLE_LABELS[k]?.en || k, ROLE_LABELS[k]?.ar || k);
                        return `${name} (${rows.length}) · ${t(lang, "Total", "الإجمالي")}: ${fmtMoney(stats.sum)} · ${t(lang, "Avg", "المتوسط")}: ${fmtMoney(stats.avg)}`;
                    }
                );
            }
            default:
                return [];
        }
    }, [dataset, courtRows, bookingRows, maintenanceRows, membershipRows, trainingRows, ratingRows, tournamentRows, walletRows, groupBy, sortBy, sortDir, lang]);

    const currentConfig = DATASET_CONFIG[dataset];

    const renderDetailedTable = () => {
        if (loading && !reportData) {
            return <p className="adm-empty">{t(lang, "Loading report data...", "جاري تحميل بيانات التقارير...")}</p>;
        }
        const totalRows = groupedTableData.reduce((sum, g) => sum + g.rows.length, 0);
        if (totalRows === 0) {
            return <p className="adm-empty">{t(lang, "No records found for this report yet.", "لا توجد بيانات مسجلة لهذا التقرير بعد.")}</p>;
        }

        switch (dataset) {
            case "courts":
                return (
                    <div className="adm-table-wrap">
                        <table className="adm-table">
                            <thead>
                                <tr>
                                    <th>{t(lang, "Court Name", "اسم الملعب")}</th>
                                    <th>{t(lang, "Sport", "الرياضة")}</th>
                                    <th>{t(lang, "Hourly Rate", "السعر/ساعة")}</th>
                                    <th>{t(lang, "Bookings", "الحجوزات")}</th>
                                    <th>{t(lang, "Maint. Windows", "مرات الصيانة")}</th>
                                    <th>{t(lang, "Status", "الحالة")}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {groupedTableData.map((group) => (
                                    <GroupRows
                                        key={group.key}
                                        group={group}
                                        colSpan={6}
                                        renderRow={(c) => (
                                            <tr key={c.court_id}>
                                                <td><strong>{c.court_name}</strong></td>
                                                <td>{sportLabel(c.sport_name, lang)}</td>
                                                <td>{fmtMoney(c.price_per_hour)}</td>
                                                <td>{c.booking_count}</td>
                                                <td>{c.maintenance_count}</td>
                                                <td><ReportStatusBadge status={c.status} lang={lang} /></td>
                                            </tr>
                                        )}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                );

            case "bookings":
                return (
                    <div className="adm-table-wrap">
                        <table className="adm-table">
                            <thead>
                                <tr>
                                    <th>{t(lang, "Member", "العضو")}</th>
                                    <th>{t(lang, "Court", "الملعب")}</th>
                                    <th>{t(lang, "Sport", "الرياضة")}</th>
                                    <th>{t(lang, "Play Date", "تاريخ اللعب")}</th>
                                    <th>{t(lang, "Time & Duration", "الوقت والمدة")}</th>
                                    <th>{t(lang, "Discount", "الخصم")}</th>
                                    <th>{t(lang, "Final Price", "المبلغ المدفوع")}</th>
                                    <th>{t(lang, "Status", "الحالة")}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {groupedTableData.map((group) => (
                                    <GroupRows
                                        key={group.key}
                                        group={group}
                                        colSpan={8}
                                        renderRow={(b) => (
                                            <tr key={b.booking_id}>
                                                <td><strong>{b.member_name}</strong></td>
                                                <td>{b.court_name}</td>
                                                <td>{sportLabel(b.sport_name, lang)}</td>
                                                <td>{fmtDate(b.play_date, lang)}</td>
                                                <td>{b.start_time}–{b.end_time} ({b.duration}m)</td>
                                                <td>{fmtMoney(b.discount_applied)}</td>
                                                <td><strong>{fmtMoney(b.final_price)}</strong></td>
                                                <td><ReportStatusBadge status={b.status} lang={lang} /></td>
                                            </tr>
                                        )}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                );

            case "maintenance":
                return (
                    <div className="adm-table-wrap">
                        <table className="adm-table">
                            <thead>
                                <tr>
                                    <th>{t(lang, "Court", "الملعب")}</th>
                                    <th>{t(lang, "Sport", "الرياضة")}</th>
                                    <th>{t(lang, "Start", "البداية")}</th>
                                    <th>{t(lang, "End", "النهاية")}</th>
                                    <th>{t(lang, "Duration", "المدة")}</th>
                                    <th>{t(lang, "Scheduled By", "بواسطة")}</th>
                                    <th>{t(lang, "Reason", "السبب")}</th>
                                    <th>{t(lang, "Status", "الحالة")}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {groupedTableData.map((group) => (
                                    <GroupRows
                                        key={group.key}
                                        group={group}
                                        colSpan={8}
                                        renderRow={(r) => (
                                            <tr key={r.maintenance_id}>
                                                <td><strong>{r.court_name}</strong></td>
                                                <td>{sportLabel(r.sport_name, lang)}</td>
                                                <td>{fmtMaintenanceDateTime(r.start_date, lang)}</td>
                                                <td>{fmtMaintenanceDateTime(r.end_date, lang)}</td>
                                                <td>{Number(r.duration_hours || 0).toFixed(1)}h</td>
                                                <td>{r.admin_name}</td>
                                                <td>{r.reason}</td>
                                                <td><ReportStatusBadge status={r.status} lang={lang} /></td>
                                            </tr>
                                        )}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                );

            case "memberships":
                return (
                    <div className="adm-table-wrap">
                        <table className="adm-table">
                            <thead>
                                <tr>
                                    <th>{t(lang, "Member", "العضو")}</th>
                                    <th>{t(lang, "Plan", "الخطة")}</th>
                                    <th>{t(lang, "Price", "السعر")}</th>
                                    <th>{t(lang, "Discount", "الخصم")}</th>
                                    <th>{t(lang, "Start Date", "تاريخ البدء")}</th>
                                    <th>{t(lang, "End Date", "تاريخ الانتهاء")}</th>
                                    <th>{t(lang, "Status", "الحالة")}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {groupedTableData.map((group) => (
                                    <GroupRows
                                        key={group.key}
                                        group={group}
                                        colSpan={7}
                                        renderRow={(m) => (
                                            <tr key={m.subscription_id}>
                                                <td><strong>{m.member_name}</strong></td>
                                                <td>{m.plan_name}</td>
                                                <td>{fmtMoney(m.price)}</td>
                                                <td>{Number(m.discount_percentage || 0).toFixed(0)}%</td>
                                                <td>{fmtDate(m.start_date, lang)}</td>
                                                <td>{fmtDate(m.end_date, lang)}</td>
                                                <td><ReportStatusBadge status={m.status} lang={lang} /></td>
                                            </tr>
                                        )}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                );

            case "training":
                return (
                    <div className="adm-table-wrap">
                        <table className="adm-table">
                            <thead>
                                <tr>
                                    <th>{t(lang, "Program", "البرنامج")}</th>
                                    <th>{t(lang, "Coach", "المدرب")}</th>
                                    <th>{t(lang, "Sport", "الرياضة")}</th>
                                    <th>{t(lang, "Price", "السعر")}</th>
                                    <th>{t(lang, "Enrolled / Cap.", "المسجلون / السعة")}</th>
                                    <th>{t(lang, "Start Date", "تاريخ البدء")}</th>
                                    <th>{t(lang, "Status", "الحالة")}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {groupedTableData.map((group) => (
                                    <GroupRows
                                        key={group.key}
                                        group={group}
                                        colSpan={7}
                                        renderRow={(p) => (
                                            <tr key={p.program_id}>
                                                <td><strong>{p.title}</strong></td>
                                                <td>{p.coach_name}</td>
                                                <td>{sportLabel(p.sport_name, lang)}</td>
                                                <td>{fmtMoney(p.price)}</td>
                                                <td>{p.enrolled_count} / {p.capacity}</td>
                                                <td>{fmtDate(p.start_date, lang)}</td>
                                                <td><ReportStatusBadge status={p.status} lang={lang} /></td>
                                            </tr>
                                        )}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                );

            case "ratings":
                return (
                    <div className="adm-table-wrap">
                        <table className="adm-table">
                            <thead>
                                <tr>
                                    <th>{t(lang, "Coach", "المدرب")}</th>
                                    <th>{t(lang, "Sport", "الرياضة")}</th>
                                    <th>{t(lang, "Member", "العضو")}</th>
                                    <th>{t(lang, "Score", "التقييم")}</th>
                                    <th>{t(lang, "Comment", "التعليق")}</th>
                                    <th>{t(lang, "Date", "التاريخ")}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {groupedTableData.map((group) => (
                                    <GroupRows
                                        key={group.key}
                                        group={group}
                                        colSpan={6}
                                        renderRow={(r) => (
                                            <tr key={`${r.member_id}-${r.coach_id}`}>
                                                <td><strong>{r.coach_name}</strong></td>
                                                <td>{sportLabel(r.sport_name, lang)}</td>
                                                <td>{r.member_name}</td>
                                                <td><strong>{r.score} / 5 ★</strong></td>
                                                <td>{r.comment || "—"}</td>
                                                <td>{fmtDate(r.created_at, lang)}</td>
                                            </tr>
                                        )}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                );

            case "tournaments":
                return (
                    <div className="adm-table-wrap">
                        <table className="adm-table">
                            <thead>
                                <tr>
                                    <th>{t(lang, "Tournament", "البطولة")}</th>
                                    <th>{t(lang, "Sport", "الرياضة")}</th>
                                    <th>{t(lang, "Teams", "الفرق")}</th>
                                    <th>{t(lang, "Entry Fee", "رسوم الاشتراك")}</th>
                                    <th>{t(lang, "Prize", "الجائزة")}</th>
                                    <th>{t(lang, "Winner", "الفائز")}</th>
                                    <th>{t(lang, "Status", "الحالة")}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {groupedTableData.map((group) => (
                                    <GroupRows
                                        key={group.key}
                                        group={group}
                                        colSpan={7}
                                        renderRow={(tr) => (
                                            <tr key={tr.tournament_id}>
                                                <td><strong>{tr.name}</strong></td>
                                                <td>{sportLabel(tr.sport_name, lang)}</td>
                                                <td>{tr.registered_teams} / {tr.max_teams}</td>
                                                <td>{fmtMoney(tr.entry_fee)}</td>
                                                <td>{fmtMoney(tr.prize)}</td>
                                                <td>{tr.winner_name || "—"}</td>
                                                <td><ReportStatusBadge status={tr.status} lang={lang} /></td>
                                            </tr>
                                        )}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                );

            case "wallet":
                return (
                    <div className="adm-table-wrap">
                        <table className="adm-table">
                            <thead>
                                <tr>
                                    <th>{t(lang, "User", "المستخدم")}</th>
                                    <th>{t(lang, "Role", "الدور")}</th>
                                    <th>{t(lang, "Activity", "نوع العملية")}</th>
                                    <th>{t(lang, "Details", "التفاصيل")}</th>
                                    <th>{t(lang, "Amount", "المبلغ")}</th>
                                    <th>{t(lang, "Date", "التاريخ")}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {groupedTableData.map((group) => (
                                    <GroupRows
                                        key={group.key}
                                        group={group}
                                        colSpan={6}
                                        renderRow={(w) => (
                                            <tr key={w.transaction_id}>
                                                <td><strong>{w.user_name}</strong></td>
                                                <td>{t(lang, ROLE_LABELS[w.user_role]?.en || w.user_role, ROLE_LABELS[w.user_role]?.ar || w.user_role)}</td>
                                                <td>{t(lang, WALLET_TYPE_LABELS[w.type]?.en || w.type, WALLET_TYPE_LABELS[w.type]?.ar || w.type)}</td>
                                                <td>{w.description || "—"}</td>
                                                <td><strong>{fmtMoney(w.amount)}</strong></td>
                                                <td>{fmtDateTime(w.created_at, lang)}</td>
                                            </tr>
                                        )}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
                );

            default:
                return null;
        }
    };

    return (
        <div className="adm-section">
            <div className="adm-page-header">
                <div>
                    <h2 className="adm-page-title">{t(lang, "Club Reports", "تقارير النادي")}</h2>
                    <p className="adm-page-sub">
                        {t(
                            lang,
                            "Managerial statistics across all club areas and detailed tables with grouping and sorting.",
                            "إحصائيات إدارية شاملة لجميع أقسام النادي وجداول تفصيلية قابلة للتجميع والفرز."
                        )}
                    </p>
                </div>
                <div className="adm-header-actions">
                    <button type="button" className="adm-btn adm-btn--ghost" onClick={() => void loadReports()} disabled={loading}>
                        <DashboardIcon name="refresh" />
                        <span>{loading ? t(lang, "Syncing...", "جاري التحديث...") : t(lang, "Refresh Data", "تحديث البيانات")}</span>
                    </button>
                </div>
            </div>

            {loadError && <p className="adm-field-error" role="alert" style={{ marginBottom: "14px" }}>{loadError}</p>}

            <div className="adm-tabs">
                <button
                    type="button"
                    className={`adm-tab ${tab === "managerial" ? "adm-tab--active" : ""}`}
                    onClick={() => setTab("managerial")}
                >
                    {t(lang, "Managerial Reports", "التقارير الإدارية")}
                </button>
                <button
                    type="button"
                    className={`adm-tab ${tab === "detailed" ? "adm-tab--active" : ""}`}
                    onClick={() => setTab("detailed")}
                >
                    {t(lang, "Detailed Reports", "التقارير التفصيلية")}
                </button>
            </div>

            {tab === "managerial" ? (
                <div className="adm-reports-stack">
                    {/* 10 Managerial Summary Stat Cards (Min / Max / Avg / Total) */}
                    <div className="adm-stats-grid">
                        <DashboardMetric
                            label={t(lang, "1. Court Hourly Rate", "1. سعر الساعة للملاعب")}
                            value={fmtMoney(courtPriceStats.avg)}
                            sub={t(lang, `Min ${fmtMoney(courtPriceStats.min)} · Max ${fmtMoney(courtPriceStats.max)} (${availableCourtRows.length} available courts)`, `الأدنى ${fmtMoney(courtPriceStats.min)} · الأعلى ${fmtMoney(courtPriceStats.max)} (${availableCourtRows.length} ملعب متاح)`)}
                            icon="courts"
                            accent="#365cf5"
                        />
                        <DashboardMetric
                            label={t(lang, "2. Booking Revenue", "2. إيرادات الحجوزات")}
                            value={fmtMoney(bookingRevenueStats.sum)}
                            sub={t(lang, `${bookingRevenueStats.count} active · Avg ${fmtMoney(bookingRevenueStats.avg)} (Min ${fmtMoney(bookingRevenueStats.min)} · Max ${fmtMoney(bookingRevenueStats.max)})`, `${bookingRevenueStats.count} حجز · متوسط ${fmtMoney(bookingRevenueStats.avg)}`)}
                            icon="bookings"
                            accent="#16a34a"
                        />
                        <DashboardMetric
                            label={t(lang, "3. Booking Discounts", "3. خصومات الحجوزات")}
                            value={fmtMoney(bookingDiscountStats.sum)}
                            sub={t(lang, `${bookingDiscountStats.count} confirmed · Avg ${fmtMoney(bookingDiscountStats.avg)} · Max ${fmtMoney(bookingDiscountStats.max)}`, `${bookingDiscountStats.count} حجز مؤكد · المتوسط ${fmtMoney(bookingDiscountStats.avg)} · الأعلى ${fmtMoney(bookingDiscountStats.max)}`)}
                            icon="membership"
                            accent="#0891b2"
                        />
                        <DashboardMetric
                            label={t(lang, "4. Maintenance Duration", "4. مدة الصيانة")}
                            value={`${maintenanceDurationStats.avg.toFixed(1)}h`}
                            sub={t(lang, `${maintenanceRows.length} records · Min ${maintenanceDurationStats.min.toFixed(1)}h · Max ${maintenanceDurationStats.max.toFixed(1)}h`, `${maintenanceRows.length} سجل · الأدنى ${maintenanceDurationStats.min.toFixed(1)}س · الأعلى ${maintenanceDurationStats.max.toFixed(1)}س`)}
                            icon="maintenance"
                            accent="#d97706"
                        />
                        <DashboardMetric
                            label={t(lang, "5. Membership Plans", "5. خطط واشتراكات العضوية")}
                            value={fmtMoney(planPriceStats.avg)}
                            sub={t(lang, `${activeSubsCount} active subs · Min ${fmtMoney(planPriceStats.min)} · Max ${fmtMoney(planPriceStats.max)} · Avg discount ${planDiscountStats.avg.toFixed(0)}%`, `${activeSubsCount} اشتراك نشط · متوسط الخصم ${planDiscountStats.avg.toFixed(0)}%`)}
                            icon="plans"
                            accent="#7c3aed"
                        />
                        <DashboardMetric
                            label={t(lang, "6. Training Programs", "6. البرامج التدريبية")}
                            value={fmtMoney(trainingPriceStats.avg)}
                            sub={t(lang, `${trainingRows.length} programs · ${trainingEnrolledTotal} enrolled · Min ${fmtMoney(trainingPriceStats.min)} · Max ${fmtMoney(trainingPriceStats.max)}`, `${trainingRows.length} برنامج · ${trainingEnrolledTotal} متدرب مسجل`)}
                            icon="training"
                            accent="#2563eb"
                        />
                        <DashboardMetric
                            label={t(lang, "7. Coach Ratings", "7. تقييمات المدربين")}
                            value={`${ratingStats.avg.toFixed(2)} / 5`}
                            sub={t(lang, `${ratingRows.length} reviews · Min ${ratingStats.min} ★ · Max ${ratingStats.max} ★`, `${ratingRows.length} تقييم · الأدنى ${ratingStats.min} · الأعلى ${ratingStats.max}`)}
                            icon="ratings"
                            accent="#eab308"
                        />
                        <DashboardMetric
                            label={t(lang, "8. Tournaments", "8. البطولات")}
                            value={fmtMoney(tournamentPrizeStats.sum)}
                            sub={t(lang, `${tournamentRows.length} tournaments · Avg prize ${fmtMoney(tournamentPrizeStats.avg)} · Avg fee ${fmtMoney(tournamentFeeStats.avg)}`, `${tournamentRows.length} بطولة · متوسط الجائزة ${fmtMoney(tournamentPrizeStats.avg)}`)}
                            icon="tournaments"
                            accent="#e11d48"
                        />
                        <DashboardMetric
                            label={t(lang, "9. Wallet Volume", "9. حركة المحافظ")}
                            value={fmtMoney(walletAmountStats.sum)}
                            sub={t(lang, `${walletRows.length} txns · Avg ${fmtMoney(walletAmountStats.avg)} (Min ${fmtMoney(walletAmountStats.min)} · Max ${fmtMoney(walletAmountStats.max)})`, `${walletRows.length} عملية · متوسط ${fmtMoney(walletAmountStats.avg)}`)}
                            icon="wallet"
                            accent="#0d9488"
                        />
                        <DashboardMetric
                            label={t(lang, "10. Club People & Salaries", "10. الأعضاء والطاقم والرواتب")}
                            value={`${totalMembers + totalCoaches + totalAdmins + totalReferees}`}
                            sub={t(lang, `${totalMembers} members · ${totalCoaches} coaches · ${totalAdmins} admins · ${totalReferees} refs · Avg salary ${fmtMoney(overview.staff_avg_salary)}`, `${totalMembers} عضو · ${totalCoaches} مدرب · ${totalAdmins} مشرف · ${totalReferees} حكم`)}
                            icon="trainees"
                            accent="#4f46e5"
                        />
                    </div>

                    {/* Visual Managerial Breakdowns */}
                    <div className="adm-grid-2">
                        <BarBreakdownCard
                            title={t(lang, "Hourly Rate by Sport", "أسعار الملاعب حسب الرياضة")}
                            subtitle={t(lang, "Average, minimum, and maximum hourly court pricing.", "متوسط وأدنى وأعلى سعر ساعة لكل رياضة.")}
                            entries={sportCourtBreakdown.entries}
                            maxVal={sportCourtBreakdown.maxVal}
                            emptyText={t(lang, "No court pricing data.", "لا توجد بيانات ملاعب.")}
                            renderMeta={(item) => (
                                <>
                                    <strong>{sportLabel(item.sport, lang)} ({item.count})</strong>
                                    <span>{t(lang, "Avg", "متوسط")} {fmtMoney(item.avg)} ({fmtMoney(item.min)} – {fmtMoney(item.max)})</span>
                                </>
                            )}
                        />
                        <BarBreakdownCard
                            title={t(lang, "Booking Revenue by Sport", "إيرادات الحجوزات حسب الرياضة")}
                            subtitle={t(lang, "Total and average booking revenue per sport.", "إجمالي ومتوسط إيرادات الحجوزات لكل رياضة.")}
                            entries={sportBookingBreakdown.entries}
                            maxVal={sportBookingBreakdown.maxVal}
                            emptyText={t(lang, "No booking data yet.", "لا توجد حجوزات بعد.")}
                            fillGradient="linear-gradient(90deg, #16a34a, #22c55e)"
                            renderMeta={(item) => (
                                <>
                                    <strong>{sportLabel(item.sport, lang)} ({item.count})</strong>
                                    <span>{fmtMoney(item.sum)} ({t(lang, "Avg", "متوسط")} {fmtMoney(item.avg)})</span>
                                </>
                            )}
                        />
                        <BarBreakdownCard
                            title={t(lang, "Training Enrollments by Sport", "التسجيل في التدريب حسب الرياضة")}
                            subtitle={t(lang, "Enrolled trainees vs total program capacity.", "المتدربون المسجلون مقارنة بالسعة المتاحة.")}
                            entries={trainingSportBreakdown.entries}
                            maxVal={trainingSportBreakdown.maxVal}
                            emptyText={t(lang, "No training programs yet.", "لا توجد برامج تدريبية بعد.")}
                            fillGradient="linear-gradient(90deg, #2563eb, #60a5fa)"
                            renderMeta={(item) => (
                                <>
                                    <strong>{sportLabel(item.sport, lang)} ({item.programs})</strong>
                                    <span>{item.enrolled} / {item.capacity} {t(lang, "enrolled", "مسجل")}</span>
                                </>
                            )}
                        />
                        <BarBreakdownCard
                            title={t(lang, "Maintenance by Court", "الصيانة حسب الملعب")}
                            subtitle={t(lang, "Courts with the most maintenance schedules.", "الملاعب الأكثر تسجيلاً لمواعيد الصيانة.")}
                            entries={courtMaintBreakdown.entries}
                            maxVal={courtMaintBreakdown.maxVal}
                            emptyText={t(lang, "No maintenance records yet.", "لا توجد سجلات صيانة بعد.")}
                            fillGradient="linear-gradient(90deg, #d97706, #f59e0b)"
                            renderMeta={(item) => (
                                <>
                                    <strong>{item.name}</strong>
                                    <span>{item.count} {t(lang, "windows", "مرات")}</span>
                                </>
                            )}
                        />
                        <BarBreakdownCard
                            title={t(lang, "Wallet Activity by Type", "حركة المحفظة حسب النوع")}
                            subtitle={t(lang, "Total volume and average transaction amount by category.", "إجمالي ومتوسط قيمة العمليات حسب النوع.")}
                            entries={walletTypeBreakdown.entries}
                            maxVal={walletTypeBreakdown.maxVal}
                            emptyText={t(lang, "No wallet transactions yet.", "لا توجد حركات محفظة بعد.")}
                            fillGradient="linear-gradient(90deg, #0d9488, #2dd4bf)"
                            renderMeta={(item) => (
                                <>
                                    <strong>{t(lang, WALLET_TYPE_LABELS[item.type]?.en || item.type, WALLET_TYPE_LABELS[item.type]?.ar || item.type)} ({item.count})</strong>
                                    <span>{fmtMoney(item.sum)} ({t(lang, "Avg", "متوسط")} {fmtMoney(item.avg)})</span>
                                </>
                            )}
                        />
                        <BarBreakdownCard
                            title={t(lang, "Tournament Prizes by Sport", "جوائز البطولات حسب الرياضة")}
                            subtitle={t(lang, "Prize pools and average entry fees across sports.", "مجموع الجوائز ومتوسط رسوم الاشتراك حسب الرياضة.")}
                            entries={tournamentSportBreakdown.entries}
                            maxVal={tournamentSportBreakdown.maxVal}
                            emptyText={t(lang, "No tournaments yet.", "لا توجد بطولات بعد.")}
                            fillGradient="linear-gradient(90deg, #e11d48, #fb7185)"
                            renderMeta={(item) => (
                                <>
                                    <strong>{sportLabel(item.sport, lang)} ({item.count})</strong>
                                    <span>{fmtMoney(item.prizeStats.sum)} ({t(lang, "Avg fee", "متوسط الاشتراك")} {fmtMoney(item.feeStats.avg)})</span>
                                </>
                            )}
                        />
                    </div>
                </div>
            ) : (
                <div className="adm-card">
                    <div className="adm-toolbar">
                        <select
                            className="adm-input adm-select"
                            value={dataset}
                            onChange={(e) => handleDatasetChange(e.target.value)}
                            aria-label={t(lang, "Report dataset", "نوع التقرير")}
                        >
                            {Object.entries(DATASET_CONFIG).map(([key, cfg]) => (
                                <option key={key} value={key}>
                                    {t(lang, cfg.label.en, cfg.label.ar)}
                                </option>
                            ))}
                        </select>

                        <select
                            className="adm-input adm-select"
                            value={groupBy}
                            onChange={(e) => setGroupBy(e.target.value)}
                            aria-label={t(lang, "Group by", "تجميع حسب")}
                        >
                            {currentConfig.groupOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {t(lang, opt.en, opt.ar)}
                                </option>
                            ))}
                        </select>

                        <select
                            className="adm-input adm-select"
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            aria-label={t(lang, "Sort by", "فرز حسب")}
                        >
                            {currentConfig.sortOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {t(lang, opt.en, opt.ar)}
                                </option>
                            ))}
                        </select>

                        <button
                            type="button"
                            className="adm-btn adm-btn--ghost"
                            onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                        >
                            {sortDir === "asc" ? t(lang, "↑ Ascending", "↑ تصاعدي") : t(lang, "↓ Descending", "↓ تنازلي")}
                        </button>
                    </div>

                    {renderDetailedTable()}
                </div>
            )}
        </div>
    );
}
