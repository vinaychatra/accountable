import path from 'node:path'

export const ROOT = path.resolve(__dirname, '..')
export const TEST_DB = path.join(ROOT, 'data', 'test', 'e2e.db')
export const API_PORT = 8100
export const WEB_PORT = 5199
