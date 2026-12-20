import { getDbPool, sql } from '../config/db.js';

/**
 * ============================================================================
 * DATA ACCESS LAYER: Memberships (Task 5)
 * ============================================================================
 */

// In-Memory Dev Store for fallback
const devPlans = [
    { plan_id: 1, name: 'Bronze Plan (Monthly)', price: 300.00, duration_months: 1, discount_percentage: 10.00 },
    { plan_id: 2, name: 'Silver Plan (Quarterly)', price: 750.00, duration_months: 3, discount_percentage: 15.00 },
    { plan_id: 3, name: 'Gold Plan (Semi-Annual)', price: 1350.00, duration_months: 6, discount_percentage: 25.00 },
    { plan_id: 4, name: 'Platinum VIP (Annual)', price: 2400.00, duration_months: 12, discount_percentage: 35.00 },
];
const devSubscriptions = [];

export async function getMembershipPlansFromDb() {
    const pool = await getDbPool();
    if (pool) {
        const result = await pool.request().query(`
            SELECT plan_id, name, price, duration_months, discount_percentage
            FROM dbo.[membership_plan]
            ORDER BY price ASC
        `);
        return result.recordset;
    }
    return devPlans;
}

export async function createMembershipPlanInDb(plan) {
    const pool = await getDbPool();
    if (!pool) {
        const next = Math.max(0, ...devPlans.map((item) => item.plan_id)) + 1;
        const created = {
            plan_id: next,
            name: plan.name,
            price: plan.price,
            duration_months: plan.durationMonths,
            discount_percentage: plan.discountPercentage,
        };
        devPlans.push(created);
        return created;
    }
    const result = await pool.request()
        .input('action', sql.VarChar(10), 'add')
        .input('plan_id', sql.Int, null)
        .input('name', sql.NVarChar(100), plan.name)
        .input('price', sql.Decimal(10, 2), plan.price)
        .input('duration_months', sql.Int, plan.durationMonths)
        .input('discount_percentage', sql.Decimal(5, 2), plan.discountPercentage)
        .execute('dbo.sp_manage_membership_plan');
    return result.recordset[0];
}

export async function removeMembershipPlanFromDb(planId) {
    const pool = await getDbPool();
    if (!pool) {
        if (devSubscriptions.some((subscription) => subscription.plan_id === Number(planId))) {
            const error = new Error('PLAN_IN_USE');
            error.code = 'PLAN_IN_USE';
            throw error;
        }
        const index = devPlans.findIndex((plan) => plan.plan_id === Number(planId));
        if (index < 0) return false;
        devPlans.splice(index, 1);
        return true;
    }
    const result = await pool.request()
        .input('action', sql.VarChar(10), 'remove')
        .input('plan_id', sql.Int, planId)
        .input('name', sql.NVarChar(100), null)
        .input('price', sql.Decimal(10, 2), null)
        .input('duration_months', sql.Int, null)
        .input('discount_percentage', sql.Decimal(5, 2), null)
        .execute('dbo.sp_manage_membership_plan');
    return result.recordset[0]?.removed === 1;
}

export async function subscribeMembershipInDb({ memberId, planId }) {
    const pool = await getDbPool();
    if (pool) {
        try {
            const result = await pool.request()
                .input('member_id', sql.Int, memberId)
                .input('plan_id', sql.Int, planId)
                .execute('dbo.sp_subscribe_membership');
            return result.recordset[0];
        } catch (err) {
            const error = new Error(err.message);
            if (err.message.includes('ACTIVE_MEMBERSHIP_ALREADY_EXISTS')) {
                error.code = 'ACTIVE_MEMBERSHIP_ALREADY_EXISTS';
            } else if (err.message.includes('INSUFFICIENT_WALLET_BALANCE')) {
                error.code = 'INSUFFICIENT_WALLET_BALANCE';
            } else if (err.message.includes('PLAN_NOT_FOUND')) {
                error.code = 'PLAN_NOT_FOUND';
            }
            throw error;
        }
    }

    // Fallback: Check if user already has an active subscription
    const existing = devSubscriptions.find(s => s.member_id === memberId && s.status === 'active');
    if (existing) {
        const err = new Error('ACTIVE_MEMBERSHIP_ALREADY_EXISTS');
        err.code = 'ACTIVE_MEMBERSHIP_ALREADY_EXISTS';
        throw err;
    }

    const plan = devPlans.find(p => p.plan_id === parseInt(planId, 10));
    if (!plan) {
        const err = new Error('PLAN_NOT_FOUND');
        err.code = 'PLAN_NOT_FOUND';
        throw err;
    }

    const start = new Date();
    const end = new Date();
    end.setMonth(end.getMonth() + plan.duration_months);

    const sub = {
        subscription_id: devSubscriptions.length + 1,
        member_id: memberId,
        plan_id: plan.plan_id,
        plan_name: plan.name,
        discount_percentage: plan.discount_percentage,
        start_date: start.toISOString().split('T')[0],
        end_date: end.toISOString().split('T')[0],
        status: 'active',
        updated_wallet_balance: 0.00,
    };
    devSubscriptions.push(sub);
    return sub;
}

export async function getActiveMembershipFromDb(memberId) {
    const pool = await getDbPool();
    if (pool) {
        const result = await pool.request()
            .input('member_id', sql.Int, memberId)
            .query(`
                SELECT mm.subscription_id, mm.member_id, p.plan_id, p.name AS plan_name,
                       p.discount_percentage, mm.start_date, mm.end_date, mm.status
                FROM dbo.[member_membership] mm
                JOIN dbo.[membership_plan] p ON mm.plan_id = p.plan_id
                WHERE mm.member_id = @member_id
                  AND mm.status = 'active'
                  AND mm.end_date >= CAST(GETUTCDATE() AS DATE)
            `);
        return result.recordset[0] || null;
    }
    return devSubscriptions.find(s => s.member_id === memberId && s.status === 'active') || null;
}

export async function cancelMembershipInDb(memberId) {
    const pool = await getDbPool();
    if (pool) {
        const result = await pool.request()
            .input('member_id', sql.Int, memberId)
            .query(`
                UPDATE dbo.[member_membership]
                SET status = 'cancelled'
                WHERE member_id = @member_id AND status = 'active';

                SELECT @@ROWCOUNT AS affected_rows;
            `);
        return result.recordset[0].affected_rows > 0;
    }
    const sub = devSubscriptions.find(s => s.member_id === memberId && s.status === 'active');
    if (sub) {
        sub.status = 'cancelled';
        return true;
    }
    return false;
}
