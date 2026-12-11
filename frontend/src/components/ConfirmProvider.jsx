import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import "../styles/confirm-dialog.css";

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
    const [dialog, setDialog] = useState(null);
    const resolver = useRef(null);

    const confirm = useCallback((options) => new Promise((resolve) => {
        resolver.current?.(false);
        resolver.current = resolve;
        setDialog(options);
    }), []);

    const resolve = useCallback((answer) => {
        resolver.current?.(answer);
        resolver.current = null;
        setDialog(null);
    }, []);

    useEffect(() => {
        if (!dialog) return undefined;
        const onKeyDown = (event) => {
            if (event.key === "Escape") resolve(false);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [dialog, resolve]);

    return <ConfirmContext.Provider value={confirm}>
        {children}
        {dialog && <div className="app-confirm-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) resolve(false); }}>
            <section className="app-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="app-confirm-title" aria-describedby="app-confirm-message">
                <h2 id="app-confirm-title">{dialog.title}</h2>
                <p id="app-confirm-message">{dialog.message}</p>
                <div className="app-confirm-actions">
                    <button type="button" className="app-confirm-cancel" onClick={() => resolve(false)}>{dialog.cancelLabel || "Cancel"}</button>
                    <button type="button" className={dialog.danger ? "app-confirm-submit app-confirm-submit--danger" : "app-confirm-submit"} autoFocus onClick={() => resolve(true)}>{dialog.confirmLabel || "Continue"}</button>
                </div>
            </section>
        </div>}
    </ConfirmContext.Provider>;
}

export function useConfirm() {
    const confirm = useContext(ConfirmContext);
    if (!confirm) throw new Error("useConfirm must be used inside ConfirmProvider.");
    return confirm;
}
