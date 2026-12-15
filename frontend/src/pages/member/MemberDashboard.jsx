import { useState, useEffect, useCallback } from "react";
import logo from "../../assets/logo.svg";
import AnimatedBackground from "../../components/AnimatedBackground";
import MemberTeamsTournaments from "./MemberTeamsTournaments";
import {
    fetchMemberDashboard,
    fetchMemberCourtSlots,
    createMemberBooking,
    cancelMemberBooking,
    topUpMemberWallet,
    subscribeMemberPlan,
    enrollMemberProgram,
    submitMemberCoachRating,
    markAllMemberNotificationsRead,
    markMemberNotificationRead,
} from "../../services/memberApi";
import "../../styles/member.css";

const labels = {
    en: {
        overview: "Overview",
        dashboard: "Dashboard",
        courtSearch: "Find a court",
        ratings: "Coach ratings",
        bookings: "My bookings",
        upcomingBookings: "Upcoming bookings",
        cancelledBookings: "Cancelled bookings",
        noCancelledBookings: "No cancelled bookings.",
        wallet: "Wallet",
        membership: "Membership",
        training: "Training",
        teams: "Teams",
        tournaments: "Tournaments",
        welcome: "Your club at a glance",
        upcoming: "Your next games",
        viewBookings: "View all bookings",
        balance: "Wallet balance",
        activePlan: "Active membership",
        noActivePlan: "No active plan",
        discount: "court booking discount",
        trainingTitle: "Training for you",
        notifications: "Notifications",
        notificationsSub: "Booking, membership, and training updates.",
        markAllRead: "Mark all as read",
        markRead: "Mark as read",
        unread: "New",
        noNotifications: "You’re all caught up.",
        book: "Find a court",
        browse: "Browse programs",
        noBookings: "No upcoming bookings yet.",
        signOut: "Log out",
        member: "Member",
        mock: "Preview data",
        overviewSub: "Everything you need for your next game.",
        bookingsSub: "Your upcoming court reservations.",
        walletSub: "Your ClubHub wallet activity.",
        membershipSub: "Your current membership benefits.",
        trainingSub: "Programs picked for your interests.",
        searchSub: "Choose a sport, date, court and available time.",
        allSports: "All sports",
        date: "Play date",
        court: "Court",
        chooseCourt: "Choose a court",
        time: "Available start time",
        duration: "Booking duration",
        hours: "hours",
        chooseTime: "Choose a time",
        hourlyPrice: "Hourly rate",
        bookingSubtotal: "Booking subtotal",
        discountApplied: "Membership discount",
        finalPrice: "You will pay",
        confirmBooking: "Confirm booking",
        noCourts: "No courts match those filters.",
        topUp: "Add money",
        topUpAmount: "Amount to add (EGP)",
        topUpAction: "Add to wallet",
        topUpHint: "Enter an amount between EGP 50.00 and EGP 10,000.00.",
        activity: "Recent wallet activity",
        showMore: "Show more",
        showLess: "Show less",
        membershipPlans: "Choose your membership",
        buyPlan: "Buy membership",
        activeBadge: "Active",
        expires: "Valid until",
        planDuration: "months",
        enroll: "Enroll",
        enrolled: "Enrolled",
        full: "Full",
        enrolledProgramsTitle: "Your enrolled programs",
        availableProgramsTitle: "Programs you can join",
        nextSessionLabel: "Next session",
        programsEmpty: "You are all caught up. Check back for new programs.",
        cancelBooking: "Cancel booking",
        cancelBookingTitle: "Cancel this booking?",
        cancelBookingPrompt: "You will receive a full refund of",
        confirmCancellation: "Confirm cancellation",
        keepBooking: "Keep booking",
        cancelledStatus: "Cancelled",
        refundReceived: "Refund received",
        cancellationSuccess:
            "Booking cancelled. The amount paid was returned to your wallet.",
        spotsLeft: "spots left",
        rateCoach: "Rate this coach",
        rating: "Your rating",
        comment: "Your feedback",
        commentHint: "Share a few details about your experience.",
        submitRating: "Submit rating",
        editRating: "Edit rating",
        saveRating: "Save changes",
        cancelEdit: "Cancel",
        alreadyRated: "You have rated this coach.",
        oneActivePlan: "You can only have one active membership at a time.",
        insufficientFunds:
            "Your wallet balance is too low. Add money to continue.",
        selectRequired: "Choose a court and time before confirming.",
        bookingConflict:
            "That time has just been booked. Please choose another slot.",
        invalidTopUp: "Enter a valid amount between EGP 50 and EGP 10,000.",
        commentRequired: "Please add a short comment (at least 5 characters).",
        bookingSuccess:
            "Your court is booked. The amount paid was deducted from your wallet.",
        topUpSuccess: "Money was added to your wallet.",
        membershipSuccess:
            "Your membership is active. Its discount will apply to future bookings.",
        enrollmentSuccess: "You are enrolled in the training program.",
        ratingSuccess: "Thanks for sharing your coach feedback.",
        ratingUpdated: "Your coach rating has been updated.",
    },
    ar: {
        noActivePlan: "لا توجد عضوية نشطة",
        courtSearch: "ابحث عن ملعب",
        ratings: "تقييم المدربين",
        searchSub: "اختر الرياضة والتاريخ والملعب والوقت المتاح.",
        allSports: "كل الرياضات",
        date: "تاريخ اللعب",
        court: "الملعب",
        chooseCourt: "اختر ملعباً",
        time: "وقت البداية المتاح",
        duration: "مدة الحجز",
        hours: "ساعات",
        chooseTime: "اختر وقتاً",
        hourlyPrice: "السعر للساعة",
        bookingSubtotal: "إجمالي الحجز",
        discountApplied: "خصم العضوية",
        finalPrice: "المبلغ النهائي",
        confirmBooking: "تأكيد الحجز",
        noCourts: "لا توجد ملاعب تطابق البحث.",
        topUp: "إضافة رصيد",
        topUpAmount: "المبلغ المراد إضافته (جنيه)",
        topUpAction: "إضافة إلى المحفظة",
        topUpHint: "أدخل مبلغاً من 50 إلى 10,000 جنيه.",
        activity: "أحدث حركات المحفظة",
        showMore: "عرض المزيد",
        showLess: "عرض أقل",
        membershipPlans: "اختر عضويتك",
        buyPlan: "شراء العضوية",
        activeBadge: "نشطة",
        expires: "صالحة حتى",
        planDuration: "أشهر",
        enroll: "اشترك",
        enrolled: "مسجل",
        full: "مكتمل العدد",
        enrolledProgramsTitle: "البرامج التي اشتركت فيها",
        availableProgramsTitle: "برامج يمكنك الانضمام إليها",
        nextSessionLabel: "الجلسة القادمة",
        programsEmpty: "لا توجد برامج جديدة حالياً. تحقق لاحقاً.",
        cancelBooking: "إلغاء الحجز",
        cancelBookingTitle: "هل تريد إلغاء هذا الحجز؟",
        cancelBookingPrompt: "سيتم إرجاع 50٪ من المبلغ المدفوع إلى محفظتك:",
        confirmCancellation: "تأكيد الإلغاء",
        keepBooking: "الاحتفاظ بالحجز",
        cancelledStatus: "ملغي",
        refundReceived: "تم استرداد المبلغ",
        cancellationSuccess:
            "تم إلغاء الحجز وإرجاع نصف المبلغ المدفوع إلى محفظتك.",
        spotsLeft: "أماكن متبقية",
        rateCoach: "قيّم هذا المدرب",
        rating: "تقييمك",
        comment: "تعليقك",
        commentHint: "شاركنا بعض التفاصيل عن تجربتك.",
        submitRating: "إرسال التقييم",
        editRating: "تعديل التقييم",
        saveRating: "حفظ التغييرات",
        cancelEdit: "إلغاء",
        alreadyRated: "لقد قيّمت هذا المدرب.",
        oneActivePlan: "يمكنك امتلاك عضوية نشطة واحدة فقط.",
        insufficientFunds: "رصيد محفظتك غير كافٍ. أضف رصيداً للمتابعة.",
        selectRequired: "اختر الملعب والوقت قبل التأكيد.",
        bookingConflict: "تم حجز هذا الوقت. اختر موعداً آخر.",
        invalidTopUp: "أدخل مبلغاً صحيحاً من 50 إلى 10,000 جنيه.",
        commentRequired: "أضف تعليقاً قصيراً (5 أحرف على الأقل).",
        bookingSuccess: "تم حجز الملعب وخصم المبلغ من المحفظة.",
        topUpSuccess: "تمت إضافة المبلغ إلى محفظتك.",
        membershipSuccess: "تم تفعيل عضويتك وسيطبق خصمها على حجوزاتك.",
        enrollmentSuccess: "تم تسجيلك في البرنامج التدريبي.",
        ratingSuccess: "شكراً لمشاركة رأيك عن المدرب.",
        ratingUpdated: "تم تحديث تقييمك للمدرب.",
        dashboard: "لوحة التحكم",
        overview: "نظرة عامة",
        bookings: "حجوزاتي",
        upcomingBookings: "الحجوزات القادمة",
        cancelledBookings: "الحجوزات الملغاة",
        noCancelledBookings: "لا توجد حجوزات ملغاة.",
        wallet: "المحفظة",
        membership: "العضوية",
        training: "التدريب",
        teams: "الفرق",
        tournaments: "البطولات",
        welcome: "جاهز لماتشك الجاي ",
        upcoming: "مبارياتك القادمة",
        viewBookings: "عرض الحجوزات",
        balance: "رصيد المحفظة",
        activePlan: "العضوية النشطة",
        discount: "خصم على حجز الملاعب",
        trainingTitle: "برامج تدريبية لك",
        notifications: "الإشعارات",
        notificationsSub: "تحديثات حجوزاتك وعضويتك وبرامجك التدريبية.",
        markAllRead: "تحديد الكل كمقروء",
        markRead: "تحديد كمقروء",
        unread: "جديد",
        noNotifications: "لا توجد إشعارات جديدة.",
        book: "ابحث عن ملعب",
        browse: "تصفح البرامج",
        noBookings: "لا توجد حجوزات قادمة.",
        signOut: "تسجيل الخروج",
        member: "عضو",
        mock: "بيانات تجريبية",
        overviewSub: "كل ما تحتاجه لمباراتك القادمة.",
        bookingsSub: "حجوزات الملاعب القادمة.",
        walletSub: "حركة محفظة ClubHub.",
        membershipSub: "مزايا عضويتك الحالية.",
        trainingSub: "برامج تناسب اهتماماتك.",
    },
};

