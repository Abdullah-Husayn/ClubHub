import { useCallback, useEffect, useMemo, useState } from "react";
import {
    cancelTournament,
    createReferee,
    createTournament,
    fetchTournamentsData,
    publishTournament,
    recordMatchResult,
    startTournamentMatch,
    updateTournament,
} from "../../services/adminApi";
import TournamentBracket from "../../components/TournamentBracket";
import "../../styles/tournamentBracket.css";

const CAPACITIES = [2, 4, 8, 16];

const STATUS_LABELS = {
    draft: "Draft",
    open: "Open for Registration",
    full: "Full / Registration Closed",
    in_progress: "In Progress",
    completed: "Completed",
    cancelled: "Cancelled",
};

function emptyTournamentForm(defaultSportId = "") {
    return {
        name: "",
        sportId: defaultSportId ? String(defaultSportId) : "",
        entryFee: "0",
        prize: "0",
        maxTeams: "4",
        teamSize: "5",
    };
}

function fmtMoney(value) {
    return `${Number(value || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP`;
}

function StatusBadge({ status }) {
    const safeClass = STATUS_LABELS[status] ? status : "draft";
    return (
        <span className={`ch-tr-status-badge ${safeClass}`}>
            {STATUS_LABELS[status] || status || "Unknown"}
        </span>
    );
}

