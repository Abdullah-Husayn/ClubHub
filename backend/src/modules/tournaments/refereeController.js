import {
    createReferee as createRefereeInDb,
    deleteReferee as deleteRefereeInDb,
    listReferees,
    updateReferee as updateRefereeInDb,
} from '../../data/tournamentDao.js';

const positiveId = value => /^\d+$/.test(String(value)) && Number(value) > 0;

export async function list(req, res) {
    const sportId = req.query.sportId ? Number(req.query.sportId) : null;
    const availableOnly = req.query.availableOnly === 'true' || req.query.availableOnly === '1';

    if (req.query.sportId && !positiveId(req.query.sportId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'sportId must be a positive integer.' });
    }

    try {
        const referees = await listReferees({ sportId, availableOnly });
        return res.json({ count: referees.length, referees });
    } catch (error) {
        console.error('Referee list failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not retrieve referees.' });
    }
}

export async function create(req, res) {
    const { firstName, lastName, phone, salary = 0, sportId, isAvailable = true } = req.body || {};

    if (
        typeof firstName !== 'string' || !firstName.trim() ||
        typeof lastName !== 'string' || !lastName.trim() ||
        typeof phone !== 'string' || !phone.trim() ||
        !positiveId(sportId) ||
        !Number.isFinite(Number(salary)) || Number(salary) < 0
    ) {
        return res.status(400).json({
            code: 'VALIDATION_ERROR',
            message: 'Provide valid firstName, lastName, phone, sportId, and non-negative salary.',
        });
    }

    try {
        const referee = await createRefereeInDb({
            adminUserId: req.user.userId,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            phone: phone.trim(),
            salary: Number(salary),
            sportId: Number(sportId),
            isAvailable: Boolean(isAvailable),
        });
        return res.status(201).json({ referee });
    } catch (error) {
        if (error.message?.includes('SPORT_NOT_FOUND')) {
            return res.status(404).json({ code: 'SPORT_NOT_FOUND', message: 'Sport not found.' });
        }
        if (error.message?.includes('UNAUTHORIZED_ADMIN')) {
            return res.status(403).json({ code: 'FORBIDDEN', message: 'Admin privileges required.' });
        }
        console.error('Referee creation failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not create referee.' });
    }
}

export async function update(req, res) {
    const { refereeId } = req.params;
    if (!positiveId(refereeId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Referee ID must be a positive integer.' });
    }

    const { firstName = null, lastName = null, phone = null, salary = null, sportId = null, isAvailable = null } = req.body || {};

    if (
        (sportId !== null && sportId !== '' && !positiveId(sportId)) ||
        (salary !== null && salary !== '' && (!Number.isFinite(Number(salary)) || Number(salary) < 0))
    ) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Invalid sportId or salary.' });
    }

    try {
        const referee = await updateRefereeInDb({
            adminUserId: req.user.userId,
            refereeId: Number(refereeId),
            firstName: typeof firstName === 'string' ? firstName.trim() : null,
            lastName: typeof lastName === 'string' ? lastName.trim() : null,
            phone: typeof phone === 'string' ? phone.trim() : null,
            salary: salary !== null && salary !== '' ? Number(salary) : null,
            sportId: sportId ? Number(sportId) : null,
            isAvailable: typeof isAvailable === 'boolean' ? isAvailable : null,
        });
        return res.json({ referee });
    } catch (error) {
        if (error.message?.includes('REFEREE_NOT_FOUND')) {
            return res.status(404).json({ code: 'REFEREE_NOT_FOUND', message: 'Referee not found.' });
        }
        if (error.message?.includes('SPORT_NOT_FOUND')) {
            return res.status(404).json({ code: 'SPORT_NOT_FOUND', message: 'Sport not found.' });
        }
        if (error.message?.includes('UNAUTHORIZED_ADMIN')) {
            return res.status(403).json({ code: 'FORBIDDEN', message: 'Admin privileges required.' });
        }
        console.error('Referee update failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not update referee.' });
    }
}

export async function remove(req, res) {
    const refereeId = Number(req.params.refereeId);
    if (!positiveId(refereeId)) {
        return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Referee ID must be a positive integer.' });
    }
    try {
        const result = await deleteRefereeInDb({ adminUserId: req.user.userId, refereeId });
        return res.json({ result });
    } catch (error) {
        if (error.message?.includes('REFEREE_NOT_FOUND')) {
            return res.status(404).json({ code: 'REFEREE_NOT_FOUND', message: 'Referee not found.' });
        }
        if (error.message?.includes('REFEREE_HAS_MATCHES')) {
            return res.status(409).json({ code: 'REFEREE_HAS_MATCHES', message: 'This referee is assigned to tournament matches and cannot be deleted.' });
        }
        if (error.message?.includes('UNAUTHORIZED_ADMIN')) {
            return res.status(403).json({ code: 'FORBIDDEN', message: 'Admin privileges required.' });
        }
        console.error('Referee deletion failed:', error.message);
        return res.status(error.status || 503).json({ code: error.code || 'DB_UNAVAILABLE', message: 'Could not delete referee.' });
    }
}
