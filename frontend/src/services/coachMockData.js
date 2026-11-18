// Mock coach data — replace with real API calls when backend is ready
export const mockCoach = {
    id: "coach-001",
    firstName: "Sara",
    lastName: "Ahmed",
    username: "sara_coach",
    email: "sara@clubhub.com",
    bio: "Professional tennis coach with 8 years of experience.",
    sport: "Tennis",
    availability: {
        days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"],
        startTime: "09:00",
        endTime: "17:00",
    },
    walletBalance: 1240.50,
    totalEarnings: 3490.50,
    totalTrainees: 34,
    averageRating: 4.7,
    ratingCount: 22,
};

export const mockPrograms = [
    {
        id: "prog-001",
        title: "Tennis Beginner Course",
        sport: "Tennis",
        price: 150,
        capacity: 10,
        enrolled: 8,
        startDate: "2026-12-01",
        endDate: "2026-12-31",
        status: "active",
        court: "Court A – Tennis",
        sessions: [
            { sessionNumber: 1, date: "2026-12-02", startTime: "09:00", endTime: "10:30", status: "scheduled" },
            { sessionNumber: 2, date: "2026-12-05", startTime: "09:00", endTime: "10:30", status: "scheduled" },
            { sessionNumber: 3, date: "2026-12-09", startTime: "09:00", endTime: "10:30", status: "scheduled" },
            { sessionNumber: 4, date: "2026-12-12", startTime: "09:00", endTime: "10:30", status: "scheduled" },
        ],
    },
    {
        id: "prog-002",
        title: "Advanced Tennis Workshop",
        sport: "Tennis",
        price: 250,
        capacity: 6,
        enrolled: 6,
        startDate: "2026-11-01",
        endDate: "2026-11-30",
        status: "completed",
        court: "Court B – Tennis",
        sessions: [
            { sessionNumber: 1, date: "2026-11-03", startTime: "11:00", endTime: "13:00", status: "completed" },
            { sessionNumber: 2, date: "2026-11-10", startTime: "11:00", endTime: "13:00", status: "completed" },
            { sessionNumber: 3, date: "2026-11-17", startTime: "11:00", endTime: "13:00", status: "completed" },
            { sessionNumber: 4, date: "2026-11-24", startTime: "11:00", endTime: "13:00", status: "completed" },
        ],
    },
    {
        id: "prog-003",
        title: "Kids Tennis Fundamentals",
        sport: "Tennis",
        price: 100,
        capacity: 12,
        enrolled: 3,
        startDate: "2026-12-15",
        endDate: "2027-01-15",
        status: "upcoming",
        court: "Court C – Tennis",
        sessions: [
            { sessionNumber: 1, date: "2026-12-15", startTime: "16:00", endTime: "17:30", status: "scheduled" },
            { sessionNumber: 2, date: "2026-12-22", startTime: "16:00", endTime: "17:30", status: "scheduled" },
        ],
    },
];