export default function TournamentsSection({ sports = [], courts = [], showFeedback }) {
    const [tab, setTab] = useState("tournaments");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [workspace, setWorkspace] = useState({ tournaments: [], teams: [], matches: [], referees: [], audit: [] });
    const [selectedTournamentId, setSelectedTournamentId] = useState(null);
    const [editingTournamentId, setEditingTournamentId] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState(() => emptyTournamentForm(sports[0]?.sport_id));

    const [selectedMatchId, setSelectedMatchId] = useState(null);
    const [selectedRefereeId, setSelectedRefereeId] = useState("");
    const [selectedCourtId, setSelectedCourtId] = useState("");
    const [scoreForm, setScoreForm] = useState({ team1Score: "", team2Score: "" });
    const [refForm, setRefForm] = useState({ firstName: "", lastName: "", phone: "", salary: "0", sportId: "" });

    // In-app confirmation modal
    const [confirmModal, setConfirmModal] = useState(null);

    const load = useCallback(async () => {
        try {
            const data = await fetchTournamentsData();
            setWorkspace(data);
            setSelectedTournamentId((prev) => {
                if (prev && data.tournaments.some((t) => Number(t.tournament_id) === Number(prev))) return prev;
                return data.tournaments[0]?.tournament_id || null;
            });
        } catch (error) {
            showFeedback?.("error", error.message || "Could not load tournaments.");
        } finally {
            setLoading(false);
        }
    }, [showFeedback]);

    useEffect(() => {
        let active = true;
        fetchTournamentsData()
            .then((data) => {
                if (!active) return;
                setWorkspace(data);
                setSelectedTournamentId((prev) => {
                    if (prev && data.tournaments.some((t) => Number(t.tournament_id) === Number(prev))) return prev;
                    return data.tournaments[0]?.tournament_id || null;
                });
            })
            .catch((error) => {
                if (active) showFeedback?.("error", error.message || "Could not load tournaments.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => { active = false; };
    }, [showFeedback]);

    const selectedTournament = useMemo(
        () => workspace.tournaments.find((t) => Number(t.tournament_id) === Number(selectedTournamentId)) || null,
        [workspace.tournaments, selectedTournamentId]
    );

    const tournamentTeams = useMemo(
        () => workspace.teams.filter((tm) => Number(tm.tournament_id) === Number(selectedTournamentId)),
        [workspace.teams, selectedTournamentId]
    );

    const tournamentMatches = useMemo(
        () => workspace.matches.filter((m) => Number(m.tournament_id) === Number(selectedTournamentId)),
        [workspace.matches, selectedTournamentId]
    );

    const tournamentAudit = useMemo(
        () => workspace.audit.filter((a) => !selectedTournamentId || Number(a.tournament_id) === Number(selectedTournamentId)),
        [workspace.audit, selectedTournamentId]
    );

    const selectedMatch = useMemo(
        () => tournamentMatches.find((m) => Number(m.match_id) === Number(selectedMatchId)) || null,
        [tournamentMatches, selectedMatchId]
    );

    const compatibleCourts = useMemo(() => {
        if (!selectedTournament) return [];
        return courts.filter(
            (c) => Number(c.sport_id) === Number(selectedTournament.sport_id) && c.status !== "closed"
        );
    }, [courts, selectedTournament]);

    const compatibleReferees = useMemo(() => {
        if (!selectedTournament) return [];
        return workspace.referees.filter(
            (r) => Number(r.sport_id) === Number(selectedTournament.sport_id) && r.is_available
        );
    }, [workspace.referees, selectedTournament]);

    function handleSelectMatch(match) {
        setSelectedMatchId(match.match_id);
        setSelectedCourtId(
            match.court_id
                ? String(match.court_id)
                : (compatibleCourts[0]?.court_id ? String(compatibleCourts[0].court_id) : "")
        );
        setSelectedRefereeId(
            match.referee_id
                ? String(match.referee_id)
                : (compatibleReferees[0]?.referee_id ? String(compatibleReferees[0].referee_id) : "")
        );
        setScoreForm({
            team1Score: match.team1_score !== null && match.team1_score !== undefined ? String(match.team1_score) : "",
            team2Score: match.team2_score !== null && match.team2_score !== undefined ? String(match.team2_score) : "",
        });
    }

    async function handleRefresh() {
        setRefreshing(true);
        try {
            await load();
            showFeedback?.("success", "Tournaments refreshed.");
        } finally {
            setRefreshing(false);
        }
    }

    function openCreateForm() {
        setEditingTournamentId(null);
        setForm(emptyTournamentForm(sports[0]?.sport_id || ""));
        setShowForm(true);
    }

    function openEditForm(t) {
        setEditingTournamentId(t.tournament_id);
        setForm({
            name: t.name || "",
            sportId: String(t.sport_id || ""),
            entryFee: String(t.entry_fee ?? 0),
            prize: String(t.prize ?? 0),
            maxTeams: String(t.max_teams || 4),
            teamSize: String(t.team_size || 5),
        });
        setShowForm(true);
    }

    function validateTournamentForm() {
        if (!form.name.trim()) return "Enter a tournament name.";
        if (!form.sportId) return "Select a sport.";
        const fee = Number(form.entryFee);
        const prize = Number(form.prize);
        if (!Number.isFinite(fee) || fee < 0) return "Entry fee must be 0 or greater.";
        if (!Number.isFinite(prize) || prize < 0) return "Prize must be 0 or greater.";
        if (!CAPACITIES.includes(Number(form.maxTeams))) return "Number of teams must be 2, 4, 8, or 16.";
        const size = Number(form.teamSize);
        if (!Number.isInteger(size) || size < 1 || size > 11) return "Members per team must be between 1 and 11.";
        return null;
    }

    async function handleSaveTournament(e) {
        e.preventDefault();
        const errMsg = validateTournamentForm();
        if (errMsg) {
            showFeedback?.("error", errMsg);
            return;
        }
        setBusy(true);
        try {
            if (editingTournamentId) {
                const payload = selectedTournament?.status === "draft"
                    ? form
                    : { name: form.name };
                await updateTournament(editingTournamentId, payload);
                showFeedback?.("success", "Tournament updated.");
            } else {
                const res = await createTournament(form);
                if (res.tournament?.tournament_id) setSelectedTournamentId(res.tournament.tournament_id);
                showFeedback?.("success", "Draft tournament created.");
            }
            setShowForm(false);
            setEditingTournamentId(null);
            await load();
        } catch (error) {
            showFeedback?.("error", error.message);
        } finally {
            setBusy(false);
        }
    }

    function requestPublish(t) {
        setConfirmModal({
            title: "Publish Tournament",
            message: `Publish "${t.name}" and reserve ${fmtMoney(t.prize)} from your admin wallet for the winner prize?`,
            confirmLabel: "Publish",
            confirmVariant: "primary",
            onConfirm: async () => {
                setConfirmModal(null);
                setBusy(true);
                try {
                    await publishTournament(t.tournament_id);
                    showFeedback?.("success", `"${t.name}" is now open for registration and the prize has been reserved.`);
                    await load();
                } catch (error) {
                    showFeedback?.("error", error.message);
                } finally {
                    setBusy(false);
                }
            },
        });
    }

    function requestCancel(t) {
        setConfirmModal({
            title: "Cancel Tournament",
            message: `Cancel "${t.name}"?\n\nThis will refund all paid team entry fees to team leaders and release any reserved prize funds back to the admin wallet.`,
            confirmLabel: "Cancel and Refund",
            confirmVariant: "danger",
            onConfirm: async () => {
                setConfirmModal(null);
                setBusy(true);
                try {
                    await cancelTournament(t.tournament_id);
                    showFeedback?.("success", `"${t.name}" cancelled. Entry fees refunded and reserved prize released.`);
                    setSelectedMatchId(null);
                    await load();
                } catch (error) {
                    showFeedback?.("error", error.message);
                } finally {
                    setBusy(false);
                }
            },
        });
    }

    async function handleStartMatch() {
        if (!selectedMatch) return;
        const courtId = selectedCourtId || (compatibleCourts[0]?.court_id ? String(compatibleCourts[0].court_id) : "");
        const refId = selectedRefereeId || (compatibleReferees[0]?.referee_id ? String(compatibleReferees[0].referee_id) : "");
        if (!courtId) {
            showFeedback?.("error", "Select an available court for this sport before starting the match.");
            return;
        }
        if (!refId) {
            showFeedback?.("error", "Select an available referee for this sport before starting the match.");
            return;
        }
        setBusy(true);
        try {
            await startTournamentMatch(selectedMatch.match_id, refId, courtId);
            showFeedback?.("success", "Match started.");
            await load();
        } catch (error) {
            showFeedback?.("error", error.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleRecordScore() {
        if (!selectedMatch) return;
        const s1 = Number(scoreForm.team1Score);
        const s2 = Number(scoreForm.team2Score);
        if (scoreForm.team1Score === "" || scoreForm.team2Score === "" || !Number.isInteger(s1) || !Number.isInteger(s2) || s1 < 0 || s2 < 0) {
            showFeedback?.("error", "Enter non-negative whole-number scores for both teams.");
            return;
        }
        if (s1 === s2) {
            showFeedback?.("error", "Ties are not allowed. Every match must have a winner.");
            return;
        }

        setBusy(true);
        try {
            await recordMatchResult(selectedMatch.match_id, {
                team1Score: s1,
                team2Score: s2,
                finalize: true,
            });
            showFeedback?.("success", "Match result submitted and locked.");
            await load();
        } catch (error) {
            showFeedback?.("error", error.message);
        } finally {
            setBusy(false);
        }
    }

    async function handleCreateReferee(e) {
        e.preventDefault();
        if (!refForm.firstName.trim() || !refForm.lastName.trim() || !refForm.phone.trim() || !refForm.sportId) {
            showFeedback?.("error", "Enter referee name, phone, and sport.");
            return;
        }
        setBusy(true);
        try {
            await createReferee({
                firstName: refForm.firstName.trim(),
                lastName: refForm.lastName.trim(),
                phone: refForm.phone.trim(),
                salary: Number(refForm.salary || 0),
                sportId: Number(refForm.sportId),
            });
            setRefForm({ firstName: "", lastName: "", phone: "", salary: "0", sportId: "" });
            showFeedback?.("success", "Referee added.");
            await load();
        } catch (error) {
            showFeedback?.("error", error.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem" }}>
                <div>
                    <h2 className="ch-tr-title">Single-Elimination Tournaments</h2>
                    <p className="ch-tr-muted" style={{ margin: "0.25rem 0 0", fontSize: "0.88rem" }}>
                        Manage brackets, prize reservations, match results, and audit logs.
                    </p>
                </div>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <button type="button" className="ch-tr-btn" disabled={refreshing || busy} onClick={handleRefresh}>
                        {refreshing ? "Refreshing..." : "Refresh"}
                    </button>
                    <button type="button" className={`ch-tr-btn ${tab === "tournaments" ? "ch-tr-btn--primary" : ""}`} onClick={() => setTab("tournaments")}>Tournaments</button>
                    <button type="button" className={`ch-tr-btn ${tab === "audit" ? "ch-tr-btn--primary" : ""}`} onClick={() => setTab("audit")}>Audit Trail</button>
                    <button type="button" className={`ch-tr-btn ${tab === "referees" ? "ch-tr-btn--primary" : ""}`} onClick={() => setTab("referees")}>Referees</button>
                    <button type="button" className="ch-tr-btn ch-tr-btn--primary" onClick={openCreateForm}>+ New Tournament</button>
                </div>
            </div>

            {showForm && (
                <form className="ch-tr-panel" onSubmit={handleSaveTournament}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.9rem" }}>
                        <h3 className="ch-tr-title">{editingTournamentId ? "Edit Tournament" : "Create Draft Tournament"}</h3>
                        <button type="button" className="ch-tr-btn" onClick={() => { setShowForm(false); setEditingTournamentId(null); }}>Close</button>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "0.85rem" }}>
                        <label className="ch-tr-label">
                            Tournament Name
                            <input className="ch-tr-input" maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                        </label>
                        <label className="ch-tr-label">
                            Sport
                            <select
                                className="ch-tr-input"
                                value={form.sportId}
                                disabled={Boolean(editingTournamentId && selectedTournament?.status !== "draft")}
                                onChange={(e) => setForm({ ...form, sportId: e.target.value })}
                                required
                            >
                                <option value="">Select sport...</option>
                                {sports.map((s) => (
                                    <option key={s.sport_id} value={s.sport_id}>{s.name}</option>
                                ))}
                            </select>
                        </label>
                        <label className="ch-tr-label">
                            Entry Fee per Team
                            <input type="number" min="0" step="0.01" className="ch-tr-input" disabled={Boolean(editingTournamentId && selectedTournament?.status !== "draft")} value={form.entryFee} onChange={(e) => setForm({ ...form, entryFee: e.target.value })} required />
                        </label>
                        <label className="ch-tr-label">
                            Winner Prize
                            <input type="number" min="0" step="0.01" className="ch-tr-input" disabled={Boolean(editingTournamentId && selectedTournament?.status !== "draft")} value={form.prize} onChange={(e) => setForm({ ...form, prize: e.target.value })} required />
                        </label>
                        <label className="ch-tr-label">
                            Number of Teams
                            <select className="ch-tr-input" disabled={Boolean(editingTournamentId && selectedTournament?.status !== "draft")} value={form.maxTeams} onChange={(e) => setForm({ ...form, maxTeams: e.target.value })}>
                                {CAPACITIES.map((cap) => (
                                    <option key={cap} value={cap}>{cap} teams</option>
                                ))}
                            </select>
                        </label>
                        <label className="ch-tr-label">
                            Members per Team
                            <input type="number" min="1" max="11" step="1" className="ch-tr-input" disabled={Boolean(editingTournamentId && selectedTournament?.status !== "draft")} value={form.teamSize} onChange={(e) => setForm({ ...form, teamSize: e.target.value })} required />
                        </label>
                    </div>
                    <div style={{ marginTop: "0.95rem", display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                        <button type="button" className="ch-tr-btn" onClick={() => { setShowForm(false); setEditingTournamentId(null); }}>Cancel</button>
                        <button type="submit" className="ch-tr-btn ch-tr-btn--primary" disabled={busy}>{editingTournamentId ? "Save Changes" : "Create Draft"}</button>
                    </div>
                </form>
            )}

            {tab === "tournaments" && (
                <>
                    <div className="ch-tr-panel">
                        <h3 className="ch-tr-title" style={{ marginBottom: "0.75rem" }}>All Tournaments</h3>
                        {loading ? (
                            <p className="ch-tr-muted">Loading tournaments...</p>
                        ) : workspace.tournaments.length === 0 ? (
                            <p className="ch-tr-muted">No tournaments yet. Click &ldquo;+ New Tournament&rdquo; to create one.</p>
                        ) : (
                            <div style={{ overflowX: "auto" }}>
                                <table className="ch-tr-table">
                                    <thead>
                                        <tr>
                                            <th>Name</th>
                                            <th>Sport</th>
                                            <th>Teams</th>
                                            <th>Fee / Prize</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {workspace.tournaments.map((t) => {
                                            const active = Number(t.tournament_id) === Number(selectedTournamentId);
                                            return (
                                                <tr
                                                    key={t.tournament_id}
                                                    onClick={() => { setSelectedTournamentId(t.tournament_id); setSelectedMatchId(null); }}
                                                    className={active ? "is-active" : ""}
                                                    style={{ cursor: "pointer" }}
                                                >
                                                    <td style={{ fontWeight: 700 }}>{t.name}</td>
                                                    <td>{t.sport_name}</td>
                                                    <td>{t.registered_teams}/{t.max_teams}</td>
                                                    <td style={{ whiteSpace: "nowrap" }}>{fmtMoney(t.entry_fee)} / {fmtMoney(t.prize)}</td>
                                                    <td><StatusBadge status={t.display_status || t.status} /></td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {selectedTournament && (
                        <>
                            <div className="ch-tr-panel">
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "0.75rem" }}>
                                    <div>
                                        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                                            <h3 className="ch-tr-title">{selectedTournament.name}</h3>
                                            <StatusBadge status={selectedTournament.display_status || selectedTournament.status} />
                                        </div>
                                        <p className="ch-tr-muted" style={{ margin: "0.35rem 0 0", fontSize: "0.86rem" }}>
                                            {selectedTournament.sport_name} · {selectedTournament.team_size} players/team
                                        </p>
                                        <p className="ch-tr-muted" style={{ margin: "0.25rem 0 0", fontSize: "0.84rem" }}>
                                            Entry Fee: <strong>{fmtMoney(selectedTournament.entry_fee)}</strong> · Prize: <strong>{fmtMoney(selectedTournament.prize)}</strong> · Reserved Prize: <strong>{fmtMoney(selectedTournament.reserved_prize_amount)}</strong>
                                            {selectedTournament.winner_team_name ? ` · Champion: ${selectedTournament.winner_team_name}` : ""}
                                        </p>
                                    </div>
                                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                                        {selectedTournament.status === "draft" && (
                                            <button type="button" className="ch-tr-btn ch-tr-btn--primary" disabled={busy} onClick={() => requestPublish(selectedTournament)}>
                                                Publish and Reserve Prize
                                            </button>
                                        )}
                                        {!["completed", "cancelled"].includes(selectedTournament.status) && (
                                            <>
                                                <button type="button" className="ch-tr-btn" disabled={busy} onClick={() => openEditForm(selectedTournament)}>
                                                    Edit
                                                </button>
                                                <button type="button" className="ch-tr-btn ch-tr-btn--danger" disabled={busy} onClick={() => requestCancel(selectedTournament)}>
                                                    Cancel and Refund
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="ch-tr-panel">
                                <h3 className="ch-tr-title" style={{ marginBottom: "0.35rem" }}>Bracket and Matches</h3>
                                <p className="ch-tr-muted" style={{ margin: "0 0 0.5rem", fontSize: "0.82rem" }}>
                                    Click any bracket match to start it or record its final score.
                                </p>
                                <TournamentBracket
                                    matches={tournamentMatches}
                                    maxTeams={selectedTournament.max_teams}
                                    winnerTeamName={selectedTournament.winner_team_name}
                                    selectedMatchId={selectedMatchId}
                                    onSelectMatch={handleSelectMatch}
                                />
                            </div>

                            {selectedMatch && (
                                <div className="ch-tr-panel">
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.75rem" }}>
                                        <h3 className="ch-tr-title">
                                            {selectedMatch.round} #{selectedMatch.slot_number || 1}: {selectedMatch.team1_name || "TBD"} vs {selectedMatch.team2_name || "TBD"}
                                        </h3>
                                        <button type="button" className="ch-tr-btn" onClick={() => setSelectedMatchId(null)}>Close Match</button>
                                    </div>

                                    {(!selectedMatch.team1_id || !selectedMatch.team2_id) ? (
                                        <p className="ch-tr-muted" style={{ fontSize: "0.88rem" }}>
                                            Both participants must win their prior bracket matches before this match can start.
                                        </p>
                                    ) : ["pending", "scheduled"].includes(selectedMatch.status) ? (
                                        <div style={{ display: "grid", gap: "0.75rem", maxWidth: "560px" }}>
                                            <p className="ch-tr-muted" style={{ margin: 0, fontSize: "0.88rem" }}>
                                                Assign a court and referee, then start the match before recording scores.
                                            </p>
                                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "0.75rem" }}>
                                                <label className="ch-tr-label">
                                                    Court
                                                    <select
                                                        className="ch-tr-input"
                                                        value={selectedCourtId}
                                                        onChange={(e) => setSelectedCourtId(e.target.value)}
                                                        required
                                                    >
                                                        {compatibleCourts.length === 0 ? (
                                                            <option value="">No available courts for this sport</option>
                                                        ) : (
                                                            compatibleCourts.map((c) => (
                                                                <option key={c.court_id} value={c.court_id}>
                                                                    {c.name}
                                                                </option>
                                                            ))
                                                        )}
                                                    </select>
                                                </label>
                                                <label className="ch-tr-label">
                                                    Referee
                                                    <select
                                                        className="ch-tr-input"
                                                        value={selectedRefereeId}
                                                        onChange={(e) => setSelectedRefereeId(e.target.value)}
                                                        required
                                                    >
                                                        {compatibleReferees.length === 0 ? (
                                                            <option value="">No available referees for this sport</option>
                                                        ) : (
                                                            compatibleReferees.map((r) => (
                                                                <option key={r.referee_id} value={r.referee_id}>
                                                                    {r.first_name} {r.last_name}
                                                                </option>
                                                            ))
                                                        )}
                                                    </select>
                                                </label>
                                            </div>
                                            <div>
                                                <button
                                                    type="button"
                                                    className="ch-tr-btn ch-tr-btn--amber"
                                                    disabled={busy || compatibleCourts.length === 0 || compatibleReferees.length === 0}
                                                    onClick={handleStartMatch}
                                                >
                                                    Start Match
                                                </button>
                                            </div>
                                        </div>
                                    ) : selectedMatch.status === "completed" ? (
                                        <div className="ch-tr-info-box" style={{ marginTop: 0 }}>
                                            <div style={{ fontWeight: 700, fontSize: "0.95rem", marginBottom: "0.25rem" }}>
                                                {selectedMatch.team1_name} {selectedMatch.team1_score} – {selectedMatch.team2_score} {selectedMatch.team2_name}
                                            </div>
                                            <div>
                                                Winner: <strong>{selectedMatch.winner_team_name || "—"}</strong>
                                                {selectedMatch.court_name ? ` · Court: ${selectedMatch.court_name}` : ""}
                                                {selectedMatch.referee_name ? ` · Referee: ${selectedMatch.referee_name}` : ""}
                                            </div>
                                            <div style={{ marginTop: "0.3rem", opacity: 0.85 }}>
                                                Final result submitted and locked.
                                            </div>
                                        </div>
                                    ) : (
                                        <div style={{ display: "grid", gap: "0.75rem", maxWidth: "460px" }}>
                                            {(selectedMatch.court_name || selectedMatch.referee_name) && (
                                                <p className="ch-tr-muted" style={{ margin: 0, fontSize: "0.86rem" }}>
                                                    {selectedMatch.court_name ? <>Court: <strong>{selectedMatch.court_name}</strong></> : null}
                                                    {selectedMatch.court_name && selectedMatch.referee_name ? " · " : null}
                                                    {selectedMatch.referee_name ? <>Referee: <strong>{selectedMatch.referee_name}</strong></> : null}
                                                </p>
                                            )}
                                            <h4 className="ch-tr-title">Match Score</h4>
                                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
                                                <label className="ch-tr-label">
                                                    {selectedMatch.team1_name} Score
                                                    <input type="number" min="0" step="1" className="ch-tr-input" value={scoreForm.team1Score} onChange={(e) => setScoreForm({ ...scoreForm, team1Score: e.target.value })} />
                                                </label>
                                                <label className="ch-tr-label">
                                                    {selectedMatch.team2_name} Score
                                                    <input type="number" min="0" step="1" className="ch-tr-input" value={scoreForm.team2Score} onChange={(e) => setScoreForm({ ...scoreForm, team2Score: e.target.value })} />
                                                </label>
                                            </div>
                                            <div>
                                                <button type="button" className="ch-tr-btn ch-tr-btn--primary" disabled={busy} onClick={handleRecordScore}>
                                                    Submit Final Result
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="ch-tr-panel">
                                <h3 className="ch-tr-title" style={{ marginBottom: "0.75rem" }}>Registered Teams ({tournamentTeams.length}/{selectedTournament.max_teams})</h3>
                                {tournamentTeams.length === 0 ? (
                                    <p className="ch-tr-muted" style={{ fontSize: "0.88rem" }}>No teams registered yet.</p>
                                ) : (
                                    <div style={{ overflowX: "auto" }}>
                                        <table className="ch-tr-table">
                                            <thead>
                                                <tr>
                                                    <th>Team Name</th>
                                                    <th>Leader</th>
                                                    <th>Roster</th>
                                                    <th>Entry Fee Paid</th>
                                                    <th>Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {tournamentTeams.map((tm) => (
                                                    <tr key={tm.team_id}>
                                                        <td style={{ fontWeight: 700 }}>{tm.name}</td>
                                                        <td>{tm.head_name || "—"}</td>
                                                        <td>{tm.member_count}/{tm.max_members}</td>
                                                        <td>{fmtMoney(tm.amount_paid)}</td>
                                                        <td>
                                                            {tm.fee_refunded_at ? "Refunded" : tm.is_eliminated ? "Eliminated" : "Active"}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </>
            )}

            {tab === "audit" && (
                <div className="ch-tr-panel">
                    <h3 className="ch-tr-title" style={{ marginBottom: "0.75rem" }}>Match Audit Trail</h3>
                    {tournamentAudit.length === 0 ? (
                        <p className="ch-tr-muted">No audit entries recorded yet.</p>
                    ) : (
                        <div style={{ overflowX: "auto" }}>
                            <table className="ch-tr-table">
                                <thead>
                                    <tr>
                                        <th>When</th>
                                        <th>Action</th>
                                        <th>Admin</th>
                                        <th>Previous Result</th>
                                        <th>New Result</th>
                                        <th>Note</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {tournamentAudit.map((a) => (
                                        <tr key={a.audit_id}>
                                            <td style={{ whiteSpace: "nowrap" }}>{String(a.created_at || "").replace("T", " ").slice(0, 16)}</td>
                                            <td style={{ fontWeight: 700 }}>{a.action}</td>
                                            <td>{a.admin_name || "Admin"}</td>
                                            <td>{a.old_result || "—"}</td>
                                            <td>{a.new_result || "—"}</td>
                                            <td>{a.note || "—"}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {tab === "referees" && (
                <div className="ch-tr-panel">
                    <h3 className="ch-tr-title" style={{ marginBottom: "0.75rem" }}>Referees</h3>
                    <form onSubmit={handleCreateReferee} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "0.6rem", marginBottom: "1rem" }}>
                        <input className="ch-tr-input" placeholder="First name" value={refForm.firstName} onChange={(e) => setRefForm({ ...refForm, firstName: e.target.value })} required />
                        <input className="ch-tr-input" placeholder="Last name" value={refForm.lastName} onChange={(e) => setRefForm({ ...refForm, lastName: e.target.value })} required />
                        <input className="ch-tr-input" placeholder="Phone" value={refForm.phone} onChange={(e) => setRefForm({ ...refForm, phone: e.target.value })} required />
                        <input className="ch-tr-input" type="number" min="0" step="0.01" placeholder="Salary" value={refForm.salary} onChange={(e) => setRefForm({ ...refForm, salary: e.target.value })} />
                        <select className="ch-tr-input" value={refForm.sportId} onChange={(e) => setRefForm({ ...refForm, sportId: e.target.value })} required>
                            <option value="">Sport...</option>
                            {sports.map((s) => <option key={s.sport_id} value={s.sport_id}>{s.name}</option>)}
                        </select>
                        <button type="submit" className="ch-tr-btn ch-tr-btn--primary" disabled={busy}>Add Referee</button>
                    </form>
                    <div style={{ overflowX: "auto" }}>
                        <table className="ch-tr-table">
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Sport</th>
                                    <th>Phone</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {workspace.referees.map((r) => (
                                    <tr key={r.referee_id}>
                                        <td style={{ fontWeight: 600 }}>{r.first_name} {r.last_name}</td>
                                        <td>{r.sport_name}</td>
                                        <td>{r.phone}</td>
                                        <td>
                                            <span className={`ch-tr-status-badge ${r.is_available ? "completed" : "cancelled"}`}>
                                                {r.in_match_now ? "Unavailable (In Match)" : r.is_available ? "Available" : "Unavailable"}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {confirmModal && (
                <div className="ch-tr-modal-backdrop" role="dialog" aria-modal="true">
                    <div className="ch-tr-modal">
                        <h3>{confirmModal.title}</h3>
                        <p>{confirmModal.message}</p>
                        <div className="ch-tr-modal-actions">
                            <button type="button" className="ch-tr-btn" onClick={() => setConfirmModal(null)}>Cancel</button>
                            <button
                                type="button"
                                className={`ch-tr-btn ${confirmModal.confirmVariant === "danger" ? "ch-tr-btn--danger" : "ch-tr-btn--primary"}`}
                                onClick={confirmModal.onConfirm}
                            >
                                {confirmModal.confirmLabel}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
