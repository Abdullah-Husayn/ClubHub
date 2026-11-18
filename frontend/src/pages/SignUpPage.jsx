import { useState } from "react";
import logo from "../assets/logo.svg";
import { registerUser } from "../services/authApi";
import PhoneInput from "../components/PhoneInput";
import AnimatedBackground from "../components/AnimatedBackground";

/* ── Sports with courts only ──────────────────────────────────────── */
const SPORTS = [
    { value: "football",    en: "Football ⚽",           ar: "كرة القدم ⚽" },
    { value: "basketball",  en: "Basketball 🏀",         ar: "كرة السلة 🏀" },
    { value: "tennis",      en: "Tennis 🎾",             ar: "التنس 🎾" },
    { value: "padel",       en: "Padel 🏓",              ar: "البادل 🏓" },
    { value: "volleyball",  en: "Volleyball 🏐",         ar: "الكرة الطائرة 🏐" },
    { value: "badminton",   en: "Badminton 🏸",          ar: "الريشة الطائرة 🏸" },
    { value: "squash",      en: "Squash 🟡",             ar: "الاسكواش 🟡" },
    { value: "futsal",      en: "Futsal (Indoor) ⚽",    ar: "فوتسال (داخلي) ⚽" },
];

/* ── i18n copy ────────────────────────────────────────────────────── */
const COPY = {
    en: {
        langButton: "العربية",
        brand: "ClubHub",
        title: "Create your account",
        subtitle: "Join ClubHub to book courts, join training programs and manage your club",
        firstNameLabel: "First name",
        firstNamePlaceholder: "Alex",
        lastNameLabel: "Last name",
        lastNamePlaceholder: "Johnson",
        usernameLabel: "Username",
        usernamePlaceholder: "alex_j",
        emailLabel: "Email address",
        emailPlaceholder: "you@example.com",
        phoneLabel: "Phone number",
        phonePlaceholder: "7X XXX XXXX",
        roleLabel: "I am joining as",
        roleMember: "Member (player)",
        roleCoach: "Coach",
        sportLabel: "Sport you coach",
        sportPlaceholder: "Select a sport...",
        passwordLabel: "Password",
        passwordPlaceholder: "Min 8 characters",
        passwordStrength: "Password strength",
        strengthWeak: "Weak",
        strengthFair: "Fair",
        strengthStrong: "Strong",
        passwordTips: "Use 8+ characters with a mix of letters, numbers, and symbols.",
        confirmPasswordLabel: "Confirm password",
        confirmPasswordPlaceholder: "Re-enter your password",
        showPasswordAria: "Show password",
        hidePasswordAria: "Hide password",
        submitDefault: "Create account",
        submitLoading: "Creating account...",
        haveAccount: "Already have an account?",
        logIn: "Log in",
        coachNote: "Coach accounts are activated after an admin accepts them",
        termsText: "I agree to the Terms of Service and Privacy Policy.",
        errors: {
            firstNameRequired: "Enter your first name",
            lastNameRequired: "Enter your last name",
            usernameRequired: "Enter a username",
            usernameInvalid: "Only letters, numbers and underscores allowed",
            emailRequired: "Enter your email address",
            emailInvalid: "Enter a valid email address",
            phoneRequired: "Enter your phone number",
            sportRequired: "Select the sport you coach",
            passwordRequired: "Enter a password",
            passwordTooShort: "Password must be at least 8 characters",
            confirmPasswordRequired: "Please confirm your password",
            passwordMismatch: "Passwords do not match",
            termsRequired: "Please agree to the Terms of Service and Privacy Policy",
            emailTaken: "An account with this email already exists",
            usernameTaken: "This username is already taken",
            serverError: "Unable to connect to the server. Please try again.",
        },
        successBadge: "Account created!",
        successTitle: "Welcome to ClubHub",
        successSubtitle: "Your account is ready. You can now log in.",
        goToLogin: "Go to Login",
        pendingBadge: "Request submitted!",
        pendingTitle: "Almost there!",
        pendingSubtitle:
            "Your coach account is under review. An admin will activate it shortly — you'll be able to log in once approved.",
        backToLogin: "Back to Login",
    },
    ar: {
        langButton: "English",
        brand: "ClubHub",
        title: "أنشئ حسابك",
        subtitle: "انضم إلى ClubHub لحجز الملاعب والبرامج التدريبية وإدارة ناديك",
        firstNameLabel: "الاسم الأول",
        firstNamePlaceholder: "أحمد",
        lastNameLabel: "اسم العائلة",
        lastNamePlaceholder: "محمد",
        usernameLabel: "اسم المستخدم",
        usernamePlaceholder: "ahmed_m",
        emailLabel: "البريد الإلكتروني",
        emailPlaceholder: "you@example.com",
        phoneLabel: "رقم الهاتف",
        phonePlaceholder: "7X XXX XXXX",
        roleLabel: "أنضم بصفتي",
        roleMember: "عضو (لاعب)",
        roleCoach: "مدرب",
        sportLabel: "الرياضة التي تدرّبها",
        sportPlaceholder: "اختر رياضة...",
        passwordLabel: "كلمة المرور",
        passwordPlaceholder: "8 أحرف على الأقل",
        passwordStrength: "قوة كلمة المرور",
        strengthWeak: "ضعيفة",
        strengthFair: "متوسطة",
        strengthStrong: "قوية",
        passwordTips: "استخدم 8 أحرف أو أكثر، مع مزيج من الحروف والأرقام والرموز.",
        confirmPasswordLabel: "تأكيد كلمة المرور",
        confirmPasswordPlaceholder: "أعد إدخال كلمة المرور",
        showPasswordAria: "إظهار كلمة المرور",
        hidePasswordAria: "إخفاء كلمة المرور",
        submitDefault: "إنشاء حساب",
        submitLoading: "جارٍ إنشاء الحساب...",
        haveAccount: "لديك حساب بالفعل؟",
        logIn: "تسجيل الدخول",
        coachNote: "تُفعّل حسابات المدربين بعد موافقة أحد المشرفين",
        termsText: "أوافق على شروط الخدمة وسياسة الخصوصية.",
        errors: {
            firstNameRequired: "أدخل اسمك الأول",
            lastNameRequired: "أدخل اسم العائلة",
            usernameRequired: "أدخل اسم المستخدم",
            usernameInvalid: "يُسمح بالأحرف والأرقام والشرطة السفلية فقط",
            emailRequired: "أدخل بريدك الإلكتروني",
            emailInvalid: "أدخل بريدًا إلكترونيًا صحيحًا",
            phoneRequired: "أدخل رقم هاتفك",
            sportRequired: "اختر الرياضة التي تدرّبها",
            passwordRequired: "أدخل كلمة مرور",
            passwordTooShort: "يجب أن تتكون كلمة المرور من 8 أحرف على الأقل",
            confirmPasswordRequired: "يرجى تأكيد كلمة المرور",
            passwordMismatch: "كلمتا المرور غير متطابقتين",
            termsRequired: "يرجى الموافقة على شروط الخدمة وسياسة الخصوصية",
            emailTaken: "يوجد حساب بهذا البريد الإلكتروني بالفعل",
            usernameTaken: "اسم المستخدم هذا مستخدم بالفعل",
            serverError: "تعذر الاتصال بالخادم. يرجى المحاولة مرة أخرى.",
        },
        successBadge: "تم إنشاء الحساب!",
        successTitle: "مرحباً بك في ClubHub",
        successSubtitle: "حسابك جاهز. يمكنك الآن تسجيل الدخول.",
        goToLogin: "الذهاب إلى تسجيل الدخول",
        pendingBadge: "تم إرسال الطلب!",
        pendingTitle: "أوشكت على الانتهاء!",
        pendingSubtitle:
            "حسابك كمدرب قيد المراجعة. سيقوم أحد المشرفين بتفعيله قريبًا — ستتمكن من تسجيل الدخول بعد الموافقة.",
        backToLogin: "العودة لتسجيل الدخول",
    },
};

