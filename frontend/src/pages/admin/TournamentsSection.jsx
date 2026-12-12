import { useCallback, useEffect, useMemo, useState } from "react";
import { useRef } from "react";
import { useConfirm } from "../../components/ConfirmProvider";
import {
    fetchTournamentsData,
    createTournament,
    updateTournament,
    createTournamentMatch,
    recordMatchResult,
    createReferee,
    toggleRefereeAvailability,
    fetchPendingTeamApprovals,
    decideTeamApproval,
    deleteTournament,
    restoreTournament,
} from "../../services/adminApi";

const t = (lang, en, ar) => (lang === "ar" ? ar : en);
const blankTournament = { name: "", sportId: "", startDate: "", endDate: "", format: "Single Elimination", entryFee: "0", maxTeams: "8", teamSize: "5", prize: "0" };
const blankMatch = { tournamentId: "", team1Id: "", team2Id: "", courtId: "", refereeId: "", round: "", matchDate: "", startTime: "18:00", endTime: "19:00" };
let tournamentSectionCache = null;
const isRetryableLoadError = (error) => !error.status || (error.status >= 500 && error.code !== "TOURNAMENT_DB_UPDATE_REQUIRED");
const waitBeforeRetry = (attempt) => new Promise((resolve) => window.setTimeout(resolve, Math.min(2000 + attempt * 1500, 12000)));

