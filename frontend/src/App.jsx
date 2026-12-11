import { useState, useEffect } from "react";
import LoginPage from "./pages/LoginPage";
import SignUpPage from "./pages/SignUpPage";
import CoachDashboard from "./pages/coach/CoachDashboard";
import MemberDashboard from "./pages/member/MemberDashboard";
import AdminDashboard from "./pages/admin/AdminDashboard";
import "./App.css";
import "./styles/brand-overrides.css";

export default function App() {
    const [page, setPage]         = useState("login"); // "login" | "signup" | "coach" | "member" | "admin"
    const [loggedUser, setLoggedUser] = useState(null);
    const [lang, setLang]         = useState("en");
    const [darkMode, setDarkMode] = useState(
        () => window.matchMedia("(prefers-color-scheme: dark)").matches
    );

    // Toggle .dark class on <html>
    useEffect(() => {
        document.documentElement.classList.toggle("dark", darkMode);
    }, [darkMode]);

    useEffect(() => {
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    }, [lang]);

    const toggleLang = () => setLang((p) => (p === "en" ? "ar" : "en"));
    const toggleDark = () => setDarkMode((p) => !p);

    const handleLoginSuccess = (user) => {
        setLoggedUser(user);
        if (user.role === "coach") {
            setPage("coach");
        } else if (user.role === "member") {
            setPage("member");
        } else if (user.role === "admin") {
            setPage("admin");
        } else {
            setPage("login");
        }
    };

    const handleLogout = () => {
        sessionStorage.removeItem("clubhub_token");
        sessionStorage.removeItem("clubhub_user");
        setLoggedUser(null);
        setPage("login");
    };

    const sharedProps = { lang, onToggleLang: toggleLang, darkMode, onToggleDark: toggleDark, onUserUpdated: setLoggedUser };

    if (page === "admin") {
        return <AdminDashboard user={loggedUser} onLogout={handleLogout} {...sharedProps} />;
    }
    if (page === "coach") {
        return (
            <CoachDashboard
                user={loggedUser}
                onLogout={handleLogout}
                {...sharedProps}
            />
        );
    }
    if (page === "admin") {
        return <AdminDashboard user={loggedUser} onLogout={handleLogout} {...sharedProps} />;
    }
    if (page === "member") {
        return <MemberDashboard user={loggedUser} onLogout={handleLogout} {...sharedProps} />;
    }
    if (page === "signup") {
        return <SignUpPage onNavigateLogin={() => setPage("login")} {...sharedProps} />;
    }
    return (
        <LoginPage
            onNavigateSignUp={() => setPage("signup")}
            onLoginSuccess={handleLoginSuccess}
            {...sharedProps}
        />
    );
}
