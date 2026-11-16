const USE_MOCK_API = true;
const API_BASE_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";

/**
 * Validates credentials against the backend API (or temporary mock while backend is in progress).
 * @param {{ identifier: string, password: string }} credentials
 * @returns {Promise<{ token: string, user: { email: string, name: string, role: string } }>}
 */
export async function loginUser({ identifier, password }) {
    if (USE_MOCK_API) {
        await new Promise((resolve) => setTimeout(resolve, 900));

        const normalized = identifier.trim().toLowerCase();
        const isValidDemoUser =
            (normalized === "alex@clubhub.com" || normalized === "alex") &&
            password === "ClubHub2026";

        if (!isValidDemoUser) {
            const error = new Error("INVALID_CREDENTIALS");
            error.code = "INVALID_CREDENTIALS";
            throw error;
        }

        return {
            token: "mock-jwt-token-clubhub",
            user: {
                email: "alex@clubhub.com",
                name: "Alex",
                role: "member",
            },
        };
    }

    // Real Backend API Request (Enable once backend developer finishes the endpoint)
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            identifier: identifier.trim(),
            password,
        }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const error = new Error(data.message || "INVALID_CREDENTIALS");
        error.code =
            response.status === 401 ? "INVALID_CREDENTIALS" : "SERVER_ERROR";
        throw error;
    }

    return data;
}
