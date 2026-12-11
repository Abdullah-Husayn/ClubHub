import { useState, useEffect, useMemo, useCallback } from "react";
import logo from "../../assets/logo.svg";
import AnimatedBackground from "../../components/AnimatedBackground";
import TournamentsSection from "./TournamentsSection";
import DashboardIcon from "../../components/DashboardIcon";
import DashboardMetric from "../../components/DashboardMetric";
import DashboardWelcome from "../../components/DashboardWelcome";
import DashboardSidebar from "../../components/DashboardSidebar";
import SharedNotificationCenter from "../../components/SharedNotificationCenter";
import { updateMyProfile } from "../../services/authApi";
import {
    fetchAdminProfile,
    fetchPendingCoaches,
    acceptCoach,
    createAdminAccount,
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
    manageActiveCourtMaintenance,
    cancelBookingAsAdmin,
    fetchMembershipPlans,
    fetchAdminWallet,
    fetchAdminWalletHistory,
    adjustAdminWallet,
    fetchAdminNotifications,
    markAdminNotificationsRead,
    createMembershipPlan,
    deleteMembershipPlan,
} from "../../services/adminApi";
import "../../styles/admin.css";
import "../../styles/dashboard-shell.css";

/* â”€â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const t = (lang, en, ar) => (lang === "ar" ? ar : en);

const SPORT_AR = {
    Football: "ÙƒØ±Ø© Ø§Ù„Ù‚Ø¯Ù…",
    Basketball: "ÙƒØ±Ø© Ø§Ù„Ø³Ù„Ø©",
    Tennis: "Ø§Ù„ØªÙ†Ø³",
    Padel: "Ø¨Ø§Ø¯Ù„",
    Volleyball: "Ø§Ù„ÙƒØ±Ø© Ø§Ù„Ø·Ø§Ø¦Ø±Ø©",
    Badminton: "Ø§Ù„Ø±ÙŠØ´Ø© Ø§Ù„Ø·Ø§Ø¦Ø±Ø©",
    Squash: "Ø§Ù„Ø¥Ø³ÙƒÙˆØ§Ø´",
    Futsal: "ÙƒØ±Ø© Ø§Ù„ØµØ§Ù„Ø§Øª",
};

const SPORT_VISUAL = {
    Football: { mark: "âš½", tint: "#168a55" }, Basketball: { mark: "ðŸ€", tint: "#dc6b26" },
    Tennis: { mark: "ðŸŽ¾", tint: "#85a821" }, Padel: { mark: "ðŸŽ¾", tint: "#087f8c" },
    Volleyball: { mark: "ðŸ", tint: "#2874c8" }, Badminton: { mark: "ðŸ¸", tint: "#7544ae" },
    Squash: { mark: "ðŸŽ¾", tint: "#d2a600" }, Futsal: { mark: "âš½", tint: "#168a55" },
};

const sportLabel = (name, lang) =>
    lang === "ar" ? SPORT_AR[name] || name : name;

const fmtMoney = (n) =>
    `EGP ${Number(n || 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const fmtDate = (val, lang = "en") => {
    if (!val) return "â€”";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const fmtDateTime = (val, lang = "en") => {
    if (!val) return "â€”";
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
    if (!val) return "â€”";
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
    available: { cls: "adm-badge--green", en: "Available", ar: "Ù…ØªØ§Ø­" },
    booked: { cls: "adm-badge--blue", en: "Booked now", ar: "Ù…Ø­Ø¬ÙˆØ² Ø§Ù„Ø¢Ù†" },
    maintenance: { cls: "adm-badge--amber", en: "Maintenance", ar: "ØµÙŠØ§Ù†Ø©" },
    closed: { cls: "adm-badge--red", en: "Closed", ar: "Ù…ØºÙ„Ù‚" },
    scheduled: { cls: "adm-badge--blue", en: "Scheduled", ar: "Ù…Ø¬Ø¯ÙˆÙ„" },
    in_progress: { cls: "adm-badge--amber", en: "In Progress", ar: "Ù‚ÙŠØ¯ Ø§Ù„ØªÙ†ÙÙŠØ°" },
    completed: { cls: "adm-badge--green", en: "Completed", ar: "Ù…ÙƒØªÙ…Ù„" },
    cancelled: { cls: "adm-badge--gray", en: "Cancelled", ar: "Ù…Ù„ØºÙŠ" },
};

function StatusBadge({ status, lang }) {
    const meta = STATUS_BADGE[status] || {
        cls: "adm-badge--gray",
        en: status || "â€”",
        ar: status || "â€”",
    };
    return <span className={`adm-badge ${meta.cls}`}>{t(lang, meta.en, meta.ar)}</span>;
}

/* â”€â”€â”€ Icons â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

/* â”€â”€â”€ Reusable UI Primitives â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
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
        <div className={`adm-alert adm-alert--${feedback.type || "info"}`} role="alert">
            <span>{feedback.text}</span>
            {onDismiss && (
                <button type="button" className="adm-alert-close" onClick={onDismiss} aria-label="Dismiss">
                    Ã—
                </button>
            )}
        </div>
    );
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   SECTION 1: OVERVIEW
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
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
                    label={t(lang, "Pending Coaches", "Ù…Ø¯Ø±Ø¨ÙˆÙ† Ø¨Ø§Ù†ØªØ¸Ø§Ø± Ø§Ù„Ù…ÙˆØ§ÙÙ‚Ø©")}
                    value={pendingCoaches.length}
                    sub={t(lang, "Awaiting review", "Ø¨Ø§Ù†ØªØ¸Ø§Ø± Ø§Ù„Ù…Ø±Ø§Ø¬Ø¹Ø©")}
                    icon="coaches"
                    accent="#d97706"
                />
                <StatCard
                    label={t(lang, "Club Courts", "Ù…Ù„Ø§Ø¹Ø¨ Ø§Ù„Ù†Ø§Ø¯ÙŠ")}
                    value={courts.length}
                    sub={t(
                        lang,
                        `${availableCount} available Â· ${unavailableCount} unavailable`,
                        `${availableCount} Ù…ØªØ§Ø­ Â· ${unavailableCount} ØºÙŠØ± Ù…ØªØ§Ø­`
                    )}
                    icon="courts"
                    accent="#365cf5"
                />
                <StatCard
                    label={t(lang, "Sports Offered", "Ø§Ù„Ø±ÙŠØ§Ø¶Ø§Øª Ø§Ù„Ù…ØªØ§Ø­Ø©")}
                    value={sports.length}
                    sub={t(lang, "Active club categories", "Ø£Ù‚Ø³Ø§Ù… Ø§Ù„Ù†Ø§Ø¯ÙŠ Ø§Ù„Ù†Ø´Ø·Ø©")}
                    icon="tournaments"
                    accent="#2563eb"
                />
                <StatCard
                    label={t(lang, "Membership Tiers", "Ø¨Ø§Ù‚Ø§Øª Ø§Ù„Ø¹Ø¶ÙˆÙŠØ©")}
                    value={plans.length}
                    sub={t(lang, "Configured plans", "Ø§Ù„Ø®Ø·Ø· Ø§Ù„Ù…ØªÙˆÙØ±Ø©")}
                    icon="membership"
                    accent="#7c3aed"
                />
            </div>

            <div className="adm-grid-2">
                {/* Pending Coach Queue */}
                <div className="adm-card">
                    <div className="adm-card-head">
                        <div>
                            <h3 className="adm-card-title">{t(lang, "Coach Approval Queue", "Ø·Ù„Ø¨Ø§Øª Ø§Ù†Ø¶Ù…Ø§Ù… Ø§Ù„Ù…Ø¯Ø±Ø¨ÙŠÙ†")}</h3>
                            <p className="adm-card-sub">
                                {t(lang, "Approve coaches so they can access their dashboard.", "Ø§Ø¹ØªÙ…Ø¯ Ø§Ù„Ù…Ø¯Ø±Ø¨ÙŠÙ† Ù„ÙŠØªÙ…ÙƒÙ†ÙˆØ§ Ù…Ù† ØªØ³Ø¬ÙŠÙ„ Ø§Ù„Ø¯Ø®ÙˆÙ„.")}
                            </p>
                        </div>
                        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => onNavigate("coaches")}>
                            {t(lang, "View all", "Ø¹Ø±Ø¶ Ø§Ù„ÙƒÙ„")}
                        </button>
                    </div>

                    {pendingCoaches.length === 0 ? (
                        <p className="adm-empty">{t(lang, "No coaches pending approval right now.", "Ù„Ø§ ØªÙˆØ¬Ø¯ Ø·Ù„Ø¨Ø§Øª Ù…Ø¯Ø±Ø¨ÙŠÙ† Ù…Ø¹Ù„Ù‚Ø© Ø­Ø§Ù„ÙŠØ§Ù‹.")}</p>
                    ) : (
                        pendingCoaches.slice(0, 4).map((coach) => {
                            const fullName = `${coach.first_name || ""} ${coach.last_name || ""}`.trim() || coach.user_name;
                            const sport = sportLabel(coach.sport_name || coach.sport || "â€”", lang);
                            return (
                                <div key={coach.user_id} className="adm-list-row">
                                    <div>
                                        <strong>{fullName}</strong>
                                        <small>
                                            {sport} Â· {coach.email}
                                        </small>
                                    </div>
                                    <button
                                        type="button"
                                        className="adm-btn adm-btn--primary adm-btn--sm"
                                        disabled={approvingCoachId === coach.user_id}
                                        onClick={() => onApproveCoach(coach.user_id)}
                                    >
                                        {approvingCoachId === coach.user_id
                                            ? t(lang, "Approving...", "Ø¬Ø§Ø±ÙŠ Ø§Ù„Ø§Ø¹ØªÙ…Ø§Ø¯...")
                                            : t(lang, "Approve", "Ø§Ø¹ØªÙ…Ø§Ø¯")}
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
                            <h3 className="adm-card-title">{t(lang, "Courts Snapshot", "Ù…Ù„Ø®Øµ Ø§Ù„Ù…Ù„Ø§Ø¹Ø¨")}</h3>
                            <p className="adm-card-sub">
                                {t(lang, "Current status and hourly rate per court.", "Ø§Ù„Ø­Ø§Ù„Ø© Ø§Ù„Ø­Ø§Ù„ÙŠØ© ÙˆØ§Ù„Ø³Ø¹Ø± Ø¨Ø§Ù„Ø³Ø§Ø¹Ø© Ù„ÙƒÙ„ Ù…Ù„Ø¹Ø¨.")}
                            </p>
                        </div>
                        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => onNavigate("courts")}>
                            {t(lang, "Manage", "Ø¥Ø¯Ø§Ø±Ø©")}
                        </button>
                    </div>

                    {courts.length === 0 ? (
                        <p className="adm-empty">{t(lang, "No courts found.", "Ù„Ø§ ØªÙˆØ¬Ø¯ Ù…Ù„Ø§Ø¹Ø¨ Ù…Ø³Ø¬Ù„Ø©.")}</p>
                    ) : (
                        courts.slice(0, 5).map((court) => (
                            <div key={court.court_id} className="adm-list-row">
                                <div>
                                    <strong>{court.name}</strong>
                                    <small>
                                        {sportLabel(court.sport_name, lang)} Â· {fmtMoney(court.price_per_hour)}
                                    </small>
                                </div>
                                <StatusBadge status={court.status} lang={lang} />
                            </div>
                        ))
                    )}
                </div>
            </div>

            {profile && (
                <div className="adm-card" style={{ marginTop: "16px" }}>
                    <div className="adm-card-head">
                        <div>
                            <h3 className="adm-card-title">{t(lang, "Your Administrator Account", "Ø¨ÙŠØ§Ù†Ø§Øª Ø­Ø³Ø§Ø¨ Ø§Ù„Ù…Ø´Ø±Ù")}</h3>
                            <p className="adm-card-sub">
                                {t(lang, "Authenticated session details from the database.", "Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„Ø¬Ù„Ø³Ø© Ø§Ù„Ø­Ø§Ù„ÙŠØ© Ù…Ù† Ù‚Ø§Ø¹Ø¯Ø© Ø§Ù„Ø¨ÙŠØ§Ù†Ø§Øª.")}
                            </p>
                        </div>
                        <span className="adm-badge adm-badge--green">{t(lang, "Active Admin", "Ù…Ø´Ø±Ù Ù†Ø´Ø·")}</span>
                    </div>
                    <div className="adm-stats-grid" style={{ marginBottom: 0 }}>
                        <div>
                            <p className="adm-stat-label">{t(lang, "Username", "Ø§Ø³Ù… Ø§Ù„Ù…Ø³ØªØ®Ø¯Ù…")}</p>
                            <p style={{ margin: 0, fontWeight: 600 }}>@{profile.username}</p>
                        </div>
                        <div>
                            <p className="adm-stat-label">{t(lang, "Email", "Ø§Ù„Ø¨Ø±ÙŠØ¯ Ø§Ù„Ø¥Ù„ÙƒØªØ±ÙˆÙ†ÙŠ")}</p>
                            <p style={{ margin: 0, fontWeight: 600 }}>{profile.email}</p>
                        </div>
                        <div>
                            <p className="adm-stat-label">{t(lang, "Phone", "Ø±Ù‚Ù… Ø§Ù„Ù‡Ø§ØªÙ")}</p>
                            <p style={{ margin: 0, fontWeight: 600 }} dir="ltr">{profile.phone || "â€”"}</p>
                        </div>
                        <div>
                            <p className="adm-stat-label">{t(lang, "Hire Date / Salary", "ØªØ§Ø±ÙŠØ® Ø§Ù„ØªØ¹ÙŠÙŠÙ† / Ø§Ù„Ø±Ø§ØªØ¨")}</p>
                            <p style={{ margin: 0, fontWeight: 600 }}>
                                {fmtDate(profile.hireDate, lang)} Â· {fmtMoney(profile.salary || 0)}
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   SECTION 2: COACH APPROVALS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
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
                    <h2 className="adm-page-title">{t(lang, "Coach Approvals", "Ø§Ø¹ØªÙ…Ø§Ø¯ Ø§Ù„Ù…Ø¯Ø±Ø¨ÙŠÙ†")}</h2>
                    <p className="adm-page-sub">
                        {t(
                            lang,
                            "Review newly registered coaches and activate their accounts so they can log in and create programs.",
                            "Ø±Ø§Ø¬Ø¹ Ø·Ù„Ø¨Ø§Øª Ø§Ù„Ù…Ø¯Ø±Ø¨ÙŠÙ† Ø§Ù„Ø¬Ø¯Ø¯ ÙˆÙØ¹Ù‘Ù„ Ø­Ø³Ø§Ø¨Ø§ØªÙ‡Ù… Ù„ÙŠØªÙ…ÙƒÙ†ÙˆØ§ Ù…Ù† ØªØ³Ø¬ÙŠÙ„ Ø§Ù„Ø¯Ø®ÙˆÙ„ ÙˆØ¥Ù†Ø´Ø§Ø¡ Ø§Ù„Ø¨Ø±Ø§Ù…Ø¬."
                        )}
                    </p>
                </div>
                <div className="adm-header-actions">
                    <button type="button" className="adm-btn adm-btn--ghost" onClick={onRefresh} disabled={refreshing}>
                        <DashboardIcon name="refresh" />
                        <span>{refreshing ? t(lang, "Refreshing...", "Ø¬Ø§Ø±ÙŠ Ø§Ù„ØªØ­Ø¯ÙŠØ«...") : t(lang, "Refresh", "ØªØ­Ø¯ÙŠØ«")}</span>
                    </button>
                </div>
            </div>

            <div className="adm-toolbar">
                <div className="adm-search-wrap">
                    <span className="adm-search-icon"><DashboardIcon name="search" /></span>
                    <input
                        type="text"
                        className="adm-input adm-search-input"
                        placeholder={t(lang, "Search by name, username, email, or sport...", "Ø§Ø¨Ø­Ø« Ø¨Ø§Ù„Ø§Ø³Ù… Ø£Ùˆ Ø§Ø³Ù… Ø§Ù„Ù…Ø³ØªØ®Ø¯Ù… Ø£Ùˆ Ø§Ù„Ø¨Ø±ÙŠØ¯ Ø£Ùˆ Ø§Ù„Ø±ÙŠØ§Ø¶Ø©...")}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <select
                    className="adm-input adm-select"
                    value={sportFilter}
                    onChange={(e) => setSportFilter(e.target.value)}
                    aria-label={t(lang, "Filter by sport", "ØªØµÙÙŠØ© Ø­Ø³Ø¨ Ø§Ù„Ø±ÙŠØ§Ø¶Ø©")}
                >
                    <option value="all">{t(lang, "All Sports", "ÙƒÙ„ Ø§Ù„Ø±ÙŠØ§Ø¶Ø§Øª")}</option>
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
                            ? t(lang, "All coach applications have been reviewed! No pending coaches.", "ØªÙ…Øª Ù…Ø±Ø§Ø¬Ø¹Ø© Ø¬Ù…ÙŠØ¹ Ø·Ù„Ø¨Ø§Øª Ø§Ù„Ù…Ø¯Ø±Ø¨ÙŠÙ†! Ù„Ø§ ØªÙˆØ¬Ø¯ Ø·Ù„Ø¨Ø§Øª Ù…Ø¹Ù„Ù‚Ø©.")
                            : t(lang, "No pending coaches match your search filters.", "Ù„Ø§ ÙŠÙˆØ¬Ø¯ Ù…Ø¯Ø±Ø¨ÙˆÙ† ÙŠØ·Ø§Ø¨Ù‚ÙˆÙ† Ù…Ø¹Ø§ÙŠÙŠØ± Ø§Ù„Ø¨Ø­Ø«.")}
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
                        const sport = coach.sport_name || coach.sport || "â€”";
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
                                        {t(lang, "Pending", "Ù‚ÙŠØ¯ Ø§Ù„Ù…Ø±Ø§Ø¬Ø¹Ø©")}
                                    </span>
                                </div>

                                <div className="adm-coach-meta">
                                    <span>
                                        <strong>{t(lang, "Sport:", "Ø§Ù„Ø±ÙŠØ§Ø¶Ø©:")}</strong> {sportLabel(sport, lang)}
                                    </span>
                                    <span>
                                        <strong>{t(lang, "Email:", "Ø§Ù„Ø¨Ø±ÙŠØ¯:")}</strong> {coach.email}
                                    </span>
                                    <span dir="ltr" style={{ textAlign: lang === "ar" ? "right" : "left" }}>
                                        <strong>{t(lang, "Phone:", "Ø§Ù„Ù‡Ø§ØªÙ:")}</strong> {coach.phone || "â€”"}
                                    </span>
                                    <span>
                                        <strong>{t(lang, "Registered:", "ØªØ§Ø±ÙŠØ® Ø§Ù„ØªØ³Ø¬ÙŠÙ„:")}</strong> {fmtDate(coach.created_at, lang)}
                                    </span>
                                </div>

                                {coach.bio && <p className="adm-coach-bio">{coach.bio}</p>}

                                <div className="adm-coach-actions">
                                    <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                                        {t(lang, "Ready for activation", "Ø¬Ø§Ù‡Ø² Ù„Ù„ØªÙØ¹ÙŠÙ„")}
                                    </span>
                                    <button
                                        type="button"
                                        className="adm-btn adm-btn--primary"
                                        disabled={busy}
                                        onClick={() => onApproveCoach(coach.user_id)}
                                    >
                                        {busy ? t(lang, "Approving...", "Ø¬Ø§Ø±ÙŠ Ø§Ù„Ø§Ø¹ØªÙ…Ø§Ø¯...") : t(lang, "Approve Coach", "Ø§Ø¹ØªÙ…Ø§Ø¯ Ø§Ù„Ù…Ø¯Ø±Ø¨")}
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

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   SECTION 3: COURTS & SPORTS MANAGEMENT
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
function CourtsSection({ courts, sports, onReloadCourts, showFeedback, lang }) {
    const [search, setSearch] = useState("");
    const [sportFilter, setSportFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [courtModal, setCourtModal] = useState(null); // { mode: 'add' | 'edit', court?: ... }
    const [slotsModal, setSlotsModal] = useState(null); // { court, date, loading, slots, error }
    const [maintenanceModalCourt, setMaintenanceModalCourt] = useState(null);
    const [maintenanceReason, setMaintenanceReason] = useState("");
    const [maintenanceEndDate, setMaintenanceEndDate] = useState("");
    const [maintenanceEndTime, setMaintenanceEndTime] = useState("");
    const [statusBusyCourtId, setStatusBusyCourtId] = useState(null);
    const [maintenanceErrors, setMaintenanceErrors] = useState({});
    const [maintenanceConflicts, setMaintenanceConflicts] = useState([]);
    const [maintenanceCreated, setMaintenanceCreated] = useState(false);
    const [cancellingConflictId, setCancellingConflictId] = useState(null);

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
            const deadline = new Date();
            deadline.setHours(deadline.getHours() + 4);
            setMaintenanceModalCourt(court);
            setMaintenanceReason("");
            setMaintenanceEndDate(localDateInput(deadline));
            setMaintenanceEndTime(`${String(deadline.getHours()).padStart(2, "0")}:${String(deadline.getMinutes()).padStart(2, "0")}`);
            setMaintenanceErrors({});
            setMaintenanceConflicts([]);
            setMaintenanceCreated(false);
            return;
        }
        setStatusBusyCourtId(court.court_id);
        try {
            await updateCourtStatus(court.court_id, status);
            await onReloadCourts();
        } catch (err) {
            showFeedback("error", err.message || t(lang, "Could not update court status.", "ØªØ¹Ø°Ø± ØªØ­Ø¯ÙŠØ« Ø­Ø§Ù„Ø© Ø§Ù„Ù…Ù„Ø¹Ø¨."));
        } finally {
            setStatusBusyCourtId(null);
        }
    };

    const submitCourtMaintenance = async (event) => {
        event.preventDefault();
        const deadline = new Date(`${maintenanceEndDate}T${maintenanceEndTime}`);
        const errors = {};
        if (!maintenanceReason.trim() || maintenanceReason.trim().length < 3) errors.reason = t(lang, "Add a short reason (at least 3 characters).", "Ø§ÙƒØªØ¨ Ø³Ø¨Ø¨ Ø§Ù„ØµÙŠØ§Ù†Ø© (Ù£ Ø£Ø­Ø±Ù Ø¹Ù„Ù‰ Ø§Ù„Ø£Ù‚Ù„)." );
        if (Number.isNaN(deadline.getTime()) || deadline <= new Date()) errors.deadline = t(lang, "Choose a deadline in the future.", "Ø§Ø®ØªØ± Ù…ÙˆØ¹Ø¯ Ø§Ù†ØªÙ‡Ø§Ø¡ ÙÙŠ Ø§Ù„Ù…Ø³ØªÙ‚Ø¨Ù„.");
        setMaintenanceErrors(errors);
        if (Object.keys(errors).length) return;

        setSaving(true);
        try {
            const result = await scheduleMaintenance({
                courtId: maintenanceModalCourt.court_id,
                startDate: new Date().toISOString(),
                endDate: deadline.toISOString(),
                reason: maintenanceReason.trim(),
            });
            const conflicts = result.conflictingBookings || [];
            setMaintenanceConflicts(conflicts);
            setMaintenanceCreated(true);
            await onReloadCourts();
            showFeedback(conflicts.length ? "warning" : "success", conflicts.length
                ? t(lang, `Maintenance started. ${conflicts.length} existing booking(s) need review below.`, `Ø¨Ø¯Ø£Øª Ø§Ù„ØµÙŠØ§Ù†Ø©. ÙŠÙˆØ¬Ø¯ ${conflicts.length} Ø­Ø¬Ø² Ù…ØªØ¹Ø§Ø±Ø¶ ÙŠØ­ØªØ§Ø¬ Ù…Ø±Ø§Ø¬Ø¹ØªÙƒ Ø¨Ø§Ù„Ø£Ø³ÙÙ„.`)
                : t(lang, "Court is now under maintenance.", "Ø§Ù„Ù…Ù„Ø¹Ø¨ Ø§Ù„Ø¢Ù† ØªØ­Øª Ø§Ù„ØµÙŠØ§Ù†Ø©."));
            if (!conflicts.length) setMaintenanceModalCourt(null);
        } catch (err) {
            showFeedback("error", err.message || t(lang, "Could not start maintenance.", "ØªØ¹Ø°Ø± Ø¨Ø¯Ø¡ Ø§Ù„ØµÙŠØ§Ù†Ø©."));
        } finally {
            setSaving(false);
        }
    };

    const cancelMaintenanceConflict = async (booking) => {
        setCancellingConflictId(booking.booking_id);
        try {
            const result = await cancelBookingAsAdmin(booking.booking_id);
            setMaintenanceConflicts((current) => current.filter((item) => item.booking_id !== booking.booking_id));
            const refunded = result.cancellation?.refunded_amount ?? booking.final_price;
            showFeedback("success", t(lang, `${fmtMoney(refunded)} refunded to ${booking.member_name}.`, `ØªÙ… Ø±Ø¯ ${fmtMoney(refunded)} Ø¥Ù„Ù‰ ${booking.member_name}.`));
        } catch (err) {
            showFeedback("error", err.message || t(lang, "Could not cancel and refund this booking.", "ØªØ¹Ø°Ø± Ø¥Ù„ØºØ§Ø¡ Ø§Ù„Ø­Ø¬Ø² ÙˆØ±Ø¯ Ø§Ù„Ù…Ø¨Ù„Øº."));
        } finally { setCancellingConflictId(null); }
    };

    const handleSaveCourt = async (e) => {
        e.preventDefault();
        const errs = {};
        if (!formName.trim() || formName.trim().length < 2) {
            errs.name = t(lang, "Enter a court name (at least 2 characters).", "Ø£Ø¯Ø®Ù„ Ø§Ø³Ù… Ø§Ù„Ù…Ù„Ø¹Ø¨ (Ø­Ø±ÙÙŠÙ† Ø¹Ù„Ù‰ Ø§Ù„Ø£Ù‚Ù„).");
        }
        if (!formSportId) {
            errs.sportId = t(lang, "Select a sport for this court.", "Ø§Ø®ØªØ± Ø§Ù„Ø±ÙŠØ§Ø¶Ø© Ø§Ù„Ø®Ø§ØµØ© Ø¨Ù‡Ø°Ø§ Ø§Ù„Ù…Ù„Ø¹Ø¨.");
        }
        const parsedPrice = Number(formPrice);
        if (formPrice === "" || Number.isNaN(parsedPrice) || parsedPrice < 0) {
            errs.price = t(lang, "Enter a valid non-negative hourly price.", "Ø£Ø¯Ø®Ù„ Ø³Ø¹Ø±Ø§Ù‹ ØµØ­ÙŠØ­Ø§Ù‹ Ù„Ù„Ø³Ø§Ø¹Ø© (0 Ø£Ùˆ Ø£ÙƒØ«Ø±).");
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
                showFeedback("success", t(lang, `Court "${formName.trim()}" added successfully.`, `ØªÙ…Øª Ø¥Ø¶Ø§ÙØ© Ø§Ù„Ù…Ù„Ø¹Ø¨ "${formName.trim()}" Ø¨Ù†Ø¬Ø§Ø­.`));
            } else {
                await updateCourt(courtModal.court.court_id, {
                    name: formName.trim(),
                    sportId: parseInt(formSportId, 10),
                    pricePerHour: parsedPrice,
                });
                if (["available", "closed"].includes(courtModal.court.status) && formStatus !== courtModal.court.status) {
                    await updateCourtStatus(courtModal.court.court_id, formStatus);
                }
                showFeedback("success", t(lang, `Court "${formName.trim()}" updated successfully.`, `ØªÙ… ØªØ­Ø¯ÙŠØ« Ø§Ù„Ù…Ù„Ø¹Ø¨ "${formName.trim()}" Ø¨Ù†Ø¬Ø§Ø­.`));
            }
            setCourtModal(null);
            await onReloadCourts();
        } catch (err) {
            showFeedback("error", err.message || t(lang, "Failed to save court.", "ØªØ¹Ø°Ø± Ø­ÙØ¸ Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„Ù…Ù„Ø¹Ø¨."));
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
                error: err.message || t(lang, "Failed to load court slots.", "ØªØ¹Ø°Ø± ØªØ­Ù…ÙŠÙ„ Ù…ÙˆØ§Ø¹ÙŠØ¯ Ø§Ù„Ù…Ù„Ø¹Ø¨."),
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

    return (
        <div className="adm-section">
            <div className="adm-page-header">
                <div>
                    <h2 className="adm-page-title">{t(lang, "Courts", "\u0627\u0644\u0645\u0644\u0627\u0639\u0628")}</h2>
                    <p className="adm-page-sub">
                        {t(
                            lang,
                            "Add new courts, update hourly pricing, inspect daily availability slots, or change court status.",
                            "Ø£Ø¶Ù Ù…Ù„Ø§Ø¹Ø¨ Ø¬Ø¯ÙŠØ¯Ø©ØŒ ÙˆØ­Ø¯Ù‘Ø« Ø§Ù„Ø£Ø³Ø¹Ø§Ø± Ø¨Ø§Ù„Ø³Ø§Ø¹Ø©ØŒ ÙˆØ§Ø³ØªØ¹Ø±Ø¶ Ø§Ù„Ù…ÙˆØ§Ø¹ÙŠØ¯ Ø§Ù„Ù…ØªØ§Ø­Ø©ØŒ Ø£Ùˆ ØºÙŠÙ‘Ø± Ø­Ø§Ù„Ø© Ø§Ù„Ù…Ù„Ø¹Ø¨."
                        )}
                    </p>
                </div>
                <div className="adm-header-actions">
                    <button type="button" className="adm-btn adm-btn--primary" onClick={openAddModal}>
                        <DashboardIcon name="plus" />
                        <span>{t(lang, "Add Court", "Ø¥Ø¶Ø§ÙØ© Ù…Ù„Ø¹Ø¨")}</span>
                    </button>
                </div>
            </div>

            <div className="adm-toolbar">
                <div className="adm-search-wrap">
                    <span className="adm-search-icon"><DashboardIcon name="search" /></span>
                    <input
                        type="text"
                        className="adm-input adm-search-input"
                        placeholder={t(lang, "Search courts by name or sport...", "Ø§Ø¨Ø­Ø« Ø¨Ø§Ø³Ù… Ø§Ù„Ù…Ù„Ø¹Ø¨ Ø£Ùˆ Ø§Ù„Ø±ÙŠØ§Ø¶Ø©...")}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <label className="adm-court-filter">
                    <span>{t(lang, "Sport", "Ø§Ù„Ø±ÙŠØ§Ø¶Ø©")}</span>
                    <select className="adm-input adm-select" value={sportFilter} onChange={(e) => setSportFilter(e.target.value)}>
                        <option value="all">{t(lang, "All sports", "ÙƒÙ„ Ø§Ù„Ø±ÙŠØ§Ø¶Ø§Øª")}</option>
                        {sports.map((s) => <option key={s.sport_id} value={String(s.sport_id)}>{sportLabel(s.name, lang)}</option>)}
                    </select>
                </label>
                <label className="adm-court-filter">
                    <span>{t(lang, "Status", "Ø§Ù„Ø­Ø§Ù„Ø©")}</span>
                    <select className="adm-input adm-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                        <option value="all">{t(lang, "All statuses", "ÙƒÙ„ Ø§Ù„Ø­Ø§Ù„Ø§Øª")}</option>
                        <option value="available">{t(lang, "Available", "Ù…ØªØ§Ø­")}</option>
                        <option value="booked">{t(lang, "Booked now", "Ù…Ø­Ø¬ÙˆØ² Ø§Ù„Ø¢Ù†")}</option>
                        <option value="scheduled">{t(lang, "Maintenance scheduled", "ØµÙŠØ§Ù†Ø© Ù…Ø¬Ø¯ÙˆÙ„Ø©")}</option>
                        <option value="maintenance">{t(lang, "In maintenance", "ØªØ­Øª Ø§Ù„ØµÙŠØ§Ù†Ø©")}</option>
                        <option value="closed">{t(lang, "Closed", "Ù…ØºÙ„Ù‚")}</option>
                    </select>
                </label>
                <span className="adm-court-result-count">{t(lang, `Showing ${filteredCourts.length} of ${courts.length} courts`, `Ø¹Ø±Ø¶ ${filteredCourts.length} Ù…Ù† ${courts.length} Ù…Ù„Ø¹Ø¨`)}</span>
            </div>

            {filteredCourts.length === 0 ? (
                <div className="adm-card adm-court-empty">
                    <span className="adm-court-empty-icon"><DashboardIcon name="courtSearch" size={25} /></span>
                    <h3>{courts.length === 0 ? t(lang, "No courts added yet", "Ù„Ù… ØªØªÙ… Ø¥Ø¶Ø§ÙØ© Ù…Ù„Ø§Ø¹Ø¨ Ø¨Ø¹Ø¯") : t(lang, "No courts found", "Ù„Ù… ÙŠØªÙ… Ø§Ù„Ø¹Ø«ÙˆØ± Ø¹Ù„Ù‰ Ù…Ù„Ø§Ø¹Ø¨")}</h3>
                    <p className="adm-empty">{courts.length === 0
                        ? t(lang, "Add your first court to start managing availability and maintenance.", "Ø£Ø¶Ù Ø£ÙˆÙ„ Ù…Ù„Ø¹Ø¨ Ù„Ø¨Ø¯Ø¡ Ø¥Ø¯Ø§Ø±Ø© Ø§Ù„Ø¥ØªØ§Ø­Ø© ÙˆØ§Ù„ØµÙŠØ§Ù†Ø©.")
                        : t(lang, "Try another search or clear the filters to see all courts.", "Ø¬Ø±Ù‘Ø¨ Ø¨Ø­Ø«Ø§Ù‹ Ø¢Ø®Ø± Ø£Ùˆ Ø§Ù…Ø³Ø­ Ø¹ÙˆØ§Ù…Ù„ Ø§Ù„ØªØµÙÙŠØ© Ù„Ø¹Ø±Ø¶ ÙƒÙ„ Ø§Ù„Ù…Ù„Ø§Ø¹Ø¨.")}</p>
                    <button type="button" className="adm-btn adm-btn--primary adm-btn--sm" onClick={courts.length === 0 ? openAddModal : () => { setSearch(""); setSportFilter("all"); setStatusFilter("all"); }}>
                        {courts.length === 0 ? t(lang, "Add your first court", "Ø£Ø¶Ù Ø£ÙˆÙ„ Ù…Ù„Ø¹Ø¨") : t(lang, "Clear filters", "Ù…Ø³Ø­ Ø¹ÙˆØ§Ù…Ù„ Ø§Ù„ØªØµÙÙŠØ©")}
                    </button>
                </div>
            ) : (
                <div className="adm-court-grid">
                    {filteredCourts.map((court) => {
                        return (
                            <article key={court.court_id} className="adm-court-card">
                                <div className="adm-court-card-head">
                                    <div className="adm-court-title-wrap">
                                        <span className="adm-sport-mark" style={{ "--sport-accent": SPORT_VISUAL[court.sport_name]?.tint || "#365cf5" }} aria-hidden="true">{SPORT_VISUAL[court.sport_name]?.mark || "ðŸ…"}</span>
                                        <div>
                                        <h3 className="adm-court-title">{court.name}</h3>
                                        <span className="adm-court-sport">{sportLabel(court.sport_name, lang)}</span>
                                        </div>
                                    </div>
                                    <StatusBadge status={court.status} lang={lang} />
                                </div>

                                <div className="adm-court-price">
                                    {fmtMoney(court.price_per_hour)} <small>/ {t(lang, "hour", "Ø³Ø§Ø¹Ø©")}</small>
                                </div>

                                <p className="adm-court-status-note">
                                    {court.status === "scheduled"
                                        ? t(lang, "Maintenance is scheduled. The court will block bookings during the selected period.", "Ø§Ù„ØµÙŠØ§Ù†Ø© Ù…Ø¬Ø¯ÙˆÙ„Ø© ÙˆØ³ÙŠØªÙ… Ø¥ÙŠÙ‚Ø§Ù Ø§Ù„Ø­Ø¬Ø² Ø®Ù„Ø§Ù„ Ø§Ù„ÙØªØ±Ø© Ø§Ù„Ù…Ø­Ø¯Ø¯Ø©.")
                                        : court.status === "maintenance"
                                        ? t(lang, "This court is under maintenance now.", "Ø§Ù„Ù…Ù„Ø¹Ø¨ ØªØ­Øª Ø§Ù„ØµÙŠØ§Ù†Ø© Ø§Ù„Ø¢Ù†.")
                                        : court.status === "closed"
                                        ? t(lang, "This court is closed to bookings.", "Ø§Ù„Ù…Ù„Ø¹Ø¨ Ù…ØºÙ„Ù‚ Ù„Ù„Ø­Ø¬Ø².")
                                        : t(lang, "This court is ready for bookings.", "Ø§Ù„Ù…Ù„Ø¹Ø¨ Ù…ØªØ§Ø­ Ù„Ù„Ø­Ø¬Ø².")}
                                </p>

                                <div className="adm-court-footer adm-court-actions">
                                    <div className="adm-court-status-actions" role="group" aria-label={t(lang, "Set court status", "ØªØ­Ø¯ÙŠØ¯ Ø­Ø§Ù„Ø© Ø§Ù„Ù…Ù„Ø¹Ø¨")}>
                                        {[["available", "Available", "Ù…ØªØ§Ø­"], ["maintenance", "Maintenance", "ØµÙŠØ§Ù†Ø©"], ["closed", "Closed", "Ù…ØºÙ„Ù‚"]].map(([value, en, ar]) => (
                                            <button key={value} type="button" className={`adm-court-state-button adm-court-state-button--${value} ${court.status === value ? "is-active" : ""}`} aria-pressed={court.status === value} disabled={statusBusyCourtId === court.court_id || court.status === "maintenance"} onClick={() => chooseCourtStatus(court, value)}>
                                                {statusBusyCourtId === court.court_id && value !== "maintenance" ? t(lang, "Savingâ€¦", "Ø¬Ø§Ø±Ù Ø§Ù„Ø­ÙØ¸â€¦") : t(lang, en, ar)}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="adm-row-actions">
                                        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => openSlotsModal(court)}>
                                            {t(lang, "View slots", "Ø¹Ø±Ø¶ Ø§Ù„Ù…ÙˆØ§Ø¹ÙŠØ¯")}
                                        </button>
                                        <button
                                            type="button"
                                            className="adm-btn adm-btn--ghost adm-btn--sm"
                                            onClick={() => openEditModal(court)}
                                        >
                                            {t(lang, "Edit", "ØªØ¹Ø¯ÙŠÙ„")}
                                        </button>
                                        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={async () => {
                                            if (!window.confirm(t(lang, `Remove ${court.name} from bookings?`, `Ø¥Ø²Ø§Ù„Ø© ${court.name} Ù…Ù† Ø§Ù„Ø­Ø¬ÙˆØ²Ø§ØªØŸ`))) return;
                                            try { await deleteOrCloseCourt(court.court_id); await onReloadCourts(); showFeedback("success", t(lang, "Court removed from active booking.", "ØªÙ…Øª Ø¥Ø²Ø§Ù„Ø© Ø§Ù„Ù…Ù„Ø¹Ø¨ Ù…Ù† Ø§Ù„Ø­Ø¬ÙˆØ²Ø§Øª.")); }
                                            catch (err) { showFeedback("error", err.message || t(lang, "Could not remove court.", "ØªØ¹Ø°Ø± Ø¥Ø²Ø§Ù„Ø© Ø§Ù„Ù…Ù„Ø¹Ø¨.")); }
                                        }}>{t(lang, "Remove", "Ø¥Ø²Ø§Ù„Ø©")}</button>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {/* Add / Edit Court Modal */}
            {courtModal && (
                <Modal
                    title={
                        courtModal.mode === "add"
                            ? t(lang, "Add a New Court", "Ø¥Ø¶Ø§ÙØ© Ù…Ù„Ø¹Ø¨ Ø¬Ø¯ÙŠØ¯")
                            : t(lang, "Edit Court Details", "ØªØ¹Ø¯ÙŠÙ„ Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„Ù…Ù„Ø¹Ø¨")
                    }
                    onClose={() => !saving && setCourtModal(null)}
                >
                    <form className="adm-form" onSubmit={handleSaveCourt} noValidate>
                        <div className="adm-form-group">
                            <label htmlFor="court-name-input">{t(lang, "Court Name", "Ø§Ø³Ù… Ø§Ù„Ù…Ù„Ø¹Ø¨")}</label>
                            <input
                                id="court-name-input"
                                type="text"
                                className={`adm-input ${formErrors.name ? "has-error" : ""}`}
                                placeholder={t(lang, "e.g. Center Court (Clay)", "Ù…Ø«Ø§Ù„: Ø§Ù„Ù…Ù„Ø¹Ø¨ Ø§Ù„Ø±Ø¦ÙŠØ³ÙŠ")}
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
                                <label htmlFor="court-sport-select">{t(lang, "Sport", "Ø§Ù„Ø±ÙŠØ§Ø¶Ø©")}</label>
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
                                    <option value="">{t(lang, "Choose a sport...", "Ø§Ø®ØªØ± Ø±ÙŠØ§Ø¶Ø©...")}</option>
                                    {sports.map((s) => (
                                        <option key={s.sport_id} value={String(s.sport_id)}>
                                            {sportLabel(s.name, lang)}
                                        </option>
                                    ))}
                                </select>
                                {formErrors.sportId && <p className="adm-field-error">{formErrors.sportId}</p>}
                            </div>

                            <div className="adm-form-group">
                                <label htmlFor="court-price-input">{t(lang, "Hourly Rate (EGP)", "Ø§Ù„Ø³Ø¹Ø± Ù„Ù„Ø³Ø§Ø¹Ø© (Ø¬Ù†ÙŠÙ‡)")}</label>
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
                                <span className="adm-court-control-label">{t(lang, "Availability", "Ø§Ù„Ø¥ØªØ§Ø­Ø©")}</span>
                                {["scheduled", "maintenance"].includes(courtModal.court.status) ? (
                                    <p className="adm-court-status-note">{t(lang, "Availability is managed automatically by the maintenance schedule.", "Ø§Ù„Ø¥ØªØ§Ø­Ø© ØªÙØ¯Ø§Ø± ØªÙ„Ù‚Ø§Ø¦ÙŠÙ‹Ø§ Ø­Ø³Ø¨ Ø¬Ø¯ÙˆÙ„ Ø§Ù„ØµÙŠØ§Ù†Ø©.")}</p>
                                ) : (
                                    <div className="adm-court-availability-picker" role="group" aria-label={t(lang, "Court availability", "Ø¥ØªØ§Ø­Ø© Ø§Ù„Ù…Ù„Ø¹Ø¨")}>
                                        {["available", "closed"].map((status) => (
                                            <button key={status} type="button" className={formStatus === status ? "is-active" : ""} aria-pressed={formStatus === status} onClick={() => setFormStatus(status)}>
                                                {status === "available" ? t(lang, "Available for bookings", "Ù…ØªØ§Ø­ Ù„Ù„Ø­Ø¬Ø²") : t(lang, "Closed to bookings", "Ù…ØºÙ„Ù‚ Ù„Ù„Ø­Ø¬Ø²")}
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
                                {t(lang, "Cancel", "Ø¥Ù„ØºØ§Ø¡")}
                            </button>
                            <button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>
                                {saving
                                    ? t(lang, "Saving...", "Ø¬Ø§Ø±ÙŠ Ø§Ù„Ø­ÙØ¸...")
                                    : courtModal.mode === "add"
                                    ? t(lang, "Create Court", "Ø¥Ù†Ø´Ø§Ø¡ Ø§Ù„Ù…Ù„Ø¹Ø¨")
                                    : t(lang, "Save Changes", "Ø­ÙØ¸ Ø§Ù„ØªØ¹Ø¯ÙŠÙ„Ø§Øª")}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {maintenanceModalCourt && (
                <Modal title={t(lang, `Start maintenance Â· ${maintenanceModalCourt.name}`, `Ø¨Ø¯Ø¡ ØµÙŠØ§Ù†Ø© Â· ${maintenanceModalCourt.name}`)} onClose={() => !saving && setMaintenanceModalCourt(null)} closeDisabled={saving}>
                    <form className="adm-form" onSubmit={submitCourtMaintenance} noValidate>
                        <p className="adm-card-sub">{t(lang, "The court will become unavailable now and return automatically at the deadline.", "Ø³ÙŠØªÙˆÙ‚Ù Ø§Ù„Ø­Ø¬Ø² Ø§Ù„Ø¢Ù† ÙˆÙŠØ¹ÙˆØ¯ Ø§Ù„Ù…Ù„Ø¹Ø¨ Ù…ØªØ§Ø­Ù‹Ø§ ØªÙ„Ù‚Ø§Ø¦ÙŠÙ‹Ø§ Ø¹Ù†Ø¯ Ù…ÙˆØ¹Ø¯ Ø§Ù„Ø§Ù†ØªÙ‡Ø§Ø¡.")}</p>
                        <div className="adm-form-group">
                            <label htmlFor="court-maintenance-deadline">{t(lang, "Expected return date and time", "Ù…ÙˆØ¹Ø¯ Ø¹ÙˆØ¯Ø© Ø§Ù„Ù…Ù„Ø¹Ø¨")}</label>
                            <div className="adm-maintenance-datetime">
                                <input id="court-maintenance-deadline" type="date" min={localDateInput()} className={`adm-input ${maintenanceErrors.deadline ? "has-error" : ""}`} value={maintenanceEndDate} onChange={(event) => setMaintenanceEndDate(event.target.value)} disabled={saving} />
                                <input aria-label={t(lang, "Return time", "ÙˆÙ‚Øª Ø§Ù„Ø¹ÙˆØ¯Ø©")} type="time" className={`adm-input ${maintenanceErrors.deadline ? "has-error" : ""}`} value={maintenanceEndTime} onChange={(event) => setMaintenanceEndTime(event.target.value)} disabled={saving} />
                            </div>
                            {maintenanceErrors.deadline && <p className="adm-field-error">{maintenanceErrors.deadline}</p>}
                        </div>
                        <div className="adm-form-group">
                            <label htmlFor="court-maintenance-reason">{t(lang, "What needs fixing?", "Ù…Ø§ Ø³Ø¨Ø¨ Ø§Ù„ØµÙŠØ§Ù†Ø©ØŸ")}</label>
                            <textarea id="court-maintenance-reason" maxLength={255} className={`adm-input adm-textarea ${maintenanceErrors.reason ? "has-error" : ""}`} value={maintenanceReason} onChange={(event) => setMaintenanceReason(event.target.value)} disabled={saving} />
                            {maintenanceErrors.reason && <p className="adm-field-error">{maintenanceErrors.reason}</p>}
                        </div>
                        <div className="adm-form-group">
                        </div>
                        {maintenanceCreated && maintenanceConflicts.length > 0 && <div className="adm-maintenance-conflict-list">
                            <h4>{t(lang, "Bookings that overlap this maintenance", "Ø­Ø¬ÙˆØ²Ø§Øª ØªØªØ¹Ø§Ø±Ø¶ Ù…Ø¹ Ø§Ù„ØµÙŠØ§Ù†Ø©")}</h4>
                            <p>{t(lang, "Cancel each affected booking to refund the amount paid to the member's wallet.", "Ø£Ù„ØºÙ ÙƒÙ„ Ø­Ø¬Ø² Ù…ØªØ£Ø«Ø± Ù„Ø¥Ø¹Ø§Ø¯Ø© Ø§Ù„Ù…Ø¨Ù„Øº Ø§Ù„Ù…Ø¯ÙÙˆØ¹ Ø¥Ù„Ù‰ Ù…Ø­ÙØ¸Ø© Ø§Ù„Ø¹Ø¶Ùˆ.")}</p>
                            {maintenanceConflicts.map((booking) => <div key={booking.booking_id} className="adm-maintenance-conflict-row">
                                <div><strong>{booking.member_name}</strong><span>{fmtDate(booking.play_date, lang)} Â· {fmtTime(booking.start_time)}â€“{fmtTime(booking.end_time)}</span></div>
                                <button type="button" className="adm-btn adm-btn--danger adm-btn--sm" disabled={cancellingConflictId === booking.booking_id} onClick={() => cancelMaintenanceConflict(booking)}>{cancellingConflictId === booking.booking_id ? t(lang, "Refundingâ€¦", "Ø¬Ø§Ø±Ù Ø±Ø¯ Ø§Ù„Ù…Ø¨Ù„Øºâ€¦") : t(lang, `Cancel Â· ${fmtMoney(booking.final_price)}`, `Ø¥Ù„ØºØ§Ø¡ Â· ${fmtMoney(booking.final_price)}`)}</button>
                            </div>)}
                        </div>}
                        <div className="adm-modal-actions">
                            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setMaintenanceModalCourt(null)} disabled={saving}>{t(lang, "Cancel", "Ø¥Ù„ØºØ§Ø¡")}</button>
                            {!maintenanceCreated && <button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>{saving ? t(lang, "Startingâ€¦", "Ø¬Ø§Ø±Ù Ø§Ù„Ø¨Ø¯Ø¡â€¦") : t(lang, "Start maintenance", "Ø¨Ø¯Ø¡ Ø§Ù„ØµÙŠØ§Ù†Ø©")}</button>}
                            {maintenanceCreated && maintenanceConflicts.length === 0 && <button type="button" className="adm-btn adm-btn--primary" onClick={() => setMaintenanceModalCourt(null)}>{t(lang, "Done", "ØªÙ…")}</button>}
                        </div>
                    </form>
                </Modal>
            )}

            {/* Court Slots Inspection Modal */}
            {slotsModal && (
                <Modal
                    title={`${slotsModal.court.name} â€” ${t(lang, "Daily Slots", "Ø§Ù„Ù…ÙˆØ§Ø¹ÙŠØ¯ Ø§Ù„ÙŠÙˆÙ…ÙŠØ©")}`}
                    onClose={() => setSlotsModal(null)}
                >
                    <div className="adm-form">
                        <div className="adm-form-group">
                            <label htmlFor="slots-date-input">{t(lang, "Select Date", "Ø§Ø®ØªØ± Ø§Ù„ØªØ§Ø±ÙŠØ®")}</label>
                            <input
                                id="slots-date-input"
                                type="date"
                                className="adm-input"
                                value={slotsModal.date}
                                onChange={(e) => openSlotsModal(slotsModal.court, e.target.value)}
                            />
                        </div>

                        {slotsModal.loading && (
                            <p className="adm-empty">{t(lang, "Loading slots...", "Ø¬Ø§Ø±ÙŠ ØªØ­Ù…ÙŠÙ„ Ø§Ù„Ù…ÙˆØ§Ø¹ÙŠØ¯...")}</p>
                        )}
                        {slotsModal.error && <AlertBanner feedback={{ type: "error", text: slotsModal.error }} />}
                        {!slotsModal.loading && !slotsModal.error && slotsModal.slots.length === 0 && (
                            <p className="adm-empty">{t(lang, "No slots returned for this date.", "Ù„Ø§ ØªÙˆØ¬Ø¯ Ù…ÙˆØ§Ø¹ÙŠØ¯ Ù…ØªØ§Ø­Ø© Ù„Ù‡Ø°Ø§ Ø§Ù„ØªØ§Ø±ÙŠØ®.")}</p>
                        )}
                        {!slotsModal.loading && slotsModal.slots.length > 0 && (
                            <div className="adm-slots-grid">
                                {slotsModal.slots.map((slot, idx) => {
                                    const start = fmtTime(slot.start_time || slot.startTime);
                                    const end = fmtTime(slot.end_time || slot.endTime);
                                    const slotStatus = slot.status || (slot.available ? "available" : "booked");
                                    return (
                                        <div key={`${start}-${idx}`} className="adm-slot-pill">
                                            <strong>{start} â€“ {end}</strong>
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
    const options = [["Football", "âš½"], ["Basketball", "ðŸ€"], ["Tennis", "ðŸŽ¾"], ["Volleyball", "ðŸ"], ["Badminton", "ðŸ¸"], ["Padel", "ðŸŽ¾"], ["Squash", "ðŸ¸"], ["Futsal", "âš½"], ["Pickleball", "ðŸ“"], ["Table Tennis", "ðŸ“"], ["Racquetball", "ðŸŽ¾"], ["Handball", "ðŸ¤¾"], ["Rugby", "ðŸ‰"], ["Cricket", "ðŸ"], ["Baseball", "âš¾"], ["Softball", "ðŸ¥Ž"], ["Hockey", "ðŸ‘"], ["Ice Hockey", "ðŸ’"], ["Swimming", "ðŸŠ"], ["Athletics", "ðŸƒ"], ["Gymnastics", "ðŸ¤¸"], ["Boxing", "ðŸ¥Š"], ["Martial Arts", "ðŸ¥‹"], ["Other", "ï¼‹"]];
    const existingSportNames = new Set(sports.map((sport) => sport.name.trim().toLowerCase()));
    const availableOptions = options.filter(([name]) => name === "Other" || !existingSportNames.has(name.toLowerCase()));
    const add = async (event) => {
        event.preventDefault();
        const name = choice === "Other" ? custom.trim() : choice;
        if (!name) return;
        if (existingSportNames.has(name.toLowerCase())) {
            showFeedback("error", t(lang, "This sport has already been added. Choose it from the sports list below.", "ØªÙ…Øª Ø¥Ø¶Ø§ÙØ© Ù‡Ø°Ù‡ Ø§Ù„Ø±ÙŠØ§Ø¶Ø© Ø¨Ø§Ù„ÙØ¹Ù„. Ø§Ø®ØªØ±Ù‡Ø§ Ù…Ù† Ù‚Ø§Ø¦Ù…Ø© Ø§Ù„Ø±ÙŠØ§Ø¶Ø§Øª Ø£Ø¯Ù†Ø§Ù‡."));
            return;
        }
        setSaving(true);
        try { await createSport({ name }); await onReload(); setChoice(""); setCustom(""); showFeedback("success", t(lang, "Sport added.", "ØªÙ…Øª Ø¥Ø¶Ø§ÙØ© Ø§Ù„Ø±ÙŠØ§Ø¶Ø©.")); }
        catch (error) { showFeedback("error", error.message); }
        finally { setSaving(false); }
    };
    return <div className="adm-section">
        <div className="adm-page-header"><div><h2 className="adm-page-title">{t(lang, "Sports", "Ø§Ù„Ø±ÙŠØ§Ø¶Ø§Øª")}</h2></div></div>
        <form className="adm-card adm-sports-add" onSubmit={add}>
            <label className="adm-form-group"><span>{t(lang, "Choose a sport", "Ø§Ø®ØªØ± Ø±ÙŠØ§Ø¶Ø©")}</span><select className="adm-input adm-select" value={choice} onChange={(event) => setChoice(event.target.value)} required><option value="">{t(lang, "Select a sportâ€¦", "Ø§Ø®ØªØ± Ø±ÙŠØ§Ø¶Ø©â€¦")}</option>{availableOptions.map(([name, icon]) => <option key={name} value={name}>{icon}  {name === "Other" ? t(lang, "Other (enter a name)", "Ø£Ø®Ø±Ù‰ (Ø£Ø¯Ø®Ù„ Ø§Ù„Ø§Ø³Ù…)") : name}</option>)}</select></label>
            {choice === "Other" && <label className="adm-form-group"><span>{t(lang, "Sport name", "Ø§Ø³Ù… Ø§Ù„Ø±ÙŠØ§Ø¶Ø©")}</span><input className="adm-input" value={custom} onChange={(event) => setCustom(event.target.value)} maxLength={50} required /></label>}
            <button className="adm-btn adm-btn--primary" type="submit" disabled={saving}>{saving ? t(lang, "Addingâ€¦", "Ø¬Ø§Ø±Ù Ø§Ù„Ø¥Ø¶Ø§ÙØ©â€¦") : t(lang, "Add sport", "Ø¥Ø¶Ø§ÙØ© Ø§Ù„Ø±ÙŠØ§Ø¶Ø©")}</button>
        </form>
        <div className="adm-sport-admin-grid">{sports.map((sport) => { const visual = SPORT_VISUAL[sport.name] || { mark: "ðŸ…", tint: "#365cf5" }; return <article key={sport.sport_id} className="adm-card adm-sport-admin-card" style={{ "--sport-accent": visual.tint }}><span className="adm-sport-mark" aria-hidden="true">{visual.mark}</span><strong>{sportLabel(sport.name, lang)}</strong><button className="adm-btn adm-btn--ghost adm-btn--sm" type="button" onClick={async () => { if (!window.confirm(t(lang, `Remove ${sport.name}?`, `Ø¥Ø²Ø§Ù„Ø© ${sport.name}ØŸ`))) return; try { await deleteSport(sport.sport_id); await onReload(); showFeedback("success", t(lang, "Sport removed.", "ØªÙ…Øª Ø¥Ø²Ø§Ù„Ø© Ø§Ù„Ø±ÙŠØ§Ø¶Ø©.")); } catch (error) { showFeedback("error", error.message); } }}>{t(lang, "Remove", "Ø¥Ø²Ø§Ù„Ø©")}</button></article>; })}</div>
    </div>;
}

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   SECTION 4: MAINTENANCE & CONFLICTING BOOKINGS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
function MaintenanceSection({ courts, showFeedback, lang, onReloadCourts }) {
    const [records, setRecords] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [editor, setEditor] = useState(null);
    const [deadlineError, setDeadlineError] = useState("");
    const [busy, setBusy] = useState(null);
    const refresh = useCallback(async () => {
        try {
            const groups = await Promise.all(courts.map((court) => fetchCourtMaintenance(court.court_id)));
            setRecords(groups.flat().filter((record) => record.status === "in_progress"));
            setError("");
        } catch (err) { setError(err.message || t(lang, "Could not load active maintenance.", "ØªØ¹Ø°Ø± ØªØ­Ù…ÙŠÙ„ Ø§Ù„ØµÙŠØ§Ù†Ø© Ø§Ù„Ø­Ø§Ù„ÙŠØ©.")); }
        finally { setLoading(false); }
    }, [courts, lang]);
    useEffect(() => {
        Promise.resolve().then(refresh);
        const timer = window.setInterval(() => { refresh(); onReloadCourts(); }, 60000);
        return () => window.clearInterval(timer);
    }, [refresh, onReloadCourts]);
    const applyAction = async (record, action, endDate) => {
        setBusy(record.maintenance_id);
        try {
            await manageActiveCourtMaintenance(record.maintenance_id, action, endDate);
            setEditor(null);
            await refresh();
            await onReloadCourts();
            showFeedback("success", action === "return"
                ? t(lang, "Court returned from maintenance.", "ØªÙ…Øª Ø¥Ø¹Ø§Ø¯Ø© Ø§Ù„Ù…Ù„Ø¹Ø¨ Ù…Ù† Ø§Ù„ØµÙŠØ§Ù†Ø©.")
                : t(lang, "Return deadline updated.", "ØªÙ… ØªØ¹Ø¯ÙŠÙ„ Ù…ÙˆØ¹Ø¯ Ø¹ÙˆØ¯Ø© Ø§Ù„Ù…Ù„Ø¹Ø¨."));
        } catch (err) { showFeedback("error", err.message || t(lang, "Could not update maintenance.", "ØªØ¹Ø°Ø± ØªØ­Ø¯ÙŠØ« Ø§Ù„ØµÙŠØ§Ù†Ø©.")); }
        finally { setBusy(null); }
    };
    const saveDeadline = (event) => {
        event.preventDefault();
        const end = new Date(`${editor.date}T${editor.time}`);
        if (!editor.date || !editor.time || Number.isNaN(end.getTime()) || end <= new Date()) {
            setDeadlineError(t(lang, "Choose a return time in the future.", "Ø§Ø®ØªØ± Ù…ÙˆØ¹Ø¯ Ø¹ÙˆØ¯Ø© ÙÙŠ Ø§Ù„Ù…Ø³ØªÙ‚Ø¨Ù„."));
            return;
        }
        applyAction({ maintenance_id: editor.id }, "deadline", end.toISOString());
    };
    return (
        <div className="adm-section">
            <div className="adm-page-header">
                <div><h2 className="adm-page-title">{t(lang, "Maintenance", "Ø§Ù„ØµÙŠØ§Ù†Ø©")}</h2>
                    <p className="adm-page-sub">{t(lang, "Courts here are unavailable until their return time. They reopen automatically when it passes.", "Ø§Ù„Ù…Ù„Ø§Ø¹Ø¨ Ù‡Ù†Ø§ Ù…ØªÙˆÙ‚ÙØ© Ø­ØªÙ‰ Ù…ÙˆØ¹Ø¯ Ø§Ù„Ø¹ÙˆØ¯Ø©ØŒ ÙˆØ³ØªÙØªØ­ ØªÙ„Ù‚Ø§Ø¦ÙŠÙ‹Ø§ Ø¹Ù†Ø¯ Ø­Ù„ÙˆÙ„Ù‡.")}</p></div>
                <button className="adm-btn adm-btn--ghost" type="button" onClick={() => { setLoading(true); refresh(); }}><DashboardIcon name="refresh" size={15} />{t(lang, "Refresh", "ØªØ­Ø¯ÙŠØ«")}</button>
            </div>
            {loading ? <div className="adm-card"><p className="adm-empty">{t(lang, "Loadingâ€¦", "Ø¬Ø§Ø±Ù Ø§Ù„ØªØ­Ù…ÙŠÙ„â€¦")}</p></div>
                : error ? <div className="adm-card adm-empty-state"><p>{error}</p><button className="adm-btn adm-btn--primary adm-btn--sm" type="button" onClick={() => { setLoading(true); refresh(); }}>{t(lang, "Try again", "Ø­Ø§ÙˆÙ„ Ù…Ø¬Ø¯Ø¯Ù‹Ø§")}</button></div>
                    : records.length === 0 ? <div className="adm-card adm-maintenance-empty"><span className="adm-court-empty-icon"><DashboardIcon name="maintenance" size={24} /></span><h3>{t(lang, "No courts under maintenance", "Ù„Ø§ ØªÙˆØ¬Ø¯ Ù…Ù„Ø§Ø¹Ø¨ ØªØ­Øª Ø§Ù„ØµÙŠØ§Ù†Ø©")}</h3><p>{t(lang, "Start maintenance from the court card in Courts.", "Ø§Ø¨Ø¯Ø£ Ø§Ù„ØµÙŠØ§Ù†Ø© Ù…Ù† ÙƒØ§Ø±Øª Ø§Ù„Ù…Ù„Ø¹Ø¨ ÙÙŠ ØµÙØ­Ø© Ø§Ù„Ù…Ù„Ø§Ø¹Ø¨ ÙˆØ§Ù„Ø±ÙŠØ§Ø¶Ø§Øª.")}</p></div>
                        : <div className="adm-maintenance-active-list">{records.map((record) => <article key={record.maintenance_id} className="adm-card adm-maintenance-active-card">
                            <div className="adm-maintenance-active-head"><div><span className="adm-badge adm-badge--amber">{t(lang, "Under maintenance", "ØªØ­Øª Ø§Ù„ØµÙŠØ§Ù†Ø©")}</span><h3>{record.court_name}</h3><p>{record.reason}</p></div>
                                <div className="adm-maintenance-return-time"><span>{t(lang, "Expected return", "Ù…ÙˆØ¹Ø¯ Ø§Ù„Ø¹ÙˆØ¯Ø©")}</span><strong>{fmtDateTime(record.end_date, lang)}</strong></div></div>
                            <div className="adm-maintenance-active-meta"><span>{t(lang, "Started", "Ø¨Ø¯Ø£Øª")}: {fmtDateTime(record.start_date, lang)}</span></div>
                            <div className="adm-row-actions">
                                <button className="adm-btn adm-btn--ghost adm-btn--sm" type="button" disabled={busy === record.maintenance_id} onClick={() => { const end = new Date(record.end_date); setDeadlineError(""); setEditor({ id: record.maintenance_id, name: record.court_name, date: localDateInput(end), time: `${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}` }); }}>{t(lang, "Change return time", "ØªØ¹Ø¯ÙŠÙ„ Ù…ÙˆØ¹Ø¯ Ø§Ù„Ø¹ÙˆØ¯Ø©")}</button>
                                <button className="adm-btn adm-btn--primary adm-btn--sm" type="button" disabled={busy === record.maintenance_id} onClick={() => applyAction(record, "return")}>{busy === record.maintenance_id ? t(lang, "Updatingâ€¦", "Ø¬Ø§Ø±Ù Ø§Ù„ØªØ­Ø¯ÙŠØ«â€¦") : t(lang, "Return from maintenance", "Ø¥Ø¹Ø§Ø¯Ø© Ø§Ù„Ù…Ù„Ø¹Ø¨")}</button>
                            </div>
                        </article>)}</div>}
            {editor && <Modal title={t(lang, `Change return time Â· ${editor.name}`, `ØªØ¹Ø¯ÙŠÙ„ Ù…ÙˆØ¹Ø¯ Ø§Ù„Ø¹ÙˆØ¯Ø© Â· ${editor.name}`)} onClose={() => busy === null && setEditor(null)} closeDisabled={busy !== null}>
                <form className="adm-form" onSubmit={saveDeadline} noValidate><p className="adm-card-sub">{t(lang, "The court stays unavailable until this time.", "Ø³ÙŠØ¸Ù„ Ø§Ù„Ù…Ù„Ø¹Ø¨ ØºÙŠØ± Ù…ØªØ§Ø­ Ø­ØªÙ‰ Ù‡Ø°Ø§ Ø§Ù„Ù…ÙˆØ¹Ø¯.")}</p>
                    <div className="adm-maintenance-datetime"><input aria-label={t(lang, "Return date", "ØªØ§Ø±ÙŠØ® Ø§Ù„Ø¹ÙˆØ¯Ø©")} type="date" min={localDateInput()} className={`adm-input ${deadlineError ? "has-error" : ""}`} value={editor.date} onChange={(e) => { setEditor((v) => ({ ...v, date: e.target.value })); setDeadlineError(""); }} />
                        <input aria-label={t(lang, "Return time", "ÙˆÙ‚Øª Ø§Ù„Ø¹ÙˆØ¯Ø©")} type="time" className={`adm-input ${deadlineError ? "has-error" : ""}`} value={editor.time} onChange={(e) => { setEditor((v) => ({ ...v, time: e.target.value })); setDeadlineError(""); }} /></div>
                    {deadlineError && <p className="adm-field-error">{deadlineError}</p>}
                    <div className="adm-modal-actions"><button className="adm-btn adm-btn--ghost" type="button" onClick={() => setEditor(null)} disabled={busy !== null}>{t(lang, "Cancel", "Ø¥Ù„ØºØ§Ø¡")}</button><button className="adm-btn adm-btn--primary" type="submit" disabled={busy !== null}>{t(lang, "Save deadline", "Ø­ÙØ¸ Ø§Ù„Ù…ÙˆØ¹Ø¯")}</button></div>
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

    const submit = async (event) => {
        event.preventDefault();
        const nextErrors = {};
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = t(lang, "Enter a valid email address.", "Ø£Ø¯Ø®Ù„ Ø¨Ø±ÙŠØ¯Ù‹Ø§ Ø¥Ù„ÙƒØªØ±ÙˆÙ†ÙŠÙ‹Ø§ ØµØ­ÙŠØ­Ù‹Ø§.");
        if (password.length < 8) nextErrors.password = t(lang, "Use at least 8 characters.", "Ø§Ø³ØªØ®Ø¯Ù… 8 Ø£Ø­Ø±Ù Ø¹Ù„Ù‰ Ø§Ù„Ø£Ù‚Ù„.");
        if (salary === "" || !Number.isFinite(Number(salary)) || Number(salary) < 0) nextErrors.salary = t(lang, "Enter a valid salary.", "Ø£Ø¯Ø®Ù„ Ø±Ø§ØªØ¨Ù‹Ø§ ØµØ­ÙŠØ­Ù‹Ø§.");
        setErrors(nextErrors);
        if (Object.keys(nextErrors).length) return;
        setSaving(true);
        try {
            await createAdminAccount({ email: email.trim().toLowerCase(), password, salary: Number(salary) });
            setEmail(""); setPassword(""); setSalary("");
            showFeedback("success", t(lang, "Admin account created. They will complete their profile at first login.", "ØªÙ… Ø¥Ù†Ø´Ø§Ø¡ Ø­Ø³Ø§Ø¨ Ø§Ù„Ù…Ø´Ø±Ù. Ø³ÙŠÙƒÙ…Ù„ Ø¨ÙŠØ§Ù†Ø§ØªÙ‡ Ø¹Ù†Ø¯ Ø£ÙˆÙ„ ØªØ³Ø¬ÙŠÙ„ Ø¯Ø®ÙˆÙ„."));
        } catch (error) {
            setErrors({ email: error.code === "EMAIL_TAKEN" ? t(lang, "This email is already in use.", "Ù‡Ø°Ø§ Ø§Ù„Ø¨Ø±ÙŠØ¯ Ù…Ø³ØªØ®Ø¯Ù… Ø¨Ø§Ù„ÙØ¹Ù„.") : error.message });
        } finally { setSaving(false); }
    };

    return <div className="adm-section">
        <div className="adm-page-header"><div><h2 className="adm-page-title">{t(lang, "Create Administrator", "Ø¥Ø¶Ø§ÙØ© Ù…Ø´Ø±Ù")}</h2></div></div>
        <div className="adm-card"><form className="adm-form" onSubmit={submit} noValidate>
            <div className="adm-form-row">
                <div className="adm-form-group"><label htmlFor="adm-email">{t(lang, "Email address", "Ø§Ù„Ø¨Ø±ÙŠØ¯ Ø§Ù„Ø¥Ù„ÙƒØªØ±ÙˆÙ†ÙŠ")}</label><input id="adm-email" className={`adm-input ${errors.email ? "has-error" : ""}`} type="email" dir="ltr" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />{errors.email && <p className="adm-field-error">{errors.email}</p>}</div>
                <div className="adm-form-group"><label htmlFor="adm-salary">{t(lang, "Monthly salary (EGP)", "Ø§Ù„Ø±Ø§ØªØ¨ Ø§Ù„Ø´Ù‡Ø±ÙŠ (Ø¬Ù†ÙŠÙ‡)")}</label><input id="adm-salary" className={`adm-input ${errors.salary ? "has-error" : ""}`} type="number" min="0" step="0.01" value={salary} onChange={(event) => setSalary(event.target.value)} required />{errors.salary && <p className="adm-field-error">{errors.salary}</p>}</div>
            </div>
            <div className="adm-form-row"><div className="adm-form-group"><label htmlFor="adm-password">{t(lang, "Temporary password", "ÙƒÙ„Ù…Ø© Ø§Ù„Ù…Ø±ÙˆØ± Ø§Ù„Ù…Ø¤Ù‚ØªØ©")}</label><input id="adm-password" className={`adm-input ${errors.password ? "has-error" : ""}`} type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />{errors.password && <p className="adm-field-error">{errors.password}</p>}</div></div>
            <div className="adm-form-actions"><button type="submit" className="adm-btn adm-btn--primary" disabled={saving}>{saving ? t(lang, "Creatingâ€¦", "Ø¬Ø§Ø±Ù Ø§Ù„Ø¥Ù†Ø´Ø§Ø¡â€¦") : t(lang, "Create Admin Account", "Ø¥Ù†Ø´Ø§Ø¡ Ø­Ø³Ø§Ø¨ Ø§Ù„Ù…Ø´Ø±Ù")}</button></div>
        </form></div>
    </div>;
}
function MembershipPlansSection({ plans, onReload, showFeedback, lang }) {
    const [form, setForm] = useState({ name: "", price: "", durationMonths: "1", discountPercentage: "0" });
    const [saving, setSaving] = useState(false);
    const submit = async (event) => {
        event.preventDefault();
        setSaving(true);
        try {
            await createMembershipPlan({ ...form, price: Number(form.price), durationMonths: Number(form.durationMonths), discountPercentage: Number(form.discountPercentage) });
            setForm({ name: "", price: "", durationMonths: "1", discountPercentage: "0" });
            await onReload();
            showFeedback("success", t(lang, "Membership plan added.", "ØªÙ…Øª Ø¥Ø¶Ø§ÙØ© Ø®Ø·Ø© Ø§Ù„Ø¹Ø¶ÙˆÙŠØ©."));
        } catch (error) { showFeedback("error", error.message || t(lang, "Could not add this plan.", "ØªØ¹Ø°Ø± Ø¥Ø¶Ø§ÙØ© Ø§Ù„Ø®Ø·Ø©.")); }
        finally { setSaving(false); }
    };
    const remove = async (plan) => {
        if (!window.confirm(t(lang, `Remove ${plan.name}?`, `Ø¥Ø²Ø§Ù„Ø© ${plan.name}ØŸ`))) return;
        try { await deleteMembershipPlan(plan.plan_id); await onReload(); showFeedback("success", t(lang, "Plan removed.", "ØªÙ…Øª Ø¥Ø²Ø§Ù„Ø© Ø§Ù„Ø®Ø·Ø©.")); }
        catch (error) { showFeedback("error", error.message || t(lang, "Could not remove this plan.", "ØªØ¹Ø°Ø± Ø¥Ø²Ø§Ù„Ø© Ø§Ù„Ø®Ø·Ø©.")); }
    };
    return <div className="adm-section">
        <div className="adm-page-header"><div><h2 className="adm-page-title">{t(lang, "Membership Plans", "Ø®Ø·Ø· Ø§Ù„Ø¹Ø¶ÙˆÙŠØ©")}</h2></div></div>
        <form className="adm-card adm-form" onSubmit={submit}>
            <h3 className="adm-card-title">{t(lang, "Add a plan", "Ø¥Ø¶Ø§ÙØ© Ø®Ø·Ø©")}</h3>
            <div className="adm-form-grid">
                <label className="adm-form-group">{t(lang, "Plan name", "Ø§Ø³Ù… Ø§Ù„Ø®Ø·Ø©")}<input className="adm-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={100} required /></label>
                <label className="adm-form-group">{t(lang, "Price (EGP)", "Ø§Ù„Ø³Ø¹Ø± (Ø¬Ù†ÙŠÙ‡)")}<input className="adm-input" type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required /></label>
                <label className="adm-form-group">{t(lang, "Duration (months)", "Ø§Ù„Ù…Ø¯Ø© (Ø¨Ø§Ù„Ø£Ø´Ù‡Ø±)")}<input className="adm-input" type="number" min="1" step="1" value={form.durationMonths} onChange={(e) => setForm({ ...form, durationMonths: e.target.value })} required /></label>
                <label className="adm-form-group">{t(lang, "Booking discount (%)", "Ø®ØµÙ… Ø§Ù„Ø­Ø¬Ø² (%)")}<input className="adm-input" type="number" min="0" max="100" step="0.01" value={form.discountPercentage} onChange={(e) => setForm({ ...form, discountPercentage: e.target.value })} required /></label>
            </div>
            <button className="adm-btn adm-btn--primary" type="submit" disabled={saving}>{t(lang, saving ? "Savingâ€¦" : "Add plan", saving ? "Ø¬Ø§Ø±Ù Ø§Ù„Ø­ÙØ¸â€¦" : "Ø¥Ø¶Ø§ÙØ© Ø§Ù„Ø®Ø·Ø©")}</button>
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
        if (!/^[a-zA-Z0-9_]{3,50}$/.test(form.username.trim())) { setError(t(lang, "Username must be 3â€“50 letters, numbers, or underscores.", "Ø§Ø³Ù… Ø§Ù„Ù…Ø³ØªØ®Ø¯Ù… Ù…Ù† 3 Ø¥Ù„Ù‰ 50 Ø­Ø±ÙÙ‹Ø§ Ø£Ùˆ Ø±Ù‚Ù…Ù‹Ø§ Ø£Ùˆ Ø´Ø±Ø·Ø© Ø³ÙÙ„ÙŠØ©.")); return; }
        if (!form.firstName.trim() || !form.lastName.trim() || !form.phone.trim()) { setError(t(lang, "Complete all fields.", "Ø£ÙƒÙ…Ù„ ÙƒÙ„ Ø§Ù„Ø¨ÙŠØ§Ù†Ø§Øª.")); return; }
        setSaving(true);
        try { const result = await updateMyProfile({ ...form, username: form.username.trim() }); onSaved(result.user); }
        catch (err) { setError(err.message || t(lang, "Could not save your profile.", "ØªØ¹Ø°Ø± Ø­ÙØ¸ Ø¨ÙŠØ§Ù†Ø§ØªÙƒ.")); }
        finally { setSaving(false); }
    };
    return <div className="admin-first-login-overlay"><section className="admin-first-login-card" role="dialog" aria-modal="true" aria-labelledby="admin-first-login-title"><h1 id="admin-first-login-title">{t(lang, "Complete your profile", "Ø£ÙƒÙ…Ù„ Ø¨ÙŠØ§Ù†Ø§ØªÙƒ")}</h1><p>{t(lang, "Add the details needed to use your admin account.", "Ø£Ø¯Ø®Ù„ Ø§Ù„Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„Ù…Ø·Ù„ÙˆØ¨Ø© Ù„Ù„Ø¨Ø¯Ø¡ Ø¨Ø§Ø³ØªØ®Ø¯Ø§Ù… Ø­Ø³Ø§Ø¨ Ø§Ù„Ù…Ø´Ø±Ù.")}</p><form className="adm-form" onSubmit={submit} noValidate>
        <label className="adm-form-group">{t(lang, "First name", "Ø§Ù„Ø§Ø³Ù… Ø§Ù„Ø£ÙˆÙ„")}<input className="adm-input" autoComplete="given-name" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required /></label>
        <label className="adm-form-group">{t(lang, "Last name", "Ø§Ø³Ù… Ø§Ù„Ø¹Ø§Ø¦Ù„Ø©")}<input className="adm-input" autoComplete="family-name" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required /></label>
        <label className="adm-form-group">{t(lang, "Username", "Ø§Ø³Ù… Ø§Ù„Ù…Ø³ØªØ®Ø¯Ù…")}<input className="adm-input" dir="ltr" autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required /></label>
        <label className="adm-form-group">{t(lang, "Phone number", "Ø±Ù‚Ù… Ø§Ù„Ù‡Ø§ØªÙ")}<input className="adm-input" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></label>
        {error && <p className="adm-field-error" role="alert">{error}</p>}<button className="adm-btn adm-btn--primary" type="submit" disabled={saving}>{saving ? t(lang, "Savingâ€¦", "Ø¬Ø§Ø±Ù Ø§Ù„Ø­ÙØ¸â€¦") : t(lang, "Continue", "Ù…ØªØ§Ø¨Ø¹Ø©")}</button>
    </form></section></div>;
}

function AdminWalletSection({ lang }) {
    const [wallet, setWallet] = useState({ loading: true, error: "", balance: 0 });
    const [history, setHistory] = useState([]);
    const [amount, setAmount] = useState("");
    const [action, setAction] = useState("add");
    const [note, setNote] = useState("");
    const [saving, setSaving] = useState(false);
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
    return <div className="adm-section"><div className="adm-page-header"><div><h2 className="adm-page-title">{t(lang, "Wallet", "???????")}</h2></div></div>
        <section className="adm-card adm-wallet-balance"><span>{t(lang, "Available balance", "?????? ??????")}</span><strong>{wallet.loading ? "â€¦" : fmtMoney(wallet.balance)}</strong>{wallet.error && <p className="adm-field-error">{wallet.error}</p>}</section>
        <form className="adm-card adm-wallet-adjust" onSubmit={submit}><h3>{t(lang, "Manage balance", "????? ??????")}</h3><div className="adm-wallet-adjust-row"><select className="adm-input adm-select" value={action} onChange={(event) => setAction(event.target.value)}><option value="add">{t(lang, "Add money", "????? ?????")}</option><option value="remove">{t(lang, "Remove money", "??? ?????")}</option></select><input className="adm-input" type="number" min="0.01" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} placeholder={t(lang, "Amount (EGP)", "?????? (????)")} /><input className="adm-input" value={note} maxLength={150} onChange={(event) => setNote(event.target.value)} placeholder={t(lang, "Note", "??????")} /><button className="adm-btn adm-btn--primary" disabled={saving}>{t(lang, "Save", "???")}</button></div></form>
        <section className="adm-card adm-wallet-history"><h3>{t(lang, "Wallet history", "??? ???????")}</h3>{history.length ? <div className="adm-table-wrap"><table className="adm-table"><thead><tr><th>{t(lang, "Activity", "???????")}</th><th>{t(lang, "Details", "????????")}</th><th>{t(lang, "Amount", "??????")}</th><th>{t(lang, "Date", "???????")}</th></tr></thead><tbody>{history.map((row) => <tr key={row.transaction_id}><td>{row.type === "topup" ? t(lang, "Added", "?????") : t(lang, "Removed", "???")}</td><td>{row.description || "â€”"}</td><td>{fmtMoney(row.amount)}</td><td>{fmtDateTime(row.created_at, lang)}</td></tr>)}</tbody></table></div> : <p className="adm-empty">{t(lang, "No wallet activity yet.", "?? ???? ????? ???.")}</p>}</section>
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
                    label: `${labelText} (${rows.length}) Â· ${t(lang, "Avg", "Ø§Ù„Ù…ØªÙˆØ³Ø·")}: ${fmtMoney(stats.avg)} Â· ${t(lang, "Min", "Ø§Ù„Ø£Ø¯Ù†Ù‰")}: ${fmtMoney(stats.min)} Â· ${t(lang, "Max", "Ø§Ù„Ø£Ø¹Ù„Ù‰")}: ${fmtMoney(stats.max)}`,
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
                label: `${labelText} Â· ${rows.length}`,
                rows,
            };
        });
    }, [dataset, enrichedCourts, allMaintenanceRows, groupBy, sortBy, sortDir, lang]);

    return (
        <div className="adm-section">
            <div className="adm-page-header">
                <div>
                    <h2 className="adm-page-title">{t(lang, "Club Reports", "ØªÙ‚Ø§Ø±ÙŠØ± Ø§Ù„Ù†Ø§Ø¯ÙŠ")}</h2>
                    <p className="adm-page-sub">
                        {t(
                            lang,
                            "Court, maintenance and membership figures.",
                            "Ù…Ù„Ø®ØµØ§Øª Ø¥Ø¯Ø§Ø±ÙŠØ© Ø­ÙŠØ© (Ø§Ù„Ø£Ø¯Ù†Ù‰ / Ø§Ù„Ù…ØªÙˆØ³Ø· / Ø§Ù„Ø£Ø¹Ù„Ù‰) ÙˆØ¬Ø¯Ø§ÙˆÙ„ ØªÙØµÙŠÙ„ÙŠØ© Ù‚Ø§Ø¨Ù„Ø© Ù„Ù„ØªØ¬Ù…ÙŠØ¹ ÙˆØ§Ù„ÙØ±Ø²."
                        )}
                    </p>
                </div>
                <div className="adm-header-actions">
                    <button type="button" className="adm-btn adm-btn--ghost" onClick={loadAllMaintenance} disabled={loadingMaint}>
                        <DashboardIcon name="refresh" />
                        <span>{loadingMaint ? t(lang, "Syncing...", "Ø¬Ø§Ø±ÙŠ Ø§Ù„ØªØ­Ø¯ÙŠØ«...") : t(lang, "Refresh Data", "ØªØ­Ø¯ÙŠØ« Ø§Ù„Ø¨ÙŠØ§Ù†Ø§Øª")}</span>
                    </button>
                </div>
            </div>

            <div className="adm-tabs">
                <button
                    type="button"
                    className={`adm-tab ${tab === "managerial" ? "adm-tab--active" : ""}`}
                    onClick={() => setTab("managerial")}
                >
                    {t(lang, "Summary", "Ø§Ù„ØªÙ‚Ø±ÙŠØ± Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠ")}
                </button>
                <button
                    type="button"
                    className={`adm-tab ${tab === "detailed" ? "adm-tab--active" : ""}`}
                    onClick={() => setTab("detailed")}
                >
                    {t(lang, "Details", "Ø§Ù„ØªÙ‚Ø±ÙŠØ± Ø§Ù„ØªÙØµÙŠÙ„ÙŠ")}
                </button>
            </div>

            {tab === "managerial" ? (
                <>
                    <div className="adm-stats-grid">
                        <StatCard
                            label={t(lang, "Court Hourly Rate (Avg)", "Ù…ØªÙˆØ³Ø· Ø³Ø¹Ø± Ø§Ù„Ø³Ø§Ø¹Ø© Ù„Ù„Ù…Ù„Ø§Ø¹Ø¨")}
                            value={fmtMoney(priceStats.avg)}
                            sub={t(
                                lang,
                                `Min ${fmtMoney(priceStats.min)} Â· Max ${fmtMoney(priceStats.max)}`,
                                `Ø§Ù„Ø£Ø¯Ù†Ù‰ ${fmtMoney(priceStats.min)} Â· Ø§Ù„Ø£Ø¹Ù„Ù‰ ${fmtMoney(priceStats.max)}`
                            )}
                            icon="EGP"
                            accent="#365cf5"
                        />
                        <StatCard
                            label={t(lang, "Maintenance Records", "Ø³Ø¬Ù„Ø§Øª Ø§Ù„ØµÙŠØ§Ù†Ø©")}
                            value={allMaintenanceRows.length}
                            sub={t(lang, "Scheduled periods", "ÙØªØ±Ø§Øª Ù…Ø¬Ø¯ÙˆÙ„Ø©")}
                            icon="maintenance"
                            accent="#d97706"
                        />
                        <StatCard
                            label={t(lang, "Maintenance Courts", "Ù…Ù„Ø§Ø¹Ø¨ ØªØ­Øª Ø§Ù„ØµÙŠØ§Ù†Ø©")}
                            value={courtMaintBreakdown.entries.length}
                            sub={t(lang, "Courts with maintenance", "Ù…Ù„Ø§Ø¹Ø¨ Ù„Ù‡Ø§ Ø³Ø¬Ù„Ø§Øª ØµÙŠØ§Ù†Ø©")}
                            icon="â†•"
                            accent="#2563eb"
                        />
                        <StatCard
                            label={t(lang, "Membership Avg Price", "Ù…ØªÙˆØ³Ø· Ø³Ø¹Ø± Ø§Ù„Ø¹Ø¶ÙˆÙŠØ©")}
                            value={fmtMoney(planPriceStats.avg)}
                            sub={t(
                                lang,
                                `Avg discount ${planDiscountStats.avg.toFixed(1)}% (Max ${planDiscountStats.max.toFixed(0)}%)`,
                                `Ù…ØªÙˆØ³Ø· Ø§Ù„Ø®ØµÙ… ${planDiscountStats.avg.toFixed(1)}% (Ø§Ù„Ø£Ù‚ØµÙ‰ ${planDiscountStats.max.toFixed(0)}%)`
                            )}
                            icon="â˜…"
                            accent="#7c3aed"
                        />
                    </div>

                    <div className="adm-grid-2">
                        <div className="adm-card">
                            <div className="adm-card-head">
                                <div>
                                    <h3 className="adm-card-title">{t(lang, "Hourly rate by sport", "Ø§Ù„Ø£Ø³Ø¹Ø§Ø± Ø­Ø³Ø¨ Ø§Ù„Ø±ÙŠØ§Ø¶Ø©")}</h3>
                                    <p className="adm-card-sub">
                                        {t(lang, "Visual comparison of court pricing across sports.", "Ù…Ù‚Ø§Ø±Ù†Ø© Ø¨ØµØ±ÙŠØ© Ù„Ø£Ø³Ø¹Ø§Ø± Ø§Ù„Ù…Ù„Ø§Ø¹Ø¨ Ø­Ø³Ø¨ Ø§Ù„Ø±ÙŠØ§Ø¶Ø©.")}
                                    </p>
                                </div>
                            </div>
                            {sportBreakdown.entries.length === 0 ? (
                                <p className="adm-empty">{t(lang, "No court pricing data.", "Ù„Ø§ ØªÙˆØ¬Ø¯ Ø¨ÙŠØ§Ù†Ø§Øª Ù…Ù„Ø§Ø¹Ø¨.")}</p>
                            ) : (
                                <div className="adm-bar-list">
                                    {sportBreakdown.entries.map((item) => (
                                        <div key={item.sport} className="adm-bar-row">
                                            <div className="adm-bar-meta">
                                                <strong>
                                                    {sportLabel(item.sport, lang)} ({item.count})
                                                </strong>
                                                <span>
                                                    {t(lang, "Avg", "Ù…ØªÙˆØ³Ø·")} {fmtMoney(item.avg)} ({fmtMoney(item.min)} â€“ {fmtMoney(item.max)})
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
                                    <h3 className="adm-card-title">{t(lang, "Maintenance by Court", "Ø§Ù„ØµÙŠØ§Ù†Ø© Ø­Ø³Ø¨ Ø§Ù„Ù…Ù„Ø¹Ø¨")}</h3>
                                    <p className="adm-card-sub">
                                        {t(lang, "Maintenance schedule count for each court.", "Ø¹Ø¯Ø¯ Ù…ÙˆØ§Ø¹ÙŠØ¯ Ø§Ù„ØµÙŠØ§Ù†Ø© Ù„ÙƒÙ„ Ù…Ù„Ø¹Ø¨.")}
                                    </p>
                                </div>
                            </div>
                            {loadingMaint ? (
                                <p className="adm-empty">{t(lang, "Aggregating maintenance records...", "Ø¬Ø§Ø±ÙŠ ØªØ¬Ù…ÙŠØ¹ Ø³Ø¬Ù„Ø§Øª Ø§Ù„ØµÙŠØ§Ù†Ø©...")}</p>
                            ) : courtMaintBreakdown.entries.length === 0 ? (
                                <p className="adm-empty">{t(lang, "No maintenance records yet.", "Ù„Ø§ ØªÙˆØ¬Ø¯ Ø³Ø¬Ù„Ø§Øª ØµÙŠØ§Ù†Ø© Ø¨Ø¹Ø¯.")}</p>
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
                            aria-label={t(lang, "Report dataset", "Ù†ÙˆØ¹ Ø§Ù„ØªÙ‚Ø±ÙŠØ±")}
                        >
                            <option value="courts">{t(lang, "Court pricing", "Ø¬Ø¯ÙˆÙ„ Ø§Ù„Ù…Ù„Ø§Ø¹Ø¨ ÙˆØ§Ù„Ø£Ø³Ø¹Ø§Ø±")}</option>
                            <option value="maintenance">{t(lang, "Maintenance history", "Ø¬Ø¯ÙˆÙ„ Ø³Ø¬Ù„ Ø§Ù„ØµÙŠØ§Ù†Ø©")}</option>
                        </select>

                        <select
                            className="adm-input adm-select"
                            value={groupBy}
                            onChange={(e) => setGroupBy(e.target.value)}
                            aria-label={t(lang, "Group by", "ØªØ¬Ù…ÙŠØ¹ Ø­Ø³Ø¨")}
                        >
                            <option value="none">{t(lang, "Group by: None", "Ø¨Ø¯ÙˆÙ† ØªØ¬Ù…ÙŠØ¹")}</option>
                            {dataset === "courts" ? (
                                <>
                                    <option value="sport">{t(lang, "Group by: Sport", "ØªØ¬Ù…ÙŠØ¹ Ø­Ø³Ø¨: Ø§Ù„Ø±ÙŠØ§Ø¶Ø©")}</option>
                                    <option value="status">{t(lang, "Group by: Status", "ØªØ¬Ù…ÙŠØ¹ Ø­Ø³Ø¨: Ø§Ù„Ø­Ø§Ù„Ø©")}</option>
                                </>
                            ) : (
                                <>
                                    <option value="court">{t(lang, "Group by: Court", "ØªØ¬Ù…ÙŠØ¹ Ø­Ø³Ø¨: Ø§Ù„Ù…Ù„Ø¹Ø¨")}</option>
                                    <option value="status">{t(lang, "Group by: Status", "ØªØ¬Ù…ÙŠØ¹ Ø­Ø³Ø¨: Ø§Ù„Ø­Ø§Ù„Ø©")}</option>
                                </>
                            )}
                        </select>

                        <select
                            className="adm-input adm-select"
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            aria-label={t(lang, "Sort by", "ÙØ±Ø² Ø­Ø³Ø¨")}
                        >
                            {dataset === "courts" ? (
                                <>
                                    <option value="price_per_hour">{t(lang, "Sort: Hourly Rate", "ÙØ±Ø²: Ø§Ù„Ø³Ø¹Ø± Ø¨Ø§Ù„Ø³Ø§Ø¹Ø©")}</option>
                                    <option value="name">{t(lang, "Sort: Court Name", "ÙØ±Ø²: Ø§Ø³Ù… Ø§Ù„Ù…Ù„Ø¹Ø¨")}</option>
                                    <option value="sport_name">{t(lang, "Sort: Sport", "ÙØ±Ø²: Ø§Ù„Ø±ÙŠØ§Ø¶Ø©")}</option>
                                    <option value="status">{t(lang, "Sort: Status", "ÙØ±Ø²: Ø§Ù„Ø­Ø§Ù„Ø©")}</option>
                                </>
                            ) : (
                                <>
                                    <option value="start_date">{t(lang, "Sort: Start Date", "ÙØ±Ø²: ØªØ§Ø±ÙŠØ® Ø§Ù„Ø¨Ø¯Ø§ÙŠØ©")}</option>
                                    <option value="court_name">{t(lang, "Sort: Court", "ÙØ±Ø²: Ø§Ù„Ù…Ù„Ø¹Ø¨")}</option>
                                    <option value="status">{t(lang, "Sort: Status", "ÙØ±Ø²: Ø§Ù„Ø­Ø§Ù„Ø©")}</option>
                                </>
                            )}
                        </select>

                        <button
                            type="button"
                            className="adm-btn adm-btn--ghost"
                            onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                        >
                            {sortDir === "asc" ? t(lang, "â†‘ Ascending", "â†‘ ØªØµØ§Ø¹Ø¯ÙŠ") : t(lang, "â†“ Descending", "â†“ ØªÙ†Ø§Ø²Ù„ÙŠ")}
                        </button>
                    </div>

                    {dataset === "courts" ? (
                        <div className="adm-table-wrap">
                            <table className="adm-table">
                                <thead>
                                    <tr>
                                        <th>{t(lang, "Court Name", "Ø§Ø³Ù… Ø§Ù„Ù…Ù„Ø¹Ø¨")}</th>
                                        <th>{t(lang, "Sport", "Ø§Ù„Ø±ÙŠØ§Ø¶Ø©")}</th>
                                        <th>{t(lang, "Hourly Rate", "Ø§Ù„Ø³Ø¹Ø±/Ø³Ø§Ø¹Ø©")}</th>
                                        <th>{t(lang, "Status", "Ø§Ù„Ø­Ø§Ù„Ø©")}</th>
                                        <th>{t(lang, "Maint. Windows", "Ù…Ø±Ø§Øª Ø§Ù„ØµÙŠØ§Ù†Ø©")}</th>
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
                                ? t(lang, "Loading maintenance records...", "Ø¬Ø§Ø±ÙŠ ØªØ­Ù…ÙŠÙ„ Ø³Ø¬Ù„Ø§Øª Ø§Ù„ØµÙŠØ§Ù†Ø©...")
                                : t(lang, "No maintenance records available.", "Ù„Ø§ ØªÙˆØ¬Ø¯ Ø³Ø¬Ù„Ø§Øª ØµÙŠØ§Ù†Ø© Ù…ØªØ§Ø­Ø©.")}
                        </p>
                    ) : (
                        <div className="adm-table-wrap">
                            <table className="adm-table">
                                <thead>
                                    <tr>
                                        <th>{t(lang, "Court", "Ø§Ù„Ù…Ù„Ø¹Ø¨")}</th>
                                        <th>{t(lang, "Start", "Ø§Ù„Ø¨Ø¯Ø§ÙŠØ©")}</th>
                                        <th>{t(lang, "End", "Ø§Ù„Ù†Ù‡Ø§ÙŠØ©")}</th>
                                        <th>{t(lang, "Reason", "Ø§Ù„Ø³Ø¨Ø¨")}</th>
                                        <th>{t(lang, "Status", "Ø§Ù„Ø­Ø§Ù„Ø©")}</th>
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

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   MAIN ADMIN DASHBOARD SHELL
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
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
                        "ØªØ¹Ø°Ø± Ø§Ù„Ø§ØªØµØ§Ù„ Ø¨Ø®Ø§Ø¯Ù… ClubHub. ÙŠØ±Ø¬Ù‰ Ø§Ù„ØªØ£ÙƒØ¯ Ù…Ù† ØªØ´ØºÙŠÙ„ Ø§Ù„Ø®Ø§Ø¯Ù…."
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
                    `ØªÙ… Ø§Ø¹ØªÙ…Ø§Ø¯ Ø§Ù„Ù…Ø¯Ø±Ø¨ ${coachName} ÙˆÙŠÙ…ÙƒÙ†Ù‡ Ø§Ù„Ø¢Ù† ØªØ³Ø¬ÙŠÙ„ Ø§Ù„Ø¯Ø®ÙˆÙ„.`
                )
            );
        } catch (err) {
            showFeedback("error", err.message || t(lang, "Failed to approve coach.", "ØªØ¹Ø°Ø± Ø§Ø¹ØªÙ…Ø§Ø¯ Ø§Ù„Ù…Ø¯Ø±Ø¨."));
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
            showFeedback("error", err.message || t(lang, "Failed to refresh coaches.", "ØªØ¹Ø°Ø± ØªØ­Ø¯ÙŠØ« Ù‚Ø§Ø¦Ù…Ø© Ø§Ù„Ù…Ø¯Ø±Ø¨ÙŠÙ†."));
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
    const navItems = [
        { id: "overview", icon: <DashboardIcon name="overview" />, label: t(lang, "Overview", "Ù†Ø¸Ø±Ø© Ø¹Ø§Ù…Ø©") },
        {
            id: "coaches",
            icon: <DashboardIcon name="coaches" />,
            label: t(lang, "Coach Approvals", "Ø§Ø¹ØªÙ…Ø§Ø¯ Ø§Ù„Ù…Ø¯Ø±Ø¨ÙŠÙ†"),
            badge: pendingCoaches.length,
        },
        { id: "courts", icon: <DashboardIcon name="courts" />, label: t(lang, "Courts", "\u0627\u0644\u0645\u0644\u0627\u0639\u0628") },
        { id: "sports", icon: <DashboardIcon name="courts" />, label: t(lang, "Sports", "\u0627\u0644\u0631\u064a\u0627\u0636\u0627\u062a") },
        { id: "maintenance", icon: <DashboardIcon name="maintenance" />, label: t(lang, "Maintenance", "Ø§Ù„ØµÙŠØ§Ù†Ø©") },
        { id: "memberships", icon: <DashboardIcon name="membership" />, label: t(lang, "Membership Plans", "\u062e\u0637\u0637 \u0627\u0644\u0639\u0636\u0648\u064a\u0629") },
        { id: "wallet", icon: <DashboardIcon name="wallet" />, label: t(lang, "Wallet", "\u0627\u0644\u0645\u062d\u0641\u0638\u0629") },
        { id: "notifications", icon: <DashboardIcon name="notifications" />, label: t(lang, "Notifications", "\u0627\u0644\u0625\u0634\u0639\u0627\u0631\u0627\u062a"), badge: notifications.filter((item) => !item.is_read).length },
        { id: "tournaments", icon: <DashboardIcon name="tournaments" />, label: t(lang, "Tournaments", "\u0627\u0644\u0628\u0637\u0648\u0644\u0627\u062a") },
        { id: "admins", icon: <DashboardIcon name="admins" />, label: t(lang, "Admin Team", "Ø¥Ø¶Ø§ÙØ© Ù…Ø´Ø±Ù") },
        { id: "reports", icon: <DashboardIcon name="reports" />, label: t(lang, "Reports", "Ø§Ù„ØªÙ‚Ø§Ø±ÙŠØ±") },
    ];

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
                return <SportsSection sports={sports} onReload={async () => setSports(await fetchSports())} showFeedback={showFeedback} lang={lang} />;
            case "maintenance":
                return (
                    <MaintenanceSection courts={courts} showFeedback={showFeedback} lang={lang} onReloadCourts={handleReloadCourts} />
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
                return <AdminsSection showFeedback={showFeedback} lang={lang} />;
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
                role="admin" roleLabel={t(lang, "Admin", "Ù…Ø´Ø±Ù")} displayName={displayName}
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
                    aria-label={t(lang, "Open menu", "ÙØªØ­ Ø§Ù„Ù‚Ø§Ø¦Ù…Ø©")}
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
                            aria-label={t(lang, "Pending coaches", "Ù…Ø¯Ø±Ø¨ÙˆÙ† Ù…Ø¹Ù„Ù‚ÙˆÙ†")}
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
                            {t(lang, "Loading live admin data from ClubHub backendâ€¦", "Ø¬Ø§Ø±ÙŠ ØªØ­Ù…ÙŠÙ„ Ø¨ÙŠØ§Ù†Ø§Øª Ø§Ù„Ø¥Ø¯Ø§Ø±Ø© Ø§Ù„Ø­ÙŠØ© Ù…Ù† Ø§Ù„Ø®Ø§Ø¯Ù…â€¦")}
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
