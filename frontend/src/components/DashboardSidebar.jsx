import { useState } from "react";
import logo from "../assets/logo.svg";
import DashboardIcon from "./DashboardIcon";
import { changePassword, getMyProfile, updateMyProfile } from "../services/authApi";

const copy = {
    en: { overview: "Overview", account: "Account settings", info: "Personal information", password: "Change password", current: "Current password", next: "New password", confirm: "Confirm new password", save: "Save changes", saved: "Changes saved.", min: "Use at least 8 characters.", mismatch: "Passwords do not match.", first: "First name", last: "Last name", username: "Username", phone: "Phone number", cancel: "Cancel", close: "Close" },
    ar: { overview: "نظرة عامة", account: "إعدادات الحساب", info: "البيانات الشخصية", password: "تغيير كلمة المرور", current: "كلمة المرور الحالية", next: "كلمة المرور الجديدة", confirm: "تأكيد كلمة المرور الجديدة", save: "حفظ التغييرات", saved: "تم حفظ التغييرات.", min: "استخدم 8 أحرف على الأقل.", mismatch: "كلمتا المرور غير متطابقتين.", first: "الاسم الأول", last: "اسم العائلة", username: "اسم المستخدم", phone: "رقم الهاتف", cancel: "إلغاء", close: "إغلاق" },
};