const money = (amount) =>
    `EGP ${Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const dateLabel = (value, lang) =>
    new Date(`${value}T12:00:00`).toLocaleDateString(
        lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB",
        { weekday: "short", day: "numeric", month: "short" },
    );

const emptyMemberState = {
    walletBalance: 0,
    activeMembership: null,
    membershipPlans: [],
    courts: [],
    upcomingBookings: [],
    trainingPrograms: [],
    enrolledPrograms: [],
    rateableCoaches: [],
    ratings: [],
    transactions: [],
    notifications: [],
};

const localDateValue = () => {
    const date = new Date();
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 10);
};

const minutesForTime = (time) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
};

const formatTime = (time) => {
    const [hours, minutes] = time.split(":").map(Number);
    return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
    });
};

const timePickerParts = (time) => {
    const hour24 = Number(time.split(":")[0]);
    return {
        hour: String(hour24 % 12 || 12).padStart(2, "0"),
        period: hour24 < 12 ? "AM" : "PM",
    };
};

const timeFromPickerParts = (hour, period) => {
    const hour12 = Number(hour) % 12;
    const hour24 = hour12 + (period === "PM" ? 12 : 0);
    return `${String(hour24).padStart(2, "0")}:00`;
};

const timeForMinutes = (minutes) =>
    `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

const allDaySlots = Array.from({ length: 24 }, (_, hour) =>
    `${String(hour).padStart(2, "0")}:00`,
);

const prependMemberNotification = (current, notification) => [
    {
        id: `notice-${Date.now()}-${current.notifications?.length || 0}`,
        ...notification,
        unread: true,
    },
    ...(current.notifications || []),
];

const canBookDuration = (court, date, startTime, durationHours, bookings) => {
    const startDateTime = new Date(`${date}T${startTime}:00`);
    const endDateTime = new Date(
        startDateTime.getTime() + durationHours * 60 * 60 * 1000,
    );
    if (startDateTime < new Date()) return false;

    return !bookings.some((booking) => {
        if (booking.status === "cancelled") return false;
        if (
            booking.courtId !== court.id &&
            booking.courtName !== court.name
        )
            return false;
        const bookingStart = new Date(
            `${booking.date}T${booking.startTime}:00`,
        );
        const bookingDuration = Number(booking.durationHours) || 1;
        const bookingEnd = new Date(
            bookingStart.getTime() + bookingDuration * 60 * 60 * 1000,
        );
        return startDateTime < bookingEnd && endDateTime > bookingStart;
    });
};

function Icon({ name }) {
    const paths = {
        overview: (
            <>
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="3" y="14" width="7" height="7" rx="1.5" />
                <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </>
        ),
        bookings: (
            <>
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M16 3v4M8 3v4M3 11h18" />
            </>
        ),
        wallet: (
            <>
                <path d="M20 8V5a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h14v12H6a3 3 0 0 1-3-3V6" />
                <path d="M16 14h.01" />
            </>
        ),
        membership: (
            <>
                <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
            </>
        ),
        training: (
            <>
                <path d="M3 10v4M7 7v10M17 7v10M21 10v4M7 12h10" />
            </>
        ),
        courtSearch: (
            <>
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 5 5M8 8l5.5 5.5M13.5 8 8 13.5" />
            </>
        ),
        ratings: (
            <>
                <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
            </>
        ),
        teams: (
            <>
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            </>
        ),
        tournaments: (
            <>
                <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                <path d="M4 22h16" />
                <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
            </>
        ),
        notifications: (
            <>
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                <path d="M10 21h4" />
            </>
        ),
    };
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {paths[name]}
        </svg>
    );
}

function BookingRow({
    booking,
    lang,
    onCancel,
    cancelLabel,
    cancelledLabel,
    refundLabel,
}) {
    return (
        <article className="member-booking-row">
            <div className="member-booking-date">
                <strong>
                    {new Date(`${booking.date}T12:00:00`).toLocaleDateString(
                        lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB",
                        { day: "2-digit" },
                    )}
                </strong>
                <span>
                    {new Date(`${booking.date}T12:00:00`).toLocaleDateString(
                        lang === "ar" ? "ar-EG" : "en-GB",
                        { month: "short" },
                    )}
                </span>
            </div>
            <div className="member-booking-info">
                <strong>{booking.courtName}</strong>
                <span>
                    {booking.sportName} · {formatTime(booking.startTime)}–
                    {formatTime(booking.endTime)}{" "}
                    ({booking.durationHours || 1}h)
                </span>
            </div>
            <div className="member-booking-payment">
                <span className="member-booking-payment-text">
                    <strong>{money(booking.amountPaid)}</strong>
                    <small
                        className={
                            booking.status === "cancelled"
                                ? "member-booking-cancelled"
                                : ""
                        }
                    >
                        {booking.status === "cancelled"
                            ? `${cancelledLabel} · ${refundLabel}: ${money(booking.refundAmount || 0)}`
                            : lang === "ar"
                              ? "مدفوع"
                              : "Paid"}
                    </small>
                </span>
                {booking.status === "confirmed" && onCancel && (
                    <button
                        type="button"
                        className="member-cancel-booking"
                        onClick={onCancel}
                        aria-label={cancelLabel}
                        title={cancelLabel}
                    >
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            aria-hidden="true"
                        >
                            <path d="m6 6 12 12M18 6 6 18" />
                        </svg>
                    </button>
                )}
            </div>
        </article>
    );
}

function FeedbackMessage({ feedback, onClose, lang }) {
    if (!feedback) return null;
    return (
        <div
            className={`member-feedback member-feedback--${feedback.type}`}
            role={feedback.type === "error" ? "alert" : "status"}
        >
            <span>{feedback.text}</span>
            <button
                type="button"
                onClick={onClose}
                aria-label={lang === "ar" ? "إغلاق الرسالة" : "Close message"}
            >
                {"\u00D7"}
            </button>
        </div>
    );
}

