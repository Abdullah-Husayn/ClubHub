import { useState, useEffect, useMemo, useCallback } from "react";
import { useRef } from "react";
import logo from "../../assets/logo.svg";
import AnimatedBackground from "../../components/AnimatedBackground";
import TournamentsSection from "./TournamentsSection";
import DashboardIcon from "../../components/DashboardIcon";
import DashboardMetric from "../../components/DashboardMetric";
import DashboardWelcome from "../../components/DashboardWelcome";
import DashboardSidebar from "../../components/DashboardSidebar";
import SharedNotificationCenter from "../../components/SharedNotificationCenter";
import { useConfirm } from "../../components/ConfirmProvider";
import { updateMyProfile } from "../../services/authApi";
import {
    fetchAdminProfile,
    fetchPendingCoaches,
    acceptCoach,
    createAdminAccount,
    fetchAdminTeam,
    fetchSports,
    createSport,
    deleteSport,
    fetchCourts,
    fetchCourtSlots,
    createCourt,
    updateCourt,
    updateCourtStatus,
    deleteOrCloseCourt,
    scheduleMaintenance,
    fetchCourtMaintenance,
    fetchAdminMaintenance,
    getCachedAdminMaintenance,
    manageActiveCourtMaintenance,
    cancelBookingAsAdmin,
    fetchMembershipPlans,
    fetchAdminWallet,
    fetchAdminWalletHistory,
    adjustAdminWallet,
    editAdminWalletTransaction,
    deleteAdminWalletTransaction,
    fetchAdminNotifications,
    markAdminNotificationsRead,
    createMembershipPlan,
    deleteMembershipPlan,
} from "../../services/adminApi";
import "../../styles/admin.css";
import "../../styles/dashboard-shell.css";

/* ─── Helpers ─────────────────────────────────────────────────── */
const t = (lang, en, ar) => (lang === "ar" ? ar : en);
function AdminPagination({ total, page, onChange, lang }) {
    const pages = Math.ceil(total / 10);
    if (pages <= 1) return null;
    const current = Math.min(page, pages);
    return <div className="adm-modal-actions" aria-label={t(lang, "List pagination", "صفحات القائمة")}><button className="adm-btn adm-btn--light" type="button" disabled={current <= 1} onClick={() => onChange(current - 1)}>{t(lang, "Previous", "السابق")}</button><span>{t(lang, `Page ${current} of ${pages}`, `صفحة ${current} من ${pages}`)}</span><button className="adm-btn adm-btn--light" type="button" disabled={current >= pages} onClick={() => onChange(current + 1)}>{t(lang, "Next", "التالي")}</button></div>;
}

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

const SPORT_VISUAL = {
    Football: { mark: "⚽", tint: "#168a55" }, Basketball: { mark: "🏀", tint: "#dc6b26" },
    Tennis: { mark: "🎾", tint: "#85a821" }, Padel: { mark: "🎾", tint: "#087f8c" },
    Volleyball: { mark: "🏐", tint: "#2874c8" }, Badminton: { mark: "🏸", tint: "#7544ae" },
    Squash: { mark: "🎾", tint: "#d2a600" }, Futsal: { mark: "⚽", tint: "#168a55" },
};

const sportLabel = (name, lang) =>
    lang === "ar" ? SPORT_AR[name] || name : name;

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

const fmtTime = (val) => {
    if (!val) return "—";
    const s = String(val);
    if (s.includes("T")) {
        const match = s.match(/T(\d{2}:\d{2})/);
        if (match) return match[1];
    }
    return s.slice(0, 5);
};

const localDateInput = (date = new Date()) => {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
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
    return {
        count: numbers.length,
        sum,
        min,
        max,
        avg: sum / numbers.length,
    };
};

const STATUS_BADGE = {
    available: { cls: "adm-badge--green", en: "Available", ar: "متاح" },
    booked: { cls: "adm-badge--blue", en: "Booked now", ar: "محجوز الآن" },
    maintenance: { cls: "adm-badge--amber", en: "Maintenance", ar: "صيانة" },
    closed: { cls: "adm-badge--red", en: "Closed", ar: "مغلق" },
    scheduled: { cls: "adm-badge--blue", en: "Scheduled", ar: "مجدول" },
    in_progress: { cls: "adm-badge--amber", en: "In Progress", ar: "قيد التنفيذ" },
    completed: { cls: "adm-badge--green", en: "Completed", ar: "مكتمل" },
    cancelled: { cls: "adm-badge--gray", en: "Cancelled", ar: "ملغي" },
};

function StatusBadge({ status, lang }) {
    const meta = STATUS_BADGE[status] || {
        cls: "adm-badge--gray",
        en: status || "—",
        ar: status || "—",
    };
    return <span className={`adm-badge ${meta.cls}`}>{t(lang, meta.en, meta.ar)}</span>;
}

/* ─── Icons ───────────────────────────────────────────────────── */

/* ─── Reusable UI Primitives ──────────────────────────────────── */
function StatCard({ label, value, sub, icon, accent }) {
    return <DashboardMetric label={label} value={value} sub={sub} icon={icon} accent={accent} />;
}

function Modal({ title, onClose, children, className = "", closeDisabled = false }) {
    return (
        <div className="adm-modal-overlay" role="dialog" aria-modal="true" onClick={() => !closeDisabled && onClose()}>
            <div className={`adm-modal ${className}`.trim()} onClick={(e) => e.stopPropagation()}>
                <div className="adm-modal-header">
                    <h3 className="adm-modal-title">{title}</h3>
                    <button type="button" className="adm-modal-close" onClick={onClose} aria-label="Close" disabled={closeDisabled}>
                        <DashboardIcon name="close" />
                    </button>
                </div>
                <div className="adm-modal-body">{children}</div>
            </div>
        </div>
    );
}

