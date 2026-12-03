const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    "http://localhost:4000/api";

async function request(path, options = {}) {
    let response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            ...options,
            headers: { "Content-Type": "application/json", ...options.headers },
        });
    } catch {
        const error = new Error("Unable to reach ClubHub. Check that the server is running and try again.");
        error.code = "NETWORK_ERROR";
        throw error;
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(data.message || "The request could not be completed.");
        error.code = data.code || (response.status === 401 ? "INVALID_CREDENTIALS" : "SERVER_ERROR");
        error.status = response.status;
        throw error;
    }
    return data;
}

export async function loginUser({ identifier, password }) {
    return request("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: identifier.trim(), password }),
    });
}

export async function registerUser({ firstName, lastName, fullName, username, email, phone, role, password, sport }) {
    return request("/auth/register", {
        method: "POST",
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
}

export async function getProfile(token) {
    const data = await request("/auth/me", { headers: { Authorization: `Bearer ${token}` } });
    return data.user;
}