export default function DashboardSidebar({ role, displayName, roleLabel, items, activeId, open, lang, onNavigate, onToggleLang, darkMode, onToggleDark, onLogout, onClose, onUserUpdated }) {
    const [passwordOpen, setPasswordOpen] = useState(false);
    const [tab, setTab] = useState("info");
    const [profileLoading, setProfileLoading] = useState(false);
    const [profileForm, setProfileForm] = useState({ firstName: "", lastName: "", username: "", phone: "" });
    const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
    const [error, setError] = useState("");
    const [success, setSuccess] = useState(false);
    const [saving, setSaving] = useState(false);
    const t = copy[lang] || copy.en;
    const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

    const submitPassword = async (event) => {
        event.preventDefault();
        setError(""); setSuccess(false);
        if (form.newPassword.length < 8) { setError(t.min); return; }
        if (form.newPassword !== form.confirmPassword) { setError(t.mismatch); return; }
        setSaving(true);
        try {
            await changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
            setSuccess(true); setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
        } catch (err) { setError(err.message); }
        finally { setSaving(false); }
    };
    const openAccount = async () => {
        setPasswordOpen(true); setTab("info"); setError(""); setSuccess(false); setProfileLoading(true);
        try { const profile = await getMyProfile(); setProfileForm({ firstName: profile.firstName || "", lastName: profile.lastName || "", username: profile.username || "", phone: profile.phone || "" }); }
        catch (err) { setError(err.message); }
        finally { setProfileLoading(false); }
    };
    const submitProfile = async (event) => {
        event.preventDefault(); setError(""); setSuccess(false);
        if (!profileForm.firstName.trim() || !profileForm.lastName.trim() || !profileForm.phone.trim()) { setError(lang === "ar" ? "أكمل الاسم ورقم الهاتف." : "Enter your name and phone number."); return; }
        setSaving(true);
        try { const result = await updateMyProfile({ firstName: profileForm.firstName, lastName: profileForm.lastName, phone: profileForm.phone }); onUserUpdated?.(result.user); setSuccess(true); }
        catch (err) { setError(err.message); }
        finally { setSaving(false); }
    };

    return <>
        {open && <button type="button" className="dashboard-sidebar-scrim" aria-label={t.close} onClick={onClose} />}
        <aside className={`dashboard-sidebar ${open ? "is-open" : ""}`} data-role={role}>
            <div className="dashboard-sidebar-brand"><img src={logo} alt="" /><strong>ClubHub</strong><span className="dashboard-sidebar-role">{roleLabel}</span><button type="button" className="dashboard-sidebar-close" aria-label={lang === "ar" ? "إغلاق القائمة" : "Close navigation"} onClick={onClose}><DashboardIcon name="close" /></button></div>
            <div className="dashboard-sidebar-user"><span className="dashboard-sidebar-avatar">{initials || roleLabel?.slice(0, 1)}</span><span className="dashboard-sidebar-user-copy"><strong>{displayName}</strong><small>{roleLabel}</small></span></div>
            <nav className="dashboard-sidebar-nav" aria-label={`${roleLabel} navigation`}>
                {items.map((item) => <button key={item.id} type="button" className={`dashboard-sidebar-link ${activeId === item.id ? "is-active" : ""}`} onClick={() => { onNavigate(item.id); onClose(); }}>
                    <span className="dashboard-sidebar-icon">{item.icon || <DashboardIcon name={item.id === "dashboard" ? "overview" : item.id} />}</span><span className="dashboard-sidebar-label">{item.label}</span>{item.badge > 0 && <span className="dashboard-sidebar-badge">{item.badge}</span>}
                </button>)}
            </nav>
            <footer className="dashboard-sidebar-footer">
                <button type="button" className="dashboard-sidebar-utility" onClick={onToggleLang}><DashboardIcon name="globe" /><span>{lang === "en" ? "العربية" : "English"}</span></button>
                <button type="button" className="dashboard-sidebar-utility" onClick={onToggleDark}><DashboardIcon name={darkMode ? "sun" : "moon"} /><span>{darkMode ? (lang === "ar" ? "الوضع الفاتح" : "Light mode") : (lang === "ar" ? "الوضع الداكن" : "Dark mode")}</span></button>
                <button type="button" className="dashboard-sidebar-utility" onClick={openAccount}><DashboardIcon name="profile" /><span>{t.account}</span></button>
                <button type="button" className="dashboard-sidebar-logout" onClick={onLogout}><DashboardIcon name="logout" /><span>{lang === "ar" ? "تسجيل الخروج" : "Log out"}</span></button>
            </footer>
        </aside>
        {passwordOpen && <div className="dashboard-account-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPasswordOpen(false); }}>
            <section className="dashboard-account-dialog" role="dialog" aria-modal="true" aria-labelledby="dashboard-password-title">
                <button type="button" className="dashboard-account-close" onClick={() => setPasswordOpen(false)} aria-label={t.close}>×</button>
                <h2 id="dashboard-password-title">{t.account}</h2>
                <div className="dashboard-account-tabs"><button type="button" className={tab === "info" ? "is-active" : ""} onClick={() => { setTab("info"); setError(""); setSuccess(false); }}>{t.info}</button><button type="button" className={tab === "password" ? "is-active" : ""} onClick={() => { setTab("password"); setError(""); setSuccess(false); }}>{t.password}</button></div>
                {tab === "info" ? <form onSubmit={submitProfile}>
                    <label>{t.first}<input autoComplete="given-name" value={profileForm.firstName} onChange={(e) => setProfileForm({ ...profileForm, firstName: e.target.value })} required /></label>
                    <label>{t.last}<input autoComplete="family-name" value={profileForm.lastName} onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })} required /></label>
                    <label>{t.username}<input dir="ltr" value={profileForm.username} readOnly disabled /></label>
                    <label>{t.phone}<input type="tel" autoComplete="tel" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} required /></label>
                    {profileLoading && <p>{lang === "ar" ? "جارٍ تحميل البيانات…" : "Loading profile…"}</p>}
                    {error && <p className="dashboard-account-error" role="alert">{error}</p>}{success && <p className="dashboard-account-success" role="status">{t.saved}</p>}
                    <div className="dashboard-account-actions"><button type="button" onClick={() => setPasswordOpen(false)}>{t.cancel}</button><button type="submit" disabled={saving || profileLoading}>{saving ? "…" : t.save}</button></div>
                </form> : <form onSubmit={submitPassword}>
                    <label>{t.current}<input type="password" autoComplete="current-password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} required /></label>
                    <label>{t.next}<input type="password" autoComplete="new-password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} required minLength={8} /></label>
                    <label>{t.confirm}<input type="password" autoComplete="new-password" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} required minLength={8} /></label>
                    {error && <p className="dashboard-account-error" role="alert">{error}</p>}{success && <p className="dashboard-account-success" role="status">{t.saved}</p>}
                    <div className="dashboard-account-actions"><button type="button" onClick={() => setPasswordOpen(false)}>{t.cancel}</button><button type="submit" disabled={saving}>{saving ? "…" : t.save}</button></div>
                </form>}
            </section>
        </div>}
    </>;
}
