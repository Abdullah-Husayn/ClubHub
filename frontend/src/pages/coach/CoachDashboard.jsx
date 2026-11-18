import { useState, useEffect, useRef } from "react";
import logo from "../../assets/logo.svg";
import AnimatedBackground from "../../components/AnimatedBackground";
import {
    mockCoach, mockPrograms, mockTrainees,
    mockRatings, mockNotifications, mockWithdrawals, mockEarnings,
} from "../../services/coachMockData";
import "../../styles/coach.css";

/* ─── Available sports & courts ───────────────────────────────── */
const COURTS_BY_SPORT = {
    Football:   ["Field 1 – Football", "Field 2 – Football"],
    Basketball: ["Court 1 – Basketball", "Court 2 – Basketball"],
    Tennis:     ["Court A – Tennis", "Court B – Tennis", "Court C – Tennis"],
    Padel:      ["Padel Court 1", "Padel Court 2", "Padel Court 3"],
    Volleyball: ["Volleyball Court 1", "Volleyball Court 2"],
    Badminton:  ["Badminton Hall A", "Badminton Hall B"],
    Squash:     ["Squash Court 1", "Squash Court 2"],
    Futsal:     ["Futsal Arena 1", "Futsal Arena 2"],
};
const SPORT_LABELS_AR = {
    Football: "كرة القدم", Basketball: "كرة السلة", Tennis: "التنس", Padel: "بادل",
    Volleyball: "الكرة الطائرة", Badminton: "الريشة الطائرة", Squash: "الإسكواش", Futsal: "كرة الصالات",
};
const t = (lang, english, arabic) => lang === "ar" ? arabic : english;

