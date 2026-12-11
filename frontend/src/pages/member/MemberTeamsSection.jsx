import { useCallback, useEffect, useMemo, useState } from "react";
import { useConfirm } from "../../components/ConfirmProvider";
import DashboardIcon from "../../components/DashboardIcon";
import {
    createMemberTeam,
    decideJoinRequest,
    fetchMemberTeams,
    registerTeamForTournament,
    requestTeamMembership,
    leaveMemberTeam,
} from "../../services/teamApi";
import "../../styles/member-teams.css";

const copy = {
    en: {
        title: "Teams & tournaments", subtitle: "Build your squad, find teammates, and enter upcoming competitions.",
        create: "Create a team", name: "Team name", sport: "Sport", chooseSport: "Choose a sport", size: "Players needed", createAction: "Send for approval", createHint: "Your team becomes available after an admin approves it. You’ll be its head.",
        find: "Find a team", directory: "Approved teams", head: "Team head", members: "players", join: "Request to join", requested: "Request pending", member: "You’re on this team", full: "Team full", noTeams: "No approved teams are looking for players right now.",
        myTeams: "My teams", adminPending: "Waiting for admin approval", roster: "Roster", openRequests: "Join requests", approve: "Approve", reject: "Decline", noRequests: "No join requests need your review.",
        events: "Upcoming tournaments", enter: "Enter tournament", complete: "Complete your team to enter", already: "Team entered", slots: "team places", none: "No upcoming tournaments are open yet.",
        loading: "Loading teams…", retry: "Try again", sizeHint: "The team head counts toward the total player limit.",
        setupTitle: "This feature needs a database update",
        setupText: "The team and tournament tables are not ready in the connected database yet. Apply the update from the backend folder, then refresh this page.",
        setupCommand: "npm run deploy-tournament-db",
        loadTitle: "We couldn’t load your team workspace",
        loadText: "Check that the ClubHub server is running, then try again.",
        howTitle: "How teams work",
        howOne: "Create your team and choose its sport and player limit.",
        howTwo: "An admin reviews the new team before it appears in the directory.",
        howThree: "Fill the roster, then the team head can enter an eligible tournament.",
    },
    ar: {
        title: "الفرق والبطولات", subtitle: "كوّن فريقك، وابحث عن زملاء، وشارك في البطولات القادمة.",
        create: "إنشاء فريق", name: "اسم الفريق", sport: "الرياضة", chooseSport: "اختر الرياضة", size: "عدد اللاعبين المطلوب", createAction: "إرسال للاعتماد", createHint: "سيظهر الفريق للأعضاء بعد موافقة الأدمن، وستكون أنت رئيسه.",
        find: "ابحث عن فريق", directory: "فرق معتمدة", head: "رئيس الفريق", members: "لاعبين", join: "طلب الانضمام", requested: "الطلب قيد الانتظار", member: "أنت عضو في الفريق", full: "الفريق مكتمل", noTeams: "لا توجد فرق معتمدة تبحث عن لاعبين حالياً.",
        myTeams: "فرقي", adminPending: "بانتظار موافقة الأدمن", roster: "الأعضاء", openRequests: "طلبات الانضمام", approve: "موافقة", reject: "رفض", noRequests: "لا توجد طلبات انضمام بانتظارك.",
        events: "البطولات القادمة", enter: "تسجيل الفريق", complete: "أكمل عدد الفريق قبل التسجيل", already: "الفريق مسجل", slots: "أماكن للفرق", none: "لا توجد بطولات قادمة مفتوحة حالياً.",
        loading: "جارٍ تحميل الفرق…", retry: "أعد المحاولة", sizeHint: "يُحسب رئيس الفريق ضمن العدد الإجمالي للاعبين.",
    },
};