/* ── Icons ──────────────────────────────────────────────────────────── */
function EyeIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round"
            strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    );
}
function EyeOffIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round"
            strokeLinejoin="round" aria-hidden="true">
            <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
            <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
            <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
            <line x1="2" x2="22" y1="2" y2="22" />
        </svg>
    );
}

/* ── Validation ─────────────────────────────────────────────────────── */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-zA-Z0-9_]+$/;

function validate(fields) {
    const errs = {};
    if (!fields.firstName.trim())  errs.firstName = "firstNameRequired";
    if (!fields.lastName.trim())   errs.lastName  = "lastNameRequired";
    if (!fields.username.trim())   errs.username  = "usernameRequired";
    else if (!USERNAME_RE.test(fields.username.trim())) errs.username = "usernameInvalid";
    if (!fields.email.trim())      errs.email = "emailRequired";
    else if (!EMAIL_RE.test(fields.email.trim())) errs.email = "emailInvalid";
    if (!fields.phone.trim())      errs.phone = "phoneRequired";
    if (fields.role === "coach" && !fields.sport) errs.sport = "sportRequired";
    if (!fields.password)          errs.password = "passwordRequired";
    else if (fields.password.length < 8) errs.password = "passwordTooShort";
    if (!fields.confirmPassword)   errs.confirmPassword = "confirmPasswordRequired";
    else if (fields.password !== fields.confirmPassword) errs.confirmPassword = "passwordMismatch";
    if (!fields.termsAccepted)     errs.termsAccepted = "termsRequired";
    return errs;
}

