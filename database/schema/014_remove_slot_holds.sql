-- Slot holds and their temporary confirmation API are retired.
IF OBJECT_ID('dbo.sp_hold_slot', 'P') IS NOT NULL DROP PROCEDURE dbo.sp_hold_slot;
IF OBJECT_ID('dbo.sp_confirm_hold', 'P') IS NOT NULL DROP PROCEDURE dbo.sp_confirm_hold;
IF OBJECT_ID('dbo.sp_release_hold', 'P') IS NOT NULL DROP PROCEDURE dbo.sp_release_hold;
IF OBJECT_ID('dbo.sp_get_hold', 'P') IS NOT NULL DROP PROCEDURE dbo.sp_get_hold;
IF OBJECT_ID('dbo.sp_get_court_slots', 'P') IS NOT NULL DROP PROCEDURE dbo.sp_get_court_slots;

IF OBJECT_ID('dbo.[slot_hold]', 'U') IS NOT NULL
    DROP TABLE dbo.[slot_hold];
