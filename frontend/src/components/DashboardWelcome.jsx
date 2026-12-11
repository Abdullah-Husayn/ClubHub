export default function DashboardWelcome({ eyebrow, title, description, actions = [] }) {
    return (
        <section className="dashboard-welcome">
            <div className="dashboard-welcome-copy">
                {eyebrow && <span className="dashboard-welcome-eyebrow">{eyebrow}</span>}
                <h1>{title}</h1>
                {description && <p>{description}</p>}
                {actions.length > 0 && <div className="dashboard-welcome-actions">{actions.map((action) => (
                    <button type="button" key={action.label} onClick={action.onClick}>{action.label}</button>
                ))}</div>}
            </div>
            <span className="dashboard-welcome-mark" aria-hidden="true"><i /><i /><i /></span>
        </section>
    );
}
