import { useCallback, useEffect, useMemo, useState } from "react";
import { useRef } from "react";
import {
    fetchTournamentsData,
    createTournament,
    updateTournament,
    createTournamentMatch,
    recordMatchResult,
    createReferee,
    toggleRefereeAvailability,
    deleteTournament,
} from "../../services/adminApi";

const t = (lang, en, ar) => (lang === "ar" ? ar : en);
const localDateISO = (value = new Date()) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
const blankTournament = { name: "", sportId: "", startDate: "", endDate: "", format: "Single Elimination", entryFee: "0", maxTeams: "8", teamSize: "5", prize: "0" };
const blankMatch = { tournamentId: "", team1Id: "", team2Id: "", courtId: "", refereeId: "", round: "", matchDate: "", startTime: "18:00", endTime: "19:00" };
let tournamentSectionCache = null;
const isRetryableLoadError = (error) => !error.status || (error.status >= 500 && error.code !== "TOURNAMENT_DB_UPDATE_REQUIRED");

export default function TournamentsSection({ lang, sports, courts, showFeedback }) {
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
    const [endedPage, setEndedPage] = useState(1);
    const [matchPage, setMatchPage] = useState(1);
    const [refereePage, setRefereePage] = useState(1);
    const [matchForm, setMatchForm] = useState(blankMatch);
    const [refForm, setRefForm] = useState({ firstName: "", lastName: "", phone: "", salary: "", sportId: "" });
    const reloadRef = useRef(null);

    const reload = useCallback(async ({ silent = false } = {}) => {
        setError("");
        if (!silent) setLoading(true);
        try {
            const workspace = await fetchTournamentsData();
            tournamentSectionCache = { workspace };
            setData(workspace);
            setLoading(false);
        }
        catch (err) {
            if (isRetryableLoadError(err)) {
                setError("");
                setLoading(!tournamentSectionCache);
                window.setTimeout(() => { if (mounted.current) void reloadRef.current?.({ silent: true }); }, 3000);
            } else {
                setError(err.message || t(lang, "Could not load tournament data.", "\u062a\u0639\u0630\u0631 \u062a\u062d\u0645\u064a\u0644 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u0628\u0637\u0648\u0644\u0627\u062a."));
                setLoading(false);
            }
        }
    }, [lang]);
    useEffect(() => {
        mounted.current = true;
        reloadRef.current = reload;
        queueMicrotask(() => {
            if (mounted.current) void reload({ silent: Boolean(tournamentSectionCache) });
        });
        return () => { mounted.current = false; };
    }, [reload]);

    const selectedTournament = data.tournaments.find((x) => Number(x.tournament_id) === Number(matchForm.tournamentId));
    const registeredIds = selectedTournament?.registered_team_ids || [];
    // Each team belongs directly to one tournament. Match eligibility does
    // not depend on the roster being full.
    const registeredTeams = data.teams.filter((x) => Number(x.tournament_id) === Number(selectedTournament?.tournament_id)
        && registeredIds.map(Number).includes(Number(x.team_id)));
    const tournamentStartDate = selectedTournament?.start_date ? String(selectedTournament.start_date).slice(0, 10) : "";
    const tournamentEndDate = selectedTournament?.end_date ? String(selectedTournament.end_date).slice(0, 10) : "";
    const todayIso = localDateISO();
    const matchMinimumDate = tournamentStartDate && tournamentStartDate > todayIso ? tournamentStartDate : todayIso;
    const matchDateInRange = Boolean(matchForm.matchDate && tournamentStartDate && tournamentEndDate
        && matchForm.matchDate >= matchMinimumDate && matchForm.matchDate <= tournamentEndDate);
    const selectedSportId = Number(selectedTournament?.sport_id);
    const eligibleCourts = courts.filter((x) => x.status === "available" && Number(x.sport_id) === selectedSportId);
    const eligibleReferees = data.referees.filter((x) => x.is_available && Number(x.sport_id) === selectedSportId);
    const matches = useMemo(() => data.matches.slice().sort((a, b) => `${a.match_date}${a.start_time}`.localeCompare(`${b.match_date}${b.start_time}`)), [data.matches]);
    const currentTournaments = data.tournaments.filter((tour) => !tour.prize_awarded);
    const endedTournaments = data.tournaments.filter((tour) => Boolean(tour.prize_awarded));
    const visibleTournaments = pageSlice(currentTournaments, tournamentPage);
    const visibleEndedTournaments = pageSlice(endedTournaments, endedPage);
    const visibleMatches = pageSlice(matches, matchPage);
    const visibleReferees = pageSlice(data.referees, refereePage);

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
        const validAmount = (value) => /^\d+(?:\.\d{1,2})?$/.test(value) && Number(value) <= 99999999.99;
        if (!form.name.trim() || !form.sportId || !form.startDate || !form.endDate || form.endDate < form.startDate || Number(form.maxTeams) < 2 || !Number.isInteger(Number(form.teamSize)) || Number(form.teamSize) < 2 || Number(form.teamSize) > 50 || !validAmount(form.entryFee) || !validAmount(form.prize)) {
            setError(t(lang, "Enter valid tournament details. Fees and prizes must be numbers from 0 to 99,999,999.99 EGP.", "أدخل بيانات البطولة بشكل صحيح. يجب أن تكون الرسوم والجوائز أرقامًا بين 0 و99,999,999.99 جنيه.")); return;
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
            await deleteTournament(cancelTarget.tournament_id);
            showFeedback("success", t(lang, "Tournament cancelled, removed, and registration fees refunded to team leaders.", "تم إلغاء البطولة وحذفها ورد رسوم التسجيل إلى قادة الفرق."));
            setCancelTarget(null);
            await reload({ silent: true });
        } catch (err) {
            showFeedback("error", err.message || t(lang, "Could not cancel the tournament.", "تعذر إلغاء البطولة."));
        } finally { setSaving(false); }
    };

    return <section className="adm-section">
        <div className="adm-page-header"><div><h1 className="adm-page-title">{t(lang, "Tournaments", "\u0627\u0644\u0628\u0637\u0648\u0644\u0627\u062a")}</h1><p className="adm-page-sub">{t(lang, "Create competitions, approve teams, schedule matches, and manage officials.", "\u0623\u0646\u0634\u0626 \u0627\u0644\u0628\u0637\u0648\u0644\u0627\u062a \u0648\u0633\u062c\u0644 \u0627\u0644\u0641\u0631\u0642 \u0648\u062c\u062f\u0648\u0644 \u0627\u0644\u0645\u0628\u0627\u0631\u064a\u0627\u062a \u0648\u0623\u062f\u0631 \u0627\u0644\u062d\u0643\u0627\u0645.")}</p></div>
            <button className="adm-btn adm-btn--light" type="button" onClick={reload} disabled={loading}>{t(lang, "Refresh", "\u062a\u062d\u062f\u064a\u062b")}</button></div>
        {loading && <div className="adm-loading-banner">{t(lang, "Loading tournament data…", "\u062c\u0627\u0631\u064d \u062a\u062d\u0645\u064a\u0644 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u0628\u0637\u0648\u0644\u0627\u062a…")}</div>}
        {error && <div className="adm-alert adm-alert--error" role="alert">{error}</div>}
        <div className="adm-toolbar" role="tablist">{[["tournaments", "Tournaments", "\u0627\u0644\u0628\u0637\u0648\u0644\u0627\u062a"], ["matches", "Matches", "\u0627\u0644\u0645\u0628\u0627\u0631\u064a\u0627\u062a"], ["referees", "Referees", "\u0627\u0644\u062d\u0643\u0627\u0645"]].map(([id, en, ar]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={`adm-btn ${tab === id ? "adm-btn--primary" : "adm-btn--light"}`} onClick={() => { setTab(id); if (id === "matches") void reload(); }}>{t(lang, en, ar)}</button>)}</div>

        {tab === "tournaments" && <>
            <div className="adm-card"><div className="adm-card-head"><h2 className="adm-card-title">{t(lang, editingId ? "Edit tournament" : "Create a tournament", editingId ? "\u062a\u0639\u062f\u064a\u0644 \u0627\u0644\u0628\u0637\u0648\u0644\u0629" : "\u0625\u0646\u0634\u0627\u0621 \u0628\u0637\u0648\u0644\u0629")}</h2></div>
                <form className="adm-form" onSubmit={saveTournament}><div className="adm-form-row">
                    <Field label={t(lang, "Tournament name", "\u0627\u0633\u0645 \u0627\u0644\u0628\u0637\u0648\u0644\u0629")}><input className="adm-input" value={form.name} onChange={field(setForm, "name")} required /></Field>
                    <Field label={t(lang, "Sport", "\u0627\u0644\u0631\u064a\u0627\u0636\u0629")}><select className="adm-input adm-select" value={form.sportId} onChange={field(setForm, "sportId")} required><option value="">{t(lang, "Choose sport", "\u0627\u062e\u062a\u0631 \u0627\u0644\u0631\u064a\u0627\u0636\u0629")}</option>{sports.map((s) => <option key={s.sport_id} value={s.sport_id}>{s.name}</option>)}</select></Field>
                    <Field label={t(lang, "Format", "\u0627\u0644\u0646\u0638\u0627\u0645")}><select className="adm-input adm-select" value={form.format} onChange={field(setForm, "format")}><option>Single Elimination</option><option>Double Elimination</option><option>Round Robin</option></select><small className="adm-card-sub">{form.format === "Single Elimination" ? t(lang, "One loss eliminates a team.", "الخسارة مرة واحدة تُخرج الفريق من البطولة.") : form.format === "Double Elimination" ? t(lang, "A team is eliminated after two losses.", "يخرج الفريق من البطولة بعد خسارتين.") : t(lang, "Every team plays every other team.", "يلعب كل فريق مباراة مع كل فريق آخر.")} {t(lang, "Matches are scheduled manually; this setting does not generate a bracket.", "تُجدول المباريات يدويًا؛ هذا الاختيار لا ينشئ جدول مباريات تلقائيًا.")}</small></Field>
                    <Field label={t(lang, "First day", "\u062a\u0627\u0631\u064a\u062e \u0627\u0644\u0628\u062f\u0627\u064a\u0629")}><input className="adm-input" type="date" value={form.startDate} onChange={field(setForm, "startDate")} required /></Field>
                    <Field label={t(lang, "Last day", "\u062a\u0627\u0631\u064a\u062e \u0627\u0644\u0646\u0647\u0627\u064a\u0629")}><input className="adm-input" type="date" min={form.startDate} value={form.endDate} onChange={field(setForm, "endDate")} required /></Field>
                    <Field label={t(lang, "Team limit", "\u0627\u0644\u062d\u062f \u0627\u0644\u0623\u0642\u0635\u0649 \u0644\u0644\u0641\u0631\u0642")}><input className="adm-input" type="number" min="2" value={form.maxTeams} onChange={field(setForm, "maxTeams")} required /></Field>
                    <Field label={t(lang, "Members per team", "\u0627\u0644\u0623\u0639\u0636\u0627\u0621 \u0641\u064a \u0643\u0644 \u0641\u0631\u064a\u0642")}><input className="adm-input" type="number" min="2" max="50" value={form.teamSize} onChange={field(setForm, "teamSize")} required /></Field>
                    <Field label={t(lang, "Entry fee (EGP)", "\u0631\u0633\u0648\u0645 \u0627\u0644\u0627\u0634\u062a\u0631\u0627\u0643 (\u062c\u0646\u064a\u0647)")}><input className="adm-input" type="text" inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" placeholder="0.00" value={form.entryFee} onChange={field(setForm, "entryFee")} required /><small className="adm-card-sub">{t(lang, "Charged once to the team leader when the team is created.", "تُخصم مرة واحدة من قائد الفريق عند إنشاء الفريق.")}</small></Field>
                    <Field label={t(lang, "Prize (EGP)", "\u0627\u0644\u062c\u0627\u0626\u0632\u0629 (\u062c\u0646\u064a\u0647)")}><input className="adm-input" type="text" inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" placeholder="0.00" value={form.prize} onChange={field(setForm, "prize")} required /><small className="adm-card-sub">{t(lang, "Paid to the winning team leader after a winner is selected.", "تُضاف إلى محفظة قائد الفريق الفائز بعد تحديد الفائز.")}</small></Field>
                </div><div className="adm-modal-actions"><button className="adm-btn adm-btn--primary" disabled={saving}>{t(lang, editingId ? "Save changes" : "Create tournament", editingId ? "\u062d\u0641\u0638 \u0627\u0644\u062a\u0639\u062f\u064a\u0644\u0627\u062a" : "\u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0628\u0637\u0648\u0644\u0629")}</button>{editingId && <button type="button" className="adm-btn adm-btn--light" onClick={() => { setEditingId(null); setForm(blankTournament); }}>{t(lang, "Cancel", "\u0625\u0644\u063a\u0627\u0621")}</button>}</div></form>
            </div>
            <div className="adm-plan-grid">
                {visibleTournaments.map((tour) => {
                    const count = tour.registered_team_ids?.length || 0;
                    const tournamentTeams = data.teams.filter((team) => Number(team.tournament_id) === Number(tour.tournament_id));
                    const eligibleWinnerTeams = tournamentTeams.filter((team) => team.is_registered);
                    const startIso = String(tour.start_date || "").slice(0, 10);
                    const hasStarted = tour.status !== "upcoming" && (!startIso || startIso <= todayIso);
                    const canSelectWinner = hasStarted && tour.status !== "cancelled" && eligibleWinnerTeams.length > 0;
                    return <article className="adm-plan-card" key={tour.tournament_id}>
                        <div className="adm-card-head"><h3 className="adm-card-title">{tour.name}</h3><span className="adm-badge adm-badge--blue">{tour.status}</span></div>
                        <p className="adm-card-sub">{tour.sport_name} · {tour.format}</p>
                        <p>{String(tour.start_date).slice(0, 10)} – {String(tour.end_date).slice(0, 10)}</p>
                        <p>{t(lang, "Registered teams", "الفرق المسجلة")}: {count}/{tour.max_teams} · {t(lang, "Members per team", "الأعضاء لكل فريق")}: {tour.team_size} · {t(lang, "Entry", "الاشتراك")}: EGP {Number(tour.entry_fee).toFixed(2)} · {t(lang, "Prize", "الجائزة")}: EGP {Number(tour.prize).toFixed(2)}</p>

                        <div className="adm-tournament-team-list">
                            <strong>{t(lang, "Teams in this tournament", "الفرق في هذه البطولة")} ({tournamentTeams.length})</strong>
                            {tournamentTeams.length === 0 ? (
                                <p className="adm-card-sub">{t(lang, "No teams have joined or registered for this tournament yet.", "لم تنضم أو تسجل فرق في هذه البطولة بعد.")}</p>
                            ) : tournamentTeams.map((team) => (
                                <div className="adm-match-card" key={`${tour.tournament_id}-${team.team_id}`}>
                                    <div className="adm-match-head">
                                        <strong>{team.name}</strong>
                                        <span className={`adm-badge ${team.is_registered ? "adm-badge--green" : "adm-badge--gray"}`}>
                                            {team.is_registered ? t(lang, "Registered", "مسجل") : t(lang, "Forming team", "قيد تكوين الفريق")}
                                        </span>
                                    </div>
                                    <div className="adm-match-meta">
                                        <span>{t(lang, "Leader", "القائد")}: {team.head_name || "—"}</span>
                                        <span>{team.member_count}/{team.max_members} {t(lang, "members", "أعضاء")}</span>
                                        <span>{team.sport_name}</span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="adm-tournament-actions">
                            <button className="adm-btn adm-btn--danger" type="button" disabled={saving} onClick={() => setCancelTarget(tour)}>{t(lang, "Cancel tournament and refund", "إلغاء البطولة ورد الرسوم")}</button>
                        </div>
                        <Field label={t(lang, "Tournament winner", "الفريق الفائز")}>
                            <select
                                className="adm-input adm-select"
                                value={tour.winner_team_id || ""}
                                disabled={saving || !canSelectWinner}
                                onChange={(e) => {
                                    if (!e.target.value && !tour.winner_team_id) return;
                                    run(() => updateTournament(tour.tournament_id, { winnerTeamId: e.target.value || null }, sports), t(lang, "Tournament winner updated.", "تم تحديث الفائز بالبطولة."));
                                }}
                            >
                                <option value="">{t(lang, "Not decided", "لم يحدد بعد")}</option>
                                {eligibleWinnerTeams.map((team) => <option key={team.team_id} value={team.team_id}>{team.name}</option>)}
                            </select>
                            {!hasStarted ? (
                                <small className="adm-card-sub">{t(lang, "A winner can only be selected once the tournament start date arrives.", "لا يمكن تحديد الفائز قبل حلول تاريخ بداية البطولة.")}</small>
                            ) : eligibleWinnerTeams.length === 0 ? (
                                <small className="adm-card-sub">{t(lang, "No registered teams are available to select as winner.", "لا توجد فرق مسجلة لاختيار فائز.")}</small>
                            ) : null}
                        </Field>
                        <button className="adm-btn adm-btn--light" type="button" onClick={() => editTournament(tour)}>{t(lang, "Edit details", "تعديل التفاصيل")}</button>
                    </article>;
                })}
            </div>
            <Pagination total={currentTournaments.length} page={tournamentPage} onChange={setTournamentPage} lang={lang} />
            {currentTournaments.length === 0 && !loading && <p className="adm-empty">{t(lang, "No open or undecided tournaments. Create one above.", "لا توجد بطولات مفتوحة أو لم يُحدد فائزها. أنشئ بطولة من الأعلى.")}</p>}
            <div className="adm-card">
                <div className="adm-card-head"><h2 className="adm-card-title">{t(lang, "Ended tournaments", "البطولات المنتهية")}</h2><span className="adm-badge adm-badge--blue">{endedTournaments.length}</span></div>
                {visibleEndedTournaments.map((tour) => <article className="adm-match-card" key={`ended-${tour.tournament_id}`}>
                    <div className="adm-match-head"><strong>{tour.name}</strong><span className="adm-badge adm-badge--green">{t(lang, "Winner", "الفائز")}: {tour.winner_team_name || "—"}</span></div>
                    <div className="adm-match-meta"><span>{tour.sport_name} · {String(tour.start_date).slice(0, 10)} – {String(tour.end_date).slice(0, 10)}</span><span>{t(lang, "Prize", "الجائزة")}: EGP {Number(tour.prize || 0).toFixed(2)}</span></div>
                </article>)}
                <Pagination total={endedTournaments.length} page={endedPage} onChange={setEndedPage} lang={lang} />
                {endedTournaments.length === 0 && <p className="adm-empty">{t(lang, "No tournaments have ended with a recorded winner yet.", "لا توجد بطولات منتهية تم تسجيل فائز لها بعد.")}</p>}
            </div>
        </>}

        {cancelTarget && <div className="adm-modal-overlay" role="presentation" onClick={() => !saving && setCancelTarget(null)}><div className="adm-modal" role="dialog" aria-modal="true" aria-labelledby="cancel-tournament-title" onClick={(event) => event.stopPropagation()}><div className="adm-modal-header"><h3 id="cancel-tournament-title" className="adm-modal-title">{t(lang, "Cancel and remove tournament?", "إلغاء البطولة وحذفها؟")}</h3><button className="adm-modal-close" type="button" disabled={saving} onClick={() => setCancelTarget(null)} aria-label={t(lang, "Close", "إغلاق")}>×</button></div><div className="adm-modal-body"><p>{t(lang, `This permanently removes “${cancelTarget.name}” and its matches and teams. All members of its teams will be notified, and each team leader will receive the registration fee refund.`, `سيؤدي ذلك إلى حذف «${cancelTarget.name}» ومبارياتها وفرقها نهائيًا. سيصل إشعار إلى أعضاء كل الفرق، وسيسترد قائد كل فريق رسوم التسجيل.`)}</p><div className="adm-modal-actions"><button className="adm-btn adm-btn--light" type="button" disabled={saving} onClick={() => setCancelTarget(null)}>{t(lang, "Keep tournament", "العودة")}</button><button className="adm-btn adm-btn--danger" type="button" disabled={saving} onClick={confirmTournamentCancellation}>{saving ? t(lang, "Cancelling…", "جارٍ الإلغاء…") : t(lang, "Confirm cancellation", "تأكيد الإلغاء")}</button></div></div></div></div>}

        {tab === "matches" && <>
            <div className="adm-card">
                <h2 className="adm-card-title">{t(lang, "Schedule a tournament match", "\u062c\u062f\u0648\u0644\u0629 \u0645\u0628\u0627\u0631\u0627\u0629 \u0641\u064a \u0627\u0644\u0628\u0637\u0648\u0644\u0629")}</h2>
                <form className="adm-form" onSubmit={submitMatch}>
                    <div className="adm-form-row">
                        <Field label={t(lang, "Tournament", "\u0627\u0644\u0628\u0637\u0648\u0644\u0629")}><select className="adm-input adm-select" value={matchForm.tournamentId} onChange={(event) => setMatchForm({ ...blankMatch, tournamentId: event.target.value })} required><option value="">{t(lang, "Choose tournament", "\u0627\u062e\u062a\u0631 \u0627\u0644\u0628\u0637\u0648\u0644\u0629")}</option>{data.tournaments.filter((item) => ["upcoming", "in_progress"].includes(item.status)).map((item) => <option key={item.tournament_id} value={item.tournament_id}>{item.name}</option>)}</select></Field>
                        <Field label={t(lang, "Round", "\u0627\u0644\u062c\u0648\u0644\u0629")}><input className="adm-input" value={matchForm.round} onChange={field(setMatchForm, "round")} placeholder={t(lang, "e.g. Semi-final", "\u0645\u062b\u0627\u0644: \u0646\u0635\u0641 \u0627\u0644\u0646\u0647\u0627\u0626\u064a")} required /></Field>
                        <Field label={t(lang, "Match date", "\u062a\u0627\u0631\u064a\u062e \u0627\u0644\u0645\u0628\u0627\u0631\u0627\u0629")}><input className="adm-input" type="date" min={selectedTournament ? matchMinimumDate : undefined} max={tournamentEndDate || undefined} value={matchForm.matchDate} onChange={field(setMatchForm, "matchDate")} required /></Field>
                        <Field label={t(lang, "Court", "\u0627\u0644\u0645\u0644\u0639\u0628")}><select className="adm-input adm-select" value={matchForm.courtId} onChange={field(setMatchForm, "courtId")} required><option value="">{t(lang, "Choose court", "\u0627\u062e\u062a\u0631 \u0627\u0644\u0645\u0644\u0639\u0628")}</option>{eligibleCourts.map((item) => <option key={item.court_id} value={item.court_id}>{item.name}</option>)}</select></Field>
                        <Field label={t(lang, "First team", "\u0627\u0644\u0641\u0631\u064a\u0642 \u0627\u0644\u0623\u0648\u0644")}><select className="adm-input adm-select" value={matchForm.team1Id} onChange={field(setMatchForm, "team1Id")} required><option value="">{t(lang, "Choose team", "\u0627\u062e\u062a\u0631 \u0627\u0644\u0641\u0631\u064a\u0642")}</option>{registeredTeams.filter((item) => String(item.team_id) !== matchForm.team2Id).map((item) => <option key={item.team_id} value={item.team_id}>{item.name}</option>)}</select></Field>
                        <Field label={t(lang, "Second team", "\u0627\u0644\u0641\u0631\u064a\u0642 \u0627\u0644\u062b\u0627\u0646\u064a")}><select className="adm-input adm-select" value={matchForm.team2Id} onChange={field(setMatchForm, "team2Id")} required><option value="">{t(lang, "Choose team", "\u0627\u062e\u062a\u0631 \u0627\u0644\u0641\u0631\u064a\u0642")}</option>{registeredTeams.filter((item) => String(item.team_id) !== matchForm.team1Id).map((item) => <option key={item.team_id} value={item.team_id}>{item.name}</option>)}</select></Field>
                        <Field label={t(lang, "Referee", "\u0627\u0644\u062d\u0643\u0645")}><select className="adm-input adm-select" value={matchForm.refereeId} onChange={field(setMatchForm, "refereeId")} required><option value="">{t(lang, "Choose referee", "\u0627\u062e\u062a\u0631 \u0627\u0644\u062d\u0643\u0645")}</option>{eligibleReferees.map((item) => <option key={item.referee_id} value={item.referee_id}>{item.first_name} {item.last_name}</option>)}</select></Field>
                        <Field label={t(lang, "Start time", "\u0648\u0642\u062a \u0627\u0644\u0628\u062f\u0627\u064a\u0629")}><input className="adm-input" type="time" value={matchForm.startTime} onChange={field(setMatchForm, "startTime")} required /></Field>
                        <Field label={t(lang, "End time", "\u0648\u0642\u062a \u0627\u0644\u0646\u0647\u0627\u064a\u0629")}><input className="adm-input" type="time" value={matchForm.endTime} onChange={field(setMatchForm, "endTime")} required /></Field>
                    </div>
                    {selectedTournament && (registeredTeams.length < 2 || eligibleCourts.length === 0 || eligibleReferees.length === 0 || (matchForm.matchDate && !matchDateInRange)) && <p className="adm-card-sub">{registeredTeams.length < 2 ? t(lang, "This tournament needs two registered teams before you can schedule a match.", "\u062a\u062d\u062a\u0627\u062c \u0627\u0644\u0628\u0637\u0648\u0644\u0629 \u0625\u0644\u0649 \u0641\u0631\u064a\u0642\u064a\u0646 \u0645\u0633\u062c\u0644\u064a\u0646 \u0642\u0628\u0644 \u062c\u062f\u0648\u0644\u0629 \u0645\u0628\u0627\u0631\u0627\u0629.") : eligibleCourts.length === 0 ? t(lang, "No available court matches this tournament's sport.", "\u0644\u0627 \u064a\u0648\u062c\u062f \u0645\u0644\u0639\u0628 \u0645\u062a\u0627\u062d \u064a\u0646\u0627\u0633\u0628 \u0631\u064a\u0627\u0636\u0629 \u0627\u0644\u0628\u0637\u0648\u0644\u0629.") : eligibleReferees.length === 0 ? t(lang, "No available referee matches this tournament's sport.", "\u0644\u0627 \u064a\u0648\u062c\u062f \u062d\u0643\u0645 \u0645\u062a\u0627\u062d \u064a\u0646\u0627\u0633\u0628 \u0631\u064a\u0627\u0636\u0629 \u0627\u0644\u0628\u0637\u0648\u0644\u0629.") : t(lang, "Choose a match date within the tournament dates.", "\u0627\u062e\u062a\u0631 \u062a\u0627\u0631\u064a\u062e\u064b\u0627 \u0644\u0644\u0645\u0628\u0627\u0631\u0627\u0629 \u0636\u0645\u0646 \u0641\u062a\u0631\u0629 \u0627\u0644\u0628\u0637\u0648\u0644\u0629.")}</p>}
                    <button className="adm-btn adm-btn--primary" disabled={saving || !selectedTournament || registeredTeams.length < 2 || eligibleCourts.length === 0 || eligibleReferees.length === 0 || !matchForm.refereeId || !matchDateInRange || matchForm.endTime <= matchForm.startTime}>{saving ? t(lang, "Scheduling…", "\u062c\u0627\u0631\u064d \u0627\u0644\u062c\u062f\u0648\u0644\u0629…") : t(lang, "Schedule match", "\u062c\u062f\u0648\u0644\u0629 \u0627\u0644\u0645\u0628\u0627\u0631\u0627\u0629")}</button>
                </form>
            </div>
            <div className="adm-card">
                <h2 className="adm-card-title">{t(lang, "Match schedule and results", "\u062c\u062f\u0648\u0644 \u0627\u0644\u0645\u0628\u0627\u0631\u064a\u0627\u062a \u0648\u0627\u0644\u0646\u062a\u0627\u0626\u062c")}</h2>
                {visibleMatches.map((match) => {
                    const tournament = data.tournaments.find((item) => Number(item.tournament_id) === Number(match.tournament_id));
                    return <MatchCard
                        key={match.match_id}
                        match={match}
                        tournament={tournament}
                        teams={data.teams}
                        lang={lang}
                        saving={saving}
                        onSave={(values) => run(() => recordMatchResult(match.match_id, values), t(lang, "Match result saved.", "\u062a\u0645 \u062d\u0641\u0638 \u0646\u062a\u064a\u062c\u0629 \u0627\u0644\u0645\u0628\u0627\u0631\u0627\u0629."))}
                    />;
                })}
                <Pagination total={matches.length} page={matchPage} onChange={setMatchPage} lang={lang} />
                {matches.length === 0 && <p className="adm-empty">{t(lang, "No matches scheduled.", "\u0644\u0627 \u062a\u0648\u062c\u062f \u0645\u0628\u0627\u0631\u064a\u0627\u062a \u0645\u062c\u062f\u0648\u0644\u0629.")}</p>}
            </div>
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
function MatchCard({ match, tournament, teams, lang, saving, onSave }) {
    const [result, setResult] = useState(match.result || "");
    const [outcome, setOutcome] = useState(match.is_tie ? "tie" : match.winner_team_id ? String(match.winner_team_id) : "");
    const participatingTeams = teams.filter((team) => [Number(match.team1_id), Number(match.team2_id)].includes(Number(team.team_id)));
    const score = result.trim().match(/^(\d+)\s*[-–—]\s*(\d+)$/u);
    const scoreMismatch = score && outcome
        ? Number(score[1]) === Number(score[2])
            ? outcome !== "tie"
            : outcome === "tie" || outcome !== String(Number(score[1]) > Number(score[2]) ? match.team1_id : match.team2_id)
        : false;
    const hasSavedResult = typeof match.result === "string" && Boolean(match.result.trim());
    const locked = hasSavedResult
        || ["completed", "cancelled"].includes(match.status)
        || Boolean(tournament?.prize_awarded || tournament?.winner_team_id);
    const outcomeName = match.is_tie
        ? t(lang, "Tie", "\u062a\u0639\u0627\u062f\u0644")
        : match.winner_team_name || participatingTeams.find((team) => Number(team.team_id) === Number(match.winner_team_id))?.name || "—";

    return (
        <div className="adm-match-card">
            <div className="adm-match-head">
                <strong>{match.team1_name} vs {match.team2_name}</strong>
                <span>{match.round} · {match.court_name}</span>
            </div>
            <div className="adm-match-meta">
                <span>{String(match.match_date).slice(0, 10)} · {String(match.start_time).slice(0, 5)}–{String(match.end_time).slice(0, 5)}</span>
                <span>{match.referee_name || "—"}</span>
                <span>{match.status}</span>
            </div>
            {locked ? (
                <div className="adm-match-meta" aria-label={t(lang, "Final match result", "نتيجة المباراة النهائية")}>
                    <span><strong>{t(lang, "Result", "النتيجة")}:</strong> {match.result || "—"}</span>
                    <span><strong>{t(lang, "Winner or tie", "الفائز أو التعادل")}:</strong> {outcomeName}</span>
                </div>
            ) : (
                <>
                    <div className="adm-form-row">
                        <Field label={t(lang, "Result", "النتيجة")}>
                            <input className="adm-input" value={result} onChange={(event) => setResult(event.target.value)} placeholder="2–1" aria-invalid={Boolean(scoreMismatch)} />
                        </Field>
                        <Field label={t(lang, "Winner or tie", "الفائز أو تعادل")}>
                            <select className="adm-input adm-select" value={outcome} onChange={(event) => setOutcome(event.target.value)} aria-invalid={Boolean(scoreMismatch)}>
                                <option value="">{t(lang, "Choose winner or tie", "اختر الفائز أو تعادل")}</option>
                                <option value="tie">{t(lang, "Tie", "تعادل")}</option>
                                {participatingTeams.map((team) => <option key={team.team_id} value={team.team_id}>{team.name}</option>)}
                            </select>
                        </Field>
                        <button
                            className="adm-btn adm-btn--primary"
                            type="button"
                            disabled={saving || !result.trim() || !outcome || Boolean(scoreMismatch)}
                            onClick={() => onSave({
                                result,
                                winnerTeamId: outcome === "tie" ? null : outcome,
                                isTie: outcome === "tie",
                                status: "completed",
                            })}
                        >
                            {t(lang, "Save result", "حفظ نتيجة المباراة")}
                        </button>
                    </div>
                    {scoreMismatch && <p className="adm-alert adm-alert--error" role="alert">
                        {t(lang, "The selected winner or tie does not match this score. Scores like 2–1 require the first or second team to win; equal scores require a tie.", "الفائز أو التعادل المختار لا يتوافق مع النتيجة. نتيجة مثل ٢–١ تتطلب اختيار أحد الفريقين، والنتيجة المتساوية تتطلب اختيار التعادل.")}
                    </p>}
                </>
            )}
        </div>
    );
}
