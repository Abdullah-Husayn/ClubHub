import { useState, useEffect, useCallback } from "react";
import { useConfirm } from "../../components/ConfirmProvider";
import {
    fetchAllTeams,
    fetchTeamJoinRequests,
    fetchCurrentUser,
    fetchTournamentDetail,
    fetchTournaments,
    createTournamentTeam,
    requestJoinTournamentTeam,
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

const timeHHmm = (value, fallback = "00:00") => {
    if (!value) return fallback;
    const text = String(value);
    return text.match(/T(\d{2}:\d{2})/)?.[1] || text.slice(0, 5);
};

const isAcceptingTeams = (tournament) => {
    if (!tournament || tournament.status === "cancelled" ||
        tournament.winner_team_id || tournament.winner_team_name) return false;
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
    const now = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const localNow = `${now.year}-${now.month}-${now.day}T${now.hour}:${now.minute}`;
    const startDate = String(tournament.start_date || "").slice(0, 10);
    const startTime = timeHHmm(tournament.start_time);
    return Boolean(startDate) && `${startDate}T${startTime}` > localNow;
};

export default function MemberTeamsTournaments({ lang, onDataChanged }) {
    const say = (en, ar) => (lang === "ar" ? ar : en);
    const confirm = useConfirm();

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState(null);

    // Tournament teams and their join requests
    const [requestsTeamId, setRequestsTeamId] = useState(null);
    const [joinRequestsByTeam, setJoinRequestsByTeam] = useState({});

    // Tournaments state
    const [statusFilter, setStatusFilter] = useState("");
    const [tournaments, setTournaments] = useState([]);
    const [selectedTournament, setSelectedTournament] = useState(null);
    const [availableTeams, setAvailableTeams] = useState([]);
    const [newTournamentTeamName, setNewTournamentTeamName] = useState("");
    const [realBalance, setRealBalance] = useState(null);

    useEffect(() => {
        if (!feedback) return undefined;
        const timer = window.setTimeout(() => setFeedback(null), 4500);
        return () => window.clearTimeout(timer);
    }, [feedback]);

    const loadTournamentsData = useCallback(async () => {
        setLoading(true);
        try {
            const [list, all, me] = await Promise.all([
                fetchTournaments(statusFilter),
                fetchAllTeams(),
                fetchCurrentUser().catch(() => null),
            ]);
            setTournaments(list);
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
        loadTournamentsData();
    }, [loadTournamentsData]);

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
            const [requests, all, detail] = await Promise.all([
                fetchTeamJoinRequests(team.team_id),
                fetchAllTeams(),
                selectedTournament ? fetchTournamentDetail(selectedTournament.tournament_id) : Promise.resolve(null),
            ]);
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
        const accepted = await confirm({
            title: say("Create and register team", "إنشاء الفريق وتسجيله"),
            message: say(
                `Creating this team registers it for ${selectedTournament.name} and charges the entry fee of ${money(selectedTournament.entry_fee)} to your wallet. If the tournament is cancelled, the fee is refunded to the team leader. Other members can request to join for free.`,
                `إنشاء الفريق يسجله في بطولة ${selectedTournament.name} ويخصم رسوم الاشتراك ${money(selectedTournament.entry_fee)} من محفظتك. إذا أُلغيت البطولة، تُرد الرسوم إلى قائد الفريق. يمكن للأعضاء الآخرين طلب الانضمام مجانًا.`,
            ),
            confirmLabel: say("Create team and pay", "إنشاء الفريق والدفع"),
            cancelLabel: say("Cancel", "إلغاء"),
        });
        if (!accepted) { setBusy(false); return; }
        try {
            const team = await createTournamentTeam(selectedTournament.tournament_id, {
                name: newTournamentTeamName.trim(),
            });
            if (team.new_wallet_balance !== undefined) setRealBalance(Number(team.new_wallet_balance));
            setNewTournamentTeamName("");
            const [detail, all] = await Promise.all([
                fetchTournamentDetail(selectedTournament.tournament_id),
                fetchAllTeams(),
            ]);
            setSelectedTournament(detail);
            setAvailableTeams(all);
            setFeedback({ type: "success", text: say(`Team "${team.name}" created and registered. You paid ${money(team.amount_paid)} and are its leader.`, `تم إنشاء وتسجيل فريق "${team.name}". دفعت ${money(team.amount_paid)} وأصبحت قائده.`) });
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
                        {tournaments.map((tr) => {
                            const isOpenForRegistration = isAcceptingTeams(tr);
                            const displayStatus = isOpenForRegistration && tr.status === "completed" ? "in_progress" : tr.status;
                            return (
                            <article className="member-booking-row" key={tr.tournament_id}>
                                <div className="member-booking-info">
                                    <strong>
                                        {tr.name}{" "}
                                        <span style={statusBadgeStyle(displayStatus)}>
                                            {displayStatus.replace("_", " ")}
                                        </span>
                                    </strong>
                                    <span>
                                        {tr.sport_name} · {say("Single elimination", "خروج المغلوب")} · {fmtDate(tr.start_date, lang)} –{" "}
                                        {fmtDate(tr.end_date, lang)}
                                    </span>
                                    <span>
                                        {say("Teams", "الفرق")}: {tr.registered_teams}/{tr.max_teams} ·{" "}
                                        {say("Entry fee", "رسوم الاشتراك")}: {money(tr.entry_fee)} ·{" "}
                                        {say("Prize", "الجائزة")}: {money(tr.prize)}
                                        {tr.winner_team_name ? ` · ${say("Winner", "الفائز")}: ${tr.winner_team_name}` : ""}
                                    </span>
                                </div>
                                {isOpenForRegistration && <button
                                    type="button"
                                    className="member-button member-button--primary"
                                    disabled={busy}
                                    onClick={() => handleOpenTournament(tr.tournament_id)}
                                >
                                    {say("View & register", "\u0639\u0631\u0636 \u0648\u062a\u0633\u062c\u064a\u0644")}
                                </button>}
                            </article>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Selected Tournament Detail */}
            {selectedTournament && (() => {
                const selectedOpenForRegistration = isAcceptingTeams(selectedTournament);
                const selectedStatus = selectedOpenForRegistration && selectedTournament.status === "completed" ? "in_progress" : selectedTournament.status;
                return (
                <section className="member-panel member-feature-panel">
                    <div className="member-panel-heading">
                        <div>
                            <h2>
                                {selectedTournament.name}{" "}
                                <span style={statusBadgeStyle(selectedStatus)}>
                                    {selectedStatus.replace("_", " ")}
                                </span>
                            </h2>
                            <p>
                                {selectedTournament.sport_name} · {say("Single elimination", "خروج المغلوب")} ·{" "}
                                {fmtDate(selectedTournament.start_date, lang)} –{" "}
                                {fmtDate(selectedTournament.end_date, lang)} ·{" "}
                                {say("Team size", "حجم الفريق")}: {selectedTournament.team_size} ·{" "}
                                {say("Entry fee", "رسوم الاشتراك")}: {money(selectedTournament.entry_fee)} ·{" "}
                                {say("Prize", "الجائزة")}: {money(selectedTournament.prize)}
                                {selectedTournament.winner_team_name ? ` · ${say("Winner", "الفائز")}: ${selectedTournament.winner_team_name}` : ""}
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

                    {selectedOpenForRegistration && (
                        <>
                            <p className="member-empty">
                                {say(
                                    "The team leader pays the entry fee once when creating the team. Teams and members can register until the tournament start time. Registration closes when the tournament begins. Other members can request to join for free before then and wait for the leader's decision.",
                                    "يدفع قائد الفريق رسوم الاشتراك مرة واحدة عند إنشاء الفريق. يمكنك إنشاء فريق أو الانضمام إليه ما دامت البطولة قادمة أو جارية، حتى تاريخ انتهائها أو تحديد الفائز. ويمكن للأعضاء الآخرين طلب الانضمام مجانًا وانتظار قرار القائد.",
                                )}
                            </p>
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
                                            {isLeader && selectedOpenForRegistration && (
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
                                        {!isMember && !isPending && selectedOpenForRegistration && (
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
                                            {say("Referee", "المحكم")}: {m.referee_name}

                                            {m.result ? ` · ${say("Result", "النتيجة")}: ${m.result}` : ""}
                                        </span>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
                );
            })()}
        </div>
    );
}
