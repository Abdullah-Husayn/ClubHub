import { useState, useEffect, useRef } from "react";
import logo from "../../assets/logo.svg";
import AnimatedBackground from "../../components/AnimatedBackground";
import {
    fetchCoachProfile,
    updateCoachProfile,
    fetchCoachPrograms,
    createCoachProgram,
    addCoachSession,
    updateCoachSession,
    cancelCoachSession,
    cancelCoachProgram,
    fetchCoachTrainees,
    fetchCoachRatings,
    fetchCoachWallet,
    requestCoachWithdrawal,
    topUpCoachWallet,
    fetchCoachNotifications,
    markAllCoachNotificationsRead,
    markCoachNotificationRead,
    saveSessionAttendance,
    fetchCoachCourts,
    fetchCoachCourtSlots,
} from "../../services/coachApi";
import "../../styles/coach.css";
import "../../styles/dashboard-shell.css";
import DashboardIcon from "../../components/DashboardIcon";
import DashboardMetric from "../../components/DashboardMetric";
import DashboardWelcome from "../../components/DashboardWelcome";
import DashboardSidebar from "../../components/DashboardSidebar";
import SharedNotificationCenter from "../../components/SharedNotificationCenter";
import RatingStars from "../../components/RatingStars";
import { walletTransactionText } from "../../utils/walletTransactionText";

/* ─── Available sports & courts ───────────────────────────────── */
const SPORT_LABELS_AR = {
    Football: "كرة القدم", Basketball: "كرة السلة", Tennis: "التنس", Padel: "بادل",
    Volleyball: "الكرة الطائرة", Badminton: "الريشة الطائرة", Squash: "الإسكواش", Futsal: "كرة الصالات",
};
const t = (lang, english, arabic) => lang === "ar" ? arabic : english;

/* ─── Helpers ─────────────────────────────────────────────────── */
const parseLocalDate = (d) => {
    if (!d) return new Date();
    const [year, month, day] = String(d).split("-").map(Number);
    return new Date(year, (month || 1) - 1, day || 1);
};
const fmtDate  = (d, lang = "en") => parseLocalDate(d).toLocaleDateString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { day: "2-digit", month: "short", year: "numeric" });
const fmtMoney = (n) => `EGP ${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const localDateInput = (date = new Date()) => {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
};
const addDateDays = (date, days) => {
    const result = parseLocalDate(date);
    result.setDate(result.getDate() + days);
    return localDateInput(result);
};
const sessionDateChoices = (program) => {
    const firstDate = program.startDate && program.startDate > localDateInput() ? program.startDate : localDateInput();
    return Array.from({ length: 7 }, (_, index) => addDateDays(firstDate, index))
        .filter((date) => !program.endDate || date <= program.endDate);
};
const formatDateChoice = (date, lang) => parseLocalDate(date).toLocaleDateString(
    lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB",
    { weekday: "short", day: "numeric", month: "short" },
);
const timeToMinutes = (time) => {
    if (!time) return 0;
    const [hours, minutes] = time.split(":").map(Number);
    return (hours || 0) * 60 + (minutes || 0);
};
const formatHour = (time) => {
    const [hours] = String(time || "").split(":").map(Number);
    return `${String(hours || 0).padStart(2, "0")}:00`;
};
const addHours = (time, count) => {
    const minutes = timeToMinutes(time) + Number(count || 0) * 60;
    if (minutes >= 1440) return "24:00";
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:00`;
};
const dateAtTime = (date, time) => {
    const result = parseLocalDate(date);
    if (time) {
        const [hours, minutes] = time.split(":").map(Number);
        result.setHours(hours || 0, minutes || 0, 0, 0);
    }
    return result;
};
const nextSessionFor = (program) => (program.sessions || [])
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

/* ─── Sidebar nav item ────────────────────────────────────────── */
/* ─── Stat card ───────────────────────────────────────────────── */
function StatCard({ label, value, sub, icon, accent }) {
    return <DashboardMetric label={label} value={value} sub={sub} icon={icon} accent={accent} />;
}

