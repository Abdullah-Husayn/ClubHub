import { useState, useEffect, useCallback } from "react";
import logo from "../../assets/logo.svg";
import AnimatedBackground from "../../components/AnimatedBackground";
import {
    createReferee,
    createTournament,
    fetchCourts,
    fetchReferees,
    fetchSports,
    fetchTournamentDetail,
    fetchTournaments,
    recordMatchResult,
    scheduleMatch,
    updateReferee,
    updateTournamentStatus,
} from "../../services/tournamentApi";
import "../../styles/coach.css";

const money = (n) =>
    `EGP ${Number(n || 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const fmtDate = (d, lang) => {
    if (!d) return "—";
    const iso = String(d).slice(0, 10);
    return new Date(`${iso}T12:00:00`).toLocaleDateString(
        lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB",
        { day: "2-digit", month: "short", year: "numeric" },
    );
};

const localToday = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
};

export default function AdminDashboard({
    user,
    onLogout,
    lang,
    onToggleLang,
    darkMode,
    onToggleDark,
}) {
    const say = (en, ar) => (lang === "ar" ? ar : en);
    const isRtl = lang === "ar";
    const displayName = user?.name || "Club Admin";

    const [tab, setTab] = useState("tournaments"); // "tournaments" | "referees"
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState(null);

    const [sports, setSports] = useState([]);
    const [courts, setCourts] = useState([]);
    const [tournaments, setTournaments] = useState([]);
    const [selectedTournament, setSelectedTournament] = useState(null);
    const [referees, setReferees] = useState([]);
    const [refereeSportFilter, setRefereeSportFilter] = useState("");

    // Create Tournament form
    const [tForm, setTForm] = useState({
        sportId: "",
        name: "",
        startDate: localToday(),
        endDate: localToday(),
        format: "Single Elimination",
        entryFee: "100",
        maxTeams: "8",
        prize: "1000",
    });

    // Status update form
    const [statusForm, setStatusForm] = useState({ status: "upcoming", winnerTeamId: "" });

    // Schedule Match form
    const [mForm, setMForm] = useState({
        team1Id: "",
        team2Id: "",
        courtId: "",
        refereeId: "",
        round: "Quarter-Final",
        matchDate: localToday(),
        startTime: "16:00",
        endTime: "17:00",
    });

    // Record Match Result modal
    const [editingMatch, setEditingMatch] = useState(null);
    const [resultForm, setResultForm] = useState({
        result: "",
        winnerTeamId: "",
        status: "completed",
    });

    // Create / Edit Referee form
    const [rForm, setRForm] = useState({
        firstName: "",
        lastName: "",
        phone: "",
        salary: "2500",
        sportId: "",
        isAvailable: true,
    });
    const [editingReferee, setEditingReferee] = useState(null);
    const [confirmCancelTournament, setConfirmCancelTournament] = useState(null);

    const loadAll = useCallback(async () => {
        setLoading(true);
        try {
            const [sp, ct, tr, rf] = await Promise.all([
                fetchSports(),
                fetchCourts(),
                fetchTournaments(),
                fetchReferees(),
            ]);
            setSports(sp);
            setCourts(ct);
            setTournaments(tr);
            setReferees(rf);
            if (sp.length && !tForm.sportId) {
                setTForm((p) => ({ ...p, sportId: String(sp[0].sport_id) }));
            }
            if (sp.length && !rForm.sportId) {
                setRForm((p) => ({ ...p, sportId: String(sp[0].sport_id) }));
            }
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    const openTournament = async (tournamentId) => {
        setFeedback(null);
        setBusy(true);
        try {
            const detail = await fetchTournamentDetail(tournamentId);
            setSelectedTournament(detail);
            setStatusForm({
                status: detail.status,
                winnerTeamId: detail.winner_team_id ? String(detail.winner_team_id) : "",
            });
            const sportCourts = courts.filter((c) => c.sport_id === detail.sport_id && c.status === "available");
            setMForm({
                team1Id: detail.teams?.[0] ? String(detail.teams[0].team_id) : "",
                team2Id: detail.teams?.[1] ? String(detail.teams[1].team_id) : "",
                courtId: sportCourts[0] ? String(sportCourts[0].court_id) : "",
                refereeId: "",
                round: "Round 1",
                matchDate: String(detail.start_date).slice(0, 10),
                startTime: "16:00",
                endTime: "17:00",
            });
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateTournament = async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            const created = await createTournament({
                sportId: Number(tForm.sportId),
                name: tForm.name.trim(),
                startDate: tForm.startDate,
                endDate: tForm.endDate,
                format: tForm.format,
                entryFee: Number(tForm.entryFee),
                maxTeams: Number(tForm.maxTeams),
                prize: Number(tForm.prize),
            });
            setFeedback({
                type: "success",
                text: say(`Tournament "${created.name}" created.`, `تم إنشاء بطولة "${created.name}".`),
            });
            setTForm((p) => ({ ...p, name: "" }));
            await loadAll();
            await openTournament(created.tournament_id);
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleUpdateTournamentStatus = async (e) => {
        e.preventDefault();
        if (!selectedTournament || busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            await updateTournamentStatus(selectedTournament.tournament_id, {
                status: selectedTournament.status,
                winnerTeamId: statusForm.winnerTeamId ? Number(statusForm.winnerTeamId) : null,
            });
            setFeedback({
                type: "success",
                text: say("Tournament winner updated.", "تم تحديث الفريق الفائز."),
            });
            await loadAll();
            await openTournament(selectedTournament.tournament_id);
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleConfirmCancelTournament = async () => {
        if (!confirmCancelTournament || busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            await updateTournamentStatus(confirmCancelTournament.tournament_id, {
                status: "cancelled",
                winnerTeamId: null,
            });
            setConfirmCancelTournament(null);
            setFeedback({
                type: "success",
                text: say("Tournament cancelled.", "تم إلغاء البطولة."),
            });
            await loadAll();
            await openTournament(confirmCancelTournament.tournament_id);
        } catch (err) {
            setConfirmCancelTournament(null);
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleScheduleMatch = async (e) => {
        e.preventDefault();
        if (!selectedTournament || busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            const match = await scheduleMatch(selectedTournament.tournament_id, {
                courtId: Number(mForm.courtId),
                team1Id: Number(mForm.team1Id),
                team2Id: Number(mForm.team2Id),
                round: mForm.round.trim(),
                matchDate: mForm.matchDate,
                startTime: mForm.startTime,
                endTime: mForm.endTime,
                refereeId: mForm.refereeId ? Number(mForm.refereeId) : null,
            });
            setFeedback({
                type: "success",
                text: say(
                    `Match scheduled (${match.team1_name} vs ${match.team2_name}) with referee ${match.referee_name}.`,
                    `تمت جدولة المباراة (${match.team1_name} ضد ${match.team2_name}) مع الحكم ${match.referee_name}.`,
                ),
            });
            await loadAll();
            await openTournament(selectedTournament.tournament_id);
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleRecordResult = async (e) => {
        e.preventDefault();
        if (!editingMatch || busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            await recordMatchResult(editingMatch.match_id, {
                result: resultForm.result.trim() || null,
                winnerTeamId: resultForm.winnerTeamId ? Number(resultForm.winnerTeamId) : null,
                status: resultForm.status,
            });
            setEditingMatch(null);
            setFeedback({
                type: "success",
                text: say("Match result saved.", "تم حفظ نتيجة المباراة."),
            });
            await openTournament(selectedTournament.tournament_id);
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateReferee = async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            const created = await createReferee({
                firstName: rForm.firstName.trim(),
                lastName: rForm.lastName.trim(),
                phone: rForm.phone.trim(),
                salary: Number(rForm.salary),
                sportId: Number(rForm.sportId),
                isAvailable: rForm.isAvailable,
            });
            setFeedback({
                type: "success",
                text: say(`Referee "${created.full_name}" added.`, `تمت إضافة الحكم "${created.full_name}".`),
            });
            setRForm((p) => ({ ...p, firstName: "", lastName: "", phone: "" }));
            setReferees(await fetchReferees());
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleToggleRefereeAvailability = async (ref) => {
        if (busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            await updateReferee(ref.referee_id, { isAvailable: !ref.is_available });
            setReferees(await fetchReferees());
            setFeedback({
                type: "success",
                text: say(
                    `${ref.full_name} is now ${!ref.is_available ? "available" : "unavailable"}.`,
                    `أصبح ${ref.full_name} الآن ${!ref.is_available ? "متاحاً" : "غير متاح"}.`,
                ),
            });
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleSaveRefereeEdit = async (e) => {
        e.preventDefault();
        if (!editingReferee || busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            await updateReferee(editingReferee.referee_id, {
                firstName: editingReferee.first_name,
                lastName: editingReferee.last_name,
                phone: editingReferee.phone,
                salary: Number(editingReferee.salary),
                sportId: Number(editingReferee.sport_id),
                isAvailable: Boolean(editingReferee.is_available),
            });
            setEditingReferee(null);
            setReferees(await fetchReferees());
            setFeedback({ type: "success", text: say("Referee updated.", "تم تحديث بيانات الحكم.") });
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const badgeClass = (status) => {
        if (status === "completed" || status === "available") return "badge--green";
        if (status === "upcoming" || status === "scheduled") return "badge--blue";
        if (status === "in_progress") return "badge--amber";
        if (status === "cancelled" || status === "unavailable") return "badge--red";
        return "badge--gray";
    };

    const sportCourtsForTournament = selectedTournament
        ? courts.filter((c) => c.sport_id === selectedTournament.sport_id && c.status === "available")
        : [];
    const sportRefereesForTournament = selectedTournament
        ? referees.filter((r) => r.sport_id === selectedTournament.sport_id && r.is_available)
        : [];
    const filteredReferees = refereeSportFilter
        ? referees.filter((r) => String(r.sport_id) === String(refereeSportFilter))
        : referees;

    return (
        <div className="ch-layout" dir={isRtl ? "rtl" : "ltr"}>
            <AnimatedBackground />
            {sidebarOpen && <div className="ch-overlay" onClick={() => setSidebarOpen(false)} />}

            <aside className={`ch-sidebar ${sidebarOpen ? "ch-sidebar--open" : ""}`}>
                <div className="ch-sidebar-brand">
                    <img src={logo} alt="" className="ch-brand-logo" />
                    <span className="ch-brand-name">ClubHub Admin</span>
                </div>

                <div className="ch-sidebar-profile">
                    <div className="ch-avatar">
                        {displayName
                            .split(" ")
                            .map((p) => p[0])
                            .slice(0, 2)
                            .join("")
                            .toUpperCase()}
                    </div>
                    <div className="ch-profile-info">
                        <div className="ch-profile-name">{displayName}</div>
                        <div className="ch-profile-role">{say("Administrator", "مشرف النادي")}</div>
                    </div>
                </div>

                <nav className="ch-nav">
                    <button
                        type="button"
                        className={`ch-nav-item ${tab === "tournaments" ? "ch-nav-item--active" : ""}`}
                        onClick={() => { setTab("tournaments"); setSidebarOpen(false); }}
                    >
                        <span>🏆</span>
                        <span>{say("Tournaments & Matches", "البطولات والمباريات")}</span>
                    </button>
                    <button
                        type="button"
                        className={`ch-nav-item ${tab === "referees" ? "ch-nav-item--active" : ""}`}
                        onClick={() => { setTab("referees"); setSidebarOpen(false); }}
                    >
                        <span>🟨</span>
                        <span>{say("Referees", "الحكام")}</span>
                    </button>
                </nav>

                <div className="ch-sidebar-footer">
                    <div className="ch-footer-controls">
                        <button type="button" className="ch-ctrl-btn" onClick={onToggleLang}>
                            {lang === "en" ? "العربية" : "English"}
                        </button>
                        <button type="button" className="ch-ctrl-btn" onClick={onToggleDark}>
                            {darkMode ? "☀️" : "🌙"}
                        </button>
                    </div>
                    <button type="button" className="ch-logout-btn" onClick={onLogout}>
                        {say("Log out", "تسجيل الخروج")}
                    </button>
                </div>
            </aside>

            <main className="ch-main">
                <header className="ch-topbar">
                    <button type="button" className="ch-menu-btn" onClick={() => setSidebarOpen(true)}>
                        ☰
                    </button>
                    <h1 className="ch-page-title">
                        {tab === "tournaments"
                            ? say("Tournaments & Match Scheduling", "إدارة البطولات والمباريات")
                            : say("Referee Management", "إدارة الحكام")}
                    </h1>
                </header>

                <div className="ch-content">
                    {feedback && (
                        <div
                            className={`ch-alert ${feedback.type === "error" ? "ch-alert--error" : "ch-alert--success"}`}
                            style={{ marginBottom: "16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}
                            role={feedback.type === "error" ? "alert" : "status"}
                        >
                            <span>{feedback.text}</span>
                            <button type="button" onClick={() => setFeedback(null)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "18px" }}>×</button>
                        </div>
                    )}

                    {tab === "tournaments" ? (
                        <>
                            {/* Create Tournament Card */}
                            <section className="ch-card" style={{ marginBottom: "20px" }}>
                                <h2 className="ch-card-title">{say("Create New Tournament", "إنشاء بطولة جديدة")}</h2>
                                <form onSubmit={handleCreateTournament} className="ch-form-grid">
                                    <div className="ch-form-group">
                                        <label>{say("Sport", "الرياضة")}</label>
                                        <select
                                            value={tForm.sportId}
                                            onChange={(e) => setTForm({ ...tForm, sportId: e.target.value })}
                                            required
                                        >
                                            {sports.map((s) => (
                                                <option key={s.sport_id} value={s.sport_id}>{s.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="ch-form-group">
                                        <label>{say("Tournament Name", "اسم البطولة")}</label>
                                        <input
                                            type="text"
                                            maxLength={150}
                                            value={tForm.name}
                                            onChange={(e) => setTForm({ ...tForm, name: e.target.value })}
                                            placeholder={say("e.g. Winter Padel Open", "مثال: بطولة الشتاء للبادل")}
                                            required
                                        />
                                    </div>
                                    <div className="ch-form-group">
                                        <label>{say("Format", "النظام")}</label>
                                        <select
                                            value={tForm.format}
                                            onChange={(e) => setTForm({ ...tForm, format: e.target.value })}
                                        >
                                            <option value="Single Elimination">Single Elimination</option>
                                            <option value="Round Robin">Round Robin</option>
                                            <option value="League">League</option>
                                        </select>
                                    </div>
                                    <div className="ch-form-group">
                                        <label>{say("Start Date", "تاريخ البداية")}</label>
                                        <input
                                            type="date"
                                            value={tForm.startDate}
                                            onChange={(e) => setTForm({ ...tForm, startDate: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="ch-form-group">
                                        <label>{say("End Date", "تاريخ النهاية")}</label>
                                        <input
                                            type="date"
                                            value={tForm.endDate}
                                            min={tForm.startDate}
                                            onChange={(e) => setTForm({ ...tForm, endDate: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="ch-form-group">
                                        <label>{say("Max Teams", "أقصى عدد للفرق")}</label>
                                        <input
                                            type="number"
                                            min="2"
                                            max="64"
                                            value={tForm.maxTeams}
                                            onChange={(e) => setTForm({ ...tForm, maxTeams: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="ch-form-group">
                                        <label>{say("Entry Fee (EGP)", "رسوم الاشتراك")}</label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={tForm.entryFee}
                                            onChange={(e) => setTForm({ ...tForm, entryFee: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="ch-form-group">
                                        <label>{say("Prize (EGP)", "الجائزة")}</label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={tForm.prize}
                                            onChange={(e) => setTForm({ ...tForm, prize: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="ch-form-group" style={{ display: "flex", alignItems: "flex-end" }}>
                                        <button type="submit" className="ch-btn ch-btn--primary" disabled={busy || !tForm.sportId}>
                                            {busy ? say("Saving...", "جاري الحفظ...") : say("Create Tournament", "إنشاء البطولة")}
                                        </button>
                                    </div>
                                </form>
                            </section>

                            {/* Tournaments List */}
                            <section className="ch-card" style={{ marginBottom: "20px" }}>
                                <h2 className="ch-card-title">{say("All Tournaments", "كل البطولات")}</h2>
                                {loading ? (
                                    <p>{say("Loading...", "جاري التحميل...")}</p>
                                ) : tournaments.length === 0 ? (
                                    <p>{say("No tournaments created yet.", "لا توجد بطولات بعد.")}</p>
                                ) : (
                                    <div className="ch-table-wrap">
                                        <table className="ch-table">
                                            <thead>
                                                <tr>
                                                    <th>{say("Tournament", "البطولة")}</th>
                                                    <th>{say("Sport", "الرياضة")}</th>
                                                    <th>{say("Dates", "التواريخ")}</th>
                                                    <th>{say("Teams", "الفرق")}</th>
                                                    <th>{say("Fee / Prize", "الرسوم / الجائزة")}</th>
                                                    <th>{say("Status", "الحالة")}</th>
                                                    <th>{say("Action", "إجراء")}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {tournaments.map((tr) => (
                                                    <tr key={tr.tournament_id}>
                                                        <td><strong>{tr.name}</strong></td>
                                                        <td>{tr.sport_name}</td>
                                                        <td>{fmtDate(tr.start_date, lang)} – {fmtDate(tr.end_date, lang)}</td>
                                                        <td>{tr.registered_teams} / {tr.max_teams}</td>
                                                        <td>{money(tr.entry_fee)} / {money(tr.prize)}</td>
                                                        <td><span className={`ch-badge ${badgeClass(tr.status)}`}>{tr.status}</span></td>
                                                        <td>
                                                            <button
                                                                type="button"
                                                                className="ch-btn ch-btn--secondary ch-btn--sm"
                                                                onClick={() => openTournament(tr.tournament_id)}
                                                            >
                                                                {say("Manage", "إدارة")}
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>

                            {/* Selected Tournament Management */}
                            {selectedTournament && (
                                <section className="ch-card">
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
                                        <div>
                                            <h2 className="ch-card-title" style={{ marginBottom: 4 }}>
                                                {selectedTournament.name} ({selectedTournament.sport_name})
                                            </h2>
                                            <p style={{ margin: 0, opacity: 0.75 }}>
                                                {selectedTournament.format} · {fmtDate(selectedTournament.start_date, lang)} – {fmtDate(selectedTournament.end_date, lang)}
                                                {selectedTournament.winner_team_name ? ` · 🏆 ${selectedTournament.winner_team_name}` : ""}
                                            </p>
                                        </div>
                                        <button type="button" className="ch-btn ch-btn--secondary ch-btn--sm" onClick={() => setSelectedTournament(null)}>
                                            {say("Close", "إغلاق")}
                                        </button>
                                    </div>

                                    {/* Automatic Status, Winner & Cancel */}
                                    <form onSubmit={handleUpdateTournamentStatus} className="ch-form-grid" style={{ marginBottom: "24px", paddingBottom: "16px", borderBottom: "1px solid var(--border-card)" }}>
                                        <div className="ch-form-group">
                                            <label>{say("Tournament Status (Automatic)", "حالة البطولة (تلقائية)")}</label>
                                            <div style={{ paddingTop: "8px" }}>
                                                <span className={`ch-badge ${badgeClass(selectedTournament.status)}`}>
                                                    {selectedTournament.status}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="ch-form-group">
                                            <label>{say("Winner Team (optional)", "الفريق الفائز (اختياري)")}</label>
                                            <select
                                                value={statusForm.winnerTeamId}
                                                onChange={(e) => setStatusForm({ ...statusForm, winnerTeamId: e.target.value })}
                                                disabled={selectedTournament.status === "cancelled"}
                                            >
                                                <option value="">{say("— None yet —", "— لا يوجد بعد —")}</option>
                                                {(selectedTournament.teams || []).map((tm) => (
                                                    <option key={tm.team_id} value={tm.team_id}>{tm.team_name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="ch-form-group" style={{ display: "flex", alignItems: "flex-end", gap: "10px", flexWrap: "wrap" }}>
                                            <button
                                                type="submit"
                                                className="ch-btn ch-btn--primary"
                                                disabled={busy || selectedTournament.status === "cancelled"}
                                            >
                                                {say("Save Winner", "حفظ الفائز")}
                                            </button>
                                            {selectedTournament.status !== "cancelled" && (
                                                <button
                                                    type="button"
                                                    className="ch-btn ch-btn--danger"
                                                    disabled={busy}
                                                    onClick={() => setConfirmCancelTournament(selectedTournament)}
                                                >
                                                    {say("Cancel Tournament", "إلغاء البطولة")}
                                                </button>
                                            )}
                                        </div>
                                    </form>

                                    {/* Registered Teams */}
                                    <h3 style={{ marginBottom: "10px" }}>
                                        {say("Registered Teams", "الفرق المسجلة")} ({(selectedTournament.teams || []).length}/{selectedTournament.max_teams})
                                    </h3>
                                    {(selectedTournament.teams || []).length === 0 ? (
                                        <p style={{ marginBottom: "20px", opacity: 0.75 }}>{say("No teams registered yet.", "لا توجد فرق مسجلة بعد.")}</p>
                                    ) : (
                                        <div className="ch-table-wrap" style={{ marginBottom: "24px" }}>
                                            <table className="ch-table">
                                                <thead>
                                                    <tr>
                                                        <th>{say("Team", "الفريق")}</th>
                                                        <th>{say("Leader", "القائد")}</th>
                                                        <th>{say("Members", "الأعضاء")}</th>
                                                        <th>{say("Fee Paid", "الرسوم المدفوعة")}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {selectedTournament.teams.map((tm) => (
                                                        <tr key={tm.team_id}>
                                                            <td><strong>{tm.team_name}</strong></td>
                                                            <td>{tm.leader_name}</td>
                                                            <td>{tm.member_count}</td>
                                                            <td>{money(tm.amount_paid)}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}

                                    {/* Schedule Match */}
                                    <h3 style={{ marginBottom: "10px" }}>{say("Schedule a Match", "جدولة مباراة")}</h3>
                                    {(selectedTournament.teams || []).length < 2 ? (
                                        <p style={{ marginBottom: "20px", opacity: 0.75 }}>
                                            {say("At least 2 registered teams are required to schedule a match.", "يلزم تسجيل فريقين على الأقل لجدولة مباراة.")}
                                        </p>
                                    ) : (
                                        <form onSubmit={handleScheduleMatch} className="ch-form-grid" style={{ marginBottom: "24px", paddingBottom: "16px", borderBottom: "1px solid var(--border-card)" }}>
                                            <div className="ch-form-group">
                                                <label>{say("Team 1", "الفريق الأول")}</label>
                                                <select value={mForm.team1Id} onChange={(e) => setMForm({ ...mForm, team1Id: e.target.value })} required>
                                                    <option value="">{say("Select team", "اختر فريقاً")}</option>
                                                    {selectedTournament.teams.map((tm) => (
                                                        <option key={tm.team_id} value={tm.team_id}>{tm.team_name}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="ch-form-group">
                                                <label>{say("Team 2", "الفريق الثاني")}</label>
                                                <select value={mForm.team2Id} onChange={(e) => setMForm({ ...mForm, team2Id: e.target.value })} required>
                                                    <option value="">{say("Select team", "اختر فريقاً")}</option>
                                                    {selectedTournament.teams
                                                        .filter((tm) => String(tm.team_id) !== String(mForm.team1Id))
                                                        .map((tm) => (
                                                            <option key={tm.team_id} value={tm.team_id}>{tm.team_name}</option>
                                                        ))}
                                                </select>
                                            </div>
                                            <div className="ch-form-group">
                                                <label>{say("Court", "الملعب")} ({selectedTournament.sport_name})</label>
                                                <select value={mForm.courtId} onChange={(e) => setMForm({ ...mForm, courtId: e.target.value })} required>
                                                    <option value="">{say("Select court", "اختر ملعباً")}</option>
                                                    {sportCourtsForTournament.map((c) => (
                                                        <option key={c.court_id} value={c.court_id}>{c.name}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="ch-form-group">
                                                <label>{say("Choose referee", "اختر الحكم")} ({selectedTournament.sport_name}) *</label>
                                                <select value={mForm.refereeId} onChange={(e) => setMForm({ ...mForm, refereeId: e.target.value })} required>
                                                    <option value="">{say("Select a referee", "اختر حكماً")}</option>
                                                    {sportRefereesForTournament.map((r) => (
                                                        <option key={r.referee_id} value={r.referee_id}>{r.full_name}</option>
                                                    ))}
                                                </select>
                                                {sportRefereesForTournament.length === 0 && (
                                                    <small>{say("No available referees for this sport. Add one in Referee Management first.", "لا يوجد حكام متاحون لهذه الرياضة. أضف حكماً من إدارة الحكام أولاً.")}</small>
                                                )}
                                            </div>
                                            <div className="ch-form-group">
                                                <label>{say("Round", "الدور")}</label>
                                                <input type="text" value={mForm.round} onChange={(e) => setMForm({ ...mForm, round: e.target.value })} required />
                                            </div>
                                            <div className="ch-form-group">
                                                <label>{say("Match Date", "تاريخ المباراة")}</label>
                                                <input
                                                    type="date"
                                                    min={String(selectedTournament.start_date).slice(0, 10)}
                                                    max={String(selectedTournament.end_date).slice(0, 10)}
                                                    value={mForm.matchDate}
                                                    onChange={(e) => setMForm({ ...mForm, matchDate: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div className="ch-form-group">
                                                <label>{say("Start Time", "وقت البداية")}</label>
                                                <input type="time" value={mForm.startTime} onChange={(e) => setMForm({ ...mForm, startTime: e.target.value })} required />
                                            </div>
                                            <div className="ch-form-group">
                                                <label>{say("End Time", "وقت النهاية")}</label>
                                                <input type="time" value={mForm.endTime} onChange={(e) => setMForm({ ...mForm, endTime: e.target.value })} required />
                                            </div>
                                            <div className="ch-form-group" style={{ display: "flex", alignItems: "flex-end" }}>
                                                <button type="submit" className="ch-btn ch-btn--primary" disabled={busy || !mForm.courtId || !mForm.team1Id || !mForm.team2Id || !mForm.refereeId}>
                                                    {say("Schedule Match", "جدولة المباراة")}
                                                </button>
                                            </div>
                                        </form>
                                    )}

                                    {/* Matches Table */}
                                    <h3 style={{ marginBottom: "10px" }}>{say("Scheduled Matches", "المباريات المجدولة")}</h3>
                                    {(selectedTournament.matches || []).length === 0 ? (
                                        <p style={{ opacity: 0.75 }}>{say("No matches scheduled yet.", "لا توجد مباريات مجدولة بعد.")}</p>
                                    ) : (
                                        <div className="ch-table-wrap">
                                            <table className="ch-table">
                                                <thead>
                                                    <tr>
                                                        <th>{say("Round", "الدور")}</th>
                                                        <th>{say("Teams", "الفرق")}</th>
                                                        <th>{say("Date & Time", "التاريخ والوقت")}</th>
                                                        <th>{say("Court", "الملعب")}</th>
                                                        <th>{say("Referee", "الحكم")}</th>
                                                        <th>{say("Result", "النتيجة")}</th>
                                                        <th>{say("Status", "الحالة")}</th>
                                                        <th>{say("Action", "إجراء")}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {selectedTournament.matches.map((m) => (
                                                        <tr key={m.match_id}>
                                                            <td>{m.round}</td>
                                                            <td><strong>{m.team1_name}</strong> vs <strong>{m.team2_name}</strong></td>
                                                            <td>{fmtDate(m.match_date, lang)} · {m.start_time}–{m.end_time}</td>
                                                            <td>{m.court_name}</td>
                                                            <td>{m.referee_name || "—"}</td>
                                                            <td>
                                                                {m.result || "—"}
                                                                {m.winner_team_name ? ` (🏆 ${m.winner_team_name})` : ""}
                                                            </td>
                                                            <td><span className={`ch-badge ${badgeClass(m.status)}`}>{m.status}</span></td>
                                                            <td>
                                                                <button
                                                                    type="button"
                                                                    className="ch-btn ch-btn--secondary ch-btn--sm"
                                                                    onClick={() => {
                                                                        setEditingMatch(m);
                                                                        setResultForm({
                                                                            result: m.result || "",
                                                                            winnerTeamId: m.winner_team_id ? String(m.winner_team_id) : "",
                                                                            status: m.status === "scheduled" ? "completed" : m.status,
                                                                        });
                                                                    }}
                                                                >
                                                                    {say("Record Result", "تسجيل النتيجة")}
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </section>
                            )}
                        </>
                    ) : (
                        <>
                            {/* Add Referee Card */}
                            <section className="ch-card" style={{ marginBottom: "20px" }}>
                                <h2 className="ch-card-title">{say("Add New Referee", "إضافة حكم جديد")}</h2>
                                <form onSubmit={handleCreateReferee} className="ch-form-grid">
                                    <div className="ch-form-group">
                                        <label>{say("First Name", "الاسم الأول")}</label>
                                        <input
                                            type="text"
                                            value={rForm.firstName}
                                            onChange={(e) => setRForm({ ...rForm, firstName: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="ch-form-group">
                                        <label>{say("Last Name", "الاسم الأخير")}</label>
                                        <input
                                            type="text"
                                            value={rForm.lastName}
                                            onChange={(e) => setRForm({ ...rForm, lastName: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="ch-form-group">
                                        <label>{say("Phone", "الهاتف")}</label>
                                        <input
                                            type="text"
                                            value={rForm.phone}
                                            onChange={(e) => setRForm({ ...rForm, phone: e.target.value })}
                                            placeholder="+2010..."
                                            required
                                        />
                                    </div>
                                    <div className="ch-form-group">
                                        <label>{say("Sport Specialization", "التخصص الرياضي")}</label>
                                        <select
                                            value={rForm.sportId}
                                            onChange={(e) => setRForm({ ...rForm, sportId: e.target.value })}
                                            required
                                        >
                                            {sports.map((s) => (
                                                <option key={s.sport_id} value={s.sport_id}>{s.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="ch-form-group">
                                        <label>{say("Salary (EGP)", "الراتب")}</label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={rForm.salary}
                                            onChange={(e) => setRForm({ ...rForm, salary: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div className="ch-form-group" style={{ display: "flex", alignItems: "center", gap: "8px", paddingTop: "22px" }}>
                                        <input
                                            id="newRefAvailable"
                                            type="checkbox"
                                            checked={rForm.isAvailable}
                                            onChange={(e) => setRForm({ ...rForm, isAvailable: e.target.checked })}
                                        />
                                        <label htmlFor="newRefAvailable" style={{ margin: 0 }}>{say("Available", "متاح")}</label>
                                    </div>
                                    <div className="ch-form-group" style={{ display: "flex", alignItems: "flex-end" }}>
                                        <button type="submit" className="ch-btn ch-btn--primary" disabled={busy || !rForm.sportId}>
                                            {say("Add Referee", "إضافة الحكم")}
                                        </button>
                                    </div>
                                </form>
                            </section>

                            {/* Referees List */}
                            <section className="ch-card">
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
                                    <h2 className="ch-card-title" style={{ margin: 0 }}>{say("Club Referees", "حكام النادي")}</h2>
                                    <select
                                        value={refereeSportFilter}
                                        onChange={(e) => setRefereeSportFilter(e.target.value)}
                                        style={{ padding: "8px 12px", borderRadius: "8px" }}
                                    >
                                        <option value="">{say("All Sports", "كل الرياضات")}</option>
                                        {sports.map((s) => (
                                            <option key={s.sport_id} value={s.sport_id}>{s.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="ch-table-wrap">
                                    <table className="ch-table">
                                        <thead>
                                            <tr>
                                                <th>{say("Name", "الاسم")}</th>
                                                <th>{say("Sport", "الرياضة")}</th>
                                                <th>{say("Phone", "الهاتف")}</th>
                                                <th>{say("Salary", "الراتب")}</th>
                                                <th>{say("Assignments", "المهام")}</th>
                                                <th>{say("Status", "الحالة")}</th>
                                                <th>{say("Actions", "إجراءات")}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredReferees.map((r) => (
                                                <tr key={r.referee_id}>
                                                    <td><strong>{r.full_name}</strong></td>
                                                    <td>{r.sport_name}</td>
                                                    <td>{r.phone}</td>
                                                    <td>{money(r.salary)}</td>
                                                    <td>
                                                        {r.active_booking_count} {say("bookings", "حجوزات")} · {r.scheduled_match_count} {say("matches", "مباريات")}
                                                    </td>
                                                    <td>
                                                        <span className={`ch-badge ${badgeClass(r.is_available ? "available" : "unavailable")}`}>
                                                            {r.is_available ? say("Available", "متاح") : say("Unavailable", "غير متاح")}
                                                        </span>
                                                    </td>
                                                    <td style={{ display: "flex", gap: "8px" }}>
                                                        <button
                                                            type="button"
                                                            className="ch-btn ch-btn--secondary ch-btn--sm"
                                                            onClick={() => handleToggleRefereeAvailability(r)}
                                                            disabled={busy}
                                                        >
                                                            {r.is_available ? say("Set Unavailable", "تعطيل") : say("Set Available", "تفعيل")}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="ch-btn ch-btn--secondary ch-btn--sm"
                                                            onClick={() => setEditingReferee({ ...r })}
                                                        >
                                                            {say("Edit", "تعديل")}
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </section>
                        </>
                    )}
                </div>
            </main>

            {/* Record Match Result Modal */}
            {editingMatch && (
                <div className="ch-modal-overlay" onClick={() => setEditingMatch(null)}>
                    <div className="ch-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="ch-modal-header">
                            <h3 className="ch-modal-title">
                                {say("Record Match Result", "تسجيل نتيجة المباراة")}: {editingMatch.team1_name} vs {editingMatch.team2_name}
                            </h3>
                            <button type="button" className="ch-modal-close" onClick={() => setEditingMatch(null)} aria-label="Close">✕</button>
                        </div>
                        <form onSubmit={handleRecordResult} className="ch-form">
                            <div className="ch-form-group" style={{ marginBottom: "12px" }}>
                                <label>{say("Score / Result", "النتيجة")}</label>
                                <input
                                    type="text"
                                    placeholder="e.g. 3 - 1"
                                    value={resultForm.result}
                                    onChange={(e) => setResultForm({ ...resultForm, result: e.target.value })}
                                />
                            </div>
                            <div className="ch-form-group" style={{ marginBottom: "12px" }}>
                                <label>{say("Winner Team", "الفريق الفائز")}</label>
                                <select
                                    value={resultForm.winnerTeamId}
                                    onChange={(e) => setResultForm({ ...resultForm, winnerTeamId: e.target.value })}
                                >
                                    <option value="">{say("— Draw / None —", "— تعادل / بدون —")}</option>
                                    <option value={editingMatch.team1_id}>{editingMatch.team1_name}</option>
                                    <option value={editingMatch.team2_id}>{editingMatch.team2_name}</option>
                                </select>
                            </div>
                            <div className="ch-form-group" style={{ marginBottom: "16px" }}>
                                <label>{say("Match Status", "حالة المباراة")}</label>
                                <select
                                    value={resultForm.status}
                                    onChange={(e) => setResultForm({ ...resultForm, status: e.target.value })}
                                >
                                    <option value="completed">completed</option>
                                    <option value="in_progress">in_progress</option>
                                    <option value="scheduled">scheduled</option>
                                    <option value="cancelled">cancelled</option>
                                </select>
                            </div>
                            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                                <button type="button" className="ch-btn ch-btn--secondary" onClick={() => setEditingMatch(null)}>
                                    {say("Cancel", "إلغاء")}
                                </button>
                                <button type="submit" className="ch-btn ch-btn--primary" disabled={busy}>
                                    {say("Save Result", "حفظ النتيجة")}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Referee Modal */}
            {editingReferee && (
                <div className="ch-modal-overlay" onClick={() => setEditingReferee(null)}>
                    <div className="ch-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="ch-modal-header">
                            <h3 className="ch-modal-title">{say("Edit Referee", "تعديل بيانات الحكم")}</h3>
                            <button type="button" className="ch-modal-close" onClick={() => setEditingReferee(null)} aria-label="Close">✕</button>
                        </div>
                        <form onSubmit={handleSaveRefereeEdit} className="ch-form">
                            <div className="ch-form-group" style={{ marginBottom: "10px" }}>
                                <label>{say("First Name", "الاسم الأول")}</label>
                                <input
                                    type="text"
                                    value={editingReferee.first_name}
                                    onChange={(e) => setEditingReferee({ ...editingReferee, first_name: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="ch-form-group" style={{ marginBottom: "10px" }}>
                                <label>{say("Last Name", "الاسم الأخير")}</label>
                                <input
                                    type="text"
                                    value={editingReferee.last_name}
                                    onChange={(e) => setEditingReferee({ ...editingReferee, last_name: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="ch-form-group" style={{ marginBottom: "10px" }}>
                                <label>{say("Phone", "الهاتف")}</label>
                                <input
                                    type="text"
                                    value={editingReferee.phone}
                                    onChange={(e) => setEditingReferee({ ...editingReferee, phone: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="ch-form-group" style={{ marginBottom: "10px" }}>
                                <label>{say("Sport", "الرياضة")}</label>
                                <select
                                    value={editingReferee.sport_id}
                                    onChange={(e) => setEditingReferee({ ...editingReferee, sport_id: e.target.value })}
                                >
                                    {sports.map((s) => (
                                        <option key={s.sport_id} value={s.sport_id}>{s.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="ch-form-group" style={{ marginBottom: "12px" }}>
                                <label>{say("Salary (EGP)", "الراتب")}</label>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={editingReferee.salary}
                                    onChange={(e) => setEditingReferee({ ...editingReferee, salary: e.target.value })}
                                    required
                                />
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
                                <input
                                    id="editRefAvail"
                                    type="checkbox"
                                    checked={Boolean(editingReferee.is_available)}
                                    onChange={(e) => setEditingReferee({ ...editingReferee, is_available: e.target.checked })}
                                />
                                <label htmlFor="editRefAvail">{say("Available", "متاح")}</label>
                            </div>
                            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                                <button type="button" className="ch-btn ch-btn--secondary" onClick={() => setEditingReferee(null)}>
                                    {say("Cancel", "إلغاء")}
                                </button>
                                <button type="submit" className="ch-btn ch-btn--primary" disabled={busy}>
                                    {say("Save", "حفظ")}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Confirm Cancel Tournament Modal */}
            {confirmCancelTournament && (
                <div className="ch-modal-overlay" onClick={() => { if (!busy) setConfirmCancelTournament(null); }}>
                    <div className="ch-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="ch-modal-header">
                            <h3 className="ch-modal-title">{say("Cancel Tournament?", "إلغاء البطولة؟")}</h3>
                            <button type="button" className="ch-modal-close" onClick={() => { if (!busy) setConfirmCancelTournament(null); }} aria-label="Close">✕</button>
                        </div>
                        <div className="ch-form">
                            <p style={{ marginBottom: "18px", lineHeight: 1.5 }}>
                                {say(
                                    `Are you sure you want to cancel "${confirmCancelTournament.name}"? This action cannot be undone.`,
                                    `هل أنت متأكد من إلغاء بطولة "${confirmCancelTournament.name}"؟ لا يمكن التراجع عن هذا الإجراء.`,
                                )}
                            </p>
                            <div className="ch-modal-actions">
                                <button
                                    type="button"
                                    className="ch-btn ch-btn--secondary"
                                    disabled={busy}
                                    onClick={() => setConfirmCancelTournament(null)}
                                >
                                    {say("Keep Tournament", "الاحتفاظ بالبطولة")}
                                </button>
                                <button
                                    type="button"
                                    className="ch-btn ch-btn--danger"
                                    disabled={busy}
                                    onClick={handleConfirmCancelTournament}
                                >
                                    {busy ? say("Cancelling...", "جاري الإلغاء...") : say("Confirm Cancel", "تأكيد الإلغاء")}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
