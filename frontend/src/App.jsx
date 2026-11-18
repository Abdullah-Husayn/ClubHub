import { useState, useEffect } from "react";
import LoginPage from "./pages/LoginPage";
import SignUpPage from "./pages/SignUpPage";
import "./App.css";

export default function App() {
    const [page, setPage]       = useState("login");   // "login" | "signup"
    const [lang, setLang]       = useState("en");
    const [darkMode, setDarkMode] = useState(
        () => window.matchMedia("(prefers-color-scheme: dark)").matches
    );

    // Toggle .dark class on <html>
    useEffect(() => {
        document.documentElement.classList.toggle("dark", darkMode);
    }, [darkMode]);

    const toggleLang    = () => setLang((p) => (p === "en" ? "ar" : "en"));
    const toggleDark    = () => setDarkMode((p) => !p);

    const sharedProps = { lang, onToggleLang: toggleLang, darkMode, onToggleDark: toggleDark };

    if (page === "signup") {
        return <SignUpPage onNavigateLogin={() => setPage("login")} {...sharedProps} />;
    }
    return <LoginPage onNavigateSignUp={() => setPage("signup")} {...sharedProps} />;
}
