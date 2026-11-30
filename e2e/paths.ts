import path from 'node:path'

export const ROOT = path.resolve(__dirname, '..')
/** The user's own data, which the tests must never touch. */
export const USER_DB = path.join(ROOT, 'data', 'accountable.db')
export const TEST_DB = path.join(ROOT, 'data', 'test', 'e2e.db')
export const API_PORT = 8100
export const WEB_PORT = 5199

if (path.resolve(TEST_DB) === path.resolve(USER_DB)) {
  throw new Error("The end-to-end tests must never use the user's database.")
}
