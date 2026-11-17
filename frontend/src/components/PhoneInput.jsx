import { useState, useRef, useEffect } from "react";

// ── Country list (flag emoji + dial code + name in EN + AR) ──────────────────
export const COUNTRIES = [
    { code: "EG", dial: "+20",  flag: "🇪🇬", en: "Egypt",        ar: "مصر" },
    { code: "JO", dial: "+962", flag: "🇯🇴", en: "Jordan",       ar: "الأردن" },
    { code: "SA", dial: "+966", flag: "🇸🇦", en: "Saudi Arabia", ar: "السعودية" },
    { code: "AE", dial: "+971", flag: "🇦🇪", en: "UAE",          ar: "الإمارات" },
    { code: "KW", dial: "+965", flag: "🇰🇼", en: "Kuwait",       ar: "الكويت" },
    { code: "QA", dial: "+974", flag: "🇶🇦", en: "Qatar",        ar: "قطر" },
    { code: "BH", dial: "+973", flag: "🇧🇭", en: "Bahrain",      ar: "البحرين" },
    { code: "OM", dial: "+968", flag: "🇴🇲", en: "Oman",         ar: "عُمان" },
    { code: "LB", dial: "+961", flag: "🇱🇧", en: "Lebanon",      ar: "لبنان" },
    { code: "SY", dial: "+963", flag: "🇸🇾", en: "Syria",        ar: "سوريا" },
    { code: "IQ", dial: "+964", flag: "🇮🇶", en: "Iraq",         ar: "العراق" },
    { code: "PS", dial: "+970", flag: "🇵🇸", en: "Palestine",    ar: "فلسطين" },
    { code: "YE", dial: "+967", flag: "🇾🇪", en: "Yemen",        ar: "اليمن" },
    { code: "LY", dial: "+218", flag: "🇱🇾", en: "Libya",        ar: "ليبيا" },
    { code: "TN", dial: "+216", flag: "🇹🇳", en: "Tunisia",      ar: "تونس" },
    { code: "MA", dial: "+212", flag: "🇲🇦", en: "Morocco",      ar: "المغرب" },
    { code: "DZ", dial: "+213", flag: "🇩🇿", en: "Algeria",      ar: "الجزائر" },
    { code: "SD", dial: "+249", flag: "🇸🇩", en: "Sudan",        ar: "السودان" },
    { code: "SO", dial: "+252", flag: "🇸🇴", en: "Somalia",      ar: "الصومال" },
    { code: "MR", dial: "+222", flag: "🇲🇷", en: "Mauritania",   ar: "موريتانيا" },
    { code: "TR", dial: "+90",  flag: "🇹🇷", en: "Turkey",       ar: "تركيا" },
    { code: "US", dial: "+1",   flag: "🇺🇸", en: "USA",          ar: "أمريكا" },
    { code: "GB", dial: "+44",  flag: "🇬🇧", en: "UK",           ar: "بريطانيا" },
    { code: "DE", dial: "+49",  flag: "🇩🇪", en: "Germany",      ar: "ألمانيا" },
    { code: "FR", dial: "+33",  flag: "🇫🇷", en: "France",       ar: "فرنسا" },
    { code: "IN", dial: "+91",  flag: "🇮🇳", en: "India",        ar: "الهند" },
    { code: "PK", dial: "+92",  flag: "🇵🇰", en: "Pakistan",     ar: "باكستان" },
];

/**
 * @param {{
 *   value: string,
 *   onChange: (fullNumber: string) => void,
 *   disabled?: boolean,
 *   hasError?: boolean,
 *   lang?: "en" | "ar",
 *   placeholder?: string,
 * }} props
 */