/* ─── Helpers ─────────────────────────────────────────────────── */
const parseLocalDate = (d) => {
    const [year, month, day] = d.split("-").map(Number);
    return new Date(year, month - 1, day);
};
const fmtDate  = (d, lang = "en") => parseLocalDate(d).toLocaleDateString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { day: "2-digit", month: "short", year: "numeric" });
const fmtMoney = (n) => `EGP ${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const starStr  = (n) => "★".repeat(Math.round(n)) + "☆".repeat(5 - Math.round(n));
const localDateInput = (date = new Date()) => {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
};
const timeToMinutes = (time) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
};
const dateAtTime = (date, time) => {
    const result = parseLocalDate(date);
    const [hours, minutes] = time.split(":").map(Number);
    result.setHours(hours, minutes, 0, 0);
    return result;
};
const nextSessionFor = (program) => program.sessions
    .filter((session) => session.status === "scheduled" && dateAtTime(session.date, session.startTime) > new Date())
    .sort((a, b) => `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`))[0];

const STATUS_LABEL = {
    active: "Active", completed: "Completed", upcoming: "Upcoming",
    cancelled: "Cancelled", scheduled: "Scheduled", pending: "Pending Approval",
};
const STATUS_CSS = {
    active: "badge--green", completed: "badge--gray",
    upcoming: "badge--blue", cancelled: "badge--red",
    scheduled: "badge--blue", pending: "badge--amber",
};
const statusText = (status, lang) => lang !== "ar" ? STATUS_LABEL[status] || status : ({
    active: "نشط", completed: "مكتمل", upcoming: "قريباً", cancelled: "ملغي",
    scheduled: "مجدول", pending: "بانتظار الموافقة",
}[status] || status);

/* ─── SVG Icons ───────────────────────────────────────────────── */
const Icons = {
    dashboard: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/>
            <rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>
        </svg>
    ),
    programs: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>
            <rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/>
        </svg>
    ),
    trainees: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
        </svg>
    ),
    ratings: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
        </svg>
    ),
    wallet: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4"/>
            <path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><circle cx="17" cy="12" r="1"/>
        </svg>
    ),
    bell: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
        </svg>
    ),
    profile: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>
        </svg>
    ),
    logout: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
        </svg>
    ),
    plus: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
    ),
    search: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
    ),
    chevronDown: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="6 9 12 15 18 9"/>
        </svg>
    ),
    chevronUp: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="18 15 12 9 6 15"/>
        </svg>
    ),
    menu: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>
        </svg>
    ),
    moon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
        </svg>
    ),
    sun: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="5"/>
            <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
            <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
        </svg>
    ),
    globe: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/>
            <line x1="2" y1="12" x2="22" y2="12"/>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
        </svg>
    ),
    check: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12"/>
        </svg>
    ),
    x: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
    ),
};

/* ─── Sidebar nav item ────────────────────────────────────────── */
function NavItem({ icon, label, active, badge, onClick }) {
    return (
        <button className={`ch-nav-item ${active ? "ch-nav-item--active" : ""}`} onClick={onClick}>
            <span className="ch-nav-icon">{icon}</span>
            <span className="ch-nav-label">{label}</span>
            {badge > 0 && <span className="ch-nav-badge">{badge}</span>}
        </button>
    );
}

/* ─── Stat card ───────────────────────────────────────────────── */
function StatCard({ label, value, sub, icon, accent }) {
    return (
        <div className="ch-stat-card" style={{ "--accent": accent }}>
            <div className="ch-stat-icon-wrap" style={{ background: `${accent}18` }}>
                <span style={{ color: accent }}>{icon}</span>
            </div>
            <div className="ch-stat-body">
                <p className="ch-stat-label">{label}</p>
                <p className="ch-stat-value">{value}</p>
                {sub && <p className="ch-stat-sub">{sub}</p>}
            </div>
        </div>
    );
}

/* ─── Section: Dashboard ──────────────────────────────────────── */
function DashboardSection({ coach, programs, lang, totalEarnings }) {
    const upcoming = programs
        .filter((p) => p.status === "active" || p.status === "upcoming")
        .flatMap((p) => p.sessions.filter((s) => s.status === "scheduled").map((s) => ({ ...s, program: p.title })))
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .slice(0, 5);

    return (
        <div className="ch-section">
            <div className="ch-page-header">
                <div>
                    <h2 className="ch-page-title">{t(lang, "Overview", "نظرة عامة")}</h2>
                    <p className="ch-page-sub">{t(lang, `Welcome back, ${coach.firstName}. Here's what's happening today.`, `مرحباً بعودتك يا ${coach.firstName}. إليك ملخص اليوم.`)}</p>
                </div>
            </div>

            <div className="ch-stats-grid">
                <StatCard label={t(lang, "Wallet Balance", "رصيد المحفظة")} value={fmtMoney(coach.walletBalance)} icon="EGP" accent="#15803d" />
                <StatCard label={t(lang, "Total Earnings", "إجمالي الأرباح")} value={fmtMoney(totalEarnings)} icon="↑" accent="#2563eb" />
                <StatCard label={t(lang, "Total Trainees", "إجمالي المتدربين")} value={coach.totalTrainees} icon="👤" accent="#7c3aed" />
                <StatCard label={t(lang, "Average Rating", "متوسط التقييم")} value={`${coach.averageRating} / 5`}
                    sub={t(lang, `${coach.ratingCount} reviews`, `${coach.ratingCount} تقييماً`)} icon="★" accent="#d97706" />
            </div>

            <div className="ch-dash-row">
                <div className="ch-dash-card">
                    <h3 className="ch-card-title">{t(lang, "Active Programs", "البرامج النشطة")}</h3>
                    {programs.filter((p) => p.status === "active").length === 0
                        ? <p className="ch-empty">{t(lang, "No active programs right now.", "لا توجد برامج نشطة حالياً.")}</p>
                        : programs.filter((p) => p.status === "active").map((p) => (
                            <div key={p.id} className="ch-mini-prog-row">
                                <div className="ch-mini-prog-info">
                                    <span className="ch-mini-title">{p.title}</span>
                                    <span className="ch-mini-meta">{p.sport} · {p.enrolled}/{p.capacity} enrolled</span>
                                </div>
                                <div className="ch-mini-bar-wrap">
                                    <div className="ch-mini-bar" style={{ width: `${(p.enrolled / p.capacity) * 100}%` }} />
                                </div>
                                <span className="ch-mini-pct">{Math.round((p.enrolled / p.capacity) * 100)}%</span>
                            </div>
                        ))
                    }
                </div>

                <div className="ch-dash-card">
                    <h3 className="ch-card-title">{t(lang, "Upcoming Sessions", "الجلسات القادمة")}</h3>
                    {upcoming.length === 0
                        ? <p className="ch-empty">{t(lang, "No upcoming sessions scheduled.", "لا توجد جلسات قادمة مجدولة.")}</p>
                        : upcoming.map((s, i) => (
                            <div key={i} className="ch-upcoming-row">
                                <div className="ch-date-pill">
                                    <span className="ch-date-day">{parseLocalDate(s.date).getDate()}</span>
                                    <span className="ch-date-mon">{parseLocalDate(s.date).toLocaleString("en", { month: "short" })}</span>
                                </div>
                                <div>
                                    <p className="ch-mini-title">{s.program}</p>
                                    <p className="ch-mini-meta">Session {s.sessionNumber} · {s.startTime}–{s.endTime}</p>
                                </div>
                            </div>
                        ))
                    }
                </div>
            </div>
        </div>
    );
}

/* ─── Section: Programs ───────────────────────────────────────── */
function ProgramsSection({ programs, setPrograms, setNotifications, setMemberNotifications, attendance, setAttendance, coachSport, lang }) {
    const [selected, setSelected]   = useState(null);
    const [showForm, setShowForm]   = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [formError, setFormError] = useState("");
    const [sessionProgramId, setSessionProgramId] = useState(null);
    const [sessionDraft, setSessionDraft] = useState({ date: "", startTime: "", endTime: "" });
    const [sessionError, setSessionError] = useState("");
    const [editingSessionNumber, setEditingSessionNumber] = useState(null);
    const [attendanceSessionNumber, setAttendanceSessionNumber] = useState(null);
    const [attendanceError, setAttendanceError] = useState("");
    const [now, setNow] = useState(() => new Date());
    const availableCourts = COURTS_BY_SPORT[coachSport] || COURTS_BY_SPORT.Tennis;
    const [form, setForm]           = useState({
        title: "", price: "", capacity: "",
        startDate: "", endDate: "",
        sport: coachSport, court: availableCourts[0],
    });

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 15000);
        return () => clearInterval(timer);
    }, []);

    const resetForm = () => {
        setForm({ title: "", price: "", capacity: "", startDate: "", endDate: "", sport: coachSport, court: availableCourts[0] });
    };

    const handleCreate = (e) => {
        e.preventDefault();
        setFormError("");
        if (!form.title.trim()) {
            setFormError(t(lang, "Enter a name for this program.", "أدخل اسم البرنامج."));
            return;
        }
        if (!form.startDate || !form.endDate || form.endDate < form.startDate || form.startDate < localDateInput()) {
            setFormError(t(lang, "Choose a start date of today or later and an end date on or after it.", "اختر تاريخ بداية اليوم أو بعده، وتاريخ نهاية لا يسبقه."));
            return;
        }
        const newProg = {
            id: `prog-${Date.now()}`,
            ...form,
            title: form.title.trim(),
            price: Number(form.price),
            capacity: Number(form.capacity),
            enrolled: 0,
            status: "pending",   // waits for admin approval
            sessions: [],
        };
        setPrograms((prev) => [newProg, ...prev]);

        // Notify coach: program is pending
        setNotifications((prev) => [
            {
                id: `n-${Date.now()}`,
                message: `Your program "${form.title.trim()}" has been submitted for admin approval.`,
                type: "program",
                sentAt: new Date().toISOString(),
                read: false,
            },
            ...prev,
        ]);

        setShowForm(false);
        setSubmitted(true);
        setTimeout(() => setSubmitted(false), 5000);
        resetForm();
    };

    const handleCreateSession = (e, program) => {
        e.preventDefault();
        setSessionError("");
        const today = localDateInput();
        if (sessionDraft.date < today) {
            setSessionError(t(lang, "Choose today or a future date for this session.", "اختر تاريخ اليوم أو تاريخاً لاحقاً للجلسة."));
            return;
        }
        if (sessionDraft.date < program.startDate || sessionDraft.date > program.endDate) {
            setSessionError(t(lang, "The session date must fall within this program's start and end dates.", "يجب أن يقع موعد الجلسة ضمن تاريخ بداية البرنامج ونهايته."));
            return;
        }
        if (!sessionDraft.startTime || !sessionDraft.endTime || timeToMinutes(sessionDraft.endTime) <= timeToMinutes(sessionDraft.startTime)) {
            setSessionError(t(lang, "The end time must be later than the start time.", "يجب أن يكون وقت النهاية بعد وقت البداية."));
            return;
        }
        if (dateAtTime(sessionDraft.date, sessionDraft.startTime) <= new Date()) {
            setSessionError(t(lang, "Choose a start time that is still in the future.", "اختر وقت بداية ما زال في المستقبل."));
            return;
        }

        const start = timeToMinutes(sessionDraft.startTime);
        const end = timeToMinutes(sessionDraft.endTime);
        const overlaps = programs.some((otherProgram) => otherProgram.status !== "cancelled" && otherProgram.sessions.some((session) =>
            session.status === "scheduled" && !(otherProgram.id === program.id && session.sessionNumber === editingSessionNumber) && session.date === sessionDraft.date &&
            start < timeToMinutes(session.endTime) && end > timeToMinutes(session.startTime)
        ));
        if (overlaps) {
            setSessionError(t(lang, "This time overlaps another session for you or this court. Choose a different time.", "يتعارض هذا الموعد مع جلسة أخرى لك أو للملعب. اختر موعداً مختلفاً."));
            return;
        }

        const isReschedule = editingSessionNumber !== null;
        const sessionNumber = isReschedule ? editingSessionNumber : Math.max(0, ...program.sessions.map((session) => session.sessionNumber)) + 1;
        const recipients = mockTrainees.filter((member) => member.program === program.title);
        const alertMessage = isReschedule
            ? `Session ${sessionNumber} for "${program.title}" has changed to ${fmtDate(sessionDraft.date, lang)} at ${sessionDraft.startTime}.`
            : `Session ${sessionNumber} for "${program.title}" is scheduled for ${fmtDate(sessionDraft.date, lang)} at ${sessionDraft.startTime}.`;
        const alertMessageAr = isReschedule
            ? `تم تغيير موعد الجلسة ${sessionNumber} من برنامج «${program.title}» إلى ${fmtDate(sessionDraft.date, lang)} الساعة ${sessionDraft.startTime}.`
            : `تم تحديد موعد الجلسة ${sessionNumber} من برنامج «${program.title}» في ${fmtDate(sessionDraft.date, lang)} الساعة ${sessionDraft.startTime}.`;
        const memberAlerts = recipients.map((member) => ({
            id: `ma-${Date.now()}-${member.id}`,
            memberId: member.id,
            memberName: member.name,
            program: program.title,
            sessionNumber,
            message: alertMessage,
            messageAr: alertMessageAr,
            sentAt: new Date().toISOString(),
            read: false,
        }));
        setPrograms((prev) => prev.map((item) => item.id === program.id
            ? { ...item, sessions: isReschedule
                ? item.sessions.map((session) => session.sessionNumber === sessionNumber ? { ...session, ...sessionDraft } : session)
                : [...item.sessions, { sessionNumber, ...sessionDraft, status: "scheduled" }] }
            : item));
        setMemberNotifications((prev) => [...memberAlerts, ...prev]);
        setNotifications((prev) => [{
            id: `n-${Date.now()}`,
            message: `${isReschedule ? "Session updated" : "Session added"}: "${program.title}", ${fmtDate(sessionDraft.date, lang)} at ${sessionDraft.startTime}. Mock alerts created for ${recipients.length} enrolled members.`,
            messageAr: `${isReschedule ? "تم تعديل الجلسة" : "تمت إضافة الجلسة"} «${program.title}» في ${fmtDate(sessionDraft.date, lang)} الساعة ${sessionDraft.startTime}. أُنشئت إشعارات تجريبية لـ ${recipients.length} متدرباً.`,
            type: "session",
            sentAt: new Date().toISOString(),
            read: false,
        }, ...prev]);
        setSessionDraft({ date: "", startTime: "", endTime: "" });
        setSessionProgramId(null);
        setEditingSessionNumber(null);
    };

    const handleCancelSession = (program, session) => {
        const recipients = mockTrainees.filter((member) => member.program === program.title);
        const sentAt = new Date().toISOString();
        const memberAlerts = recipients.map((member) => ({
            id: `ma-${Date.now()}-${member.id}`,
            memberId: member.id,
            memberName: member.name,
            program: program.title,
            sessionNumber: session.sessionNumber,
            message: `Session ${session.sessionNumber} for "${program.title}" on ${fmtDate(session.date, lang)} has been cancelled.`,
            messageAr: `تم إلغاء الجلسة ${session.sessionNumber} من برنامج «${program.title}» بتاريخ ${fmtDate(session.date, lang)}.`,
            sentAt,
            read: false,
        }));
        setPrograms((prev) => prev.map((item) => item.id === program.id
            ? { ...item, sessions: item.sessions.map((entry) => entry.sessionNumber === session.sessionNumber ? { ...entry, status: "cancelled" } : entry) }
            : item));
        setMemberNotifications((prev) => [...memberAlerts, ...prev]);
        setNotifications((prev) => [{ id: `n-${Date.now()}`, message: `Session ${session.sessionNumber} was cancelled. Mock alerts created for ${recipients.length} enrolled members.`, messageAr: `تم إلغاء الجلسة ${session.sessionNumber}. أُنشئت إشعارات تجريبية لـ ${recipients.length} متدرباً.`, type: "session", sentAt, read: false }, ...prev]);
    };

    const handleMarkAttendance = (program, session, memberId, present) => {
        const key = `${program.id}-${session.sessionNumber}`;
        const record = attendance[key] || {};
        if (record._confirmed || dateAtTime(session.date, session.startTime) > new Date()) return;
        setAttendanceError("");
        setAttendance((prev) => ({
            ...prev,
            [key]: {
                ...(prev[key] || {}),
                [memberId]: { present, rating: present ? prev[key]?.[memberId]?.rating || null : null },
            },
        }));
    };

    const handleSetAttendanceRating = (program, session, memberId, rating) => {
        const key = `${program.id}-${session.sessionNumber}`;
        if (attendance[key]?._confirmed) return;
        setAttendanceError("");
        setAttendance((prev) => ({
            ...prev,
            [key]: { ...(prev[key] || {}), [memberId]: { ...prev[key]?.[memberId], present: true, rating } },
        }));
    };

    const handleConfirmAttendance = (program, session, roster) => {
        const key = `${program.id}-${session.sessionNumber}`;
        const records = attendance[key] || {};
        if (dateAtTime(session.date, session.startTime) > new Date()) {
            setAttendanceError(t(lang, "Attendance can only be confirmed from the session start time.", "يمكن تأكيد الحضور عند بداية موعد الجلسة فقط."));
            return;
        }
        if (roster.some((member) => typeof records[member.id]?.present !== "boolean")) {
            setAttendanceError(t(lang, "Mark every enrolled member as present or absent first.", "حدّد الحضور أو الغياب لكل المتدربين المسجلين أولاً."));
            return;
        }
        if (roster.some((member) => records[member.id].present && !(records[member.id].rating >= 1 && records[member.id].rating <= 5))) {
            setAttendanceError(t(lang, "Choose a 1–5 rating for every present member.", "اختر تقييماً من ١ إلى ٥ لكل متدرب حاضر."));
            return;
        }

        const confirmedAt = new Date().toISOString();
        const presentMembers = roster.filter((member) => records[member.id].present);
        const ratingAlerts = presentMembers.map((member) => {
            const rating = records[member.id].rating;
            return {
                id: `ma-${Date.now()}-${member.id}-rating`,
                memberId: member.id,
                memberName: member.name,
                program: program.title,
                sessionNumber: session.sessionNumber,
                type: "attendance-rating",
                rating,
                message: `Attendance confirmed: you were marked present for Session ${session.sessionNumber} and received ${rating}/5.`,
                messageAr: `تم تأكيد حضورك في الجلسة ${session.sessionNumber} وتقييمك ${rating} من ٥.`,
                sentAt: confirmedAt,
                read: false,
            };
        });
        setAttendance((prev) => ({ ...prev, [key]: { ...(prev[key] || {}), _confirmed: true, _confirmedAt: confirmedAt } }));
        setMemberNotifications((prev) => [...ratingAlerts, ...prev]);
        setNotifications((prev) => [{
            id: `n-${Date.now()}`,
            message: `Attendance confirmed for Session ${session.sessionNumber}. Rating alerts created for ${ratingAlerts.length} present members.`,
            messageAr: `تم تأكيد حضور الجلسة ${session.sessionNumber}. أُنشئت إشعارات تقييم لـ ${ratingAlerts.length} متدربين حاضرين.`,
            type: "session",
            sentAt: confirmedAt,
            read: false,
        }, ...prev]);
        setAttendanceError("");
    };

    const handleNotifyAbsentMembers = (program, session, roster) => {
        const key = `${program.id}-${session.sessionNumber}`;
        const records = attendance[key] || {};
        if (!records._confirmed || records._absenceNotified) return;
        const absentMembers = roster.filter((member) => records[member.id]?.present === false);
        if (absentMembers.length === 0) return;

        const sentAt = new Date().toISOString();
        const absenceAlerts = absentMembers.map((member) => ({
            id: `ma-${Date.now()}-${member.id}-absence`,
            memberId: member.id,
            memberName: member.name,
            program: program.title,
            sessionNumber: session.sessionNumber,
            type: "attendance-absence",
            message: `You were marked absent for Session ${session.sessionNumber} of "${program.title}".`,
            messageAr: `تم تسجيل غيابك عن الجلسة ${session.sessionNumber} من برنامج «${program.title}».`,
            sentAt,
            read: false,
        }));
        setAttendance((prev) => ({ ...prev, [key]: { ...(prev[key] || {}), _absenceNotified: true } }));
        setMemberNotifications((prev) => [...absenceAlerts, ...prev]);
        setNotifications((prev) => [{
            id: `n-${Date.now()}`,
            message: `Absence notifications created for ${absentMembers.length} members in Session ${session.sessionNumber}.`,
            messageAr: `أُنشئت إشعارات غياب لـ ${absentMembers.length} متدربين في الجلسة ${session.sessionNumber}.`,
            type: "session",
            sentAt,
            read: false,
        }, ...prev]);
    };

    const handleCancel = (id) => {
        setPrograms((prev) => prev.map((p) => p.id === id ? { ...p, status: "cancelled" } : p));
        setSelected(null);
    };

    // Simulate admin approving a pending program
    const handleAdminApprove = (id, title) => {
        setPrograms((prev) => prev.map((p) => p.id === id ? { ...p, status: "upcoming" } : p));
        setNotifications((prev) => [
            {
                id: `n-${Date.now()}`,
                message: `Admin approved your program "${title}". It's now live!`,
                type: "program",
                sentAt: new Date().toISOString(),
                read: false,
            },
            ...prev,
        ]);
    };

    return (
        <div className="ch-section">
            <div className="ch-page-header">
                <div>
                    <h2 className="ch-page-title">{t(lang, "Training Programs", "البرامج التدريبية")}</h2>
                    <p className="ch-page-sub">{t(lang, "Create and manage your coaching programs.", "أنشئ برامجك التدريبية وأدرها.")}</p>
                </div>
                <button className="ch-btn ch-btn--primary" onClick={() => setShowForm(true)}>
                    <span className="ch-btn-icon">{Icons.plus}</span> {t(lang, "New Program", "برنامج جديد")}
                </button>
            </div>

            {submitted && (
                <div className="ch-alert ch-alert--info">
                    <span className="ch-alert-icon">{Icons.check}</span>
                    {t(lang, "Program submitted! Waiting for admin approval. You'll be notified when it's approved.", "تم إرسال البرنامج للمراجعة. سيصلك إشعار عند اعتماده.")}
                </div>
            )}

            {/* Create program modal */}
            {showForm && (
                <div className="ch-modal-overlay" onClick={() => setShowForm(false)}>
                    <div className="ch-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="ch-modal-header">
                            <h3 className="ch-modal-title">{t(lang, "New Training Program", "برنامج تدريبي جديد")}</h3>
                            <button className="ch-modal-close" onClick={() => setShowForm(false)}>{Icons.x}</button>
                        </div>
                        <form className="ch-form" onSubmit={handleCreate}>
                            <div className="ch-form-group">
                                <label htmlFor="prog-title">{t(lang, "Program Title", "اسم البرنامج")}</label>
                                <input id="prog-title" className="ch-input" placeholder={t(lang, "e.g. Advanced Tennis Workshop", "مثال: ورشة تنس متقدمة")}
                                    value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} required />
                            </div>

                            <div className="ch-form-row">
                                <div className="ch-form-group">
                                    <label>{t(lang, "Sport", "الرياضة")}</label>
                                    <div className="ch-input ch-input-readonly">{lang === "ar" ? SPORT_LABELS_AR[coachSport] || coachSport : coachSport}</div>
                                </div>
                                <div className="ch-form-group">
                                    <label htmlFor="prog-court">{t(lang, "Court", "الملعب")}</label>
                                    <select id="prog-court" className="ch-input ch-select"
                                        value={form.court} onChange={(e) => setForm((p) => ({ ...p, court: e.target.value }))} required>
                                        {availableCourts.map((c) => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="ch-form-row">
                                <div className="ch-form-group">
                                    <label htmlFor="prog-price">{t(lang, "Price per Member (EGP)", "السعر لكل متدرب (ج.م)")}</label>
                                    <input id="prog-price" className="ch-input" type="number" min="0" placeholder="150"
                                        value={form.price} onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))} required />
                                </div>
                                <div className="ch-form-group">
                                    <label htmlFor="prog-cap">{t(lang, "Capacity", "السعة")}</label>
                                    <input id="prog-cap" className="ch-input" type="number" min="1" placeholder="10"
                                        value={form.capacity} onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))} required />
                                </div>
                            </div>

                            <div className="ch-form-row">
                                <div className="ch-form-group">
                                    <label htmlFor="prog-start">{t(lang, "Start Date", "تاريخ البداية")}</label>
                                <input id="prog-start" className="ch-input" type="date" min={localDateInput()}
                                    value={form.startDate} onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value, endDate: p.endDate && p.endDate < e.target.value ? "" : p.endDate }))} required />
                                </div>
                                <div className="ch-form-group">
                                    <label htmlFor="prog-end">{t(lang, "End Date", "تاريخ النهاية")}</label>
                                <input id="prog-end" className="ch-input" type="date" min={form.startDate || localDateInput()}
                                        value={form.endDate} onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))} required />
                                </div>
                            </div>

                            <p className="ch-form-note">
                                {t(lang, "After submission, an admin will review and approve your program before it goes live.", "بعد الإرسال، سيراجع المسؤول البرنامج ويعتمده قبل نشره.")}
                            </p>
                            {formError && <div className="ch-alert ch-alert--error" role="alert">{formError}</div>}

                            <div className="ch-modal-actions">
                                <button type="button" className="ch-btn ch-btn--ghost" onClick={() => setShowForm(false)}>{t(lang, "Cancel", "إلغاء")}</button>
                                <button type="submit" className="ch-btn ch-btn--primary">{t(lang, "Submit for Approval", "إرسال للمراجعة")}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Program list */}
            <div className="ch-programs-list">
                {programs.map((p) => (
                    <div key={p.id} className={`ch-program-card ${selected === p.id ? "ch-program-card--open" : ""}`}>
                        <div className="ch-prog-header" onClick={() => setSelected(selected === p.id ? null : p.id)}>
                            <div className="ch-prog-left">
                                <p className="ch-prog-title">{p.title}</p>
                                <p className="ch-prog-meta">{p.sport} · {p.court}</p>
                            </div>
                            <div className="ch-prog-right">
                                <span className={`ch-badge ${STATUS_CSS[p.status] || ""}`}>{statusText(p.status, lang)}</span>
                                <span className="ch-chevron">{selected === p.id ? Icons.chevronUp : Icons.chevronDown}</span>
                            </div>
                        </div>

                        <div className="ch-prog-info-row">
                            <span dir="auto">{fmtMoney(p.price)} / {t(lang, "member", "متدرب")}</span>
                            <span>{p.enrolled} / {p.capacity} {t(lang, "enrolled", "مسجلين")}</span>
                            <span>{t(lang, `${Math.max(0, p.capacity - p.enrolled)} spots left`, `الأماكن المتبقية: ${Math.max(0, p.capacity - p.enrolled)}`)}</span>
                            <span dir="auto">{p.startDate ? fmtDate(p.startDate, lang) : "—"} → {p.endDate ? fmtDate(p.endDate, lang) : "—"}</span>
                        </div>

                        <p className="ch-next-session">{t(lang, "Next session:", "الجلسة القادمة:")} {nextSessionFor(p)
                            ? <bdi dir="auto">{fmtDate(nextSessionFor(p).date, lang)} · {nextSessionFor(p).startTime}</bdi>
                            : t(lang, "Not scheduled", "غير محددة")}</p>

                        <div className="ch-enroll-track">
                            <div className="ch-enroll-fill" style={{ width: p.capacity ? `${(p.enrolled / p.capacity) * 100}%` : "0%" }} />
                        </div>

                        {/* Admin-approve simulation strip — only for pending programs */}
                        {p.status === "pending" && (
                            <div className="ch-pending-strip">
                                <span>⏳ {t(lang, "Awaiting admin approval", "بانتظار موافقة المسؤول")}</span>
                                <button className="ch-btn ch-btn--ghost ch-btn--xs"
                                    onClick={() => handleAdminApprove(p.id, p.title)}>
                                    {t(lang, "Simulate Admin Approve", "محاكاة موافقة المسؤول")}
                                </button>
                            </div>
                        )}

                        {selected === p.id && (
                            <div className="ch-sessions-list">
                                <p className="ch-sessions-heading">{t(lang, "Sessions", "الجلسات")}</p>
                                {p.sessions.length === 0
                                    ? <p className="ch-empty">{t(lang, "No sessions added yet.", "لم تتم إضافة جلسات بعد.")}</p>
                                    : p.sessions.map((s) => {
                                        const roster = mockTrainees.filter((member) => member.program === p.title);
                                        const attendanceKey = `${p.id}-${s.sessionNumber}`;
                                        const sessionAttendance = attendance[attendanceKey] || {};
                                        const markedCount = roster.filter((member) => typeof sessionAttendance[member.id]?.present === "boolean").length;
                                        const canMarkAttendance = s.status !== "cancelled";
                                        const sessionStarted = dateAtTime(s.date, s.startTime) <= now;
                                        const absentCount = roster.filter((member) => sessionAttendance[member.id]?.present === false).length;
                                        return <div className="ch-session-block" key={s.sessionNumber}>
                                            <div className="ch-session-item">
                                                <span className="ch-sess-num">#{s.sessionNumber}</span>
                                                <span dir="auto">{fmtDate(s.date, lang)}</span>
                                                <span dir="ltr">{s.startTime} – {s.endTime}</span>
                                                <span className={`ch-badge ch-badge--sm ${STATUS_CSS[s.status] || ""}`}>{statusText(s.status, lang)}</span>
                                                <div className="ch-session-controls">
                                                    {canMarkAttendance && <button className="ch-btn ch-btn--ghost ch-btn--xs" disabled={!sessionStarted} title={!sessionStarted ? t(lang, "Available at session start time", "يتاح عند بداية موعد الجلسة") : undefined} onClick={() => { setAttendanceError(""); setAttendanceSessionNumber(attendanceSessionNumber === attendanceKey ? null : attendanceKey); }}>
                                                        {t(lang, `Take attendance ${markedCount}/${roster.length}`, `تسجيل الحضور ${markedCount}/${roster.length}`)}
                                                    </button>}
                                                    {s.status === "scheduled" && s.date >= localDateInput() && <>
                                                        <button className="ch-btn ch-btn--ghost ch-btn--xs" onClick={() => { setSessionProgramId(p.id); setEditingSessionNumber(s.sessionNumber); setSessionDraft({ date: s.date, startTime: s.startTime, endTime: s.endTime }); setSessionError(""); }}>{t(lang, "Reschedule", "تغيير الموعد")}</button>
                                                        <button className="ch-btn ch-btn--danger ch-btn--xs" onClick={() => handleCancelSession(p, s)}>{t(lang, "Cancel session", "إلغاء الجلسة")}</button>
                                                    </>}
                                                </div>
                                            </div>
                                            {!sessionStarted && canMarkAttendance && <p className="ch-attendance-locked-note">{t(lang, `Attendance opens at ${s.startTime} on ${fmtDate(s.date, lang)}.`, `يفتح تسجيل الحضور الساعة ${s.startTime} يوم ${fmtDate(s.date, lang)}.`)}</p>}
                                            {attendanceSessionNumber === attendanceKey && <div className="ch-attendance-panel">
                                                <div className="ch-attendance-summary">{sessionAttendance._confirmed
                                                    ? t(lang, "Attendance confirmed. Present members received their rating notification.", "تم تأكيد الحضور وإرسال إشعارات التقييم للمتدربين الحاضرين.")
                                                    : t(lang, "Mark each enrolled member as present or absent. Rate each present member from 1 to 5.", "حدّد الحضور أو الغياب لكل متدرب، وقيّم كل حاضر من ١ إلى ٥.")}</div>
                                                <p className="ch-form-note">{t(lang, "Demo only: confirmation and notifications are recorded in this screen.", "نسخة تجريبية: يُسجّل التأكيد والإشعارات في هذه الشاشة فقط.")}</p>
                                                {roster.map((member) => {
                                                    const value = sessionAttendance[member.id];
                                                    return <div className="ch-attendance-row" key={member.id}>
                                                        <span>{member.name}</span>
                                                        <div className="ch-attendance-actions">
                                                            <button type="button" disabled={sessionAttendance._confirmed} className={`ch-btn ch-btn--xs ${value?.present === true ? "ch-btn--primary" : "ch-btn--ghost"}`} aria-pressed={value?.present === true} onClick={() => handleMarkAttendance(p, s, member.id, true)}>{t(lang, "Present", "حاضر")}</button>
                                                            <button type="button" disabled={sessionAttendance._confirmed} className={`ch-btn ch-btn--xs ${value?.present === false ? "ch-btn--danger" : "ch-btn--ghost"}`} aria-pressed={value?.present === false} onClick={() => handleMarkAttendance(p, s, member.id, false)}>{t(lang, "Absent", "غائب")}</button>
                                                        </div>
                                                        {value?.present === true && <div className="ch-student-rating"><span>{t(lang, "Rate this member", "تقييم المتدرب")}</span><div className="ch-rating-input" role="group" aria-label={t(lang, `Rating for ${member.name}`, `تقييم ${member.name}`)}>{[1, 2, 3, 4, 5].map((rating) => <button key={rating} type="button" disabled={sessionAttendance._confirmed} className={rating <= (value.rating || 0) ? "ch-rating-star ch-rating-star--selected" : "ch-rating-star"} aria-label={t(lang, `${rating} out of 5`, `${rating} من ٥`)} aria-pressed={value.rating === rating} onClick={() => handleSetAttendanceRating(p, s, member.id, rating)}>★</button>)}</div></div>}
                                                    </div>;
                                                })}
                                                {attendanceError && attendanceSessionNumber === attendanceKey && <div className="ch-alert ch-alert--error" role="alert">{attendanceError}</div>}
                                                {!sessionAttendance._confirmed
                                                    ? <button type="button" className="ch-btn ch-btn--primary" onClick={() => handleConfirmAttendance(p, s, roster)}>{t(lang, "Confirm attendance", "تأكيد الحضور")}</button>
                                                    : absentCount > 0 && !sessionAttendance._absenceNotified
                                                        ? <button type="button" className="ch-btn ch-btn--primary" onClick={() => handleNotifyAbsentMembers(p, s, roster)}>{t(lang, `Send notification to ${absentCount} absent member${absentCount === 1 ? "" : "s"}`, `إرسال إشعار إلى ${absentCount} متغيبين`)}</button>
                                                        : absentCount > 0
                                                            ? <p className="ch-form-note">{t(lang, "Absence notifications sent.", "تم إرسال إشعارات الغياب.")}</p>
                                                            : <p className="ch-form-note">{t(lang, "No absent members to notify.", "لا يوجد متغيبون لإشعارهم.")}</p>}
                                            </div>}
                                        </div>;
                                    })
                                }
                                {p.status !== "cancelled" && p.status !== "completed" && (
                                    <div className="ch-sessions-actions">
                                        {p.status !== "pending" && <button className="ch-btn ch-btn--primary ch-btn--sm" onClick={() => { setSessionProgramId(p.id); setEditingSessionNumber(null); setSessionDraft({ date: "", startTime: "", endTime: "" }); setSessionError(""); }}>
                                            <span className="ch-btn-icon">{Icons.plus}</span> {t(lang, "Add Session", "إضافة جلسة")}
                                        </button>}
                                        <button className="ch-btn ch-btn--danger ch-btn--sm" onClick={() => handleCancel(p.id)}>
                                            {t(lang, "Cancel Program", "إلغاء البرنامج")}
                                        </button>
                                    </div>
                                )}
                                {sessionProgramId === p.id && <form className="ch-session-form" onSubmit={(e) => handleCreateSession(e, p)}>
                                    <h4 className="ch-session-form-title">{editingSessionNumber !== null ? t(lang, "Reschedule session", "تغيير موعد الجلسة") : t(lang, "Add a session", "إضافة جلسة")}</h4>
                                    <div className="ch-form-row">
                                        <div className="ch-form-group"><label htmlFor={`session-date-${p.id}`}>{t(lang, "Session date", "تاريخ الجلسة")}</label><input id={`session-date-${p.id}`} className="ch-input" type="date" min={localDateInput()} max={p.endDate} value={sessionDraft.date} onChange={(e) => setSessionDraft((draft) => ({ ...draft, date: e.target.value }))} required /></div>
                                        <div className="ch-form-group"><label htmlFor={`session-start-${p.id}`}>{t(lang, "Starts at", "وقت البداية")}</label><input id={`session-start-${p.id}`} className="ch-input" type="time" value={sessionDraft.startTime} onChange={(e) => setSessionDraft((draft) => ({ ...draft, startTime: e.target.value }))} required /></div>
                                        <div className="ch-form-group"><label htmlFor={`session-end-${p.id}`}>{t(lang, "Ends at", "وقت النهاية")}</label><input id={`session-end-${p.id}`} className="ch-input" type="time" min={sessionDraft.startTime || undefined} value={sessionDraft.endTime} onChange={(e) => setSessionDraft((draft) => ({ ...draft, endTime: e.target.value }))} required /></div>
                                    </div>
                                    {sessionError && <div className="ch-alert ch-alert--error" role="alert">{sessionError}</div>}
                                    <p className="ch-form-note">{t(lang, "Session changes create in-app mock alerts for enrolled members. No real messages are sent.", "تُنشأ إشعارات تجريبية داخل التطبيق للمتدربين المسجلين، ولا تُرسل رسائل فعلية.")}</p>
                                    <div className="ch-modal-actions"><button type="button" className="ch-btn ch-btn--ghost" onClick={() => { setSessionProgramId(null); setEditingSessionNumber(null); setSessionError(""); }}>{t(lang, "Cancel", "إلغاء")}</button><button className="ch-btn ch-btn--primary" type="submit">{t(lang, editingSessionNumber !== null ? "Save new time" : "Save Session", editingSessionNumber !== null ? "حفظ الموعد الجديد" : "حفظ الجلسة")}</button></div>
                                </form>}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}

/* ─── Section: Trainees ───────────────────────────────────────── */
function TraineesSection({ trainees, lang }) {
    const [search, setSearch] = useState("");
    const filtered = trainees.filter((t) =>
        t.name.toLowerCase().includes(search.toLowerCase()) ||
        t.program.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="ch-section">
            <div className="ch-page-header">
                <div>
                    <h2 className="ch-page-title">{t(lang, "My Trainees", "المتدربون لديّ")}</h2>
                    <p className="ch-page-sub">{t(lang, `${trainees.length} members enrolled across your programs.`, `عدد المسجلين في برامجك: ${trainees.length}.`)}</p>
                </div>
            </div>

            <div className="ch-search-wrap">
                <span className="ch-search-ico">{Icons.search}</span>
                <input className="ch-search-input" placeholder={t(lang, "Search by name or program…", "ابحث بالاسم أو البرنامج…")}
                    value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>

            <div className="ch-table-wrap">
                <table className="ch-table">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>{t(lang, "Name", "الاسم")}</th>
                            <th>{t(lang, "Email", "البريد الإلكتروني")}</th>
                            <th>{t(lang, "Program", "البرنامج")}</th>
                            <th>{t(lang, "Enrolled", "تاريخ التسجيل")}</th>
                            <th>{t(lang, "Paid", "المدفوع")}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.length === 0
                            ? <tr><td colSpan={6} className="ch-table-empty">{t(lang, "No trainees match your search.", "لا يوجد متدربون يطابقون البحث.")}</td></tr>
                            : filtered.map((t, i) => (
                                <tr key={t.id}>
                                    <td className="ch-td-muted">{i + 1}</td>
                                    <td><span className="ch-td-name">{t.name}</span></td>
                                    <td className="ch-td-muted">{t.email}</td>
                                    <td>{t.program}</td>
                                    <td className="ch-td-muted">{fmtDate(t.enrollDate, lang)}</td>
                                    <td><span className="ch-td-money">{fmtMoney(t.amountPaid)}</span></td>
                                </tr>
                            ))
                        }
                    </tbody>
                </table>
            </div>
        </div>
    );
}

/* ─── Section: Ratings ────────────────────────────────────────── */
function RatingsSection({ ratings, lang }) {
    const avg = ratings.reduce((s, r) => s + r.score, 0) / (ratings.length || 1);
    return (
        <div className="ch-section">
            <div className="ch-page-header">
                <div>
                    <h2 className="ch-page-title">{t(lang, "My Ratings", "تقييماتي")}</h2>
                    <p className="ch-page-sub">{t(lang, "Feedback from members who completed your programs.", "آراء المتدربين الذين أكملوا برامجك.")}</p>
                </div>
            </div>

            <div className="ch-rating-hero">
                <div className="ch-rating-score">{avg.toFixed(1)}</div>
                <div className="ch-rating-detail">
                    <div className="ch-rating-stars">{starStr(avg)}</div>
                    <p className="ch-rating-count">{t(lang, `${ratings.length} reviews total`, `إجمالي التقييمات: ${ratings.length}`)}</p>
                </div>
            </div>

            <div className="ch-reviews-list">
                {ratings.map((r, i) => (
                    <div key={r.id} className="ch-review-card" style={{ animationDelay: `${i * 0.06}s` }}>
                        <div className="ch-review-top">
                            <div className="ch-review-avatar">{r.member[0]}</div>
                            <div className="ch-review-info">
                                <p className="ch-review-name">{r.member}</p>
                                <p className="ch-review-prog">{r.program}</p>
                            </div>
                            <div className="ch-review-meta">
                                <span className="ch-review-stars">{starStr(r.score)}</span>
                                <span className="ch-review-date">{fmtDate(r.date, lang)}</span>
                            </div>
                        </div>
                        {r.comment && <p className="ch-review-comment">"{r.comment}"</p>}
                    </div>
                ))}
            </div>
        </div>
    );
}

/* ─── Section: Wallet ─────────────────────────────────────────── */
function WalletSection({ balance, setBalance, activity, setActivity, lang }) {
    const [amount, setAmount]       = useState("");
    const [success, setSuccess]     = useState("");
    const [error, setError]         = useState("");
    const sortedActivity = [...activity].sort((a, b) => new Date(b.date) - new Date(a.date));

    const handleWithdraw = (e) => {
        e.preventDefault();
        const val = Number(amount);
        if (!Number.isFinite(val) || val <= 0 || Math.abs(val * 100 - Math.round(val * 100)) > 1e-7) { setError(t(lang, "Enter an amount greater than zero with no more than two decimal places.", "أدخل مبلغاً أكبر من صفر وبحد أقصى منزلتين عشريتين.")); return; }
        if (val > balance)     { setError(t(lang, "Insufficient balance.", "الرصيد المتاح غير كافٍ.")); return; }
        const cents = Math.round(val * 100);
        setBalance((b) => Math.round((b * 100 - cents)) / 100);
        setActivity((prev) => [{ id: `w-${Date.now()}`, amount: cents / 100, date: new Date().toISOString(), status: "pending", type: "withdrawal", description: "Withdrawal request", descriptionAr: "طلب سحب" }, ...prev]);
        setAmount(""); setError("");
        setSuccess(t(lang, `Withdrawal request for ${fmtMoney(val)} was recorded.`, `تم تسجيل طلب سحب بقيمة ${fmtMoney(val)}.`));
        setTimeout(() => setSuccess(""), 4000);
    };

    return (
        <div className="ch-section">
            <div className="ch-page-header">
                <div>
                    <h2 className="ch-page-title">{t(lang, "Wallet", "المحفظة")}</h2>
                    <p className="ch-page-sub">{t(lang, "View your available balance and request a withdrawal.", "اطّلع على رصيدك المتاح وقدّم طلب سحب.")}</p>
                </div>
            </div>

            <div className="ch-wallet-card">
                <div className="ch-wallet-top">
                    <p className="ch-wallet-label">{t(lang, "Available Balance", "الرصيد المتاح")}</p>
                    <p className="ch-wallet-amount" dir="ltr">{fmtMoney(balance)}</p>
                </div>
                <form className="ch-wallet-withdraw" onSubmit={handleWithdraw}>
                    {success && <div className="ch-alert ch-alert--success"><span>{Icons.check}</span> {success}</div>}
                    {error   && <div className="ch-alert ch-alert--error"><span>{Icons.x}</span> {error}</div>}
                    <div className="ch-withdraw-row">
                        <label className="ch-wallet-input-wrap"><span>{t(lang, "Withdrawal amount (EGP)", "مبلغ السحب (ج.م)")}</span><input className="ch-input" type="number" min="0.01" max={balance} step="0.01" required
                            placeholder="0.00" dir="ltr"
                            value={amount} onChange={(e) => { setAmount(e.target.value); setError(""); }} />
                        </label>
                        <button className="ch-btn ch-btn--ghost ch-wallet-max" type="button" disabled={balance <= 0} onClick={() => { setAmount(balance.toFixed(2)); setError(""); }}>{t(lang, "Use full balance", "استخدام كامل الرصيد")}</button>
                        <button className="ch-btn ch-btn--primary" type="submit" disabled={balance <= 0}>{t(lang, "Request withdrawal", "طلب سحب")}</button>
                    </div>
                    <p className="ch-wallet-hint">{t(lang, "Available to request:", "المتاح للسحب:")} <strong dir="ltr">{fmtMoney(balance)}</strong>. {t(lang, "New requests appear as pending.", "تظهر الطلبات الجديدة بحالة قيد الانتظار.")}</p>
                    <p className="ch-wallet-hint ch-wallet-demo">{t(lang, "Demo only: withdrawal requests stay on this screen and are not submitted to the backend yet.", "نسخة تجريبية: يُحفظ طلب السحب على هذه الشاشة فقط ولا يُرسل إلى الخادم.")}</p>
                </form>
            </div>

            <h3 className="ch-card-title" style={{ marginTop: "28px" }}>{t(lang, "Wallet Activity", "حركة المحفظة")}</h3>
            <div className="ch-table-wrap">
                <table className="ch-table">
                    <thead>
                        <tr><th>{t(lang, "Activity", "العملية")}</th><th>{t(lang, "Details", "التفاصيل")}</th><th>{t(lang, "Amount", "المبلغ")}</th><th>{t(lang, "Date", "التاريخ")}</th><th>{t(lang, "Status", "الحالة")}</th></tr>
                    </thead>
                    <tbody>
                        {sortedActivity.length === 0 ? <tr><td className="ch-td-muted" colSpan="5">{t(lang, "No wallet activity yet.", "لا توجد عمليات في المحفظة حتى الآن.")}</td></tr> : sortedActivity.map((item) => (
                            <tr key={item.id}>
                                <td><span className={`ch-activity-type ${item.type === "earning" ? "ch-activity-type--credit" : "ch-activity-type--debit"}`}>{item.type === "earning" ? t(lang, "Earning", "إيداع أرباح") : t(lang, "Withdrawal", "سحب")}</span></td>
                                <td>{lang === "ar" ? item.descriptionAr || item.description || t(lang, "Withdrawal request", "طلب سحب") : item.description || "Withdrawal request"}</td>
                                <td><span className={`ch-td-money ${item.type === "earning" ? "ch-amount-credit" : "ch-amount-debit"}`} dir="ltr">{item.type === "earning" ? "+" : "−"}{fmtMoney(item.amount)}</span></td>
                                <td className="ch-td-muted">{fmtDate(item.date, lang)}</td>
                                <td><span className={`ch-badge ${STATUS_CSS[item.status] || "badge--gray"}`}>{item.type === "withdrawal" && item.status === "pending" ? t(lang, "Pending", "قيد المراجعة") : statusText(item.status, lang)}</span></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

/* ─── Section: Coach profile ──────────────────────────────────── */
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS_AR = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

function ProfileSection({ profile, setProfile, coachName, lang }) {
    const [draft, setDraft] = useState(() => ({
        bio: profile.bio,
        days: [...profile.availability.days],
        startTime: profile.availability.startTime,
        endTime: profile.availability.endTime,
    }));
    const [error, setError] = useState("");
    const [saved, setSaved] = useState(false);

    const toggleDay = (day) => setDraft((prev) => ({
        ...prev,
        days: prev.days.includes(day) ? prev.days.filter((item) => item !== day) : [...prev.days, day],
    }));
    const handleSave = (event) => {
        event.preventDefault();
        setError("");
        if (!draft.bio.trim()) {
            setError(t(lang, "Add a short coach bio.", "اكتب نبذة قصيرة عنك كمدرب."));
            return;
        }
        if (draft.days.length === 0) {
            setError(t(lang, "Choose at least one available day.", "اختر يوماً واحداً على الأقل للتفرغ."));
            return;
        }
        if (!draft.startTime || !draft.endTime || timeToMinutes(draft.endTime) <= timeToMinutes(draft.startTime)) {
            setError(t(lang, "Availability end time must be later than the start time.", "يجب أن يكون وقت نهاية التفرغ بعد وقت بدايته."));
            return;
        }
        setProfile((prev) => ({ ...prev, bio: draft.bio.trim(), availability: { days: WEEKDAYS.filter((day) => draft.days.includes(day)), startTime: draft.startTime, endTime: draft.endTime } }));
        setSaved(true);
        setTimeout(() => setSaved(false), 3500);
    };

    return <div className="ch-section">
        <div className="ch-page-header"><div>
            <h2 className="ch-page-title">{t(lang, "Coach Profile", "الملف الشخصي للمدرب")}</h2>
            <p className="ch-page-sub">{t(lang, "Keep your introduction and weekly availability up to date.", "حدّث نبذتك ومواعيد تفرغك الأسبوعية.")}</p>
        </div></div>
        <form className="ch-profile-form" onSubmit={handleSave}>
            <div className="ch-profile-identity"><div className="ch-coach-avatar">{coachName.split(" ").map((word) => word[0]).slice(0, 2).join("").toUpperCase()}</div><div><strong>{coachName}</strong><p>{lang === "ar" ? `${SPORT_LABELS_AR[profile.sport] || profile.sport} · مدرب` : `${profile.sport} Coach`}</p></div></div>
            <div className="ch-form-group"><label htmlFor="coach-bio">{t(lang, "About me", "نبذة عني")}</label><textarea id="coach-bio" className="ch-input ch-textarea" rows="4" maxLength="500" value={draft.bio} onChange={(event) => setDraft((prev) => ({ ...prev, bio: event.target.value }))} placeholder={t(lang, "Describe your coaching experience and approach.", "اكتب عن خبرتك وأسلوبك في التدريب.")} required /><span className="ch-field-hint">{draft.bio.length}/500</span></div>
            <fieldset className="ch-availability-fieldset"><legend>{t(lang, "Weekly availability", "التفرغ الأسبوعي")}</legend>
                <div className="ch-weekday-grid">{WEEKDAYS.map((day, index) => <label className="ch-weekday-option" key={day}><input type="checkbox" checked={draft.days.includes(day)} onChange={() => toggleDay(day)} /><span>{lang === "ar" ? WEEKDAYS_AR[index] : day}</span></label>)}</div>
                <div className="ch-form-row ch-availability-times"><div className="ch-form-group"><label htmlFor="availability-start">{t(lang, "Available from", "متاح من")}</label><input id="availability-start" className="ch-input" type="time" value={draft.startTime} onChange={(event) => setDraft((prev) => ({ ...prev, startTime: event.target.value }))} required /></div><div className="ch-form-group"><label htmlFor="availability-end">{t(lang, "Available until", "متاح حتى")}</label><input id="availability-end" className="ch-input" type="time" value={draft.endTime} onChange={(event) => setDraft((prev) => ({ ...prev, endTime: event.target.value }))} required /></div></div>
            </fieldset>
            {error && <div className="ch-alert ch-alert--error" role="alert">{error}</div>}
            {saved && <div className="ch-alert ch-alert--success" role="status">{t(lang, "Profile updated in this demo.", "تم تحديث الملف الشخصي في النسخة التجريبية.")}</div>}
            <div className="ch-profile-actions"><button className="ch-btn ch-btn--primary" type="submit">{t(lang, "Save Profile", "حفظ الملف الشخصي")}</button></div>
            <p className="ch-form-note">{t(lang, "Demo only: profile changes are held in this screen and are not saved to a server.", "نسخة تجريبية: تُحفظ التغييرات على هذه الشاشة فقط ولا تُرسل إلى الخادم.")}</p>
        </form>
    </div>;
}

/* ─── Section: Notifications ──────────────────────────────────── */
function NotificationsSection({ notifications, setNotifications, memberNotifications, lang }) {
    const markAll = () => setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    const markOne = (id) => setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n));
    const unread  = notifications.filter((n) => !n.read).length;

    const TYPE_COLOR = {
        enrollment: "#15803d", session: "#2563eb",
        maintenance: "#d97706", rating: "#7c3aed", program: "#0891b2",
    };

    return (
        <div className="ch-section">
            <div className="ch-page-header">
                <div>
                    <h2 className="ch-page-title">{t(lang, "Notifications", "الإشعارات")}</h2>
                    <p className="ch-page-sub">{unread > 0 ? t(lang, `${unread} unread`, `إشعارات غير مقروءة: ${unread}`) : t(lang, "All caught up!", "أنت على اطلاع بكل جديد.")}</p>
                </div>
                {unread > 0 && (
                    <button className="ch-btn ch-btn--ghost" onClick={markAll}>{t(lang, "Mark all as read", "تحديد الكل كمقروء")}</button>
                )}
            </div>

            <div className="ch-notif-list">
                {notifications.map((n) => (
                    <div key={n.id}
                        className={`ch-notif-item ${!n.read ? "ch-notif-item--unread" : ""}`}
                        onClick={() => markOne(n.id)}>
                        <div className="ch-notif-stripe" style={{ background: TYPE_COLOR[n.type] || "#64748b" }} />
                        <div className="ch-notif-body">
                            <p className="ch-notif-msg">{lang === "ar" ? n.messageAr || n.message : n.message}</p>
                            <p className="ch-notif-time">{new Date(n.sentAt).toLocaleString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
                        </div>
                        {!n.read && <span className="ch-notif-dot" />}
                    </div>
                ))}
            </div>
            <div className="ch-member-alerts">
                <div className="ch-member-alerts-header">
                    <div>
                        <h3 className="ch-card-title">{t(lang, "Mock member alerts", "إشعارات المتدربين التجريبية")}</h3>
                        <p className="ch-page-sub">{t(lang, "These in-app records simulate alerts for enrolled members; no real messages are sent.", "تحاكي هذه السجلات إشعارات داخل التطبيق للمتدربين المسجلين، ولا تُرسل رسائل فعلية.")}</p>
                    </div>
                    <span className="ch-badge badge--blue">{memberNotifications.length}</span>
                </div>
                {memberNotifications.length === 0
                    ? <p className="ch-empty">{t(lang, "Session changes will appear here for each enrolled member.", "ستظهر تغييرات الجلسات هنا لكل متدرب مسجل.")}</p>
                    : <div className="ch-member-alert-list">{memberNotifications.slice(0, 20).map((alert) => <div className="ch-member-alert-row" key={alert.id}>
                        <div><strong>{alert.memberName}</strong><p>{lang === "ar" ? alert.messageAr || alert.message : alert.message}</p></div>
                        <span className="ch-td-muted">{alert.program}</span>
                    </div>)}</div>}
            </div>
        </div>
    );
}

/* ═══ MAIN COACH DASHBOARD ══════════════════════════════════════ */
export default function CoachDashboard({ user, onLogout, lang, onToggleLang, darkMode, onToggleDark }) {
    const [activeSection, setActiveSection]   = useState("dashboard");
    const [programs, setPrograms]             = useState(mockPrograms);
    const [notifications, setNotifications]   = useState(mockNotifications);
    const [memberNotifications, setMemberNotifications] = useState([]);
    const [attendance, setAttendance] = useState({});
    const [walletBalance, setWalletBalance] = useState(mockCoach.walletBalance);
    const [walletActivity, setWalletActivity] = useState(() => [
        ...mockEarnings,
        ...mockWithdrawals.map((item) => ({ ...item, type: "withdrawal", description: "Withdrawal", descriptionAr: "سحب" })),
    ]);
    const [profile, setProfile] = useState(() => ({ ...mockCoach, sport: user?.sport || mockCoach.sport, availability: { ...mockCoach.availability, days: [...mockCoach.availability.days] } }));
    const totalEarnings = walletActivity.filter((item) => item.type === "earning").reduce((sum, item) => sum + item.amount, 0);
    const [sidebarOpen, setSidebarOpen]       = useState(false);
    const mainRef = useRef(null);

    const unreadCount = notifications.filter((n) => !n.read).length;
    const isRtl = lang === "ar";
    const coachSport = user?.sport || profile.sport || mockCoach.sport;

    useEffect(() => {
        mainRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    }, [activeSection]);

    const nav = [
        { id: "dashboard",     icon: Icons.dashboard, label: lang === "ar" ? "نظرة عامة"   : "Overview"       },
        { id: "programs",      icon: Icons.programs,  label: lang === "ar" ? "البرامج"       : "Programs"       },
        { id: "trainees",      icon: Icons.trainees,  label: lang === "ar" ? "المتدربون"    : "Trainees"       },
        { id: "ratings",       icon: Icons.ratings,   label: lang === "ar" ? "التقييمات"    : "Ratings"        },
        { id: "profile",       icon: Icons.profile,   label: lang === "ar" ? "الملف الشخصي" : "Profile"        },
        { id: "wallet",        icon: Icons.wallet,    label: lang === "ar" ? "المحفظة"      : "Wallet"         },
        { id: "notifications", icon: Icons.bell,      label: lang === "ar" ? "الإشعارات"   : "Notifications", badge: unreadCount },
    ];

    const displayName = user?.name || `${mockCoach.firstName} ${mockCoach.lastName}`;
    const initials    = displayName.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();

    const renderSection = () => {
        switch (activeSection) {
            case "dashboard":     return <DashboardSection coach={{ ...mockCoach, walletBalance }} programs={programs} lang={lang} totalEarnings={totalEarnings} />;
            case "programs":      return <ProgramsSection programs={programs} setPrograms={setPrograms} setNotifications={setNotifications} setMemberNotifications={setMemberNotifications} attendance={attendance} setAttendance={setAttendance} coachSport={coachSport} lang={lang} />;
            case "trainees":      return <TraineesSection trainees={mockTrainees} lang={lang} />;
            case "ratings":       return <RatingsSection ratings={mockRatings} lang={lang} />;
            case "profile":       return <ProfileSection profile={profile} setProfile={setProfile} coachName={displayName} lang={lang} />;
            case "wallet":        return <WalletSection balance={walletBalance} setBalance={setWalletBalance} activity={walletActivity} setActivity={setWalletActivity} lang={lang} />;
            case "notifications": return <NotificationsSection notifications={notifications} setNotifications={setNotifications} memberNotifications={memberNotifications} lang={lang} />;
            default: return null;
        }
    };

    return (
        <div className="ch-layout" dir={isRtl ? "rtl" : "ltr"}>
            <AnimatedBackground />

            {/* ── Sidebar ── */}
            <aside className={`ch-sidebar ${sidebarOpen ? "ch-sidebar--open" : ""}`}>
                {/* Brand */}
                <div className="ch-sidebar-brand">
                    <img src={logo} alt="ClubHub" className="ch-brand-logo" />
                    <span className="ch-brand-name">ClubHub</span>
                </div>

                {/* Coach profile */}
                <div className="ch-coach-profile">
                    <div className="ch-coach-avatar">{initials}</div>
                    <div className="ch-coach-text">
                        <p className="ch-coach-name">{displayName}</p>
                        <p className="ch-coach-role">{lang === "ar" ? `${SPORT_LABELS_AR[coachSport] || coachSport} · مدرب` : `${coachSport} Coach`}</p>
                    </div>
                </div>

                {/* Nav */}
                <nav className="ch-nav" aria-label="Coach navigation">
                    {nav.map((item) => (
                        <NavItem key={item.id} {...item}
                            active={activeSection === item.id}
                            onClick={() => { setActiveSection(item.id); setSidebarOpen(false); }} />
                    ))}
                </nav>

                {/* Sidebar footer controls */}
                <div className="ch-sidebar-footer">
                    <div className="ch-sidebar-controls">
                        <button className="ch-ctrl-btn" onClick={onToggleLang} title="Toggle language">
                            <span className="ch-ctrl-ico">{Icons.globe}</span>
                            <span>{lang === "en" ? "العربية" : "English"}</span>
                        </button>
                        <button className="ch-ctrl-btn" onClick={onToggleDark} title="Toggle theme">
                            <span className="ch-ctrl-ico">{darkMode ? Icons.sun : Icons.moon}</span>
                            <span>{t(lang, darkMode ? "Light" : "Dark", darkMode ? "الوضع الفاتح" : "الوضع الداكن")}</span>
                        </button>
                    </div>
                    <button className="ch-logout-btn" onClick={onLogout}>
                        <span className="ch-ctrl-ico">{Icons.logout}</span>
                        <span>{t(lang, "Log out", "تسجيل الخروج")}</span>
                    </button>
                </div>
            </aside>

            {/* Mobile overlay */}
            {sidebarOpen && <div className="ch-overlay" onClick={() => setSidebarOpen(false)} />}

            {/* ── Mobile top bar ── */}
            <header className="ch-topbar">
                <button className="ch-topbar-btn" aria-label="Open menu" onClick={() => setSidebarOpen((p) => !p)}>
                    {Icons.menu}
                </button>
                <div className="ch-topbar-brand">
                    <img src={logo} alt="ClubHub" className="ch-brand-logo" />
                    <span className="ch-brand-name">ClubHub</span>
                </div>
                <div className="ch-topbar-actions">
                    <button className="ch-topbar-btn" onClick={onToggleLang} title="Toggle language">
                        {Icons.globe}
                    </button>
                    <button className="ch-topbar-btn" onClick={onToggleDark} title="Toggle theme">
                        {darkMode ? Icons.sun : Icons.moon}
                    </button>
                    {unreadCount > 0 && (
                        <button className="ch-topbar-btn ch-topbar-notif" onClick={() => setActiveSection("notifications")}>
                            {Icons.bell}
                            <span className="ch-topbar-badge">{unreadCount}</span>
                        </button>
                    )}
                </div>
            </header>

            {/* ── Main content ── */}
            <main className="ch-main" ref={mainRef}>
                {renderSection()}
            </main>
        </div>
    );
}
