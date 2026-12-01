/**
 * Staff email is unique PER INSTITUTION; a super admin's email is unique system-wide.
 *
 * Because the same address can now belong to an account in several institutions,
 * everything that identifies a person by email (login, password reset, biometric
 * login) must pick the account of the site being used - never "the first match".
 */

const bcrypt = require('bcrypt');

jest.mock('../../src/db/database', () => ({ query: jest.fn(), queryOne: jest.fn(), transaction: jest.fn() }));
jest.mock('../../src/services/emailService', () => ({
  getFrontendUrl: jest.fn(async (id) => `https://inst${id}.example.test`),
  getSuperAdminFrontendUrl: jest.fn(() => 'https://admin.example.test'),
  sendEmail: jest.fn(),
}));
jest.mock('../../src/services/emailQueueService', () => ({
  queueHighPriority: jest.fn(),
  queueEmail: jest.fn(),
  enqueue: jest.fn(),
}));

const { query } = require('../../src/db/database');
const emailQueueService = require('../../src/services/emailQueueService');
const { findStaffByEmail, assertEmailAvailable } = require('../../src/services/staffAccounts');
const auth = require('../../src/controllers/authController');
const { ConflictError } = require('../../src/utils/errors');

const EMAIL = 'shared@example.com';
const HASH_A = bcrypt.hashSync('password-for-A', 4);
const HASH_B = bcrypt.hashSync('password-for-B', 4);

const account = (over) => ({
  email: EMAIL,
  status: 'active',
  institution_status: 'active',
  role: 'supervisor',
  name: 'Someone',
  password_hash: HASH_A,
  ...over,
});
const inA = account({ id: 11, institution_id: 1, password_hash: HASH_A });
const inB = account({ id: 22, institution_id: 2, password_hash: HASH_B });
const superAdmin = account({ id: 1, institution_id: null, role: 'super_admin', email: 'root@example.com', password_hash: HASH_A });

const SITE_A = { id: 1, subdomain: 'a' };
const SITE_B = { id: 2, subdomain: 'b' };
const SITE_C = { id: 3, subdomain: 'c' };

/** A tiny users table behind the mocked query(). */
let users;
beforeEach(() => {
  jest.clearAllMocks();
  users = [inA, inB, superAdmin];
  query.mockImplementation(async (sql, params = []) => {
    if (/FROM users/.test(sql) && /email = \?/.test(sql)) return users.filter((u) => u.email === params[0]);
    if (/^\s*SELECT id, role.*FROM users WHERE id = \?/.test(sql)) return users.filter((u) => u.id === params[0]);
    if (/^\s*INSERT/.test(sql)) return { insertId: 999 };
    return [];
  });
});

const run = async (handler, req) => {
  const res = { statusCode: 200, status: jest.fn(function s(c) { this.statusCode = c; return this; }), json: jest.fn() };
  const next = jest.fn();
  await handler({ headers: {}, ip: '127.0.0.1', params: {}, body: {}, ...req }, res, next);
  return { res, error: next.mock.calls[0]?.[0] || null, body: res.json.mock.calls[0]?.[0] };
};

describe('findStaffByEmail', () => {
  it('returns the account of the site being used when the email exists in two institutions', async () => {
    expect((await findStaffByEmail(EMAIL, SITE_A)).user.id).toBe(11);
    expect((await findStaffByEmail(EMAIL, SITE_B)).user.id).toBe(22);
  });

  it('ignores letter case and surrounding space', async () => {
    expect((await findStaffByEmail('  SHARED@Example.com ', SITE_B)).user.id).toBe(22);
  });

  it('reports an account that exists only elsewhere without returning it', async () => {
    const result = await findStaffByEmail(EMAIL, SITE_C);
    expect(result.user).toBeNull();
    expect(result.elsewhere).not.toBeNull();
  });

  it('finds a super admin from any site and from none', async () => {
    expect((await findStaffByEmail('root@example.com', SITE_B)).user.id).toBe(1);
    expect((await findStaffByEmail('root@example.com', null)).user.id).toBe(1);
  });

  it('returns no institution account when there is no site', async () => {
    expect((await findStaffByEmail(EMAIL, null)).user).toBeNull();
  });
});

