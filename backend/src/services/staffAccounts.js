/**
 * Staff accounts by email
 *
 * The rule: a staff email is unique PER INSTITUTION. A super admin belongs to no
 * institution and can sign in from any site, so a super admin's email must be
 * unique across the whole system.
 *
 * One address can therefore identify several accounts. Anything that finds a
 * person by email (login, password reset, biometric login) must go through
 * findStaffByEmail, which picks the account belonging to the site in use - never
 * "the first row that matches". Anything that writes an email or a role must go
 * through assertEmailAvailable.
 *
 * The database's UNIQUE (email, institution_id) key backs the per-institution
 * half. It cannot back the super admin half (NULL institution ids never collide),
 * so that is enforced here.
 */

const { query } = require('../db/database');
const { ConflictError } = require('../utils/errors');

const SUPER_ADMIN = 'super_admin';

const normaliseEmail = (email) => String(email || '').trim().toLowerCase();

/**
 * @param {string} email
 * @param {{id:number}|null|undefined} institution the institution of the site in use (from the subdomain)
 * @returns {Promise<{user: object|null, elsewhere: object|null}>}
 *   user      - the account allowed to be used from this site: a super admin, or
 *               this institution's account
 *   elsewhere - when there is no such account, one that exists under the email for
 *               another institution. For audit logging only; never authenticate it.
 */
async function findStaffByEmail(email, institution) {
  const rows = await query(
    `SELECT u.*, i.name as institution_name, i.status as institution_status,
            i.subdomain as institution_subdomain, i.public_id as institution_public_id
     FROM users u
     LEFT JOIN institutions i ON u.institution_id = i.id
     WHERE u.email = ?
     ORDER BY u.id`,
    [normaliseEmail(email)]
  );

  const user =
    rows.find((r) => r.role === SUPER_ADMIN) ||
    (institution ? rows.find((r) => Number(r.institution_id) === Number(institution.id)) : null) ||
    null;

  return { user, elsewhere: user ? null : rows[0] || null };
}

/**
 * Throw ConflictError unless an account with this role, in this institution, may use the email.
 *
 * @param {object} options
 * @param {string} options.email
 * @param {string} options.role the role the account will have
 * @param {number|null} options.institutionId the institution it will belong to (ignored for super admins)
 * @param {number|null} [options.excludeUserId] the account being edited
 * @param {Function} [options.run] query runner, for use inside a transaction
 */
async function assertEmailAvailable({ email, role, institutionId, excludeUserId = null, run = query }) {
  const rows = await run('SELECT id, institution_id, role FROM users WHERE email = ?', [normaliseEmail(email)]);
  const others = rows.filter((r) => excludeUserId === null || Number(r.id) !== Number(excludeUserId));
  if (others.length === 0) return;

  // Only super admins can create super admins, so this message may say why
  if (role === SUPER_ADMIN) {
    throw new ConflictError('A super admin email cannot be shared with any other account');
  }
  // Deliberately vague: it must not reveal which addresses belong to super admins
  if (others.some((r) => r.role === SUPER_ADMIN)) {
    throw new ConflictError('This email cannot be used. Choose a different one.');
  }
  if (others.some((r) => Number(r.institution_id) === Number(institutionId))) {
    throw new ConflictError('A user with this email already exists in this institution');
  }
}

module.exports = { findStaffByEmail, assertEmailAvailable, normaliseEmail };
