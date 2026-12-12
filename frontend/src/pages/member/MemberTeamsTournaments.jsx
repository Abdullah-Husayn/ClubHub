import { useState, useEffect, useCallback } from "react";
import { useConfirm } from "../../components/ConfirmProvider";
import {
    createTeam,
    fetchAllTeams,
    fetchCurrentUser,
    fetchMyTeams,
    fetchTeamDetail,
    fetchTeamJoinRequests,
    fetchSports,
    fetchTournamentDetail,
    fetchTournaments,
    createTournamentTeam,
    requestJoinTournamentTeam,
    joinTeam,
    leaveTeam,
    registerTeamInTournament,
    removeTeamMember,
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

export default function MemberTeamsTournaments({ mode, lang, onDataChanged }) {
    const say = (en, ar) => (lang === "ar" ? ar : en);
    const confirm = useConfirm();

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState(null);

    // Teams state
    const [myTeams, setMyTeams] = useState([]);
    const [allTeams, setAllTeams] = useState([]);
    const [newTeamName, setNewTeamName] = useState("");
    const [sports, setSports] = useState([]);
    const [newTeamSportId, setNewTeamSportId] = useState("");
    const [selectedTeam, setSelectedTeam] = useState(null);
    const [requestsTeamId, setRequestsTeamId] = useState(null);
    const [joinRequestsByTeam, setJoinRequestsByTeam] = useState({});

    // Tournaments state
    const [statusFilter, setStatusFilter] = useState("");
    const [tournaments, setTournaments] = useState([]);
    const [selectedTournament, setSelectedTournament] = useState(null);
    const [availableTeams, setAvailableTeams] = useState([]);
    const [newTournamentTeamName, setNewTournamentTeamName] = useState("");
    const [registerTeamId, setRegisterTeamId] = useState("");
    const [realBalance, setRealBalance] = useState(null);

    useEffect(() => {
        if (!feedback) return undefined;
        const timer = window.setTimeout(() => setFeedback(null), 4500);
        return () => window.clearTimeout(timer);
    }, [feedback]);

    const loadTeamsData = useCallback(async () => {
        setLoading(true);
        try {
            const [mine, all, sportList] = await Promise.all([fetchMyTeams(), fetchAllTeams(), fetchSports()]);
            setMyTeams(mine);
            setAllTeams(all);
            setSports(sportList);
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setLoading(false);
        }
    }, []);

    const refreshTeamsAndRoster = async () => {
        setLoading(true);
        setFeedback(null);
        try {
            const [mine, all, roster, requests] = await Promise.all([
                fetchMyTeams(),
                fetchAllTeams(),
                selectedTeam ? fetchTeamDetail(selectedTeam.team_id) : Promise.resolve(null),
                requestsTeamId ? fetchTeamJoinRequests(requestsTeamId) : Promise.resolve(null),
            ]);
            setMyTeams(mine);
            setAllTeams(all);
            if (selectedTeam) setSelectedTeam(roster);
            if (requestsTeamId && requests) setJoinRequestsByTeam((current) => ({ ...current, [requestsTeamId]: requests }));
            setFeedback({ type: "success", text: say("Teams and roster refreshed.", "تم تحديث الفرق وقائمة الأعضاء.") });
        } catch (err) {
            setFeedback({ type: "error", text: err.message || say("Could not refresh teams.", "تعذر تحديث الفرق.") });
        } finally {
            setLoading(false);
        }
    };

    const loadTournamentsData = useCallback(async () => {
        setLoading(true);
        try {
            const [list, mine, all, me] = await Promise.all([
                fetchTournaments(statusFilter),
                fetchMyTeams(),
                fetchAllTeams(),
                fetchCurrentUser().catch(() => null),
            ]);
            setTournaments(list);
            setMyTeams(mine);
            setAvailableTeams(all);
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
        if (busy) return;
        if (!newTeamName.trim()) {
            setFeedback({ type: "error", text: say("Enter a team name first.", "اكتب اسم الفريق أولًا.") });
            return;
        }
        if (!newTeamSportId) {
            setFeedback({ type: "error", text: say("Choose a sport first.", "\u0627\u062e\u062a\u0627\u0631 \u0627\u0644\u0631\u064a\u0627\u0636\u0629 \u0627\u0644\u0623\u0648\u0644.") });
            return;
        }
        setBusy(true);
        setFeedback(null);
        try {
            const created = await createTeam(newTeamName.trim(), Number(newTeamSportId));
            setNewTeamName("");
            setNewTeamSportId("");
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
            const [requests, mine, all, detail] = await Promise.all([
                fetchTeamJoinRequests(team.team_id),
                fetchMyTeams(),
                fetchAllTeams(),
                selectedTournament ? fetchTournamentDetail(selectedTournament.tournament_id) : Promise.resolve(null),
            ]);
            setMyTeams(mine);
            setAvailableTeams(all);
            if (detail) setSelectedTournament(detail);
            setJoinRequestsByTeam((current) => ({ ...current, [team.team_id]: requests }));
            setFeedback({
                type: "success",
                text: decision === "approved"
                    ? say(`${request.full_name} is now on the team.`, `انضم ${request.full_name} إلى الفريق.`)
                    : say(`Declined ${request.full_name}'s request.`, `تم رفض طلب ${request.full_name}.`),
            });
            void onDataChanged?.();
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
        if (team.is_leader && Number(team.member_count) > 1) {
            setFeedback({
                type: "error",
                text: say(
                    "Remove every other member from the roster before you leave the team.",
                    "\u0644\u0627\u0632\u0645 \u062a\u062d\u0630\u0641 \u0628\u0642\u064a\u0629 \u0627\u0644\u0623\u0639\u0636\u0627\u0621 \u0645\u0646 \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0641\u0631\u064a\u0642 \u0642\u0628\u0644 \u0645\u0627 \u062a\u063a\u0627\u062f\u0631.",
                ),
            });
            return;
        }
        const confirmation = team.is_leader
            ? say(
                `Leave ${team.name}? The team will be archived and its tournament history preserved.`,
                `\u0647\u0644 \u062a\u0631\u064a\u062f \u0645\u063a\u0627\u062f\u0631\u0629 ${team.name}\u061f \u0633\u064a\u062a\u0645 \u0623\u0631\u0634\u0641\u0629 \u0627\u0644\u0641\u0631\u064a\u0642 \u0648\u062d\u0641\u0638 \u0633\u062c\u0644 \u0627\u0644\u0628\u0637\u0648\u0644\u0627\u062a.`,
            )
            : say(`Leave ${team.name}?`, `\u0647\u0644 \u062a\u0631\u064a\u062f \u0645\u063a\u0627\u062f\u0631\u0629 ${team.name}\u061f`);
        const accepted = await confirm({
            title: say("Leave this team?", "مغادرة الفريق؟"),
            message: confirmation,
            confirmLabel: say("Leave team", "مغادرة الفريق"),
            cancelLabel: say("Stay", "البقاء"),
            danger: true,
        });
        if (!accepted) return;
        setBusy(true);
        setFeedback(null);
        try {
            await leaveTeam(team.team_id);
            setFeedback({
                type: "success",
                text: say(`You left team "${team.name}". Tournament history is preserved.`, `غادرت فريق "${team.name}". سجل البطولات ما زال محفوظًا.`),
            });
            await loadTeamsData();
            if (team.is_leader && selectedTeam?.team_id === team.team_id) {
                setSelectedTeam(null);
            } else if (selectedTeam?.team_id === team.team_id) {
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

    const handleRemoveTeamMember = async (team, member) => {
        if (busy) return;
        const accepted = await confirm({
            title: say("Remove team member?", "\u062d\u0630\u0641 \u0639\u0636\u0648 \u0645\u0646 \u0627\u0644\u0641\u0631\u064a\u0642\u061f"),
            message: say(
                `Remove ${member.full_name} from ${team.name}?`,
                `\u0647\u0644 \u062a\u0631\u064a\u062f \u062d\u0630\u0641 ${member.full_name} \u0645\u0646 ${team.name}\u061f`,
            ),
            confirmLabel: say("Remove member", "\u062d\u0630\u0641 \u0627\u0644\u0639\u0636\u0648"),
            cancelLabel: say("Cancel", "\u0625\u0644\u063a\u0627\u0621"),
            danger: true,
        });
        if (!accepted) return;
        setBusy(true);
        setFeedback(null);
        try {
            await removeTeamMember(team.team_id, member.member_id);
            const roster = await fetchTeamDetail(team.team_id);
            setSelectedTeam(roster);
            await loadTeamsData();
            setFeedback({
                type: "success",
                text: say(`${member.full_name} was removed from ${team.name}.`, `${member.full_name} \u062a\u0645 \u062d\u0630\u0641\u0647 \u0645\u0646 ${team.name}.`),
            });
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleOpenTournament = async (tournamentId) => {
        setFeedback(null);
        setBusy(true);
        try {
            const [detail, all] = await Promise.all([fetchTournamentDetail(tournamentId), fetchAllTeams()]);
            setSelectedTournament(detail);
            setAvailableTeams(all);
            setRegisterTeamId("");
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleCreateTournamentTeam = async (e) => {
        e.preventDefault();
        if (!selectedTournament || busy) return;
        if (!newTournamentTeamName.trim()) {
            setFeedback({ type: "error", text: say("Enter a team name first.", "اكتب اسم الفريق أولًا.") });
            return;
        }
        setBusy(true);
        setFeedback(null);
        try {
            const team = await createTournamentTeam(selectedTournament.tournament_id, {
                name: newTournamentTeamName.trim(),
            });
            setNewTournamentTeamName("");
            const [detail, mine, all] = await Promise.all([
                fetchTournamentDetail(selectedTournament.tournament_id),
                fetchMyTeams(),
                fetchAllTeams(),
            ]);
            setSelectedTournament(detail);
            setMyTeams(mine);
            setAvailableTeams(all);
            setFeedback({ type: "success", text: say(`Team "${team.name}" created. You are its leader.`, `تم إنشاء فريق "${team.name}" وأصبحت قائده.`) });
            void onDataChanged?.();
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleRequestTournamentTeam = async (team) => {
        if (!selectedTournament || busy) return;
        setBusy(true);
        setFeedback(null);
        try {
            await requestJoinTournamentTeam(selectedTournament.tournament_id, team.team_id);
            const [detail, all] = await Promise.all([
                fetchTournamentDetail(selectedTournament.tournament_id),
                fetchAllTeams(),
            ]);
            setSelectedTournament(detail);
            setAvailableTeams(all);
            setFeedback({ type: "success", text: say(`Join request sent to ${team.leader_name}.`, `تم إرسال طلب الانضمام إلى ${team.leader_name}.`) });
            void onDataChanged?.();
        } catch (err) {
            setFeedback({ type: "error", text: err.message });
        } finally {
            setBusy(false);
        }
    };

    const handleRegisterInTournament = async (e) => {
        e.preventDefault();
        if (!selectedTournament || busy) return;
        if (!registerTeamId) {
            setFeedback({ type: "error", text: say("Choose a team first.", "اختر فريقًا أولًا.") });
            return;
        }
        setBusy(true);
        const accepted = await confirm({
            title: say("Confirm tournament registration", "تأكيد التسجيل في البطولة"),
            message: say(
                `Registering ${selectedTournament.name} costs ${money(selectedTournament.entry_fee)}. After registration, you cannot withdraw and the entry fee will not be refunded. If you do not want to continue, cancel now.`,
                `رسوم التسجيل في ${selectedTournament.name} هي ${money(selectedTournament.entry_fee)}. بعد التسجيل لن تتمكن من الانسحاب أو استرداد الرسوم. لو مش عايز تكمل، اختار إلغاء الآن.`,
            ),
            confirmLabel: say("Confirm registration", "تأكيد التسجيل"),
            cancelLabel: say("Cancel", "إلغاء"),
        });
        if (!accepted) { setBusy(false); return; }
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
            void onDataChanged?.();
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

    const tournamentTeams = selectedTournament?.teams || [];
    const eligibleTeamsToRegister = selectedTournament
        ? tournamentTeams.filter((team) => {
              const mine = availableTeams.find((entry) => Number(entry.team_id) === Number(team.team_id));
              return !team.is_registered && mine?.is_leader && Number(team.member_count) >= Number(team.max_members || 2);
          })
        : [];
    const hasMyTeamRegistered = Boolean(selectedTournament && (selectedTournament.teams || []).some((registered) =>
        myTeams.some((team) => Number(team.team_id) === Number(registered.team_id) && (team.is_leader || !team.created_by_member_id)),
    ));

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
                    <form className="member-inline-form" onSubmit={handleCreateTeam} noValidate>
                        <label>
                            {say("Team name", "اسم الفريق")}
                            <input
                                type="text"
                                maxLength={100}
                                placeholder={say("e.g. Maadi Falcons", "مثال: صقور المعادي")}
                                value={newTeamName}
                                onChange={(e) => setNewTeamName(e.target.value)}
                                disabled={busy}
                            />
                        </label>
                        <label>
                            {say("Sport", "الرياضة")}
                            <select value={newTeamSportId} onChange={(e) => setNewTeamSportId(e.target.value)} disabled={busy} required>
                                <option value="">{say("Choose a sport", "اختر الرياضة")}</option>
                                {sports.map((sport) => <option key={sport.sport_id} value={sport.sport_id}>{sport.name}</option>)}
                            </select>
                        </label>
                        <button
                            className="member-button member-button--primary"
                            type="submit"
                            disabled={busy}
                        >
                            {say("Create team", "\u0625\u0646\u0634\u0627\u0621 \u0641\u0631\u064a\u0642")}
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
                        <button
                            type="button"
                            className="member-button member-button--secondary"
                            onClick={() => void refreshTeamsAndRoster()}
                            disabled={loading || busy}
                            aria-label={say("Refresh team results", "\u062a\u062d\u062f\u064a\u062b \u0646\u062a\u0627\u0626\u062c \u0627\u0644\u0641\u0631\u0642")}
                        >
                            {loading ? say("Refreshing...", "\u062c\u0627\u0631\u064d \u0627\u0644\u062a\u062d\u062f\u064a\u062b...") : say("Refresh", "\u062a\u062d\u062f\u064a\u062b")}
                        </button>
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
                                        {team.is_leader && (
                                            <button type="button" className="member-button member-button--secondary" disabled={busy} onClick={() => handleToggleJoinRequests(team)}>
                                                {say("Join requests", "طلبات الانضمام")}
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            className="member-button member-button--secondary"
                                            disabled={busy}
                                            onClick={() => handleLeaveTeam(team)}
                                        >
                                            {say("Leave", "مغادرة")}
                                        </button>
                                    </div>
                                    {requestsTeamId === team.team_id && (
                                        <section className="member-panel member-feature-panel" style={{ margin: "0 0 12px 0" }}>
                                            <h3>{say("Pending join requests", "طلبات الانضمام المعلقة")}</h3>
                                            {(joinRequestsByTeam[team.team_id] || []).length === 0 ? <p className="member-empty">{say("No pending requests.", "لا توجد طلبات معلقة.")}</p> : joinRequestsByTeam[team.team_id].map((request) => (
                                                <div className="member-booking-row" key={request.join_request_id}>
                                                    <div className="member-booking-info"><strong>{request.full_name}</strong><span>@{request.user_name} · {fmtDate(request.requested_at, lang)}</span></div>
                                                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                                        <button type="button" className="member-button member-button--primary" disabled={busy} onClick={() => handleReviewJoinRequest(team, request, "approved")}>{say("Accept", "قبول")}</button>
                                                        <button type="button" className="member-button member-button--secondary" disabled={busy} onClick={() => handleReviewJoinRequest(team, request, "rejected")}>{say("Decline", "رفض")}</button>
                                                    </div>
                                                </div>
                                            ))}
                                        </section>
                                    )}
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
                    ) : allTeams.filter((team) => !team.is_member && !team.is_leader).length === 0 ? (
                        <p className="member-empty">{say("No teams exist yet.", "لا توجد فرق بعد.")}</p>
                    ) : (
                        <div className="member-list">
                            {allTeams.filter((team) => !team.is_member && !team.is_leader).map((team) => (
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
                                            {false && team.is_leader && (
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
                                    {false && requestsTeamId === team.team_id && (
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
                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                                            <small>{fmtDate(m.joined_at, lang)}</small>
                                            {myTeams.some((mine) => Number(mine.team_id) === Number(selectedTeam.team_id) && mine.is_leader) && !m.is_leader && (
                                                <button
                                                    type="button"
                                                    className="member-button member-button--secondary"
                                                    disabled={busy}
                                                    onClick={() => handleRemoveTeamMember(selectedTeam, m)}
                                                >
                                                    {say("Remove member", "\u062d\u0630\u0641 \u0627\u0644\u0639\u0636\u0648")}
                                                </button>
                                            )}
                                        </div>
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
                                    </span>
                                </div>
                                {tr.status === "upcoming" && <button
                                    type="button"
                                    className="member-button member-button--primary"
                                    disabled={busy}
                                    onClick={() => handleOpenTournament(tr.tournament_id)}
                                >
                                    {say("View & register", "\u0639\u0631\u0636 \u0648\u062a\u0633\u062c\u064a\u0644")}
                                </button>}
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
                                {say("Team size", "حجم الفريق")}: {selectedTournament.team_size} ·{" "}
                                {say("Entry fee", "رسوم الاشتراك")}: {money(selectedTournament.entry_fee)} ·{" "}
                                {say("Prize", "الجائزة")}: {money(selectedTournament.prize)}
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

                    <p className="member-empty">
                        {say(
                            "Creating a team and requesting to join are free. The team leader pays the entry fee once from their wallet when registering the full team.",
                            "إنشاء الفريق وطلب الانضمام مجانيان. يدفع قائد الفريق رسوم الاشتراك مرة واحدة من محفظته عند تسجيل الفريق المكتمل.",
                        )}
                    </p>

                    {selectedTournament.status === "upcoming" && (
                        <>
                            <h3>{say("Create a team for this tournament", "أنشئ فريقًا لهذه البطولة")}</h3>
                            <p className="member-empty">
                                {say(`The admin set each team to ${selectedTournament.team_size} members. You become the leader and approve join requests.`, `حدد المشرف حجم الفريق بـ ${selectedTournament.team_size} أعضاء. ستصبح القائد وتوافق على طلبات الانضمام.`)}
                            </p>
                            <form className="member-inline-form" onSubmit={handleCreateTournamentTeam} noValidate style={{ marginBottom: "20px" }}>
                                <label>
                                    {say("Team name", "اسم الفريق")}
                                    <input type="text" maxLength={100} value={newTournamentTeamName} onChange={(e) => setNewTournamentTeamName(e.target.value)} disabled={busy} />
                                </label>
                                <button className="member-button member-button--primary" type="submit" disabled={busy || tournamentTeams.length >= Number(selectedTournament.max_teams)}>
                                    {say("Create tournament team", "إنشاء فريق البطولة")}
                                </button>
                            </form>
                        </>
                    )}

                    {selectedTournament.status === "upcoming" && !hasMyTeamRegistered && eligibleTeamsToRegister.length > 0 && (
                        <form className="member-inline-form" onSubmit={handleRegisterInTournament} noValidate style={{ marginBottom: "20px" }}>
                            <label>
                                {say("Register your full team", "سجل فريقك المكتمل")}
                                <select value={registerTeamId} onChange={(e) => setRegisterTeamId(e.target.value)} disabled={busy}>
                                    <option value="">{say("Choose your team", "اختر فريقك")}</option>
                                    {eligibleTeamsToRegister.map((team) => <option key={team.team_id} value={team.team_id}>{team.team_name} ({team.member_count}/{team.max_members})</option>)}
                                </select>
                            </label>
                            <button className="member-button member-button--primary" type="submit" disabled={busy}>
                                {busy ? say("Registering...", "جاري التسجيل...") : `${say("Register", "تسجيل")} (${money(selectedTournament.entry_fee)})`}
                            </button>
                        </form>
                    )}

                    <h3 style={{ marginBottom: "10px" }}>
                        {say("Teams in this tournament", "الفرق في هذه البطولة")} ({tournamentTeams.length}) · {say("Registered", "المسجلة")}: {selectedTournament.registered_teams}/{selectedTournament.max_teams}
                    </h3>
                    {tournamentTeams.length === 0 ? (
                        <p className="member-empty">{say("No teams have been created for this tournament yet.", "لم يتم إنشاء فرق لهذه البطولة بعد.")}</p>
                    ) : (
                        <div className="member-list" style={{ marginBottom: "20px" }}>
                            {tournamentTeams.map((tm) => {
                                const membership = availableTeams.find((entry) => Number(entry.team_id) === Number(tm.team_id));
                                const isLeader = Boolean(membership?.is_leader);
                                const isMember = Boolean(membership?.is_member);
                                const isPending = Boolean(membership?.is_pending);
                                const team = { ...tm, name: tm.team_name, is_leader: isLeader };
                                return (
                                    <div className="member-booking-row" key={tm.team_id}>
                                        <div className="member-booking-info">
                                            <strong>{tm.team_name} {tm.is_registered && <span style={statusBadgeStyle("completed")}>{say("Registered", "مسجل")}</span>}</strong>
                                            <span>{say("Leader", "القائد")}: {tm.leader_name} · {tm.member_count}/{tm.max_members || "—"} {say("members", "أعضاء")}</span>
                                            {isLeader && <span>{say("You lead this team.", "أنت قائد هذا الفريق.")}</span>}
                                            {isMember && !isLeader && <span>{say("You are on this team.", "أنت عضو في هذا الفريق.")}</span>}
                                            {isPending && <span>{say("Your request is waiting for the team leader.", "طلبك بانتظار موافقة قائد الفريق.")}</span>}
                                            {isLeader && !tm.is_registered && selectedTournament.status === "upcoming" && (
                                                <div style={{ marginTop: "8px" }}>
                                                    <button type="button" className="member-button member-button--secondary" disabled={busy} onClick={() => handleToggleJoinRequests(team)}>
                                                        {requestsTeamId === tm.team_id ? say("Hide requests", "إخفاء الطلبات") : say("Join requests", "طلبات الانضمام")}
                                                    </button>
                                                    {(joinRequestsByTeam[tm.team_id] || []).map((request) => (
                                                        <div className="member-booking-row" key={request.join_request_id}>
                                                            <span>{request.full_name}</span>
                                                            <button type="button" className="member-button member-button--primary" disabled={busy || Number(tm.member_count) >= Number(tm.max_members)} onClick={() => handleReviewJoinRequest(team, request, "approved")}>{say("Accept", "قبول")}</button>
                                                            <button type="button" className="member-button member-button--secondary" disabled={busy} onClick={() => handleReviewJoinRequest(team, request, "rejected")}>{say("Decline", "رفض")}</button>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                        {!isMember && !isPending && selectedTournament.status === "upcoming" && !tm.is_registered && (
                                            <button type="button" className="member-button member-button--primary" disabled={busy || Number(tm.member_count) >= Number(tm.max_members)} onClick={() => handleRequestTournamentTeam(tm)}>
                                                {Number(tm.member_count) >= Number(tm.max_members) ? say("Team full", "الفريق مكتمل") : say("Request to join", "طلب الانضمام")}
                                            </button>
                                        )}
                                        {tm.is_registered && <small>{fmtDate(tm.registered_at, lang)}</small>}
                                    </div>
                                );
                            })}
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