describe('assertEmailAvailable', () => {
  const check = (over) => assertEmailAvailable({ email: EMAIL, role: 'supervisor', institutionId: 3, ...over });

  it('allows an email already used in another institution', async () => {
    await expect(check()).resolves.toBeUndefined();
  });

  it('refuses a second account with the email in the same institution', async () => {
    await expect(check({ institutionId: 2 })).rejects.toThrow(/already exists in this institution/);
  });

  it('lets an account keep its own email', async () => {
    await expect(check({ institutionId: 2, excludeUserId: 22 })).resolves.toBeUndefined();
  });

  it("refuses a super admin's email for an institution account, without saying whose it is", async () => {
    await expect(check({ email: 'root@example.com' })).rejects.toThrow(ConflictError);
    await expect(check({ email: 'root@example.com' })).rejects.toThrow('This email cannot be used. Choose a different one.');
  });

  it('refuses to make a super admin from an email anyone else uses', async () => {
    await expect(check({ role: 'super_admin', institutionId: null })).rejects.toThrow(/super admin/i);
  });

  it('compares case-insensitively', async () => {
    await expect(check({ email: 'Shared@Example.COM', institutionId: 1 })).rejects.toThrow(ConflictError);
  });
});

describe('staff login', () => {
  const login = (site, password) =>
    run(auth.staffLogin, { body: { email: EMAIL, password }, subdomainInstitution: site, subdomain: site?.subdomain });

  it('signs each institution in to its own account with its own password', async () => {
    const a = await login(SITE_A, 'password-for-A');
    const b = await login(SITE_B, 'password-for-B');
    expect(a.error).toBeNull();
    expect(b.error).toBeNull();
    expect(a.body.data.user.id).toBe(11);
    expect(b.body.data.user.id).toBe(22);
  });

  it("does not accept the other institution's password", async () => {
    const result = await login(SITE_B, 'password-for-A');
    expect(result.error.message).toBe('Invalid email or password');
  });

  it('gives the same generic answer on a site where there is no such account', async () => {
    const result = await login(SITE_C, 'password-for-A');
    expect(result.error.message).toBe('Invalid email or password');
  });

  it('says the institution is inactive when its site no longer resolves', async () => {
    users = [account({ id: 44, institution_id: 4, institution_status: 'suspended' })];
    const result = await login(null, 'password-for-A');
    expect(result.error.message).toBe('Your institution is inactive');
  });

  it('still asks for the institution site when none was used', async () => {
    const result = await login(null, 'password-for-A');
    expect(result.error.message).toMatch(/subdomain/);
  });
});

describe('forgot password', () => {
  const forgot = (site) =>
    run(auth.forgotPassword, { body: { email: EMAIL }, subdomainInstitution: site, subdomain: site?.subdomain });
  const tokenUpdates = () => query.mock.calls.filter(([sql]) => /UPDATE users SET reset_token/.test(sql)).map(([, p]) => p[2]);

  it('resets the account of the site being used', async () => {
    await forgot(SITE_B);
    expect(tokenUpdates()).toEqual([22]);
    expect(emailQueueService.queueHighPriority).toHaveBeenCalledWith(2, expect.objectContaining({ to: EMAIL }));
  });

  it('sends nothing, with the same success answer, on a site without that account', async () => {
    const result = await forgot(SITE_C);
    expect(result.body.success).toBe(true);
    expect(tokenUpdates()).toEqual([]);
    expect(emailQueueService.queueHighPriority).not.toHaveBeenCalled();
  });
});

describe('creating and editing users', () => {
  const actor = { id: 1, role: 'super_admin' };
  const register = (institutionId, over = {}) =>
    run(auth.register, {
      params: { institutionId: String(institutionId) },
      body: { name: 'New Person', email: EMAIL, role: 'supervisor', ...over },
      user: actor,
    });

  it('registers an email that is used by another institution', async () => {
    const result = await register(3);
    expect(result.error).toBeNull();
    expect(result.res.statusCode).toBe(201);
  });

  it('refuses it within the same institution', async () => {
    const result = await register(1);
    expect(result.error).toBeInstanceOf(ConflictError);
  });

  it('lets a user change to an email used only elsewhere', async () => {
    users.push(account({ id: 33, institution_id: 3, email: 'old@example.com' }));
    const result = await run(auth.updateUser, { params: { institutionId: '3', id: '33' }, body: { email: EMAIL }, user: actor });
    expect(result.error).toBeNull();
  });

  it('refuses changing to an email already used in the same institution', async () => {
    users.push(account({ id: 33, institution_id: 1, email: 'old@example.com' }));
    const result = await run(auth.updateUser, { params: { institutionId: '1', id: '33' }, body: { email: EMAIL }, user: actor });
    expect(result.error).toBeInstanceOf(ConflictError);
  });

  it('refuses promoting to super admin while the email is used elsewhere', async () => {
    const result = await run(auth.updateUser, { params: { institutionId: '1', id: '11' }, body: { role: 'super_admin' }, user: actor });
    expect(result.error).toBeInstanceOf(ConflictError);
  });
});

