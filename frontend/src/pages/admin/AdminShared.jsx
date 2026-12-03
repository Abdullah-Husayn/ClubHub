/* eslint-disable react-refresh/only-export-components */
/* ─── Shared helpers & UI primitives for Admin Dashboard ─────── */

export const t = (lang, en, ar) => (lang === "ar" ? ar : en);

export const SPORT_AR = {
    Football: "كرة القدم",
    Basketball: "كرة السلة",
    Tennis: "التنس",
    Padel: "بادل",
    Volleyball: "الكرة الطائرة",
    Badminton: "الريشة الطائرة",
    Squash: "الإسكواش",
    Futsal: "كرة الصالات",
};

export const sportLabel = (name, lang) =>
    lang === "ar" ? SPORT_AR[name] || name : name;

export const fmtMoney = (n) =>
    `EGP ${Number(n || 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

export const fmtDate = (val, lang = "en") => {
    if (!val) return "—";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

export const fmtDateTime = (val, lang = "en") => {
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

export const fmtTime = (val) => {
    if (!val) return "—";
    const s = String(val);
    if (s.includes("T")) {
        const match = s.match(/T(\d{2}:\d{2})/);
        if (match) return match[1];
    }
    return s.slice(0, 5);
};

export const localDateInput = (date = new Date()) => {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
};

export const computeMinMaxAvg = (numbers) => {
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

export const STATUS_BADGE = {
    available: { cls: "adm-badge--green", en: "Available", ar: "متاح" },
    maintenance: { cls: "adm-badge--amber", en: "Maintenance", ar: "صيانة" },
    closed: { cls: "adm-badge--red", en: "Closed", ar: "مغلق" },
    scheduled: { cls: "adm-badge--blue", en: "Scheduled", ar: "مجدول" },
    in_progress: { cls: "adm-badge--amber", en: "In Progress", ar: "قيد التنفيذ" },
    completed: { cls: "adm-badge--green", en: "Completed", ar: "مكتمل" },
    cancelled: { cls: "adm-badge--gray", en: "Cancelled", ar: "ملغي" },
    upcoming: { cls: "adm-badge--blue", en: "Upcoming", ar: "قادم" },
    unavailable: { cls: "adm-badge--red", en: "Unavailable", ar: "غير متاح" },
};

export function StatusBadge({ status, lang }) {
    const meta = STATUS_BADGE[status] || {
        cls: "adm-badge--gray",
        en: status || "—",
        ar: status || "—",
    };
    return <span className={`adm-badge ${meta.cls}`}>{t(lang, meta.en, meta.ar)}</span>;
}

export const Icons = {
    overview: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
    ),
    coaches: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <polyline points="16 11 18 13 22 9" />
        </svg>
    ),
    courts: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <line x1="12" y1="5" x2="12" y2="19" />
            <circle cx="12" cy="12" r="2.5" />
        </svg>
    ),
    maintenance: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
    ),
    tournaments: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
            <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
            <path d="M4 22h16" />
            <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
            <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
            <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
        </svg>
    ),
    plans: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <line x1="2" y1="10" x2="22" y2="10" />
        </svg>
    ),
    admins: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            <path d="M12 8v4M10 10h4" />
        </svg>
    ),
    reports: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="20" x2="18" y2="10" />
            <line x1="12" y1="20" x2="12" y2="4" />
            <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
    ),
    plus: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
    ),
    search: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
    ),
    refresh: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="23 4 23 10 17 10" />
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
        </svg>
    ),
    globe: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="2" y1="12" x2="22" y2="12" />
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
    ),
    sun: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="5" />
            <line x1="12" y1="1" x2="12" y2="3" />
            <line x1="12" y1="21" x2="12" y2="23" />
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
            <line x1="1" y1="12" x2="3" y2="12" />
            <line x1="21" y1="12" x2="23" y2="12" />
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
        </svg>
    ),
    moon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
    ),
    logout: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
    ),
    menu: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
    ),
    x: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
    ),
};

export function StatCard({ label, value, sub, icon, accent }) {
    return (
        <div className="adm-stat-card">
            <div className="adm-stat-icon" style={{ background: `${accent}18`, color: accent }}>
                {icon}
            </div>
            <div>
                <p className="adm-stat-label">{label}</p>
                <p className="adm-stat-value">{value}</p>
                {sub && <p className="adm-stat-sub">{sub}</p>}
            </div>
        </div>
    );
}

export function Modal({ title, onClose, wide = false, children }) {
    return (
        <div className="adm-modal-overlay" role="dialog" aria-modal="true" onClick={onClose}>
            <div className={`adm-modal ${wide ? "adm-modal--wide" : ""}`} onClick={(e) => e.stopPropagation()}>
                <div className="adm-modal-header">
                    <h3 className="adm-modal-title">{title}</h3>
                    <button type="button" className="adm-modal-close" onClick={onClose} aria-label="Close">
                        {Icons.x}
                    </button>
                </div>
                <div className="adm-modal-body">{children}</div>
            </div>
        </div>
    );
}

export function AlertBanner({ feedback, onDismiss }) {
    if (!feedback) return null;
    return (
        <div className={`adm-alert adm-alert--${feedback.type || "info"}`} role="alert">
            <span>{feedback.text}</span>
            {onDismiss && (
                <button type="button" className="adm-alert-close" onClick={onDismiss} aria-label="Dismiss">
                    ×
                </button>
            )}
        </div>
    );
}

export function GroupRows({ group, colSpan, renderRow }) {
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
