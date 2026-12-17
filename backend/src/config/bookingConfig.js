import dotenv from 'dotenv';
dotenv.config();

/**
 * ============================================================================
 * BOOKING AND HOLD CONFIGURATION
 * ============================================================================
 * Centralized configuration for court operating hours.
 * Fixed one-hour slots covering the full day, 00:00 through 24:00.
 * ============================================================================
 */

export const BOOKING_CONFIG = {
    // Opening hour (00:00)
    OPENING_HOUR: parseInt(process.env.OPENING_HOUR || '0', 10),
    // Closing hour (24:00)
    CLOSING_HOUR: parseInt(process.env.CLOSING_HOUR || '24', 10),
    // Fixed slot duration in minutes
    SLOT_DURATION_MINUTES: parseInt(process.env.SLOT_DURATION_MINUTES || '60', 10),
};

export default BOOKING_CONFIG;
