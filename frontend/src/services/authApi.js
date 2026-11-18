const USE_MOCK_API = true;
const API_BASE_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ---------------------------------------------------------------------------
// In-memory mock "database" – persists for the browser session only
// ---------------------------------------------------------------------------
const mockUsers = [
    {
        email: "alex@clubhub.com",
        username: "alex",
        password: "ClubHub2026",
        role: "member",
        status: "active",
        fullName: "Alex Johnson",
    },
    {
        email: "coach@clubhub.com",
        username: "coach",
        password: "Coach2026",
        role: "coach",
        status: "active",   // pre-approved demo coach account
        fullName: "Ahmed Khaled",
    },
];

// ---------------------------------------------------------------------------
// LOGIN
// ---------------------------------------------------------------------------
/**
 * @param {{ identifier: string, password: string }} credentials
 * @returns {Promise<{ token: string, user: { email: string, name: string, role: string } }>}
 */
export async function loginUser({ identifier, password }) {
    if (USE_MOCK_API) {
        await new Promise((resolve) => setTimeout(resolve, 900));

        const normalized = identifier.trim().toLowerCase();
        const found = mockUsers.find(
            (u) =>
                (u.email === normalized || u.username === normalized) &&
                u.password === password,
        );

        if (!found) {
            const error = new Error("INVALID_CREDENTIALS");
            error.code = "INVALID_CREDENTIALS";
            throw error;
        }

        // Coach accounts need admin approval before they can log in
        if (found.role === "coach" && found.status === "pending") {
            const error = new Error("ACCOUNT_PENDING");
            error.code = "ACCOUNT_PENDING";
            throw error;
        }

        return {
            token: "mock-jwt-token-clubhub",
            user: {
                email: found.email,
                name: found.fullName || found.username,
                role: found.role,
            },
        };
    }

    // Real Backend API Request
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const error = new Error(data.message || "INVALID_CREDENTIALS");
        if (response.status === 403 && data.code === "ACCOUNT_PENDING") {
            error.code = "ACCOUNT_PENDING";
        } else {
            error.code = response.status === 401 ? "INVALID_CREDENTIALS" : "SERVER_ERROR";
        }
        throw error;
    }

    return data;
}

// ---------------------------------------------------------------------------
// REGISTER
// ---------------------------------------------------------------------------
/**
 * @param {{ fullName: string, username: string, email: string, phone: string, role: string, password: string }} fields
 * @returns {Promise<{ user: { email: string, name: string, role: string, status: string } }>}
 */
export async function registerUser({ fullName, username, email, phone, role, password }) {
    if (USE_MOCK_API) {
        await new Promise((resolve) => setTimeout(resolve, 1000));

        const normalizedEmail = email.trim().toLowerCase();
        const normalizedUsername = username.trim().toLowerCase();

        if (mockUsers.some((u) => u.email === normalizedEmail)) {
            const error = new Error("EMAIL_TAKEN");
            error.code = "EMAIL_TAKEN";
            throw error;
        }

        if (mockUsers.some((u) => u.username === normalizedUsername)) {
            const error = new Error("USERNAME_TAKEN");
            error.code = "USERNAME_TAKEN";
            throw error;
        }

        const newUser = {
            email: normalizedEmail,
            username: normalizedUsername,
            password,
            role,
            // Coaches wait for admin approval; members are active right away
            status: role === "coach" ? "pending" : "active",
            fullName: fullName.trim(),
            phone: phone.trim(),
        };
        mockUsers.push(newUser);

        return {
            user: {
                email: newUser.email,
                name: newUser.fullName,
                role: newUser.role,
                status: newUser.status,
            },
        };
    }

    // Real Backend API Request
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            full_name: fullName.trim(),
            username: username.trim(),
            email: email.trim(),
            phone: phone.trim(),
            role,
            password,
        }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const error = new Error(data.message || "SERVER_ERROR");
        if (data.code === "EMAIL_TAKEN") error.code = "EMAIL_TAKEN";
        else if (data.code === "USERNAME_TAKEN") error.code = "USERNAME_TAKEN";
        else error.code = "SERVER_ERROR";
        throw error;
    }

    return data;
}