export default function PhoneInput({
    value,
    onChange,
    disabled = false,
    hasError = false,
    lang = "en",
    placeholder,
}) {
    const [selectedCountry, setSelectedCountry] = useState(COUNTRIES[0]); // Egypt default
    const [localNumber, setLocalNumber] = useState("");
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");
    const dropdownRef = useRef(null);
    const searchRef = useRef(null);

    const isRtl = lang === "ar";

    // Keep parent in sync whenever country or local number changes
    useEffect(() => {
        const full = localNumber.trim()
            ? `${selectedCountry.dial} ${localNumber.trim()}`
            : "";
        onChange(full);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedCountry, localNumber]);

    // Close dropdown on outside click
    useEffect(() => {
        if (!open) return;
        const handler = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setOpen(false);
                setSearch("");
            }
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, [open]);

    // Focus search input when dropdown opens
    useEffect(() => {
        if (open && searchRef.current) searchRef.current.focus();
    }, [open]);

    const filtered = search.trim()
        ? COUNTRIES.filter((c) => {
              const q = search.toLowerCase();
              return (
                  c.en.toLowerCase().includes(q) ||
                  c.ar.includes(search) ||
                  c.dial.includes(q) ||
                  c.code.toLowerCase().includes(q)
              );
          })
        : COUNTRIES;

    const handleSelect = (country) => {
        setSelectedCountry(country);
        setOpen(false);
        setSearch("");
    };

    const handleNumberChange = (e) => {
        // Allow only digits, spaces, dashes
        const raw = e.target.value.replace(/[^\d\s\-]/g, "");
        setLocalNumber(raw);
    };

    return (
        <div className="phone-input-wrapper" ref={dropdownRef} dir="ltr">
            {/* Country trigger button */}
            <button
                type="button"
                className={`phone-country-btn ${hasError ? "has-error" : ""} ${open ? "phone-country-btn--open" : ""}`}
                onClick={() => !disabled && setOpen((p) => !p)}
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={open}
                tabIndex={0}
            >
                <span className="phone-flag">{selectedCountry.flag}</span>
                <span className="phone-dial">{selectedCountry.dial}</span>
                <svg
                    className={`phone-chevron ${open ? "phone-chevron--up" : ""}`}
                    width="12" height="12" viewBox="0 0 24 24"
                    fill="none" stroke="currentColor" strokeWidth="2.5"
                    strokeLinecap="round" strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <polyline points="6 9 12 15 18 9" />
                </svg>
            </button>

            {/* Local number input */}
            <input
                type="tel"
                className={`form-input phone-number-input ${hasError ? "has-error" : ""}`}
                placeholder={placeholder || "7X XXX XXXX"}
                value={localNumber}
                onChange={handleNumberChange}
                disabled={disabled}
                autoComplete="tel-national"
                inputMode="tel"
                dir="ltr"
            />

            {/* Dropdown */}
            {open && (
                <div className="phone-dropdown" role="listbox">
                    {/* Search box */}
                    <div className="phone-search-wrapper">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                            strokeLinejoin="round" className="phone-search-icon" aria-hidden="true">
                            <circle cx="11" cy="11" r="8" />
                            <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                        <input
                            ref={searchRef}
                            type="text"
                            className="phone-search-input"
                            placeholder={isRtl ? "ابحث عن الدولة..." : "Search country..."}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    {/* Country list */}
                    <ul className="phone-country-list">
                        {filtered.length === 0 ? (
                            <li className="phone-no-results">
                                {isRtl ? "لا توجد نتائج" : "No results"}
                            </li>
                        ) : (
                            filtered.map((c) => (
                                <li
                                    key={c.code}
                                    role="option"
                                    aria-selected={c.code === selectedCountry.code}
                                    className={`phone-country-item ${c.code === selectedCountry.code ? "phone-country-item--active" : ""}`}
                                    onClick={() => handleSelect(c)}
                                    onKeyDown={(e) => e.key === "Enter" && handleSelect(c)}
                                    tabIndex={0}
                                >
                                    <span className="phone-flag">{c.flag}</span>
                                    <span className="phone-country-name">
                                        {lang === "ar" ? c.ar : c.en}
                                    </span>
                                    <span className="phone-country-dial">{c.dial}</span>
                                </li>
                            ))
                        )}
                    </ul>
                </div>
            )}
        </div>
    );
}
