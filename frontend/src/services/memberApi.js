/**
 * ============================================================================
 * MEMBER API SERVICE
 * ============================================================================
 * Handles all HTTP requests from MemberDashboard.jsx to the ClubHub backend.
 * Uses the JWT token stored in localStorage/sessionStorage for authentication.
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
        const error = new Error(response.status >= 500 ? 'Something went wrong. Please try again in a moment.' : (data.message || 'The request could not be completed.'));
        error.code = data.code || 'API_ERROR';
        error.status = response.status;
        throw error;
    }
    return data;
}

export async function fetchMemberDashboard() {
    const res = await fetch(`${API_BASE_URL}/member/dashboard`, {
        method: 'GET',
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.dashboard;
}

export async function fetchMemberCourtSlots({ courtId, date, duration = 1 }) {
    const params = new URLSearchParams({
        courtId: String(courtId),
        date,
        duration: String(duration),
    });
    const res = await fetch(`${API_BASE_URL}/member/court-slots?${params.toString()}`, {
        method: 'GET',
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return { slots: data.slots || [], dailySlots: data.dailySlots || [] };
}

export async function createMemberBooking({ courtId, playDate, startTime, duration }) {
    const res = await fetch(`${API_BASE_URL}/member/bookings`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ courtId, playDate, startTime, duration }),
    });
    return handleResponse(res);
}

export async function cancelMemberBooking(bookingId) {
    const res = await fetch(`${API_BASE_URL}/member/bookings/${bookingId}/cancel`, {
        method: 'POST',
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}

export async function topUpMemberWallet(amount) {
    const res = await fetch(`${API_BASE_URL}/member/wallet/topup`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ amount }),
    });
    return handleResponse(res);
}

export async function subscribeMemberPlan(planId) {
    const res = await fetch(`${API_BASE_URL}/member/memberships/subscribe`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ planId }),
    });
    return handleResponse(res);
}

export async function enrollMemberProgram(programId) {
    const res = await fetch(`${API_BASE_URL}/member/training/${programId}/enroll`, {
        method: 'POST',
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}

export async function submitMemberCoachRating({ coachId, score, comment }) {
    const res = await fetch(`${API_BASE_URL}/member/ratings`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ coachId, score, comment }),
    });
    return handleResponse(res);
}

export async function markAllMemberNotificationsRead() {
    const res = await fetch(`${API_BASE_URL}/member/notifications/read-all`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}

export async function markMemberNotificationRead(notificationId) {
    const res = await fetch(`${API_BASE_URL}/member/notifications/${notificationId}/read`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}
