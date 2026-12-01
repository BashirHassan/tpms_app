/**
 * School Capture help contact.
 *
 * Who a supervisor calls for help differs per institution, so it lives in that
 * institution's `school_data_capture` feature settings and travels with the
 * supervisor's school list. It must never leak across institutions.
 */

jest.mock('../../src/db/database', () => ({ query: jest.fn(), queryOne: jest.fn(), transaction: jest.fn() }));

const { query, queryOne } = require('../../src/db/database');
const controller = require('../../src/controllers/schoolCaptureController');

const CONTACT = { name: 'Help Person', phone: '08000000000' };

/** What the supervisor's list answers when the feature row holds `settings`. */
async function mySchoolsWith(settings, { institutionId = 7 } = {}) {
  query.mockResolvedValue([]); // no assignments
  queryOne.mockImplementation(async (sql, params) => {
    if (/FROM academic_sessions/.test(sql)) return { id: 4, name: '2026/2027', max_gps_accuracy_meters: 7 };
    if (/institution_feature_toggles/.test(sql)) {
      return params[0] === institutionId && settings !== undefined ? { settings } : null;
    }
    return null;
  });
  const res = { json: jest.fn() };
  const next = jest.fn();
  await controller.getMySchools({ params: { institutionId: String(institutionId) }, user: { id: 9 }, query: {} }, res, next);
  expect(next).not.toHaveBeenCalled();
  return res.json.mock.calls[0][0];
}

beforeEach(() => jest.clearAllMocks());

describe('getMySchools: help_contact', () => {
  it('returns the contact saved for this institution', async () => {
    const body = await mySchoolsWith(JSON.stringify({ help_contact: CONTACT }));
    expect(body.help_contact).toEqual(CONTACT);
  });

  it('looks the contact up for the institution in the URL only', async () => {
    await mySchoolsWith(JSON.stringify({ help_contact: CONTACT }), { institutionId: 12 });
    const lookup = queryOne.mock.calls.find(([sql]) => /institution_feature_toggles/.test(sql));
    expect(lookup[0]).toMatch(/ift\.institution_id = \?/);
    expect(lookup[1]).toEqual([12]);
  });

  it('accepts settings the driver has already parsed, and trims them', async () => {
    const body = await mySchoolsWith({ help_contact: { name: '  Help Person ', phone: ' 08000000000 ' } });
    expect(body.help_contact).toEqual(CONTACT);
  });

  it.each([
    ['there is no feature row', undefined],
    ['settings are empty', null],
    ['settings are not JSON', '{broken'],
    ['no contact is set', '{}'],
    ['the phone is missing', JSON.stringify({ help_contact: { name: 'Help Person' } })],
    ['the name is blank', JSON.stringify({ help_contact: { name: '  ', phone: '08000000000' } })],
    ['the values are not text', JSON.stringify({ help_contact: { name: 1, phone: 2 } })],
  ])('is null when %s', async (_why, settings) => {
    const body = await mySchoolsWith(settings);
    expect(body.help_contact).toBeNull();
  });
});
