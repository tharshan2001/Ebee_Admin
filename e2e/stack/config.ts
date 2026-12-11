// The throwaway stack the e2e tests run against. Ports are deliberately not the dev ones
// (8085, 5173), and the tests have no setting that points them anywhere else.
import stack from './stack.json' with { type: 'json' }

export const API_URL = `http://localhost:${stack.apiPort}`
export const APP_URL = `http://localhost:${stack.appPort}`
export const ADMIN = stack.admin
export const STACK = stack
