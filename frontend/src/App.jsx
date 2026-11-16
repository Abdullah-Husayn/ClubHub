import { useState } from "react";
import logo from "./assets/logo.svg";
import { loginUser } from "./services/authApi";
import "./App.css";

const COPY = {
    en: {
        langButton: "العربية",
        brand: "ClubHub",
        title: "Welcome back",
        subtitle:
            "Log in to book courts, join training programs and manage your club",
        identifierLabel: "Email or username",
        identifierPlaceholder: "you@example.com",
        passwordLabel: "Password",
        passwordPlaceholder: "Enter your password",
        showPasswordAria: "Show password",
        hidePasswordAria: "Hide password",
        submitDefault: "Log in",
        submitLoading: "Logging in...",
        noAccount: "Don't have an account?",
        signUp: "Sign up",
        coachNote: "Coach accounts are activated after an admin accepts them",
        errors: {
            identifierRequired: "Enter your email or username",
            passwordRequired: "Enter your password",
            invalidCredentials: "Invalid email/username or password",
            serverError: "Unable to connect to the server. Please try again.",
        },
        loggedInBadge: "Authenticated",
        loggedInWelcome: "Welcome back to ClubHub",
        logoutButton: "Back to Login",
    },
    ar: {
        langButton: "English",
        brand: "ClubHub",
        title: "أهلاً بعودتك",
        subtitle:
            "سجل الدخول لحجز الملاعب والانضمام إلى البرامج التدريبية وإدارة ناديك.",
        identifierLabel: "البريد الإلكتروني أو اسم المستخدم",
        identifierPlaceholder: "you@example.com",
        passwordLabel: "كلمة المرور",
        passwordPlaceholder: "أدخل كلمة المرور",
        showPasswordAria: "إظهار كلمة المرور",
        hidePasswordAria: "إخفاء كلمة المرور",
        submitDefault: "تسجيل الدخول",
        submitLoading: "جاري تسجيل الدخول...",
        noAccount: "ليس لديك حساب؟",
        signUp: "إنشاء حساب",
        coachNote: "تُفعّل حسابات المدربين بعد موافقة أحد المشرفين",
        errors: {
            identifierRequired: "أدخل البريد الإلكتروني أو اسم المستخدم",
            passwordRequired: "أدخل كلمة المرور",
            invalidCredentials:
                "البريد الإلكتروني أو اسم المستخدم أو كلمة المرور غير صحيحة",
            serverError: "تعذر الاتصال بالخادم. يرجى المحاولة مرة أخرى.",
        },
        loggedInBadge: "تم تسجيل الدخول",
        loggedInWelcome: "مرحباً بك في ClubHub",
        logoutButton: "العودة لتسجيل الدخول",
    },
};

function EyeIcon() {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    );
}

function EyeOffIcon() {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
            <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
            <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
            <line x1="2" x2="22" y1="2" y2="22" />
        </svg>
    );
}

