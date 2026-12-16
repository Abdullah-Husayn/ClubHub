const labels = {
    en: {
        topup: "Wallet top-up",
        withdrawal: "Wallet withdrawal",
        booking: "Court booking",
        training: "Training program payment",
        refund: "Booking refund",
        membership: "Membership payment",
        tournamentFee: "Tournament entry fee",
        earning: "Training program earning",
        tournamentPrize: "Tournament prize",
        tournamentRefund: "Tournament entry refund",
        transaction: "Wallet transaction",
    },
    ar: {
        topup: "شحن المحفظة",
        withdrawal: "سحب من المحفظة",
        booking: "حجز ملعب",
        training: "رسوم برنامج تدريبي",
        refund: "استرداد قيمة الحجز",
        membership: "رسوم العضوية",
        tournamentFee: "رسوم الاشتراك في البطولة",
        earning: "أرباح برنامج تدريبي",
        tournamentPrize: "جائزة البطولة",
        tournamentRefund: "استرداد رسوم البطولة",
        transaction: "معاملة المحفظة",
    },
};

export function walletTransactionText(type, description, lang = "en") {
    const key = String(type || "").toLowerCase().replaceAll("-", "_");
    const detail = String(description || "").toLowerCase();
    let label = "transaction";

    if (["topup", "top_up"].includes(key)) label = "topup";
    else if (key === "withdrawal") label = "withdrawal";
    else if (key === "booking_refund") label = "refund";
    else if (key === "membership_fee") label = "membership";
    else if (key === "tournament_fee") label = "tournamentFee";
    else if (key === "booking_fee") label = detail.startsWith("training:") ? "training" : "booking";
    else if (key === "earning") {
        label = detail.startsWith("tournament prize")
            ? "tournamentPrize"
            : detail.startsWith("tournament entry refund")
                ? "tournamentRefund"
                : "earning";
    }

    return labels[lang === "ar" ? "ar" : "en"][label];
}