export default function MemberTeamsSection({ lang = "en" }) {
    const confirm = useConfirm();
    const t = copy[lang] || copy.en;
    const [data, setData] = useState({ availableTeams: [], myTeams: [], incomingRequests: [], outgoingRequests: [], tournaments: [], sports: [] });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [errorCode, setErrorCode] = useState("");
    const [hasLoaded, setHasLoaded] = useState(false);
    const [notice, setNotice] = useState("");
    const [form, setForm] = useState({ name: "", sportId: "", maxMembers: "5" });
    const [teamForTournament, setTeamForTournament] = useState({});

    const load = useCallback(async () => {
        setLoading(true); setError(""); setErrorCode("");
        try { setData(await fetchMemberTeams()); setHasLoaded(true); }
        catch (issue) { setError(issue.message || "Could not load team data."); setErrorCode(issue.code || ""); }
        finally { setLoading(false); }
    }, []);
    useEffect(() => { Promise.resolve().then(load); }, [load]);

    const act = async (action, success) => {
        setSaving(true); setError(""); setErrorCode(""); setNotice("");
        try { await action(); await load(); setNotice(success); return true; }
        catch (issue) { setError(issue.message || "That action could not be completed."); setErrorCode(issue.code || ""); return false; }
        finally { setSaving(false); }
    };
    const activeMyTeams = useMemo(() => data.myTeams.filter((team) => team.status === "active" && team.is_head), [data.myTeams]);
    const create = async (event) => {
        event.preventDefault();
        if (!form.name.trim() || !form.sportId || Number(form.maxMembers) < 2 || Number(form.maxMembers) > 50) {
            setError(lang === "ar" ? "أدخل اسم الفريق والرياضة وحدد عدداً بين لاعبين و50 لاعباً." : "Enter a team name and sport, and choose a size from 2 to 50 players.");
            return;
        }
        const created = await act(() => createMemberTeam({ name: form.name.trim(), sportId: Number(form.sportId), maxMembers: Number(form.maxMembers) }), lang === "ar" ? "تم إرسال طلب الفريق إلى الأدمن." : "Your team has been sent to the admin for approval.");
        if (created) setForm({ name: "", sportId: "", maxMembers: "5" });
    };
    const leave = async (team) => {
        const message = team.is_head
            ? (lang === "ar" ? `مغادرة ${team.name} ستحذف الفريق وتزيل عضوية جميع أعضائه. هل تريد المتابعة؟` : `Leaving ${team.name} will delete the team and remove all members from it. Continue?`)
            : (lang === "ar" ? `هل تريد مغادرة ${team.name}؟` : `Leave ${team.name}?`);
        const accepted = await confirm({ title: lang === "ar" ? "تأكيد مغادرة الفريق" : "Confirm leaving team", message, confirmLabel: lang === "ar" ? "مغادرة" : "Leave", cancelLabel: lang === "ar" ? "إلغاء" : "Cancel", danger: true });
        if (!accepted) return;
        await act(() => leaveMemberTeam(team.team_id), lang === "ar" ? "تمت مغادرة الفريق." : "You left the team.");
    };

    if (loading && !hasLoaded) return <div className="mt-state" role="status">{t.loading}</div>;
    if (!hasLoaded) return <section className="mt-page" dir={lang === "ar" ? "rtl" : "ltr"}>
        <article className="mt-failure-card" role="alert">
            <span className="mt-failure-icon"><DashboardIcon name="teams" size={23} /></span>
            <div className="mt-failure-copy">
                <h2>{errorCode === "TOURNAMENT_DB_UPDATE_REQUIRED" ? (t.setupTitle || "يحتاج هذا الجزء إلى تحديث قاعدة البيانات") : (t.loadTitle || "تعذر تحميل بيانات الفرق")}</h2>
                <p>{errorCode === "TOURNAMENT_DB_UPDATE_REQUIRED" ? (t.setupText || "جداول الفرق والبطولات غير مهيأة بعد. نفّذ أمر التحديث من مجلد backend ثم أعد تحميل الصفحة.") : error || (t.loadText || "تأكد من تشغيل خادم ClubHub ثم أعد المحاولة.")}</p>
                {errorCode === "TOURNAMENT_DB_UPDATE_REQUIRED" && <code>{t.setupCommand || "npm run deploy-tournament-db"}</code>}
                <button className="mt-primary" type="button" onClick={load}>{t.retry}</button>
            </div>
        </article>
    </section>;
    return <section className="mt-page" dir={lang === "ar" ? "rtl" : "ltr"}>

        {error && <div className="mt-alert mt-alert--error" role="alert">{error}{!data.sports.length && <button type="button" onClick={load}>{t.retry}</button>}</div>}
        {notice && <div className="mt-alert mt-alert--success" role="status">{notice}</div>}

        <div className="mt-grid mt-grid--top">
            <article className="mt-card mt-create-card"><div className="mt-card-title"><span className="mt-icon"><DashboardIcon name="plus" /></span><div><h3>{t.create}</h3><p>{t.createHint}</p></div></div>
                <form onSubmit={create} className="mt-form">
                    <label>{t.name}<input maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
                    <div className="mt-form-row"><label>{t.sport}<select value={form.sportId} onChange={(event) => setForm({ ...form, sportId: event.target.value })} required><option value="">{t.chooseSport}</option>{data.sports.map((sport) => <option value={sport.sport_id} key={sport.sport_id}>{sport.name}</option>)}</select></label>
                        <label>{t.size}<input type="number" min="2" max="50" value={form.maxMembers} onChange={(event) => setForm({ ...form, maxMembers: event.target.value })} required /></label></div>
                    <small>{t.sizeHint}</small><button className="mt-primary" disabled={saving}>{t.createAction}</button>
                </form>
            </article>
            <article className="mt-card mt-how-card"><div className="mt-card-title"><span className="mt-icon"><DashboardIcon name="tournaments" /></span><div><h3>{t.howTitle || (lang === "ar" ? "كيف تعمل الفرق" : "How teams work")}</h3><p>{t.subtitle}</p></div></div><ol><li>{t.howOne || (lang === "ar" ? "أنشئ فريقك وحدد الرياضة وعدد اللاعبين" : "Create a team and set its sport and player limit.")}</li><li>{t.howTwo || (lang === "ar" ? "يراجع الأدمن الفريق قبل ظهوره للأعضاء" : "An admin reviews your team before it appears to members.")}</li><li>{t.howThree || (lang === "ar" ? "أكمل العدد ليسجل رئيس الفريق في البطولة" : "Fill the roster so the team head can enter a tournament.")}</li></ol></article>
        </div>

        {data.incomingRequests.length > 0 && <article className="mt-card mt-requests-card"><div className="mt-card-title"><span className="mt-icon"><DashboardIcon name="coaches" /></span><div><h3>{t.openRequests}</h3><p>{lang === "ar" ? "\u0631\u0626\u064a\u0633 \u0627\u0644\u0641\u0631\u064a\u0642 \u0641\u0642\u0637 \u064a\u0648\u0627\u0641\u0642 \u0639\u0644\u0649 \u0627\u0644\u0623\u0639\u0636\u0627\u0621 \u0627\u0644\u062c\u062f\u062f." : "Only the team head can approve new members."}</p></div><span className="mt-count">{data.incomingRequests.length}</span></div>
            <div className="mt-request-list">{data.incomingRequests.map((request) => <div className="mt-request" key={request.team_join_request_id}><div><strong>{request.member_name}</strong><span>{request.team_name}{" \u00b7 "}{new Date(request.created_at).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB")}</span></div><div className="mt-request-actions"><button disabled={saving} onClick={() => void act(() => decideJoinRequest(request.team_join_request_id, "approved"), lang === "ar" ? "\u062a\u0645\u062a \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0644\u0627\u0639\u0628 \u0625\u0644\u0649 \u0627\u0644\u0641\u0631\u064a\u0642." : "The player joined your team.")}>{t.approve}</button><button className="mt-quiet" disabled={saving} onClick={() => void act(() => decideJoinRequest(request.team_join_request_id, "rejected"), lang === "ar" ? "\u062a\u0645 \u0631\u0641\u0636 \u0627\u0644\u0637\u0644\u0628." : "The request was declined.")}>{t.reject}</button></div></div>)}</div>
        </article>}

        <article className="mt-card"><div className="mt-section-title"><div><h3>{t.myTeams}</h3><p>{lang === "ar" ? "حالة الاعتماد وعدد اللاعبين في كل فريق." : "Approval status and player count for every team you belong to."}</p></div></div>
            <div className="mt-team-grid">{data.myTeams.map((team) => <div className="mt-team-card" key={team.team_id}><div className="mt-team-top"><span className="mt-team-mark"><DashboardIcon name="teams" /></span><span className={`mt-status mt-status--${team.status}`}>{team.status === "pending" ? t.adminPending : team.status}</span></div><h4>{team.name}</h4><p>{team.sport_name} · {t.head}: {team.head_name}</p><div className="mt-progress-label"><span>{t.roster}</span><strong>{team.member_count}/{team.max_members}</strong></div><div className="mt-progress"><i style={{ width: `${Math.min(100, team.member_count / team.max_members * 100)}%` }} /></div><button className="mt-quiet" type="button" disabled={saving} onClick={() => void leave(team)}>{lang === "ar" ? "مغادرة الفريق" : "Leave team"}</button></div>)}
                {!data.myTeams.length && <p className="mt-empty">{lang === "ar" ? "لم تنضم إلى فريق بعد." : "You are not on a team yet."}</p>}</div>
        </article>

        <article className="mt-card"><div className="mt-section-title"><div><h3>{t.find}</h3><p>{lang === "ar" ? "طلبات الانضمام لا تصبح عضوية إلا بعد موافقة رئيس الفريق." : "A join request becomes membership only after the team head approves it."}</p></div></div>
            <div className="mt-team-grid">{data.availableTeams.filter((team) => !team.is_member).map((team) => <div className="mt-team-card" key={team.team_id}><div className="mt-team-top"><span className="mt-team-mark"><DashboardIcon name="teams" /></span><span className="mt-open-spots">{team.max_members - team.member_count} {t.members}</span></div><h4>{team.name}</h4><p>{team.sport_name} · {t.head}: {team.head_name}</p><div className="mt-progress-label"><span>{t.roster}</span><strong>{team.member_count}/{team.max_members}</strong></div><div className="mt-progress"><i style={{ width: `${Math.min(100, team.member_count / team.max_members * 100)}%` }} /></div>
                    <button className="mt-secondary" disabled={saving || team.member_count >= team.max_members || team.my_request_status === "pending"} onClick={() => void act(() => requestTeamMembership(team.team_id), lang === "ar" ? "تم إرسال طلبك إلى رئيس الفريق." : "Your request has been sent to the team head.")}>{team.my_request_status === "pending" ? t.requested : team.member_count >= team.max_members ? t.full : t.join}</button>
                </div>)}
                {!data.availableTeams.some((team) => !team.is_member) && <p className="mt-empty">{t.noTeams}</p>}</div>
        </article>

        <article className="mt-card"><div className="mt-section-title"><div><h3>{t.events}</h3><p>{lang === "ar" ? "يمكن لرئيس الفريق تسجيل الفريق بعد اعتماد الأدمن واكتمال العدد." : "The team head can enter after admin approval and when the roster is full."}</p></div></div>
            <div className="mt-event-list">{data.tournaments.map((tournament) => {
                const registeredIds = (tournament.registered_team_ids || []).map(Number);
                const eligible = activeMyTeams.filter((team) => Number(team.sport_id) === Number(tournament.sport_id));
                const selectedId = Number(teamForTournament[tournament.tournament_id] || eligible[0]?.team_id || 0);
                const team = eligible.find((item) => Number(item.team_id) === selectedId);
                const full = team && Number(team.member_count) >= Number(team.max_members);
                const registered = team && registeredIds.includes(Number(team.team_id));
                const spaces = Number(tournament.max_teams) - Number(tournament.registered_team_count);
                return <div className="mt-event" key={tournament.tournament_id}><div className="mt-event-main"><span className="mt-event-icon"><DashboardIcon name="tournaments" /></span><div><h4>{tournament.name}</h4><p>{tournament.sport_name} · {tournament.format} · {String(tournament.start_date).slice(0, 10)}</p></div></div><div className="mt-event-action">{eligible.length > 0 && <select aria-label={lang === "ar" ? "اختر فريقاً" : "Choose a team"} value={team?.team_id || ""} onChange={(event) => setTeamForTournament({ ...teamForTournament, [tournament.tournament_id]: event.target.value })}>{eligible.map((item) => <option key={item.team_id} value={item.team_id}>{item.name}</option>)}</select>}
                    {registered ? <span className="mt-status mt-status--active">{t.already}</span> : <button className="mt-primary" disabled={saving || !team || !full || spaces <= 0} title={team && !full ? t.complete : undefined} onClick={() => void act(() => registerTeamForTournament(tournament.tournament_id, team.team_id), lang === "ar" ? "تم تسجيل الفريق في البطولة." : "Your team is entered in the tournament.")}>{team && !full ? t.complete : t.enter}</button>}
                    <small>{spaces} {t.slots}</small>
                </div></div>;
            })}{!data.tournaments.length && <p className="mt-empty">{t.none}</p>}</div>
        </article>
    </section>;
}
