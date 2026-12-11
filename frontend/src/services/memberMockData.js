// Temporary member dashboard data. Replace this module with member API calls
// once the backend endpoints are available.
export const mockMemberDashboard = {
    walletBalance: 1800,
    activeMembership: null,
    upcomingBookings: [
        {
            id: "booking-101",
            courtName: "Riverside Tennis Court",
            sportName: "Tennis",
            date: "2026-11-22",
            startTime: "17:00",
            endTime: "18:00",
            amountPaid: 255,
            status: "confirmed",
        },
        {
            id: "booking-102",
            courtName: "Central Padel Court 2",
            sportName: "Padel",
            date: "2026-11-25",
            startTime: "19:00",
            endTime: "20:00",
            amountPaid: 340,
            status: "confirmed",
        },
    ],
    trainingPrograms: [
        { id: "program-201", name: "Tennis Skills: Intermediate", coachName: "Sara Ahmed", sportName: "Tennis", nextSession: "2026-11-23T16:00:00", price: 450, capacity: 12, enrolled: 8 },
        { id: "program-202", name: "Padel Doubles Fundamentals", coachName: "Karim Mostafa", sportName: "Padel", nextSession: "2026-11-27T18:30:00", price: 600, capacity: 10, enrolled: 6 },
        { id: "program-203", name: "Football Match Tactics", coachName: "Omar Nabil", sportName: "Football", nextSession: "2026-11-29T17:00:00", price: 350, capacity: 16, enrolled: 11 },
        { id: "program-204", name: "Basketball Fundamentals", coachName: "Mariam Adel", sportName: "Basketball", nextSession: "2026-12-02T18:00:00", price: 400, capacity: 14, enrolled: 9 },
    ],
    enrolledPrograms: [],
    ratings: [],
    transactions: [
        { id: "tx-001", type: "top-up", amount: 1000, date: "2026-11-10", description: "Wallet top-up" },
        { id: "tx-002", type: "booking", amount: -255, date: "2026-11-12", description: "Riverside Tennis Court" },
        { id: "tx-003", type: "booking", amount: -340, date: "2026-11-15", description: "Central Padel Court 2" },
        { id: "tx-004", type: "top-up", amount: 500, date: "2026-11-17", description: "Wallet top-up" },
    ],
    notifications: [
        { id: "notice-1", title: "Booking confirmed", titleAr: "تم تأكيد الحجز", detail: "Riverside Tennis Court · Nov 22 at 5:00 PM", detailAr: "تم تأكيد حجز Riverside Tennis Court يوم 22 نوفمبر الساعة 5:00 مساءً.", createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(), unread: true },
        { id: "notice-2", title: "Membership discount applied", titleAr: "تم تطبيق خصم العضوية", detail: "You saved 15% on your last court booking.", detailAr: "وفرت 15٪ على آخر حجز ملعب.", createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(), unread: true },
    ],
};

export const mockCourts = [
    { id: "court-001", name: "Riverside Tennis Court", sportName: "Tennis", location: "New Cairo", pricePerHour: 300, availableSlots: ["09:00", "10:00", "11:00", "12:00", "13:00", "15:00", "16:00", "17:00", "18:00", "19:00"] },
    { id: "court-002", name: "Central Padel Court 2", sportName: "Padel", location: "Nasr City", pricePerHour: 400, availableSlots: ["10:00", "11:00", "12:00", "13:00", "14:00", "16:00", "17:00", "18:00", "19:00", "20:00"] },
    { id: "court-003", name: "Palm Hills Football Pitch", sportName: "Football", location: "6th of October", pricePerHour: 700, availableSlots: ["09:00", "10:00", "11:00", "12:00", "13:00", "17:00", "18:00", "19:00", "20:00"] },
    { id: "court-004", name: "Downtown Basketball Court", sportName: "Basketball", location: "Maadi", pricePerHour: 500, availableSlots: ["10:00", "11:00", "12:00", "13:00", "14:00", "16:00", "17:00", "18:00", "19:00", "20:00"] },
    { id: "court-005", name: "Green Valley Squash Court", sportName: "Squash", location: "Sheikh Zayed", pricePerHour: 250, availableSlots: ["08:00", "09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00", "18:00"] },
    { id: "court-006", name: "ClubHub Volleyball Arena", sportName: "Volleyball", location: "Heliopolis", pricePerHour: 450, availableSlots: ["09:00", "10:00", "11:00", "12:00", "15:00", "16:00", "17:00", "18:00", "19:00"] },
];

export const mockMembershipPlans = [
    { id: "plan-basic", name: "ClubHub Starter", price: 500, discountPercent: 5, durationMonths: 1, benefits: ["5% off court bookings", "Priority support"] },
    { id: "plan-plus", name: "ClubHub Plus", price: 900, discountPercent: 15, durationMonths: 3, benefits: ["15% off court bookings", "Priority support", "One guest pass"] },
    { id: "plan-premium", name: "ClubHub Pro", price: 1500, discountPercent: 25, durationMonths: 6, benefits: ["25% off court bookings", "Priority support", "Three guest passes"] },
];

export const mockRateableCoaches = [
    { id: "coach-101", name: "Sara Ahmed", sportName: "Tennis", programName: "Tennis Skills: Intermediate" },
    { id: "coach-102", name: "Karim Mostafa", sportName: "Padel", programName: "Padel Doubles Fundamentals" },
    { id: "coach-103", name: "Omar Nabil", sportName: "Football", programName: "Football Match Tactics" },
];
