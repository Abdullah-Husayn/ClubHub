import { useCallback, useEffect, useMemo, useState } from "react";
import {
    addRosterMember,
    createTournamentTeam,
    fetchCurrentUser,
    fetchTeamJoinRequests,
    fetchTournamentDetail,
    fetchTournaments,
    removeTeamMember,
    requestJoinTournamentTeam,
    reviewTeamJoinRequest,
    searchMembersForTeam,
} from "../../services/tournamentApi";
import TournamentBracket from "../../components/TournamentBracket";
import "../../styles/tournamentBracket.css";

const STATUS_FILTERS = [
    { value: "", label: "All" },
    { value: "open", label: "Open" },
    { value: "full", label: "Full / Locked" },
    { value: "in_progress", label: "In Progress" },
    { value: "completed", label: "Completed" },
    { value: "cancelled", label: "Cancelled" },
];

const STATUS_LABELS = {
    draft: "Draft",
    open: "Open for Registration",
    full: "Full / Registration Closed",
    in_progress: "In Progress",
    completed: "Completed",
    cancelled: "Cancelled",
};

function fmtMoney(value) {
    return `${Number(value || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP`;
}

function getMemberId(member) {
    return Number(member?.member_id ?? member?.user_id);
}

export default function MemberTeamsTournaments() {
    const [currentUser, setCurrentUser] = useState(null);
    const [statusFilter, setStatusFilter] = useState("");
    const [tournaments, setTournaments] = useState([]);
    const [selectedId, setSelectedId] = useState(null);
    const [detail, setDetail] = useState(null);
    const [loading, setLoading] = useState(true);
    const [detailLoading, setDetailLoading] = useState(false);
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState(null);

    // Registration form state
    const [teamName, setTeamName] = useState("");
    const [memberQuery, setMemberQuery] = useState("");
    const [memberResults, setMemberResults] = useState([]);
    const [selectedRoster, setSelectedRoster] = useState([]);

    // Leader roster management state
    const [manageQuery, setManageQuery] = useState("");
    const [manageResults, setManageResults] = useState([]);
    const [joinRequests, setJoinRequests] = useState([]);

    // In-app confirmation modal (replaces window.confirm)
    const [confirmModal, setConfirmModal] = useState(null);

    const showMsg = (type, text) => setFeedback({ type, text });

    const loadList = useCallback(async () => {
        try {
            const [userRes, listRes] = await Promise.all([
                fetchCurrentUser().catch(() => null),
                fetchTournaments(statusFilter),
            ]);
            if (userRes?.user) setCurrentUser(userRes.user);
            else if (userRes?.user_id) setCurrentUser(userRes);
            const visible = listRes.filter((t) => t.status !== "draft");
            setTournaments(visible);
            setSelectedId((prev) => {
                if (prev && visible.some((t) => Number(t.tournament_id) === Number(prev))) return prev;
                return visible[0]?.tournament_id || null;
            });
        } catch (error) {
            showMsg("error", error.message || "Could not load tournaments.");
        } finally {
            setLoading(false);
        }
    }, [statusFilter]);

    const loadDetail = useCallback(async (id) => {
        if (!id) {
            setDetail(null);
            return;
        }
        try {
            const data = await fetchTournamentDetail(id);
            setDetail(data);
        } catch (error) {
            showMsg("error", error.message || "Could not load tournament details.");
        } finally {
            setDetailLoading(false);
        }
    }, []);

    useEffect(() => {
        let active = true;
        Promise.all([
            fetchCurrentUser().catch(() => null),
            fetchTournaments(statusFilter),
        ])
            .then(([userRes, listRes]) => {
                if (!active) return;
                if (userRes?.user) setCurrentUser(userRes.user);
                else if (userRes?.user_id) setCurrentUser(userRes);
                const visible = listRes.filter((t) => t.status !== "draft");
                setTournaments(visible);
                setSelectedId((prev) => {
                    if (prev && visible.some((t) => Number(t.tournament_id) === Number(prev))) return prev;
                    return visible[0]?.tournament_id || null;
                });
            })
            .catch((error) => {
                if (active) showMsg("error", error.message || "Could not load tournaments.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => { active = false; };
    }, [statusFilter]);

    useEffect(() => {
        if (!selectedId) return;
        let active = true;
        fetchTournamentDetail(selectedId)
            .then((data) => {
                if (active) setDetail(data);
            })
            .catch((error) => {
                if (active) showMsg("error", error.message || "Could not load tournament details.");
            })
            .finally(() => {
                if (active) setDetailLoading(false);
            });
        return () => { active = false; };
    }, [selectedId]);

    const myUserId = currentUser?.user_id || currentUser?.userId || null;

    const myTeam = useMemo(() => {
        if (!detail || !myUserId) return null;
        return (detail.teams || []).find((tm) => {
            if (Number(tm.head_member_id) === Number(myUserId)) return true;
            return (detail.rosters || []).some(
                (r) => Number(r.team_id) === Number(tm.team_id) && Number(r.member_id) === Number(myUserId)
            );
        }) || null;
    }, [detail, myUserId]);

    const isLeader = Boolean(myTeam && Number(myTeam.head_member_id) === Number(myUserId));
    const canRegister = Boolean(detail && detail.display_status === "open" && !myTeam && Number(detail.registered_teams || 0) < Number(detail.max_teams));

    useEffect(() => {
        if (!isLeader || !myTeam?.team_id) return;
        let active = true;
        fetchTeamJoinRequests(myTeam.team_id)
            .then((reqs) => { if (active) setJoinRequests(reqs); })
            .catch(() => { if (active) setJoinRequests([]); });
        return () => { active = false; };
    }, [isLeader, myTeam?.team_id]);

    async function handleSearchMembers(query, target) {
        if (!selectedId) return;
        try {
            const results = await searchMembersForTeam(query, selectedId);
            const filtered = results.filter((m) => {
                const id = getMemberId(m);
                if (!id) return false;
                if (myUserId && id === Number(myUserId)) return false;
                if (target === "register" && selectedRoster.some((r) => getMemberId(r) === id)) return false;
                return true;
            });
            if (target === "register") setMemberResults(filtered);
            else setManageResults(filtered);
        } catch (error) {
            showMsg("error", error.message);
        }
    }

    function addToDraftRoster(member) {
        if (!detail) return;
        const memberId = getMemberId(member);
        if (!memberId) return;
        if (myUserId && memberId === Number(myUserId)) {
            showMsg("error", "You are already included as the team leader.");
            return;
        }
        const maxExtra = Math.max(0, Number(detail.team_size || 1) - 1);
        if (selectedRoster.some((m) => getMemberId(m) === memberId)) return;
        if (selectedRoster.length >= maxExtra) {
            showMsg("error", `You can select up to ${maxExtra} additional teammate(s).`);
            return;
        }
        setSelectedRoster((prev) => [...prev, member]);
        setMemberResults((prev) => prev.filter((m) => getMemberId(m) !== memberId));
    }

    function handleRegisterTeam(e) {
        e.preventDefault();
        if (!detail || !teamName.trim()) {
            showMsg("error", "Enter a team name.");
            return;
        }
        const requiredTeammates = Math.max(0, Number(detail.team_size || 1) - 1);
        if (selectedRoster.length !== requiredTeammates) {
            showMsg("error", `Team size is ${detail.team_size}. Add exactly ${requiredTeammates} teammate(s) before registering.`);
            return;
        }
        setConfirmModal({
            title: "Confirm Team Registration",
            message: `Register "${teamName.trim()}" for ${detail.name}?\n\nAs team leader, ${fmtMoney(detail.entry_fee)} will be debited from your wallet now. Only the team leader pays fees and receives any refund or prize.`,
            confirmLabel: `Pay ${fmtMoney(detail.entry_fee)} and Register`,
            onConfirm: async () => {
                setConfirmModal(null);
                setBusy(true);
                setFeedback(null);
                try {
                    await createTournamentTeam(detail.tournament_id, {
                        name: teamName.trim(),
                        rosterMemberIds: selectedRoster.map((m) => getMemberId(m)),
                    });
                    setTeamName("");
                    setSelectedRoster([]);
                    setMemberResults([]);
                    setMemberQuery("");
                    showMsg("success", "Team registered and entry fee paid from your wallet.");
                    await Promise.all([loadList(), loadDetail(detail.tournament_id)]);
                } catch (error) {
                    showMsg("error", error.message);
                } finally {
                    setBusy(false);
                }
            },
        });
    }

    async function handleRequestJoin(teamId) {
        if (!detail) return;
        setBusy(true);
        setFeedback(null);
        try {
            await requestJoinTournamentTeam(detail.tournament_id, teamId);
            showMsg("success", "Join request sent to the team leader.");
        } catch (error) {
            showMsg("error", error.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleAddMemberToMyTeam(memberId) {
        if (!myTeam) return;
        setBusy(true);
        setFeedback(null);
        try {
            await addRosterMember(myTeam.team_id, memberId);
            setManageResults([]);
            setManageQuery("");
            showMsg("success", "Member added to your team roster.");
            await loadDetail(detail.tournament_id);
        } catch (error) {
            showMsg("error", error.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleRemoveMember(memberId) {
        if (!myTeam) return;
        setBusy(true);
        setFeedback(null);
        try {
            await removeTeamMember(myTeam.team_id, memberId);
            showMsg("success", "Member removed from roster.");
            await loadDetail(detail.tournament_id);
        } catch (error) {
            showMsg("error", error.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleDecideJoinRequest(requestId, decision) {
        if (!myTeam) return;
        setBusy(true);
        setFeedback(null);
        try {
            await reviewTeamJoinRequest(myTeam.team_id, requestId, decision);
            showMsg("success", decision === "approved" ? "Request approved." : "Request declined.");
            const reqs = await fetchTeamJoinRequests(myTeam.team_id);
            setJoinRequests(reqs);
            await loadDetail(detail.tournament_id);
        } catch (error) {
            showMsg("error", error.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem" }}>
                <div>
                    <h2 className="ch-tr-title">Tournaments and Teams</h2>
                    <p className="ch-tr-muted" style={{ margin: "0.25rem 0 0", fontSize: "0.88rem" }}>
                        Single-elimination brackets, team registration, rosters, and live match results.
                    </p>
                </div>
                <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                    {STATUS_FILTERS.map((f) => (
                        <button
                            key={f.value || "all"}
                            type="button"
                            className={`ch-tr-btn ${statusFilter === f.value ? "ch-tr-btn--primary" : ""}`}
                            onClick={() => setStatusFilter(f.value)}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>
            </div>

            {feedback && (
                <div className={`ch-tr-feedback ${feedback.type}`}>
                    {feedback.text}
                </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "0.85rem", marginBottom: "1rem" }}>
                {loading ? (
                    <p className="ch-tr-muted">Loading tournaments...</p>
                ) : tournaments.length === 0 ? (
                    <p className="ch-tr-muted">No tournaments available for this filter.</p>
                ) : (
                    tournaments.map((t) => {
                        const active = Number(t.tournament_id) === Number(selectedId);
                        return (
                            <button
                                key={t.tournament_id}
                                type="button"
                                onClick={() => setSelectedId(t.tournament_id)}
                                className={`ch-tr-card-select ${active ? "is-active" : ""}`}
                            >
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                                    <span style={{ fontWeight: 800, fontSize: "0.96rem" }}>{t.name}</span>
                                    <span className={`ch-tr-status-badge ${t.display_status || t.status}`}>
                                        {STATUS_LABELS[t.display_status || t.status] || t.status}
                                    </span>
                                </div>
                                <div className="ch-tr-muted" style={{ marginTop: "0.35rem", fontSize: "0.82rem" }}>
                                    {t.sport_name}
                                </div>
                                <div className="ch-tr-muted" style={{ marginTop: "0.25rem", fontSize: "0.8rem" }}>
                                    Teams: <strong>{t.registered_teams}/{t.max_teams}</strong> · Size: <strong>{t.team_size}</strong> · Prize: <strong>{fmtMoney(t.prize)}</strong>
                                </div>
                            </button>
                        );
                    })
                )}
            </div>

            {detailLoading && <p className="ch-tr-muted">Loading tournament details...</p>}

            {detail && !detailLoading && (
                <>
                    <div className="ch-tr-panel">
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "0.75rem" }}>
                            <div>
                                <h3 className="ch-tr-title">{detail.name}</h3>
                                <p className="ch-tr-muted" style={{ margin: "0.35rem 0 0", fontSize: "0.86rem" }}>
                                    {detail.sport_name} · {detail.team_size} member(s)/team
                                </p>
                                <p className="ch-tr-muted" style={{ margin: "0.25rem 0 0", fontSize: "0.84rem" }}>
                                    Entry Fee: <strong>{fmtMoney(detail.entry_fee)}</strong> · Winner Prize: <strong>{fmtMoney(detail.prize)}</strong>
                                </p>
                                {detail.winner_team_name && (
                                    <p style={{ margin: "0.35rem 0 0", fontSize: "0.9rem", fontWeight: 700, color: "#10b981" }}>
                                        Champion: {detail.winner_team_name}
                                    </p>
                                )}
                            </div>
                            <span className={`ch-tr-status-badge ${detail.display_status || detail.status}`}>
                                {STATUS_LABELS[detail.display_status || detail.status] || detail.status}
                            </span>
                        </div>
                        <div className="ch-tr-info-box">
                            <strong>Payment and Prize Policy:</strong> The <strong>team leader</strong> pays the entry fee for the team upon registration and is the only person who receives any refund or the winner prize.
                        </div>
                    </div>

                    {canRegister && (
                        <form className="ch-tr-panel" onSubmit={handleRegisterTeam}>
                            <h3 className="ch-tr-title" style={{ marginBottom: "0.65rem" }}>Register a Team</h3>
                            <div style={{ display: "grid", gap: "0.75rem" }}>
                                <label className="ch-tr-label" style={{ maxWidth: "360px" }}>
                                    Team Name
                                    <input className="ch-tr-input" maxLength={100} value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder="e.g. Nile Strikers" required />
                                </label>

                                {Number(detail.team_size) > 1 && (
                                    <div>
                                        <div className="ch-tr-label" style={{ marginBottom: "0.3rem" }}>
                                            Teammates
                                        </div>
                                        <div style={{ display: "flex", gap: "0.5rem", maxWidth: "460px" }}>
                                            <input
                                                className="ch-tr-input"
                                                placeholder="Search member by name or username..."
                                                value={memberQuery}
                                                onChange={(e) => setMemberQuery(e.target.value)}
                                            />
                                            <button type="button" className="ch-tr-btn" onClick={() => handleSearchMembers(memberQuery, "register")}>Search</button>
                                        </div>
                                        {memberResults.length > 0 && (
                                            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginTop: "0.5rem" }}>
                                                {memberResults.map((m) => {
                                                    const id = getMemberId(m);
                                                    return (
                                                        <button key={id} type="button" className="ch-tr-btn" onClick={() => addToDraftRoster(m)}>
                                                            + {m.full_name} ({m.user_name})
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}
                                        {selectedRoster.length > 0 && (
                                            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginTop: "0.5rem" }}>
                                                {selectedRoster.map((m) => {
                                                    const id = getMemberId(m);
                                                    return (
                                                        <button
                                                            key={id}
                                                            type="button"
                                                            className="ch-tr-btn"
                                                            style={{ borderColor: "#10b981" }}
                                                            onClick={() => setSelectedRoster((prev) => prev.filter((x) => getMemberId(x) !== id))}
                                                        >
                                                            {m.full_name} ×
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div>
                                    <button type="submit" className="ch-tr-btn ch-tr-btn--primary" disabled={busy}>
                                        Pay {fmtMoney(detail.entry_fee)} and Register Team
                                    </button>
                                </div>
                            </div>
                        </form>
                    )}

                    {myTeam && isLeader && detail.display_status === "open" && (
                        <div className="ch-tr-panel">
                            <h3 className="ch-tr-title" style={{ marginBottom: "0.5rem" }}>Manage My Team Roster: {myTeam.team_name || myTeam.name}</h3>
                            <div style={{ display: "flex", gap: "0.5rem", maxWidth: "460px", marginBottom: "0.6rem" }}>
                                <input
                                    className="ch-tr-input"
                                    placeholder="Add teammate by name or username..."
                                    value={manageQuery}
                                    onChange={(e) => setManageQuery(e.target.value)}
                                />
                                <button type="button" className="ch-tr-btn" onClick={() => handleSearchMembers(manageQuery, "manage")}>Search</button>
                            </div>
                            {manageResults.length > 0 && (
                                <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginBottom: "0.6rem" }}>
                                    {manageResults.map((m) => {
                                        const id = getMemberId(m);
                                        return (
                                            <button key={id} type="button" className="ch-tr-btn ch-tr-btn--primary" disabled={busy} onClick={() => handleAddMemberToMyTeam(id)}>
                                                Add {m.full_name}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                            {joinRequests.length > 0 && (
                                <div style={{ marginTop: "0.6rem" }}>
                                    <h4 className="ch-tr-title" style={{ marginBottom: "0.4rem" }}>Pending Join Requests</h4>
                                    {joinRequests.map((req) => (
                                        <div key={req.join_request_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", padding: "0.4rem 0", borderBottom: "1px solid var(--border-card, #e2e8f0)" }}>
                                            <span>{req.full_name} ({req.user_name})</span>
                                            <div style={{ display: "flex", gap: "0.4rem" }}>
                                                <button type="button" className="ch-tr-btn ch-tr-btn--primary" disabled={busy} onClick={() => handleDecideJoinRequest(req.join_request_id, "approved")}>Approve</button>
                                                <button type="button" className="ch-tr-btn" disabled={busy} onClick={() => handleDecideJoinRequest(req.join_request_id, "rejected")}>Decline</button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    <div className="ch-tr-panel">
                        <h3 className="ch-tr-title" style={{ marginBottom: "0.4rem" }}>Single-Elimination Bracket</h3>
                        <TournamentBracket
                            matches={detail.matches || []}
                            maxTeams={detail.max_teams}
                            winnerTeamName={detail.winner_team_name}
                        />
                    </div>

                    <div className="ch-tr-panel">
                        <h3 className="ch-tr-title" style={{ marginBottom: "0.65rem" }}>Teams and Rosters ({(detail.teams || []).length}/{detail.max_teams})</h3>
                        {(detail.teams || []).length === 0 ? (
                            <p className="ch-tr-muted" style={{ fontSize: "0.88rem" }}>No teams have registered yet.</p>
                        ) : (
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: "0.75rem" }}>
                                {(detail.teams || []).map((tm) => {
                                    const roster = (detail.rosters || []).filter((r) => Number(r.team_id) === Number(tm.team_id));
                                    const isMyTeamCard = myTeam && Number(myTeam.team_id) === Number(tm.team_id);
                                    const canAskToJoin = detail.display_status === "open" && !myTeam && Number(tm.member_count) < Number(tm.max_members);
                                    return (
                                        <div key={tm.team_id} className="ch-tr-team-card">
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.4rem" }}>
                                                <strong>{tm.team_name || tm.name}</strong>
                                                <span className="ch-tr-muted" style={{ fontSize: "0.75rem" }}>{tm.member_count}/{tm.max_members}</span>
                                            </div>
                                            <div className="ch-tr-muted" style={{ fontSize: "0.78rem", marginTop: "0.2rem" }}>
                                                Leader: {tm.leader_name || tm.head_name || "—"} {tm.is_eliminated ? "· Eliminated" : ""}
                                            </div>
                                            {isMyTeamCard && (
                                                <div style={{ fontSize: "0.76rem", color: "#10b981", marginTop: "0.2rem", fontWeight: 600 }}>
                                                    Your team {isLeader ? `· Paid ${fmtMoney(tm.amount_paid)}` : ""}
                                                </div>
                                            )}
                                            <ul style={{ margin: "0.5rem 0 0", paddingLeft: "1.1rem", fontSize: "0.8rem" }}>
                                                {roster.map((member) => (
                                                    <li key={member.member_id} style={{ marginBottom: "0.18rem" }}>
                                                        {member.full_name} {member.is_leader ? "(Leader)" : ""}
                                                        {isMyTeamCard && isLeader && !member.is_leader && detail.display_status === "open" && (
                                                            <button
                                                                type="button"
                                                                style={{ marginLeft: "0.4rem", border: "none", background: "transparent", color: "#ef4444", cursor: "pointer", fontSize: "0.74rem" }}
                                                                onClick={() => handleRemoveMember(member.member_id)}
                                                            >
                                                                remove
                                                            </button>
                                                        )}
                                                    </li>
                                                ))}
                                            </ul>
                                            {canAskToJoin && (
                                                <button type="button" className="ch-tr-btn" style={{ marginTop: "0.55rem", width: "100%" }} disabled={busy} onClick={() => handleRequestJoin(tm.team_id)}>
                                                    Request to Join
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </>
            )}

            {confirmModal && (
                <div className="ch-tr-modal-backdrop" role="dialog" aria-modal="true">
                    <div className="ch-tr-modal">
                        <h3>{confirmModal.title}</h3>
                        <p>{confirmModal.message}</p>
                        <div className="ch-tr-modal-actions">
                            <button type="button" className="ch-tr-btn" onClick={() => setConfirmModal(null)}>Cancel</button>
                            <button type="button" className="ch-tr-btn ch-tr-btn--primary" onClick={confirmModal.onConfirm}>
                                {confirmModal.confirmLabel}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
