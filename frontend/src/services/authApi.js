// Set to false to talk to the real Node.js Express backend
const USE_MOCK_API = false;

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    "http://localhost:4000/api";

// ---------------------------------------------------------------------------
// In-memory mock "database" – fallback when running without backend
// ---------------------------------------------------------------------------
const mockUsers = [
    {
        email: "admin@clubhub.com",
        username: "headadmin",
        password: "Admin@2026",
        role: "admin",
        status: "active",
        firstName: "Club",
        lastName: "Admin",
        fullName: "Club Admin",
        phone: "+201000000001",
    },
    {
        email: "alex@clubhub.com",
        username: "alex",
        password: "ClubHub2026",
        role: "member",
        status: "active",
        firstName: "Alex",
        lastName: "Johnson",
        fullName: "Alex Johnson",
        phone: "+201200000003",
    },
    {
        email: "coach@clubhub.com",
        username: "coach",
        password: "Coach2026",
        role: "coach",
        status: "active",
        firstName: "Ahmed",
        lastName: "Khaled",
        fullName: "Ahmed Khaled",
        phone: "+201100000002",
    },
];

// ---------------------------------------------------------------------------
// LOGIN
// ---------------------------------------------------------------------------
/**
 * @param {{ identifier: string, password: string }} credentials
 * @returns {Promise<{ token: string, user: { userId: number, username: string, firstName: string, lastName: string, name: string, email: string, phone: string, role: string, walletBalance: number } }>}
 */
export async function loginUser({ identifier, password }) {
    if (USE_MOCK_API) {
        await new Promise((resolve) => setTimeout(resolve, 800));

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

        if (found.role === "coach" && found.status === "pending") {
            const error = new Error("ACCOUNT_PENDING");
            error.code = "ACCOUNT_PENDING";
            throw error;
        }

        return {
            token: "mock-jwt-token-clubhub",
            user: {
                userId: 999,
                username: found.username,
                firstName: found.firstName,
                lastName: found.lastName,
                name: found.fullName || found.username,
                email: found.email,
                phone: found.phone,
                role: found.role,
                walletBalance: 0,
            },
        };
    }

    // Real Backend API Request
    try {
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
    } catch (networkOrApiErr) {
        if (networkOrApiErr.code) throw networkOrApiErr;
        const err = new Error("SERVER_ERROR");
        err.code = "SERVER_ERROR";
        throw err;
    }
}

// ---------------------------------------------------------------------------
// REGISTER
// ---------------------------------------------------------------------------
/**
 * @param {{ firstName: string, lastName: string, fullName: string, username: string, email: string, phone: string, role: string, password: string, sport?: string }} fields
 * @returns {Promise<{ user: { userId: number, username: string, firstName: string, lastName: string, name: string, email: string, phone: string, role: string, status: string } }>}
 */
export async function registerUser({ firstName, lastName, fullName, username, email, phone, role, password, sport }) {
    if (USE_MOCK_API) {
        await new Promise((resolve) => setTimeout(resolve, 800));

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
            status: role === "coach" ? "pending" : "active",
            firstName: firstName || fullName.split(" ")[0] || "",
            lastName: lastName || fullName.split(" ").slice(1).join(" ") || "",
            fullName: fullName.trim(),
            phone: phone.trim(),
        };
        mockUsers.push(newUser);

        return {
            user: {
                userId: mockUsers.length,
                username: newUser.username,
                firstName: newUser.firstName,
                lastName: newUser.lastName,
                name: newUser.fullName,
                email: newUser.email,
                phone: newUser.phone,
                role: newUser.role,
                status: newUser.status,
            },
        };
    }

    // Real Backend API Request
    try {
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                firstName: firstName?.trim(),
                lastName: lastName?.trim(),
                full_name: fullName?.trim(),
                username: username.trim(),
                email: email.trim(),
                phone: phone.trim(),
                role,
                password,
                sport: sport || null,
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
    } catch (networkOrApiErr) {
        if (networkOrApiErr.code) throw networkOrApiErr;
        const err = new Error("SERVER_ERROR");
        err.code = "SERVER_ERROR";
        throw err;
    }
}

// ---------------------------------------------------------------------------
// GET CURRENT USER PROFILE
// ---------------------------------------------------------------------------
export async function getProfile(token) {
    const response = await fetch(`${API_BASE_URL}/auth/me`, {
        method: "GET",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(data.message || "SERVER_ERROR");
        error.code = data.code || "SERVER_ERROR";
        throw error;
    }

    return data.user;
}