export default function App() {
    const [lang, setLang] = useState("en");
    const [identifier, setIdentifier] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    // Error state stored as keys so switching EN <-> AR translates active errors automatically
    const [fieldErrors, setFieldErrors] = useState({
        identifier: "",
        password: "",
    });
    const [authError, setAuthError] = useState("");
    const [authenticatedUser, setAuthenticatedUser] = useState(null);

    const t = COPY[lang];
    const isRtl = lang === "ar";

    const handleToggleLanguage = () => {
        setLang((prev) => (prev === "en" ? "ar" : "en"));
    };

    const handleIdentifierChange = (e) => {
        setIdentifier(e.target.value);
        if (fieldErrors.identifier) {
            setFieldErrors((prev) => ({ ...prev, identifier: "" }));
        }
        if (authError) setAuthError("");
    };

    const handlePasswordChange = (e) => {
        setPassword(e.target.value);
        if (fieldErrors.password) {
            setFieldErrors((prev) => ({ ...prev, password: "" }));
        }
        if (authError) setAuthError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isLoading) return;

        const nextFieldErrors = {
            identifier: identifier.trim() ? "" : "identifierRequired",
            password: password ? "" : "passwordRequired",
        };

        setFieldErrors(nextFieldErrors);
        setAuthError("");

        if (nextFieldErrors.identifier || nextFieldErrors.password) {
            return;
        }

        setIsLoading(true);
        try {
            const result = await loginUser({ identifier, password });
            setAuthenticatedUser(result.user);
        } catch (err) {
            setAuthError(
                err.code === "SERVER_ERROR"
                    ? "serverError"
                    : "invalidCredentials",
            );
        } finally {
            setIsLoading(false);
        }
    };

    const handleResetDemo = () => {
        setAuthenticatedUser(null);
        setPassword("");
        setAuthError("");
        setFieldErrors({ identifier: "", password: "" });
    };

    return (
        <main className="login-page" dir={isRtl ? "rtl" : "ltr"} lang={lang}>
            <button
                type="button"
                className="lang-toggle-btn"
                onClick={handleToggleLanguage}
            >
                {t.langButton}
            </button>

            <section className="login-card" aria-labelledby="login-heading">
                <div className="brand-row">
                    <img src={logo} alt="ClubHub logo" className="brand-logo" />
                    <span className="brand-name">{t.brand}</span>
                </div>

                {authenticatedUser ? (
                    <div className="success-box">
                        <span className="success-badge">{t.loggedInBadge}</span>
                        <h1 id="login-heading" className="login-title">
                            {t.loggedInWelcome}
                        </h1>
                        <p
                            className="login-subtitle"
                            style={{ marginBottom: "24px" }}
                        >
                            {authenticatedUser.email}
                        </p>
                        <button
                            type="button"
                            className="submit-btn"
                            onClick={handleResetDemo}
                        >
                            {t.logoutButton}
                        </button>
                    </div>
                ) : (
                    <>
                        <header className="login-header">
                            <h1 id="login-heading" className="login-title">
                                {t.title}
                            </h1>
                            <p className="login-subtitle">{t.subtitle}</p>
                        </header>

                        {authError && (
                            <div className="auth-error-banner" role="alert">
                                <span>{t.errors[authError]}</span>
                            </div>
                        )}

                        <form
                            className="login-form"
                            onSubmit={handleSubmit}
                            noValidate
                        >
                            {/* Email or Username Field */}
                            <div className="form-group">
                                <label
                                    htmlFor="login-identifier"
                                    className="form-label"
                                >
                                    {t.identifierLabel}
                                </label>
                                <div className="input-wrapper">
                                    <input
                                        id="login-identifier"
                                        type="text"
                                        autoComplete="username"
                                        dir="ltr"
                                        className={`form-input ${
                                            fieldErrors.identifier || authError
                                                ? "has-error"
                                                : ""
                                        }`}
                                        placeholder={t.identifierPlaceholder}
                                        value={identifier}
                                        onChange={handleIdentifierChange}
                                        disabled={isLoading}
                                        aria-invalid={Boolean(
                                            fieldErrors.identifier || authError,
                                        )}
                                    />
                                </div>
                                {fieldErrors.identifier && (
                                    <p
                                        className="field-error-text"
                                        role="alert"
                                    >
                                        {t.errors[fieldErrors.identifier]}
                                    </p>
                                )}
                            </div>

                            {/* Password Field */}
                            <div className="form-group">
                                <label
                                    htmlFor="login-password"
                                    className="form-label"
                                >
                                    {t.passwordLabel}
                                </label>
                                <div className="input-wrapper">
                                    <input
                                        id="login-password"
                                        type={
                                            showPassword ? "text" : "password"
                                        }
                                        autoComplete="current-password"
                                        className={`form-input password-input ${
                                            fieldErrors.password || authError
                                                ? "has-error"
                                                : ""
                                        }`}
                                        placeholder={t.passwordPlaceholder}
                                        value={password}
                                        onChange={handlePasswordChange}
                                        disabled={isLoading}
                                        aria-invalid={Boolean(
                                            fieldErrors.password || authError,
                                        )}
                                    />
                                    <button
                                        type="button"
                                        className="password-toggle-btn"
                                        onClick={() =>
                                            setShowPassword((prev) => !prev)
                                        }
                                        disabled={isLoading}
                                        aria-label={
                                            showPassword
                                                ? t.hidePasswordAria
                                                : t.showPasswordAria
                                        }
                                    >
                                        {showPassword ? (
                                            <EyeOffIcon />
                                        ) : (
                                            <EyeIcon />
                                        )}
                                    </button>
                                </div>
                                {fieldErrors.password && (
                                    <p
                                        className="field-error-text"
                                        role="alert"
                                    >
                                        {t.errors[fieldErrors.password]}
                                    </p>
                                )}
                            </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                className="submit-btn"
                                disabled={isLoading}
                            >
                                {isLoading && (
                                    <span
                                        className="spinner"
                                        aria-hidden="true"
                                    />
                                )}
                                <span>
                                    {isLoading
                                        ? t.submitLoading
                                        : t.submitDefault}
                                </span>
                            </button>
                        </form>

                        <footer className="login-footer">
                            <p className="signup-prompt">
                                {t.noAccount}
                                <a
                                    href="#signup"
                                    className="signup-link"
                                    onClick={(e) => e.preventDefault()}
                                >
                                    {t.signUp}
                                </a>
                            </p>

                            <div className="footer-divider" />

                            <p className="coach-note">{t.coachNote}</p>
                        </footer>
                    </>
                )}
            </section>
        </main>
    );
}
