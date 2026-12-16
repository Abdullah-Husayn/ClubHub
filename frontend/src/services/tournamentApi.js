const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    "http://localhost:4000/api";

function getAuthHeaders() {
    const token =
        localStorage.getItem("clubhub_token") ||
        sessionStorage.getItem("clubhub_token");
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

// ---------------------------------------------------------------------------
// CATALOG & USER
// ---------------------------------------------------------------------------

export async function fetchSports() {
    const res = await fetch(`${API_BASE_URL}/courts/sports`, {
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.sports || [];
}

export async function fetchCourts(sportId = "") {
    const query = sportId ? `?sportId=${encodeURIComponent(sportId)}` : "";
    const res = await fetch(`${API_BASE_URL}/courts${query}`, {
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.courts || [];
}

export async function fetchCurrentUser() {
    const res = await fetch(`${API_BASE_URL}/me`, {
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}

// ---------------------------------------------------------------------------
// TEAMS
// ---------------------------------------------------------------------------

export async function fetchAllTeams() {
    const res = await fetch(`${API_BASE_URL}/teams`, {
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.teams || [];
}

export async function fetchMyTeams() {
    const res = await fetch(`${API_BASE_URL}/teams/mine`, {
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.teams || [];
}

export async function fetchTeamDetail(teamId) {
    const res = await fetch(`${API_BASE_URL}/teams/${teamId}`, {
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.team;
}

export async function createTeam(name, sportId) {
    const res = await fetch(`${API_BASE_URL}/teams`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ name, sportId }),
    });
    const data = await handleResponse(res);
    return data.team;
}

export async function createTournamentTeam(tournamentId, { name }) {
    const res = await fetch(`${API_BASE_URL}/teams/tournaments/${tournamentId}/teams`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ name }),
    });
    const data = await handleResponse(res);
    return data.team;
}

export async function requestJoinTournamentTeam(tournamentId, teamId) {
    const res = await fetch(`${API_BASE_URL}/teams/tournaments/${tournamentId}/teams/${teamId}/join`, {
        method: "POST",
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.request;
}

export async function joinTeam(teamId) {
    const res = await fetch(`${API_BASE_URL}/teams/${teamId}/members`, {
        method: "POST",
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.request || data.membership;
}

export async function fetchTeamJoinRequests(teamId) {
    const res = await fetch(`${API_BASE_URL}/teams/${teamId}/join-requests`, {
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.requests || [];
}

export async function reviewTeamJoinRequest(teamId, requestId, decision) {
    const res = await fetch(`${API_BASE_URL}/teams/${teamId}/join-requests/${requestId}`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({ decision }),
    });
    const data = await handleResponse(res);
    return data.request;
}

export async function leaveTeam(teamId) {
    const res = await fetch(`${API_BASE_URL}/teams/${teamId}/members/me`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}

export async function removeTeamMember(teamId, memberId) {
    const res = await fetch(`${API_BASE_URL}/teams/${teamId}/members/${memberId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });
    return handleResponse(res);
}

// ---------------------------------------------------------------------------
// TOURNAMENTS & MATCHES
// ---------------------------------------------------------------------------

export async function fetchTournaments(status = "") {
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    const res = await fetch(`${API_BASE_URL}/tournaments${query}`, {
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.tournaments || [];
}

export async function fetchTournamentDetail(tournamentId) {
    const res = await fetch(`${API_BASE_URL}/tournaments/${tournamentId}`, {
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.tournament;
}

export async function createTournament(payload) {
    const res = await fetch(`${API_BASE_URL}/tournaments`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
    });
    const data = await handleResponse(res);
    return data.tournament;
}

export async function updateTournamentStatus(tournamentId, payload) {
    const res = await fetch(`${API_BASE_URL}/tournaments/${tournamentId}/status`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
    });
    const data = await handleResponse(res);
    return data.tournament;
}

export async function registerTeamInTournament(tournamentId, teamId) {
    const res = await fetch(`${API_BASE_URL}/tournaments/${tournamentId}/registrations`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({ teamId }),
    });
    const data = await handleResponse(res);
    return data.registration;
}

export async function scheduleMatch(tournamentId, payload) {
    const res = await fetch(`${API_BASE_URL}/tournaments/${tournamentId}/matches`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
    });
    const data = await handleResponse(res);
    return data.match;
}

export async function recordMatchResult(matchId, payload) {
    const res = await fetch(`${API_BASE_URL}/tournaments/matches/${matchId}`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
    });
    const data = await handleResponse(res);
    return data.match;
}

// ---------------------------------------------------------------------------
// REFEREES
// ---------------------------------------------------------------------------

export async function fetchReferees({ sportId = "", availableOnly = false } = {}) {
    const params = new URLSearchParams();
    if (sportId) params.set("sportId", String(sportId));
    if (availableOnly) params.set("availableOnly", "true");
    const query = params.toString() ? `?${params.toString()}` : "";
    const res = await fetch(`${API_BASE_URL}/referees${query}`, {
        headers: getAuthHeaders(),
    });
    const data = await handleResponse(res);
    return data.referees || [];
}

export async function createReferee(payload) {
    const res = await fetch(`${API_BASE_URL}/referees`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
    });
    const data = await handleResponse(res);
    return data.referee;
}

export async function updateReferee(refereeId, payload) {
    const res = await fetch(`${API_BASE_URL}/referees/${refereeId}`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
    });
    const data = await handleResponse(res);
    return data.referee;
}