describe('role changes cannot be used to gain super admin', () => {
  const headOfTp = { id: 11, role: 'head_of_teaching_practice', institution_id: 1 };
  const edit = (actor, id, body, institutionId = '1') =>
    run(auth.updateUser, { params: { institutionId, id: String(id) }, body, user: actor });
  const writes = () => query.mock.calls.filter(([sql]) => /^\s*UPDATE users/.test(sql));

  beforeEach(() => {
    users = [
      account({ id: 11, institution_id: 1, role: 'head_of_teaching_practice', email: 'head@example.com' }),
      account({ id: 12, institution_id: 1, email: 'sup@example.com' }),
      superAdmin,
    ];
  });

  it('refuses a head of TP promoting themselves', async () => {
    const result = await edit(headOfTp, 11, { role: 'super_admin' });
    expect(result.error.statusCode).toBe(403);
    expect(writes()).toEqual([]);
  });

  it('refuses a head of TP promoting someone else', async () => {
    const result = await edit(headOfTp, 12, { role: 'super_admin' });
    expect(result.error.statusCode).toBe(403);
    expect(writes()).toEqual([]);
  });

  it('refuses changing your own role', async () => {
    const result = await edit(headOfTp, 11, { role: 'supervisor' });
    expect(result.error.message).toMatch(/your own role/);
    expect(writes()).toEqual([]);
  });

  it('still lets a head of TP change another staff role in their institution', async () => {
    const result = await edit(headOfTp, 12, { role: 'field_monitor' });
    expect(result.error).toBeNull();
    expect(writes()).toHaveLength(1);
  });

  it('removes the institution from an account a super admin promotes', async () => {
    const result = await edit({ id: 1, role: 'super_admin' }, 12, { role: 'super_admin' });
    expect(result.error).toBeNull();
    const [sql, params] = writes()[0];
    expect(sql).toMatch(/institution_id = \?/);
    expect(params).toContain(null);
  });
});

describe('super admin console (global user routes)', () => {
  const router = require('../../src/routes/global');
  const handler = (path, method) => {
    const layer = router.stack.find((l) => l.route && l.route.path === path && l.route.methods[method]);
    return layer.route.stack[layer.route.stack.length - 1].handle;
  };
  const actor = { id: 1, role: 'super_admin' };
  const create = (body) => run(handler('/global/users', 'post'), { body, user: actor });
  const update = (id, body) => run(handler('/global/users/:id', 'put'), { params: { id: String(id) }, body, user: actor });
  const writes = (verb) => query.mock.calls.filter(([sql]) => new RegExp(`^\\s*${verb}`).test(sql) && /users/.test(sql));

  beforeEach(() => {
    users = [account({ id: 12, institution_id: 1, email: 'sup@example.com' }), superAdmin];
    query.mockImplementation(async (sql, params = []) => {
      if (/FROM users/.test(sql) && /email = \?/.test(sql)) return users.filter((u) => u.email === params[0]);
      if (/FROM users WHERE id = \?/.test(sql)) return users.filter((u) => u.id === params[0]);
      if (/FROM institutions/.test(sql)) return [{ id: params[0] }];
      if (/^\s*INSERT/.test(sql)) return { insertId: 999 };
      return [];
    });
  });

  it.each(['Super_Admin', 'super_admin ', 'root'])('refuses the unknown role %j', async (role) => {
    const result = await create({ name: 'Some One', email: 'x@example.com', role, institution_id: 5 });
    expect(result.res.statusCode).toBe(400);
    expect(writes('INSERT')).toEqual([]);
    const edited = await update(12, { role });
    expect(edited.res.statusCode).toBe(400);
    expect(writes('UPDATE')).toEqual([]);
  });

  it('clears the institution when promoting to super admin', async () => {
    const result = await update(12, { role: 'super_admin' });
    expect(result.error).toBeNull();
    const [sql, params] = writes('UPDATE')[0];
    expect(sql).toMatch(/role = \?, institution_id = \?/);
    expect(params.slice(0, 2)).toEqual(['super_admin', null]);
  });

  it('refuses an institution account with no institution', async () => {
    users.push(account({ id: 2, institution_id: null, role: 'super_admin', email: 'root2@example.com' }));
    const result = await update(2, { role: 'supervisor' });
    expect(result.res.statusCode).toBe(400);
    expect(writes('UPDATE')).toEqual([]);
  });

  it('never attaches an institution to a super admin', async () => {
    users.push(account({ id: 2, institution_id: null, role: 'super_admin', email: 'root2@example.com' }));
    await update(2, { institution_id: 5 });
    const [, params] = writes('UPDATE')[0];
    expect(params[0]).toBeNull();
  });

  it('refuses a malformed email', async () => {
    const result = await update(12, { email: 12345 });
    expect(result.res.statusCode).toBe(400);
  });
});