/* ─── Section: Dashboard ──────────────────────────────────────── */
function DashboardSection({ coach, programs, lang, totalEarnings, onNavigate }) {
    const upcoming = (programs || [])
        .filter((p) => p.status === "active" || p.status === "upcoming")
        .flatMap((p) => (p.sessions || []).filter((s) => s.status === "scheduled").map((s) => ({ ...s, program: p.title })))
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .slice(0, 5);

    return (
        <div className="ch-section">
            <DashboardWelcome
                eyebrow={t(lang, "Coach workspace", "\u0645\u0633\u0627\u062d\u0629 \u0627\u0644\u0645\u062f\u0631\u0628")}
                title={t(lang, `Welcome back, ${coach.firstName}`, `\u0645\u0631\u062d\u0628\u0627\u064b \u0628\u0639\u0648\u062f\u062a\u0643 \u064a\u0627 ${coach.firstName}`)}
                description={t(lang, "Your programs, trainees, and upcoming sessions in one place.", "\u0628\u0631\u0627\u0645\u062c\u0643 \u0648\u0645\u062a\u062f\u0631\u0628\u0648\u0643 \u0648\u062c\u0644\u0633\u0627\u062a\u0643 \u0627\u0644\u0642\u0627\u062f\u0645\u0629 \u0641\u064a \u0645\u0643\u0627\u0646 \u0648\u0627\u062d\u062f.")}
                actions={[{ label: t(lang, "Manage Programs", "\u0625\u062f\u0627\u0631\u0629 \u0627\u0644\u0628\u0631\u0627\u0645\u062c"), onClick: () => onNavigate("programs") }]}
            />

            <div className="ch-stats-grid">
                <StatCard label={t(lang, "Wallet Balance", "رصيد المحفظة")} value={fmtMoney(coach.walletBalance)} icon="wallet" accent="#365cf5" />
                <StatCard label={t(lang, "Total Earnings", "إجمالي الأرباح")} value={fmtMoney(totalEarnings || coach.totalEarnings)} icon="reports" accent="#2563eb" />
                <StatCard label={t(lang, "Total Trainees", "إجمالي المتدربين")} value={coach.totalTrainees || 0} icon="trainees" accent="#7c3aed" />
                <StatCard label={t(lang, "Average Rating", "متوسط التقييم")} value={`${coach.ratingCount ? coach.averageRating.toFixed(1) : "—"} / 5`}
                    sub={t(lang, `${coach.ratingCount || 0} reviews`, `${coach.ratingCount || 0} تقييماً`)} icon="ratings" accent="#d97706" />
            </div>

            <div className="ch-dash-row">
                <div className="ch-dash-card">
                    <h3 className="ch-card-title">{t(lang, "Active Programs", "البرامج النشطة")}</h3>
                    {(programs || []).filter((p) => p.status === "active").length === 0
                        ? <p className="ch-empty">{t(lang, "No active programs right now.", "لا توجد برامج نشطة حالياً.")}</p>
                        : (programs || []).filter((p) => p.status === "active").map((p) => (
                            <div key={p.id} className="ch-mini-prog-row">
                                <div className="ch-mini-prog-info">
                                    <span className="ch-mini-title">{p.title}</span>
                                    <span className="ch-mini-meta">{p.sport} · {p.enrolled}/{p.capacity} enrolled</span>
                                </div>
                                <div className="ch-mini-bar-wrap">
                                    <div className="ch-mini-bar" style={{ width: `${Math.min(100, (p.enrolled / (p.capacity || 1)) * 100)}%` }} />
                                </div>
                                <span className="ch-mini-pct">{Math.round((p.enrolled / (p.capacity || 1)) * 100)}%</span>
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
function ProgramsSection({ programs, setPrograms, setNotifications, attendance, setAttendance, coachSport, walletBalance, setWalletBalance, setWalletActivity, lang, trainees }) {
    const [selected, setSelected]   = useState(null);
    const [showForm, setShowForm]   = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [formError, setFormError] = useState("");
    const [sessionProgramId, setSessionProgramId] = useState(null);
    const [sessionDraft, setSessionDraft] = useState({ date: "", startTime: "", endTime: "", courtId: "", selectedSlots: [] });
    const [sessionError, setSessionError] = useState("");
    const [sessionCourts, setSessionCourts] = useState([]);
    const [dailySlots, setDailySlots] = useState([]);
    const [loadingSessionData, setLoadingSessionData] = useState(false);
    const [editingSessionNumber, setEditingSessionNumber] = useState(null);
    const [attendanceSessionNumber, setAttendanceSessionNumber] = useState(null);
    const [attendanceError, setAttendanceError] = useState("");
    const [now, setNow] = useState(() => new Date());
    const [form, setForm] = useState({
        title: "", price: "", capacity: "",
        startDate: "", endDate: "",
        sport: coachSport,
    });

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 15000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        let live = true;
        fetchCoachCourts().then((courts) => { if (live) setSessionCourts(courts); })
            .catch(() => { if (live) setSessionError(t(lang, "Could not load courts for your sport.", "تعذر تحميل الملاعب المتاحة لرياضتك.")); });
        return () => { live = false; };
    }, [lang]);

    useEffect(() => {
        const courtId = sessionDraft.courtId;
        const date = sessionDraft.date;
        if (!sessionProgramId || !courtId || !date) {
            setDailySlots([]);
            return undefined;
        }
        let live = true;
        setLoadingSessionData(true);
        fetchCoachCourtSlots(courtId, date, sessionProgramId, editingSessionNumber).then(({ slots }) => {
            if (live) {
                setDailySlots(slots);
                setSessionError("");
            }
        }).catch((error) => {
            if (live) {
                setDailySlots([]);
                setSessionError(error.message || t(lang, "Could not load court availability.", "تعذر تحميل مواعيد الملعب."));
            }
        }).finally(() => { if (live) setLoadingSessionData(false); });
        return () => { live = false; };
    }, [sessionProgramId, editingSessionNumber, sessionDraft.courtId, sessionDraft.date, lang]);

    const resetForm = () => {
        setForm({ title: "", price: "", capacity: "", startDate: "", endDate: "", sport: coachSport });
    };

    const handleCreate = async (e) => {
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

        try {
            const newProg = await createCoachProgram({
                title: form.title.trim(),
                price: Number(form.price),
                capacity: Number(form.capacity),
                startDate: form.startDate,
                endDate: form.endDate,
                sport: coachSport,
                status: "upcoming",
            });

            setPrograms((prev) => [newProg, ...prev]);

            setNotifications((prev) => [
                {
                    id: `n-${Date.now()}`,
                    message: `Your program "${form.title.trim()}" is live and ready for sessions.`,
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
        } catch (err) {
            setFormError(err.message || t(lang, "Failed to create program.", "فشل إنشاء البرنامج."));
        }
    };

    const selectedCourt = sessionCourts.find((court) => String(court.id) === String(sessionDraft.courtId));
    const selectedSessionHours = sessionDraft.selectedSlots.length;
    const selectedSessionEnd = selectedSessionHours ? addHours(sessionDraft.startTime, selectedSessionHours) : "";
    const sessionCost = Number(selectedCourt?.pricePerHour || 0) * selectedSessionHours;
    const editingProgram = (programs || []).find((item) => item.id === sessionProgramId);
    const editingSession = editingSessionNumber === null ? null : (editingProgram?.sessions || []).find((item) => item.sessionNumber === editingSessionNumber);
    const rescheduleDelta = sessionCost - Number(editingSession?.amountPaid || 0);

    const toggleSessionSlot = (slot) => {
        if (slot.status !== "available") return;
        const index = dailySlots.findIndex((item) => item.slot_index === slot.slot_index);
        if (index < 0) return;
        const selectedIndices = sessionDraft.selectedSlots
            .map((time) => dailySlots.findIndex((item) => item.start_time === time))
            .filter((value) => value >= 0)
            .sort((a, b) => a - b);
        let nextIndices;
        if (!selectedIndices.length) nextIndices = [index];
        else {
            const first = selectedIndices[0];
            const last = selectedIndices[selectedIndices.length - 1];
            if (index >= first && index <= last) {
                if (selectedIndices.length === 1) nextIndices = [];
                else if (index === first) nextIndices = selectedIndices.slice(1);
                else if (index === last) nextIndices = selectedIndices.slice(0, -1);
                else nextIndices = [index];
            } else if (index === first - 1 || index === last + 1) {
                const low = Math.min(index, first);
                const high = Math.max(index, last);
                nextIndices = dailySlots.slice(low, high + 1).every((item) => item.status === "available")
                    ? Array.from({ length: high - low + 1 }, (_, offset) => low + offset)
                    : [index];
            } else nextIndices = [index];
        }
        const selectedSlots = nextIndices.map((itemIndex) => dailySlots[itemIndex].start_time);
        const lastSlot = nextIndices.length ? dailySlots[nextIndices[nextIndices.length - 1]] : null;
        setSessionDraft((draft) => ({
            ...draft,
            selectedSlots,
            startTime: selectedSlots[0] || "",
            endTime: !lastSlot ? "" : lastSlot.end_time === "24:00" ? "23:59:59" : lastSlot.end_time,
        }));
    };

    const handleCreateSession = async (e, program) => {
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
        if (!selectedCourt || !sessionDraft.startTime || !sessionDraft.endTime || !selectedSessionHours) {
            setSessionError(t(lang, "The end time must be later than the start time.", "يجب أن يكون وقت النهاية بعد وقت البداية."));
            return;
        }

        const start = timeToMinutes(sessionDraft.startTime);
        const end = start + selectedSessionHours * 60;
        const overlaps = (programs || []).some((otherProgram) => otherProgram.status !== "cancelled" && (otherProgram.sessions || []).some((session) =>
            session.status === "scheduled" && !(otherProgram.id === program.id && session.sessionNumber === editingSessionNumber) && session.date === sessionDraft.date &&
            start < timeToMinutes(session.endTime) && end > timeToMinutes(session.startTime)
        ));
        if (overlaps) {
            setSessionError(t(lang, "This time overlaps another session for you or this court. Choose a different time.", "يتعارض هذا الموعد مع جلسة أخرى لك أو للملعب. اختر موعداً مختلفاً."));
            return;
        }

        const isReschedule = editingSessionNumber !== null;
        const sessionNumber = isReschedule ? editingSessionNumber : Math.max(0, ...(program.sessions || []).map((session) => session.sessionNumber)) + 1;
        const courtToBook = selectedCourt.name;
        const savedSession = { sessionNumber, courtId: selectedCourt.id, court: courtToBook, date: sessionDraft.date, startTime: sessionDraft.startTime, endTime: selectedSessionEnd === "24:00" ? "23:59:59" : selectedSessionEnd, status: "scheduled" };

        try {
            const pId = program.rawId || parseInt(String(program.id).replace('prog-', ''), 10);
            const latestAvailability = await fetchCoachCourtSlots(
                selectedCourt.id,
                sessionDraft.date,
                pId,
                isReschedule ? sessionNumber : null,
            );
            const startSlotIndex = latestAvailability.slots.findIndex((slot) => slot.start_time === sessionDraft.startTime);
            const requestedSlots = startSlotIndex < 0
                ? []
                : latestAvailability.slots.slice(startSlotIndex, startSlotIndex + selectedSessionHours);
            if (requestedSlots.length !== selectedSessionHours || requestedSlots.some((slot) => slot.status !== "available")) {
                setSessionError(t(lang, "That time is no longer available. Choose another available time.", "هذا الموعد لم يعد متاحًا. اختر موعدًا آخر متاحًا."));
                setDailySlots(latestAvailability.slots);
                return;
            }
            if (isReschedule) {
                const updatedSession = await updateCoachSession(pId, sessionNumber, { courtId: selectedCourt.id, date: sessionDraft.date, startTime: sessionDraft.startTime, durationHours: selectedSessionHours });
                Object.assign(savedSession, updatedSession);
                setWalletBalance(Number(updatedSession.walletBalance));
                try {
                    const [latestWallet, latestNotifications] = await Promise.all([fetchCoachWallet(), fetchCoachNotifications()]);
                    setWalletBalance(Number(latestWallet.balance ?? updatedSession.walletBalance));
                    setWalletActivity(latestWallet.activity || []);
                    setNotifications(latestNotifications);
                } catch (refreshError) {
                    console.warn("Session rescheduled, but wallet and notification refresh failed:", refreshError);
                }
            } else {
                const bookedSession = await addCoachSession(pId, { sessionNumber, courtId: selectedCourt.id, date: sessionDraft.date, startTime: sessionDraft.startTime, durationHours: selectedSessionHours });
                if (typeof bookedSession?.walletBalance === "number") setWalletBalance(bookedSession.walletBalance);
                else setWalletBalance((current) => Math.max(0, Number(current) - sessionCost));
            }

            setPrograms((prev) => prev.map((item) => item.id === program.id
                ? { ...item, sessions: isReschedule
                    ? (item.sessions || []).map((session) => session.sessionNumber === sessionNumber ? { ...session, ...savedSession } : session)
                    : [...(item.sessions || []), savedSession], court: item.sessions?.length ? item.court : courtToBook }
                : item));

            setNotifications((prev) => [{
                id: `n-${Date.now()}`,
                message: `${isReschedule ? "Session updated" : `Session added. ${fmtMoney(sessionCost)} was deducted from your wallet.`}: "${program.title}" on ${courtToBook}, ${fmtDate(sessionDraft.date, lang)} at ${sessionDraft.startTime}–${selectedSessionEnd}.`,
                messageAr: `${isReschedule ? "تم تعديل الجلسة" : "تمت إضافة الجلسة"} «${program.title}» بالملعب (${courtToBook}) في ${fmtDate(sessionDraft.date, lang)} الساعة ${sessionDraft.startTime}.`,
                type: "wallet",
                sentAt: new Date().toISOString(),
                read: false,
            }, ...prev]);

            setSessionDraft({ date: "", startTime: "", endTime: "", courtId: "", selectedSlots: [] });
            setDailySlots([]);
            setSessionProgramId(null);
            setEditingSessionNumber(null);
        } catch (err) {
            let msg = err.message || "Failed to save session.";
            if (err.code === 'INVALID_SESSION_TIME' || (err.message && err.message.includes('INVALID_SESSION_TIME'))) {
                msg = t(lang, "Choose a future time within the program dates, and make sure the session ends by midnight.", "اختر موعدًا مستقبليًا ضمن تواريخ البرنامج، وتأكد من انتهاء الجلسة قبل منتصف الليل.");
            } else if (err.code === 'COURT_UNDER_MAINTENANCE' || (err.message && err.message.toLowerCase().includes('maintenance'))) {
                msg = t(lang, err.message, "الملعب المحدد في صيانة مجدولة خلال هذا التوقيت. يرجى اختيار موعد أو ملعب آخر.");
            } else if (err.code === 'COURT_ALREADY_BOOKED' || (err.message && err.message.toLowerCase().includes('already booked'))) {
                msg = t(lang, err.message, "الملعب المحدد محجوز بالفعل من قِبل عضو في هذا التوقيت. يرجى اختيار ملعب آخر.");
            } else if (err.code === 'COURT_SESSION_OVERLAP' || (err.message && err.message.toLowerCase().includes('another session'))) {
                msg = t(lang, err.message, "الملعب المحدد لديه جلسة تدريبية أخرى مجدولة في نفس التوقيت.");
            } else if (err.code === 'COURT_CLOSED') {
                msg = t(lang, err.message, "هذا الملعب مغلق حالياً ولا يمكن حجزه.");
            }
            setSessionError(msg);
        }
    };

    const handleCancelSession = async (program, session) => {
        try {
            const pId = program.rawId || parseInt(String(program.id).replace('prog-', ''), 10);
            const result = await cancelCoachSession(pId, session.sessionNumber);
            const [latestPrograms, latestWallet, latestNotifications] = await Promise.all([fetchCoachPrograms(), fetchCoachWallet(), fetchCoachNotifications()]);
            setPrograms(latestPrograms);
            setWalletBalance(Number(latestWallet.balance || result.walletBalance || 0));
            setWalletActivity(latestWallet.activity || []);
            setNotifications(latestNotifications);
        } catch (err) {
            setSessionError(err.message || t(lang, "Could not cancel this session.", "تعذر إلغاء الجلسة."));
        }
    };

    const handleCancelProgram = async (program) => {
        try {
            const pId = program.rawId || parseInt(String(program.id).replace('prog-', ''), 10);
            const result = await cancelCoachProgram(pId);
            const [latestPrograms, latestWallet, latestNotifications] = await Promise.all([fetchCoachPrograms(), fetchCoachWallet(), fetchCoachNotifications()]);
            setPrograms(latestPrograms);
            setWalletBalance(Number(latestWallet.balance || result.walletBalance || 0));
            setWalletActivity(latestWallet.activity || []);
            setNotifications(latestNotifications);
            setSelected(null);
        } catch (err) {
            setSessionError(err.message || t(lang, "Could not cancel this program.", "تعذر إلغاء البرنامج."));
        }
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

    const handleConfirmAttendance = async (program, session, roster) => {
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
        try {
            const pId = program.rawId || parseInt(String(program.id).replace('prog-', ''), 10);
            const recordsList = roster.map((m) => ({
                memberId: m.id,
                present: records[m.id]?.present,
                rating: records[m.id]?.rating,
            }));
            await saveSessionAttendance(pId, session.sessionNumber, recordsList);
        } catch (err) {
            console.error("Save attendance error:", err);
        }

        setAttendance((prev) => ({ ...prev, [key]: { ...(prev[key] || {}), _confirmed: true, _confirmedAt: confirmedAt } }));
        setNotifications((prev) => [{
            id: `n-${Date.now()}`,
            message: `Attendance confirmed for Session ${session.sessionNumber}.`,
            messageAr: `تم تأكيد حضور الجلسة ${session.sessionNumber}.`,
            type: "session",
            sentAt: confirmedAt,
            read: false,
        }, ...prev]);
        setAttendanceError("");
    };

    return (
        <div className="ch-section">
            <div className="ch-page-header">
                <div>
                    <h2 className="ch-page-title">{t(lang, "Training Programs", "البرامج التدريبية")}</h2>
                    <p className="ch-page-sub">{t(lang, "Create and manage your coaching programs.", "أنشئ برامجك التدريبية وأدرها.")}</p>
                </div>
                <button className="ch-btn ch-btn--primary" onClick={() => setShowForm(true)}>
                    <span className="ch-btn-icon"><DashboardIcon name="plus" /></span> {t(lang, "New Program", "برنامج جديد")}
                </button>
            </div>

            {submitted && (
                <div className="ch-alert ch-alert--info">
                    <span className="ch-alert-icon"><DashboardIcon name="check" /></span>
                    {t(lang, "Program created and published. You can add sessions now.", "تم إنشاء البرنامج ونشره، ويمكنك إضافة الجلسات الآن.")}
                </div>
            )}

            {/* Create program modal */}
            {showForm && (
                <div className="ch-modal-overlay" onClick={() => setShowForm(false)}>
                    <div className="ch-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="ch-modal-header">
                            <h3 className="ch-modal-title">{t(lang, "New Training Program", "برنامج تدريبي جديد")}</h3>
                            <button className="ch-modal-close" onClick={() => setShowForm(false)}><DashboardIcon name="close" /></button>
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
                                {t(lang, "Your program will be available to members as soon as you create it.", "سيكون برنامجك متاحًا للأعضاء فور إنشائه.")}
                            </p>
                            {formError && <div className="ch-alert ch-alert--error" role="alert">{formError}</div>}

                            <div className="ch-modal-actions">
                                <button type="button" className="ch-btn ch-btn--ghost" onClick={() => setShowForm(false)}>{t(lang, "Cancel", "إلغاء")}</button>
                                <button type="submit" className="ch-btn ch-btn--primary">{t(lang, "Create Program", "إنشاء البرنامج")}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Program list */}
            <div className="ch-programs-list">
                {(programs || []).map((p) => (
                    <div key={p.id} className={`ch-program-card ${selected === p.id ? "ch-program-card--open" : ""}`}>
                        <div className="ch-prog-header" onClick={() => setSelected(selected === p.id ? null : p.id)}>
                            <div className="ch-prog-left">
                                <p className="ch-prog-title">{p.title}</p>
                                <p className="ch-prog-meta">{p.sport} · {p.court || t(lang, "Court selected per session", "الملعب يُختار لكل جلسة")}</p>
                            </div>
                            <div className="ch-prog-right">
                                <span className={`ch-badge ${STATUS_CSS[p.status] || ""}`}>{statusText(p.status, lang)}</span>
                                <span className="ch-chevron">{selected === p.id ? <DashboardIcon name="chevronUp" /> : <DashboardIcon name="chevronDown" />}</span>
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
                            <div className="ch-enroll-fill" style={{ width: p.capacity ? `${Math.min(100, (p.enrolled / p.capacity) * 100)}%` : "0%" }} />
                        </div>

                        {selected === p.id && (
                            <div className="ch-sessions-list">
                                <p className="ch-sessions-heading">{t(lang, "Sessions", "الجلسات")}</p>
                                {(p.sessions || []).length === 0
                                    ? <p className="ch-empty">{t(lang, "No sessions added yet.", "لم تتم إضافة جلسات بعد.")}</p>
                                    : (p.sessions || []).map((s) => {
                                        const programId = Number(p.rawId || String(p.id).replace(/^prog-/, ""));
                                        const roster = (trainees || []).filter((member) => Number(member.programId) === programId);
                                        const attendanceKey = `${p.id}-${s.sessionNumber}`;
                                        const sessionAttendance = attendance[attendanceKey] || {};
                                        const markedCount = roster.filter((member) => typeof sessionAttendance[member.id]?.present === "boolean").length;
                                        const canMarkAttendance = s.status !== "cancelled";
                                        const sessionStarted = dateAtTime(s.date, s.startTime) <= now;
                                        return <div className="ch-session-block" key={s.sessionNumber}>
                                            <div className="ch-session-item">
                                                <span className="ch-sess-num">#{s.sessionNumber}</span>
                                                <span className="ch-sess-court" style={{ fontWeight: 600, color: "var(--accent, #15803d)" }}>{s.court || p.court}</span>
                                                <span dir="auto">{fmtDate(s.date, lang)}</span>
                                                <span dir="ltr">{s.startTime} – {s.endTime}</span>
                                                <span className={`ch-badge ch-badge--sm ${STATUS_CSS[s.status] || ""}`}>{statusText(s.status, lang)}</span>
                                                <div className="ch-session-controls">
                                                    {canMarkAttendance && <button className="ch-btn ch-btn--ghost ch-btn--xs" disabled={!sessionStarted} title={!sessionStarted ? t(lang, "Available at session start time", "يتاح عند بداية موعد الجلسة") : undefined} onClick={() => { setAttendanceError(""); setAttendanceSessionNumber(attendanceSessionNumber === attendanceKey ? null : attendanceKey); }}>
                                                        {t(lang, `Take attendance ${markedCount}/${roster.length}`, `تسجيل الحضور ${markedCount}/${roster.length}`)}
                                                    </button>}
                                                    {s.status === "scheduled" && !sessionStarted && <>
                                                        <button className="ch-btn ch-btn--ghost ch-btn--xs" onClick={() => { setSessionProgramId(p.id); setEditingSessionNumber(s.sessionNumber); setSessionDraft({ date: s.date, startTime: "", endTime: "", courtId: "", selectedSlots: [] }); setSessionError(""); }}>{t(lang, "Reschedule", "تغيير الموعد")}</button>
                                                        <button className="ch-btn ch-btn--danger ch-btn--xs" onClick={() => handleCancelSession(p, s)}>{t(lang, "Cancel session", "إلغاء الجلسة")}</button>
                                                    </>}
                                                </div>
                                            </div>
                                            {!sessionStarted && canMarkAttendance && <p className="ch-attendance-locked-note">{t(lang, `Attendance opens at ${s.startTime} on ${fmtDate(s.date, lang)}.`, `يفتح تسجيل الحضور الساعة ${s.startTime} يوم ${fmtDate(s.date, lang)}.`)}</p>}
                                            {attendanceSessionNumber === attendanceKey && <div className="ch-attendance-panel">
                                                <div className="ch-attendance-summary">{sessionAttendance._confirmed
                                                    ? t(lang, "Attendance confirmed. Present members received their rating notification.", "تم تأكيد الحضور وإرسال إشعارات التقييم للمتدربين الحاضرين.")
                                                    : t(lang, "Mark each enrolled member as present or absent. Rate each present member from 1 to 5.", "حدّد الحضور أو الغياب لكل متدرب، وقيّم كل حاضر من ١ إلى ٥.")}</div>
                                                {roster.map((member) => {
                                                    const value = sessionAttendance[member.id];
                                                    return <div className="ch-attendance-row" key={member.id}>
                                                        <span>{member.name}</span>
                                                        <div className="ch-attendance-actions">
                                                            <button type="button" disabled={sessionAttendance._confirmed} className={`ch-btn ch-btn--xs ${value?.present === true ? "ch-btn--primary" : "ch-btn--ghost"}`} aria-pressed={value?.present === true} onClick={() => handleMarkAttendance(p, s, member.id, true)}>{t(lang, "Present", "حاضر")}</button>
                                                            <button type="button" disabled={sessionAttendance._confirmed} className={`ch-btn ch-btn--xs ${value?.present === false ? "ch-btn--danger" : "ch-btn--ghost"}`} aria-pressed={value?.present === false} onClick={() => handleMarkAttendance(p, s, member.id, false)}>{t(lang, "Absent", "غائب")}</button>
                                                        </div>
                                                        {value?.present === true && <div className="ch-student-rating"><span>{t(lang, "Rate this member", "تقييم المتدرب")}</span><RatingStars interactive disabled={sessionAttendance._confirmed} value={value.rating || 0} label={t(lang, `Rating for ${member.name}`, `\u062a\u0642\u064a\u064a\u0645 ${member.name}`)} getStarLabel={(star) => t(lang, `${star} out of 5`, `${star} \u0645\u0646 \u0665`)} onChange={(rating) => handleSetAttendanceRating(p, s, member.id, rating)} /></div>}
                                                    </div>;
                                                })}
                                                {attendanceError && attendanceSessionNumber === attendanceKey && <div className="ch-alert ch-alert--error" role="alert">{attendanceError}</div>}
                                                {!sessionAttendance._confirmed
                                                    ? <button type="button" className="ch-btn ch-btn--primary" onClick={() => handleConfirmAttendance(p, s, roster)}>{t(lang, "Confirm attendance", "تأكيد الحضور")}</button>
                                                    : <p className="ch-form-note">{t(lang, "Attendance recorded.", "تم حفظ الحضور.")}</p>}
                                            </div>}
                                        </div>;
                                    })
                                }
                                {p.status !== "cancelled" && p.status !== "completed" && (
                                    <div className="ch-sessions-actions">
                                        <button className="ch-btn ch-btn--primary ch-btn--sm" onClick={() => { const today = localDateInput(); const defaultDate = p.startDate && p.startDate > today ? p.startDate : today; const defaultCourt = sessionCourts.find((court) => court.status === "available") || sessionCourts[0]; setSessionProgramId(p.id); setEditingSessionNumber(null); setSessionDraft({ date: defaultDate, startTime: "", endTime: "", courtId: String(defaultCourt?.id || ""), selectedSlots: [] }); setSessionError(""); }}>
                                            <span className="ch-btn-icon"><DashboardIcon name="plus" /></span> {t(lang, "Add Session", "إضافة جلسة")}
                                        </button>
                                        <button className="ch-btn ch-btn--danger ch-btn--sm" onClick={() => handleCancelProgram(p)}>
                                            {t(lang, "Cancel Program", "إلغاء البرنامج")}
                                        </button>
                                    </div>
                                )}
                                {sessionError && sessionProgramId !== p.id && <div className="ch-alert ch-alert--error" role="alert">{sessionError}</div>}
                                {sessionProgramId === p.id && <form className="ch-session-form" onSubmit={(e) => handleCreateSession(e, p)}>
                                    <h4 className="ch-session-form-title">{editingSessionNumber !== null ? t(lang, "Reschedule session & select court", "تغيير موعد الجلسة والملعب") : t(lang, "Add a session & book court", "إضافة جلسة وحجز ملعب")}</h4>                                    <div className="ch-session-booking-grid">
                                        <label className="ch-session-booking-field">
                                            <span>{t(lang, "Session date", "\u062a\u0627\u0631\u064a\u062e \u0627\u0644\u062c\u0644\u0633\u0629")}</span>
                                            <input id={`session-date-${p.id}`} className="ch-input" type="date" min={localDateInput()} max={p.endDate} value={sessionDraft.date} onChange={(e) => setSessionDraft((draft) => ({ ...draft, date: e.target.value, startTime: "", endTime: "", selectedSlots: [] }))} required />
                                            <div className="ch-session-date-options" aria-label={t(lang, "Quick date choices", "\u0627\u062e\u062a\u064a\u0627\u0631 \u062a\u0627\u0631\u064a\u062e \u0633\u0631\u064a\u0639")}>
                                                {sessionDateChoices(p).map((date) => <button key={date} type="button" className={`ch-session-date-option${sessionDraft.date === date ? " is-selected" : ""}`} aria-pressed={sessionDraft.date === date} onClick={() => { setSessionDraft((draft) => ({ ...draft, date, startTime: "", endTime: "", selectedSlots: [] })); setSessionError(""); }}>
                                                    <strong>{formatDateChoice(date, lang)}</strong>
                                                    {date === localDateInput() && <small>{t(lang, "Today", "\u0627\u0644\u064a\u0648\u0645")}</small>}
                                                </button>)}
                                            </div>
                                        </label>
                                        <label className="ch-session-booking-field">
                                            <span>{t(lang, "Court", "\u0627\u0644\u0645\u0644\u0639\u0628")}</span>
                                            <select id={`session-court-${p.id}`} className="ch-input ch-select" value={sessionDraft.courtId} onChange={(e) => setSessionDraft((draft) => ({ ...draft, courtId: e.target.value, startTime: "", endTime: "", selectedSlots: [] }))} required>
                                                <option value="">{t(lang, "Choose a court", "\u0627\u062e\u062a\u0631 \u0645\u0644\u0639\u0628\u064b\u0627")}</option>
                                                {sessionCourts.map((court) => <option key={court.id} value={court.id}>{court.name} · {fmtMoney(court.pricePerHour)}/h</option>)}
                                            </select>
                                        </label>
                                        <div className="ch-session-duration-summary" aria-live="polite">
                                            <span>{t(lang, "Booking duration", "\u0645\u062f\u0629 \u0627\u0644\u062d\u062c\u0632")}</span>
                                            <strong>{selectedSessionHours} {selectedSessionHours === 1 ? t(lang, "hour", "\u0633\u0627\u0639\u0629") : t(lang, "hours", "\u0633\u0627\u0639\u0627\u062a")}</strong>
                                            <small>{selectedSessionHours ? t(lang, "Tap a green hour to extend or shorten the selected range.", "\u0627\u0636\u063a\u0637 \u0639\u0644\u0649 \u0633\u0627\u0639\u0629 \u062e\u0636\u0631\u0627\u0621 \u0644\u062a\u0645\u062f\u064a\u062f \u0627\u0644\u0645\u062f\u0629 \u0623\u0648 \u062a\u0642\u0635\u064a\u0631\u0647\u0627.") : t(lang, "Tap a green hour to start selecting a session.", "\u0627\u0636\u063a\u0637 \u0639\u0644\u0649 \u0633\u0627\u0639\u0629 \u062e\u0636\u0631\u0627\u0621 \u0644\u0628\u062f\u0621 \u0627\u062e\u062a\u064a\u0627\u0631 \u0627\u0644\u062c\u0644\u0633\u0629.")}</small>
                                        </div>
                                        <label className="ch-session-booking-field">
                                            <span>{t(lang, "Selected time", "\u0627\u0644\u0645\u0648\u0639\u062f \u0627\u0644\u0645\u062e\u062a\u0627\u0631")}</span>
                                            <div className="ch-session-booking-value" dir="ltr" aria-live="polite">{selectedSessionHours ? `${formatHour(sessionDraft.startTime)} – ${selectedSessionEnd}` : t(lang, "Choose a time", "\u0627\u062e\u062a\u0631 \u0645\u0648\u0639\u062f\u064b\u0627")}</div>
                                        </label>
                                    </div>
                                    {loadingSessionData && <p className="ch-form-note">{t(lang, "Loading hourly availability…", "\u062c\u0627\u0631\u064d \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u0645\u0648\u0627\u0639\u064a\u062f \u0628\u0627\u0644\u0633\u0627\u0639\u0629...")}</p>}
                                    {!loadingSessionData && sessionDraft.date && sessionDraft.courtId && dailySlots.length > 0 && <div className="ch-session-slot-picker">
                                        <div className="ch-session-slot-legend">{["available", "booked", "maintenance", "training", "match"].map((status) => <span key={status}><i className={`ch-slot-dot ch-slot-dot--${status}`} />{t(lang, ({ available: "Available", booked: "Booked", maintenance: "Maintenance", training: "Training", match: "Match" })[status], ({ available: "\u0645\u062a\u0627\u062d", booked: "\u0645\u062d\u062c\u0648\u0632", maintenance: "\u0635\u064a\u0627\u0646\u0629", training: "\u062a\u062f\u0631\u064a\u0628", match: "\u0645\u0628\u0627\u0631\u0627\u0629" })[status])}</span>)}</div>
                                        <div className="ch-session-slot-grid">{dailySlots.map((slot) => {
                                            const selected = sessionDraft.selectedSlots.includes(slot.start_time);
                                            const slotStatus = ["available", "booked", "maintenance", "training", "match", "past"].includes(slot.status) ? slot.status : "unavailable";
                                            const labels = { available: ["Available", "\u0645\u062a\u0627\u062d"], booked: ["Booked", "\u0645\u062d\u062c\u0648\u0632"], maintenance: ["Maintenance", "\u0635\u064a\u0627\u0646\u0629"], training: ["Training", "\u062a\u062f\u0631\u064a\u0628"], match: ["Match", "\u0645\u0628\u0627\u0631\u0627\u0629"], past: ["Past", "\u0627\u0646\u062a\u0647\u0649"], unavailable: ["Unavailable", "\u063a\u064a\u0631 \u0645\u062a\u0627\u062d"] };
                                            const canSelect = slot.status === "available";
                                            return <button key={slot.slot_index} type="button" disabled={!canSelect} aria-pressed={selected} className={`ch-session-slot ch-session-slot--${slotStatus}${selected ? " is-selected" : ""}`} onClick={() => toggleSessionSlot(slot)}><strong>{formatHour(slot.start_time)} – {slot.end_time}</strong><span>{t(lang, labels[slotStatus][0], labels[slotStatus][1])}</span></button>;
                                        })}</div>
                                    </div>}
                                    {sessionDraft.date && sessionDraft.courtId && !loadingSessionData && dailySlots.length === 0 && !sessionError && <p className="ch-form-note">{t(lang, "No hourly slots were returned for this date.", "\u0644\u0645 \u064a\u062a\u0645 \u0625\u0631\u062c\u0627\u0639 \u0645\u0648\u0627\u0639\u064a\u062f \u0644\u0647\u0630\u0627 \u0627\u0644\u062a\u0627\u0631\u064a\u062e.")}</p>}
                                    {selectedSessionHours > 0 && <div className="ch-session-cost-summary">{editingSessionNumber !== null ? <><span>{t(lang, "Previous session cost", "تكلفة الجلسة السابقة")}</span><strong>{fmtMoney(editingSession?.amountPaid || 0)}</strong><span>{t(lang, "New session cost", "تكلفة الجلسة الجديدة")}</span><strong>{fmtMoney(sessionCost)}</strong><span>{rescheduleDelta > 0 ? t(lang, "Additional charge", "مبلغ إضافي") : rescheduleDelta < 0 ? t(lang, "Wallet refund", "مبلغ مسترد للمحفظة") : t(lang, "Wallet adjustment", "تسوية المحفظة")}</span><strong>{rescheduleDelta === 0 ? t(lang, "No change", "بدون تغيير") : fmtMoney(Math.abs(rescheduleDelta))}</strong></> : <><span>{t(lang, "Court booking charge", "تكلفة حجز الملعب")}</span><strong>{fmtMoney(sessionCost)}</strong></>}<span>{t(lang, "Wallet balance", "رصيد المحفظة")}</span><strong>{fmtMoney(walletBalance)}</strong></div>}
                                    {sessionError && <div className="ch-alert ch-alert--error" role="alert">{sessionError}</div>}
                                    <div className="ch-modal-actions"><button type="button" className="ch-btn ch-btn--ghost" onClick={() => { setSessionProgramId(null); setEditingSessionNumber(null); setSessionError(""); }}>{t(lang, "Cancel", "إلغاء")}</button><button className="ch-btn ch-btn--primary" type="submit">{t(lang, editingSessionNumber !== null ? "Save reschedule" : "Book Court & Save Session", editingSessionNumber !== null ? "حفظ الموعد الجديد" : "حجز الملعب وحفظ الجلسة")}</button></div>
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
    const filtered = (trainees || []).filter((t) =>
        (t.name || "").toLowerCase().includes(search.toLowerCase()) ||
        (t.program || "").toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="ch-section">
            <div className="ch-page-header">
                <div>
                    <h2 className="ch-page-title">{t(lang, "My Trainees", "المتدربون لديّ")}</h2>
                    <p className="ch-page-sub">{t(lang, `${(trainees || []).length} members enrolled across your programs.`, `عدد المسجلين في برامجك: ${(trainees || []).length}.`)}</p>
                </div>
            </div>

            <div className="ch-search-wrap">
                <span className="ch-search-ico"><DashboardIcon name="search" /></span>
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
function RatingsSection({ ratings, lang, onRefresh, refreshing, error }) {
    const list = ratings || [];
    const avg = list.length
        ? list.reduce((sum, rating) => sum + (Number(rating.score) || 0), 0) / list.length
        : 0;
    return (
        <div className="ch-section">
            <div className="ch-page-header">
                <div>
                    <h2 className="ch-page-title">{t(lang, "My Ratings", "تقييماتي")}</h2>
                    <p className="ch-page-sub">{t(lang, "Feedback from members who completed your programs.", "آراء المتدربين الذين أكملوا برامجك.")}</p>
                </div>
                <button
                    className="ch-btn ch-btn--ghost ch-btn--sm"
                    type="button"
                    onClick={onRefresh}
                    disabled={refreshing}
                >
                    {refreshing
                        ? t(lang, "Refreshing...", "جارٍ التحديث...")
                        : t(lang, "Refresh", "تحديث")}
                </button>
            </div>

            {error && <div className="ch-alert ch-alert--error" role="alert">{error}</div>}
            <div className="ch-rating-hero">
                <div className="ch-rating-score">{list.length ? avg.toFixed(1) : "—"}</div>
                <div className="ch-rating-detail">
                    <RatingStars value={avg} className="ch-rating-stars" />
                    <p className="ch-rating-count">{t(lang, `${list.length} reviews total`, `إجمالي التقييمات: ${list.length}`)}</p>
                </div>
            </div>

            <div className="ch-reviews-list">
                {list.map((r, i) => (
                    <div key={r.id || i} className="ch-review-card" style={{ animationDelay: `${i * 0.06}s` }}>
                        <div className="ch-review-top">
                            <div className="ch-review-avatar">{(r.member || "M")[0]}</div>
                            <div className="ch-review-info">
                                <p className="ch-review-name">{r.member}</p>
                                <p className="ch-review-prog">{r.program}</p>
                            </div>
                            <div className="ch-review-meta">
                                <RatingStars value={r.score} className="ch-review-stars" />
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
    const [amount, setAmount]   = useState("");
    const [topUpAmount, setTopUpAmount] = useState("");
    const [savingTopUp, setSavingTopUp] = useState(false);
    const [topUpSuccess, setTopUpSuccess] = useState("");
    const [topUpError, setTopUpError] = useState("");
    const topUpSuccessTimer = useRef(null);
    const [success, setSuccess] = useState("");
    const [error, setError]     = useState("");
    const sortedActivity = [...(activity || [])].sort((a, b) => new Date(b.date) - new Date(a.date));

    useEffect(() => () => clearTimeout(topUpSuccessTimer.current), []);

    const handleTopUp = async (e) => {
        e.preventDefault();
        const val = Number(topUpAmount);
        if (!Number.isFinite(val) || val <= 0 || Math.abs(val * 100 - Math.round(val * 100)) > 1e-7) {
            setTopUpError(t(lang, "Enter an amount greater than zero, with up to two decimal places.", "أدخل مبلغًا أكبر من صفر وبحد أقصى منزلتين عشريتين."));
            setTopUpSuccess("");
            return;
        }
        setSavingTopUp(true);
        setTopUpError("");
        clearTimeout(topUpSuccessTimer.current);
        setTopUpSuccess("");
        try {
            const tx = await topUpCoachWallet(val);
            setBalance(typeof tx?.newBalance === "number" ? tx.newBalance : Math.round((balance + val) * 100) / 100);
            setActivity((prev) => [tx, ...prev]);
            setTopUpAmount("");
            setTopUpSuccess(t(lang, `${fmtMoney(val)} was added to your wallet.`, `تمت إضافة ${fmtMoney(val)} إلى محفظتك.`));
            topUpSuccessTimer.current = setTimeout(() => setTopUpSuccess(""), 10000);
        } catch (err) {
            const message = err.status === 404 && err.code === "NOT_FOUND"
                ? t(lang, "The wallet top-up route is missing on the backend. Restart the backend server and try again.", "\u0645\u0633\u0627\u0631 \u0634\u062d\u0646 \u0627\u0644\u0645\u062d\u0641\u0638\u0629 \u063a\u064a\u0631 \u0645\u0648\u062c\u0648\u062f \u0641\u064a \u0627\u0644\u062e\u0627\u062f\u0645. \u0623\u0639\u062f \u062a\u0634\u063a\u064a\u0644 \u0627\u0644\u062e\u0627\u062f\u0645 \u062b\u0645 \u062d\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649.")
                : err.code === "INVALID_AMOUNT"
                    ? t(lang, "Enter an amount greater than zero, with up to two decimal places.", "\u0623\u062f\u062e\u0644 \u0645\u0628\u0644\u063a\u064b\u0627 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0635\u0641\u0631 \u0648\u0628\u062d\u062f \u0623\u0642\u0635\u0649 \u0645\u0646\u0632\u0644\u062a\u064a\u0646 \u0639\u0634\u0631\u064a\u062a\u064a\u0646.")
                    : err.message || t(lang, "Wallet top-up failed.", "\u062a\u0639\u0630\u0631 \u0634\u062d\u0646 \u0627\u0644\u0645\u062d\u0641\u0638\u0629.");
            setTopUpError(message);
        } finally {
            setSavingTopUp(false);
        }
    };

    const handleWithdraw = async (e) => {
        e.preventDefault();
        const val = Number(amount);
        if (!Number.isFinite(val) || val <= 0 || Math.abs(val * 100 - Math.round(val * 100)) > 1e-7) {
            setError(t(lang, "Enter an amount greater than zero with no more than two decimal places.", "أدخل مبلغاً أكبر من صفر وبحد أقصى منزلتين عشريتين."));
            return;
        }
        if (val > balance) {
            setError(t(lang, "Cannot withdraw an amount greater than available balance.", "لا يمكن سحب مبلغ أكبر من الرصيد المتاح."));
            return;
        }

        try {
            const tx = await requestCoachWithdrawal(val);
            const newBal = typeof tx?.newBalance === "number" ? tx.newBalance : Math.max(0, Math.round((balance - val) * 100) / 100);
            setBalance(newBal);
            setActivity((prev) => [tx, ...prev]);
            setAmount("");
            setError("");
            setSuccess(t(lang, `Withdrawal request for ${fmtMoney(val)} was recorded.`, `تم تسجيل طلب سحب بقيمة ${fmtMoney(val)}.`));
            setTimeout(() => setSuccess(""), 4000);
        } catch (err) {
            if (err.code === 'INSUFFICIENT_BALANCE') {
                setError(t(lang, "Cannot withdraw an amount greater than available balance.", "لا يمكن سحب مبلغ أكبر من الرصيد المتاح."));
            } else {
                setError(err.message || t(lang, "Withdrawal failed.", "فشلت عملية السحب."));
            }
        }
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
                <form className="ch-wallet-withdraw" onSubmit={handleTopUp}>
                    <h3 className="ch-card-title" style={{ margin: 0 }}>{t(lang, "Add money to wallet", "إضافة أموال إلى المحفظة")}</h3>
                    {topUpSuccess && <div className="ch-alert ch-alert--success" role="status"><span><DashboardIcon name="check" /></span> {topUpSuccess}</div>}
                    {topUpError && <div className="ch-alert ch-alert--error" role="alert"><span><DashboardIcon name="close" /></span> {topUpError}</div>}
                    <div className="ch-withdraw-row">
                        <label className="ch-wallet-input-wrap"><span>{t(lang, "Amount (EGP)", "المبلغ (ج.م)")}</span><input className="ch-input" type="number" min="0.01" step="0.01" required disabled={savingTopUp} placeholder="0.00" dir="ltr" value={topUpAmount} onChange={(e) => { setTopUpAmount(e.target.value); setTopUpError(""); setTopUpSuccess(""); }} /></label>
                        <button className="ch-btn ch-btn--primary" type="submit" disabled={savingTopUp}>{savingTopUp ? t(lang, "Adding…", "\u062c\u0627\u0631\u064d \u0627\u0644\u0625\u0636\u0627\u0641\u0629…") : t(lang, "Add money", "\u0625\u0636\u0627\u0641\u0629 \u0623\u0645\u0648\u0627\u0644")}</button>
                    </div>
                    <p className="ch-wallet-hint">{t(lang, "Money is added directly to your ClubHub wallet balance.", "تُضاف الأموال مباشرة إلى رصيد محفظتك في كلوب هب.")}</p>
                </form>
                <form className="ch-wallet-withdraw" onSubmit={handleWithdraw}>
                    {success && <div className="ch-alert ch-alert--success"><span><DashboardIcon name="check" /></span> {success}</div>}
                    {error   && <div className="ch-alert ch-alert--error"><span><DashboardIcon name="close" /></span> {error}</div>}
                    <div className="ch-withdraw-row">
                        <label className="ch-wallet-input-wrap"><span>{t(lang, "Withdrawal amount (EGP)", "مبلغ السحب (ج.م)")}</span><input className="ch-input" type="number" min="0.01" max={balance} step="0.01" required
                            placeholder="0.00" dir="ltr"
                            value={amount} onChange={(e) => { setAmount(e.target.value); setError(""); }} />
                        </label>
                        <button className="ch-btn ch-btn--ghost ch-wallet-max" type="button" disabled={balance <= 0} onClick={() => { setAmount(balance.toFixed(2)); setError(""); }}>{t(lang, "Use full balance", "استخدام كامل الرصيد")}</button>
                        <button className="ch-btn ch-btn--primary" type="submit" disabled={balance <= 0}>{t(lang, "Request withdrawal", "طلب سحب")}</button>
                    </div>
                    <p className="ch-wallet-hint">{t(lang, "Available to request:", "المتاح للسحب:")} <strong dir="ltr">{fmtMoney(balance)}</strong>.</p>
                </form>

            </div>

            <h3 className="ch-card-title" style={{ marginTop: "28px" }}>{t(lang, "Wallet Activity", "حركة المحفظة")}</h3>
            <div className="ch-table-wrap">
                <table className="ch-table">
                    <thead>
                        <tr><th>{t(lang, "Activity", "العملية")}</th><th>{t(lang, "Details", "التفاصيل")}</th><th>{t(lang, "Amount", "المبلغ")}</th><th>{t(lang, "Date", "التاريخ")}</th></tr>
                    </thead>
                    <tbody>
                        {sortedActivity.length === 0 ? <tr><td className="ch-td-muted" colSpan="4">{t(lang, "No wallet activity yet.", "لا توجد عمليات في المحفظة حتى الآن.")}</td></tr> : sortedActivity.map((item) => (
                            <tr key={item.id}>
                                <td><span className={`ch-activity-type ${item.type === "earning" || item.type === "topup" || item.type === "booking_refund" ? "ch-activity-type--credit" : "ch-activity-type--debit"}`}>{item.type === "earning" ? t(lang, "Earning", "إيداع أرباح") : item.type === "topup" ? t(lang, "Top-up", "شحن") : item.type === "booking_refund" ? t(lang, "Refund", "استرداد") : t(lang, "Withdrawal", "سحب")}</span></td>
                                <td>{walletTransactionText(item.type, item.description, lang)}</td>
                                <td><span className={`ch-td-money ${item.type === "earning" || item.type === "topup" || item.type === "booking_refund" ? "ch-amount-credit" : "ch-amount-debit"}`} dir="ltr">{item.type === "earning" || item.type === "topup" || item.type === "booking_refund" ? "+" : "−"}{fmtMoney(item.amount)}</span></td>
                                <td className="ch-td-muted">{fmtDate(item.date, lang)}</td>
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
        bio: profile.bio || "",
        days: [...(profile.availability?.days || WEEKDAYS.slice(0, 5))],
        startTime: profile.availability?.startTime || "09:00",
        endTime: profile.availability?.endTime || "17:00",
    }));
    const [error, setError] = useState("");
    const [saved, setSaved] = useState(false);

    const toggleDay = (day) => setDraft((prev) => ({
        ...prev,
        days: prev.days.includes(day) ? prev.days.filter((item) => item !== day) : [...prev.days, day],
    }));

    const handleSave = async (event) => {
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

        try {
            const updated = await updateCoachProfile({
                bio: draft.bio.trim(),
                days: WEEKDAYS.filter((day) => draft.days.includes(day)),
                startTime: draft.startTime,
                endTime: draft.endTime,
            });
            if (updated) {
                setProfile(updated);
            }
            setSaved(true);
            setTimeout(() => setSaved(false), 3500);
        } catch (err) {
            setError(err.message || "Failed to save profile.");
        }
    };

    return <div className="ch-section">
        <div className="ch-page-header"><div>
            <h2 className="ch-page-title">{t(lang, "Coach Profile", "الملف الشخصي للمدرب")}</h2>
            <p className="ch-page-sub">{t(lang, "Keep your introduction and weekly availability up to date.", "حدّث نبذتك ومواعيد تفرغك الأسبوعية.")}</p>
        </div></div>
        <form className="ch-profile-form" onSubmit={handleSave}>
            <div className="ch-profile-identity"><div className="ch-coach-avatar">{(coachName || "C").split(" ").map((word) => word[0]).slice(0, 2).join("").toUpperCase()}</div><div><strong>{coachName}</strong><p>{lang === "ar" ? `${SPORT_LABELS_AR[profile.sport] || profile.sport || "التنس"} · مدرب` : `${profile.sport || "Tennis"} Coach`}</p></div></div>
            <div className="ch-form-group"><label htmlFor="coach-bio">{t(lang, "About me", "نبذة عني")}</label><textarea id="coach-bio" className="ch-input ch-textarea" rows="4" maxLength="500" value={draft.bio} onChange={(event) => setDraft((prev) => ({ ...prev, bio: event.target.value }))} placeholder={t(lang, "Describe your coaching experience and approach.", "اكتب عن خبرتك وأسلوبك في التدريب.")} required /><span className="ch-field-hint">{draft.bio.length}/500</span></div>
            <fieldset className="ch-availability-fieldset"><legend>{t(lang, "Weekly availability", "التفرغ الأسبوعي")}</legend>
                <div className="ch-weekday-grid">{WEEKDAYS.map((day, index) => <label className="ch-weekday-option" key={day}><input type="checkbox" checked={draft.days.includes(day)} onChange={() => toggleDay(day)} /><span>{lang === "ar" ? WEEKDAYS_AR[index] : day}</span></label>)}</div>
                <div className="ch-form-row ch-availability-times"><div className="ch-form-group"><label htmlFor="availability-start">{t(lang, "Available from", "متاح من")}</label><input id="availability-start" className="ch-input" type="time" value={draft.startTime} onChange={(event) => setDraft((prev) => ({ ...prev, startTime: event.target.value }))} required /></div><div className="ch-form-group"><label htmlFor="availability-end">{t(lang, "Available until", "متاح حتى")}</label><input id="availability-end" className="ch-input" type="time" value={draft.endTime} onChange={(event) => setDraft((prev) => ({ ...prev, endTime: event.target.value }))} required /></div></div>
            </fieldset>
            {error && <div className="ch-alert ch-alert--error" role="alert">{error}</div>}
            {saved && <div className="ch-alert ch-alert--success" role="status">{t(lang, "Profile updated successfully.", "تم تحديث الملف الشخصي بنجاح.")}</div>}
            <div className="ch-profile-actions"><button className="ch-btn ch-btn--primary" type="submit">{t(lang, "Save Profile", "حفظ الملف الشخصي")}</button></div>
        </form>
    </div>;
}

/* ─── Section: Notifications ──────────────────────────────────── */
function NotificationsSection({ notifications, setNotifications, lang }) {
    const markAll = async () => { await markAllCoachNotificationsRead(); setNotifications((rows) => rows.map((item) => ({ ...item, read: true }))); };
    const markOne = async (id) => { await markCoachNotificationRead(id); setNotifications((rows) => rows.map((item) => item.id === id ? { ...item, read: true } : item)); };
    const titleFor = (type) => {
        if (type === "program") return t(lang, "Program update", "تحديث البرنامج");
        if (type === "training") return t(lang, "Training", "التدريب");
        if (type === "wallet") return t(lang, "Wallet", "المحفظة");
        return t(lang, "ClubHub update", "تحديث من ClubHub");
    };
    return <div className="ch-section ch-section--notifications"><SharedNotificationCenter lang={lang} items={(notifications || []).map((item) => ({ id: item.id, title: titleFor(item.type), body: lang === "ar" ? item.messageAr || item.message : item.message, date: item.sentAt, read: item.read }))} onRead={markOne} onReadAll={markAll} /></div>;
}
/* ═══ MAIN COACH DASHBOARD ══════════════════════════════════════ */
export default function CoachDashboard({ user, onLogout, lang, onToggleLang, darkMode, onToggleDark, onUserUpdated }) {
    const [activeSection, setActiveSection] = useState("dashboard");
    const [isLoading, setIsLoading] = useState(true);
    const [profile, setProfile] = useState(() => ({
        firstName: user?.firstName || "Ahmed",
        lastName: user?.lastName || "Khaled",
        username: user?.username || "coach",
        email: user?.email || "coach@clubhub.com",
        bio: "Certified professional tennis coach at ClubHub.",
        sport: user?.sport || "Tennis",
        availability: {
            days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"],
            startTime: "09:00",
            endTime: "17:00",
        },
        walletBalance: 0,
        totalEarnings: 0,
        totalTrainees: 0,
        averageRating: 0,
        ratingCount: 0,
    }));
    const [programs, setPrograms] = useState([]);
    const [trainees, setTrainees] = useState([]);
    const [ratings, setRatings] = useState([]);
    const [ratingsRefreshing, setRatingsRefreshing] = useState(false);
    const [ratingsError, setRatingsError] = useState("");
    const [walletBalance, setWalletBalance] = useState(0);
    const [walletActivity, setWalletActivity] = useState([]);
    const [notifications, setNotifications] = useState([]);
    const [attendance, setAttendance] = useState({});
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [refreshingDashboard, setRefreshingDashboard] = useState(false);
    const [sectionRefreshKey, setSectionRefreshKey] = useState(0);
    const mainRef = useRef(null);

    // Load Live Database Data on Mount
    useEffect(() => {
        let mounted = true;
        async function loadDashboardData() {
            setIsLoading(true);
            try {
                const [prof, progs, traineelist, revs, wal, notifs] = await Promise.allSettled([
                    fetchCoachProfile(),
                    fetchCoachPrograms(),
                    fetchCoachTrainees(),
                    fetchCoachRatings(),
                    fetchCoachWallet(),
                    fetchCoachNotifications(),
                ]);

                if (!mounted) return;

                if (prof.status === "fulfilled" && prof.value) {
                    setProfile(prof.value);
                    if (typeof prof.value.walletBalance === "number") {
                        setWalletBalance(prof.value.walletBalance);
                    }
                }
                if (progs.status === "fulfilled" && Array.isArray(progs.value)) {
                    setPrograms(progs.value);
                    const initialAttendance = {};
                    for (const p of progs.value) {
                        if (p.attendance) {
                            Object.assign(initialAttendance, p.attendance);
                        }
                    }
                    setAttendance((prev) => ({ ...initialAttendance, ...prev }));
                }
                if (traineelist.status === "fulfilled" && Array.isArray(traineelist.value)) {
                    setTrainees(traineelist.value);
                }
                if (revs.status === "fulfilled" && Array.isArray(revs.value)) {
                    setRatings(revs.value);
                }
                if (wal.status === "fulfilled" && wal.value) {
                    if (typeof wal.value.balance === "number") setWalletBalance(wal.value.balance);
                    if (Array.isArray(wal.value.activity)) setWalletActivity(wal.value.activity);
                }
                if (notifs.status === "fulfilled" && Array.isArray(notifs.value)) {
                    setNotifications(notifs.value);
                }
            } catch (err) {
                console.error("Error loading coach dashboard:", err);
            } finally {
                if (mounted) setIsLoading(false);
            }
        }
        loadDashboardData();
        return () => { mounted = false; };
    }, []);

    const refreshCoachRatings = async () => {
        setRatingsRefreshing(true);
        setRatingsError("");
        try {
            const latestRatings = await fetchCoachRatings();
            setRatings(latestRatings);
            const averageRating = latestRatings.length
                ? latestRatings.reduce((sum, rating) => sum + (Number(rating.score) || 0), 0) / latestRatings.length
                : 0;
            setProfile((current) => ({
                ...current,
                averageRating,
                ratingCount: latestRatings.length,
            }));
        } catch (error) {
            console.error("Error refreshing coach ratings:", error);
            setRatingsError(error.message || t(lang, "Could not refresh ratings.", "تعذر تحديث التقييمات."));
        } finally {
            setRatingsRefreshing(false);
        }
    };

    const refreshDashboard = async () => {
        setRefreshingDashboard(true);
        try {
            const [prof, progs, traineeList, latestRatings, wallet, latestNotifications] = await Promise.allSettled([
                fetchCoachProfile(), fetchCoachPrograms(), fetchCoachTrainees(), fetchCoachRatings(), fetchCoachWallet(), fetchCoachNotifications(),
            ]);
            if (prof.status === "fulfilled" && prof.value) setProfile(prof.value);
            if (progs.status === "fulfilled" && Array.isArray(progs.value)) setPrograms(progs.value);
            if (traineeList.status === "fulfilled" && Array.isArray(traineeList.value)) setTrainees(traineeList.value);
            if (latestRatings.status === "fulfilled" && Array.isArray(latestRatings.value)) setRatings(latestRatings.value);
            if (wallet.status === "fulfilled" && wallet.value) {
                setWalletBalance(Number(wallet.value.balance || 0));
                setWalletActivity(wallet.value.activity || []);
            }
            if (latestNotifications.status === "fulfilled" && Array.isArray(latestNotifications.value)) setNotifications(latestNotifications.value);
            setSectionRefreshKey((key) => key + 1);
        } finally {
            setRefreshingDashboard(false);
        }
    };

    const totalEarnings = (walletActivity || []).filter((item) => item.type === "earning").reduce((sum, item) => sum + item.amount, 0);
    const unreadCount = (notifications || []).filter((n) => !n.read).length;
    const isRtl = lang === "ar";
    const coachSport = profile.sport || user?.sport || "Tennis";

    useEffect(() => {
        mainRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    }, [activeSection]);

    const nav = [
        { id: "dashboard",     icon: <DashboardIcon name="overview" />, label: lang === "ar" ? "نظرة عامة"   : "Overview"       },
        { id: "programs",      icon: <DashboardIcon name="programs" />,  label: lang === "ar" ? "البرامج"       : "Programs"       },
        { id: "trainees",      icon: <DashboardIcon name="trainees" />,  label: lang === "ar" ? "المتدربون"    : "Trainees"       },
        { id: "ratings",       icon: <DashboardIcon name="ratings" />,   label: lang === "ar" ? "التقييمات"    : "Ratings"        },
        { id: "profile",       icon: <DashboardIcon name="profile" />,   label: lang === "ar" ? "الملف الشخصي" : "Profile"        },
        { id: "wallet",        icon: <DashboardIcon name="wallet" />,    label: lang === "ar" ? "المحفظة"      : "Wallet"         },
        { id: "notifications", icon: <DashboardIcon name="notifications" />,      label: lang === "ar" ? "الإشعارات"   : "Notifications", badge: unreadCount },
    ];

    const displayName = profile.firstName && profile.lastName
        ? `${profile.firstName} ${profile.lastName}`
        : user?.name || "Ahmed Khaled";

    const renderSection = () => {
        switch (activeSection) {
            case "dashboard":     return <DashboardSection coach={{ ...profile, walletBalance }} programs={programs} lang={lang} totalEarnings={totalEarnings} onNavigate={setActiveSection} />;
            case "programs":      return <ProgramsSection programs={programs} setPrograms={setPrograms} setNotifications={setNotifications} attendance={attendance} setAttendance={setAttendance} coachSport={coachSport} walletBalance={walletBalance} setWalletBalance={setWalletBalance} setWalletActivity={setWalletActivity} lang={lang} trainees={trainees} />;
            case "trainees":      return <TraineesSection trainees={trainees} lang={lang} />;
            case "ratings":       return <RatingsSection ratings={ratings} lang={lang} onRefresh={refreshCoachRatings} refreshing={ratingsRefreshing} error={ratingsError} />;
            case "profile":       return <ProfileSection profile={profile} setProfile={setProfile} coachName={displayName} lang={lang} />;
            case "wallet":        return <WalletSection balance={walletBalance} setBalance={setWalletBalance} activity={walletActivity} setActivity={setWalletActivity} lang={lang} />;
            case "notifications": return <NotificationsSection notifications={notifications} setNotifications={setNotifications} lang={lang} />;
            default: return null;
        }
    };

    return (
        <div className="ch-layout dashboard-shell" dir={isRtl ? "rtl" : "ltr"}>
            <AnimatedBackground />

            {/* ── Sidebar ── */}
            <DashboardSidebar
                role="coach" roleLabel={t(lang, "Coach", "مدرب")} displayName={displayName}
                items={nav} activeId={activeSection} open={sidebarOpen} lang={lang}
                onNavigate={setActiveSection} onToggleLang={onToggleLang} darkMode={darkMode}
                onToggleDark={onToggleDark} onLogout={onLogout} onClose={() => setSidebarOpen(false)}
                onUserUpdated={(updated) => { setProfile((current) => ({ ...current, ...updated })); onUserUpdated?.(updated); }}
            />

            {/* ── Mobile top bar ── */}
            <header className="ch-topbar">
                <button className="ch-topbar-btn" aria-label="Open menu" onClick={() => setSidebarOpen((p) => !p)}>
                    <DashboardIcon name="menu" />
                </button>
                <div className="ch-topbar-brand">
                    <img src={logo} alt="ClubHub" className="ch-brand-logo" />
                    <span className="ch-brand-name">ClubHub</span>
                </div>
                <div className="ch-topbar-actions">
                    <button className="ch-topbar-btn" onClick={onToggleLang} title="Toggle language">
                        <DashboardIcon name="globe" />
                    </button>
                    <button className="ch-topbar-btn" onClick={onToggleDark} title="Toggle theme">
                        {darkMode ? <DashboardIcon name="sun" /> : <DashboardIcon name="moon" />}
                    </button>
                    {unreadCount > 0 && (
                        <button className="ch-topbar-btn ch-topbar-notif" onClick={() => setActiveSection("notifications")}>
                            <DashboardIcon name="notifications" />
                            <span className="ch-topbar-badge">{unreadCount}</span>
                        </button>
                    )}
                </div>
            </header>

            {/* ── Main content ── */}
            <main className="ch-main" ref={mainRef}>
                <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
                    <button className="ch-btn ch-btn--ghost ch-btn--sm" onClick={refreshDashboard} disabled={refreshingDashboard}>
                        <DashboardIcon name="refresh" /> {refreshingDashboard ? t(lang, "Refreshing…", "جارٍ التحديث…") : t(lang, "Refresh", "تحديث")}
                    </button>
                </div>
                {isLoading && (
                    <div className="ch-loading-bar" style={{ padding: "10px", textAlign: "center", color: "#64748b", fontSize: "14px" }}>
                        {t(lang, "Loading live data from ClubHub database…", "جاري تحميل البيانات الحية من قاعدة البيانات…")}
                    </div>
                )}
                <div key={sectionRefreshKey}>{renderSection()}</div>
            </main>
        </div>
    );
}
