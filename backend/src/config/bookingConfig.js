import dotenv from 'dotenv';
dotenv.config();

/**
 * ============================================================================
 * BOOKING AND HOLD CONFIGURATION
 * ============================================================================
 * Centralized configuration for court operating hours and hold lifecycles.
 * Fixed one-hour slots between opening hours 08:00 and 24:00.
 * ============================================================================
 */

export const BOOKING_CONFIG = {
    // Opening hour (08:00)
    OPENING_HOUR: parseInt(process.env.OPENING_HOUR || '8', 10),
    // Closing hour (24:00)
    CLOSING_HOUR: parseInt(process.env.CLOSING_HOUR || '24', 10),
    // Fixed slot duration in minutes
    SLOT_DURATION_MINUTES: parseInt(process.env.SLOT_DURATION_MINUTES || '60', 10),
    // Hold lifetime in seconds (default: 60 seconds)
    HOLD_SECONDS: parseInt(process.env.HOLD_SECONDS || '60', 10),
};

export default BOOKING_CONFIG;
