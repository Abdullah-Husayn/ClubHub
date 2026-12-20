import {
    getMembershipPlansFromDb,
    subscribeMembershipInDb,
    getActiveMembershipFromDb,
    cancelMembershipInDb,
    createMembershipPlanInDb,
    removeMembershipPlanFromDb,
} from '../../data/membershipDao.js';

/**
 * ============================================================================
 * MEMBERSHIP CONTROLLER (Task 5)
 * ============================================================================
 * Rules:
 * - One active membership per member at a time.
 * - Subscribing to a second active membership is refused.
 * ============================================================================
 */

// GET /api/memberships/plans - List all plans
export async function getPlans(req, res) {
    try {
        const plans = await getMembershipPlansFromDb();
        return res.status(200).json({ count: plans.length, plans });
    } catch (err) {
        console.error('Error fetching plans:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to fetch membership plans.' });
    }
}

export async function createPlan(req, res) {
    const { name, price, durationMonths, discountPercentage } = req.body;
    const amount = Number(price), months = Number(durationMonths), discount = Number(discountPercentage);
    if (!name?.trim() || name.trim().length > 100 || !Number.isFinite(amount) || amount < 0 || !Number.isInteger(months) || months < 1 || !Number.isFinite(discount) || discount < 0 || discount > 100) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Enter a plan name, price, duration, and discount.' });
    }
    try {
        const plan = await createMembershipPlanInDb({ name: name.trim(), price: amount, durationMonths: months, discountPercentage: discount });
        return res.status(201).json({ plan });
    } catch (err) {
        const msg = String(err.message || '');
        if (err.number === 2627 || err.number === 2601 || msg.includes('UNIQUE KEY') || msg.includes('duplicate key')) {
            return res.status(409).json({ code: 'DUPLICATE_PLAN', message: 'A membership plan with this name already exists.' });
        }
        console.error('Create plan error:', err.message);
        return res.status(400).json({ code: 'INVALID_PLAN', message: err.message || 'Could not create this plan.' });
    }
}

export async function removePlan(req, res) {
    const planId = Number(req.params.planId);
    if (!Number.isInteger(planId) || planId <= 0) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Choose a valid plan.' });
    try {
        const removed = await removeMembershipPlanFromDb(planId);
        if (!removed) return res.status(404).json({ code: 'NOT_FOUND', message: 'Membership plan not found.' });
        return res.status(200).json({ removed: true });
    } catch (err) {
        if (err.message.includes('PLAN_IN_USE')) return res.status(409).json({ code: 'PLAN_IN_USE', message: 'This plan has subscriptions and cannot be removed.' });
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Could not remove this plan.' });
    }
}

// GET /api/memberships/my-subscription - Get current member's active plan
export async function getMySubscription(req, res) {
    try {
        const memberId = req.user.userId;
        const subscription = await getActiveMembershipFromDb(memberId);
        return res.status(200).json({
            hasActiveMembership: !!subscription,
            subscription,
        });
    } catch (err) {
        console.error('Error fetching subscription:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: 'Failed to fetch subscription.' });
    }
}

// POST /api/memberships/subscribe - Subscribe to a plan
export async function subscribe(req, res) {
    try {
        const memberId = req.user.userId;
        const { planId } = req.body;

        if (!planId) {
            return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Please provide planId.' });
        }

        const subscription = await subscribeMembershipInDb({
            memberId,
            planId: parseInt(planId, 10),
        });

        return res.status(201).json({
            message: 'Subscribed to membership plan successfully.',
            subscription,
        });
    } catch (err) {
        console.error('Subscription error:', err.message);
        if (err.code === 'ACTIVE_MEMBERSHIP_ALREADY_EXISTS') {
            return res.status(409).json({
                code: 'ACTIVE_MEMBERSHIP_ALREADY_EXISTS',
                message: 'You already have an active membership plan. A second active membership is refused.',
            });
        }
        if (err.code === 'INSUFFICIENT_WALLET_BALANCE') {
            return res.status(402).json({
                code: 'INSUFFICIENT_WALLET_BALANCE',
                message: 'Insufficient wallet balance to subscribe to this plan. Please top up your wallet.',
            });
        }
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}

// POST /api/memberships/cancel - Cancel active subscription
export async function cancel(req, res) {
    try {
        const memberId = req.user.userId;
        const success = await cancelMembershipInDb(memberId);

        if (!success) {
            return res.status(404).json({
                code: 'NO_ACTIVE_MEMBERSHIP',
                message: 'No active membership subscription found to cancel.',
            });
        }

        return res.status(200).json({
            message: 'Active membership cancelled successfully.',
        });
    } catch (err) {
        console.error('Cancel membership error:', err.message);
        return res.status(500).json({ code: 'SERVER_ERROR', message: err.message });
    }
}