export default function TournamentsSection({ lang, sports, courts, showFeedback }) {
    const confirm = useConfirm();
    const [data, setData] = useState(() => tournamentSectionCache?.workspace || { tournaments: [], teams: [], matches: [], referees: [] });
    const mounted = useRef(true);
    const [loading, setLoading] = useState(() => !tournamentSectionCache);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [tab, setTab] = useState("tournaments");
    const [form, setForm] = useState(blankTournament);
    const [editingId, setEditingId] = useState(null);
    const [cancelTarget, setCancelTarget] = useState(null);
    const [tournamentPage, setTournamentPage] = useState(1);
    const [teamPage, setTeamPage] = useState(1);
    const [matchPage, setMatchPage] = useState(1);
    const [refereePage, setRefereePage] = useState(1);
    const [pendingPage, setPendingPage] = useState(1);
    const [pendingTeams, setPendingTeams] = useState(() => tournamentSectionCache?.pendingTeams || []);
    const [matchForm, setMatchForm] = useState(blankMatch);
    const [refForm, setRefForm] = useState({ firstName: "", lastName: "", phone: "", salary: "", sportId: "" });

    const reload = useCallback(async ({ silent = false } = {}) => {
        setError("");
        if (!silent) setLoading(true);
        try {
            const [workspace, pending] = await Promise.all([fetchTournamentsData(), fetchPendingTeamApprovals()]);
            tournamentSectionCache = { workspace, pendingTeams: pending };
            setData(workspace);
            setPendingTeams(pending);
            setLoading(false);
        }
        catch (err) {
            if (isRetryableLoadError(err)) {
                setError("");
                setLoading(!tournamentSectionCache);
                window.setTimeout(() => { if (mounted.current) void reload({ silent: true }); }, 3000);
            } else {
                setError(err.message || t(lang, "Could not load tournament data.", "\u062a\u0639\u0630\u0631 \u062a\u062d\u0645\u064a\u0644 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u0628\u0637\u0648\u0644\u0627\u062a."));
                setLoading(false);
            }
        }
    }, [lang]);
    useEffect(() => { mounted.current = true; void reload({ silent: Boolean(tournamentSectionCache) }); return () => { mounted.current = false; }; }, [reload]);

    const selectedTournament = data.tournaments.find((x) => Number(x.tournament_id) === Number(matchForm.tournamentId));
    const registeredIds = selectedTournament?.registered_team_ids || [];
    // The tournament registration table is authoritative for this list. The
    // match scheduling procedure still checks that each team is active/full.
    const registeredTeams = data.teams.filter((x) => registeredIds.map(Number).includes(Number(x.team_id)));
    const tournamentStartDate = selectedTournament?.start_date ? String(selectedTournament.start_date).slice(0, 10) : "";
    const tournamentEndDate = selectedTournament?.end_date ? String(selectedTournament.end_date).slice(0, 10) : "";
    const matchDateInRange = Boolean(matchForm.matchDate && tournamentStartDate && tournamentEndDate
        && matchForm.matchDate >= tournamentStartDate && matchForm.matchDate <= tournamentEndDate);
    const selectedSportId = Number(selectedTournament?.sport_id);
    const eligibleCourts = courts.filter((x) => x.status === "available" && Number(x.sport_id) === selectedSportId);
    const eligibleReferees = data.referees.filter((x) => x.is_available && Number(x.sport_id) === selectedSportId);
    const matches = useMemo(() => data.matches.slice().sort((a, b) => `${a.match_date}${a.start_time}`.localeCompare(`${b.match_date}${b.start_time}`)), [data.matches]);
    const visibleTournaments = pageSlice(data.tournaments, tournamentPage);
    const visibleTeams = pageSlice(data.teams, teamPage);
    const visibleMatches = pageSlice(matches, matchPage);
    const visibleReferees = pageSlice(data.referees, refereePage);
    const visiblePendingTeams = pageSlice(pendingTeams, pendingPage);

    const run = async (action, success) => {
        setSaving(true);
        try { await action(); showFeedback("success", success); void reload({ silent: true }); return true; }
        catch (err) { showFeedback("error", err.message || t(lang, "The change could not be saved.", "\u062a\u0639\u0630\u0631 \u062d\u0641\u0638 \u0627\u0644\u062a\u063a\u064a\u064a\u0631.")); return false; }
        finally { setSaving(false); }
    };
    const submitMatch = async (event) => {
        event.preventDefault();
        if (!selectedTournament || !matchDateInRange) {
            showFeedback("error", t(lang, "Choose a match date within the tournament dates.", "اختر تاريخًا للمباراة ضمن فترة البطولة."));
            return;
        }
        if (matchForm.endTime <= matchForm.startTime) {
            showFeedback("error", t(lang, "The match end time must be after its start time.", "يجب أن يكون وقت انتهاء المباراة بعد وقت بدايتها."));
            return;
        }
        const saved = await run(() => createTournamentMatch(Number(matchForm.tournamentId), {
            courtId: Number(matchForm.courtId),
            refereeId: matchForm.refereeId ? Number(matchForm.refereeId) : null,
            team1Id: Number(matchForm.team1Id), team2Id: Number(matchForm.team2Id),
            round: matchForm.round.trim(), matchDate: matchForm.matchDate,
            startTime: matchForm.startTime, endTime: matchForm.endTime,
        }), t(lang, "Match scheduled.", "\u062a\u0645\u062a \u062c\u062f\u0648\u0644\u0629 \u0627\u0644\u0645\u0628\u0627\u0631\u0627\u0629."));
        if (saved) setMatchForm(blankMatch);
    };
    const saveTournament = (e) => {
        e.preventDefault();
        if (!form.name.trim() || !form.sportId || !form.startDate || !form.endDate || form.endDate < form.startDate || Number(form.maxTeams) < 2 || !Number.isInteger(Number(form.teamSize)) || Number(form.teamSize) < 2 || Number(form.teamSize) > 50) {
            setError(t(lang, "Enter a name, sport, valid dates, at least two teams, and a team size between 2 and 50.", "\u0623\u062f\u062e\u0644 \u0627\u0644\u0627\u0633\u0645 \u0648\u0627\u0644\u0631\u064a\u0627\u0636\u0629 \u0648\u062a\u0648\u0627\u0631\u064a\u062e \u0635\u062d\u064a\u062d\u0629\u060c \u0648\u0641\u0631\u064a\u0642\u064a\u0646 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644\u060c \u0648\u062d\u062c\u0645 \u0641\u0631\u064a\u0642 \u0628\u064a\u0646 2 \u064850.")); return;
        }
        const action = () => editingId ? updateTournament(editingId, form, sports) : createTournament(form, sports);
        run(action, t(lang, editingId ? "Tournament updated." : "Tournament created.", editingId ? "\u062a\u0645 \u062a\u062d\u062f\u064a\u062b \u0627\u0644\u0628\u0637\u0648\u0644\u0629." : "\u062a\u0645 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0628\u0637\u0648\u0644\u0629."));
        setForm(blankTournament); setEditingId(null); setError("");
    };
    const editTournament = (item) => {
        setEditingId(item.tournament_id);
        setForm({ name: item.name, sportId: String(item.sport_id), startDate: String(item.start_date).slice(0, 10), endDate: String(item.end_date).slice(0, 10), format: item.format, entryFee: String(item.entry_fee), maxTeams: String(item.max_teams), teamSize: String(item.team_size || 5), prize: String(item.prize) });
        window.scrollTo({ top: 0, behavior: "smooth" });
    };
    const confirmTournamentCancellation = async () => {
        if (!cancelTarget || saving) return;
        setSaving(true);
        try {
            await updateTournament(cancelTarget.tournament_id, { status: "cancelled" }, sports);
            showFeedback("success", t(lang, "Tournament cancelled.", "تم إلغاء البطولة."));
            setCancelTarget(null);
            await reload({ silent: true });
        } catch (err) {
            showFeedback("error", err.message || t(lang, "Could not cancel tournament.", "تعذر إلغاء البطولة."));
        } finally { setSaving(false); }
    };
    const restoreCancelledTournament = async (tour) => {
        const accepted = await confirm({
            title: t(lang, "Restore tournament?", "إعادة البطولة؟"),
            message: t(lang, `Restore “${tour.name}” and set its status from the dates?`, `إعادة بطولة «${tour.name}» وتحديد حالتها حسب التاريخ؟`),
            confirmLabel: t(lang, "Restore", "إعادة"),
            cancelLabel: t(lang, "Cancel", "إلغاء"),
        });
        if (!accepted) return;
        await run(() => restoreTournament(tour.tournament_id), t(lang, "Tournament restored.", "تمت إعادة البطولة."));
    };
    const removeTournament = async (tour) => {
        const accepted = await confirm({
            title: t(lang, "Delete tournament?", "حذف البطولة؟"),
            message: t(lang, `Permanently delete “${tour.name}” and its matches and registrations?`, `حذف «${tour.name}» نهائيًا مع مبارياتها وتسجيلاتها؟`),
            confirmLabel: t(lang, "Delete", "حذف"),
            cancelLabel: t(lang, "Cancel", "إلغاء"),
            danger: true,
        });
        if (!accepted) return;
        await run(async () => {
            await deleteTournament(tour.tournament_id);
            if (editingId === tour.tournament_id) { setEditingId(null); setForm(blankTournament); }
            setTournamentPage((page) => Math.min(page, Math.max(1, Math.ceil((data.tournaments.length - 1) / 10))));
        }, t(lang, "Tournament deleted.", "تم حذف البطولة."));
    };

    return <section className="adm-section">
        <div className="adm-page-header"><div><h1 className="adm-page-title">{t(lang, "Tournaments", "\u0627\u0644\u0628\u0637\u0648\u0644\u0627\u062a")}</h1><p className="adm-page-sub">{t(lang, "Create competitions, approve teams, schedule matches, and manage officials.", "\u0623\u0646\u0634\u0626 \u0627\u0644\u0628\u0637\u0648\u0644\u0627\u062a \u0648\u0633\u062c\u0644 \u0627\u0644\u0641\u0631\u0642 \u0648\u062c\u062f\u0648\u0644 \u0627\u0644\u0645\u0628\u0627\u0631\u064a\u0627\u062a \u0648\u0623\u062f\u0631 \u0627\u0644\u062d\u0643\u0627\u0645.")}</p></div>
            <button className="adm-btn adm-btn--light" type="button" onClick={reload} disabled={loading}>{t(lang, "Refresh", "\u062a\u062d\u062f\u064a\u062b")}</button></div>
        {loading && <div className="adm-loading-banner">{t(lang, "Loading tournament data…", "\u062c\u0627\u0631\u064d \u062a\u062d\u0645\u064a\u0644 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u0628\u0637\u0648\u0644\u0627\u062a…")}</div>}
        {error && <div className="adm-alert adm-alert--error" role="alert">{error}</div>}
        <div className="adm-toolbar" role="tablist">{[["tournaments", "Tournaments", "\u0627\u0644\u0628\u0637\u0648\u0644\u0627\u062a"], ["teams", "Teams", "\u0627\u0644\u0641\u0631\u0642"], ["matches", "Matches", "\u0627\u0644\u0645\u0628\u0627\u0631\u064a\u0627\u062a"], ["referees", "Referees", "\u0627\u0644\u062d\u0643\u0627\u0645"]].map(([id, en, ar]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={`adm-btn ${tab === id ? "adm-btn--primary" : "adm-btn--light"}`} onClick={() => { setTab(id); if (id === "matches") void reload(); }}>{t(lang, en, ar)}</button>)}</div>

        {tab === "tournaments" && <>
            <div className="adm-card"><div className="adm-card-head"><h2 className="adm-card-title">{t(lang, editingId ? "Edit tournament" : "Create a tournament", editingId ? "\u062a\u0639\u062f\u064a\u0644 \u0627\u0644\u0628\u0637\u0648\u0644\u0629" : "\u0625\u0646\u0634\u0627\u0621 \u0628\u0637\u0648\u0644\u0629")}</h2></div>
                <form className="adm-form" onSubmit={saveTournament}><div className="adm-form-row">
                    <Field label={t(lang, "Tournament name", "\u0627\u0633\u0645 \u0627\u0644\u0628\u0637\u0648\u0644\u0629")}><input className="adm-input" value={form.name} onChange={field(setForm, "name")} required /></Field>
                    <Field label={t(lang, "Sport", "\u0627\u0644\u0631\u064a\u0627\u0636\u0629")}><select className="adm-input adm-select" value={form.sportId} onChange={field(setForm, "sportId")} required><option value="">{t(lang, "Choose sport", "\u0627\u062e\u062a\u0631 \u0627\u0644\u0631\u064a\u0627\u0636\u0629")}</option>{sports.map((s) => <option key={s.sport_id} value={s.sport_id}>{s.name}</option>)}</select></Field>
                    <Field label={t(lang, "Format", "\u0627\u0644\u0646\u0638\u0627\u0645")}><select className="adm-input adm-select" value={form.format} onChange={field(setForm, "format")}><option>Single Elimination</option><option>Double Elimination</option><option>Round Robin</option></select></Field>
                    <Field label={t(lang, "First day", "\u062a\u0627\u0631\u064a\u062e \u0627\u0644\u0628\u062f\u0627\u064a\u0629")}><input className="adm-input" type="date" value={form.startDate} onChange={field(setForm, "startDate")} required /></Field>
                    <Field label={t(lang, "Last day", "\u062a\u0627\u0631\u064a\u062e \u0627\u0644\u0646\u0647\u0627\u064a\u0629")}><input className="adm-input" type="date" min={form.startDate} value={form.endDate} onChange={field(setForm, "endDate")} required /></Field>
                    <Field label={t(lang, "Team limit", "\u0627\u0644\u062d\u062f \u0627\u0644\u0623\u0642\u0635\u0649 \u0644\u0644\u0641\u0631\u0642")}><input className="adm-input" type="number" min="2" value={form.maxTeams} onChange={field(setForm, "maxTeams")} required /></Field>
                    <Field label={t(lang, "Members per team", "\u0627\u0644\u0623\u0639\u0636\u0627\u0621 \u0641\u064a \u0643\u0644 \u0641\u0631\u064a\u0642")}><input className="adm-input" type="number" min="2" max="50" value={form.teamSize} onChange={field(setForm, "teamSize")} required /></Field>
                    <Field label={t(lang, "Entry fee (EGP)", "\u0631\u0633\u0648\u0645 \u0627\u0644\u0627\u0634\u062a\u0631\u0627\u0643 (\u062c\u0646\u064a\u0647)")}><input className="adm-input" type="number" min="0" step="0.01" value={form.entryFee} onChange={field(setForm, "entryFee")} /></Field>
                    <Field label={t(lang, "Prize (EGP)", "\u0627\u0644\u062c\u0627\u0626\u0632\u0629 (\u062c\u0646\u064a\u0647)")}><input className="adm-input" type="number" min="0" step="0.01" value={form.prize} onChange={field(setForm, "prize")} /></Field>
                </div><div className="adm-modal-actions"><button className="adm-btn adm-btn--primary" disabled={saving}>{t(lang, editingId ? "Save changes" : "Create tournament", editingId ? "\u062d\u0641\u0638 \u0627\u0644\u062a\u0639\u062f\u064a\u0644\u0627\u062a" : "\u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0628\u0637\u0648\u0644\u0629")}</button>{editingId && <button type="button" className="adm-btn adm-btn--light" onClick={() => { setEditingId(null); setForm(blankTournament); }}>{t(lang, "Cancel", "\u0625\u0644\u063a\u0627\u0621")}</button>}</div></form>
            </div>
            <div className="adm-plan-grid">{visibleTournaments.map((tour) => { const count = tour.registered_team_ids?.length || 0; return <article className="adm-plan-card" key={tour.tournament_id}><div className="adm-card-head"><h3 className="adm-card-title">{tour.name}</h3><span className="adm-badge adm-badge--blue">{tour.status}</span></div><p className="adm-card-sub">{tour.sport_name} · {tour.format}</p><p>{String(tour.start_date).slice(0, 10)} – {String(tour.end_date).slice(0, 10)}</p><p>{t(lang, "Teams", "\u0627\u0644\u0641\u0631\u0642")}: {count}/{tour.max_teams} · {t(lang, "Members per team", "\u0627\u0644\u0623\u0639\u0636\u0627\u0621 \u0644\u0643\u0644 \u0641\u0631\u064a\u0642")}: {tour.team_size} · {t(lang, "Entry", "\u0627\u0644\u0627\u0634\u062a\u0631\u0627\u0643")}: EGP {Number(tour.entry_fee).toFixed(2)} · {t(lang, "Prize", "\u0627\u0644\u062c\u0627\u0626\u0632\u0629")}: EGP {Number(tour.prize).toFixed(2)}</p>

                    <div className="adm-tournament-actions">{tour.status !== "cancelled" ? <button className="adm-btn adm-btn--danger" type="button" disabled={saving} onClick={() => setCancelTarget(tour)}>{t(lang, "Cancel tournament", "إلغاء البطولة")}</button> : <button className="adm-btn adm-btn--primary" type="button" disabled={saving} onClick={() => restoreCancelledTournament(tour)}>{t(lang, "Uncancel tournament", "التراجع عن الإلغاء")}</button>}<button className="adm-btn adm-btn--danger" type="button" disabled={saving} onClick={() => removeTournament(tour)}>{t(lang, "Delete tournament", "حذف البطولة")}</button></div>
                    <Field label={t(lang, "Tournament winner", "\u0627\u0644\u0641\u0631\u064a\u0642 \u0627\u0644\u0641\u0627\u0626\u0632")}><select className="adm-input adm-select" value={tour.winner_team_id || ""} disabled={saving} onChange={(e) => run(() => updateTournament(tour.tournament_id, { winnerTeamId: e.target.value || null }, sports), t(lang, "Tournament winner updated.", "\u062a\u0645 \u062a\u062d\u062f\u064a\u062b \u0627\u0644\u0641\u0627\u0626\u0632 \u0628\u0627\u0644\u0628\u0637\u0648\u0644\u0629."))}><option value="">{t(lang, "Not decided", "\u0644\u0645 \u064a\u062d\u062f\u062f \u0628\u0639\u062f")}</option>{data.teams.filter((x) => tour.registered_team_ids?.map(Number).includes(Number(x.team_id))).map((x) => <option key={x.team_id} value={x.team_id}>{x.name}</option>)}</select></Field>

                    <button className="adm-btn adm-btn--light" type="button" onClick={() => editTournament(tour)}>{t(lang, "Edit details", "\u062a\u0639\u062f\u064a\u0644 \u0627\u0644\u062a\u0641\u0627\u0635\u064a\u0644")}</button></article>; })}</div><Pagination total={data.tournaments.length} page={tournamentPage} onChange={setTournamentPage} lang={lang} />
            {data.tournaments.length === 0 && !loading && <p className="adm-empty">{t(lang, "No tournaments yet. Create one above.", "\u0644\u0627 \u062a\u0648\u062c\u062f \u0628\u0637\u0648\u0644\u0627\u062a \u062d\u062a\u0649 \u0627\u0644\u0622\u0646. \u0623\u0646\u0634\u0626 \u0628\u0637\u0648\u0644\u0629 \u0645\u0646 \u0627\u0644\u0623\u0639\u0644\u0649.")}</p>}
        </>}

        {cancelTarget && <div className="adm-modal-overlay" role="presentation" onClick={() => !saving && setCancelTarget(null)}><div className="adm-modal" role="dialog" aria-modal="true" aria-labelledby="cancel-tournament-title" onClick={(event) => event.stopPropagation()}><div className="adm-modal-header"><h3 id="cancel-tournament-title" className="adm-modal-title">{t(lang, "Confirm tournament cancellation", "تأكيد إلغاء البطولة")}</h3><button className="adm-modal-close" type="button" disabled={saving} onClick={() => setCancelTarget(null)} aria-label={t(lang, "Close", "إغلاق")}>×</button></div><div className="adm-modal-body"><p>{t(lang, `Are you sure you want to cancel “${cancelTarget.name}”?`, `هل أنت متأكد من إلغاء بطولة «${cancelTarget.name}»؟`)}</p><div className="adm-modal-actions"><button className="adm-btn adm-btn--light" type="button" disabled={saving} onClick={() => setCancelTarget(null)}>{t(lang, "Keep tournament", "العودة")}</button><button className="adm-btn adm-btn--danger" type="button" disabled={saving} onClick={confirmTournamentCancellation}>{saving ? t(lang, "Cancelling…", "جارٍ الإلغاء…") : t(lang, "Confirm cancellation", "تأكيد الإلغاء")}</button></div></div></div></div>}

        {tab === "teams" && <>
            <div className="adm-card">
                <div className="adm-card-head">
                    <h2 className="adm-card-title">{t(lang, "Team approval requests", "\u0637\u0644\u0628\u0627\u062a \u0627\u0639\u062a\u0645\u0627\u062f \u0627\u0644\u0641\u0631\u0642")}</h2>
                    <span className="adm-badge adm-badge--blue">{pendingTeams.length}</span>
                </div>
                {visiblePendingTeams.map((team) => <article className="adm-match-card" key={team.team_id}>
                    <div className="adm-match-head"><strong>{team.name}</strong><span>{team.sport_name}</span></div>
                    <div className="adm-match-meta"><span>{t(lang, "Team head", "\u0631\u0626\u064a\u0633 \u0627\u0644\u0641\u0631\u064a\u0642")}: {team.head_name}</span><span>{team.member_count}/{team.max_members} {t(lang, "members", "\u0623\u0639\u0636\u0627\u0621")}</span><span>{team.email}</span></div>
                    <div className="adm-modal-actions">
                        <button className="adm-btn adm-btn--primary" type="button" disabled={saving} onClick={() => run(() => decideTeamApproval(team.team_id, "active"), t(lang, "Team approved.", "\u062a\u0645 \u0627\u0639\u062a\u0645\u0627\u062f \u0627\u0644\u0641\u0631\u064a\u0642."))}>{t(lang, "Approve team", "\u0627\u0639\u062a\u0645\u0627\u062f \u0627\u0644\u0641\u0631\u064a\u0642")}</button>
                        <button className="adm-btn adm-btn--light" type="button" disabled={saving} onClick={() => run(() => decideTeamApproval(team.team_id, "rejected"), t(lang, "Team request rejected.", "\u062a\u0645 \u0631\u0641\u0636 \u0637\u0644\u0628 \u0627\u0644\u0641\u0631\u064a\u0642."))}>{t(lang, "Reject", "\u0631\u0641\u0636")}</button>
                    </div>
                </article>)}
                <Pagination total={pendingTeams.length} page={pendingPage} onChange={setPendingPage} lang={lang} />
                {pendingTeams.length === 0 && <p className="adm-empty">{t(lang, "No team approvals waiting.", "\u0644\u0627 \u062a\u0648\u062c\u062f \u0641\u0631\u0642 \u0628\u0627\u0646\u062a\u0638\u0627\u0631 \u0627\u0644\u0627\u0639\u062a\u0645\u0627\u062f.")}</p>}
            </div>
            <div className="adm-card">
                <h2 className="adm-card-title">{t(lang, "Team directory", "\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0641\u0631\u0642")}</h2>
                <div className="adm-plan-grid">{visibleTeams.map((team) => <article className="adm-plan-card" key={team.team_id}>
                    <div className="adm-card-head"><h3 className="adm-card-title">{team.name}</h3><span className={`adm-badge ${team.status === "active" ? "adm-badge--green" : "adm-badge--gray"}`}>{team.status}</span></div>
                    <p className="adm-card-sub">{team.sport_name || t(lang, "Sport not set", "\u0644\u0645 \u062a\u062d\u062f\u062f \u0627\u0644\u0631\u064a\u0627\u0636\u0629")}</p>
                    <p>{t(lang, "Team head", "\u0631\u0626\u064a\u0633 \u0627\u0644\u0641\u0631\u064a\u0642")}: {team.head_name || "—"}</p>
                    <p>{t(lang, "Roster", "\u0627\u0644\u0623\u0639\u0636\u0627\u0621")}: {team.member_count ?? 0}/{team.max_members ?? 0} {t(lang, "members", "\u0623\u0639\u0636\u0627\u0621")}</p>
                </article>)}</div><Pagination total={data.teams.length} page={teamPage} onChange={setTeamPage} lang={lang} />
                {data.teams.length === 0 && <p className="adm-empty">{t(lang, "No teams have been created yet.", "\u0644\u0645 \u064a\u062a\u0645 \u0625\u0646\u0634\u0627\u0621 \u0641\u0631\u0642 \u0628\u0639\u062f.")}</p>}
            </div>
        </>}
        {tab === "matches" && <>
            <div className="adm-card">
                <h2 className="adm-card-title">{t(lang, "Schedule a tournament match", "\u062c\u062f\u0648\u0644\u0629 \u0645\u0628\u0627\u0631\u0627\u0629 \u0641\u064a \u0627\u0644\u0628\u0637\u0648\u0644\u0629")}</h2>
                <form className="adm-form" onSubmit={submitMatch}>
                    <div className="adm-form-row">
                        <Field label={t(lang, "Tournament", "\u0627\u0644\u0628\u0637\u0648\u0644\u0629")}><select className="adm-input adm-select" value={matchForm.tournamentId} onChange={(event) => setMatchForm({ ...blankMatch, tournamentId: event.target.value })} required><option value="">{t(lang, "Choose tournament", "\u0627\u062e\u062a\u0631 \u0627\u0644\u0628\u0637\u0648\u0644\u0629")}</option>{data.tournaments.filter((item) => ["upcoming", "in_progress"].includes(item.status)).map((item) => <option key={item.tournament_id} value={item.tournament_id}>{item.name}</option>)}</select></Field>
                        <Field label={t(lang, "Round", "\u0627\u0644\u062c\u0648\u0644\u0629")}><input className="adm-input" value={matchForm.round} onChange={field(setMatchForm, "round")} placeholder={t(lang, "e.g. Semi-final", "\u0645\u062b\u0627\u0644: \u0646\u0635\u0641 \u0627\u0644\u0646\u0647\u0627\u0626\u064a")} required /></Field>
                        <Field label={t(lang, "Match date", "\u062a\u0627\u0631\u064a\u062e \u0627\u0644\u0645\u0628\u0627\u0631\u0627\u0629")}><input className="adm-input" type="date" min={selectedTournament?.start_date ? String(selectedTournament.start_date).slice(0, 10) : undefined} max={selectedTournament?.end_date ? String(selectedTournament.end_date).slice(0, 10) : undefined} value={matchForm.matchDate} onChange={field(setMatchForm, "matchDate")} required /></Field>
                        <Field label={t(lang, "Court", "\u0627\u0644\u0645\u0644\u0639\u0628")}><select className="adm-input adm-select" value={matchForm.courtId} onChange={field(setMatchForm, "courtId")} required><option value="">{t(lang, "Choose court", "\u0627\u062e\u062a\u0631 \u0627\u0644\u0645\u0644\u0639\u0628")}</option>{eligibleCourts.map((item) => <option key={item.court_id} value={item.court_id}>{item.name}</option>)}</select></Field>
                        <Field label={t(lang, "First team", "\u0627\u0644\u0641\u0631\u064a\u0642 \u0627\u0644\u0623\u0648\u0644")}><select className="adm-input adm-select" value={matchForm.team1Id} onChange={field(setMatchForm, "team1Id")} required><option value="">{t(lang, "Choose team", "\u0627\u062e\u062a\u0631 \u0627\u0644\u0641\u0631\u064a\u0642")}</option>{registeredTeams.filter((item) => String(item.team_id) !== matchForm.team2Id).map((item) => <option key={item.team_id} value={item.team_id}>{item.name}</option>)}</select></Field>
                        <Field label={t(lang, "Second team", "\u0627\u0644\u0641\u0631\u064a\u0642 \u0627\u0644\u062b\u0627\u0646\u064a")}><select className="adm-input adm-select" value={matchForm.team2Id} onChange={field(setMatchForm, "team2Id")} required><option value="">{t(lang, "Choose team", "\u0627\u062e\u062a\u0631 \u0627\u0644\u0641\u0631\u064a\u0642")}</option>{registeredTeams.filter((item) => String(item.team_id) !== matchForm.team1Id).map((item) => <option key={item.team_id} value={item.team_id}>{item.name}</option>)}</select></Field>
                        <Field label={t(lang, "Referee (optional)", "\u0627\u0644\u062d\u0643\u0645 (\u0627\u062e\u062a\u064a\u0627\u0631\u064a)")}><select className="adm-input adm-select" value={matchForm.refereeId} onChange={field(setMatchForm, "refereeId")}><option value="">{t(lang, "No referee", "\u0628\u062f\u0648\u0646 \u062d\u0643\u0645")}</option>{eligibleReferees.map((item) => <option key={item.referee_id} value={item.referee_id}>{item.first_name} {item.last_name}</option>)}</select></Field>
                        <Field label={t(lang, "Start time", "\u0648\u0642\u062a \u0627\u0644\u0628\u062f\u0627\u064a\u0629")}><input className="adm-input" type="time" value={matchForm.startTime} onChange={field(setMatchForm, "startTime")} required /></Field>
                        <Field label={t(lang, "End time", "\u0648\u0642\u062a \u0627\u0644\u0646\u0647\u0627\u064a\u0629")}><input className="adm-input" type="time" value={matchForm.endTime} onChange={field(setMatchForm, "endTime")} required /></Field>
                    </div>
                    {selectedTournament && (registeredTeams.length < 2 || eligibleCourts.length === 0 || (matchForm.matchDate && !matchDateInRange)) && <p className="adm-card-sub">{registeredTeams.length < 2 ? t(lang, "This tournament needs two registered teams before you can schedule a match.", "\u062a\u062d\u062a\u0627\u062c \u0627\u0644\u0628\u0637\u0648\u0644\u0629 \u0625\u0644\u0649 \u0641\u0631\u064a\u0642\u064a\u0646 \u0645\u0633\u062c\u0644\u064a\u0646 \u0642\u0628\u0644 \u062c\u062f\u0648\u0644\u0629 \u0645\u0628\u0627\u0631\u0627\u0629.") : eligibleCourts.length === 0 ? t(lang, "No available court matches this tournament's sport.", "\u0644\u0627 \u064a\u0648\u062c\u062f \u0645\u0644\u0639\u0628 \u0645\u062a\u0627\u062d \u064a\u0646\u0627\u0633\u0628 \u0631\u064a\u0627\u0636\u0629 \u0627\u0644\u0628\u0637\u0648\u0644\u0629.") : t(lang, "Choose a match date within the tournament dates.", "\u0627\u062e\u062a\u0631 \u062a\u0627\u0631\u064a\u062e\u064b\u0627 \u0644\u0644\u0645\u0628\u0627\u0631\u0627\u0629 \u0636\u0645\u0646 \u0641\u062a\u0631\u0629 \u0627\u0644\u0628\u0637\u0648\u0644\u0629.")}</p>}
                    <button className="adm-btn adm-btn--primary" disabled={saving || !selectedTournament || registeredTeams.length < 2 || eligibleCourts.length === 0 || !matchDateInRange || matchForm.endTime <= matchForm.startTime}>{saving ? t(lang, "Scheduling…", "\u062c\u0627\u0631\u064d \u0627\u0644\u062c\u062f\u0648\u0644\u0629…") : t(lang, "Schedule match", "\u062c\u062f\u0648\u0644\u0629 \u0627\u0644\u0645\u0628\u0627\u0631\u0627\u0629")}</button>
                </form>
            </div>
            <div className="adm-card"><h2 className="adm-card-title">{t(lang, "Match schedule and results", "\u062c\u062f\u0648\u0644 \u0627\u0644\u0645\u0628\u0627\u0631\u064a\u0627\u062a \u0648\u0627\u0644\u0646\u062a\u0627\u0626\u062c")}</h2>{visibleMatches.map((match) => <MatchCard key={match.match_id} match={match} teams={data.teams} lang={lang} saving={saving} onSave={(values) => run(() => recordMatchResult(match.match_id, values), t(lang, "Match result saved.", "\u062a\u0645 \u062d\u0641\u0638 \u0646\u062a\u064a\u062c\u0629 \u0627\u0644\u0645\u0628\u0627\u0631\u0627\u0629."))} />)}<Pagination total={matches.length} page={matchPage} onChange={setMatchPage} lang={lang} />{matches.length === 0 && <p className="adm-empty">{t(lang, "No matches scheduled.", "\u0644\u0627 \u062a\u0648\u062c\u062f \u0645\u0628\u0627\u0631\u064a\u0627\u062a \u0645\u062c\u062f\u0648\u0644\u0629.")}</p>}</div>
        </>}

        {tab === "referees" && <><div className="adm-card"><h2 className="adm-card-title">{t(lang, "Add a referee", "\u0625\u0636\u0627\u0641\u0629 \u062d\u0643\u0645")}</h2><form className="adm-form" onSubmit={(e) => { e.preventDefault(); if (!refForm.firstName.trim() || !refForm.lastName.trim() || !refForm.phone.trim() || !refForm.sportId || Number(refForm.salary) < 0) { setError(t(lang, "Complete the referee details and choose their sport.", "\u0623\u0643\u0645\u0644 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u062d\u0643\u0645 \u0648\u0627\u062e\u062a\u0631 \u0627\u0644\u0631\u064a\u0627\u0636\u0629.")); return; } run(() => createReferee(refForm, sports), t(lang, "Referee added.", "\u062a\u0645\u062a \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u062d\u0643\u0645.")); setRefForm({ firstName: "", lastName: "", phone: "", salary: "", sportId: "" }); setError(""); }}><div className="adm-form-row"><Field label={t(lang, "First name", "\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0623\u0648\u0644")}><input className="adm-input" value={refForm.firstName} onChange={field(setRefForm, "firstName")} required /></Field><Field label={t(lang, "Last name", "\u0627\u0633\u0645 \u0627\u0644\u0639\u0627\u0626\u0644\u0629")}><input className="adm-input" value={refForm.lastName} onChange={field(setRefForm, "lastName")} required /></Field><Field label={t(lang, "Phone", "\u0627\u0644\u0647\u0627\u062a\u0641")}><input className="adm-input" type="tel" value={refForm.phone} onChange={field(setRefForm, "phone")} required /></Field><Field label={t(lang, "Sport", "\u0627\u0644\u0631\u064a\u0627\u0636\u0629")}><select className="adm-input adm-select" value={refForm.sportId} onChange={field(setRefForm, "sportId")} required><option value="">{t(lang, "Choose sport", "\u0627\u062e\u062a\u0631 \u0627\u0644\u0631\u064a\u0627\u0636\u0629")}</option>{sports.map((x) => <option key={x.sport_id} value={x.sport_id}>{x.name}</option>)}</select></Field><Field label={t(lang, "Monthly salary (EGP)", "\u0627\u0644\u0631\u0627\u062a\u0628 \u0627\u0644\u0634\u0647\u0631\u064a (\u062c\u0646\u064a\u0647)")}><input className="adm-input" type="number" min="0" step="0.01" value={refForm.salary} onChange={field(setRefForm, "salary")} required /></Field></div><button className="adm-btn adm-btn--primary" disabled={saving}>{t(lang, "Add referee", "\u0625\u0636\u0627\u0641\u0629 \u062d\u0643\u0645")}</button></form></div><div className="adm-card"><h2 className="adm-card-title">{t(lang, "Referee roster", "\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u062d\u0643\u0627\u0645")}</h2>{visibleReferees.map((r) => <div className="adm-match-card" key={r.referee_id}><div className="adm-match-head"><strong>{r.first_name} {r.last_name}</strong><span>{r.sport_name} · EGP {Number(r.salary || 0).toFixed(2)}</span><button type="button" className="adm-btn adm-btn--light" disabled={saving} onClick={() => run(() => toggleRefereeAvailability(r.referee_id, !r.is_available), t(lang, "Referee availability updated.", "\u062a\u0645 \u062a\u062d\u062f\u064a\u062b \u062a\u0648\u0641\u0631 \u0627\u0644\u062d\u0643\u0645."))}>{r.is_available ? t(lang, "Mark unavailable", "\u062a\u062d\u062f\u064a\u062f \u063a\u064a\u0631 \u0645\u062a\u0627\u062d") : t(lang, "Mark available", "\u062a\u062d\u062f\u064a\u062f \u0645\u062a\u0627\u062d")}</button></div><span className={`adm-badge ${r.is_available ? "adm-badge--green" : "adm-badge--gray"}`}>{r.is_available ? t(lang, "Available", "\u0645\u062a\u0627\u062d") : t(lang, "Unavailable", "\u063a\u064a\u0631 \u0645\u062a\u0627\u062d")}</span></div>)}<Pagination total={data.referees.length} page={refereePage} onChange={setRefereePage} lang={lang} />{data.referees.length === 0 && <p className="adm-empty">{t(lang, "No referees yet.", "\u0644\u0627 \u064a\u0648\u062c\u062f \u062d\u0643\u0627\u0645 \u062d\u062a\u0649 \u0627\u0644\u0622\u0646.")}</p>}</div></>}
    </section>;
}

function pageSlice(items, page) {
    const pageCount = Math.max(1, Math.ceil(items.length / 10));
    const start = (Math.min(page, pageCount) - 1) * 10;
    return items.slice(start, start + 10);
}
function Pagination({ total, page, onChange, lang }) {
    const pages = Math.ceil(total / 10);
    if (pages <= 1) return null;
    const current = Math.min(page, pages);
    return <div className="adm-modal-actions" aria-label={t(lang, "List pagination", "صفحات القائمة")}>
        <button className="adm-btn adm-btn--light" type="button" disabled={current <= 1} onClick={() => onChange(current - 1)}>{t(lang, "Previous", "السابق")}</button>
        <span>{t(lang, `Page ${current} of ${pages}`, `صفحة ${current} من ${pages}`)}</span>
        <button className="adm-btn adm-btn--light" type="button" disabled={current >= pages} onClick={() => onChange(current + 1)}>{t(lang, "Next", "التالي")}</button>
    </div>;
}
function field(setter, key) { return (e) => setter((prev) => ({ ...prev, [key]: e.target.value })); }
function Field({ label, children }) { return <div className="adm-form-group"><label>{label}</label>{children}</div>; }
function MatchCard({ match, teams, lang, saving, onSave }) {
    const [result, setResult] = useState(match.result || "");
    const [winner, setWinner] = useState(match.winner_team_id ? String(match.winner_team_id) : "");
    return <div className="adm-match-card"><div className="adm-match-head"><strong>{match.team1_name} vs {match.team2_name}</strong><span>{match.round} · {match.court_name}</span></div><div className="adm-match-meta"><span>{String(match.match_date).slice(0, 10)} · {String(match.start_time).slice(0, 5)}–{String(match.end_time).slice(0, 5)}</span><span>{match.referee_name || "—"}</span><span>{match.status}</span></div><div className="adm-form-row"><Field label={t(lang, "Result", "\u0627\u0644\u0646\u062a\u064a\u062c\u0629")}><input className="adm-input" value={result} onChange={(e) => setResult(e.target.value)} placeholder="2–1" /></Field><Field label={t(lang, "Winner", "\u0627\u0644\u0641\u0627\u0626\u0632")}><select className="adm-input adm-select" value={winner} onChange={(e) => setWinner(e.target.value)}><option value="">{t(lang, "No winner", "\u0644\u0627 \u064a\u0648\u062c\u062f \u0641\u0627\u0626\u0632")}</option>{teams.filter((x) => [Number(match.team1_id), Number(match.team2_id)].includes(Number(x.team_id))).map((x) => <option key={x.team_id} value={x.team_id}>{x.name}</option>)}</select></Field><button className="adm-btn adm-btn--primary" type="button" disabled={saving || !result.trim()} onClick={() => onSave({ result, winnerTeamId: winner || null, status: "completed" })}>{t(lang, "Save result", "\u062d\u0641\u0638 \u0627\u0644\u0646\u062a\u064a\u062c\u0629")}</button></div></div>;
}
