import { useState, useEffect, useCallback } from "react";
import logo from "../../assets/logo.svg";
import AnimatedBackground from "../../components/AnimatedBackground";
import DashboardIcon from "../../components/DashboardIcon";
import DashboardMetric from "../../components/DashboardMetric";
import DashboardSidebar from "../../components/DashboardSidebar";
import DashboardWelcome from "../../components/DashboardWelcome";
import RatingStars from "../../components/RatingStars";
import SharedNotificationCenter from "../../components/SharedNotificationCenter";
import { walletTransactionText } from "../../utils/walletTransactionText";
import { useConfirm } from "../../components/ConfirmProvider";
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
import "../../styles/dashboard-shell.css";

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
        cancelledAt: "Cancelled at",
        paidAt: "Paid at",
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
        filterRatingsBySport: "Filter coaches by sport",
        noCoachesForSport: "No coaches found for this sport.",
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
        savingRating: "Saving...",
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
        noCoachRatings: "No ratings yet",
        ratingRequired: "Please choose a rating from 1 to 5 stars.",
    },
    ar: {
        noActivePlan: "لا توجد عضوية نشطة",
        courtSearch: "ابحث عن ملعب",
        ratings: "تقييم المدربين",
        searchSub: "اختر الرياضة والتاريخ والملعب والوقت المتاح.",
        allSports: "كل الرياضات",
        filterRatingsBySport: "تصفية المدربين حسب الرياضة",
        noCoachesForSport: "لا يوجد مدربون لهذه الرياضة.",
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
        cancelBookingPrompt: "سيتم إرجاع المبلغ المدفوع بالكامل إلى محفظتك:",
        confirmCancellation: "تأكيد الإلغاء",
        keepBooking: "الاحتفاظ بالحجز",
        cancelledStatus: "ملغي",
        cancelledAt: "أُلغي في",
        paidAt: "دُفع في",
        refundReceived: "تم استرداد المبلغ",
        cancellationSuccess:
            "تم إلغاء الحجز وإرجاع المبلغ المدفوع إلى محفظتك.",
        spotsLeft: "أماكن متبقية",
        rateCoach: "قيّم هذا المدرب",
        rating: "تقييمك",
        comment: "تعليقك",
        commentHint: "شاركنا بعض التفاصيل عن تجربتك.",
        submitRating: "إرسال التقييم",
        editRating: "تعديل التقييم",
        saveRating: "حفظ التغييرات",
        savingRating: "جارٍ الحفظ...",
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
        noCoachRatings: "لا توجد تقييمات بعد",
        ratingRequired: "اختر تقييماً من نجمة إلى 5 نجوم.",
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
const dateTimeLabel = (value, lang) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
    });
};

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

const formatSlotHour = (time) => {
    const hour = Number(String(time || "").slice(0, 2));
    return String(hour).padStart(2, "0");
};
const formatBookingEndHour = (startTime, duration) => {
    const endHour = Math.min(24, Number(String(startTime || "").slice(0, 2)) + Number(duration || 1));
    return String(endHour).padStart(2, "0");
};

