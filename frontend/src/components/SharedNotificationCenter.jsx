import DashboardIcon from "./DashboardIcon";

const tr = (lang, en, ar) => lang === "ar" ? ar : en;

export default function SharedNotificationCenter({ items = [], lang = "en", onRead, onReadAll }) {
    const unread = items.filter((item) => !item.read).length;
    const date = (value) => value ? new Date(value).toLocaleString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
    return <section className="shared-notifications" aria-live="polite">
        <header className="shared-notifications-head"><div><h2>{tr(lang, "Notifications", "الإشعارات")}</h2><p>{unread ? tr(lang, `${unread} unread`, `${unread} غير مقروء`) : tr(lang, "All caught up", "لا توجد إشعارات جديدة")}</p></div>{unread > 0 && <button type="button" onClick={onReadAll}>{tr(lang, "Mark all read", "تحديد الكل كمقروء")}</button>}</header>
        <div className="shared-notifications-list">{items.length ? items.map((item) => <button type="button" key={item.id} className={`shared-notification ${item.read ? "" : "is-unread"}`} onClick={() => !item.read && onRead?.(item.id)}><span className="shared-notification-icon"><DashboardIcon name="notifications" size={18} /></span><span className="shared-notification-copy"><strong>{item.title || tr(lang, "ClubHub update", "تحديث من ClubHub")}</strong><span>{item.body}</span><small>{date(item.date)}</small></span>{!item.read && <i className="shared-notification-dot" />}</button>) : <div className="shared-notifications-empty"><DashboardIcon name="notifications" size={24} /><strong>{tr(lang, "No notifications yet", "لا توجد إشعارات بعد")}</strong></div>}</div>
    </section>;
}
