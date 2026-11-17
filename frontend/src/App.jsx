import { useState } from "react";
import LoginPage from "./pages/LoginPage";
import SignUpPage from "./pages/SignUpPage";
import "./App.css";

export default function App() {
    const [page, setPage] = useState("login"); // "login" | "signup"
    const [lang, setLang] = useState("en");

    const toggleLang = () => setLang((prev) => (prev === "en" ? "ar" : "en"));

    if (page === "signup") {
        return (
            <SignUpPage
                onNavigateLogin={() => setPage("login")}
                lang={lang}
                onToggleLang={toggleLang}
            />
        );
    }

    return (
        <LoginPage
            onNavigateSignUp={() => setPage("signup")}
            lang={lang}
            onToggleLang={toggleLang}
        />
    );
}
