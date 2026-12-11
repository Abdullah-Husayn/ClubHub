/**
 * ============================================================================
 * ADMIN PREVIEW STORE (Local Persistence Fallback)
 * ============================================================================
 * Used ONLY when a backend route (such as /api/tournaments or /api/referees)
 * is not yet implemented (HTTP 404). Once the backend adds the route,
 * adminApi.js automatically uses the live backend response instead.
 * Initial data mirrors database/seed/002_full_seed_data.sql.
 * ============================================================================
 */

const STORAGE_KEY = "clubhub_admin_preview_v1";

const INITIAL_STATE = {
    tournaments: [
        {
            tournament_id: 1,
            name: "ClubHub Autumn Cup 2026",
            sport_id: 1,
            sport_name: "Football",
            start_date: "2026-12-10",
            end_date: "2026-12-24",
            format: "Single Elimination",
            entry_fee: 500.0,
            max_teams: 8,
            prize: 10000.0,
            winner_team_id: null,
            winner_team_name: null,
            status: "upcoming",
            registered_team_ids: [1, 2, 3, 4],
        },
        {
            tournament_id: 2,
            name: "Open Padel Masters",
            sport_id: 4,
            sport_name: "Padel",
            start_date: "2026-12-17",
            end_date: "2026-12-31",
            format: "Round Robin",
            entry_fee: 300.0,
            max_teams: 6,
            prize: 6000.0,
            winner_team_id: null,
            winner_team_name: null,
            status: "upcoming",
            registered_team_ids: [5, 6],
        },
    ],
    teams: [
        { team_id: 1, name: "Cairo Thunder", member_count: 7 },
        { team_id: 2, name: "Nile Titans", member_count: 7 },
        { team_id: 3, name: "Giza Eagles", member_count: 6 },
        { team_id: 4, name: "Alexandria Waves", member_count: 7 },
        { team_id: 5, name: "Red Sea Strikers", member_count: 4 },
        { team_id: 6, name: "Pyramids FC", member_count: 6 },
        { team_id: 7, name: "Zamalek Warriors", member_count: 7 },
        { team_id: 8, name: "Ahly Legends", member_count: 7 },
    ],
    matches: [
        {
            match_id: 1,
            tournament_id: 1,
            court_id: 1,
            court_name: "Main Stadium Pitch (Grass)",
            referee_id: 1,
            referee_name: "Mahmoud Ashour",
            team1_id: 1,
            team1_name: "Cairo Thunder",
            team2_id: 2,
            team2_name: "Nile Titans",
            winner_team_id: null,
            winner_team_name: null,
            round: "Quarter-Final",
            match_date: "2026-12-11",
            start_time: "18:00",
            end_time: "19:30",
            result: null,
            status: "scheduled",
        },
        {
            match_id: 2,
            tournament_id: 1,
            court_id: 2,
            court_name: "Field 2 (Artificial Turf)",
            referee_id: 2,
            referee_name: "Amin Omar",
            team1_id: 3,
            team1_name: "Giza Eagles",
            team2_id: 4,
            team2_name: "Alexandria Waves",
            winner_team_id: null,
            winner_team_name: null,
            round: "Quarter-Final",
            match_date: "2026-12-12",
            start_time: "19:00",
            end_time: "20:30",
            result: null,
            status: "scheduled",
        },
    ],
    referees: [
        { referee_id: 1, first_name: "Mahmoud", last_name: "Ashour", phone: "+201011223344", salary: 3500.0, is_available: true, sport_id: 1, sport_name: "Football" },
        { referee_id: 2, first_name: "Amin", last_name: "Omar", phone: "+201022334455", salary: 4000.0, is_available: true, sport_id: 1, sport_name: "Football" },
        { referee_id: 3, first_name: "Tarek", last_name: "Magdi", phone: "+201033445566", salary: 3200.0, is_available: true, sport_id: 8, sport_name: "Futsal" },
        { referee_id: 4, first_name: "Youssef", last_name: "Hassan", phone: "+201044556677", salary: 2800.0, is_available: true, sport_id: 3, sport_name: "Tennis" },
        { referee_id: 5, first_name: "Mona", last_name: "Al-Sayed", phone: "+201055667788", salary: 3000.0, is_available: true, sport_id: 3, sport_name: "Tennis" },
        { referee_id: 6, first_name: "Khaled", last_name: "Fawzy", phone: "+201066778899", salary: 2600.0, is_available: true, sport_id: 4, sport_name: "Padel" },
        { referee_id: 7, first_name: "Hossam", last_name: "Badawi", phone: "+201077889900", salary: 2500.0, is_available: true, sport_id: 4, sport_name: "Padel" },
        { referee_id: 8, first_name: "Sherif", last_name: "Morsy", phone: "+201088990011", salary: 2700.0, is_available: true, sport_id: 2, sport_name: "Basketball" },
        { referee_id: 9, first_name: "Amr", last_name: "Gawad", phone: "+201099001122", salary: 2400.0, is_available: true, sport_id: 7, sport_name: "Squash" },
        { referee_id: 10, first_name: "Nabil", last_name: "Soliman", phone: "+201000112233", salary: 2200.0, is_available: true, sport_id: 5, sport_name: "Volleyball" },
    ],
    extraSports: [],
    extraPlans: [],
    planOverrides: {},
    sportOverrides: {},
};

export function readPreviewStore() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return structuredClone(INITIAL_STATE);
        const parsed = JSON.parse(raw);
        return {
            ...structuredClone(INITIAL_STATE),
            ...parsed,
        };
    } catch {
        return structuredClone(INITIAL_STATE);
    }
}

export function writePreviewStore(nextState) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
        // Ignore storage quota errors in preview mode
    }
}