export default function MemberDashboard({
    user,
    onLogout,
    lang,
    onToggleLang,
    darkMode,
    onToggleDark,
}) {
    const [section, setSection] = useState("overview");
    const [menuOpen, setMenuOpen] = useState(false);
    const [memberData, setMemberData] = useState(emptyMemberState);
    const [initialLoading, setInitialLoading] = useState(true);
    const [availableSlots, setAvailableSlots] = useState([]);
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [busyAction, setBusyAction] = useState(false);
    const [pendingConfirm, setPendingConfirm] = useState(null);
    const [showAllTransactions, setShowAllTransactions] = useState(false);
    const [showUpcomingBookings, setShowUpcomingBookings] = useState(true);
    const [showCancelledBookings, setShowCancelledBookings] = useState(true);
    const [sportFilter, setSportFilter] = useState("All sports");
    const [selectedCourtId, setSelectedCourtId] = useState("");
    const [selectedTime, setSelectedTime] = useState("");
    const [timeMenuOpen, setTimeMenuOpen] = useState(false);
    const [pickerHour, setPickerHour] = useState("12");
    const [pickerPeriod, setPickerPeriod] = useState("AM");
    const [durationHours, setDurationHours] = useState("1");
    const [bookingDate, setBookingDate] = useState(localDateValue);
    const [topUpAmount, setTopUpAmount] = useState("");
    const [ratingValues, setRatingValues] = useState({});
    const [editingRatingCoachId, setEditingRatingCoachId] = useState(null);
    const [feedback, setFeedback] = useState(null);
    const [bookingToCancel, setBookingToCancel] = useState(null);
    const data = memberData;
    const upcomingBookings = data.upcomingBookings.filter(
        (booking) => booking.status !== "cancelled",
    );
    const cancelledBookings = data.upcomingBookings.filter(
        (booking) => booking.status === "cancelled",
    );
    const visibleTransactions = showAllTransactions
        ? data.transactions
        : data.transactions.slice(0, 5);
    const t = labels[lang] || labels.en;
    const isRtl = lang === "ar";
    const displayName = user?.name || "ClubHub Member";
    const firstName = displayName.trim().split(/\s+/)[0];
    const nav = [
        "overview",
        "courtSearch",
        "bookings",
        "wallet",
        "membership",
        "training",
        "tournaments",
        "ratings",
        "notifications",
    ];
    const say = (en, ar) => (lang === "ar" ? ar : en);
    const sectionSubtitle = {
        overview: t.overviewSub,
        courtSearch: t.searchSub,
        bookings: t.bookingsSub,
        wallet: t.walletSub,
        membership: t.membershipSub,
        training: t.trainingSub,
        tournaments: say(
            "Explore tournaments, build your tournament team, and follow match schedules.",
            "استكشف البطولات وأنشئ فريقك الخاص بالبطولة وتابع جداول المباريات.",
        ),
        ratings: say(
            "Rate the coaches who helped you improve.",
            "قيّم المدربين الذين ساعدوك على التطور.",
        ),
        notifications: t.notificationsSub,
    }[section];

    const unreadNotificationCount = (data.notifications || []).filter(
        (notification) => notification.unread,
    ).length;

    const showFeedback = (type, text) => setFeedback({ type, text });

    const refreshDashboard = useCallback(async () => {
        try {
            const dashboard = await fetchMemberDashboard();
            if (dashboard) {
                setMemberData({ ...emptyMemberState, ...dashboard });
            }
        } catch (err) {
            console.error("Failed to load member dashboard:", err);
            showFeedback("error", err.message || "Failed to load dashboard data.");
        }
    }, []);

    useEffect(() => {
        let active = true;
        refreshDashboard().finally(() => {
            if (active) setInitialLoading(false);
        });
        return () => {
            active = false;
        };
    }, [refreshDashboard]);

    useEffect(() => {
        if (section !== "notifications") return undefined;
        void refreshDashboard();
        const refreshWhenVisible = () => {
            if (document.visibilityState === "visible") void refreshDashboard();
        };
        const timer = window.setInterval(refreshWhenVisible, 15000);
        window.addEventListener("focus", refreshWhenVisible);
        document.addEventListener("visibilitychange", refreshWhenVisible);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener("focus", refreshWhenVisible);
            document.removeEventListener("visibilitychange", refreshWhenVisible);
        };
    }, [section, refreshDashboard]);

    useEffect(() => {
        if (section !== "notifications") return undefined;
        void refreshDashboard();
        const refreshWhenVisible = () => {
            if (document.visibilityState === "visible") void refreshDashboard();
        };
        const timer = window.setInterval(refreshWhenVisible, 15000);
        window.addEventListener("focus", refreshWhenVisible);
        document.addEventListener("visibilitychange", refreshWhenVisible);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener("focus", refreshWhenVisible);
            document.removeEventListener("visibilitychange", refreshWhenVisible);
        };
    }, [section, refreshDashboard]);

    useEffect(() => {
        if (!feedback) return;
        const timer = setTimeout(() => {
            setFeedback(null);
        }, 10000);
        return () => clearTimeout(timer);
    }, [feedback]);

    useEffect(() => {
        if (!selectedCourtId || !bookingDate) {
            setAvailableSlots([]);
            return;
        }
        let cancelled = false;
        setLoadingSlots(true);
        fetchMemberCourtSlots({
            courtId: selectedCourtId,
            date: bookingDate,
            duration: Number(durationHours) || 1,
        })
            .then((slots) => {
                if (!cancelled) setAvailableSlots(slots);
            })
            .catch(() => {
                if (!cancelled) setAvailableSlots([]);
            })
            .finally(() => {
                if (!cancelled) setLoadingSlots(false);
            });
        return () => {
            cancelled = true;
        };
    }, [selectedCourtId, bookingDate, durationHours, memberData.upcomingBookings.length]);

    const cancelBooking = async (booking) => {
        if (booking.status !== "confirmed" || busyAction) return;
        setBusyAction(true);
        try {
            await cancelMemberBooking(booking.id);
            setBookingToCancel(null);
            await refreshDashboard();
            showFeedback("success", t.cancellationSuccess);
        } catch (err) {
            showFeedback("error", err.message || "Failed to cancel booking.");
        } finally {
            setBusyAction(false);
        }
    };
    const activeMembership = data.activeMembership;
    const enrolledPrograms = data.trainingPrograms.filter((program) =>
        data.enrolledPrograms.includes(program.id),
    );
    const availablePrograms = data.trainingPrograms.filter(
        (program) => !data.enrolledPrograms.includes(program.id),
    );
    const selectedCourt = data.courts.find(
        (court) => String(court.id) === String(selectedCourtId),
    );
    const filteredCourts = data.courts.filter(
        (court) =>
            sportFilter === "All sports" || court.sportName === sportFilter,
    );
    const durationSlots = selectedCourt ? availableSlots : [];
    const availablePickerHours = [
        ...new Set(durationSlots.map((slot) => timePickerParts(slot).hour)),
    ].sort((first, second) => Number(first) - Number(second));
    const displayedSelectedTime = durationSlots.includes(selectedTime)
        ? selectedTime
        : "";
    const discountPercent =
        activeMembership && activeMembership.expiresOn >= localDateValue()
            ? activeMembership.discountPercent
            : 0;
    const bookingBasePrice =
        (selectedCourt?.pricePerHour || 0) * Number(durationHours);
    const bookingFinalPrice = bookingBasePrice * (1 - discountPercent / 100);

    const handleBooking = (event) => {
        event.preventDefault();
        if (!selectedCourt || !selectedTime)
            return showFeedback("error", t.selectRequired);
        if (!durationSlots.includes(selectedTime))
            return showFeedback("error", t.bookingConflict);
        if (data.walletBalance < bookingFinalPrice)
            return showFeedback("error", t.insufficientFunds);
        if (busyAction) return;

        const targetCourt = selectedCourt;
        const targetDate = bookingDate;
        const targetTime = selectedTime;
        const targetDuration = Number(durationHours);
        const targetPrice = bookingFinalPrice;

        setPendingConfirm({
            title: say("Confirm court booking?", "تأكيد حجز الملعب؟"),
            subtitle: `${targetCourt.name} · ${dateLabel(targetDate, lang)} · ${formatTime(targetTime)} (${targetDuration}h)`,
            amountLabel: say("Amount to pay from wallet", "المبلغ المطلوب دفعه من المحفظة"),
            amount: targetPrice,
            confirmLabel: say("Confirm & Pay", "تأكيد والدفع"),
            onConfirm: async () => {
                setBusyAction(true);
                try {
                    await createMemberBooking({
                        courtId: targetCourt.id,
                        playDate: targetDate,
                        startTime: targetTime,
                        duration: targetDuration * 60,
                    });
                    setSelectedTime("");
                    await refreshDashboard();
                    setPendingConfirm(null);
                    showFeedback("success", t.bookingSuccess);
                } catch (err) {
                    setPendingConfirm(null);
                    if (err.code === "SLOT_ALREADY_BOOKED" || err.code === "SLOT_ALREADY_HELD" || err.code === "COURT_UNDER_MAINTENANCE") {
                        showFeedback("error", t.bookingConflict);
                    } else if (err.code === "INSUFFICIENT_WALLET_BALANCE") {
                        showFeedback("error", t.insufficientFunds);
                    } else {
                        showFeedback("error", err.message || "Booking failed.");
                    }
                } finally {
                    setBusyAction(false);
                }
            },
        });
    };

    const handleTopUp = async (event) => {
        event.preventDefault();
        const amount = Number(topUpAmount);
        if (!Number.isFinite(amount) || amount < 50 || amount > 10000)
            return showFeedback("error", t.invalidTopUp);
        if (busyAction) return;

        setBusyAction(true);
        try {
            await topUpMemberWallet(amount);
            setTopUpAmount("");
            await refreshDashboard();
            showFeedback("success", t.topUpSuccess);
        } catch (err) {
            showFeedback("error", err.message || "Top-up failed.");
        } finally {
            setBusyAction(false);
        }
    };

    const buyMembership = (plan) => {
        if (activeMembership && activeMembership.expiresOn >= localDateValue())
            return showFeedback("error", t.oneActivePlan);
        if (data.walletBalance < plan.price)
            return showFeedback("error", t.insufficientFunds);
        if (busyAction) return;

        setPendingConfirm({
            title: say("Confirm membership purchase?", "تأكيد شراء العضوية؟"),
            subtitle: `${plan.name} · ${plan.durationMonths} ${t.planDuration} (${plan.discountPercent}% ${t.discount})`,
            amountLabel: say("Amount to pay from wallet", "المبلغ المطلوب دفعه من المحفظة"),
            amount: plan.price,
            confirmLabel: say("Confirm & Pay", "تأكيد والدفع"),
            onConfirm: async () => {
                setBusyAction(true);
                try {
                    await subscribeMemberPlan(plan.id);
                    await refreshDashboard();
                    setPendingConfirm(null);
                    showFeedback("success", t.membershipSuccess);
                } catch (err) {
                    setPendingConfirm(null);
                    if (err.code === "ACTIVE_MEMBERSHIP_ALREADY_EXISTS") {
                        showFeedback("error", t.oneActivePlan);
                    } else if (err.code === "INSUFFICIENT_WALLET_BALANCE") {
                        showFeedback("error", t.insufficientFunds);
                    } else {
                        showFeedback("error", err.message || "Subscription failed.");
                    }
                } finally {
                    setBusyAction(false);
                }
            },
        });
    };

    const enrollProgram = (program) => {
        if (data.enrolledPrograms.includes(program.id)) return;
        if (program.enrolled >= program.capacity) return;
        if (data.walletBalance < program.price)
            return showFeedback("error", t.insufficientFunds);
        if (busyAction) return;

        setPendingConfirm({
            title: say("Confirm program enrollment?", "تأكيد التسجيل في البرنامج؟"),
            subtitle: `${program.name} · ${say("Coach", "المدرب")} ${program.coachName}`,
            amountLabel: say("Amount to pay from wallet", "المبلغ المطلوب دفعه من المحفظة"),
            amount: program.price,
            confirmLabel: say("Confirm & Pay", "تأكيد والدفع"),
            onConfirm: async () => {
                setBusyAction(true);
                try {
                    await enrollMemberProgram(program.id);
                    await refreshDashboard();
                    setPendingConfirm(null);
                    showFeedback("success", t.enrollmentSuccess);
                } catch (err) {
                    setPendingConfirm(null);
                    showFeedback("error", err.message || "Enrollment failed.");
                } finally {
                    setBusyAction(false);
                }
            },
        });
    };

    const submitRating = async (event, coach) => {
        event.preventDefault();
        const value = ratingValues[coach.id] || { score: "5", comment: "" };
        if (String(value.comment).trim().length < 5)
            return showFeedback("error", t.commentRequired);
        if (busyAction) return;

        const existing = data.ratings.find(
            (rating) => rating.coachId === coach.id,
        );
        setBusyAction(true);
        try {
            await submitMemberCoachRating({
                coachId: coach.id,
                score: Number(value.score),
                comment: value.comment.trim(),
            });
            setEditingRatingCoachId(null);
            await refreshDashboard();
            showFeedback("success", existing ? t.ratingUpdated : t.ratingSuccess);
        } catch (err) {
            showFeedback("error", err.message || "Rating submission failed.");
        } finally {
            setBusyAction(false);
        }
    };

    const renderProgramCard = (program, isEnrolled = false) => {
        const isFull = program.enrolled >= program.capacity;
        const sessionDate = new Date(program.nextSession).toLocaleString(
            lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB",
            {
                weekday: "short",
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
            },
        );
        return (
            <article
                className={`member-program-card ${isEnrolled ? "member-program-card--enrolled" : ""}`}
                key={program.id}
            >
                <span className="member-program-sport">
                    {program.sportName}
                </span>
                <h3>{program.name}</h3>
                <p>
                    {say("Coach", "المدرب")} · {program.coachName}
                </p>
                <div className="member-program-next">
                    <small>
                        {isEnrolled
                            ? t.nextSessionLabel
                            : say("Next session", "الجلسة القادمة")}
                    </small>
                    <span>{sessionDate}</span>
                </div>
                {isEnrolled ? (
                    <div className="member-enrolled-status">
                        <span className="member-enrolled-check">✓</span>
                        <strong>{t.enrolled}</strong>
                        <span>
                            {money(program.price)} · {say("Paid", "مدفوع")}
                        </span>
                    </div>
                ) : (
                    <div className="member-program-action">
                        <div>
                            <strong>{money(program.price)}</strong>
                            <small>
                                {Math.max(
                                    0,
                                    program.capacity - program.enrolled,
                                )}{" "}
                                {t.spotsLeft}
                            </small>
                        </div>
                        <button
                            className="member-button member-button--primary"
                            disabled={isFull}
                            onClick={() => enrollProgram(program)}
                        >
                            {isFull ? t.full : t.enroll}
                        </button>
                    </div>
                )}
            </article>
        );
    };

    const renderContent = () => {
        if (section === "tournaments") {
            return <MemberTeamsTournaments mode="tournaments" lang={lang} onDataChanged={refreshDashboard} />;
        }
        if (section === "notifications")
            return (
                <section className="member-panel member-feature-panel">
                    <div className="member-panel-heading">
                        <div>
                            <h2>{t.notifications}</h2>
                            <p>{t.notificationsSub}</p>
                        </div>
                        <button
                            type="button"
                            className="member-text-button member-mark-all-read"
                            disabled={unreadNotificationCount === 0}
                            onClick={async () => {
                                try {
                                    await markAllMemberNotificationsRead();
                                    setMemberData((current) => ({
                                        ...current,
                                        notifications: (current.notifications || []).map(
                                            (notification) => ({
                                                ...notification,
                                                unread: false,
                                            }),
                                        ),
                                    }));
                                } catch (err) {
                                    showFeedback("error", err.message);
                                }
                            }}
                        >
                            {t.markAllRead}
                        </button>
                    </div>
                    <div className="member-notification-list">
                        {(data.notifications || []).length ? (
                            data.notifications.map((notification) => (
                                <article
                                    className={`member-notification-card ${notification.unread ? "member-notification-card--unread" : ""}`}
                                    key={notification.id}
                                >
                                    <span className="member-notification-symbol">
                                        <Icon name="notifications" />
                                    </span>
                                    <div className="member-notification-copy">
                                        <div>
                                            <h3>
                                                {lang === "ar"
                                                    ? notification.titleAr || notification.title
                                                    : notification.title}
                                            </h3>
                                            {notification.unread && (
                                                <span className="member-notification-new">
                                                    {t.unread}
                                                </span>
                                            )}
                                        </div>
                                        <p>
                                            {lang === "ar"
                                                ? notification.detailAr || notification.detail
                                                : notification.detail}
                                        </p>
                                    </div>
                                    {notification.unread && (
                                        <button
                                            type="button"
                                            className="member-text-button member-notification-read-action"
                                            onClick={async () => {
                                                try {
                                                    await markMemberNotificationRead(notification.rawId || notification.id);
                                                    setMemberData((current) => ({
                                                        ...current,
                                                        notifications: (current.notifications || []).map(
                                                            (item) =>
                                                                item.id === notification.id
                                                                    ? { ...item, unread: false }
                                                                    : item,
                                                        ),
                                                    }));
                                                } catch (err) {
                                                    showFeedback("error", err.message);
                                                }
                                            }}
                                        >
                                            {t.markRead}
                                        </button>
                                    )}
                                </article>
                            ))
                        ) : (
                            <p className="member-empty">{t.noNotifications}</p>
                        )}
                    </div>
                </section>
            );
        if (section === "courtSearch")
            return (
                <section className="member-panel member-feature-panel">
                    <div className="member-panel-heading">
                        <div>
                            <h2>{t.courtSearch}</h2>
                            <p>{t.searchSub}</p>
                        </div>
                    </div>
                    <form
                        className="member-feature-form"
                        onSubmit={handleBooking}
                    >
                        <label>
                            {t.allSports}
                            <select
                                value={sportFilter}
                                onChange={(event) => {
                                    setSportFilter(event.target.value);
                                    setSelectedCourtId("");
                                    setSelectedTime("");
                                }}
                            >
                                <option value="All sports">
                                    {t.allSports}
                                </option>
                                {[
                                    ...new Set(
                                        data.courts.map(
                                            (court) => court.sportName,
                                        ),
                                    ),
                                ].map((sport) => (
                                    <option key={sport}>{sport}</option>
                                ))}
                            </select>
                        </label>
                        <label>
                            {t.date}
                            <input
                                type="date"
                                min={localDateValue()}
                                value={bookingDate}
                                onChange={(event) => {
                                    setBookingDate(event.target.value);
                                    setSelectedTime("");
                                }}
                                required
                            />
                        </label>
                        <label>
                            {t.court}
                            <select
                                value={selectedCourtId}
                                onChange={(event) => {
                                    setSelectedCourtId(event.target.value);
                                    setSelectedTime("");
                                }}
                                required
                            >
                                <option value="">{t.chooseCourt}</option>
                                {filteredCourts.map((court) => (
                                    <option value={court.id} key={court.id}>
                                        {court.name} · {court.location}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label>
                            {t.duration}
                            <select
                                value={durationHours}
                                onChange={(event) => {
                                    setDurationHours(event.target.value);
                                    setSelectedTime("");
                                }}
                                disabled={!selectedCourt}
                            >
                                {[1, 2, 3, 4].map((hours) => (
                                    <option key={hours} value={hours}>
                                        {hours} {t.hours}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label>
                            {t.time}
                            <div
                                className="member-time-picker"
                                onBlur={(event) => {
                                    if (
                                        !event.currentTarget.contains(
                                            event.relatedTarget,
                                        )
                                    )
                                        setTimeMenuOpen(false);
                                }}
                            >
                                <button
                                    type="button"
                                    className="member-time-picker-trigger"
                                    aria-haspopup="listbox"
                                    aria-expanded={timeMenuOpen}
                                    aria-label={t.time}
                                    disabled={!selectedCourt}
                                    onClick={() => {
                                        if (!timeMenuOpen) {
                                            const initialTime = durationSlots.includes(
                                                selectedTime,
                                            )
                                                ? selectedTime
                                                : durationSlots[0] || "";
                                            setSelectedTime(initialTime);
                                            if (initialTime) {
                                                const parts = timePickerParts(initialTime);
                                                setPickerHour(parts.hour);
                                                setPickerPeriod(parts.period);
                                            } else {
                                                setPickerHour("");
                                                setPickerPeriod("");
                                            }
                                        }
                                        setTimeMenuOpen((open) => !open);
                                    }}
                                    onKeyDown={(event) => {
                                        if (event.key === "Escape")
                                            setTimeMenuOpen(false);
                                    }}
                                >
                                    <span>
                                        {displayedSelectedTime
                                            ? formatTime(displayedSelectedTime)
                                            : t.chooseTime}
                                    </span>
                                    <span aria-hidden="true">⌄</span>
                                </button>
                                {timeMenuOpen && selectedCourt && (
                                    <div
                                        className="member-time-picker-options"
                                        role="group"
                                        aria-label={t.time}
                                    >
                                        <div className="member-time-picker-column member-time-picker-column--hours" role="listbox" aria-label={t.time}>
                                            {availablePickerHours.map((hour) => (
                                                    <button
                                                        type="button"
                                                        role="option"
                                                        aria-selected={pickerHour === hour}
                                                        className="member-time-picker-option"
                                                        key={hour}
                                                        onClick={() => {
                                                            setPickerHour(hour);
                                                            const candidate = timeFromPickerParts(hour, pickerPeriod);
                                                            if (durationSlots.includes(candidate)) setSelectedTime(candidate);
                                                            else {
                                                                const otherPeriod = pickerPeriod === "AM" ? "PM" : "AM";
                                                                const otherCandidate = timeFromPickerParts(hour, otherPeriod);
                                                                setPickerPeriod(otherPeriod);
                                                                setSelectedTime(otherCandidate);
                                                            }
                                                        }}
                                                    >
                                                        {hour}
                                                    </button>
                                                ))}
                                        </div>
                                        <div className="member-time-picker-column member-time-picker-column--period" role="listbox" aria-label="AM or PM">
                                            {["AM", "PM"]
                                                .filter((period) =>
                                                    durationSlots.includes(
                                                        timeFromPickerParts(pickerHour, period),
                                                    ),
                                                )
                                                .map((period) => {
                                                    const candidate = timeFromPickerParts(pickerHour, period);
                                                    return (
                                                    <button
                                                        type="button"
                                                        role="option"
                                                        aria-selected={pickerPeriod === period}
                                                        className="member-time-picker-option"
                                                        key={period}
                                                        disabled={!durationSlots.includes(candidate)}
                                                        onClick={() => {
                                                            setPickerPeriod(period);
                                                            setSelectedTime(candidate);
                                                        }}
                                                    >
                                                        {period}
                                                    </button>
                                                    );
                                                })}
                                        </div>
                                        {durationSlots.length === 0 && (
                                            <p className="member-empty">
                                                {t.bookingConflict}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </label>
                        {filteredCourts.length === 0 && (
                            <p className="member-empty">{t.noCourts}</p>
                        )}
                        {selectedCourt && (
                            <div className="member-price-summary">
                                <div>
                                    <span>
                                        {t.hourlyPrice} - {durationHours}{" "}
                                        {t.hours}
                                    </span>
                                    <strong>
                                        {money(selectedCourt.pricePerHour)}
                                    </strong>
                                </div>
                                <div>
                                    <span>{t.bookingSubtotal}</span>
                                    <strong>{money(bookingBasePrice)}</strong>
                                </div>
                                {discountPercent > 0 && (
                                    <div>
                                        <span>
                                            {t.discountApplied} (
                                            {discountPercent}%)
                                        </span>
                                        <strong>
                                            −
                                            {money(
                                                bookingBasePrice -
                                                    bookingFinalPrice,
                                            )}
                                        </strong>
                                    </div>
                                )}
                                <div className="member-final-price">
                                    <span>
                                        {t.finalPrice} ({durationHours}h)
                                    </span>
                                    <strong>{money(bookingFinalPrice)}</strong>
                                </div>
                            </div>
                        )}
                        <FeedbackMessage
                            feedback={feedback}
                            onClose={() => setFeedback(null)}
                            lang={lang}
                        />
                        <button
                            className="member-button member-button--primary"
                            type="submit"
                        >
                            {t.confirmBooking}
                        </button>
                    </form>
                </section>
            );
        if (section === "bookings")
            return (
                <section className="member-panel">
                    <div className="member-panel-heading">
                        <div>
                            <h2>{t.bookings}</h2>
                            <p>{t.bookingsSub}</p>
                        </div>
                        <button
                            className="member-button member-button--primary"
                            onClick={() => setSection("courtSearch")}
                        >
                            {t.book}
                        </button>
                    </div>
                    <section className="member-booking-group">
                        <button
                            type="button"
                            className="member-booking-group-toggle"
                            aria-expanded={showUpcomingBookings}
                            aria-controls="member-upcoming-bookings"
                            onClick={() =>
                                setShowUpcomingBookings((showing) => !showing)
                            }
                        >
                            <h3>{t.upcomingBookings}</h3>
                            <span
                                className={`member-booking-group-arrow ${showUpcomingBookings ? "is-open" : ""}`}
                                aria-hidden="true"
                            >
                                ⌄
                            </span>
                        </button>
                        {showUpcomingBookings && (
                            <div
                                className="member-booking-group-content"
                                id="member-upcoming-bookings"
                            >
                                <div className="member-list">
                                    {upcomingBookings.length ? (
                                        upcomingBookings.map((booking) => (
                                            <BookingRow
                                                key={booking.id}
                                                booking={booking}
                                                lang={lang}
                                                onCancel={() => setBookingToCancel(booking)}
                                                cancelLabel={t.cancelBooking}
                                                cancelledLabel={t.cancelledStatus}
                                                refundLabel={t.refundReceived}
                                            />
                                        ))
                                    ) : (
                                        <p className="member-empty">{t.noBookings}</p>
                                    )}
                                </div>
                            </div>
                        )}
                    </section>
                    <section className="member-booking-group">
                        <button
                            type="button"
                            className="member-booking-group-toggle"
                            aria-expanded={showCancelledBookings}
                            aria-controls="member-cancelled-bookings"
                            onClick={() =>
                                setShowCancelledBookings((showing) => !showing)
                            }
                        >
                            <h3>{t.cancelledBookings}</h3>
                            <span
                                className={`member-booking-group-arrow ${showCancelledBookings ? "is-open" : ""}`}
                                aria-hidden="true"
                            >
                                ⌄
                            </span>
                        </button>
                        {showCancelledBookings && (
                            <div
                                className="member-booking-group-content"
                                id="member-cancelled-bookings"
                            >
                                <div className="member-list">
                                    {cancelledBookings.length ? (
                                        cancelledBookings.map((booking) => (
                                            <BookingRow
                                                key={booking.id}
                                                booking={booking}
                                                lang={lang}
                                                cancelledLabel={t.cancelledStatus}
                                                refundLabel={t.refundReceived}
                                            />
                                        ))
                                    ) : (
                                        <p className="member-empty">{t.noCancelledBookings}</p>
                                    )}
                                </div>
                            </div>
                        )}
                    </section>
                    <FeedbackMessage
                        feedback={feedback}
                        onClose={() => setFeedback(null)}
                        lang={lang}
                    />
                </section>
            );
        if (section === "wallet")
            return (
                <div className="member-feature-stack">
                    <section className="member-wallet-detail">
                        <span className="member-eyebrow">{t.balance}</span>
                        <strong>{money(data.walletBalance)}</strong>
                        <p>{t.walletSub}</p>
                    </section>
                    <section className="member-panel member-feature-panel">
                        <div className="member-panel-heading">
                            <div>
                                <h2>{t.topUp}</h2>
                                <p>{t.topUpHint}</p>
                            </div>
                        </div>
                        <form
                            className="member-inline-form"
                            onSubmit={handleTopUp}
                        >
                            <label>
                                {t.topUpAmount}
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    min="50"
                                    max="10000"
                                    step="0.01"
                                    value={topUpAmount}
                                    onChange={(event) =>
                                        setTopUpAmount(event.target.value)
                                    }
                                    required
                                />
                            </label>
                            <button
                                className="member-button member-button--primary"
                                type="submit"
                                disabled={busyAction}
                            >
                                {busyAction && <span className="member-btn-spinner" aria-hidden="true" />}
                                {busyAction ? say("Processing...", "جاري التنفيذ...") : t.topUpAction}
                            </button>
                        </form>
                        <FeedbackMessage
                            feedback={feedback}
                            onClose={() => setFeedback(null)}
                            lang={lang}
                        />
                    </section>
                    <section className="member-panel member-feature-panel">
                        <div className="member-panel-heading">
                            <div>
                                <h2>{t.activity}</h2>
                            </div>
                        </div>
                        <div className="member-transaction-list">
                            {visibleTransactions.map((transaction) => (
                                <div
                                    className="member-transaction-row"
                                    key={transaction.id}
                                >
                                    <span
                                        className={`member-transaction-mark ${transaction.amount > 0 ? "member-transaction-mark--plus" : ""}`}
                                    >
                                        {transaction.amount > 0 ? "+" : "−"}
                                    </span>
                                    <span>
                                        <strong>
                                            {transaction.description}
                                        </strong>
                                        <small>
                                            {dateLabel(transaction.date, lang)}
                                        </small>
                                    </span>
                                    <b
                                        className={
                                            transaction.amount > 0
                                                ? "member-credit"
                                                : ""
                                        }
                                    >
                                        {money(Math.abs(transaction.amount))}
                                    </b>
                                </div>
                            ))}
                        </div>
                        {data.transactions.length > 5 && (
                            <button
                                className="member-text-button"
                                type="button"
                                onClick={() =>
                                    setShowAllTransactions((showing) => !showing)
                                }
                            >
                                {showAllTransactions ? t.showLess : t.showMore}
                            </button>
                        )}
                    </section>
                </div>
            );
        if (section === "membership")
            return (
                <div className="member-feature-stack">
                    {activeMembership &&
                        activeMembership.expiresOn >= localDateValue() && (
                            <section className="member-membership-detail">
                                <div className="member-membership-mark">
                                    <Icon name="membership" />
                                </div>
                                <span className="member-eyebrow">
                                    {t.activeBadge}
                                </span>
                                <h2>{activeMembership.name}</h2>
                                <strong>
                                    {activeMembership.discountPercent}%{" "}
                                    <span>{t.discount}</span>
                                </strong>
                                <p>
                                    {t.expires}{" "}
                                    {dateLabel(
                                        activeMembership.expiresOn,
                                        lang,
                                    )}
                                </p>
                            </section>
                        )}
                    <section className="member-panel member-feature-panel">
                        <div className="member-panel-heading">
                            <div>
                                <h2>{t.membershipPlans}</h2>
                                <p>
                                    {activeMembership &&
                                    activeMembership.expiresOn >=
                                        localDateValue()
                                        ? t.oneActivePlan
                                        : t.membershipSub}
                                </p>
                            </div>
                        </div>
                        <div className="member-plan-grid">
                            {data.membershipPlans.map((plan) => {
                                const alreadyActive =
                                    activeMembership?.id === plan.id &&
                                    activeMembership.expiresOn >=
                                        localDateValue();
                                const locked = Boolean(
                                    activeMembership &&
                                    activeMembership.expiresOn >=
                                        localDateValue(),
                                );
                                return (
                                    <article
                                        className="member-plan-card"
                                        key={plan.id}
                                    >
                                        <span className="member-program-sport">
                                            {plan.durationMonths}{" "}
                                            {t.planDuration}
                                        </span>
                                        <h3>{plan.name}</h3>
                                        <p className="member-plan-price">
                                            {money(plan.price)}
                                        </p>
                                        <strong>
                                            {plan.discountPercent}%{" "}
                                            <small>{t.discount}</small>
                                        </strong>
                                        <ul>
                                            {plan.benefits.map((benefit) => (
                                                <li key={benefit}>{benefit}</li>
                                            ))}
                                        </ul>
                                        <button
                                            className="member-button member-button--primary"
                                            disabled={
                                                locked ||
                                                data.walletBalance < plan.price
                                            }
                                            onClick={() => buyMembership(plan)}
                                        >
                                            {alreadyActive
                                                ? t.activeBadge
                                                : t.buyPlan}
                                        </button>
                                        {data.walletBalance < plan.price &&
                                            !locked && (
                                                <small className="member-form-hint">
                                                    {t.insufficientFunds}
                                                </small>
                                            )}
                                    </article>
                                );
                            })}
                        </div>
                        <FeedbackMessage
                            feedback={feedback}
                            onClose={() => setFeedback(null)}
                            lang={lang}
                        />
                    </section>
                    <section className="member-membership-detail member-membership-legacy">
                        <div className="member-membership-mark">
                            <Icon name="membership" />
                        </div>
                        <span className="member-eyebrow">{t.activePlan}</span>
                        <h2>
                            {activeMembership?.name ||
                                say(
                                    "No active membership",
                                    "لا توجد عضوية نشطة",
                                )}
                        </h2>
                        <strong>
                            {activeMembership?.discountPercent || 0}%{" "}
                            <span>{t.discount}</span>
                        </strong>
                        <p>
                            {lang === "ar" ? "تنتهي في" : "Renews through"}{" "}
                            {activeMembership
                                ? dateLabel(activeMembership.expiresOn, lang)
                                : say(
                                      "Choose a plan below",
                                      "اختر خطة بالأسفل",
                                  )}
                        </p>
                    </section>
                </div>
            );
        if (section === "training")
            return (
                <div className="member-feature-stack member-training-sections">
                    {enrolledPrograms.length > 0 && (
                        <section className="member-panel member-feature-panel">
                            <div className="member-panel-heading">
                                <div>
                                    <h2>{t.enrolledProgramsTitle}</h2>
                                    <p>
                                        {say(
                                            "Track your current programs and upcoming sessions.",
                                            "تابع برامجك الحالية وجلساتك القادمة.",
                                        )}
                                    </p>
                                </div>
                                <span className="member-updates-count">
                                    {enrolledPrograms.length}
                                </span>
                            </div>
                            <div className="member-program-grid">
                                {enrolledPrograms.map((program) =>
                                    renderProgramCard(program, true),
                                )}
                            </div>
                        </section>
                    )}
                    <section className="member-panel member-feature-panel">
                        <div className="member-panel-heading">
                            <div>
                                <h2>{t.availableProgramsTitle}</h2>
                                <p>{t.trainingSub}</p>
                            </div>
                        </div>
                        {availablePrograms.length > 0 ? (
                            <div className="member-program-grid">
                                {availablePrograms.map((program) =>
                                    renderProgramCard(program),
                                )}
                            </div>
                        ) : (
                            <p className="member-empty">{t.programsEmpty}</p>
                        )}
                        <FeedbackMessage
                            feedback={feedback}
                            onClose={() => setFeedback(null)}
                            lang={lang}
                        />
                    </section>
                </div>
            );
        if (section === "ratings")
            return (
                <div className="member-feature-stack">
                    <section className="member-panel member-feature-panel">
                        <div className="member-panel-heading">
                            <div>
                                <h2>{t.ratings}</h2>
                                <p>
                                    {say(
                                        "Share feedback about a coach you have trained with.",
                                        "شارك رأيك عن مدرب تدربت معه.",
                                    )}
                                </p>
                            </div>
                        </div>
                        <div className="member-rating-grid">
                            {data.rateableCoaches.map((coach) => {
                                const existing = data.ratings.find(
                                    (rating) => rating.coachId === coach.id,
                                );
                                const value = ratingValues[coach.id] || {
                                    score:
                                        editingRatingCoachId === coach.id && existing
                                            ? String(existing.score)
                                            : "5",
                                    comment:
                                        editingRatingCoachId === coach.id && existing
                                            ? existing.comment
                                            : "",
                                };
                                return (
                                    <article
                                        className="member-rating-card"
                                        key={coach.id}
                                    >
                                        <div>
                                            <span className="member-program-sport">
                                                {coach.sportName}
                                            </span>
                                            <h3>{coach.name}</h3>
                                            <p>{coach.programName}</p>
                                        </div>
                                        {existing && editingRatingCoachId !== coach.id ? (
                                            <div className="member-rating-submitted">
                                                <strong>
                                                    {"★".repeat(existing.score)}
                                                    {"☆".repeat(
                                                        5 - existing.score,
                                                    )}
                                                </strong>
                                                <p>“{existing.comment}”</p>
                                                <small>{t.alreadyRated}</small>
                                                <button
                                                    className="member-text-button"
                                                    type="button"
                                                    onClick={() => {
                                                        setRatingValues((current) => ({
                                                            ...current,
                                                            [coach.id]: {
                                                                score: String(existing.score),
                                                                comment: existing.comment,
                                                            },
                                                        }));
                                                        setEditingRatingCoachId(coach.id);
                                                    }}
                                                >
                                                    {t.editRating}
                                                </button>
                                            </div>
                                        ) : (
                                            <form
                                                className="member-rating-form"
                                                onSubmit={(event) =>
                                                    submitRating(event, coach)
                                                }
                                            >
                                                <label>
                                                    {t.rating}
                                                    <select
                                                        value={value.score}
                                                        onChange={(event) =>
                                                            setRatingValues(
                                                                (current) => ({
                                                                    ...current,
                                                                    [coach.id]:
                                                                        {
                                                                            ...value,
                                                                            score: event
                                                                                .target
                                                                                .value,
                                                                        },
                                                                }),
                                                            )
                                                        }
                                                    >
                                                        {[5, 4, 3, 2, 1].map(
                                                            (score) => (
                                                                <option
                                                                    key={score}
                                                                    value={
                                                                        score
                                                                    }
                                                                >
                                                                    {score}{" "}
                                                                    {"★".repeat(
                                                                        score,
                                                                    )}
                                                                </option>
                                                            ),
                                                        )}
                                                    </select>
                                                </label>
                                                <label>
                                                    {t.comment}
                                                    <textarea
                                                        rows="3"
                                                        maxLength="500"
                                                        minLength="5"
                                                        placeholder={
                                                            t.commentHint
                                                        }
                                                        value={value.comment}
                                                        onChange={(event) =>
                                                            setRatingValues(
                                                                (current) => ({
                                                                    ...current,
                                                                    [coach.id]:
                                                                        {
                                                                            ...value,
                                                                            comment:
                                                                                event
                                                                                    .target
                                                                                    .value,
                                                                        },
                                                                }),
                                                            )
                                                        }
                                                        required
                                                    />
                                                </label>
                                                <button
                                                    className="member-button member-button--primary"
                                                    type="submit"
                                                >
                                                    {existing
                                                        ? t.saveRating
                                                        : t.submitRating}
                                                </button>
                                                {existing && (
                                                    <button
                                                        className="member-text-button"
                                                        type="button"
                                                        onClick={() => setEditingRatingCoachId(null)}
                                                    >
                                                        {t.cancelEdit}
                                                    </button>
                                                )}
                                            </form>
                                        )}
                                    </article>
                                );
                            })}
                        </div>
                        <FeedbackMessage
                            feedback={feedback}
                            onClose={() => setFeedback(null)}
                            lang={lang}
                        />
                    </section>
                </div>
            );
        return (
            <>
                <section className="member-welcome">
                    <div>
                        <span className="member-eyebrow">{t.overview}</span>
                        <h1>
                            {lang === "ar" ? (
                                <>اهلا بيك يا {firstName}</>
                            ) : (
                                <>Welcome back, {firstName}</>
                            )}
                        </h1>
                        <p>{t.overviewSub}</p>
                        <button
                            className="member-button member-button--light"
                            onClick={() => setSection("bookings")}
                        >
                            {t.book}
                            <span aria-hidden="true"> ↗</span>
                        </button>
                    </div>
                    <div className="member-welcome-art" aria-hidden="true">
                        <span>🏸</span>
                        <i />
                        <b />
                    </div>
                </section>
                <FeedbackMessage
                    feedback={feedback}
                    onClose={() => setFeedback(null)}
                    lang={lang}
                />
                <section className="member-stat-grid" aria-label={t.overview}>
                    <article className="member-stat-card">
                        <span className="member-stat-icon member-stat-icon--green">
                            <Icon name="wallet" />
                        </span>
                        <span className="member-eyebrow">{t.balance}</span>
                        <strong>{money(data.walletBalance)}</strong>
                        <button onClick={() => setSection("wallet")}>
                            {lang === "ar"
                                ? "تفاصيل المحفظة"
                                : "Wallet details"}{" "}
                            →
                        </button>
                    </article>
                    <article className="member-stat-card">
                        <span className="member-stat-icon member-stat-icon--amber">
                            <Icon name="membership" />
                        </span>
                        <span className="member-eyebrow">{t.activePlan}</span>
                        <strong className="member-stat-plan">
                            {activeMembership?.name || t.noActivePlan}
                        </strong>
                        <button onClick={() => setSection("membership")}>
                            {activeMembership?.discountPercent || 0}%{" "}
                            {t.discount} →
                        </button>
                    </article>
                    <article className="member-stat-card">
                        <span className="member-stat-icon member-stat-icon--blue">
                            <Icon name="bookings" />
                        </span>
                        <span className="member-eyebrow">{t.upcoming}</span>
                        <strong>
                            {data.upcomingBookings
                                .filter(
                                    (booking) => booking.status === "confirmed",
                                )
                                .length.toString()
                                .padStart(2, "0")}
                        </strong>
                        <button onClick={() => setSection("bookings")}>
                            {t.viewBookings} →
                        </button>
                    </article>
                </section>
                <div className="member-content-grid">
                    <section className="member-panel">
                        <div className="member-panel-heading">
                            <div>
                                <h2>{t.upcoming}</h2>
                                <p>
                                    {lang === "ar"
                                        ? "خطط لزيارتك القادمة"
                                        : "Your confirmed court time"}
                                </p>
                            </div>
                            <button
                                className="member-text-button"
                                onClick={() => setSection("bookings")}
                            >
                                {t.viewBookings} →
                            </button>
                        </div>
                        <div className="member-list">
                            {data.upcomingBookings
                                .filter(
                                    (booking) => booking.status === "confirmed",
                                )
                                .slice(0, 2)
                                .map((booking) => (
                                    <BookingRow
                                        key={booking.id}
                                        booking={booking}
                                        lang={lang}
                                        onCancel={() =>
                                            setBookingToCancel(booking)
                                        }
                                        cancelLabel={t.cancelBooking}
                                        cancelledLabel={t.cancelledStatus}
                                        refundLabel={t.refundReceived}
                                    />
                                ))}
                        </div>
                    </section>
                    <section className="member-panel member-training-panel">
                        <div className="member-panel-heading">
                            <div>
                                <h2>{t.trainingTitle}</h2>
                                <p>
                                    {lang === "ar"
                                        ? "واصل تطوير مستواك"
                                        : "Keep improving your game"}
                                </p>
                            </div>
                            <button
                                className="member-icon-button"
                                onClick={() => setSection("training")}
                                aria-label={t.browse}
                            >
                                ↗
                            </button>
                        </div>
                        {data.trainingPrograms.slice(0, 2).map((program) => (
                            <button
                                className="member-training-row"
                                key={program.id}
                                onClick={() => setSection("training")}
                            >
                                <span className="member-training-symbol">
                                    <Icon name="training" />
                                </span>
                                <span>
                                    <strong>{program.name}</strong>
                                    <small>
                                        {program.coachName} ·{" "}
                                        {program.sportName}
                                    </small>
                                </span>
                                <span className="member-row-arrow">›</span>
                            </button>
                        ))}
                        <button
                            className="member-text-button member-browse-button"
                            onClick={() => setSection("training")}
                        >
                            {t.browse} →
                        </button>
                    </section>
                </div>
                <section className="member-updates">
                    <div>
                        <span className="member-updates-icon">✦</span>
                        <div>
                            <strong>{t.notifications}</strong>
                            <p>{data.notifications[0]?.detail}</p>
                        </div>
                    </div>
                    <span className="member-updates-count">
                        {
                            data.notifications.filter((item) => item.unread)
                                .length
                        }
                    </span>
                </section>
            </>
        );
    };

    return (
        <div className="member-app" dir={isRtl ? "rtl" : "ltr"}>
            <AnimatedBackground />
            {menuOpen && (
                <button
                    className="member-sidebar-scrim"
                    aria-label="Close navigation"
                    onClick={() => setMenuOpen(false)}
                />
            )}
            <aside
                className={`member-sidebar ${menuOpen ? "member-sidebar--open" : ""}`}
            >
                <div className="member-brand">
                    <img src={logo} alt="" />
                    <strong>ClubHub</strong>
                </div>
                <div className="member-user">
                    <span className="member-avatar">
                        {displayName
                            .split(" ")
                            .map((part) => part[0])
                            .slice(0, 2)
                            .join("")
                            .toUpperCase()}
                    </span>
                    <span>
                        <strong>{displayName}</strong>
                        <small>{t.member}</small>
                    </span>
                </div>
                <span className="member-nav-label">
                    {lang === "ar" ? "القائمة" : "MENU"}
                </span>
                <nav
                    className="member-nav"
                    aria-label={
                        lang === "ar" ? "تنقل العضو" : "Member navigation"
                    }
                >
                    {nav.map((item) => (
                        <button
                            key={item}
                            className={`member-nav-item ${section === item ? "member-nav-item--active" : ""}`}
                            onClick={() => {
                                setSection(item);
                                setMenuOpen(false);
                            }}
                        >
                            <Icon name={item} />
                            <span>{t[item]}</span>
                            {item === "notifications" &&
                                unreadNotificationCount > 0 && (
                                    <span className="member-nav-badge">
                                        {unreadNotificationCount}
                                    </span>
                                )}
                        </button>
                    ))}
                </nav>
                <div className="member-sidebar-bottom">
                    <div className="member-utility-controls">
                        <button onClick={onToggleLang}>
                            <span>◎</span>
                            {lang === "en" ? "العربية" : "English"}
                        </button>
                        <button onClick={onToggleDark}>
                            <span>{darkMode ? "☼" : "☾"}</span>
                            {darkMode
                                ? lang === "ar"
                                    ? "الوضع الفاتح"
                                    : "Light mode"
                                : lang === "ar"
                                  ? "الوضع الداكن"
                                  : "Dark mode"}
                        </button>
                    </div>
                    <button className="member-logout" onClick={onLogout}>
                        <span>↪</span>
                        {t.signOut}
                    </button>
                </div>
            </aside>
            <div className="member-main-wrap">
                <header className="member-topbar">
                    <button
                        className="member-menu-toggle"
                        onClick={() => setMenuOpen(true)}
                        aria-label="Open navigation"
                    >
                        ☰
                    </button>
                    <div className="member-breadcrumb">
                        <span>ClubHub</span>
                        <b>/</b>
                        <strong>{t[section]}</strong>
                    </div>
                    <div className="member-topbar-actions">
                        <button
                            className="member-notification-button"
                            aria-label={t.notifications}
                            onClick={() => {
                                setSection("notifications");
                                setMenuOpen(false);
                            }}
                        >
                            <Icon name="notifications" />
                            {unreadNotificationCount > 0 && (
                                <i aria-label={`${unreadNotificationCount} ${t.unread}`} />
                            )}
                        </button>
                    </div>
                </header>
                <main className="member-main">
                    <div className="member-page-title">
                        <div>
                            <h2>
                                {section === "overview"
                                    ? t.dashboard
                                    : t[section]}
                            </h2>
                            <p>{sectionSubtitle}</p>
                        </div>
                        <span className="member-date-chip">
                            {new Date().toLocaleDateString(
                                lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB",
                                {
                                    weekday: "long",
                                    day: "numeric",
                                    month: "long",
                                },
                            )}
                        </span>
                    </div>
                    {bookingToCancel && (
                        <div
                            className="member-modal-backdrop"
                            onClick={() => setBookingToCancel(null)}
                        >
                            <section
                                className="member-cancel-dialog"
                                role="dialog"
                                aria-modal="true"
                                aria-labelledby="member-cancel-title"
                                onClick={(event) => event.stopPropagation()}
                            >
                                <span
                                    className="member-cancel-icon"
                                    aria-hidden="true"
                                >
                                    !
                                </span>
                                <h2 id="member-cancel-title">
                                    {t.cancelBookingTitle}
                                </h2>
                                <p>
                                    {bookingToCancel.courtName} ·{" "}
                                    {dateLabel(bookingToCancel.date, lang)}
                                </p>
                                <div className="member-refund-summary">
                                    <span>{t.cancelBookingPrompt}</span>
                                    <strong>
                                        {money(bookingToCancel.amountPaid)}
                                    </strong>
                                </div>
                                <div className="member-cancel-actions">
                                    <button
                                        type="button"
                                        className="member-button member-button--secondary"
                                        disabled={busyAction}
                                        onClick={() => setBookingToCancel(null)}
                                    >
                                        {t.keepBooking}
                                    </button>
                                    <button
                                        type="button"
                                        className="member-button member-button--danger"
                                        disabled={busyAction}
                                        onClick={() =>
                                            cancelBooking(bookingToCancel)
                                        }
                                    >
                                        {busyAction && <span className="member-btn-spinner" aria-hidden="true" />}
                                        {busyAction ? say("Cancelling...", "جاري الإلغاء...") : t.confirmCancellation}
                                    </button>
                                </div>
                            </section>
                        </div>
                    )}
                    {pendingConfirm && (
                        <div
                            className="member-modal-backdrop"
                            onClick={() => { if (!busyAction) setPendingConfirm(null); }}
                        >
                            <section
                                className="member-cancel-dialog"
                                role="dialog"
                                aria-modal="true"
                                aria-labelledby="member-confirm-title"
                                onClick={(event) => event.stopPropagation()}
                            >
                                <span
                                    className="member-cancel-icon"
                                    aria-hidden="true"
                                >
                                    ✓
                                </span>
                                <h2 id="member-confirm-title">
                                    {pendingConfirm.title}
                                </h2>
                                <p>{pendingConfirm.subtitle}</p>
                                <div className="member-refund-summary">
                                    <span>{pendingConfirm.amountLabel}</span>
                                    <strong>{money(pendingConfirm.amount)}</strong>
                                </div>
                                <div className="member-cancel-actions">
                                    <button
                                        type="button"
                                        className="member-button member-button--secondary"
                                        disabled={busyAction}
                                        onClick={() => setPendingConfirm(null)}
                                    >
                                        {say("Cancel", "إلغاء")}
                                    </button>
                                    <button
                                        type="button"
                                        className="member-button member-button--primary"
                                        disabled={busyAction}
                                        onClick={() => pendingConfirm.onConfirm()}
                                    >
                                        {busyAction && <span className="member-btn-spinner" aria-hidden="true" />}
                                        {busyAction ? say("Processing...", "جاري الدفع...") : pendingConfirm.confirmLabel}
                                    </button>
                                </div>
                            </section>
                        </div>
                    )}
                    {initialLoading ? (
                        <div className="member-loading-screen" role="status" aria-live="polite">
                            <div className="member-loading-card">
                                <span className="member-spinner" aria-hidden="true" />
                                <h3>{say("Loading your club dashboard...", "جاري تحميل لوحة التحكم...")}</h3>
                                <p>{say("Fetching live wallet, bookings, and programs from the database.", "جاري جلب الرصيد والحجوزات والبرامج من قاعدة البيانات.")}</p>
                            </div>
                        </div>
                    ) : (
                        renderContent()
                    )}
                    <footer className="member-footer">
                        ClubHub <span>·</span>{" "}
                        {lang === "ar"
                            ? "مساحتك الرياضية"
                            : "Your sports community"}
                    </footer>
                </main>
            </div>
        </div>
    );
}
