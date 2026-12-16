/**
 * ============================================================================
 * COACH API SERVICE
 * ============================================================================
 * Handles all HTTP requests from the Coach Dashboard to the ClubHub backend.
 * Uses the JWT token stored in localStorage for authentication.
 * ============================================================================
 */

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    'http://localhost:4000/api';

function getAuthHeaders() {
    const token = localStorage.getItem('clubhub_token') || sessionStorage.getItem('clubhub_token');
    return {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
}

async function handleResponse(response) {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(data.code === 'WALLET_TOPUP_NOT_DEPLOYED' ? data.message : response.status >= 500 ? 'Something went wrong. Please try again in a moment.' : (data.message || 'The request could not be completed.'));
        error.code = data.code || 'API_ERROR';
        error.status = response.status;
        throw error;
    }
    return data;
}

// 1. Profile & Stats
export async function fetchCoachProfile() {
    const res = await fetch(`${API_BASE_URL}/coach/profile`, {
        method: 'GET',
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.profile;
}

export async function updateCoachProfile(profileData) {
    const res = await fetch(`${API_BASE_URL}/coach/profile`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(profileData),
    });
    const data = await handleResponse(res);
    return data.profile;
}

// 2. Courts & Availability
export async function fetchCoachCourts(date = '', startTime = '', endTime = '') {
    const params = new URLSearchParams();
    if (date) params.append('date', date);
    if (startTime) params.append('startTime', startTime);
    if (endTime) params.append('endTime', endTime);

    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await fetch(`${API_BASE_URL}/coach/courts${query}`, {
        method: 'GET',
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.courts || [];
}

export async function fetchCoachCourtSlots(courtId, date) {
    const params = new URLSearchParams({ date });
    const res = await fetch(`${API_BASE_URL}/coach/courts/${courtId}/slots?${params}`, {
        method: 'GET',
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return { court: data.court, slots: data.slots || [] };
}

// 3. Training Programs & Sessions
export async function fetchCoachPrograms() {
    const res = await fetch(`${API_BASE_URL}/coach/programs`, {
        method: 'GET',
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.programs || [];
}

export async function createCoachProgram(programData) {
    const res = await fetch(`${API_BASE_URL}/coach/programs`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(programData),
    });
    const data = await handleResponse(res);
    return data.program;
}

export async function addCoachSession(programId, sessionData) {
    const res = await fetch(`${API_BASE_URL}/coach/programs/${programId}/sessions`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(sessionData),
    });
    const data = await handleResponse(res);
    return data.session;
}

export async function updateCoachSession(programId, sessionNumber, sessionData) {
    const res = await fetch(`${API_BASE_URL}/coach/programs/${programId}/sessions/${sessionNumber}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(sessionData),
    });
    const data = await handleResponse(res);
    return data.session;
}

export async function cancelCoachSession(programId, sessionNumber) {
    const res = await fetch(`${API_BASE_URL}/coach/programs/${programId}/sessions/${sessionNumber}/cancel`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}

export async function cancelCoachProgram(programId) {
    const res = await fetch(`${API_BASE_URL}/coach/programs/${programId}/cancel`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}

export async function approveCoachProgram(programId) {
    const res = await fetch(`${API_BASE_URL}/coach/programs/${programId}/approve`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}

// 4. Trainees & Ratings
export async function fetchCoachTrainees() {
    const res = await fetch(`${API_BASE_URL}/coach/trainees`, {
        method: 'GET',
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.trainees || [];
}

export async function fetchCoachRatings() {
    const res = await fetch(`${API_BASE_URL}/coach/ratings`, {
        method: 'GET',
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.ratings || [];
}

// 5. Wallet & Withdrawals
export async function fetchCoachWallet() {
    const res = await fetch(`${API_BASE_URL}/coach/wallet`, {
        method: 'GET',
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.wallet || { balance: 0, totalEarnings: 0, activity: [] };
}

export async function requestCoachWithdrawal(amount) {
    const res = await fetch(`${API_BASE_URL}/coach/wallet/withdraw`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ amount }),
    });
    const data = await handleResponse(res);
    return data.withdrawal;
}

export async function topUpCoachWallet(amount) {
    const res = await fetch(`${API_BASE_URL}/coach/wallet/topup`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ amount }),
    });
    const data = await handleResponse(res);
    return data.topUp;
}

// 6. Notifications
export async function fetchCoachNotifications() {
    const res = await fetch(`${API_BASE_URL}/coach/notifications`, {
        method: 'GET',
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.notifications || [];
}

export async function markAllCoachNotificationsRead() {
    const res = await fetch(`${API_BASE_URL}/coach/notifications/read-all`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}

export async function markCoachNotificationRead(notificationId) {
    const res = await fetch(`${API_BASE_URL}/coach/notifications/${notificationId}/read`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}

// 7. Attendance
export async function saveSessionAttendance(programId, sessionNumber, records) {
    const res = await fetch(`${API_BASE_URL}/coach/attendance`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ programId, sessionNumber, records }),
    });
    return handleResponse(res);
}