export const mockTrainees = [
    { id: "m-001", name: "Omar Khalil",    email: "omar@example.com",   program: "Tennis Beginner Course",      enrollDate: "2026-11-25", amountPaid: 150 },
    { id: "m-002", name: "Nour Hassan",    email: "nour@example.com",   program: "Tennis Beginner Course",      enrollDate: "2026-11-26", amountPaid: 150 },
    { id: "m-003", name: "Youssef Ali",    email: "youssef@example.com", program: "Tennis Beginner Course",     enrollDate: "2026-11-27", amountPaid: 150 },
    { id: "m-004", name: "Menna Samir",    email: "menna@example.com",  program: "Advanced Tennis Workshop",    enrollDate: "2026-10-20", amountPaid: 250 },
    { id: "m-005", name: "Karim Farouk",   email: "karim@example.com",  program: "Advanced Tennis Workshop",    enrollDate: "2026-10-21", amountPaid: 250 },
    { id: "m-006", name: "Layla Ibrahim",  email: "layla@example.com",  program: "Kids Tennis Fundamentals",    enrollDate: "2026-11-30", amountPaid: 100 },
    { id: "m-007", name: "Hana Mostafa", email: "hana@example.com", program: "Tennis Beginner Course", enrollDate: "2026-11-28", amountPaid: 150 },
    { id: "m-008", name: "Ziad Fathy", email: "ziad@example.com", program: "Tennis Beginner Course", enrollDate: "2026-11-29", amountPaid: 150 },
    { id: "m-009", name: "Salma Adel", email: "salma@example.com", program: "Tennis Beginner Course", enrollDate: "2026-11-30", amountPaid: 150 },
    { id: "m-010", name: "Adam Nabil", email: "adam@example.com", program: "Tennis Beginner Course", enrollDate: "2026-12-01", amountPaid: 150 },
    { id: "m-011", name: "Farida Hossam", email: "farida@example.com", program: "Tennis Beginner Course", enrollDate: "2026-12-01", amountPaid: 150 },
    { id: "m-012", name: "Mariam Ezz", email: "mariam@example.com", program: "Advanced Tennis Workshop", enrollDate: "2026-10-22", amountPaid: 250 },
    { id: "m-013", name: "Omar Tarek", email: "omar.tarek@example.com", program: "Advanced Tennis Workshop", enrollDate: "2026-10-23", amountPaid: 250 },
    { id: "m-014", name: "Lina Sameh", email: "lina@example.com", program: "Advanced Tennis Workshop", enrollDate: "2026-10-24", amountPaid: 250 },
    { id: "m-015", name: "Yara Emad", email: "yara@example.com", program: "Advanced Tennis Workshop", enrollDate: "2026-10-25", amountPaid: 250 },
    { id: "m-016", name: "Seif Rami", email: "seif@example.com", program: "Kids Tennis Fundamentals", enrollDate: "2026-12-01", amountPaid: 100 },
    { id: "m-017", name: "Jana Wael", email: "jana@example.com", program: "Kids Tennis Fundamentals", enrollDate: "2026-12-02", amountPaid: 100 },
];

export const mockRatings = [
    { id: "r-001", member: "Menna Samir",   score: 5, comment: "Amazing coach, very patient and professional!", date: "2026-11-28", program: "Advanced Tennis Workshop" },
    { id: "r-002", member: "Karim Farouk",  score: 5, comment: "Learned so much in a short time. Highly recommend!", date: "2026-11-28", program: "Advanced Tennis Workshop" },
    { id: "r-003", member: "Omar Khalil",   score: 4, comment: "Great sessions, clear instructions.", date: "2026-11-15", program: "Advanced Tennis Workshop" },
    { id: "r-004", member: "Nour Hassan",   score: 5, comment: "Best coach at ClubHub!", date: "2026-11-10", program: "Advanced Tennis Workshop" },
    { id: "r-005", member: "Youssef Ali",   score: 4, comment: "Very knowledgeable. Looking forward to the next program.", date: "2026-11-05", program: "Advanced Tennis Workshop" },
];

export const mockNotifications = [
    { id: "n-001", message: "Member Layla Ibrahim enrolled in Kids Tennis Fundamentals.", type: "enrollment", sentAt: "2026-11-30T10:15:00", read: false },
    { id: "n-002", message: "Your session on Dec 2 is confirmed on Court A.", type: "session", sentAt: "2026-11-29T09:00:00", read: false },
    { id: "n-003", message: "Court A is under maintenance on Dec 10. Session 3 may be rescheduled.", type: "maintenance", sentAt: "2026-11-28T14:30:00", read: true },
    { id: "n-004", message: "You received a new 5-star rating from Menna Samir.", type: "rating", sentAt: "2026-11-28T12:00:00", read: true },
    { id: "n-005", message: "Advanced Tennis Workshop completed successfully.", type: "program", sentAt: "2026-11-25T18:00:00", read: true },
];

export const mockWithdrawals = [
    { id: "w-001", amount: 500,   date: "2026-11-01", status: "completed" },
    { id: "w-002", amount: 1000,  date: "2026-10-15", status: "completed" },
    { id: "w-003", amount: 750,   date: "2026-09-20", status: "completed" },
];

export const mockEarnings = [
    { id: "e-001", amount: 1500, date: "2026-10-28", status: "completed", type: "earning", description: "Tennis Beginner Course enrollments", descriptionAr: "اشتراكات برنامج أساسيات التنس" },
    { id: "e-002", amount: 1000, date: "2026-09-30", status: "completed", type: "earning", description: "Advanced Tennis Workshop enrollments", descriptionAr: "اشتراكات ورشة التنس المتقدمة" },
    { id: "e-003", amount: 990.5, date: "2026-09-18", status: "completed", type: "earning", description: "Program earnings", descriptionAr: "أرباح البرامج" },
];
