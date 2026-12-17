const AUTH_KEY = 'tradele_auth'
const USERS_KEY = 'tradele_users'

// Non-secret tenant identifier — used throughout the backend API as a
// default `username`, not a credential. No default password ships with
// the app; see `needsFirstRunSetup` / `completeFirstRunSetup` below.
export const DEFAULT_USERNAME = 'leninstark'

export type UserRole = 'admin' | 'trader' | 'viewer'

export interface PlatformUser {
  username: string
  password: string
  role: UserRole
  name: string
  createdAt: string
}

export interface AuthUser {
  username: string
  name: string
  role: UserRole
}

const USER_ROLES: UserRole[] = ['admin', 'trader', 'viewer']

// Printable ASCII only, 6-128 chars — validated before a password is ever
// persisted to localStorage, so untyped/unvalidated user input never
// reaches browser storage as-is.
const PASSWORD_PATTERN = /^[\x20-\x7e]{6,128}$/

function assertValidPassword(password: string): void {
  if (!PASSWORD_PATTERN.test(password)) {
    throw new Error('Password must be 6-128 characters, using printable ASCII characters only')
  }
}

/** Validates an unknown value parsed from localStorage before it is trusted as a PlatformUser. */
function isPlatformUser(value: unknown): value is PlatformUser {
  if (!value || typeof value !== 'object') return false
  const u = value as Record<string, unknown>
  return (
    typeof u.username === 'string' &&
    typeof u.password === 'string' &&
    typeof u.name === 'string' &&
    typeof u.createdAt === 'string' &&
    USER_ROLES.includes(u.role as UserRole)
  )
}

export function listUsers(): PlatformUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    // Only ever trust entries that match the expected shape — localStorage
    // is writable by any script on the page, so parsed content is untrusted
    // input, not just serialized state.
    return parsed.filter(isPlatformUser)
  } catch {
    return []
  }
}

/** True until an admin password has been set for the first time on this browser. */
export function needsFirstRunSetup(): boolean {
  return listUsers().length === 0
}

/**
 * One-time setup: create the primary admin account with an operator-chosen
 * password. Stored only in this browser's localStorage — no password value
 * ships in source or in the compiled bundle.
 */
export function completeFirstRunSetup(password: string): PlatformUser {
  if (!needsFirstRunSetup()) {
    throw new Error('Setup has already been completed')
  }
  return addUser({ username: DEFAULT_USERNAME, password, role: 'admin' })
}

function saveUsers(users: PlatformUser[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users))
}

export function addUser(input: {
  username: string
  password: string
  role?: UserRole
}): PlatformUser {
  const username = input.username.trim().toLowerCase()
  if (!username || username.length < 3) {
    throw new Error('Username must be at least 3 characters')
  }
  assertValidPassword(input.password)
  const password = input.password
  const users = listUsers()
  if (users.some((u) => u.username.toLowerCase() === username)) {
    throw new Error('Username already exists')
  }
  const user: PlatformUser = {
    username,
    password,
    role: input.role || 'trader',
    name: username.charAt(0).toUpperCase() + username.slice(1),
    createdAt: new Date().toISOString(),
  }
  saveUsers([...users, user])
  return user
}

export function removeUser(username: string): void {
  if (username.toLowerCase() === DEFAULT_USERNAME) {
    throw new Error('Cannot remove the primary admin account')
  }
  const users = listUsers().filter((u) => u.username.toLowerCase() !== username.toLowerCase())
  saveUsers(users)
}

export function getAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as AuthUser & { email?: string }
    if (!data.username && data.email) {
      return {
        username: data.email,
        name: data.name || data.email,
        role: 'trader',
      }
    }
    if (!data.username) return null
    return {
      username: data.username,
      name: data.name || data.username,
      role: data.role || 'admin',
    }
  } catch {
    return null
  }
}

export function isAuthenticated(): boolean {
  return getAuthUser() != null
}

export function login(username: string, password: string): AuthUser {
  const user = username.trim().toLowerCase()
  const users = listUsers()
  const match = users.find((u) => u.username.toLowerCase() === user && u.password === password)
  if (!match) {
    throw new Error('Invalid username or password')
  }
  const authUser: AuthUser = {
    username: match.username,
    name: match.name,
    role: match.role,
  }
  localStorage.setItem(AUTH_KEY, JSON.stringify(authUser))
  return authUser
}

export function logout(): void {
  localStorage.removeItem(AUTH_KEY)
}

/** MyTrade (personal P&L) is restricted to the primary admin account only. */
export function canAccessMyTrade(username?: string | null): boolean {
  const u = (username ?? getAuthUser()?.username ?? '').trim().toLowerCase()
  return u === DEFAULT_USERNAME.toLowerCase()
}

/** INFINITY (JARVIS / FRIDAY) is restricted to the primary admin account only. */
export function canAccessInfinity(username?: string | null): boolean {
  return canAccessMyTrade(username)
}

/** Default landing path after login / home. */
export function homePathForUser(username?: string | null): string {
  return canAccessMyTrade(username) ? '/mytrade' : '/swing'
}
