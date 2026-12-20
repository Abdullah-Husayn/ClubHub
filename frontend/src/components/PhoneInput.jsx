/* eslint-disable react-refresh/only-export-components */
import { useState, useRef, useEffect } from "react";
import { countries as countryData } from "countries-list";
import "flag-icons/css/flag-icons.min.css";

const arabicNames = new Intl.DisplayNames(["ar"], { type: "region" });

// Full ISO country and territory list, including calling codes and flags.
export const COUNTRIES = Object.entries(countryData)
    .filter(([, country]) => country.phone?.length)
    .map(([code, country]) => ({
        code,
        dial: `+${country.phone[0]}`,
        en: country.name,
        ar: arabicNames.of(code),
    }))
    .sort((a, b) => a.code === "EG" ? -1 : b.code === "EG" ? 1 : a.en.localeCompare(b.en));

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
    const initialCountry = COUNTRIES.find((country) => String(value || "").trim().startsWith(country.dial)) || COUNTRIES[0];
    const [selectedCountry, setSelectedCountry] = useState(initialCountry); // Egypt default
    const [localNumber, setLocalNumber] = useState(() => {
        const current = String(value || "").trim();
        return current.startsWith(initialCountry.dial) ? current.slice(initialCountry.dial.length).trim() : "";
    });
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
        const raw = e.target.value.replace(/[^\d\s-]/g, "");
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
                <span className={`phone-flag fi fi-${selectedCountry.code.toLowerCase()}`} aria-label={`${selectedCountry.en} flag`} role="img" />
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
                                    <span className={`phone-flag fi fi-${c.code.toLowerCase()}`} aria-label={`${lang === "ar" ? c.ar : c.en} flag`} role="img" />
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
