const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || "http://localhost:4000/api";

function headers() {
    const token = localStorage.getItem("clubhub_token") || sessionStorage.getItem("clubhub_token");
    return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

async function request(path, options = {}) {
    let response;
    try { response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers: { ...headers(), ...options.headers } }); }
    catch { throw new Error("Can’t connect to ClubHub right now. Check your connection and try again."); }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const error = new Error(data.message || "The request could not be completed.");
        error.code = data.code || "REQUEST_FAILED";
        error.status = response.status;
        throw error;
    }
    return data;
}

export async function fetchMemberTeams() {
    const [dashboard, sportsResponse] = await Promise.all([
        request("/teams"),
        request("/courts/sports"),
    ]);
    return { ...dashboard, sports: sportsResponse.sports || [] };
}
export const createMemberTeam = (payload) => request("/teams", { method: "POST", body: JSON.stringify(payload) });
export const requestTeamMembership = (teamId) => request(`/teams/${teamId}/join`, { method: "POST" });
export const leaveMemberTeam = (teamId) => request(`/teams/${teamId}/members/me`, { method: "DELETE" });
export const decideJoinRequest = (requestId, decision) => request(`/teams/join-requests/${requestId}/decision`, { method: "POST", body: JSON.stringify({ decision }) });
export const registerTeamForTournament = (tournamentId, teamId) => request(`/member/tournaments/${tournamentId}/teams`, { method: "POST", body: JSON.stringify({ teamId }) });
