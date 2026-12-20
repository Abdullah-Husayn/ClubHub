import { readPreviewStore, writePreviewStore } from "./adminPreviewStore";

/**
 * ============================================================================
 * ADMIN API SERVICE
 * ============================================================================
 * Handles all HTTP requests from the Admin Dashboard to the ClubHub backend.
 * Reads API base URL from Vite env config and attaches the JWT from storage.
 * Admin operations must be persisted by the backend. Missing API routes are
 * surfaced as errors instead of reporting a browser-only preview as saved.
 * ============================================================================
 */

const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    "http://localhost:4000/api";
let adminMaintenanceCache = new Map();

function getAuthHeaders() {
    const token =
        sessionStorage.getItem("clubhub_token") ||
        localStorage.getItem("clubhub_token");
    return {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
}

async function handleResponse(response) {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(response.status >= 500 ? "Something went wrong. Please try again in a moment." : (data.message || "The request could not be completed."));
        error.code = data.code || "API_ERROR";
        error.status = response.status;
        throw error;
    }
    return data;
}

async function tryBackendOrFallback(requestFn) {
    return requestFn();
}

// 1. Admin Profile & Password
export async function fetchAdminProfile() {
    const res = await fetch(`${API_BASE_URL}/auth/me`, {
        method: "GET",
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.user;
}

export async function fetchAdminWallet() {
    const res = await fetch(`${API_BASE_URL}/wallet/balance`, { method: "GET", headers: getAuthHeaders() });
    return handleResponse(res);
}

export async function fetchAdminWalletHistory() {
    const res = await fetch(`${API_BASE_URL}/wallet/admin/history`, { headers: getAuthHeaders() });
    const data = await handleResponse(res);
    return data.history || [];
}

export async function adjustAdminWallet({ amount, action, note }) {
    const res = await fetch(`${API_BASE_URL}/wallet/admin/adjust`, { method: "POST", headers: getAuthHeaders(), body: JSON.stringify({ amount, action, note }) });
    return handleResponse(res);
}

export async function fetchAdminWalletUsers(search = "") {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    const res = await fetch(`${API_BASE_URL}/wallet/admin/users?${params}`, { headers: getAuthHeaders() });
    const data = await handleResponse(res);
    return data.users || [];
}

export async function creditUserWallet({ userId, amount, note }) {
    const res = await fetch(`${API_BASE_URL}/wallet/admin/credit`, { method: "POST", headers: getAuthHeaders(), body: JSON.stringify({ userId, amount, note }) });
    return handleResponse(res);
}

export async function editAdminWalletTransaction(transactionId, { amount, note }) {
    const res = await fetch(`${API_BASE_URL}/wallet/admin/history/${transactionId}`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({ amount, note }),
    });
    return handleResponse(res);
}

export async function deleteAdminWalletTransaction(transactionId) {
    const res = await fetch(`${API_BASE_URL}/wallet/admin/history/${transactionId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}

export async function fetchAdminNotifications() {
    const res = await fetch(`${API_BASE_URL}/admin/notifications`, { headers: getAuthHeaders() });
    const data = await handleResponse(res);
    return data.notifications || [];
}

export async function markAdminNotificationsRead(notificationId = null) {
    const res = await fetch(`${API_BASE_URL}/admin/notifications/read`, { method: "PATCH", headers: getAuthHeaders(), body: JSON.stringify({ notificationId }) });
    return handleResponse(res);
}

export async function changeAdminPassword({ currentPassword, newPassword }) {
    const res = await fetch(`${API_BASE_URL}/auth/change-password`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (res.status === 404 || res.status === 501) {
        const err = new Error("PASSWORD_ENDPOINT_UNAVAILABLE");
        err.code = "NOT_IMPLEMENTED";
        err.status = res.status;
        throw err;
    }
    return handleResponse(res);
}

// 2. Coach Approvals & Roster
export async function fetchPendingCoaches() {
    const res = await fetch(`${API_BASE_URL}/admin/pending-coaches`, {
        method: "GET",
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.coaches || [];
}

export async function fetchAllCoaches() {
    return tryBackendOrFallback(
        async () => {
            const res = await fetch(`${API_BASE_URL}/admin/coaches`, {
                method: "GET",
                headers: getAuthHeaders(),
            });
            const data = await handleResponse(res);
            return { coaches: data.coaches || [] };
        },
        () => ({ coaches: [] })
    );
}

export async function acceptCoach(coachUserId) {
    const res = await fetch(`${API_BASE_URL}/admin/accept-coach`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ coachUserId }),
    });
    return handleResponse(res);
}

// 3. Admin Account Creation
export async function createAdminAccount(adminData) {
    const res = await fetch(`${API_BASE_URL}/admin/create-admin`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(adminData),
    });
    return handleResponse(res);
}

export async function fetchAdminTeam() {
    const res = await fetch(`${API_BASE_URL}/admin/admins`, { headers: getAuthHeaders() });
    const data = await handleResponse(res);
    return data.admins || [];
}

export async function deleteAdminAccount(adminId) {
    const res = await fetch(`${API_BASE_URL}/admin/admins/${adminId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}

export async function updateAdminAccount(adminId, adminData) {
    const res = await fetch(`${API_BASE_URL}/admin/admins/${adminId}`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify(adminData),
    });
    return handleResponse(res);
}

export async function fetchAdminReports() {
    const res = await fetch(`${API_BASE_URL}/admin/reports`, { headers: getAuthHeaders() });
    const data = await handleResponse(res);
    return data.reports || {};
}

// 4. Sports & Courts Management
export async function fetchSports() {
    const res = await fetch(`${API_BASE_URL}/courts/sports`, {
        method: "GET",
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    const liveSports = data.sports || [];
    const store = readPreviewStore();
    const merged = liveSports.map((s) =>
        store.sportOverrides?.[s.sport_id]
            ? { ...s, ...store.sportOverrides[s.sport_id] }
            : s
    );
    for (const extra of store.extraSports || []) {
        if (!merged.some((s) => s.sport_id === extra.sport_id || s.name.toLowerCase() === extra.name.toLowerCase())) {
            merged.push(extra);
        }
    }
    return merged;
}

export async function createSport({ name }) {
    const res = await fetch(`${API_BASE_URL}/courts/sports`, { method: "POST", headers: getAuthHeaders(), body: JSON.stringify({ name }) });
    return handleResponse(res);
}

export async function deleteSport(sportId) {
    const res = await fetch(`${API_BASE_URL}/courts/sports/${sportId}`, { method: "DELETE", headers: getAuthHeaders() });
    return handleResponse(res);
}
export async function updateSport(sportId, { name }) {
    return tryBackendOrFallback(
        async () => {
            const res = await fetch(`${API_BASE_URL}/courts/sports/${sportId}`, {
                method: "PUT",
                headers: getAuthHeaders(),
                body: JSON.stringify({ name }),
            });
            return handleResponse(res);
        },
        () => {
            const store = readPreviewStore();
            const clean = name.trim();
            const extraIdx = (store.extraSports || []).findIndex((s) => s.sport_id === sportId);
            if (extraIdx >= 0) {
                store.extraSports[extraIdx].name = clean;
            } else {
                store.sportOverrides = { ...(store.sportOverrides || {}), [sportId]: { name: clean } };
            }
            writePreviewStore(store);
            return { sport: { sport_id: sportId, name: clean } };
        }
    );
}

export async function fetchCourts({ sportId, status } = {}) {
    const params = new URLSearchParams();
    if (sportId) params.append("sportId", String(sportId));
    if (status) params.append("status", status);
    const query = params.toString() ? `?${params.toString()}` : "";

    const res = await fetch(`${API_BASE_URL}/courts${query}`, {
        method: "GET",
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.courts || [];
}

export async function fetchCourtSlots(courtId, date) {
    const params = new URLSearchParams({ date });
    const res = await fetch(`${API_BASE_URL}/courts/${courtId}/slots?${params.toString()}`, {
        method: "GET",
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}

export async function createCourt({ name, sportId, pricePerHour }) {
    const res = await fetch(`${API_BASE_URL}/courts`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ name, sportId, pricePerHour }),
    });
    return handleResponse(res);
}

export async function updateCourt(courtId, { name, sportId, pricePerHour }) {
    const res = await fetch(`${API_BASE_URL}/courts/${courtId}`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({ name, sportId, pricePerHour }),
    });
    return handleResponse(res);
}

export async function updateCourtStatus(courtId, status) {
    const res = await fetch(`${API_BASE_URL}/courts/${courtId}/status`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({ status }),
    });
    return handleResponse(res);
}

export async function deleteOrCloseCourt(courtId) {
    const res = await fetch(`${API_BASE_URL}/courts/${courtId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });
    if (res.status === 404 || res.status === 405) {
        const closed = await updateCourtStatus(courtId, "closed");
        return { ...closed, closedInstead: true };
    }
    return handleResponse(res);
}

// 5. Court Maintenance & Conflicting Booking Cancellation
export async function scheduleMaintenance({ courtId, startDate, endDate, reason }) {
    const res = await fetch(`${API_BASE_URL}/maintenance/block`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ courtId, startDate, endDate, reason }),
    });
    const data = await handleResponse(res);
    adminMaintenanceCache = new Map();
    return data;
}

export async function fetchCourtMaintenance(courtId) {
    const res = await fetch(`${API_BASE_URL}/maintenance/courts/${courtId}`, {
        method: "GET",
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.maintenanceRecords || [];
}

export async function fetchAdminMaintenance(page = 1) {
    const res = await fetch(`${API_BASE_URL}/maintenance/admin?page=${page}`, {
        method: "GET",
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    const result = { records: data.maintenanceRecords || [], total: Number(data.count || 0), totalPages: Number(data.totalPages || 0) };
    adminMaintenanceCache.set(page, result);
    return result;
}

export function getCachedAdminMaintenance(page = 1) {
    return adminMaintenanceCache.get(page) || null;
}

export async function updateCourtMaintenance(maintenanceId, updates) {
    const res = await fetch(`${API_BASE_URL}/maintenance/${maintenanceId}`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify(updates),
    });
    const data = await handleResponse(res);
    adminMaintenanceCache = new Map();
    return data;
}

export async function manageActiveCourtMaintenance(maintenanceId, action, endDate) {
    const res = await fetch(`${API_BASE_URL}/maintenance/${maintenanceId}/active`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({ action, endDate }),
    });
    const data = await handleResponse(res);
    adminMaintenanceCache = new Map();
    return data;
}

export async function cancelBookingAsAdmin(bookingId, cancellationReason = null) {
    const res = await fetch(`${API_BASE_URL}/bookings/cancel`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ bookingId, cancellationReason }),
    });
    return handleResponse(res);
}

// 6. Membership Plans
export async function fetchMembershipPlans() {
    const res = await fetch(`${API_BASE_URL}/memberships/plans`, {
        method: "GET",
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    const livePlans = data.plans || [];
    const store = readPreviewStore();
    const merged = livePlans.map((p) =>
        store.planOverrides?.[p.plan_id]
            ? { ...p, ...store.planOverrides[p.plan_id] }
            : p
    );
    for (const extra of store.extraPlans || []) {
        if (!merged.some((p) => p.plan_id === extra.plan_id)) {
            merged.push(extra);
        }
    }
    return merged;
}

export async function createMembershipPlan(planData) {
    const res = await fetch(`${API_BASE_URL}/memberships/plans`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(planData),
    });
    return handleResponse(res);
}

export async function updateMembershipPlan(planId, planData) {
    return tryBackendOrFallback(
        async () => {
            const res = await fetch(`${API_BASE_URL}/memberships/plans/${planId}`, {
                method: "PUT",
                headers: getAuthHeaders(),
                body: JSON.stringify(planData),
            });
            return handleResponse(res);
        },
        () => {
            const store = readPreviewStore();
            const updated = {
                name: planData.name.trim(),
                price: Number(planData.price),
                duration_months: parseInt(planData.durationMonths, 10),
                discount_percentage: Number(planData.discountPercentage),
            };
            const extraIdx = (store.extraPlans || []).findIndex((p) => p.plan_id === planId);
            if (extraIdx >= 0) {
                store.extraPlans[extraIdx] = { ...store.extraPlans[extraIdx], ...updated };
            } else {
                store.planOverrides = { ...(store.planOverrides || {}), [planId]: updated };
            }
            writePreviewStore(store);
            return { plan: { plan_id: planId, ...updated } };
        }
    );
}

export async function deleteMembershipPlan(planId) {
    const res = await fetch(`${API_BASE_URL}/memberships/plans/${planId}`, { method: "DELETE", headers: getAuthHeaders() });
    return handleResponse(res);
}

// 7. Tournaments, Teams, Bracket Matches and Referees
export async function fetchTournamentsData() {
    const response = await fetch(`${API_BASE_URL}/admin/tournaments`, { headers: getAuthHeaders() });
    const data = await handleResponse(response);
    return {
        tournaments: data.tournaments || [],
        teams: data.teams || [],
        matches: data.matches || [],
        referees: data.referees || [],
    };
}

export async function createTournament(payload) {
    const body = {
        name: payload.name?.trim(),
        sportId: Number(payload.sportId),
        entryFee: Number(payload.entryFee ?? 0),
        maxTeams: Number(payload.maxTeams),
        teamSize: Number(payload.teamSize),
        prize: Number(payload.prize ?? 0),
    };
    const res = await fetch(`${API_BASE_URL}/admin/tournaments`, { method: "POST", headers: getAuthHeaders(), body: JSON.stringify(body) });
    return handleResponse(res);
}

export async function updateTournament(tournamentId, payload) {
    const body = { ...payload };
    if (Object.hasOwn(payload, "sportId") && payload.sportId !== "") body.sportId = Number(payload.sportId);
    if (Object.hasOwn(payload, "entryFee") && payload.entryFee !== "") body.entryFee = Number(payload.entryFee);
    if (Object.hasOwn(payload, "maxTeams") && payload.maxTeams !== "") body.maxTeams = Number(payload.maxTeams);
    if (Object.hasOwn(payload, "teamSize") && payload.teamSize !== "") body.teamSize = Number(payload.teamSize);
    if (Object.hasOwn(payload, "prize") && payload.prize !== "") body.prize = Number(payload.prize);
    const res = await fetch(`${API_BASE_URL}/admin/tournaments/${tournamentId}`, { method: "PUT", headers: getAuthHeaders(), body: JSON.stringify(body) });
    return handleResponse(res);
}

export async function cancelTournament(tournamentId) {
    const res = await fetch(`${API_BASE_URL}/admin/tournaments/${tournamentId}/cancel`, { method: "POST", headers: getAuthHeaders() });
    return handleResponse(res);
}

export async function deleteTournament(tournamentId) {
    return cancelTournament(tournamentId);
}

export async function simulateTournamentMatch(matchId, payload) {
    const res = await fetch(`${API_BASE_URL}/admin/tournaments/matches/${matchId}/simulate`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
            courtId: Number(payload.courtId),
            refereeId: Number(payload.refereeId),
            team1Score: Number(payload.team1Score),
            team2Score: Number(payload.team2Score),
        }),
    });
    return handleResponse(res);
}

export async function createReferee(payload) {
    const res = await fetch(`${API_BASE_URL}/admin/referees`, { method: "POST", headers: getAuthHeaders(), body: JSON.stringify(payload) });
    return handleResponse(res);
}

export async function updateReferee(refereeId, payload) {
    const res = await fetch(`${API_BASE_URL}/admin/referees/${refereeId}`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
    });
    return handleResponse(res);
}

export async function deleteReferee(refereeId) {
    const res = await fetch(`${API_BASE_URL}/admin/referees/${refereeId}`, { method: "DELETE", headers: getAuthHeaders() });
    return handleResponse(res);
}

export async function toggleRefereeAvailability(refereeId, isAvailable) {
    const res = await fetch(`${API_BASE_URL}/admin/referees/${refereeId}/availability`, { method: "PATCH", headers: getAuthHeaders(), body: JSON.stringify({ isAvailable }) });
    return handleResponse(res);
}
