import { useState, useEffect, useCallback } from "react";
import {
    createTeam,
    fetchAllTeams,
    fetchCurrentUser,
    fetchMyTeams,
    fetchTeamDetail,
    fetchTeamJoinRequests,
    fetchTournamentDetail,
    fetchTournaments,
    joinTeam,
    leaveTeam,
    registerTeamInTournament,
    reviewTeamJoinRequest,
} from "../../services/tournamentApi";

const money = (amount) =>
    `EGP ${Number(amount || 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const fmtDate = (value, lang) => {
    if (!value) return "—";
    const iso = String(value).slice(0, 10);
    return new Date(`${iso}T12:00:00`).toLocaleDateString(
        lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB",
        { day: "numeric", month: "short", year: "numeric" },
    );
};

export default function MemberTeamsTournaments({ mode, lang }) {
    const say = (en, ar) => (lang === "ar" ? ar : en);

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState(null);

    // Teams state
    const [myTeams, setMyTeams] = useState([]);
    const [allTeams, setAllTeams] = useState([]);
    const [newTeamName, setNewTeamName] = useState("");
    const [selectedTeam, setSelectedTeam] = useState(null);
    const [requestsTeamId, setRequestsTeamId] = useState(null);
    const [joinRequestsByTeam, setJoinRequestsByTeam] = useState({});

    // Tournaments state
    const [statusFilter, setStatusFilter] = useState("");
    const [tournaments, setTournaments] = useState([]);
    const [selectedTournament, setSelectedTournament] = useState(null);
    const [registerTeamId, setRegisterTeamId] = useState("");
    const [realBalance, setRealBalance] = useState(null);

    const loadTeamsData = useCallback(async () => {
        setLoading(true);
        try {
            const [mine, all] = await Promise.all([fetchMyTeams(), fetchAllTeams()]);
            setMyTeams(mine);
            setAllTeams(all);
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setLoading(false);
        }
    }, []);

    const loadTournamentsData = useCallback(async () => {
        setLoading(true);
        try {
            const [list, mine, me] = await Promise.all([
                fetchTournaments(statusFilter),
                fetchMyTeams(),
                fetchCurrentUser().catch(() => null),
            ]);
            setTournaments(list);
            setMyTeams(mine);
            if (me && me.wallet_balance !== undefined) {
                setRealBalance(Number(me.wallet_balance));
            }
            if (selectedTournament) {
                const refreshed = await fetchTournamentDetail(selectedTournament.tournament_id).catch(() => null);
                setSelectedTournament(refreshed);
            }
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setLoading(false);
        }
    }, [statusFilter, selectedTournament?.tournament_id]);

    useEffect(() => {
        setFeedback(null);
        if (mode === "teams") {
            loadTeamsData();
        } else {
            loadTournamentsData();
        }
    }, [mode, statusFilter]);

    const handleCreateTeam = async (e) => {
        e.preventDefault();
        if (!newTeamName.trim() || busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            const created = await createTeam(newTeamName.trim());
            setNewTeamName("");
            setFeedback({
                type: "success",
                text: say(
                    `Team "${created.name}" created! You are the team leader.`,
                    `تم إنشاء فريق "${created.name}" بنجاح وأصبحت قائده.`,
                ),
            });
            await loadTeamsData();
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleJoinTeam = async (team) => {
        if (busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            const result = await joinTeam(team.team_id);
            setFeedback({
                type: "success",
                text: result.status === "pending"
                    ? say(`Join request sent to ${team.leader_name}.`, `تم إرسال طلب الانضمام إلى ${team.leader_name}.`)
                    : say(`Joined team "${team.name}".`, `انضممت إلى فريق "${team.name}".`),
            });
            await loadTeamsData();
            if (selectedTeam?.team_id === team.team_id) {
                setSelectedTeam(await fetchTeamDetail(team.team_id));
            }
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleToggleJoinRequests = async (team) => {
        if (requestsTeamId === team.team_id) {
            setRequestsTeamId(null);
            return;
        }
        setBusy(true);
        setFeedback(null);
        try {
            const requests = await fetchTeamJoinRequests(team.team_id);
            setJoinRequestsByTeam((current) => ({ ...current, [team.team_id]: requests }));
            setRequestsTeamId(team.team_id);
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleReviewJoinRequest = async (team, request, decision) => {
        if (busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            await reviewTeamJoinRequest(team.team_id, request.join_request_id, decision);
            const [requests] = await Promise.all([
                fetchTeamJoinRequests(team.team_id),
                loadTeamsData(),
            ]);
            setJoinRequestsByTeam((current) => ({ ...current, [team.team_id]: requests }));
            setFeedback({
                type: "success",
                text: decision === "approved"
                    ? say(`${request.full_name} is now on the team.`, `انضم ${request.full_name} إلى الفريق.`)
                    : say(`Declined ${request.full_name}'s request.`, `تم رفض طلب ${request.full_name}.`),
            });
            if (selectedTeam?.team_id === team.team_id && decision === "approved") {
                setSelectedTeam(await fetchTeamDetail(team.team_id));
            }
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleLeaveTeam = async (team) => {
        if (busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            await leaveTeam(team.team_id);
            setFeedback({
                type: "success",
                text: say(`Left team "${team.name}".`, `غادرت فريق "${team.name}".`),
            });
            await loadTeamsData();
            if (selectedTeam?.team_id === team.team_id) {
                setSelectedTeam(await fetchTeamDetail(team.team_id));
            }
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleInspectTeam = async (teamId) => {
        setFeedback(null);
        try {
            const detail = await fetchTeamDetail(teamId);
            setSelectedTeam(detail);
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        }
    };

    const handleOpenTournament = async (tournamentId) => {
        setFeedback(null);
        setBusy(true);
        try {
            const detail = await fetchTournamentDetail(tournamentId);
            setSelectedTournament(detail);
            setRegisterTeamId("");
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleRegisterInTournament = async (e) => {
        e.preventDefault();
        if (!selectedTournament || !registerTeamId || busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            const reg = await registerTeamInTournament(
                selectedTournament.tournament_id,
                Number(registerTeamId),
            );
            setFeedback({
                type: "success",
                text: say(
                    `Team "${reg.team_name}" registered! Paid ${money(reg.amount_paid)}.`,
                    `تم تسجيل فريق "${reg.team_name}" ودفع ${money(reg.amount_paid)}.`,
                ),
            });
            if (reg.new_wallet_balance !== undefined) {
                setRealBalance(Number(reg.new_wallet_balance));
            }
            const [detail, list] = await Promise.all([
                fetchTournamentDetail(selectedTournament.tournament_id),
                fetchTournaments(statusFilter),
            ]);
            setSelectedTournament(detail);
            setTournaments(list);
            setRegisterTeamId("");
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const statusBadgeStyle = (status) => {
        const map = {
            upcoming: { bg: "#dbeafe", color: "#1e40af" },
            in_progress: { bg: "#fef3c7", color: "#92400e" },
            completed: { bg: "#dcfce7", color: "#166534" },
            cancelled: { bg: "#fee2e2", color: "#991b1b" },
            scheduled: { bg: "#dbeafe", color: "#1e40af" },
        };
        const c = map[status] || { bg: "#e2e8f0", color: "#334155" };
        return {
            display: "inline-block",
            padding: "3px 10px",
            borderRadius: "999px",
            fontSize: "12px",
            fontWeight: 700,
            textTransform: "capitalize",
            background: c.bg,
            color: c.color,
        };
    };

    const eligibleTeamsToRegister = selectedTournament
        ? myTeams.filter(
              (team) =>
                  (team.is_leader || !team.created_by_member_id) &&
                  !(selectedTournament.teams || []).some((rt) => rt.team_id === team.team_id),
          )
        : [];

    if (mode === "teams") {
        return (
            <div className="member-feature-stack">
                {feedback && (
                    <div
                        className={`member-feedback member-feedback--${feedback.type}`}
                        role={feedback.type === "error" ? "alert" : "status"}
                    >
                        <span>{feedback.text}</span>
                        <button type="button" onClick={() => setFeedback(null)}>×</button>
                    </div>
                )}

                {/* Create Team */}
                <section className="member-panel member-feature-panel">
                    <div className="member-panel-heading">
                        <div>
                            <h2>{say("Create a team", "أنشئ فريقاً")}</h2>
                            <p>{say("Start a new club team and become its leader.", "ابدأ فريقاً جديداً وكن قائده.")}</p>
                        </div>
                    </div>
                    <form className="member-inline-form" onSubmit={handleCreateTeam}>
                        <label>
                            {say("Team name", "اسم الفريق")}
                            <input
                                type="text"
                                maxLength={100}
                                placeholder={say("e.g. Maadi Falcons", "مثال: صقور المعادي")}
                                value={newTeamName}
                                onChange={(e) => setNewTeamName(e.target.value)}
                                disabled={busy}
                                required
                            />
                        </label>
                        <button
                            className="member-button member-button--primary"
                            type="submit"
                            disabled={busy || !newTeamName.trim()}
                        >
                            {busy ? say("Creating...", "جاري الإنشاء...") : say("Create team", "إنشاء فريق")}
                        </button>
                    </form>
                </section>

                {/* My Teams */}
                <section className="member-panel member-feature-panel">
                    <div className="member-panel-heading">
                        <div>
                            <h2>{say("My teams", "فرقي")}</h2>
                            <p>{say("Teams you lead or belong to.", "الفرق التي تقودها أو تنتمي إليها.")}</p>
                        </div>
                    </div>
                    {loading ? (
                        <p className="member-empty">{say("Loading teams...", "جاري تحميل الفرق...")}</p>
                    ) : myTeams.length === 0 ? (
                        <p className="member-empty">{say("You have not joined any teams yet.", "لم تنضم إلى أي فريق بعد.")}</p>
                    ) : (
                        <div className="member-list">
                            {myTeams.map((team) => (
                                <article className="member-booking-row" key={team.team_id}>
                                    <div className="member-booking-info">
                                        <strong>
                                            {team.name}{" "}
                                            {team.is_leader && (
                                                <span style={statusBadgeStyle("completed")}>
                                                    {say("Leader", "قائد")}
                                                </span>
                                            )}
                                        </strong>
                                        <span>
                                            {say("Members", "الأعضاء")}: {team.member_count} ·{" "}
                                            {say("Leader", "القائد")}: {team.leader_name}
                                        </span>
                                    </div>
                                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                        <button
                                            type="button"
                                            className="member-button member-button--secondary"
                                            onClick={() => handleInspectTeam(team.team_id)}
                                        >
                                            {say("Roster", "الأعضاء")}
                                        </button>
                                        <button
                                            type="button"
                                            className="member-button member-button--secondary"
                                            disabled={busy}
                                            onClick={() => handleLeaveTeam(team)}
                                        >
                                            {say("Leave", "مغادرة")}
                                        </button>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>

                {/* All Club Teams */}
                <section className="member-panel member-feature-panel">
                    <div className="member-panel-heading">
                        <div>
                            <h2>{say("Discover club teams", "تصفح فرق النادي")}</h2>
                            <p>{say("Request to join a team. Its leader must accept before you become a member.", "أرسل طلب انضمام إلى الفريق، وعلى قائده قبوله قبل أن تصبح عضواً.")}</p>
                        </div>
                    </div>
                    {loading ? (
                        <p className="member-empty">{say("Loading club teams...", "جاري تحميل فرق النادي...")}</p>
                    ) : allTeams.length === 0 ? (
                        <p className="member-empty">{say("No teams exist yet.", "لا توجد فرق بعد.")}</p>
                    ) : (
                        <div className="member-list">
                            {allTeams.map((team) => (
                                <div key={team.team_id}>
                                    <article className="member-booking-row">
                                        <div className="member-booking-info">
                                            <strong>{team.name}</strong>
                                            <span>
                                                {say("Members", "الأعضاء")}: {team.member_count} ·{" "}
                                                {say("Leader", "القائد")}: {team.leader_name}
                                            </span>
                                        </div>
                                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                            <button
                                                type="button"
                                                className="member-button member-button--secondary"
                                                onClick={() => handleInspectTeam(team.team_id)}
                                            >
                                                {say("View roster", "عرض الأعضاء")}
                                            </button>
                                            {team.is_leader && (
                                                <button
                                                    type="button"
                                                    className="member-button member-button--secondary"
                                                    disabled={busy}
                                                    onClick={() => handleToggleJoinRequests(team)}
                                                >
                                                    {say("Join requests", "طلبات الانضمام")}
                                                </button>
                                            )}
                                            {team.is_member ? (
                                                <span style={statusBadgeStyle("upcoming")}>
                                                    {say("Joined", "منضم")}
                                                </span>
                                            ) : team.is_pending ? (
                                                <span style={statusBadgeStyle("in_progress")}>
                                                    {say("Request pending", "الطلب قيد المراجعة")}
                                                </span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="member-button member-button--primary"
                                                    disabled={busy}
                                                    onClick={() => handleJoinTeam(team)}
                                                >
                                                    {say("Request to join", "طلب الانضمام")}
                                                </button>
                                            )}
                                        </div>
                                    </article>
                                    {requestsTeamId === team.team_id && (
                                        <section className="member-panel member-feature-panel" style={{ margin: "0 0 12px 0" }}>
                                            <h3>{say("Pending join requests", "طلبات الانضمام المعلقة")}</h3>
                                            {(joinRequestsByTeam[team.team_id] || []).length === 0 ? (
                                                <p className="member-empty">{say("No pending requests.", "لا توجد طلبات معلقة.")}</p>
                                            ) : (
                                                <div>
                                                    {joinRequestsByTeam[team.team_id].map((request) => (
                                                        <div className="member-booking-row" key={request.join_request_id}>
                                                            <div className="member-booking-info">
                                                                <strong>{request.full_name}</strong>
                                                                <span>@{request.user_name} · {fmtDate(request.requested_at, lang)}</span>
                                                            </div>
                                                            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                                                <button
                                                                    type="button"
                                                                    className="member-button member-button--primary"
                                                                    disabled={busy}
                                                                    onClick={() => handleReviewJoinRequest(team, request, "approved")}
                                                                >
                                                                    {say("Accept", "قبول")}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="member-button member-button--secondary"
                                                                    disabled={busy}
                                                                    onClick={() => handleReviewJoinRequest(team, request, "rejected")}
                                                                >
                                                                    {say("Decline", "رفض")}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </section>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {/* Team Roster Drawer */}
                {selectedTeam && (
                    <section className="member-panel member-feature-panel">
                        <div className="member-panel-heading">
                            <div>
                                <h2>{selectedTeam.name}</h2>
                                <p>
                                    {say("Leader", "القائد")}: {selectedTeam.leader_name} ·{" "}
                                    {selectedTeam.member_count} {say("members", "أعضاء")}
                                </p>
                            </div>
                            <button
                                type="button"
                                className="member-button member-button--secondary"
                                onClick={() => setSelectedTeam(null)}
                            >
                                {say("Close", "إغلاق")}
                            </button>
                        </div>
                        {(selectedTeam.members || []).length === 0 ? (
                            <p className="member-empty">{say("No members in this team yet.", "لا يوجد أعضاء في هذا الفريق بعد.")}</p>
                        ) : (
                            <div className="member-list">
                                {selectedTeam.members.map((m) => (
                                    <div className="member-booking-row" key={m.member_id}>
                                        <div className="member-booking-info">
                                            <strong>
                                                {m.full_name}{" "}
                                                {m.is_leader && (
                                                    <span style={statusBadgeStyle("completed")}>
                                                        {say("Leader", "قائد")}
                                                    </span>
                                                )}
                                            </strong>
                                            <span>@{m.user_name}</span>
                                        </div>
                                        <small>{fmtDate(m.joined_at, lang)}</small>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}
            </div>
        );
    }

    // TOURNAMENTS MODE
    return (
        <div className="member-feature-stack">
            {feedback && (
                <div
                    className={`member-feedback member-feedback--${feedback.type}`}
                    role={feedback.type === "error" ? "alert" : "status"}
                >
                    <span>{feedback.text}</span>
                    <button type="button" onClick={() => setFeedback(null)}>×</button>
                </div>
            )}

            <section className="member-panel member-feature-panel">
                <div className="member-panel-heading">
                    <div>
                        <h2>{say("Club tournaments", "بطولات النادي")}</h2>
                        <p>
                            {say(
                                "Browse tournaments, register your team, and follow match schedules and referees.",
                                "تصفح البطولات وسجل فريقك وتابع جدول المباريات والحكام.",
                            )}
                            {realBalance !== null && (
                                <> · <strong>{say("Wallet", "المحفظة")}: {money(realBalance)}</strong></>
                            )}
                        </p>
                    </div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        style={{ padding: "8px 12px", borderRadius: "8px" }}
                        aria-label={say("Filter by status", "تصفية حسب الحالة")}
                    >
                        <option value="">{say("All statuses", "كل الحالات")}</option>
                        <option value="upcoming">{say("Upcoming", "قادمة")}</option>
                        <option value="in_progress">{say("In Progress", "جارية")}</option>
                        <option value="completed">{say("Completed", "مكتملة")}</option>
                        <option value="cancelled">{say("Cancelled", "ملغاة")}</option>
                    </select>
                </div>

                {loading ? (
                    <p className="member-empty">{say("Loading tournaments...", "جاري تحميل البطولات...")}</p>
                ) : tournaments.length === 0 ? (
                    <p className="member-empty">{say("No tournaments match this filter.", "لا توجد بطولات مطابقة.")}</p>
                ) : (
                    <div className="member-list">
                        {tournaments.map((tr) => (
                            <article className="member-booking-row" key={tr.tournament_id}>
                                <div className="member-booking-info">
                                    <strong>
                                        {tr.name}{" "}
                                        <span style={statusBadgeStyle(tr.status)}>
                                            {tr.status.replace("_", " ")}
                                        </span>
                                    </strong>
                                    <span>
                                        {tr.sport_name} · {tr.format} · {fmtDate(tr.start_date, lang)} –{" "}
                                        {fmtDate(tr.end_date, lang)}
                                    </span>
                                    <span>
                                        {say("Teams", "الفرق")}: {tr.registered_teams}/{tr.max_teams} ·{" "}
                                        {say("Entry fee", "رسوم الاشتراك")}: {money(tr.entry_fee)} ·{" "}
                                        {say("Prize", "الجائزة")}: {money(tr.prize)}
                                        {tr.winner_team_name ? ` · 🏆 ${tr.winner_team_name}` : ""}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    className="member-button member-button--primary"
                                    onClick={() => handleOpenTournament(tr.tournament_id)}
                                >
                                    {say("View & register", "عرض وتسجيل")}
                                </button>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            {/* Selected Tournament Detail */}
            {selectedTournament && (
                <section className="member-panel member-feature-panel">
                    <div className="member-panel-heading">
                        <div>
                            <h2>
                                {selectedTournament.name}{" "}
                                <span style={statusBadgeStyle(selectedTournament.status)}>
                                    {selectedTournament.status.replace("_", " ")}
                                </span>
                            </h2>
                            <p>
                                {selectedTournament.sport_name} · {selectedTournament.format} ·{" "}
                                {fmtDate(selectedTournament.start_date, lang)} –{" "}
                                {fmtDate(selectedTournament.end_date, lang)} ·{" "}
                                {say("Entry fee", "رسوم الاشتراك")}: {money(selectedTournament.entry_fee)} ·{" "}
                                {say("Prize", "الجائزة")}: {money(selectedTournament.prize)}
                                {selectedTournament.winner_team_name
                                    ? ` · 🏆 ${say("Winner", "الفائز")}: ${selectedTournament.winner_team_name}`
                                    : ""}
                            </p>
                        </div>
                        <button
                            type="button"
                            className="member-button member-button--secondary"
                            onClick={() => setSelectedTournament(null)}
                        >
                            {say("Close", "إغلاق")}
                        </button>
                    </div>

                    {/* Register Team Form (only when upcoming) */}
                    {selectedTournament.status === "upcoming" && (
                        <form
                            className="member-inline-form"
                            onSubmit={handleRegisterInTournament}
                            style={{ marginBottom: "20px" }}
                        >
                            <label>
                                {say("Register your team", "سجل فريقك")}
                                <select
                                    value={registerTeamId}
                                    onChange={(e) => setRegisterTeamId(e.target.value)}
                                    disabled={busy || eligibleTeamsToRegister.length === 0}
                                    required
                                >
                                    <option value="">
                                        {eligibleTeamsToRegister.length === 0
                                            ? say("Create or join a team first", "أنشئ أو انضم لفريق أولاً")
                                            : say("Choose your team", "اختر فريقك")}
                                    </option>
                                    {eligibleTeamsToRegister.map((team) => (
                                        <option key={team.team_id} value={team.team_id}>
                                            {team.name} ({team.member_count} {say("members", "أعضاء")})
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <button
                                className="member-button member-button--primary"
                                type="submit"
                                disabled={busy || !registerTeamId}
                            >
                                {busy
                                    ? say("Registering...", "جاري التسجيل...")
                                    : `${say("Register", "تسجيل")} (${money(selectedTournament.entry_fee)})`}
                            </button>
                        </form>
                    )}

                    {/* Registered Teams */}
                    <h3 style={{ marginBottom: "10px" }}>
                        {say("Registered teams", "الفرق المسجلة")} (
                        {(selectedTournament.teams || []).length}/{selectedTournament.max_teams})
                    </h3>
                    {(selectedTournament.teams || []).length === 0 ? (
                        <p className="member-empty">{say("No teams registered yet.", "لا توجد فرق مسجلة بعد.")}</p>
                    ) : (
                        <div className="member-list" style={{ marginBottom: "20px" }}>
                            {selectedTournament.teams.map((tm) => (
                                <div className="member-booking-row" key={tm.team_id}>
                                    <div className="member-booking-info">
                                        <strong>{tm.team_name}</strong>
                                        <span>
                                            {say("Leader", "القائد")}: {tm.leader_name} ·{" "}
                                            {tm.member_count} {say("members", "أعضاء")}
                                        </span>
                                    </div>
                                    <small>{fmtDate(tm.registered_at, lang)}</small>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Matches */}
                    <h3 style={{ marginBottom: "10px" }}>{say("Matches & results", "المباريات والنتائج")}</h3>
                    {(selectedTournament.matches || []).length === 0 ? (
                        <p className="member-empty">{say("No matches scheduled yet.", "لم يتم جدولة مباريات بعد.")}</p>
                    ) : (
                        <div className="member-list">
                            {selectedTournament.matches.map((m) => (
                                <article className="member-booking-row" key={m.match_id}>
                                    <div className="member-booking-info">
                                        <strong>
                                            [{m.round}] {m.team1_name} vs {m.team2_name}{" "}
                                            <span style={statusBadgeStyle(m.status)}>{m.status}</span>
                                        </strong>
                                        <span>
                                            {fmtDate(m.match_date, lang)} · {m.start_time}–{m.end_time} ·{" "}
                                            {m.court_name}
                                        </span>
                                        <span>
                                            {say("Referee", "الحكم")}:{" "}
                                            {m.referee_name || say("Unassigned", "غير معين")}
                                            {m.result ? ` · ${say("Result", "النتيجة")}: ${m.result}` : ""}
                                            {m.winner_team_name ? ` · 🏆 ${m.winner_team_name}` : ""}
                                        </span>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            )}
        </div>
    );
}