function AlertBanner({ feedback, onDismiss }) {
    if (!feedback) return null;
    return (
        <div className={`adm-alert adm-alert--${feedback.type || "info"} adm-alert--toast`} role={feedback.type === "success" ? "status" : "alert"}>
            <span>{feedback.text}</span>
            {onDismiss && (
                <button type="button" className="adm-alert-close" onClick={onDismiss} aria-label="Dismiss">
                    ×
                </button>
            )}
        </div>
    );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 1: OVERVIEW
   ═══════════════════════════════════════════════════════════════ */
function OverviewSection({
    adminName,
    profile,
    pendingCoaches,
    courts,
    sports,
    plans,
    onNavigate,
    onApproveCoach,
    approvingCoachId,
    lang,
}) {
    const availableCount = courts.filter((c) => c.status === "available").length;
    const unavailableCount = courts.length - availableCount;

    return (
        <div className="adm-section">
            <DashboardWelcome
                eyebrow={t(lang, "ClubHub Control Center", "\u0645\u0631\u0643\u0632 \u0625\u062f\u0627\u0631\u0629 ClubHub")}
                title={t(lang, `Welcome back, ${adminName}`, `\u0645\u0631\u062d\u0628\u0627\u064b \u0628\u0639\u0648\u062f\u062a\u0643\u060c ${adminName}`)}
                description={t(lang, "Review coach applications, manage club courts and maintenance, hire administrators, and follow club activity.", "\u0631\u0627\u062c\u0639 \u0637\u0644\u0628\u0627\u062a \u0627\u0644\u0645\u062f\u0631\u0628\u064a\u0646\u060c \u0648\u0623\u062f\u0631 \u0627\u0644\u0645\u0644\u0627\u0639\u0628 \u0648\u0627\u0644\u0635\u064a\u0627\u0646\u0629\u060c \u0648\u062a\u0627\u0628\u0639 \u0646\u0634\u0627\u0637 \u0627\u0644\u0646\u0627\u062f\u064a.")}
                actions={[
                    { label: t(lang, `Review Coaches${pendingCoaches.length ? ` (${pendingCoaches.length})` : ""}`, "\u0645\u0631\u0627\u062c\u0639\u0629 \u0627\u0644\u0645\u062f\u0631\u0628\u064a\u0646"), onClick: () => onNavigate("coaches") },
                    { label: t(lang, "Manage Courts", "\u0625\u062f\u0627\u0631\u0629 \u0627\u0644\u0645\u0644\u0627\u0639\u0628"), onClick: () => onNavigate("courts") },
                ]}
            />

            <div className="adm-stats-grid">
                <StatCard
                    label={t(lang, "Pending Coaches", "مدربون بانتظار الموافقة")}
                    value={pendingCoaches.length}
                    sub={t(lang, "Awaiting review", "بانتظار المراجعة")}
                    icon="coaches"
                    accent="#d97706"
                />
                <StatCard
                    label={t(lang, "Club Courts", "ملاعب النادي")}
                    value={courts.length}
                    sub={t(
                        lang,
                        `${availableCount} available · ${unavailableCount} unavailable`,
                        `${availableCount} متاح · ${unavailableCount} غير متاح`
                    )}
                    icon="courts"
                    accent="#365cf5"
                />
                <StatCard
                    label={t(lang, "Sports Offered", "الرياضات المتاحة")}
                    value={sports.length}
                    sub={t(lang, "Active club categories", "أقسام النادي النشطة")}
                    icon="tournaments"
                    accent="#2563eb"
                />
                <StatCard
                    label={t(lang, "Membership Tiers", "باقات العضوية")}
                    value={plans.length}
                    sub={t(lang, "Configured plans", "الخطط المتوفرة")}
                    icon="membership"
                    accent="#7c3aed"
                />
            </div>

            <div className="adm-grid-2">
                {/* Pending Coach Queue */}
                <div className="adm-card">
                    <div className="adm-card-head">
                        <div>
                            <h3 className="adm-card-title">{t(lang, "Coach Approval Queue", "طلبات انضمام المدربين")}</h3>
                            <p className="adm-card-sub">
                                {t(lang, "Approve coaches so they can access their dashboard.", "اعتمد المدربين ليتمكنوا من تسجيل الدخول.")}
                            </p>
                        </div>
                        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => onNavigate("coaches")}>
                            {t(lang, "View all", "عرض الكل")}
                        </button>
                    </div>

                    {pendingCoaches.length === 0 ? (
                        <p className="adm-empty">{t(lang, "No coaches pending approval right now.", "لا توجد طلبات مدربين معلقة حالياً.")}</p>
                    ) : (
                        pendingCoaches.slice(0, 4).map((coach) => {
                            const fullName = `${coach.first_name || ""} ${coach.last_name || ""}`.trim() || coach.user_name;
                            const sport = sportLabel(coach.sport_name || coach.sport || "—", lang);
                            return (
                                <div key={coach.user_id} className="adm-list-row">
                                    <div>
                                        <strong>{fullName}</strong>
                                        <small>
                                            {sport} · {coach.email}
                                        </small>
                                    </div>
                                    <button
                                        type="button"
                                        className="adm-btn adm-btn--primary adm-btn--sm"
                                        disabled={approvingCoachId === coach.user_id}
                                        onClick={() => onApproveCoach(coach.user_id)}
                                    >
                                        {approvingCoachId === coach.user_id
                                            ? t(lang, "Approving...", "جاري الاعتماد...")
                                            : t(lang, "Approve", "اعتماد")}
                                    </button>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Courts Snapshot */}
                <div className="adm-card">
                    <div className="adm-card-head">
                        <div>
                            <h3 className="adm-card-title">{t(lang, "Courts Snapshot", "ملخص الملاعب")}</h3>
                            <p className="adm-card-sub">
                                {t(lang, "Current status and hourly rate per court.", "الحالة الحالية والسعر بالساعة لكل ملعب.")}
                            </p>
                        </div>
                        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => onNavigate("courts")}>
                            {t(lang, "Manage", "إدارة")}
                        </button>
                    </div>

                    {courts.length === 0 ? (
                        <p className="adm-empty">{t(lang, "No courts found.", "لا توجد ملاعب مسجلة.")}</p>
                    ) : (
                        courts.slice(0, 5).map((court) => (
                            <div key={court.court_id} className="adm-list-row">
                                <div>
                                    <strong>{court.name}</strong>
                                    <small>
                                        {sportLabel(court.sport_name, lang)} · {fmtMoney(court.price_per_hour)}
                                    </small>
                                </div>
                                <StatusBadge status={court.status} lang={lang} />
                            </div>
                        ))
                    )}
                </div>
            </div>

        </div>
    );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 2: COACH APPROVALS
   ═══════════════════════════════════════════════════════════════ */
function CoachesSection({ pendingCoaches, onApproveCoach, approvingCoachId, onRefresh, refreshing, lang }) {
    const [search, setSearch] = useState("");
    const [sportFilter, setSportFilter] = useState("all");

    const availableSports = useMemo(() => {
        const set = new Set();
        for (const c of pendingCoaches) {
            const s = c.sport_name || c.sport;
            if (s) set.add(s);
        }
        return Array.from(set).sort();
    }, [pendingCoaches]);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return pendingCoaches.filter((c) => {
            const sport = c.sport_name || c.sport || "";
            if (sportFilter !== "all" && sport !== sportFilter) return false;
            if (!q) return true;
            const fullName = `${c.first_name || ""} ${c.last_name || ""}`.toLowerCase();
            return (
                fullName.includes(q) ||
                (c.user_name || "").toLowerCase().includes(q) ||
                (c.email || "").toLowerCase().includes(q) ||
                sport.toLowerCase().includes(q)
            );
        });
    }, [pendingCoaches, search, sportFilter]);

    return (
        <div className="adm-section">
            <div className="adm-page-header">
                <div>
                    <h2 className="adm-page-title">{t(lang, "Coach Approvals", "اعتماد المدربين")}</h2>
                    <p className="adm-page-sub">
                        {t(
                            lang,
                            "Review newly registered coaches and activate their accounts so they can log in and create programs.",
                            "راجع طلبات المدربين الجدد وفعّل حساباتهم ليتمكنوا من تسجيل الدخول وإنشاء البرامج."
                        )}
                    </p>
                </div>
                <div className="adm-header-actions">
                    <button type="button" className="adm-btn adm-btn--ghost" onClick={onRefresh} disabled={refreshing}>
                        <DashboardIcon name="refresh" />
                        <span>{refreshing ? t(lang, "Refreshing...", "جاري التحديث...") : t(lang, "Refresh", "تحديث")}</span>
                    </button>
                </div>
            </div>

            <div className="adm-toolbar">
                <div className="adm-search-wrap">
                    <span className="adm-search-icon"><DashboardIcon name="search" /></span>
                    <input
                        type="text"
                        className="adm-input adm-search-input"
                        placeholder={t(lang, "Search by name, username, email, or sport...", "ابحث بالاسم أو اسم المستخدم أو البريد أو الرياضة...")}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <select
                    className="adm-input adm-select"
                    value={sportFilter}
                    onChange={(e) => setSportFilter(e.target.value)}
                    aria-label={t(lang, "Filter by sport", "تصفية حسب الرياضة")}
                >
                    <option value="all">{t(lang, "All Sports", "كل الرياضات")}</option>
                    {availableSports.map((s) => (
                        <option key={s} value={s}>
                            {sportLabel(s, lang)}
                        </option>
                    ))}
                </select>
            </div>

            {filtered.length === 0 ? (
                <div className="adm-card">
                    <p className="adm-empty">
                        {pendingCoaches.length === 0
                            ? t(lang, "All coach applications have been reviewed! No pending coaches.", "تمت مراجعة جميع طلبات المدربين! لا توجد طلبات معلقة.")
                            : t(lang, "No pending coaches match your search filters.", "لا يوجد مدربون يطابقون معايير البحث.")}
                    </p>
                </div>
            ) : (
                <div className="adm-coach-grid">
                    {filtered.map((coach) => {
                        const fullName = `${coach.first_name || ""} ${coach.last_name || ""}`.trim() || coach.user_name;
                        const initials = fullName
                            .split(" ")
                            .filter(Boolean)
                            .map((w) => w[0])
                            .slice(0, 2)
                            .join("")
                            .toUpperCase();
                        const sport = coach.sport_name || coach.sport || "—";
                        const busy = approvingCoachId === coach.user_id;

                        return (
                            <article key={coach.user_id} className="adm-coach-card">
                                <div className="adm-coach-top">
                                    <div className="adm-coach-avatar">{initials || "C"}</div>
                                    <div>
                                        <h3 className="adm-coach-name">{fullName}</h3>
                                        <p className="adm-coach-handle">@{coach.user_name}</p>
                                    </div>
                                    <span className="adm-badge adm-badge--amber" style={{ marginInlineStart: "auto" }}>
                                        {t(lang, "Pending", "قيد المراجعة")}
                                    </span>
                                </div>

                                <div className="adm-coach-meta">
                                    <span>
                                        <strong>{t(lang, "Sport:", "الرياضة:")}</strong> {sportLabel(sport, lang)}
                                    </span>
                                    <span>
                                        <strong>{t(lang, "Email:", "البريد:")}</strong> {coach.email}
                                    </span>
                                    <span dir="ltr" style={{ textAlign: lang === "ar" ? "right" : "left" }}>
                                        <strong>{t(lang, "Phone:", "الهاتف:")}</strong> {coach.phone || "—"}
                                    </span>
                                    <span>
                                        <strong>{t(lang, "Registered:", "تاريخ التسجيل:")}</strong> {fmtDate(coach.created_at, lang)}
                                    </span>
                                </div>

                                {coach.bio && <p className="adm-coach-bio">{coach.bio}</p>}

                                <div className="adm-coach-actions">
                                    <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                                        {t(lang, "Ready for activation", "جاهز للتفعيل")}
                                    </span>
                                    <button
                                        type="button"
                                        className="adm-btn adm-btn--primary"
                                        disabled={busy}
                                        onClick={() => onApproveCoach(coach.user_id)}
                                    >
                                        {busy ? t(lang, "Approving...", "جاري الاعتماد...") : t(lang, "Approve Coach", "اعتماد المدرب")}
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 3: COURTS & SPORTS MANAGEMENT
   ═══════════════════════════════════════════════════════════════ */
function CourtsSection({ courts, sports, onReloadCourts, showFeedback, lang }) {
    const confirm = useConfirm();
    const [search, setSearch] = useState("");
    const [sportFilter, setSportFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [courtPage, setCourtPage] = useState(1);
    const [courtModal, setCourtModal] = useState(null); // { mode: 'add' | 'edit', court?: ... }
    const [slotsModal, setSlotsModal] = useState(null); // { court, date, loading, slots, error }
    const [maintenanceModalCourt, setMaintenanceModalCourt] = useState(null);
    const [maintenanceReason, setMaintenanceReason] = useState("");
    const [maintenanceStartDate, setMaintenanceStartDate] = useState("");
    const [maintenanceStartTime, setMaintenanceStartTime] = useState("");
    const [maintenanceEndDate, setMaintenanceEndDate] = useState("");
    const [maintenanceEndTime, setMaintenanceEndTime] = useState("");
    const [statusBusyCourtId, setStatusBusyCourtId] = useState(null);
    const [maintenanceErrors, setMaintenanceErrors] = useState({});
    const [maintenanceConflicts, setMaintenanceConflicts] = useState([]);
    const [maintenanceId, setMaintenanceId] = useState(null);
    const [maintenanceCreated, setMaintenanceCreated] = useState(false);
    const [cancellingConflictId, setCancellingConflictId] = useState(null);
    const maintenanceSubmitRef = useRef(false);

    // Modal form state
    const [formName, setFormName] = useState("");
    const [formSportId, setFormSportId] = useState("");
    const [formPrice, setFormPrice] = useState("");
    const [formStatus, setFormStatus] = useState("available");
    const [formErrors, setFormErrors] = useState({});
    const [saving, setSaving] = useState(false);

    const openAddModal = () => {
        setFormName("");
        setFormSportId(sports[0]?.sport_id ? String(sports[0].sport_id) : "");
        setFormPrice("");
        setFormStatus("available");
        setFormErrors({});
        setCourtModal({ mode: "add" });
    };

    const openEditModal = (court) => {
        const matchedSport =
            court.sport_id ||
            sports.find((s) => s.name === court.sport_name)?.sport_id ||
            "";
        setFormName(court.name || "");
        setFormSportId(String(matchedSport));
        setFormPrice(String(court.price_per_hour ?? ""));
        setFormStatus(court.status === "closed" ? "closed" : "available");
        setFormErrors({});
        setCourtModal({ mode: "edit", court });
    };

    const chooseCourtStatus = async (court, status) => {
        if (status === "maintenance") {
            const start = new Date();
            start.setMinutes(start.getMinutes() + 5, 0, 0);
            const deadline = new Date();
            deadline.setTime(start.getTime() + 4 * 60 * 60 * 1000);
            setMaintenanceModalCourt(court);
            setMaintenanceReason("");
            setMaintenanceStartDate(localDateInput(start));
            setMaintenanceStartTime(`${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`);
            setMaintenanceEndDate(localDateInput(deadline));
            setMaintenanceEndTime(`${String(deadline.getHours()).padStart(2, "0")}:${String(deadline.getMinutes()).padStart(2, "0")}`);
            setMaintenanceErrors({});
            setMaintenanceConflicts([]);
            setMaintenanceId(null);
            setMaintenanceCreated(false);
            return;
        }
        setStatusBusyCourtId(court.court_id);
        try {
            await updateCourtStatus(court.court_id, status);
            await onReloadCourts();
        } catch (err) {
            showFeedback("error", err.message || t(lang, "Could not update court status.", "تعذر تحديث حالة الملعب."));
        } finally {
            setStatusBusyCourtId(null);
        }
    };

    const submitCourtMaintenance = async (event) => {
        event.preventDefault();
        if (maintenanceSubmitRef.current || maintenanceCreated) return;
        const start = new Date(`${maintenanceStartDate}T${maintenanceStartTime}`);
        const deadline = new Date(`${maintenanceEndDate}T${maintenanceEndTime}`);
        const errors = {};
        if (!maintenanceReason.trim() || maintenanceReason.trim().length < 3) errors.reason = t(lang, "Add a short reason (at least 3 characters).", "اكتب سبب الصيانة (٣ أحرف على الأقل)." );
        if (Number.isNaN(start.getTime()) || start <= new Date()) errors.start = t(lang, "Choose a start time in the future.", "اختر وقت بداية في المستقبل.");
        if (Number.isNaN(deadline.getTime()) || deadline <= start) errors.deadline = t(lang, "Choose an end time after the start time.", "اختر وقت انتهاء بعد وقت البداية.");
        setMaintenanceErrors(errors);
        if (Object.keys(errors).length) return;

        maintenanceSubmitRef.current = true;
        setSaving(true);
        try {
            const result = await scheduleMaintenance({
                courtId: maintenanceModalCourt.court_id,
                startDate: start.toISOString(),
                endDate: deadline.toISOString(),
                reason: maintenanceReason.trim(),
            });
            const conflicts = result.conflictingBookings || [];
            setMaintenanceConflicts(conflicts);
            setMaintenanceId(result.maintenance?.maintenance_id || null);
            setMaintenanceCreated(true);
            await Promise.allSettled([onReloadCourts(), fetchAdminMaintenance(1)]);
            showFeedback(conflicts.length ? "warning" : "success", conflicts.length
                ? t(lang, `Maintenance scheduled. ${conflicts.length} existing booking(s) need review below.`, `تمت جدولة الصيانة. يوجد ${conflicts.length} حجز متعارض يحتاج مراجعتك بالأسفل.`)
                : t(lang, "Maintenance scheduled.", "تمت جدولة الصيانة."));
            if (!conflicts.length) setMaintenanceModalCourt(null);
        } catch (err) {
            showFeedback("error", err.message || t(lang, "Could not start maintenance.", "تعذر بدء الصيانة."));
        } finally {
            maintenanceSubmitRef.current = false;
            setSaving(false);
        }
    };

    const cancelCourtMaintenance = async () => {
        if (!maintenanceId) {
            setMaintenanceModalCourt(null);
            return;
        }
        setSaving(true);
        try {
            await manageActiveCourtMaintenance(maintenanceId, "cancel");
            setMaintenanceModalCourt(null);
            await Promise.allSettled([onReloadCourts(), fetchAdminMaintenance(1)]);
            showFeedback("success", t(lang, "Maintenance was cancelled.", "تم إلغاء الصيانة."));
        } catch (err) {
            showFeedback("error", err.message || t(lang, "Could not cancel maintenance.", "تعذر إلغاء الصيانة."));
        } finally { setSaving(false); }
    };

    const cancelMaintenanceConflict = async (booking) => {
        setCancellingConflictId(booking.booking_id);
        try {
            const result = await cancelBookingAsAdmin(booking.booking_id, "maintenance");
            setMaintenanceConflicts((current) => current.filter((item) => item.booking_id !== booking.booking_id));
            const refunded = result.cancellation?.refunded_amount ?? booking.final_price;
            showFeedback("success", t(lang, `${fmtMoney(refunded)} refunded to ${booking.member_name}; they were notified.`, `تم رد ${fmtMoney(refunded)} إلى ${booking.member_name} وإخطاره بإلغاء الحجز.`));
        } catch (err) {
            showFeedback("error", err.message || t(lang, "Could not cancel and refund this booking.", "تعذر إلغاء الحجز ورد المبلغ."));
        } finally { setCancellingConflictId(null); }
    };

    const handleSaveCourt = async (e) => {
        e.preventDefault();
        const errs = {};
        if (!formName.trim() || formName.trim().length < 2) {
            errs.name = t(lang, "Enter a court name (at least 2 characters).", "أدخل اسم الملعب (حرفين على الأقل).");
        }
        if (!formSportId) {
            errs.sportId = t(lang, "Select a sport for this court.", "اختر الرياضة الخاصة بهذا الملعب.");
        }
        const parsedPrice = Number(formPrice);
        if (formPrice === "" || Number.isNaN(parsedPrice) || parsedPrice < 0) {
            errs.price = t(lang, "Enter a valid non-negative hourly price.", "أدخل سعراً صحيحاً للساعة (0 أو أكثر).");
        }
        setFormErrors(errs);
        if (Object.keys(errs).length > 0) return;

        setSaving(true);
        try {
            if (courtModal.mode === "add") {
                await createCourt({
                    name: formName.trim(),
                    sportId: parseInt(formSportId, 10),
                    pricePerHour: parsedPrice,
                });
                showFeedback("success", t(lang, `Court "${formName.trim()}" added successfully.`, `تمت إضافة الملعب "${formName.trim()}" بنجاح.`));
            } else {
                await updateCourt(courtModal.court.court_id, {
                    name: formName.trim(),
                    sportId: parseInt(formSportId, 10),
                    pricePerHour: parsedPrice,
                });
                if (["available", "closed"].includes(courtModal.court.status) && formStatus !== courtModal.court.status) {
                    await updateCourtStatus(courtModal.court.court_id, formStatus);
                }
                showFeedback("success", t(lang, `Court "${formName.trim()}" updated successfully.`, `تم تحديث الملعب "${formName.trim()}" بنجاح.`));
            }
            setCourtModal(null);
            await onReloadCourts();
        } catch (err) {
            showFeedback("error", err.message || t(lang, "Failed to save court.", "تعذر حفظ بيانات الملعب."));
        } finally {
            setSaving(false);
        }
    };

    const openSlotsModal = async (court, date = localDateInput()) => {
        setSlotsModal({ court, date, loading: true, slots: [], error: "" });
        try {
            const data = await fetchCourtSlots(court.court_id, date);
            setSlotsModal({ court, date, loading: false, slots: data.slots || [], error: "" });
        } catch (err) {
            setSlotsModal({
                court,
                date,
                loading: false,
                slots: [],
                error: err.message || t(lang, "Failed to load court slots.", "تعذر تحميل مواعيد الملعب."),
            });
        }
    };

    const filteredCourts = useMemo(() => {
        const q = search.trim().toLowerCase();
        return courts.filter((c) => {
            if (sportFilter !== "all" && String(c.sport_id) !== sportFilter && c.sport_name !== sportFilter) {
                return false;
            }
            if (statusFilter !== "all" && c.status !== statusFilter) return false;
            if (!q) return true;
            return (
                (c.name || "").toLowerCase().includes(q) ||
                (c.sport_name || "").toLowerCase().includes(q)
            );
        });
    }, [courts, search, sportFilter, statusFilter]);
    const courtPageCount = Math.max(1, Math.ceil(filteredCourts.length / 10));
    const visibleCourts = filteredCourts.slice((Math.min(courtPage, courtPageCount) - 1) * 10, Math.min(courtPage, courtPageCount) * 10);

    return (
        <div className="adm-section">
            <div className="adm-page-header">
                <div>
                    <h2 className="adm-page-title">{t(lang, "Courts", "\u0627\u0644\u0645\u0644\u0627\u0639\u0628")}</h2>
                    <p className="adm-page-sub">
                        {t(
                            lang,
                            "Add new courts, update hourly pricing, inspect daily availability slots, or change court status.",
                            "أضف ملاعب جديدة، وحدّث الأسعار بالساعة، واستعرض المواعيد المتاحة، أو غيّر حالة الملعب."
                        )}
                    </p>
                </div>
                <div className="adm-header-actions">
                    <button type="button" className="adm-btn adm-btn--primary" onClick={openAddModal}>
                        <DashboardIcon name="plus" />
                        <span>{t(lang, "Add Court", "إضافة ملعب")}</span>
                    </button>
                </div>
            </div>

            <div className="adm-toolbar">
                <div className="adm-search-wrap">
                    <span className="adm-search-icon"><DashboardIcon name="search" /></span>
                    <input
                        type="text"
                        className="adm-input adm-search-input"
                        placeholder={t(lang, "Search courts by name or sport...", "ابحث باسم الملعب أو الرياضة...")}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <label className="adm-court-filter">
                    <span>{t(lang, "Sport", "الرياضة")}</span>
                    <select className="adm-input adm-select" value={sportFilter} onChange={(e) => setSportFilter(e.target.value)}>
                        <option value="all">{t(lang, "All sports", "كل الرياضات")}</option>
                        {sports.map((s) => <option key={s.sport_id} value={String(s.sport_id)}>{sportLabel(s.name, lang)}</option>)}
                    </select>
                </label>
                <label className="adm-court-filter">
                    <span>{t(lang, "Status", "الحالة")}</span>
                    <select className="adm-input adm-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                        <option value="all">{t(lang, "All statuses", "كل الحالات")}</option>
                        <option value="available">{t(lang, "Available", "متاح")}</option>
                        <option value="booked">{t(lang, "Booked now", "محجوز الآن")}</option>
                        <option value="scheduled">{t(lang, "Maintenance scheduled", "صيانة مجدولة")}</option>
                        <option value="maintenance">{t(lang, "In maintenance", "تحت الصيانة")}</option>
                        <option value="closed">{t(lang, "Closed", "مغلق")}</option>
                    </select>
                </label>
                <span className="adm-court-result-count">{t(lang, `Showing ${filteredCourts.length} of ${courts.length} courts`, `عرض ${filteredCourts.length} من ${courts.length} ملعب`)}</span>
            </div>

            {filteredCourts.length === 0 ? (
                <div className="adm-card adm-court-empty">
                    <span className="adm-court-empty-icon"><DashboardIcon name="courtSearch" size={25} /></span>
                    <h3>{courts.length === 0 ? t(lang, "No courts added yet", "لم تتم إضافة ملاعب بعد") : t(lang, "No courts found", "لم يتم العثور على ملاعب")}</h3>
                    <p className="adm-empty">{courts.length === 0
                        ? t(lang, "Add your first court to start managing availability and maintenance.", "أضف أول ملعب لبدء إدارة الإتاحة والصيانة.")
                        : t(lang, "Try another search or clear the filters to see all courts.", "جرّب بحثاً آخر أو امسح عوامل التصفية لعرض كل الملاعب.")}</p>
                    <button type="button" className="adm-btn adm-btn--primary adm-btn--sm" onClick={courts.length === 0 ? openAddModal : () => { setSearch(""); setSportFilter("all"); setStatusFilter("all"); }}>
                        {courts.length === 0 ? t(lang, "Add your first court", "أضف أول ملعب") : t(lang, "Clear filters", "مسح عوامل التصفية")}
                    </button>
                </div>
            ) : (
                <>
                <div className="adm-court-grid">
                    {visibleCourts.map((court) => {
                        return (
                            <article key={court.court_id} className="adm-court-card">
                                <div className="adm-court-card-head">
                                    <div className="adm-court-title-wrap">
                                        <span className="adm-sport-mark" style={{ "--sport-accent": SPORT_VISUAL[court.sport_name]?.tint || "#365cf5" }} aria-hidden="true">{SPORT_VISUAL[court.sport_name]?.mark || "🏅"}</span>
                                        <div>
                                        <h3 className="adm-court-title">{court.name}</h3>
                                        <span className="adm-court-sport">{sportLabel(court.sport_name, lang)}</span>
                                        </div>
                                    </div>
                                    <StatusBadge status={court.status} lang={lang} />
                                </div>

                                <div className="adm-court-price">
                                    {fmtMoney(court.price_per_hour)} <small>/ {t(lang, "hour", "ساعة")}</small>
                                </div>

                                <p className="adm-court-status-note">
                                    {court.status === "scheduled"
                                        ? t(lang, "Maintenance is scheduled. The court will block bookings during the selected period.", "الصيانة مجدولة وسيتم إيقاف الحجز خلال الفترة المحددة.")
                                        : court.status === "maintenance"
                                        ? t(lang, "This court is under maintenance now.", "الملعب تحت الصيانة الآن.")
                                        : court.status === "closed"
                                        ? t(lang, "This court is closed to bookings.", "الملعب مغلق للحجز.")
                                        : t(lang, "This court is ready for bookings.", "الملعب متاح للحجز.")}
                                </p>

                                <div className="adm-court-footer adm-court-actions">
                                    <div className="adm-court-status-actions" role="group" aria-label={t(lang, "Set court status", "تحديد حالة الملعب")}>
                                        {[["available", "Available", "متاح"], ["maintenance", "Maintenance", "صيانة"], ["closed", "Closed", "مغلق"]].map(([value, en, ar]) => (
                                            <button key={value} type="button" className={`adm-court-state-button adm-court-state-button--${value} ${court.status === value ? "is-active" : ""} ${statusBusyCourtId === court.court_id ? "is-saving" : ""}`} aria-pressed={court.status === value} disabled={statusBusyCourtId === court.court_id || court.status === "maintenance"} onClick={() => chooseCourtStatus(court, value)}>
                                                {statusBusyCourtId === court.court_id && value !== "maintenance" ? t(lang, "Saving…", "جارٍ الحفظ…") : t(lang, en, ar)}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="adm-row-actions">
                                        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => openSlotsModal(court)}>
                                            {t(lang, "View slots", "عرض المواعيد")}
                                        </button>
                                        <button
                                            type="button"
                                            className="adm-btn adm-btn--ghost adm-btn--sm"
                                            onClick={() => openEditModal(court)}
                                        >
                                            {t(lang, "Edit", "تعديل")}
                                        </button>
                                        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={async () => {
                                            const accepted = await confirm({ title: t(lang, "Remove court?", "إزالة الملعب؟"), message: t(lang, `Remove ${court.name} from bookings?`, `إزالة ${court.name} من الحجوزات؟`), confirmLabel: t(lang, "Remove", "إزالة"), cancelLabel: t(lang, "Cancel", "إلغاء"), danger: true });
                                            if (!accepted) return;
                                            try { await deleteOrCloseCourt(court.court_id); await onReloadCourts(); showFeedback("success", t(lang, "Court removed from active booking.", "تمت إزالة الملعب من الحجوزات.")); }
                                            catch (err) { showFeedback("error", err.message || t(lang, "Could not remove court.", "تعذر إزالة الملعب.")); }
                                        }}>{t(lang, "Remove", "إزالة")}</button>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
                <AdminPagination total={filteredCourts.length} page={courtPage} onChange={setCourtPage} lang={lang} />
                </>
            )}

            {/* Add / Edit Court Modal */}
            {courtModal && (
                <Modal
                    title={
                        courtModal.mode === "add"
                            ? t(lang, "Add a New Court", "إضافة ملعب جديد")
                            : t(lang, "Edit Court Details", "تعديل بيانات الملعب")
                    }
                    onClose={() => !saving && setCourtModal(null)}
                >
                    <form className="adm-form" onSubmit={handleSaveCourt} noValidate>
                        <div className="adm-form-group">
                            <label htmlFor="court-name-input">{t(lang, "Court Name", "اسم الملعب")}</label>
                            <input
                                id="court-name-input"
                                type="text"
                                className={`adm-input ${formErrors.name ? "has-error" : ""}`}
                                placeholder={t(lang, "e.g. Center Court (Clay)", "مثال: الملعب الرئيسي")}
                                value={formName}
                                onChange={(e) => {
                                    setFormName(e.target.value);
                                    if (formErrors.name) setFormErrors((p) => ({ ...p, name: "" }));
                                }}
                                disabled={saving}
                            />
                            {formErrors.name && <p className="adm-field-error">{formErrors.name}</p>}
                        </div>

                        <div className="adm-form-row">
                            <div className="adm-form-group">
                                <label htmlFor="court-sport-select">{t(lang, "Sport", "الرياضة")}</label>
                                <select
                                    id="court-sport-select"
                                    className={`adm-input adm-select ${formErrors.sportId ? "has-error" : ""}`}
                                    value={formSportId}
                                    onChange={(e) => {
                                        setFormSportId(e.target.value);
                                        if (formErrors.sportId) setFormErrors((p) => ({ ...p, sportId: "" }));
                                    }}
                                    disabled={saving}
                                >
                                    <option value="">{t(lang, "Choose a sport...", "اختر رياضة...")}</option>
                                    {sports.map((s) => (
                                        <option key={s.sport_id} value={String(s.sport_id)}>
                                            {sportLabel(s.name, lang)}
                                        </option>
                                    ))}
                                </select>
                                {formErrors.sportId && <p className="adm-field-error">{formErrors.sportId}</p>}
                            </div>

                            <div className="adm-form-group">
                                <label htmlFor="court-price-input">{t(lang, "Hourly Rate (EGP)", "السعر للساعة (جنيه)")}</label>
                                <input
                                    id="court-price-input"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    className={`adm-input ${formErrors.price ? "has-error" : ""}`}
                                    placeholder="200.00"
                                    value={formPrice}
                                    onChange={(e) => {
                                        setFormPrice(e.target.value);
                                        if (formErrors.price) setFormErrors((p) => ({ ...p, price: "" }));
                                    }}
                                    disabled={saving}
                                />
                                {formErrors.price && <p className="adm-field-error">{formErrors.price}</p>}
                            </div>
                        </div>

                        {courtModal.mode === "edit" && (
                            <div className="adm-form-group">
                                <span className="adm-court-control-label">{t(lang, "Availability", "الإتاحة")}</span>
                                {["scheduled", "maintenance"].includes(courtModal.court.status) ? (
                                    <p className="adm-court-status-note">{t(lang, "Availability is managed automatically by the maintenance schedule.", "الإتاحة تُدار تلقائيًا حسب جدول الصيانة.")}</p>
                                ) : (
                                    <div className="adm-court-availability-picker" role="group" aria-label={t(lang, "Court availability", "إتاحة الملعب")}>
                                        {["available", "closed"].map((status) => (
                                            <button key={status} type="button" className={formStatus === status ? "is-active" : ""} aria-pressed={formStatus === status} onClick={() => setFormStatus(status)}>
                                                {status === "available" ? t(lang, "Available for bookings", "متاح للحجز") : t(lang, "Closed to bookings", "مغلق للحجز")}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="adm-modal-actions">
                            <button
                                type="button"
                                className="adm-btn adm-btn--ghost"
                                onClick={() => setCourtModal(null)}
                                disabled={saving}
                            >
                                {t(lang, "Cancel", "إلغاء")}
                            </button>
                            <button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>
                                {saving
                                    ? t(lang, "Saving...", "جاري الحفظ...")
                                    : courtModal.mode === "add"
                                    ? t(lang, "Create Court", "إنشاء الملعب")
                                    : t(lang, "Save Changes", "حفظ التعديلات")}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {maintenanceModalCourt && (
                <Modal title={t(lang, `Schedule maintenance · ${maintenanceModalCourt.name}`, `جدولة صيانة · ${maintenanceModalCourt.name}`)} onClose={() => !saving && (maintenanceCreated ? cancelCourtMaintenance() : setMaintenanceModalCourt(null))} closeDisabled={saving}>
                    <form className="adm-form" onSubmit={submitCourtMaintenance} noValidate>
                        <p className="adm-card-sub">{t(lang, "Choose when maintenance starts and ends. The court cannot be booked during this period.", "اختر موعد بداية الصيانة ونهايتها. لن يكون الملعب متاحًا للحجز خلال هذه الفترة.")}</p>
                        <div className="adm-form-group">
                            <label htmlFor="court-maintenance-start">{t(lang, "Maintenance starts", "بداية الصيانة")}</label>
                            <div className="adm-maintenance-datetime">
                                <input id="court-maintenance-start" type="date" min={localDateInput()} className={`adm-input ${maintenanceErrors.start ? "has-error" : ""}`} value={maintenanceStartDate} onChange={(event) => setMaintenanceStartDate(event.target.value)} disabled={saving} />
                                <input aria-label={t(lang, "Start time", "وقت البداية")} type="time" className={`adm-input ${maintenanceErrors.start ? "has-error" : ""}`} value={maintenanceStartTime} onChange={(event) => setMaintenanceStartTime(event.target.value)} disabled={saving} />
                            </div>
                            {maintenanceErrors.start && <p className="adm-field-error">{maintenanceErrors.start}</p>}
                        </div>
                        <div className="adm-form-group">
                            <label htmlFor="court-maintenance-deadline">{t(lang, "Maintenance ends", "نهاية الصيانة")}</label>
                            <div className="adm-maintenance-datetime">
                                <input id="court-maintenance-deadline" type="date" min={maintenanceStartDate || localDateInput()} className={`adm-input ${maintenanceErrors.deadline ? "has-error" : ""}`} value={maintenanceEndDate} onChange={(event) => setMaintenanceEndDate(event.target.value)} disabled={saving} />
                                <input aria-label={t(lang, "Return time", "وقت العودة")} type="time" className={`adm-input ${maintenanceErrors.deadline ? "has-error" : ""}`} value={maintenanceEndTime} onChange={(event) => setMaintenanceEndTime(event.target.value)} disabled={saving} />
                            </div>
                            {maintenanceErrors.deadline && <p className="adm-field-error">{maintenanceErrors.deadline}</p>}
                        </div>
                        <div className="adm-form-group">
                            <label htmlFor="court-maintenance-reason">{t(lang, "What needs fixing?", "ما سبب الصيانة؟")}</label>
                            <textarea id="court-maintenance-reason" maxLength={255} className={`adm-input adm-textarea ${maintenanceErrors.reason ? "has-error" : ""}`} value={maintenanceReason} onChange={(event) => setMaintenanceReason(event.target.value)} disabled={saving} />
                            {maintenanceErrors.reason && <p className="adm-field-error">{maintenanceErrors.reason}</p>}
                        </div>
                        <div className="adm-form-group">
                        </div>
                        {maintenanceCreated && maintenanceConflicts.length > 0 && <div className="adm-maintenance-conflict-list">
                            <h4>{t(lang, "Bookings that overlap this maintenance", "حجوزات تتعارض مع الصيانة")}</h4>
                            <p>{t(lang, "Cancel each affected booking to refund the amount paid to the member's wallet.", "ألغِ كل حجز متأثر لإعادة المبلغ المدفوع إلى محفظة العضو.")}</p>
                            {maintenanceConflicts.map((booking) => <div key={booking.booking_id} className="adm-maintenance-conflict-row">
                                <div><strong>{booking.member_name}</strong><span>{fmtDate(booking.play_date, lang)} · {fmtTime(booking.start_time)}–{fmtTime(booking.end_time)}</span></div>
                                <button type="button" className="adm-btn adm-btn--danger adm-btn--sm" disabled={cancellingConflictId === booking.booking_id} onClick={() => cancelMaintenanceConflict(booking)}>{cancellingConflictId === booking.booking_id ? t(lang, "Refunding…", "جارٍ رد المبلغ…") : t(lang, `Cancel · ${fmtMoney(booking.final_price)}`, `إلغاء · ${fmtMoney(booking.final_price)}`)}</button>
                            </div>)}
                        </div>}
                        <div className="adm-modal-actions">
                            <button type="button" className="adm-btn adm-btn--ghost" onClick={maintenanceCreated ? cancelCourtMaintenance : () => setMaintenanceModalCourt(null)} disabled={saving}>{maintenanceCreated ? t(lang, "Cancel maintenance", "إلغاء الصيانة") : t(lang, "Cancel", "إلغاء")}</button>
                            {!maintenanceCreated && <button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>{saving ? t(lang, "Scheduling…", "جارٍ الجدولة…") : t(lang, "Schedule maintenance", "جدولة الصيانة")}</button>}
                            {maintenanceCreated && maintenanceConflicts.length === 0 && <button type="button" className="adm-btn adm-btn--primary" onClick={() => setMaintenanceModalCourt(null)}>{t(lang, "Done", "تم")}</button>}
                        </div>
                    </form>
                </Modal>
            )}

            {/* Court Slots Inspection Modal */}
            {slotsModal && (
                <Modal
                    title={`${slotsModal.court.name} — ${t(lang, "Daily Slots", "المواعيد اليومية")}`}
                    onClose={() => setSlotsModal(null)}
                >
                    <div className="adm-form">
                        <div className="adm-form-group">
                            <label htmlFor="slots-date-input">{t(lang, "Select Date", "اختر التاريخ")}</label>
                            <input
                                id="slots-date-input"
                                type="date"
                                className="adm-input"
                                value={slotsModal.date}
                                onChange={(e) => openSlotsModal(slotsModal.court, e.target.value)}
                            />
                        </div>

                        {slotsModal.loading && (
                            <p className="adm-empty">{t(lang, "Loading slots...", "جاري تحميل المواعيد...")}</p>
                        )}
                        {slotsModal.error && <AlertBanner feedback={{ type: "error", text: slotsModal.error }} />}
                        {!slotsModal.loading && !slotsModal.error && slotsModal.slots.length === 0 && (
                            <p className="adm-empty">{t(lang, "No slots returned for this date.", "لا توجد مواعيد متاحة لهذا التاريخ.")}</p>
                        )}
                        {!slotsModal.loading && slotsModal.slots.length > 0 && (
                            <div className="adm-slots-grid">
                                {slotsModal.slots.map((slot, idx) => {
                                    const start = fmtTime(slot.start_time || slot.startTime);
                                    const end = fmtTime(slot.end_time || slot.endTime);
                                    const slotStatus = slot.status || (slot.available ? "available" : "booked");
                                    return (
                                        <div key={`${start}-${idx}`} className="adm-slot-pill">
                                            <strong>{start} – {end}</strong>
                                            <span>{slotStatus}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </Modal>
            )}
        </div>
    );
}

function SportsSection({ sports, onReload, showFeedback, lang }) {
    const [choice, setChoice] = useState("");
    const [custom, setCustom] = useState("");
    const [saving, setSaving] = useState(false);
    const [sportToRemove, setSportToRemove] = useState(null);
    const [removing, setRemoving] = useState(false);
    const options = [["Football", "⚽"], ["Basketball", "🏀"], ["Tennis", "🎾"], ["Volleyball", "🏐"], ["Badminton", "🏸"], ["Padel", "🎾"], ["Squash", "🏸"], ["Futsal", "⚽"], ["Pickleball", "🏓"], ["Table Tennis", "🏓"], ["Racquetball", "🎾"], ["Handball", "🤾"], ["Rugby", "🏉"], ["Cricket", "🏏"], ["Baseball", "⚾"], ["Softball", "🥎"], ["Hockey", "🏑"], ["Ice Hockey", "🏒"], ["Swimming", "🏊"], ["Athletics", "🏃"], ["Gymnastics", "🤸"], ["Boxing", "🥊"], ["Martial Arts", "🥋"], ["Other", "＋"]];
    const existingSportNames = new Set(sports.map((sport) => sport.name.trim().toLowerCase()));
    const availableOptions = options.filter(([name]) => name === "Other" || !existingSportNames.has(name.toLowerCase()));
    const add = async (event) => {
        event.preventDefault();
        const name = choice === "Other" ? custom.trim() : choice;
        if (!name) return;
        if (existingSportNames.has(name.toLowerCase())) {
            showFeedback("error", t(lang, "This sport has already been added. Choose it from the sports list below.", "تمت إضافة هذه الرياضة بالفعل. اخترها من قائمة الرياضات أدناه."));
            return;
        }
        setSaving(true);
        try { await createSport({ name }); await onReload(); setChoice(""); setCustom(""); showFeedback("success", t(lang, "Sport added.", "تمت إضافة الرياضة.")); }
        catch (error) { showFeedback("error", error.message); }
        finally { setSaving(false); }
    };
    const confirmRemoveSport = async () => {
        if (!sportToRemove || removing) return;
        setRemoving(true);
        try {
            await deleteSport(sportToRemove.sport_id);
            setSportToRemove(null);
            await onReload();
            showFeedback("success", t(lang, "Sport removed.", "تمت إزالة الرياضة."));
        } catch (error) {
            setSportToRemove(null);
            showFeedback("error", error.message);
        } finally {
            setRemoving(false);
        }
    };
    return <div className="adm-section">
        <div className="adm-page-header"><div><h2 className="adm-page-title">{t(lang, "Sports", "الرياضات")}</h2></div></div>
        <form className="adm-card adm-sports-add" onSubmit={add}>
            <label className="adm-form-group"><span>{t(lang, "Choose a sport", "اختر رياضة")}</span><select className="adm-input adm-select" value={choice} onChange={(event) => setChoice(event.target.value)} required><option value="">{t(lang, "Select a sport…", "اختر رياضة…")}</option>{availableOptions.map(([name, icon]) => <option key={name} value={name}>{icon}  {name === "Other" ? t(lang, "Other (enter a name)", "أخرى (أدخل الاسم)") : name}</option>)}</select></label>
            {choice === "Other" && <label className="adm-form-group"><span>{t(lang, "Sport name", "اسم الرياضة")}</span><input className="adm-input" value={custom} onChange={(event) => setCustom(event.target.value)} maxLength={50} required /></label>}
            <button className="adm-btn adm-btn--primary" type="submit" disabled={saving}>{saving ? t(lang, "Adding…", "جارٍ الإضافة…") : t(lang, "Add sport", "إضافة الرياضة")}</button>
        </form>
        <div className="adm-sport-admin-grid">{sports.map((sport) => { const visual = SPORT_VISUAL[sport.name] || { mark: "🏅", tint: "#365cf5" }; return <article key={sport.sport_id} className="adm-card adm-sport-admin-card" style={{ "--sport-accent": visual.tint }}><span className="adm-sport-mark" aria-hidden="true">{visual.mark}</span><strong>{sportLabel(sport.name, lang)}</strong><button className="adm-btn adm-btn--ghost adm-btn--sm" type="button" onClick={() => setSportToRemove(sport)}>{t(lang, "Remove", "إزالة")}</button></article>; })}</div>
        {sportToRemove && (
            <div className="adm-modal-overlay" onClick={() => { if (!removing) setSportToRemove(null); }}>
                <div className="adm-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
                    <div className="adm-modal-header">
                        <h3 className="adm-modal-title">{t(lang, "Remove Sport?", "إزالة الرياضة؟")}</h3>
                        <button type="button" className="adm-modal-close" disabled={removing} onClick={() => setSportToRemove(null)} aria-label={t(lang, "Close", "إغلاق")}>✕</button>
                    </div>
                    <div className="adm-modal-body">
                        <p>{t(lang, `Are you sure you want to remove "${sportToRemove.name}"?`, `هل أنت متأكد من إزالة رياضة "${sportLabel(sportToRemove.name, lang)}"؟`)}</p>
                    </div>
                    <div className="adm-modal-actions">
                        <button type="button" className="adm-btn adm-btn--ghost" disabled={removing} onClick={() => setSportToRemove(null)}>{t(lang, "Cancel", "إلغاء")}</button>
                        <button type="button" className="adm-btn adm-btn--danger" disabled={removing} onClick={confirmRemoveSport}>{removing ? t(lang, "Removing…", "جارٍ الإزالة…") : t(lang, "Confirm Remove", "تأكيد الإزالة")}</button>
                    </div>
                </div>
            </div>
        )}
    </div>;
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 4: MAINTENANCE & CONFLICTING BOOKINGS
   ═══════════════════════════════════════════════════════════════ */
function MaintenanceSection({ showFeedback, lang, onReloadCourts }) {
    const mounted = useRef(true);
    const [page, setPage] = useState(1);
    const [records, setRecords] = useState(() => getCachedAdminMaintenance(1)?.records || []);
    const [total, setTotal] = useState(() => getCachedAdminMaintenance(1)?.total || 0);
    const [loading, setLoading] = useState(() => getCachedAdminMaintenance(1) === null);
    const [error, setError] = useState("");
    const [editor, setEditor] = useState(null);
    const [deadlineError, setDeadlineError] = useState("");
    const [busy, setBusy] = useState(null);
    const refresh = useCallback(async ({ silent = false } = {}) => {
        if (!silent && !getCachedAdminMaintenance(page)) setLoading(true);
        try {
            const result = await fetchAdminMaintenance(page);
            setRecords(result.records.filter((record) => ["scheduled", "in_progress"].includes(record.status)));
            setTotal(result.total);
            setError("");
            setLoading(false);
        } catch (err) {
            const retryable = !err.status || (err.status >= 500 && err.code !== "MAINTENANCE_DB_UPDATE_REQUIRED");
            if (retryable) {
                setError("");
                if (!getCachedAdminMaintenance(page)) setLoading(true);
                window.setTimeout(() => { if (mounted.current) void refresh({ silent: true }); }, 3000);
            } else {
                setError(err.message || t(lang, "Could not load active maintenance.", "تعذر تحميل الصيانة الحالية."));
                setLoading(false);
            }
        }
    }, [lang, page]);
    useEffect(() => {
        mounted.current = true;
        void refresh({ silent: getCachedAdminMaintenance(page) !== null });
        const timer = window.setInterval(() => { void refresh({ silent: true }); void onReloadCourts().catch(() => {}); }, 60000);
        return () => { mounted.current = false; window.clearInterval(timer); };
    }, [refresh, onReloadCourts, page]);
    const applyAction = async (record, action, endDate) => {
        setBusy(record.maintenance_id);
        try {
            await manageActiveCourtMaintenance(record.maintenance_id, action, endDate);
            setEditor(null);
            await refresh({ silent: true });
            await onReloadCourts();
            showFeedback("success", action === "return"
                ? t(lang, "Court returned from maintenance.", "تمت إعادة الملعب من الصيانة.")
                : action === "cancel"
                    ? t(lang, "Scheduled maintenance was cancelled.", "تم إلغاء الصيانة المجدولة.")
                    : t(lang, "Return deadline updated.", "تم تعديل موعد عودة الملعب."));
        } catch (err) { showFeedback("error", err.message || t(lang, "Could not update maintenance.", "تعذر تحديث الصيانة.")); }
        finally { setBusy(null); }
    };
    const saveDeadline = (event) => {
        event.preventDefault();
        const end = new Date(`${editor.date}T${editor.time}`);
        if (!editor.date || !editor.time || Number.isNaN(end.getTime()) || end <= new Date()) {
            setDeadlineError(t(lang, "Choose a return time in the future.", "اختر موعد عودة في المستقبل."));
            return;
        }
        applyAction({ maintenance_id: editor.id }, "deadline", end.toISOString());
    };
    return (
        <div className="adm-section">
            <div className="adm-page-header">
                <div><h2 className="adm-page-title">{t(lang, "Maintenance", "الصيانة")}</h2>
                    <p className="adm-page-sub">{t(lang, "Upcoming maintenance and courts currently under repair are shown here. Courts reopen automatically when maintenance ends.", "تظهر هنا مواعيد الصيانة القادمة والملاعب التي تخضع للصيانة حالياً. تعود الملاعب للإتاحة تلقائياً عند انتهاء الصيانة.")}</p></div>
                <button className="adm-btn adm-btn--ghost" type="button" onClick={() => { void refresh({ silent: records.length > 0 }); }}><DashboardIcon name="refresh" size={15} />{t(lang, "Refresh", "تحديث")}</button>
            </div>
            {loading ? <div className="adm-card"><p className="adm-empty">{t(lang, "Loading…", "جارٍ التحميل…")}</p></div>
                : error ? <div className="adm-card adm-empty-state"><p>{error}</p><button className="adm-btn adm-btn--primary adm-btn--sm" type="button" onClick={() => { void refresh({ silent: records.length > 0 }); }}>{t(lang, "Try again", "حاول مجددًا")}</button></div>
                    : records.length === 0 ? <div className="adm-card adm-maintenance-empty"><span className="adm-court-empty-icon"><DashboardIcon name="maintenance" size={24} /></span><h3>{t(lang, "No upcoming or active maintenance", "لا توجد صيانة قادمة أو جارية")}</h3><p>{t(lang, "Start maintenance from the court card in Courts.", "ابدأ الصيانة من كارت الملعب في صفحة الملاعب والرياضات.")}</p></div>
                        : <><div className="adm-maintenance-active-list">{records.map((record) => <article key={record.maintenance_id} className="adm-card adm-maintenance-active-card">
                            <div className="adm-maintenance-active-head"><div><span className={`adm-badge ${record.status === "in_progress" ? "adm-badge--amber" : "adm-badge--blue"}`}>{record.status === "in_progress" ? t(lang, "Under maintenance", "تحت الصيانة") : t(lang, "Scheduled", "مجدولة")}</span><h3>{record.court_name}</h3><p>{record.reason}</p></div>
                                <div className="adm-maintenance-return-time"><span>{record.status === "in_progress" ? t(lang, "Expected return", "موعد العودة") : t(lang, "Scheduled period ends", "نهاية موعد الصيانة")}</span><strong>{fmtDateTime(record.end_date, lang)}</strong></div></div>
                            <div className="adm-maintenance-active-meta"><span>{record.status === "in_progress" ? t(lang, "Started", "بدأت") : t(lang, "Starts", "تبدأ")}: {fmtDateTime(record.start_date, lang)}</span></div>
                            <div className="adm-row-actions">
                                {record.status === "scheduled" && <button className="adm-btn adm-btn--ghost adm-btn--sm" type="button" disabled={busy === record.maintenance_id} onClick={() => applyAction(record, "cancel")}>{busy === record.maintenance_id ? t(lang, "Updating…", "جارٍ التحديث…") : t(lang, "Cancel schedule", "إلغاء الجدولة")}</button>}
                                {record.status === "in_progress" && <>
                                <button className="adm-btn adm-btn--ghost adm-btn--sm" type="button" disabled={busy === record.maintenance_id} onClick={() => { const end = new Date(record.end_date); setDeadlineError(""); setEditor({ id: record.maintenance_id, name: record.court_name, date: localDateInput(end), time: `${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}` }); }}>{t(lang, "Change return time", "تعديل موعد العودة")}</button>
                                <button className="adm-btn adm-btn--primary adm-btn--sm" type="button" disabled={busy === record.maintenance_id} onClick={() => applyAction(record, "return")}>{busy === record.maintenance_id ? t(lang, "Updating…", "جارٍ التحديث…") : t(lang, "Return from maintenance", "إعادة الملعب")}</button>
                                </>}
                            </div>
                        </article>)}</div><AdminPagination total={total} page={page} onChange={setPage} lang={lang} /></>}
            {editor && <Modal title={t(lang, `Change return time · ${editor.name}`, `تعديل موعد العودة · ${editor.name}`)} onClose={() => busy === null && setEditor(null)} closeDisabled={busy !== null}>
                <form className="adm-form" onSubmit={saveDeadline} noValidate><p className="adm-card-sub">{t(lang, "The court stays unavailable until this time.", "سيظل الملعب غير متاح حتى هذا الموعد.")}</p>
                    <div className="adm-maintenance-datetime"><input aria-label={t(lang, "Return date", "تاريخ العودة")} type="date" min={localDateInput()} className={`adm-input ${deadlineError ? "has-error" : ""}`} value={editor.date} onChange={(e) => { setEditor((v) => ({ ...v, date: e.target.value })); setDeadlineError(""); }} />
                        <input aria-label={t(lang, "Return time", "وقت العودة")} type="time" className={`adm-input ${deadlineError ? "has-error" : ""}`} value={editor.time} onChange={(e) => { setEditor((v) => ({ ...v, time: e.target.value })); setDeadlineError(""); }} /></div>
                    {deadlineError && <p className="adm-field-error">{deadlineError}</p>}
                    <div className="adm-modal-actions"><button className="adm-btn adm-btn--ghost" type="button" onClick={() => setEditor(null)} disabled={busy !== null}>{t(lang, "Cancel", "إلغاء")}</button><button className="adm-btn adm-btn--primary" type="submit" disabled={busy !== null}>{t(lang, "Save deadline", "حفظ الموعد")}</button></div>
                </form></Modal>}
        </div>
    );
}

function AdminsSection({ showFeedback, lang }) {
    const [email, setEmail] = useState("");
    const [salary, setSalary] = useState("");
    const [password, setPassword] = useState("");
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [admins, setAdmins] = useState([]);
    const [loadingAdmins, setLoadingAdmins] = useState(true);
    const [adminsError, setAdminsError] = useState("");
    const loadAdmins = useCallback(async () => {
        setLoadingAdmins(true);
        try {
            setAdmins(await fetchAdminTeam());
            setAdminsError("");
        } catch (error) {
            setAdminsError(error.message || t(lang, "Could not load the admin team.", "تعذر تحميل فريق المشرفين."));
        } finally { setLoadingAdmins(false); }
    }, [lang]);
    useEffect(() => { void loadAdmins(); }, [loadAdmins]);

    const submit = async (event) => {
        event.preventDefault();
        const nextErrors = {};
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = t(lang, "Enter a valid email address.", "أدخل بريدًا إلكترونيًا صحيحًا.");
        if (password.length < 8) nextErrors.password = t(lang, "Use at least 8 characters.", "استخدم 8 أحرف على الأقل.");
        if (salary === "" || !Number.isFinite(Number(salary)) || Number(salary) < 0) nextErrors.salary = t(lang, "Enter a valid salary.", "أدخل راتبًا صحيحًا.");
        setErrors(nextErrors);
        if (Object.keys(nextErrors).length) return;
        setSaving(true);
        try {
            await createAdminAccount({ email: email.trim().toLowerCase(), password, salary: Number(salary) });
            setEmail(""); setPassword(""); setSalary("");
            showFeedback("success", t(lang, "Admin account created. They will complete their profile at first login.", "تم إنشاء حساب المشرف. سيكمل بياناته عند أول تسجيل دخول."));
            await loadAdmins();
        } catch (error) {
            const message = error.code === "EMAIL_TAKEN"
                ? t(lang, "This email is already in use.", "هذا البريد مستخدم بالفعل.")
                : error.code === "ADMIN_DB_PROCEDURE_MISSING"
                    ? t(lang, "Admin creation is not installed in the database. Run npm run deploy-admin-db from the backend folder, then retry.", "إنشاء المشرفين غير مفعّل في قاعدة البيانات. شغّل npm run deploy-admin-db من مجلد backend ثم أعد المحاولة.")
                    : error.message;
            setErrors({ email: message || t(lang, "Could not create the admin account.", "تعذر إنشاء حساب المشرف.") });
        } finally { setSaving(false); }
    };

    return <div className="adm-section">
        <div className="adm-page-header"><div><h2 className="adm-page-title">{t(lang, "Admin Team", "فريق المشرفين")}</h2><p className="adm-page-sub">{t(lang, "View administrators and add a new account.", "استعرض المشرفين وأضف حساباً جديداً.")}</p></div><button className="adm-btn adm-btn--ghost" type="button" onClick={() => void loadAdmins()} disabled={loadingAdmins}>{loadingAdmins ? t(lang, "Loading…", "جارٍ التحميل…") : t(lang, "Refresh", "تحديث")}</button></div>
        <div className="adm-card"><form className="adm-form" onSubmit={submit} noValidate>
            <h3 className="adm-card-title">{t(lang, "Create Administrator", "إضافة مشرف")}</h3>
            <div className="adm-form-row">
                <div className="adm-form-group"><label htmlFor="adm-email">{t(lang, "Email address", "البريد الإلكتروني")}</label><input id="adm-email" className={`adm-input ${errors.email ? "has-error" : ""}`} type="email" dir="ltr" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />{errors.email && <p className="adm-field-error">{errors.email}</p>}</div>
                <div className="adm-form-group"><label htmlFor="adm-salary">{t(lang, "Monthly salary (EGP)", "الراتب الشهري (جنيه)")}</label><input id="adm-salary" className={`adm-input ${errors.salary ? "has-error" : ""}`} type="number" min="0" max="99999999.99" step="0.01" value={salary} onChange={(event) => setSalary(event.target.value)} required />{errors.salary && <p className="adm-field-error">{errors.salary}</p>}</div>
            </div>
            <div className="adm-form-row"><div className="adm-form-group"><label htmlFor="adm-password">{t(lang, "Temporary password", "كلمة المرور المؤقتة")}</label><input id="adm-password" className={`adm-input ${errors.password ? "has-error" : ""}`} type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />{errors.password && <p className="adm-field-error">{errors.password}</p>}</div></div>
            <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>{saving ? t(lang, "Creating…", "جارٍ الإنشاء…") : t(lang, "Create Admin Account", "إنشاء حساب المشرف")}</button></div>
        </form></div>
        <section className="adm-card">
            <h3 className="adm-card-title">{t(lang, "All administrators", "جميع المشرفين")}</h3>
            {adminsError ? <p className="adm-field-error" role="alert">{adminsError}</p>
                : loadingAdmins ? <p className="adm-empty">{t(lang, "Loading administrators…", "جارٍ تحميل المشرفين…")}</p>
                    : admins.length === 0 ? <p className="adm-empty">{t(lang, "No administrators found.", "لم يتم العثور على مشرفين.")}</p>
                        : <div className="adm-table-wrap"><table className="adm-table"><thead><tr>
                            <th>{t(lang, "Administrator", "المشرف")}</th><th>{t(lang, "Email", "البريد الإلكتروني")}</th><th>{t(lang, "Monthly salary", "الراتب الشهري")}</th><th>{t(lang, "Hire date", "تاريخ التعيين")}</th><th>{t(lang, "Added by", "أضافه")}</th><th>{t(lang, "Account", "الحساب")}</th>
                        </tr></thead><tbody>{admins.map((admin) => <tr key={admin.user_id}>
                            <td>{admin.admin_name || t(lang, "Profile pending", "بانتظار استكمال البيانات")}</td><td dir="ltr">{admin.email}</td><td>{fmtMoney(admin.salary)}</td><td>{fmtDate(admin.hire_date, lang)}</td><td>{admin.hired_by_admin_name || (admin.hired_by_admin_id ? t(lang, "Administrator", "مشرف") : t(lang, "Original administrator", "المشرف الأساسي"))}</td><td>{admin.admin_name ? t(lang, "Active", "نشط") : t(lang, "Needs profile setup", "يحتاج استكمال البيانات")}</td>
                        </tr>)}</tbody></table></div>}
        </section>
    </div>;
}
function MembershipPlansSection({ plans, onReload, showFeedback, lang }) {
    const confirm = useConfirm();
    const [form, setForm] = useState({ name: "", price: "", durationMonths: "1", discountPercentage: "0" });
    const [saving, setSaving] = useState(false);
    const submit = async (event) => {
        event.preventDefault();
        setSaving(true);
        try {
            await createMembershipPlan({ ...form, price: Number(form.price), durationMonths: Number(form.durationMonths), discountPercentage: Number(form.discountPercentage) });
            setForm({ name: "", price: "", durationMonths: "1", discountPercentage: "0" });
            await onReload();
            showFeedback("success", t(lang, "Membership plan added.", "تمت إضافة خطة العضوية."));
        } catch (error) { showFeedback("error", error.message || t(lang, "Could not add this plan.", "تعذر إضافة الخطة.")); }
        finally { setSaving(false); }
    };
    const remove = async (plan) => {
        const accepted = await confirm({ title: t(lang, "Remove membership plan?", "إزالة خطة العضوية؟"), message: t(lang, `Remove ${plan.name}?`, `إزالة ${plan.name}؟`), confirmLabel: t(lang, "Remove", "إزالة"), cancelLabel: t(lang, "Cancel", "إلغاء"), danger: true });
        if (!accepted) return;
        try { await deleteMembershipPlan(plan.plan_id); await onReload(); showFeedback("success", t(lang, "Plan removed.", "تمت إزالة الخطة.")); }
        catch (error) { showFeedback("error", error.message || t(lang, "Could not remove this plan.", "تعذر إزالة الخطة.")); }
    };
    return <div className="adm-section">
        <div className="adm-page-header"><div><h2 className="adm-page-title">{t(lang, "Membership Plans", "خطط العضوية")}</h2></div></div>
        <form className="adm-card adm-form" onSubmit={submit}>
            <h3 className="adm-card-title">{t(lang, "Add a plan", "إضافة خطة")}</h3>
            <div className="adm-form-grid">
                <label className="adm-form-group">{t(lang, "Plan name", "اسم الخطة")}<input className="adm-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={100} required /></label>
                <label className="adm-form-group">{t(lang, "Price (EGP)", "السعر (جنيه)")}<input className="adm-input" type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required /></label>
                <label className="adm-form-group">{t(lang, "Duration (months)", "المدة (بالأشهر)")}<input className="adm-input" type="number" min="1" step="1" value={form.durationMonths} onChange={(e) => setForm({ ...form, durationMonths: e.target.value })} required /></label>
                <label className="adm-form-group">{t(lang, "Booking discount (%)", "خصم الحجز (%)")}<input className="adm-input" type="number" min="0" max="100" step="0.01" value={form.discountPercentage} onChange={(e) => setForm({ ...form, discountPercentage: e.target.value })} required /></label>
            </div>
            <button className="adm-btn adm-btn--primary" type="submit" disabled={saving}>{t(lang, saving ? "Saving…" : "Add plan", saving ? "جارٍ الحفظ…" : "إضافة الخطة")}</button>
        </form>
        <div className="adm-plan-grid">{plans.map((plan) => <article className="adm-plan-card" key={plan.plan_id}>
            <h3 className="adm-card-title">{plan.name}</h3>
            <strong className="adm-plan-price">{fmtMoney(plan.price)}</strong>
            <div className="adm-plan-meta"><span>{plan.duration_months} {t(lang, Number(plan.duration_months) === 1 ? "month" : "months", "\u0634\u0647\u0631")}</span><span className="adm-plan-discount">{Number(plan.discount_percentage)}% {t(lang, "discount", "\u062e\u0635\u0645")}</span></div>
            <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => remove(plan)}>{t(lang, "Remove", "\u0625\u0632\u0627\u0644\u0629")}</button>
        </article>)}</div>
    </div>;
}

function AdminFirstLoginProfile({ lang, onSaved }) {
    const [form, setForm] = useState({ firstName: "", lastName: "", username: "", phone: "" });
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const submit = async (event) => {
        event.preventDefault(); setError("");
        if (!/^[a-zA-Z0-9_]{3,50}$/.test(form.username.trim())) { setError(t(lang, "Username must be 3–50 letters, numbers, or underscores.", "اسم المستخدم من 3 إلى 50 حرفًا أو رقمًا أو شرطة سفلية.")); return; }
        if (!form.firstName.trim() || !form.lastName.trim() || !form.phone.trim()) { setError(t(lang, "Complete all fields.", "أكمل كل البيانات.")); return; }
        setSaving(true);
        try { const result = await updateMyProfile({ ...form, username: form.username.trim() }); onSaved(result.user); }
        catch (err) { setError(err.message || t(lang, "Could not save your profile.", "تعذر حفظ بياناتك.")); }
        finally { setSaving(false); }
    };
    return <div className="admin-first-login-overlay"><section className="admin-first-login-card" role="dialog" aria-modal="true" aria-labelledby="admin-first-login-title"><h1 id="admin-first-login-title">{t(lang, "Complete your profile", "أكمل بياناتك")}</h1><p>{t(lang, "Add the details needed to use your admin account.", "أدخل البيانات المطلوبة للبدء باستخدام حساب المشرف.")}</p><form className="adm-form" onSubmit={submit} noValidate>
        <label className="adm-form-group">{t(lang, "First name", "الاسم الأول")}<input className="adm-input" autoComplete="given-name" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required /></label>
        <label className="adm-form-group">{t(lang, "Last name", "اسم العائلة")}<input className="adm-input" autoComplete="family-name" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required /></label>
        <label className="adm-form-group">{t(lang, "Username", "اسم المستخدم")}<input className="adm-input" dir="ltr" autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required /></label>
        <label className="adm-form-group">{t(lang, "Phone number", "رقم الهاتف")}<input className="adm-input" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></label>
        {error && <p className="adm-field-error" role="alert">{error}</p>}<button className="adm-btn adm-btn--primary" type="submit" disabled={saving}>{saving ? t(lang, "Saving…", "جارٍ الحفظ…") : t(lang, "Continue", "متابعة")}</button>
    </form></section></div>;
}

function AdminWalletSection({ lang }) {
    const confirm = useConfirm();
    const [wallet, setWallet] = useState({ loading: true, error: "", balance: 0 });
    const [history, setHistory] = useState([]);
    const [amount, setAmount] = useState("");
    const [action, setAction] = useState("add");
    const [note, setNote] = useState("");
    const [saving, setSaving] = useState(false);
    const [editingTransaction, setEditingTransaction] = useState(null);
    const [editAmount, setEditAmount] = useState("");
    const [editNote, setEditNote] = useState("");
    const [editError, setEditError] = useState("");
    const [historyError, setHistoryError] = useState("");
    const [busyTransactionId, setBusyTransactionId] = useState(null);
    const refresh = useCallback(async () => {
        const [balance, rows] = await Promise.all([fetchAdminWallet(), fetchAdminWalletHistory()]);
        setWallet({ loading: false, error: "", balance: Number(balance.walletBalance || 0) });
        setHistory(rows);
    }, []);
    useEffect(() => { refresh().catch((error) => setWallet({ loading: false, error: error.message, balance: 0 })); }, [refresh]);
    const submit = async (event) => {
        event.preventDefault();
        setSaving(true);
        try { await adjustAdminWallet({ amount: Number(amount), action, note }); setAmount(""); setNote(""); await refresh(); }
        catch (error) { setWallet((current) => ({ ...current, error: error.message })); }
        finally { setSaving(false); }
    };
    const startEdit = (row) => {
        setEditingTransaction(row);
        setEditAmount(String(row.amount));
        setEditNote(row.description || "");
        setEditError("");
    };
    const saveEdit = async (event) => {
        event.preventDefault();
        setSaving(true);
        setEditError("");
        try {
            await editAdminWalletTransaction(editingTransaction.transaction_id, { amount: Number(editAmount), note: editNote });
            setEditingTransaction(null);
            await refresh();
        } catch (error) { setEditError(error.message); }
        finally { setSaving(false); }
    };
    const removeTransaction = async (row) => {
        const accepted = await confirm({ title: t(lang, "Delete wallet adjustment?", "حذف تعديل المحفظة؟"), message: t(lang, "Delete this wallet adjustment? The balance will be updated.", "سيتم حذف هذا التعديل وتحديث الرصيد."), confirmLabel: t(lang, "Delete", "حذف"), cancelLabel: t(lang, "Cancel", "إلغاء"), danger: true });
        if (!accepted) return;
        setBusyTransactionId(row.transaction_id);
        setHistoryError("");
        try { await deleteAdminWalletTransaction(row.transaction_id); await refresh(); }
        catch (error) { setHistoryError(error.message); }
        finally { setBusyTransactionId(null); }
    };
    return <div className="adm-section"><div className="adm-page-header"><div><h2 className="adm-page-title">{t(lang, "Wallet", "???????")}</h2></div></div>
        <section className="adm-card adm-wallet-balance"><span>{t(lang, "Available balance", "?????? ??????")}</span><strong>{wallet.loading ? "…" : fmtMoney(wallet.balance)}</strong>{wallet.error && <p className="adm-field-error">{wallet.error}</p>}</section>
        <form className="adm-card adm-wallet-adjust" onSubmit={submit}><h3>{t(lang, "Manage balance", "????? ??????")}</h3><div className="adm-wallet-adjust-row"><select className="adm-input adm-select" value={action} onChange={(event) => setAction(event.target.value)}><option value="add">{t(lang, "Add money", "????? ?????")}</option><option value="remove">{t(lang, "Remove money", "??? ?????")}</option></select><input className="adm-input" type="number" min="0.01" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} placeholder={t(lang, "Amount (EGP)", "?????? (????)")} /><input className="adm-input" value={note} maxLength={150} onChange={(event) => setNote(event.target.value)} placeholder={t(lang, "Note", "??????")} /><button className="adm-btn adm-btn--primary" disabled={saving}>{t(lang, "Save", "???")}</button></div></form>
        <section className="adm-card adm-wallet-history"><h3>{t(lang, "Wallet history", "??? ???????")}</h3>{historyError && <p className="adm-field-error" role="alert">{historyError}</p>}{history.length ? <div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>{t(lang, "Activity", "???????")}</th><th>{t(lang, "Details", "????????")}</th><th>{t(lang, "Amount", "??????")}</th><th>{t(lang, "Date", "???????")}</th><th>{t(lang, "Actions", "????????")}</th></tr></thead><tbody>{history.map((row) => { const editable = ["topup", "withdrawal"].includes(String(row.type).toLowerCase()); return <tr key={row.transaction_id}><td>{row.type === "topup" ? t(lang, "Added", "?????") : row.type === "withdrawal" ? t(lang, "Removed", "???") : row.type}</td><td>{row.description || "—"}</td><td>{fmtMoney(row.amount)}</td><td>{fmtDateTime(row.created_at, lang)}</td><td>{editable ? <div className="adm-wallet-row-actions"><button type="button" className="adm-btn" onClick={() => startEdit(row)}>{t(lang, "Edit", "????")}</button><button type="button" className="adm-btn adm-btn--danger" disabled={busyTransactionId === row.transaction_id} onClick={() => removeTransaction(row)}>{busyTransactionId === row.transaction_id ? "…" : t(lang, "Delete", "???")}</button></div> : "—"}</td></tr>; })}</tbody></table></div> : <p className="adm-empty">{t(lang, "No wallet activity yet.", "?? ???? ????? ???.")}</p>}</section>
        {editingTransaction && <Modal title={t(lang, "Edit wallet entry", "????? ????? ?????") } onClose={() => !saving && setEditingTransaction(null)} closeDisabled={saving}><form className="adm-form" onSubmit={saveEdit}><label className="adm-form-group">{t(lang, "Amount (EGP)", "?????? (????)")}<input className="adm-input" type="number" min="0.01" max="99999999.99" step="0.01" required value={editAmount} onChange={(event) => setEditAmount(event.target.value)} /></label><label className="adm-form-group">{t(lang, "Note", "??????")}<input className="adm-input" maxLength={150} value={editNote} onChange={(event) => setEditNote(event.target.value)} /></label>{editError && <p className="adm-field-error" role="alert">{editError}</p>}<button className="adm-btn adm-btn--primary" type="submit" disabled={saving}>{saving ? t(lang, "Saving…", "??????…") : t(lang, "Save changes", "??? ????????")}</button></form></Modal>}
    </div>;
}
function AdminNotificationsSection({ notifications, onRead, lang }) {
    const items = (notifications || []).map((item) => ({ id: item.notification_id, title: item.type, body: item.message, date: item.sent_at, read: Boolean(item.is_read) }));
    return <SharedNotificationCenter lang={lang} items={items} onRead={onRead} onReadAll={() => onRead(null)} />;
}
function ReportsSection({ courts, plans, lang }) {
    const [tab, setTab] = useState("managerial"); // "managerial" | "detailed"
    const [maintenanceByCourt, setMaintenanceByCourt] = useState({});
    const [loadingMaint, setLoadingMaint] = useState(false);

    // Detailed report controls
    const [dataset, setDataset] = useState("courts"); // "courts" | "maintenance"
    const [groupBy, setGroupBy] = useState("sport"); // "none" | "sport" | "status" | "court"
    const [sortBy, setSortBy] = useState("price_per_hour");
    const [sortDir, setSortDir] = useState("desc");

    const loadAllMaintenance = useCallback(async () => {
        if (!courts.length) return;
        setLoadingMaint(true);
        try {
            const results = await Promise.allSettled(
                courts.map(async (c) => ({
                    courtId: c.court_id,
                    records: await fetchCourtMaintenance(c.court_id),
                }))
            );
            const map = {};
            for (const r of results) {
                if (r.status === "fulfilled") {
                    map[r.value.courtId] = r.value.records || [];
                }
            }
            setMaintenanceByCourt(map);
        } finally {
            setLoadingMaint(false);
        }
    }, [courts]);

    useEffect(() => {
        if (!courts.length) return;
        let active = true;
        Promise.allSettled(
            courts.map(async (c) => ({
                courtId: c.court_id,
                records: await fetchCourtMaintenance(c.court_id),
            }))
        ).then((results) => {
            if (!active) return;
            const map = {};
            for (const r of results) {
                if (r.status === "fulfilled") {
                    map[r.value.courtId] = r.value.records || [];
                }
            }
            setMaintenanceByCourt(map);
        });
        return () => {
            active = false;
        };
    }, [courts]);

    // Switch default groupBy/sortBy cleanly when switching dataset
    const handleDatasetChange = (next) => {
        setDataset(next);
        if (next === "courts") {
            setGroupBy("sport");
            setSortBy("price_per_hour");
            setSortDir("desc");
        } else {
            setGroupBy("court");
            setSortBy("start_date");
            setSortDir("desc");
        }
    };

    const allMaintenanceRows = useMemo(() => {
        const list = [];
        for (const court of courts) {
            const records = maintenanceByCourt[court.court_id] || [];
            for (const rec of records) {
                list.push({
                    ...rec,
                    court_name: rec.court_name || court.name,
                    sport_name: court.sport_name,
                });
            }
        }
        return list;
    }, [courts, maintenanceByCourt]);

    const enrichedCourts = useMemo(() => {
        return courts.map((c) => {
            const records = maintenanceByCourt[c.court_id] || [];
            return {
                ...c,
                maintenanceCount: records.length,
            };
        });
    }, [courts, maintenanceByCourt]);

    // Managerial statistics (Min / Max / Avg)
    const priceStats = useMemo(
        () => computeMinMaxAvg(courts.map((c) => Number(c.price_per_hour || 0))),
        [courts]
    );
    const planPriceStats = useMemo(
        () => computeMinMaxAvg(plans.map((p) => Number(p.price || 0))),
        [plans]
    );
    const planDiscountStats = useMemo(
        () => computeMinMaxAvg(plans.map((p) => Number(p.discount_percentage || 0))),
        [plans]
    );

    const sportBreakdown = useMemo(() => {
        const groups = {};
        for (const c of courts) {
            const key = c.sport_name || "Other";
            if (!groups[key]) groups[key] = [];
            groups[key].push(Number(c.price_per_hour || 0));
        }
        const entries = Object.entries(groups).map(([sport, prices]) => ({
            sport,
            ...computeMinMaxAvg(prices),
        }));
        entries.sort((a, b) => b.avg - a.avg);
        const maxAvg = Math.max(...entries.map((e) => e.avg), 1);
        return { entries, maxAvg };
    }, [courts]);

    const courtMaintBreakdown = useMemo(() => {
        const entries = enrichedCourts
            .filter((c) => c.maintenanceCount > 0)
            .map((c) => ({
                name: c.name,
                count: c.maintenanceCount,
            }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 6);
        const maxCount = Math.max(...entries.map((e) => e.count), 1);
        return { entries, maxCount };
    }, [enrichedCourts]);

    // Detailed Report: Sort & Group
    const groupedTableData = useMemo(() => {
        const dir = sortDir === "asc" ? 1 : -1;
        if (dataset === "courts") {
            const sorted = [...enrichedCourts].sort((a, b) => {
                if (sortBy === "name") return a.name.localeCompare(b.name) * dir;
                if (sortBy === "sport_name") return (a.sport_name || "").localeCompare(b.sport_name || "") * dir;
                if (sortBy === "status") return (a.status || "").localeCompare(b.status || "") * dir;
                return (Number(a[sortBy] || 0) - Number(b[sortBy] || 0)) * dir;
            });

            if (groupBy === "none") {
                return [{ key: "all", label: null, rows: sorted }];
            }

            const map = new Map();
            for (const row of sorted) {
                const rawKey = groupBy === "sport" ? row.sport_name : row.status;
                if (!map.has(rawKey)) map.set(rawKey, []);
                map.get(rawKey).push(row);
            }
            return Array.from(map.entries()).map(([key, rows]) => {
                const stats = computeMinMaxAvg(rows.map((r) => Number(r.price_per_hour || 0)));
                const labelText =
                    groupBy === "sport"
                        ? sportLabel(key, lang)
                        : t(lang, STATUS_BADGE[key]?.en || key, STATUS_BADGE[key]?.ar || key);
                return {
                    key,
                    label: `${labelText} (${rows.length}) · ${t(lang, "Avg", "المتوسط")}: ${fmtMoney(stats.avg)} · ${t(lang, "Min", "الأدنى")}: ${fmtMoney(stats.min)} · ${t(lang, "Max", "الأعلى")}: ${fmtMoney(stats.max)}`,
                    rows,
                };
            });
        }

        // Maintenance dataset
        const sorted = [...allMaintenanceRows].sort((a, b) => {
            if (sortBy === "court_name") return (a.court_name || "").localeCompare(b.court_name || "") * dir;
            if (sortBy === "status") return (a.status || "").localeCompare(b.status || "") * dir;
            return (new Date(a.start_date) - new Date(b.start_date)) * dir;
        });

        if (groupBy === "none") {
            return [{ key: "all", label: null, rows: sorted }];
        }

        const map = new Map();
        for (const row of sorted) {
            const rawKey = groupBy === "court" ? row.court_name : row.status;
            if (!map.has(rawKey)) map.set(rawKey, []);
            map.get(rawKey).push(row);
        }
        return Array.from(map.entries()).map(([key, rows]) => {
            const labelText =
                groupBy === "status"
                    ? t(lang, STATUS_BADGE[key]?.en || key, STATUS_BADGE[key]?.ar || key)
                    : key;
            return {
                key,
                label: `${labelText} · ${rows.length}`,
                rows,
            };
        });
    }, [dataset, enrichedCourts, allMaintenanceRows, groupBy, sortBy, sortDir, lang]);

    return (
        <div className="adm-section">
            <div className="adm-page-header">
                <div>
                    <h2 className="adm-page-title">{t(lang, "Club Reports", "تقارير النادي")}</h2>
                    <p className="adm-page-sub">
                        {t(
                            lang,
                            "Court, maintenance and membership figures.",
                            "ملخصات إدارية حية (الأدنى / المتوسط / الأعلى) وجداول تفصيلية قابلة للتجميع والفرز."
                        )}
                    </p>
                </div>
                <div className="adm-header-actions">
                    <button type="button" className="adm-btn adm-btn--ghost" onClick={loadAllMaintenance} disabled={loadingMaint}>
                        <DashboardIcon name="refresh" />
                        <span>{loadingMaint ? t(lang, "Syncing...", "جاري التحديث...") : t(lang, "Refresh Data", "تحديث البيانات")}</span>
                    </button>
                </div>
            </div>

            <div className="adm-tabs">
                <button
                    type="button"
                    className={`adm-tab ${tab === "managerial" ? "adm-tab--active" : ""}`}
                    onClick={() => setTab("managerial")}
                >
                    {t(lang, "Summary", "التقرير الإداري")}
                </button>
                <button
                    type="button"
                    className={`adm-tab ${tab === "detailed" ? "adm-tab--active" : ""}`}
                    onClick={() => setTab("detailed")}
                >
                    {t(lang, "Details", "التقرير التفصيلي")}
                </button>
            </div>

            {tab === "managerial" ? (
                <>
                    <div className="adm-stats-grid">
                        <StatCard
                            label={t(lang, "Court Hourly Rate (Avg)", "متوسط سعر الساعة للملاعب")}
                            value={fmtMoney(priceStats.avg)}
                            sub={t(
                                lang,
                                `Min ${fmtMoney(priceStats.min)} · Max ${fmtMoney(priceStats.max)}`,
                                `الأدنى ${fmtMoney(priceStats.min)} · الأعلى ${fmtMoney(priceStats.max)}`
                            )}
                            icon="EGP"
                            accent="#365cf5"
                        />
                        <StatCard
                            label={t(lang, "Maintenance Records", "سجلات الصيانة")}
                            value={allMaintenanceRows.length}
                            sub={t(lang, "Scheduled periods", "فترات مجدولة")}
                            icon="maintenance"
                            accent="#d97706"
                        />
                        <StatCard
                            label={t(lang, "Maintenance Courts", "ملاعب تحت الصيانة")}
                            value={courtMaintBreakdown.entries.length}
                            sub={t(lang, "Courts with maintenance", "ملاعب لها سجلات صيانة")}
                            icon="↕"
                            accent="#2563eb"
                        />
                        <StatCard
                            label={t(lang, "Membership Avg Price", "متوسط سعر العضوية")}
                            value={fmtMoney(planPriceStats.avg)}
                            sub={t(
                                lang,
                                `Avg discount ${planDiscountStats.avg.toFixed(1)}% (Max ${planDiscountStats.max.toFixed(0)}%)`,
                                `متوسط الخصم ${planDiscountStats.avg.toFixed(1)}% (الأقصى ${planDiscountStats.max.toFixed(0)}%)`
                            )}
                            icon="★"
                            accent="#7c3aed"
                        />
                    </div>

                    <div className="adm-grid-2">
                        <div className="adm-card">
                            <div className="adm-card-head">
                                <div>
                                    <h3 className="adm-card-title">{t(lang, "Hourly rate by sport", "الأسعار حسب الرياضة")}</h3>
                                    <p className="adm-card-sub">
                                        {t(lang, "Visual comparison of court pricing across sports.", "مقارنة بصرية لأسعار الملاعب حسب الرياضة.")}
                                    </p>
                                </div>
                            </div>
                            {sportBreakdown.entries.length === 0 ? (
                                <p className="adm-empty">{t(lang, "No court pricing data.", "لا توجد بيانات ملاعب.")}</p>
                            ) : (
                                <div className="adm-bar-list">
                                    {sportBreakdown.entries.map((item) => (
                                        <div key={item.sport} className="adm-bar-row">
                                            <div className="adm-bar-meta">
                                                <strong>
                                                    {sportLabel(item.sport, lang)} ({item.count})
                                                </strong>
                                                <span>
                                                    {t(lang, "Avg", "متوسط")} {fmtMoney(item.avg)} ({fmtMoney(item.min)} – {fmtMoney(item.max)})
                                                </span>
                                            </div>
                                            <div className="adm-bar-track">
                                                <div
                                                    className="adm-bar-fill"
                                                    style={{ width: `${Math.max(8, (item.avg / sportBreakdown.maxAvg) * 100)}%` }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="adm-card">
                            <div className="adm-card-head">
                                <div>
                                    <h3 className="adm-card-title">{t(lang, "Maintenance by Court", "الصيانة حسب الملعب")}</h3>
                                    <p className="adm-card-sub">
                                        {t(lang, "Maintenance schedule count for each court.", "عدد مواعيد الصيانة لكل ملعب.")}
                                    </p>
                                </div>
                            </div>
                            {loadingMaint ? (
                                <p className="adm-empty">{t(lang, "Aggregating maintenance records...", "جاري تجميع سجلات الصيانة...")}</p>
                            ) : courtMaintBreakdown.entries.length === 0 ? (
                                <p className="adm-empty">{t(lang, "No maintenance records yet.", "لا توجد سجلات صيانة بعد.")}</p>
                            ) : (
                                <div className="adm-bar-list">
                                    {courtMaintBreakdown.entries.map((item) => (
                                        <div key={item.name} className="adm-bar-row">
                                            <div className="adm-bar-meta">
                                                <strong>
                                                    {item.name} ({item.count})
                                                </strong>
                                                <span>{item.count}</span>
                                            </div>
                                            <div className="adm-bar-track">
                                                <div
                                                    className="adm-bar-fill"
                                                    style={{
                                                        width: `${Math.max(8, (item.count / courtMaintBreakdown.maxCount) * 100)}%`,
                                                        background: "linear-gradient(90deg, #d97706, #f59e0b)",
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </>
            ) : (
                <div className="adm-card">
                    <div className="adm-toolbar">
                        <select
                            className="adm-input adm-select"
                            value={dataset}
                            onChange={(e) => handleDatasetChange(e.target.value)}
                            aria-label={t(lang, "Report dataset", "نوع التقرير")}
                        >
                            <option value="courts">{t(lang, "Court pricing", "جدول الملاعب والأسعار")}</option>
                            <option value="maintenance">{t(lang, "Maintenance history", "جدول سجل الصيانة")}</option>
                        </select>

                        <select
                            className="adm-input adm-select"
                            value={groupBy}
                            onChange={(e) => setGroupBy(e.target.value)}
                            aria-label={t(lang, "Group by", "تجميع حسب")}
                        >
                            <option value="none">{t(lang, "Group by: None", "بدون تجميع")}</option>
                            {dataset === "courts" ? (
                                <>
                                    <option value="sport">{t(lang, "Group by: Sport", "تجميع حسب: الرياضة")}</option>
                                    <option value="status">{t(lang, "Group by: Status", "تجميع حسب: الحالة")}</option>
                                </>
                            ) : (
                                <>
                                    <option value="court">{t(lang, "Group by: Court", "تجميع حسب: الملعب")}</option>
                                    <option value="status">{t(lang, "Group by: Status", "تجميع حسب: الحالة")}</option>
                                </>
                            )}
                        </select>

                        <select
                            className="adm-input adm-select"
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            aria-label={t(lang, "Sort by", "فرز حسب")}
                        >
                            {dataset === "courts" ? (
                                <>
                                    <option value="price_per_hour">{t(lang, "Sort: Hourly Rate", "فرز: السعر بالساعة")}</option>
                                    <option value="name">{t(lang, "Sort: Court Name", "فرز: اسم الملعب")}</option>
                                    <option value="sport_name">{t(lang, "Sort: Sport", "فرز: الرياضة")}</option>
                                    <option value="status">{t(lang, "Sort: Status", "فرز: الحالة")}</option>
                                </>
                            ) : (
                                <>
                                    <option value="start_date">{t(lang, "Sort: Start Date", "فرز: تاريخ البداية")}</option>
                                    <option value="court_name">{t(lang, "Sort: Court", "فرز: الملعب")}</option>
                                    <option value="status">{t(lang, "Sort: Status", "فرز: الحالة")}</option>
                                </>
                            )}
                        </select>

                        <button
                            type="button"
                            className="adm-btn adm-btn--ghost"
                            onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                        >
                            {sortDir === "asc" ? t(lang, "↑ Ascending", "↑ تصاعدي") : t(lang, "↓ Descending", "↓ تنازلي")}
                        </button>
                    </div>

                    {dataset === "courts" ? (
                        <div className="adm-table-wrap">
                            <table className="adm-table">
                                <thead>
                                    <tr>
                                        <th>{t(lang, "Court Name", "اسم الملعب")}</th>
                                        <th>{t(lang, "Sport", "الرياضة")}</th>
                                        <th>{t(lang, "Hourly Rate", "السعر/ساعة")}</th>
                                        <th>{t(lang, "Status", "الحالة")}</th>
                                        <th>{t(lang, "Maint. Windows", "مرات الصيانة")}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {groupedTableData.map((group) => (
                                        <GroupRows
                                            key={group.key}
                                            group={group}
                                            colSpan={5}
                                            renderRow={(c) => (
                                                <tr key={c.court_id}>
                                                    <td><strong>{c.name}</strong></td>
                                                    <td>{sportLabel(c.sport_name, lang)}</td>
                                                    <td>{fmtMoney(c.price_per_hour)}</td>
                                                    <td><StatusBadge status={c.status} lang={lang} /></td>
                                                    <td>{c.maintenanceCount}</td>
                                                </tr>
                                            )}
                                        />
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : allMaintenanceRows.length === 0 ? (
                        <p className="adm-empty">
                            {loadingMaint
                                ? t(lang, "Loading maintenance records...", "جاري تحميل سجلات الصيانة...")
                                : t(lang, "No maintenance records available.", "لا توجد سجلات صيانة متاحة.")}
                        </p>
                    ) : (
                        <div className="adm-table-wrap">
                            <table className="adm-table">
                                <thead>
                                    <tr>
                                        <th>{t(lang, "Court", "الملعب")}</th>
                                        <th>{t(lang, "Start", "البداية")}</th>
                                        <th>{t(lang, "End", "النهاية")}</th>
                                        <th>{t(lang, "Reason", "السبب")}</th>
                                        <th>{t(lang, "Status", "الحالة")}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {groupedTableData.map((group) => (
                                        <GroupRows
                                            key={group.key}
                                            group={group}
                                            colSpan={5}
                                            renderRow={(r) => (
                                                <tr key={`${r.court_name}-${r.maintenance_id}`}>
                                                    <td><strong>{r.court_name}</strong></td>
                                                    <td>{fmtDateTime(r.start_date, lang)}</td>
                                                    <td>{fmtDateTime(r.end_date, lang)}</td>
                                                    <td>{r.reason}</td>
                                                    <td><StatusBadge status={r.status} lang={lang} /></td>
                                                </tr>
                                            )}
                                        />
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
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

/* ═══════════════════════════════════════════════════════════════
   MAIN ADMIN DASHBOARD SHELL
   ═══════════════════════════════════════════════════════════════ */
export default function AdminDashboard({ user, onLogout, lang, onToggleLang, darkMode, onToggleDark, onUserUpdated }) {
    const [activeSection, setActiveSection] = useState("overview");
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [feedback, setFeedback] = useState(null);

    const [profile, setProfile] = useState(null);
    const [pendingCoaches, setPendingCoaches] = useState([]);
    const [courts, setCourts] = useState([]);
    const [sports, setSports] = useState([]);
    const [plans, setPlans] = useState([]);
    const [notifications, setNotifications] = useState([]);

    const [approvingCoachId, setApprovingCoachId] = useState(null);
    const [refreshingCoaches, setRefreshingCoaches] = useState(false);

    // Role guard: redirect non-admin users cleanly
    useEffect(() => {
        if (!user || user.role !== "admin") {
            if (onLogout) onLogout();
        }
    }, [user, onLogout]);

    const showFeedback = useCallback((type, text) => {
        setFeedback({ type, text });
    }, []);

    useEffect(() => {
        if (!feedback) return undefined;
        const timer = window.setTimeout(() => setFeedback(null), 5000);
        return () => window.clearTimeout(timer);
    }, [feedback]);

    useEffect(() => {
        if (user?.role !== "admin") return;
        let active = true;
        Promise.allSettled([
            fetchAdminProfile(),
            fetchPendingCoaches(),
            fetchCourts(),
            fetchSports(),
            fetchMembershipPlans(),
            fetchAdminNotifications(),
        ]).then(([profRes, coachesRes, courtsRes, sportsRes, plansRes, notificationsRes]) => {
            if (!active) return;
            if (profRes.status === "fulfilled" && profRes.value) setProfile(profRes.value);
            if (coachesRes.status === "fulfilled") setPendingCoaches(coachesRes.value);
            if (courtsRes.status === "fulfilled") setCourts(courtsRes.value);
            if (sportsRes.status === "fulfilled") setSports(sportsRes.value);
            if (plansRes.status === "fulfilled") setPlans(plansRes.value);
            if (notificationsRes.status === "fulfilled") setNotifications(notificationsRes.value);

            const failures = [profRes, coachesRes, courtsRes, sportsRes].filter((r) => r.status === "rejected");
            if (failures.length === 4) {
                setLoadError(
                    t(
                        lang,
                        "Unable to reach the ClubHub backend. Please ensure the server is running.",
                        "تعذر الاتصال بخادم ClubHub. يرجى التأكد من تشغيل الخادم."
                    )
                );
            }
            setLoading(false);
        });
        return () => {
            active = false;
        };
    }, [user, lang]);

    if (!user || user.role !== "admin") {
        return null;
    }

    const handleApproveCoach = async (coachUserId) => {
        setApprovingCoachId(coachUserId);
        try {
            const coachObj = pendingCoaches.find((c) => c.user_id === coachUserId);
            await acceptCoach(coachUserId);
            setPendingCoaches((prev) => prev.filter((c) => c.user_id !== coachUserId));
            const coachName = coachObj
                ? `${coachObj.first_name || ""} ${coachObj.last_name || ""}`.trim() || coachObj.user_name
                : "";
            showFeedback(
                "success",
                t(
                    lang,
                    `Coach ${coachName} approved and can now log in.`,
                    `تم اعتماد المدرب ${coachName} ويمكنه الآن تسجيل الدخول.`
                )
            );
        } catch (err) {
            showFeedback("error", err.message || t(lang, "Failed to approve coach.", "تعذر اعتماد المدرب."));
        } finally {
            setApprovingCoachId(null);
        }
    };

    const handleRefreshCoaches = async () => {
        setRefreshingCoaches(true);
        try {
            const list = await fetchPendingCoaches();
            setPendingCoaches(list);
        } catch (err) {
            showFeedback("error", err.message || t(lang, "Failed to refresh coaches.", "تعذر تحديث قائمة المدربين."));
        } finally {
            setRefreshingCoaches(false);
        }
    };

    const handleReloadCourts = async () => {
        const list = await fetchCourts();
        setCourts(list);
    };
    const handleReloadPlans = async () => setPlans(await fetchMembershipPlans());
    const handleReadNotifications = async (notificationId) => {
        await markAdminNotificationsRead(notificationId);
        setNotifications((current) => current.map((item) => notificationId == null || item.notification_id === notificationId ? { ...item, is_read: true } : item));
    };

    const isRtl = lang === "ar";
    const displayName =
        profile?.name ||
        user?.name ||
        `${user?.firstName || ""} ${user?.lastName || ""}`.trim() ||
        user?.username ||
        "Admin";
    const isHeadAdmin = String(user?.username || user?.user_name || "").toLowerCase() === "headadmin";
    const navItems = [
        { id: "overview", icon: <DashboardIcon name="overview" />, label: t(lang, "Overview", "نظرة عامة") },
        {
            id: "coaches",
            icon: <DashboardIcon name="coaches" />,
            label: t(lang, "Coach Approvals", "اعتماد المدربين"),
            badge: pendingCoaches.length,
        },
        { id: "courts", icon: <DashboardIcon name="courts" />, label: t(lang, "Courts", "\u0627\u0644\u0645\u0644\u0627\u0639\u0628") },
        { id: "sports", icon: <DashboardIcon name="courts" />, label: t(lang, "Sports", "\u0627\u0644\u0631\u064a\u0627\u0636\u0627\u062a") },
        { id: "maintenance", icon: <DashboardIcon name="maintenance" />, label: t(lang, "Maintenance", "الصيانة") },
        { id: "memberships", icon: <DashboardIcon name="membership" />, label: t(lang, "Membership Plans", "\u062e\u0637\u0637 \u0627\u0644\u0639\u0636\u0648\u064a\u0629") },
        { id: "wallet", icon: <DashboardIcon name="wallet" />, label: t(lang, "Wallet", "\u0627\u0644\u0645\u062d\u0641\u0638\u0629") },
        { id: "notifications", icon: <DashboardIcon name="notifications" />, label: t(lang, "Notifications", "\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062a"), badge: notifications.filter((item) => !item.is_read).length },
        { id: "tournaments", icon: <DashboardIcon name="tournaments" />, label: t(lang, "Tournaments", "\u0627\u0644\u0628\u0637\u0648\u0644\u0627\u062a") },
        { id: "admins", icon: <DashboardIcon name="admins" />, label: t(lang, "Admin Team", "إضافة مشرف") },
        { id: "reports", icon: <DashboardIcon name="reports" />, label: t(lang, "Reports", "التقارير") },
    ].filter((item) => item.id !== "admins" || isHeadAdmin);

    const renderSection = () => {
        switch (activeSection) {
            case "overview":
                return (
                    <OverviewSection
                        adminName={displayName}
                        profile={profile}
                        pendingCoaches={pendingCoaches}
                        courts={courts}
                        sports={sports}
                        plans={plans}
                        onNavigate={setActiveSection}
                        onApproveCoach={handleApproveCoach}
                        approvingCoachId={approvingCoachId}
                        lang={lang}
                    />
                );
            case "coaches":
                return (
                    <CoachesSection
                        pendingCoaches={pendingCoaches}
                        onApproveCoach={handleApproveCoach}
                        approvingCoachId={approvingCoachId}
                        onRefresh={handleRefreshCoaches}
                        refreshing={refreshingCoaches}
                        lang={lang}
                    />
                );
            case "courts":
                return (
                    <CourtsSection
                        courts={courts}
                        sports={sports}
                        onReloadCourts={handleReloadCourts}
                        showFeedback={showFeedback}
                        lang={lang}
                    />
                );
            case "sports":
                return <SportsSection sports={sports} onReload={async () => { setSports(await fetchSports()); await handleReloadCourts(); }} showFeedback={showFeedback} lang={lang} />;
            case "maintenance":
                return (
                    <MaintenanceSection showFeedback={showFeedback} lang={lang} onReloadCourts={handleReloadCourts} />
                );
            case "memberships":
                return <MembershipPlansSection plans={plans} onReload={handleReloadPlans} showFeedback={showFeedback} lang={lang} />;
            case "wallet":
                return <AdminWalletSection lang={lang} />;
            case "notifications":
                return <AdminNotificationsSection notifications={notifications} onRead={(id) => handleReadNotifications(id).catch((error) => showFeedback("error", error.message))} lang={lang} />;
            case "tournaments":
                return <TournamentsSection lang={lang} sports={sports} courts={courts} showFeedback={showFeedback} />;
            case "admins":
                return isHeadAdmin ? <AdminsSection showFeedback={showFeedback} lang={lang} /> : null;
            case "reports":
                return <ReportsSection courts={courts} plans={plans} lang={lang} />;
            default:
                return null;
        }
    };

    return (
        <div className="adm-layout dashboard-shell" dir={isRtl ? "rtl" : "ltr"} lang={lang}>
            <AnimatedBackground />
            {!loading && profile?.role === "admin" && profile.mustCompleteProfile && <AdminFirstLoginProfile lang={lang} onSaved={(nextProfile) => { setProfile(nextProfile); onUserUpdated?.(nextProfile); }} />}

            <DashboardSidebar
                role="admin" roleLabel={t(lang, "Admin", "مشرف")} displayName={displayName}
                items={navItems} activeId={activeSection} open={sidebarOpen} lang={lang}
                onNavigate={(id) => { setActiveSection(id); setFeedback(null); }}
                onToggleLang={onToggleLang} darkMode={darkMode} onToggleDark={onToggleDark}
                onLogout={onLogout} onClose={() => setSidebarOpen(false)}
                onUserUpdated={(updated) => { setProfile((current) => ({ ...current, ...updated })); onUserUpdated?.(updated); }}
            />

            {/* Mobile Topbar */}
            <header className="adm-topbar">
                <button
                    type="button"
                    className="adm-topbar-btn"
                    aria-label={t(lang, "Open menu", "فتح القائمة")}
                    onClick={() => setSidebarOpen((p) => !p)}
                >
                    <DashboardIcon name="menu" />
                </button>
                <div className="adm-topbar-brand">
                    <img src={logo} alt="ClubHub" className="adm-brand-logo" />
                    <span className="adm-brand-name">ClubHub</span>
                </div>
                <div className="adm-topbar-actions">
                    <button type="button" className="adm-topbar-btn" onClick={onToggleLang} aria-label="Language">
                        <DashboardIcon name="globe" />
                    </button>
                    <button type="button" className="adm-topbar-btn" onClick={onToggleDark} aria-label="Theme">
                        {darkMode ? <DashboardIcon name="sun" /> : <DashboardIcon name="moon" />}
                    </button>
                    {pendingCoaches.length > 0 && (
                        <button
                            type="button"
                            className="adm-topbar-btn"
                            onClick={() => setActiveSection("coaches")}
                            aria-label={t(lang, "Pending coaches", "مدربون معلقون")}
                        >
                            <DashboardIcon name="coaches" />
                            <span className="adm-topbar-badge">{pendingCoaches.length}</span>
                        </button>
                    )}
                </div>
            </header>

            {/* Main Content */}
            <main className="adm-main">
                <div style={{ maxWidth: "1060px", margin: "0 auto", padding: "18px 28px 0" }}>
                    {loading && (
                        <div className="adm-loading-banner">
                            {t(lang, "Loading live admin data from ClubHub backend…", "جاري تحميل بيانات الإدارة الحية من الخادم…")}
                        </div>
                    )}
                    {loadError && <AlertBanner feedback={{ type: "error", text: loadError }} />}
                    <AlertBanner feedback={feedback} onDismiss={() => setFeedback(null)} />
                </div>
                {renderSection()}
            </main>
        </div>
    );
}
