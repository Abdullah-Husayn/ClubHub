import { useMemo } from "react";
import "../styles/tournamentBracket.css";

const STATUS_LABELS = {
    pending: "Pending",
    in_progress: "Live",
    completed: "Completed",
};

function slotPlaceholder(match, which, matchById) {
    const sourceId = which === 1 ? match.source_match1_id : match.source_match2_id;
    if (!sourceId) return "TBD";
    const source = matchById.get(Number(sourceId));
    if (!source) return "Winner of prior match";
    return `Winner of ${source.round} #${source.slot_number || source.match_id}`;
}

export default function TournamentBracket({
    matches = [],
    maxTeams = 4,
    winnerTeamName = null,
    selectedMatchId = null,
    onSelectMatch = null,
}) {
    const { rounds, matchById } = useMemo(() => {
        const byId = new Map();
        const grouped = new Map();

        for (const match of matches) {
            byId.set(Number(match.match_id), match);
            const rNum = Number(match.round_number || 1);
            if (!grouped.has(rNum)) {
                grouped.set(rNum, {
                    roundNumber: rNum,
                    roundName: match.round || `Round ${rNum}`,
                    matches: [],
                });
            }
            grouped.get(rNum).matches.push(match);
        }

        const sortedRounds = Array.from(grouped.values())
            .sort((a, b) => a.roundNumber - b.roundNumber)
            .map((r) => ({
                ...r,
                matches: r.matches.sort(
                    (a, b) => Number(a.slot_number || a.match_id) - Number(b.slot_number || b.match_id)
                ),
            }));

        return { rounds: sortedRounds, matchById: byId };
    }, [matches]);

    if (!matches || matches.length === 0) {
        return (
            <div className="ch-tr-muted" style={{ padding: "1.1rem 0", fontSize: "0.9rem" }}>
                Bracket will be generated and locked automatically once all {maxTeams} teams have registered and paid.
            </div>
        );
    }

    const totalRounds = rounds.length;

    return (
        <div className="ch-bracket-wrap">
            <div className="ch-bracket-grid">
                {rounds.map((round, idx) => {
                    const isFinal = idx === totalRounds - 1;
                    return (
                        <div className="ch-bracket-round" key={round.roundNumber}>
                            <div className="ch-bracket-round-header">{round.roundName}</div>
                            <div className="ch-bracket-slots">
                                {round.matches.map((match) => {
                                    const status = match.status || "pending";
                                    const hasScores = match.team1_score !== null && match.team1_score !== undefined;
                                    const t1Winner = match.winner_team_id && Number(match.winner_team_id) === Number(match.team1_id);
                                    const t2Winner = match.winner_team_id && Number(match.winner_team_id) === Number(match.team2_id);
                                    const t1Label = match.team1_name || slotPlaceholder(match, 1, matchById);
                                    const t2Label = match.team2_name || slotPlaceholder(match, 2, matchById);
                                    const clickable = typeof onSelectMatch === "function";
                                    const selected = Number(selectedMatchId) === Number(match.match_id);

                                    return (
                                        <button
                                            type="button"
                                            key={match.match_id}
                                            className={`ch-bracket-match ${clickable ? "is-clickable" : ""} ${selected ? "is-selected" : ""} ${isFinal ? "is-final" : ""}`}
                                            onClick={clickable ? () => onSelectMatch(match) : undefined}
                                        >
                                            <div className="ch-bracket-match-top">
                                                <span>{match.round} #{match.slot_number || 1}</span>
                                                <span className={`ch-bracket-badge ${status}`}>
                                                    {STATUS_LABELS[status] || status}
                                                </span>
                                            </div>
                                            <div className={`ch-bracket-team ${t1Winner ? "is-winner" : t2Winner ? "is-eliminated" : ""} ${!match.team1_name ? "is-tbd" : ""}`}>
                                                <span className="ch-bracket-team-name">{t1Label}</span>
                                                {hasScores && <span className="ch-bracket-score">{match.team1_score}</span>}
                                            </div>
                                            <div className={`ch-bracket-team ${t2Winner ? "is-winner" : t1Winner ? "is-eliminated" : ""} ${!match.team2_name ? "is-tbd" : ""}`}>
                                                <span className="ch-bracket-team-name">{t2Label}</span>
                                                {hasScores && <span className="ch-bracket-score">{match.team2_score}</span>}
                                            </div>
                                            {(match.court_name || match.referee_name) && (
                                                <div className="ch-bracket-meta">
                                                    {match.court_name && <div>{match.court_name}</div>}
                                                    {match.referee_name && <div>Ref: {match.referee_name}</div>}
                                                </div>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
                <div className="ch-bracket-round" style={{ justifyContent: "center" }}>
                    <div className="ch-bracket-round-header">Champion</div>
                    <div className="ch-bracket-slots" style={{ justifyContent: "center" }}>
                        <div className="ch-bracket-champion">
                            <span className="ch-bracket-champion-label">Winner</span>
                            <span className="ch-bracket-champion-name">
                                {winnerTeamName || "TBD"}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