const slotStatusCopy = {
    available: ["Available", "متاح"],
    booked: ["Booked", "محجوز"],
    maintenance: ["Maintenance", "صيانة"],
    training: ["Training", "تدريب"],
    match: ["Match", "مباراة"],
    past: ["Past", "مضى"],
    unavailable: ["Unavailable", "غير متاح"],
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
    cancelledAtLabel,
    paidAtLabel,
}) {
    const formattedCancelledAt = booking.cancelledAt
        ? dateTimeLabel(booking.cancelledAt, lang)
        : "";
    const formattedPaidAt = booking.createdAt
        ? dateTimeLabel(booking.createdAt, lang)
        : "";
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
                    {booking.status === "cancelled" ? (
                        <small className="member-booking-cancelled">
                            {formattedCancelledAt
                                ? `${cancelledAtLabel}: ${formattedCancelledAt}`
                                : cancelledLabel}
                        </small>
                    ) : (
                        <small>
                            {formattedPaidAt
                                ? `${paidAtLabel}: ${formattedPaidAt}`
                                : lang === "ar"
                                  ? "مدفوع"
                                  : "Paid"}
                        </small>
                    )}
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
    onUserUpdated,
}) {
    const confirm = useConfirm();
    const [section, setSection] = useState("overview");
    const [menuOpen, setMenuOpen] = useState(false);
    const [memberData, setMemberData] = useState(emptyMemberState);
    const [initialLoading, setInitialLoading] = useState(true);
    const [refreshingDashboard, setRefreshingDashboard] = useState(false);
    const [sectionRefreshKey, setSectionRefreshKey] = useState(0);
    const [availableSlots, setAvailableSlots] = useState([]);
    const [dailySlots, setDailySlots] = useState([]);
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [slotError, setSlotError] = useState("");
    const [busyAction, setBusyAction] = useState(false);
    const [showAllTransactions, setShowAllTransactions] = useState(false);
    const [showUpcomingBookings, setShowUpcomingBookings] = useState(true);
    const [showCancelledBookings, setShowCancelledBookings] = useState(true);
    const [sportFilter, setSportFilter] = useState("All sports");
    const [selectedCourtId, setSelectedCourtId] = useState("");
    const [selectedTime, setSelectedTime] = useState("");
    const [durationHours, setDurationHours] = useState("0");
    const [bookingDate, setBookingDate] = useState(localDateValue);
    const [topUpAmount, setTopUpAmount] = useState("");
    const [ratingValues, setRatingValues] = useState({});
    const [editingRatingCoachId, setEditingRatingCoachId] = useState(null);
    const [savingRatingCoachId, setSavingRatingCoachId] = useState(null);
    const [ratingSportFilter, setRatingSportFilter] = useState("all");
    const [feedback, setFeedback] = useState(null);
    const data = memberData;
    const upcomingBookings = data.upcomingBookings.filter(
        (booking) => booking.status !== "cancelled",
    );
    const cancelledBookings = data.upcomingBookings.filter(
        (booking) => booking.status === "cancelled",
    );
    const ratingSports = [...new Set(data.rateableCoaches.map((coach) => coach.sportName))];
    const filteredRateableCoaches =
        ratingSportFilter === "all"
            ? data.rateableCoaches
            : data.rateableCoaches.filter((coach) => coach.sportName === ratingSportFilter);
    const visibleTransactions = showAllTransactions
        ? data.transactions
        : data.transactions.slice(0, 5);
    const t = labels[lang] || labels.en;
    const isRtl = lang === "ar";
    const displayName =
        user?.name ||
        `${user?.firstName || ""} ${user?.lastName || ""}`.trim() ||
        user?.username ||
        "ClubHub Member";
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

    const refreshCurrentPage = async () => {
        setRefreshingDashboard(true);
        try {
            await refreshDashboard();
            setSectionRefreshKey((key) => key + 1);
        } finally {
            setRefreshingDashboard(false);
        }
    };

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
        if (section !== "notifications" && section !== "wallet") return undefined;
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
            setDailySlots([]);
            setSlotError("");
            return;
        }
        let cancelled = false;
        setLoadingSlots(true);
        setSlotError("");
        fetchMemberCourtSlots({
            courtId: selectedCourtId,
            date: bookingDate,
            duration: 1,
        })
            .then(({ slots, dailySlots: daySlots }) => {
                if (!cancelled) {
                    setAvailableSlots(slots);
                    setDailySlots(daySlots);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setAvailableSlots([]);
                    setDailySlots([]);
                    setSlotError(say("Could not load availability. Please try again.", "تعذر تحميل المواعيد. حاول مرة أخرى."));
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingSlots(false);
            });
        return () => {
            cancelled = true;
        };
    }, [selectedCourtId, bookingDate, memberData.upcomingBookings.length, lang, sectionRefreshKey]);

    const cancelBooking = async (booking) => {
        if (booking.status !== "confirmed" || busyAction) return;
        const accepted = await confirm({
            title: t.cancelBookingTitle,
            message: `${booking.courtName} · ${dateLabel(booking.date, lang)}\n${t.cancelBookingPrompt} ${money(booking.amountPaid)}`,
            confirmLabel: t.confirmCancellation,
            cancelLabel: t.keepBooking,
            danger: true,
        });
        if (!accepted) return;
        setBusyAction(true);
        try {
            await cancelMemberBooking(booking.id);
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
    const selectedHourCount = selectedTime ? Number(durationHours) : 0;
    const selectedSlotIndex = dailySlots.findIndex((slot) => slot.start_time === selectedTime);
    const displayedSelectedTime = selectedHourCount > 0 && durationSlots.includes(selectedTime)
        ? selectedTime
        : "";
    const selectedEndTime = displayedSelectedTime
        ? formatBookingEndHour(displayedSelectedTime, selectedHourCount)
        : "";
    const discountPercent =
        activeMembership && activeMembership.expiresOn >= localDateValue()
            ? activeMembership.discountPercent
            : 0;
    const bookingBasePrice =
        (selectedCourt?.pricePerHour || 0) * selectedHourCount;
    const bookingFinalPrice = bookingBasePrice * (1 - discountPercent / 100);

    const toggleHourlySlot = (slot) => {
        if (slot.status !== "available" || !durationSlots.includes(slot.start_time)) return;
        const clickedIndex = dailySlots.findIndex((item) => item.slot_index === slot.slot_index);
        if (clickedIndex < 0) return;

        if (!displayedSelectedTime || selectedSlotIndex < 0) {
            setSelectedTime(slot.start_time);
            setDurationHours("1");
            return;
        }

        const selectedLastIndex = selectedSlotIndex + selectedHourCount - 1;
        if (clickedIndex >= selectedSlotIndex && clickedIndex <= selectedLastIndex) {
            if (selectedHourCount === 1) {
                setSelectedTime("");
                setDurationHours("0");
            } else if (clickedIndex === selectedSlotIndex) {
                setSelectedTime(dailySlots[selectedSlotIndex + 1].start_time);
                setDurationHours(String(selectedHourCount - 1));
            } else if (clickedIndex === selectedLastIndex) {
                setDurationHours(String(selectedHourCount - 1));
            } else {
                setSelectedTime(slot.start_time);
                setDurationHours("1");
            }
            return;
        }

        const nextStartIndex = clickedIndex === selectedSlotIndex - 1
            ? clickedIndex
            : selectedSlotIndex;
        const nextEndIndex = clickedIndex === selectedLastIndex + 1
            ? clickedIndex
            : selectedLastIndex;
        if (clickedIndex === selectedSlotIndex - 1 || clickedIndex === selectedLastIndex + 1) {
            const nextRange = dailySlots.slice(nextStartIndex, nextEndIndex + 1);
            if (nextRange.every((item) => item.status === "available")) {
                setSelectedTime(nextRange[0].start_time);
                setDurationHours(String(nextRange.length));
                return;
            }
        }

        setSelectedTime(slot.start_time);
        setDurationHours("1");
    };

    const handleBooking = async (event) => {
        event.preventDefault();
        if (!selectedCourt || !displayedSelectedTime || selectedHourCount < 1)
            return showFeedback("error", t.selectRequired);
        if (!durationSlots.includes(displayedSelectedTime))
            return showFeedback("error", t.bookingConflict);
        if (data.walletBalance < bookingFinalPrice)
            return showFeedback("error", t.insufficientFunds);
        if (busyAction) return;

        const targetCourt = selectedCourt;
        const targetDate = bookingDate;
        const targetTime = displayedSelectedTime;
        const targetDuration = selectedHourCount;
        const targetPrice = bookingFinalPrice;

        const accepted = await confirm({
            title: say("Confirm court booking?", "تأكيد حجز الملعب؟"),
            message: `${targetCourt.name} · ${dateLabel(targetDate, lang)} · ${formatTime(targetTime)} (${targetDuration}h)\n${say("Amount to pay from wallet", "المبلغ المطلوب دفعه من المحفظة")}: ${money(targetPrice)}`,
            confirmLabel: say("Confirm & Pay", "تأكيد والدفع"),
            cancelLabel: say("Cancel", "إلغاء"),
        });
        if (!accepted) return;
        setBusyAction(true);
        try {
            await createMemberBooking({
                courtId: targetCourt.id,
                playDate: targetDate,
                startTime: targetTime,
                duration: targetDuration * 60,
            });
            setSelectedTime("");
            setDurationHours("0");
            await refreshDashboard();
            showFeedback("success", t.bookingSuccess);
        } catch (err) {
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

    const buyMembership = async (plan) => {
        if (activeMembership && activeMembership.expiresOn >= localDateValue())
            return showFeedback("error", t.oneActivePlan);
        if (data.walletBalance < plan.price)
            return showFeedback("error", t.insufficientFunds);
        if (busyAction) return;

        const accepted = await confirm({
            title: say("Confirm membership purchase?", "تأكيد شراء العضوية؟"),
            message: `${plan.name} · ${plan.durationMonths} ${t.planDuration} (${plan.discountPercent}% ${t.discount})\n${say("Amount to pay from wallet", "المبلغ المطلوب دفعه من المحفظة")}: ${money(plan.price)}`,
            confirmLabel: say("Confirm & Pay", "تأكيد والدفع"),
            cancelLabel: say("Cancel", "إلغاء"),
        });
        if (!accepted) return;
        setBusyAction(true);
        try {
            await subscribeMemberPlan(plan.id);
            await refreshDashboard();
            showFeedback("success", t.membershipSuccess);
        } catch (err) {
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
    };

    const enrollProgram = async (program) => {
        if (data.enrolledPrograms.includes(program.id)) return;
        if (program.enrolled >= program.capacity) return;
        if (data.walletBalance < program.price)
            return showFeedback("error", t.insufficientFunds);
        if (busyAction) return;

        const accepted = await confirm({
            title: say("Confirm program enrollment?", "تأكيد التسجيل في البرنامج؟"),
            message: `${program.name} · ${say("Coach", "المدرب")} ${program.coachName}\n${say("Amount to pay from wallet", "المبلغ المطلوب دفعه من المحفظة")}: ${money(program.price)}`,
            confirmLabel: say("Confirm & Pay", "تأكيد والدفع"),
            cancelLabel: say("Cancel", "إلغاء"),
        });
        if (!accepted) return;
        setBusyAction(true);
        try {
            await enrollMemberProgram(program.id);
            await refreshDashboard();
            showFeedback("success", t.enrollmentSuccess);
        } catch (err) {
            showFeedback("error", err.message || "Enrollment failed.");
        } finally {
            setBusyAction(false);
        }
    };

    const submitRating = async (event, coach) => {
        event.preventDefault();
        const value = ratingValues[coach.id] || { score: "0", comment: "" };
        if (Number(value.score) < 1 || Number(value.score) > 5)
            return showFeedback("error", t.ratingRequired);
        if (String(value.comment).trim().length < 5)
            return showFeedback("error", t.commentRequired);
        if (busyAction) return;

        const existing = data.ratings.find(
            (rating) => rating.coachId === coach.id,
        );
        setBusyAction(true);
        setSavingRatingCoachId(coach.id);
        try {
            const response = await submitMemberCoachRating({
                coachId: coach.id,
                score: Number(value.score),
                comment: value.comment.trim(),
            });
            const savedRating = response?.rating;
            if (!savedRating || Number(savedRating.coach_id) !== coach.id) {
                throw new Error("The updated rating was not returned by the server.");
            }

            const savedScore = Number(savedRating.score);
            const savedComment = String(savedRating.comment || "");
            const savedDate = savedRating.created_at
                ? new Date(savedRating.created_at)
                : null;
            const savedRatingDate =
                savedDate && Number.isFinite(savedDate.getTime())
                    ? savedDate.toISOString().slice(0, 10)
                    : "";
            const previousCount = Number(coach.ratingCount) || 0;
            const nextCount = existing ? previousCount : previousCount + 1;
            const nextAverage = nextCount
                ? ((Number(coach.averageRating) || 0) * previousCount -
                    (existing ? Number(existing.score) || 0 : 0) +
                    savedScore) /
                  nextCount
                : savedScore;

            setMemberData((current) => ({
                ...current,
                ratings: [
                    {
                        id: `${savedRating.member_id}-${savedRating.coach_id}`,
                        coachId: Number(savedRating.coach_id),
                        coachName: coach.name,
                        score: savedScore,
                        comment: savedComment,
                        date: savedRatingDate,
                    },
                    ...current.ratings.filter(
                        (rating) => rating.coachId !== coach.id,
                    ),
                ],
                rateableCoaches: current.rateableCoaches.map((item) =>
                    item.id === coach.id
                        ? {
                              ...item,
                              averageRating: nextAverage,
                              ratingCount: nextCount,
                          }
                        : item,
                ),
            }));
            setRatingValues((current) => ({
                ...current,
                [coach.id]: {
                    score: String(savedScore),
                    comment: savedComment,
                },
            }));
            setEditingRatingCoachId(null);
            showFeedback("success", existing ? t.ratingUpdated : t.ratingSuccess);
        } catch (err) {
            showFeedback("error", err.message || "Rating submission failed.");
        } finally {
            setSavingRatingCoachId(null);
            setBusyAction(false);
        }
    };

    const renderProgramCard = (program, isEnrolled = false) => {
        const isFull = program.enrolled >= program.capacity;
        const upcomingSessions = (program.sessions || []).filter((session) => session.status === "scheduled");
        const sessionDate = program.nextSession ? new Date(program.nextSession).toLocaleString(
            lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB",
            { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" },
        ) : null;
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
                {!isEnrolled && sessionDate && <div className="member-program-next">
                    <small>
                        {isEnrolled
                            ? t.nextSessionLabel
                            : say("Next session", "الجلسة القادمة")}
                    </small>
                    <span>{sessionDate}</span>
                </div>}
                {isEnrolled ? (
                    <>
                    <div className="member-enrolled-status">
                        <span className="member-enrolled-check">✓</span>
                        <strong>{t.enrolled}</strong>
                        <span>
                            {money(program.amountPaid ?? program.price)} · {say("Paid", "مدفوع")}
                        </span>
                    </div>
                    <div className="member-program-sessions">
                        <strong>{say("Upcoming sessions", "الجلسات القادمة")}</strong>
                        {upcomingSessions.length ? upcomingSessions.map((session) => (
                            <div className="member-program-session" key={`${program.id}-${session.sessionNumber}`}>
                                <span>{dateLabel(session.date, lang)} · {session.startTime}–{session.endTime}</span>
                                <small>{session.court}</small>
                            </div>
                        )) : <small>{say("No sessions scheduled yet.", "لم يتم تحديد جلسات بعد.")}</small>}
                    </div>
                    </>
                ) : (
                    <div className="member-program-action">
                        <div>
                            <strong>{money(program.price)}</strong>
                            {program.discountPercent > 0 && (
                                <small>
                                    <del>{money(program.basePrice)}</del>{" "}
                                    {say(`${program.discountPercent}% membership discount`, `خصم عضوية ${program.discountPercent}%`)}
                                </small>
                            )}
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
            return <MemberTeamsTournaments lang={lang} onDataChanged={refreshDashboard} />;
        }
        if (section === "notifications")
            return (
                <SharedNotificationCenter
                    lang={lang}
                    items={(data.notifications || []).map((notification) => ({
                        id: notification.rawId || notification.id,
                        title: lang === "ar"
                            ? notification.titleAr || notification.title
                            : notification.title,
                        body: lang === "ar"
                            ? notification.detailAr || notification.detail
                            : notification.detail,
                        date: notification.date || notification.sentAt,
                        read: !notification.unread,
                    }))}
                    onRead={async (notifId) => {
                        try {
                            await markMemberNotificationRead(notifId);
                            setMemberData((current) => ({
                                ...current,
                                notifications: (current.notifications || []).map((item) =>
                                    (item.rawId || item.id) === notifId
                                        ? { ...item, unread: false }
                                        : item,
                                ),
                            }));
                        } catch (err) {
                            showFeedback("error", err.message);
                        }
                    }}
                    onReadAll={async () => {
                        try {
                            await markAllMemberNotificationsRead();
                            setMemberData((current) => ({
                                ...current,
                                notifications: (current.notifications || []).map((notification) => ({
                                    ...notification,
                                    unread: false,
                                })),
                            }));
                        } catch (err) {
                            showFeedback("error", err.message);
                        }
                    }}
                />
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
                                    setDurationHours("0");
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
                                    setDurationHours("0");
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
                                    setDurationHours("0");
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
                        <div className="member-duration-summary" aria-live="polite">
                            <span>{t.duration}</span>
                            <strong>{selectedHourCount} {selectedHourCount === 1 ? say("hour", "ساعة") : t.hours}</strong>
                            <small>{selectedHourCount > 0
                                ? say("Selected hours are consecutive. Tap a green hour to extend or shorten the range.", "الساعات المختارة متتالية. اضغط ساعة خضراء لتمديد الفترة أو تقصيرها.")
                                : say("Tap a green hour to start selecting your booking time.", "اضغط على ساعة خضراء لبدء اختيار موعد الحجز.")}</small>
                        </div>
                        <label>
                            {t.time}
                            <div className="member-selected-time" aria-live="polite">
                                {displayedSelectedTime
                                    ? formatSlotHour(displayedSelectedTime) + " – " + selectedEndTime
                                    : t.chooseTime}
                            </div>
                        </label>
                        {loadingSlots && <p className="member-slot-feedback">{say("Loading hourly availability...", "جارٍ تحميل المواعيد بالساعة...")}</p>}
                        {slotError && <p className="member-slot-feedback member-slot-feedback--error" role="alert">{slotError}</p>}
                        {selectedCourt && !loadingSlots && !slotError && dailySlots.length > 0 && (
                            <div className="member-hourly-availability">
                                <div className="member-hourly-legend" aria-label={say("Slot status", "حالة الموعد")}>
                                    {["available", "booked", "maintenance", "training", "match"].map((status) => (
                                        <span key={status} className={"member-hourly-legend-item member-hourly-legend-item--" + status}>
                                            <i aria-hidden="true" />
                                            {slotStatusCopy[status][lang === "ar" ? 1 : 0]}
                                        </span>
                                    ))}
                                </div>
                                <div className="member-hourly-grid" role="group" aria-label={t.time}>
                                    {dailySlots.map((slot) => {
                                        const canBook = slot.status === "available" && durationSlots.includes(slot.start_time);
                                        const knownStatus = Object.hasOwn(slotStatusCopy, slot.status) ? slot.status : "unavailable";
                                        const isSelected = selectedSlotIndex >= 0 &&
                                            slot.slot_index >= dailySlots[selectedSlotIndex].slot_index &&
                                            slot.slot_index < dailySlots[selectedSlotIndex].slot_index + selectedHourCount;
                                        const statusKey = knownStatus;
                                        const statusText = slotStatusCopy[knownStatus][lang === "ar" ? 1 : 0];
                                        return (
                                            <button
                                                key={slot.slot_index}
                                                type="button"
                                                className={"member-hour-slot member-hour-slot--" + statusKey + (isSelected ? " is-selected" : "")}
                                                disabled={!canBook}
                                                aria-pressed={isSelected}
                                                onClick={() => toggleHourlySlot(slot)}
                                            >
                                                <strong>{formatSlotHour(slot.start_time)} – {formatSlotHour(slot.end_time)}</strong>
                                                <span>{statusText}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                        {selectedCourt && !loadingSlots && !slotError && dailySlots.length === 0 && (
                            <p className="member-slot-feedback">{say("No hourly slots were returned for this date.", "لم يتم إرجاع مواعيد لهذا التاريخ.")}</p>
                        )}
                        {filteredCourts.length === 0 && (
                            <p className="member-empty">{t.noCourts}</p>
                        )}
                        {selectedCourt && (
                            <div className="member-price-summary">
                                <div>
                                    <span>
                                        {t.hourlyPrice} - {selectedHourCount}{" "}
                                        {selectedHourCount === 1 ? say("hour", "ساعة") : t.hours}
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
                                        {t.finalPrice} ({selectedHourCount}h)
                                    </span>
                                    <strong>{money(bookingFinalPrice)}</strong>
                                </div>
                            </div>
                        )}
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
                                                onCancel={() => void cancelBooking(booking)}
                                                cancelLabel={t.cancelBooking}
                                                cancelledLabel={t.cancelledStatus}
                                                paidAtLabel={t.paidAt}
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
                                                cancelledAtLabel={t.cancelledAt}
                                            />
                                        ))
                                    ) : (
                                        <p className="member-empty">{t.noCancelledBookings}</p>
                                    )}
                                </div>
                            </div>
                        )}
                    </section>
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
                                            {walletTransactionText(transaction.type, transaction.description, lang)}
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
                        <label className="member-rating-filter">
                            <span>{t.filterRatingsBySport}</span>
                            <select
                                value={ratingSportFilter}
                                onChange={(event) => setRatingSportFilter(event.target.value)}
                            >
                                <option value="all">{t.allSports}</option>
                                {ratingSports.map((sport) => (
                                    <option key={sport} value={sport}>{sport}</option>
                                ))}
                            </select>
                        </label>
                        <div className="member-rating-grid">
                            {filteredRateableCoaches.length ? filteredRateableCoaches.map((coach) => {
                                const existing = data.ratings.find(
                                    (rating) => rating.coachId === coach.id,
                                );
                                const isSavingRating = savingRatingCoachId === coach.id;
                                const value = ratingValues[coach.id] || {
                                    score:
                                        editingRatingCoachId === coach.id && existing
                                            ? String(existing.score)
                                            : "0",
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
                                            {coach.ratingCount > 0 ? (
                                                <p className="member-coach-rating-summary">
                                                    <RatingStars
                                                        value={coach.averageRating}
                                                        label={lang === "ar" ? `متوسط تقييم ${coach.name}` : `${coach.name}'s average rating`}
                                                    />
                                                    <span>
                                                        {coach.averageRating.toFixed(1)} / 5
                                                        {" · "}
                                                        {coach.ratingCount} {lang === "ar" ? "تقييماً" : "ratings"}
                                                    </span>
                                                </p>
                                            ) : (
                                                <small>{t.noCoachRatings}</small>
                                            )}
                                        </div>
                                        {existing && editingRatingCoachId !== coach.id ? (
                                            <div className="member-rating-submitted">
                                                <label>
                                                    {t.rating}
                                                    <RatingStars
                                                        value={existing.score}
                                                        label={lang === "ar" ? `تقييم ${coach.name}` : `Rating for ${coach.name}`}
                                                    />
                                                </label>
                                                <label>
                                                    {t.comment}
                                                    <p className="member-rating-comment">{existing.comment || "—"}</p>
                                                </label>
                                                <button
                                                    className="member-button member-button--primary"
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
                                                aria-busy={isSavingRating}
                                                onSubmit={(event) =>
                                                    submitRating(event, coach)
                                                }
                                            >
                                                <label>
                                                    {t.rating}
                                                    <RatingStars
                                                        interactive
                                                        disabled={isSavingRating}
                                                        value={Number(value.score)}
                                                        label={t.rating}
                                                        getStarLabel={(star) =>
                                                            lang === "ar"
                                                                ? `${star} من 5`
                                                                : `${star} out of 5`
                                                        }
                                                        onChange={(star) =>
                                                            setRatingValues((current) => ({
                                                                ...current,
                                                                [coach.id]: {
                                                                    ...value,
                                                                    score: String(star),
                                                                },
                                                            }))
                                                        }
                                                    />
                                                </label>
                                                <label>
                                                    {t.comment}
                                                    <textarea
                                                        rows="3"
                                                        maxLength="500"
                                                        minLength="5"
                                                        disabled={isSavingRating}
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
                                                    disabled={isSavingRating}
                                                >
                                                    {isSavingRating && (
                                                        <span
                                                            className="member-btn-spinner"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                    {isSavingRating
                                                        ? t.savingRating
                                                        : existing
                                                          ? t.saveRating
                                                          : t.submitRating}
                                                </button>
                                                {existing && (
                                                    <button
                                                        className="member-text-button"
                                                        type="button"
                                                        disabled={isSavingRating}
                                                        onClick={() => setEditingRatingCoachId(null)}
                                                    >
                                                        {t.cancelEdit}
                                                    </button>
                                                )}
                                            </form>
                                        )}
                                    </article>
                                );
                            }) : (
                                <p className="member-empty">{t.noCoachesForSport}</p>
                            )}
                        </div>
                    </section>
                </div>
            );
        return (
            <>
                <DashboardWelcome
                    eyebrow={t.overview}
                    title={
                        lang === "ar"
                            ? `أهلاً بيك يا ${firstName}`
                            : `Welcome back, ${firstName}`
                    }
                    description={t.overviewSub}
                    actions={[
                        { label: t.book, onClick: () => setSection("courtSearch") },
                        { label: t.browse, onClick: () => setSection("training") },
                    ]}
                />
                <section className="member-stat-grid" aria-label={t.overview}>
                    <DashboardMetric
                        label={t.balance}
                        value={money(data.walletBalance)}
                        icon="wallet"
                        accent="#16a34a"
                        actionLabel={lang === "ar" ? "تفاصيل المحفظة" : "Wallet details"}
                        onClick={() => setSection("wallet")}
                    />
                    <DashboardMetric
                        label={t.activePlan}
                        value={activeMembership?.name || t.noActivePlan}
                        sub={`${activeMembership?.discountPercent || 0}% ${t.discount}`}
                        icon="membership"
                        accent="#d97706"
                        actionLabel={t.membership}
                        onClick={() => setSection("membership")}
                    />
                    <DashboardMetric
                        label={t.upcoming}
                        value={upcomingBookings.length.toString().padStart(2, "0")}
                        icon="bookings"
                        accent="#365cf5"
                        actionLabel={t.viewBookings}
                        onClick={() => setSection("bookings")}
                    />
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
                                                onCancel={() => void cancelBooking(booking)}
                                                cancelLabel={t.cancelBooking}
                                                cancelledLabel={t.cancelledStatus}
                                                paidAtLabel={t.paidAt}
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
        <div className="member-app dashboard-shell" dir={isRtl ? "rtl" : "ltr"} lang={lang}>
            <AnimatedBackground />
            <DashboardSidebar
                role="member"
                roleLabel={t.member}
                displayName={displayName}
                items={nav.map((id) => ({
                    id,
                    label: t[id],
                    icon: <DashboardIcon name={id} />,
                    badge: id === "notifications" ? unreadNotificationCount : 0,
                }))}
                activeId={section}
                open={menuOpen}
                lang={lang}
                onNavigate={setSection}
                onToggleLang={onToggleLang}
                darkMode={darkMode}
                onToggleDark={onToggleDark}
                onLogout={onLogout}
                onClose={() => setMenuOpen(false)}
                onUserUpdated={onUserUpdated}
            />
            <div className="member-main-wrap">
                <header className="member-topbar">
                    <button
                        type="button"
                        className="member-menu-toggle"
                        onClick={() => setMenuOpen((p) => !p)}
                        aria-label={lang === "ar" ? "فتح القائمة" : "Open navigation"}
                    >
                        <DashboardIcon name="menu" />
                    </button>
                    <div className="member-brand member-topbar-brand">
                        <img src={logo} alt="ClubHub" />
                        <strong>ClubHub</strong>
                    </div>
                    <div className="member-topbar-actions">
                        <button
                            type="button"
                            className="member-header-control"
                            onClick={onToggleLang}
                            aria-label={lang === "en" ? "Change language to Arabic" : "Change language to English"}
                            title={lang === "en" ? "العربية" : "English"}
                        >
                            <DashboardIcon name="globe" />
                        </button>
                        <button
                            type="button"
                            className="member-header-control"
                            onClick={onToggleDark}
                            aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
                            title={darkMode ? (lang === "ar" ? "الوضع الفاتح" : "Light mode") : (lang === "ar" ? "الوضع الداكن" : "Dark mode")}
                        >
                            <DashboardIcon name={darkMode ? "sun" : "moon"} />
                        </button>
                        <button
                            type="button"
                            className="member-notification-button"
                            aria-label={t.notifications}
                            onClick={() => {
                                setSection("notifications");
                                setMenuOpen(false);
                            }}
                        >
                            <DashboardIcon name="notifications" />
                            {unreadNotificationCount > 0 && (
                                <i aria-label={`${unreadNotificationCount} ${t.unread}`} />
                            )}
                        </button>
                    </div>
                </header>
                <main className="member-main">
                    <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
                        <button type="button" className="member-header-control member-refresh-button" onClick={refreshCurrentPage} disabled={refreshingDashboard}>
                            <DashboardIcon name="refresh" /> {refreshingDashboard ? say("Refreshing…", "جارٍ التحديث…") : say("Refresh", "تحديث")}
                        </button>
                    </div>
                    <FeedbackMessage
                        feedback={feedback}
                        onClose={() => setFeedback(null)}
                        lang={lang}
                    />
                    {section !== "overview" && section !== "notifications" && (
                        <div className="member-page-title">
                            <div>
                                <h2>{t[section]}</h2>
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
                        <div key={sectionRefreshKey}>{renderContent()}</div>
                    )}
                </main>
            </div>
        </div>
    );
}