/* ── Component ──────────────────────────────────────────────────────── */
export default function SignUpPage({ onNavigateLogin, lang, onToggleLang, darkMode, onToggleDark }) {
    const [fields, setFields] = useState({
        firstName: "",
        lastName: "",
        username: "",
        email: "",
        phone: "",
        role: "member",
        sport: "",
        password: "",
        confirmPassword: "",
        termsAccepted: false,
    });
    const [showPassword, setShowPassword]           = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [isLoading, setIsLoading]                 = useState(false);
    const [fieldErrors, setFieldErrors]             = useState({});
    const [authError, setAuthError]                 = useState("");
    const [registeredUser, setRegisteredUser]       = useState(null);

    const t = COPY[lang];
    const isRtl = lang === "ar";
    const isCoach = fields.role === "coach";

    const passwordStrength = fields.password.length === 0 ? 0 : Math.min(3,
        (fields.password.length >= 8 ? 1 : 0) +
        (/[A-Za-z]/.test(fields.password) && /\d/.test(fields.password) ? 1 : 0) +
        (/[^A-Za-z0-9]/.test(fields.password) ? 1 : 0)
    );
    const strengthLabel = ["", t.strengthWeak, t.strengthFair, t.strengthStrong][passwordStrength];

    const handleChange = (name) => (e) => {
        const val = e.target.type === "checkbox" ? e.target.checked : e.target.value;
        setFields((prev) => ({ ...prev, [name]: val }));
        if (fieldErrors[name]) setFieldErrors((prev) => ({ ...prev, [name]: "" }));
        if (authError) setAuthError("");
        // Clear sport error when switching away from coach
        if (name === "role" && val !== "coach" && fieldErrors.sport) {
            setFieldErrors((prev) => ({ ...prev, sport: "" }));
        }
    };

    const handlePhoneChange = (fullNumber) => {
        setFields((prev) => ({ ...prev, phone: fullNumber }));
        if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: "" }));
        if (authError) setAuthError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isLoading) return;
        const errs = validate(fields);
        setFieldErrors(errs);
        setAuthError("");
        if (Object.keys(errs).length > 0) return;
        setIsLoading(true);
        try {
            const result = await registerUser({
                ...fields,
                fullName: `${fields.firstName.trim()} ${fields.lastName.trim()}`,
            });
            setRegisteredUser(result.user);
        } catch (err) {
            if (err.code === "EMAIL_TAKEN")       setAuthError("emailTaken");
            else if (err.code === "USERNAME_TAKEN") setAuthError("usernameTaken");
            else setAuthError("serverError");
        } finally {
            setIsLoading(false);
        }
    };

    const ic = (name) => `form-input ${fieldErrors[name] ? "has-error" : ""}`;

    /* ── Success / Pending screen ─────────────────────────────────── */
    if (registeredUser) {
        const isPending = registeredUser.role === "coach" && registeredUser.status === "pending";
        return (
            <main className="login-page signup-page" dir={isRtl ? "rtl" : "ltr"} lang={lang}>
                <AnimatedBackground />
                <button type="button" className="lang-toggle-btn" onClick={onToggleLang}>{t.langButton}</button>
                <button type="button" className="dark-toggle-btn" onClick={onToggleDark}
                    aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}>
                    {darkMode ? "☀️" : "🌙"}
                </button>
                <section className="login-card signup-card" aria-labelledby="result-heading">
                    <div className="brand-row">
                        <img src={logo} alt="ClubHub logo" className="brand-logo" />
                        <span className="brand-name">{t.brand}</span>
                    </div>
                    <div className="success-box">
                        <span className={`success-badge ${isPending ? "pending-badge" : ""}`}>
                            {isPending ? t.pendingBadge : t.successBadge}
                        </span>
                        <h1 id="result-heading" className="login-title">
                            {isPending ? t.pendingTitle : t.successTitle}
                        </h1>
                        <p className="login-subtitle" style={{ marginBottom: "24px" }}>
                            {isPending ? t.pendingSubtitle : t.successSubtitle}
                        </p>
                        <button type="button" className="submit-btn" onClick={onNavigateLogin}>
                            {isPending ? t.backToLogin : t.goToLogin}
                        </button>
                    </div>
                </section>
            </main>
        );
    }

    /* ── Registration form ────────────────────────────────────────── */
    return (
        <main className="login-page signup-page" dir={isRtl ? "rtl" : "ltr"} lang={lang}>
            <AnimatedBackground />
            <button type="button" className="lang-toggle-btn" onClick={onToggleLang}>{t.langButton}</button>
            <button type="button" className="dark-toggle-btn" onClick={onToggleDark}
                aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}>
                {darkMode ? "☀️" : "🌙"}
            </button>

            <section className="login-card signup-card" aria-labelledby="signup-heading">
                <div className="brand-row">
                    <img src={logo} alt="ClubHub logo" className="brand-logo" />
                    <span className="brand-name">{t.brand}</span>
                </div>

                <header className="login-header">
                    <h1 id="signup-heading" className="login-title">{t.title}</h1>
                    <p className="login-subtitle">{t.subtitle}</p>
                </header>

                {authError && (
                    <div className="auth-error-banner" role="alert">
                        <span>{t.errors[authError]}</span>
                    </div>
                )}

                <form className="login-form" onSubmit={handleSubmit} noValidate>

                    {/* ── First & Last Name (side by side) ── */}
                    <div className="form-row-two">
                        <div className="form-group">
                            <label htmlFor="su-firstname" className="form-label">{t.firstNameLabel}</label>
                            <input id="su-firstname" type="text" autoComplete="given-name"
                                className={ic("firstName")} placeholder={t.firstNamePlaceholder}
                                value={fields.firstName} onChange={handleChange("firstName")}
                                disabled={isLoading} aria-invalid={Boolean(fieldErrors.firstName)} />
                            {fieldErrors.firstName && (
                                <p className="field-error-text" role="alert">{t.errors[fieldErrors.firstName]}</p>
                            )}
                        </div>
                        <div className="form-group">
                            <label htmlFor="su-lastname" className="form-label">{t.lastNameLabel}</label>
                            <input id="su-lastname" type="text" autoComplete="family-name"
                                className={ic("lastName")} placeholder={t.lastNamePlaceholder}
                                value={fields.lastName} onChange={handleChange("lastName")}
                                disabled={isLoading} aria-invalid={Boolean(fieldErrors.lastName)} />
                            {fieldErrors.lastName && (
                                <p className="field-error-text" role="alert">{t.errors[fieldErrors.lastName]}</p>
                            )}
                        </div>
                    </div>

                    {/* ── Username ── */}
                    <div className="form-group">
                        <label htmlFor="su-username" className="form-label">{t.usernameLabel}</label>
                        <div className="input-wrapper">
                            <input id="su-username" type="text" autoComplete="username" dir="ltr"
                                className={ic("username")} placeholder={t.usernamePlaceholder}
                                value={fields.username} onChange={handleChange("username")}
                                disabled={isLoading} aria-invalid={Boolean(fieldErrors.username)} />
                        </div>
                        {fieldErrors.username && (
                            <p className="field-error-text" role="alert">{t.errors[fieldErrors.username]}</p>
                        )}
                    </div>

                    {/* ── Email ── */}
                    <div className="form-group">
                        <label htmlFor="su-email" className="form-label">{t.emailLabel}</label>
                        <div className="input-wrapper">
                            <input id="su-email" type="email" autoComplete="email" dir="ltr"
                                className={ic("email")} placeholder={t.emailPlaceholder}
                                value={fields.email} onChange={handleChange("email")}
                                disabled={isLoading} aria-invalid={Boolean(fieldErrors.email)} />
                        </div>
                        {fieldErrors.email && (
                            <p className="field-error-text" role="alert">{t.errors[fieldErrors.email]}</p>
                        )}
                    </div>

                    {/* ── Phone ── */}
                    <div className="form-group">
                        <label className="form-label">{t.phoneLabel}</label>
                        <PhoneInput value={fields.phone} onChange={handlePhoneChange}
                            disabled={isLoading} hasError={Boolean(fieldErrors.phone)}
                            lang={lang} placeholder={t.phonePlaceholder} />
                        {fieldErrors.phone && (
                            <p className="field-error-text" role="alert">{t.errors[fieldErrors.phone]}</p>
                        )}
                    </div>

                    {/* ── Role ── */}
                    <div className="form-group">
                        <label className="form-label">{t.roleLabel}</label>
                        <div className="role-selector">
                            {["member", "coach"].map((r) => (
                                <label key={r}
                                    className={`role-option ${fields.role === r ? "role-option--active" : ""}`}>
                                    <input type="radio" name="role" value={r}
                                        checked={fields.role === r} onChange={handleChange("role")}
                                        disabled={isLoading} className="role-radio" />
                                    <span>{r === "member" ? t.roleMember : t.roleCoach}</span>
                                </label>
                            ))}
                        </div>
                    </div>

                    {/* ── Sport (coach only, animated slide-in) ── */}
                    {isCoach && (
                        <div className="form-group sport-field">
                            <label htmlFor="su-sport" className="form-label">{t.sportLabel}</label>
                            <div className="input-wrapper select-wrapper">
                                <select id="su-sport"
                                    className={`form-input form-select ${fieldErrors.sport ? "has-error" : ""}`}
                                    value={fields.sport} onChange={handleChange("sport")}
                                    disabled={isLoading} aria-invalid={Boolean(fieldErrors.sport)}>
                                    <option value="">{t.sportPlaceholder}</option>
                                    {SPORTS.map((s) => (
                                        <option key={s.value} value={s.value}>
                                            {lang === "ar" ? s.ar : s.en}
                                        </option>
                                    ))}
                                </select>
                                <svg className="select-chevron" width="14" height="14" viewBox="0 0 24 24"
                                    fill="none" stroke="currentColor" strokeWidth="2.5"
                                    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <polyline points="6 9 12 15 18 9" />
                                </svg>
                            </div>
                            {fieldErrors.sport && (
                                <p className="field-error-text" role="alert">{t.errors[fieldErrors.sport]}</p>
                            )}
                        </div>
                    )}

                    {/* ── Password ── */}
                    <div className="form-group">
                        <label htmlFor="su-password" className="form-label">{t.passwordLabel}</label>
                        <div className="input-wrapper">
                            <input id="su-password" type={showPassword ? "text" : "password"}
                                autoComplete="new-password"
                                className={`form-input password-input ${fieldErrors.password ? "has-error" : ""}`}
                                placeholder={t.passwordPlaceholder}
                                value={fields.password} onChange={handleChange("password")}
                                disabled={isLoading} aria-invalid={Boolean(fieldErrors.password)} />
                            <button type="button" className="password-toggle-btn"
                                onClick={() => setShowPassword((p) => !p)} disabled={isLoading}
                                aria-label={showPassword ? t.hidePasswordAria : t.showPasswordAria}>
                                {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                            </button>
                        </div>
                        {fieldErrors.password && (
                            <p className="field-error-text" role="alert">{t.errors[fieldErrors.password]}</p>
                        )}
                        <div className="password-strength" aria-live="polite">
                            <div className="password-strength-heading">
                                <span>{t.passwordStrength}</span>
                                {strengthLabel && <strong className={`strength-label strength-${passwordStrength}`}>{strengthLabel}</strong>}
                            </div>
                            <div className="password-strength-meter" aria-hidden="true">
                                {[1, 2, 3].map((lv) => (
                                    <span key={lv} className={lv <= passwordStrength ? `strength-fill strength-fill-${passwordStrength}` : ""} />
                                ))}
                            </div>
                            <p>{t.passwordTips}</p>
                        </div>
                    </div>

                    {/* ── Confirm Password ── */}
                    <div className="form-group">
                        <label htmlFor="su-confirm-password" className="form-label">{t.confirmPasswordLabel}</label>
                        <div className="input-wrapper">
                            <input id="su-confirm-password" type={showConfirmPassword ? "text" : "password"}
                                autoComplete="new-password"
                                className={`form-input password-input ${fieldErrors.confirmPassword ? "has-error" : ""}`}
                                placeholder={t.confirmPasswordPlaceholder}
                                value={fields.confirmPassword} onChange={handleChange("confirmPassword")}
                                disabled={isLoading} aria-invalid={Boolean(fieldErrors.confirmPassword)} />
                            <button type="button" className="password-toggle-btn"
                                onClick={() => setShowConfirmPassword((p) => !p)} disabled={isLoading}
                                aria-label={showConfirmPassword ? t.hidePasswordAria : t.showPasswordAria}>
                                {showConfirmPassword ? <EyeOffIcon /> : <EyeIcon />}
                            </button>
                        </div>
                        {fieldErrors.confirmPassword && (
                            <p className="field-error-text" role="alert">{t.errors[fieldErrors.confirmPassword]}</p>
                        )}
                    </div>

                    {/* ── Terms ── */}
                    <div className="terms-group">
                        <label className={`terms-label ${fieldErrors.termsAccepted ? "terms-label--error" : ""}`}>
                            <input type="checkbox" checked={fields.termsAccepted}
                                onChange={handleChange("termsAccepted")}
                                disabled={isLoading} aria-invalid={Boolean(fieldErrors.termsAccepted)} />
                            <span>{t.termsText}</span>
                        </label>
                        {fieldErrors.termsAccepted && (
                            <p className="field-error-text" role="alert">{t.errors[fieldErrors.termsAccepted]}</p>
                        )}
                    </div>

                    <button type="submit" className="submit-btn" disabled={isLoading}>
                        {isLoading && <span className="spinner" aria-hidden="true" />}
                        <span>{isLoading ? t.submitLoading : t.submitDefault}</span>
                    </button>
                </form>

                <footer className="login-footer">
                    <p className="signup-prompt">
                        {t.haveAccount}
                        <a href="#login" className="signup-link"
                            onClick={(e) => { e.preventDefault(); onNavigateLogin(); }}>
                            {t.logIn}
                        </a>
                    </p>
                    <div className="footer-divider" />
                    <p className="coach-note">{t.coachNote}</p>
                </footer>
            </section>
        </main>
    );
}
