import DashboardIcon from "./DashboardIcon";

export default function DashboardMetric({ label, value, sub, icon = "overview", accent, onClick, actionLabel }) {
    const content = (
        <>
            <span className="dashboard-metric-icon" style={accent ? { "--metric-accent": accent } : undefined}>
                {typeof icon === "string" ? <DashboardIcon name={icon} size={19} /> : icon}
            </span>
            <span className="dashboard-metric-copy">
                <span className="dashboard-metric-label">{label}</span>
                <strong className="dashboard-metric-value">{value}</strong>
                {sub && <span className="dashboard-metric-sub">{sub}</span>}
                {actionLabel && <span className="dashboard-metric-action">{actionLabel}<span aria-hidden="true"> →</span></span>}
            </span>
        </>
    );

    return onClick ? (
        <button type="button" className="dashboard-metric dashboard-metric--action" onClick={onClick}>{content}</button>
    ) : (
        <article className="dashboard-metric">{content}</article>
    );
}
