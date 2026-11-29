// Funções compartilhadas pelo middleware (Edge) e pelas funções /api (Node).
// Usa apenas Web Crypto, disponível nos dois ambientes.
import { get, put } from '@vercel/blob'

export const SESSION_COOKIE = 'tg_session'
export const ADMIN_COOKIE = 'tg_admin'
export const SESSION_DAYS = 30
export const ADMIN_HOURS = 12
const CODES_PATH = 'acessos/codes.json'
const ADMIN_PATH = 'acessos/admin.json'

const enc = new TextEncoder()
const b64url = (buf) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const fromB64url = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

function secret() {
  const s = process.env.AUTH_SECRET
  if (!s || s.length < 32) throw new Error('AUTH_SECRET ausente')
  return s
}

async function hmac(data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)))
}

const safeEqual = (a, b) => {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

export async function signToken(payload) {
  const body = b64url(enc.encode(JSON.stringify(payload)))
  return `${body}.${await hmac(body)}`
}

export async function verifyToken(token) {
  if (!token || !token.includes('.')) return null
  const [body, sig] = token.split('.')
  try {
    if (!safeEqual(sig, await hmac(body))) return null
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(body)))
    if (!payload.e || payload.e < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

export function readCookie(request, name) {
  const header = request.headers.get('cookie') || ''
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return decodeURIComponent(v.join('='))
  }
  return null
}

export function cookieHeader(name, value, maxAgeSeconds) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`
}

// ---------- Senha do administrador (PBKDF2) ----------
export async function hashPassword(password, saltB64) {
  const salt = saltB64 ? fromB64url(saltB64) : crypto.getRandomValues(new Uint8Array(16))
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 120000 }, key, 256)
  return { salt: b64url(salt), hash: b64url(bits) }
}

// ---------- Armazenamento (Vercel Blob privado) ----------
async function readJson(path, fallback) {
  const res = await get(path, { access: 'private', useCache: false })
  if (!res || res.statusCode !== 200) return fallback
  return JSON.parse(await new Response(res.stream).text())
}
async function writeJson(path, data) {
  await put(path, JSON.stringify(data, null, 1), {
    access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60,
  })
}

export const loadCodes = () => readJson(CODES_PATH, { codes: [] })
export const saveCodes = (data) => writeJson(CODES_PATH, data)
export const loadAdmin = () => readJson(ADMIN_PATH, null)
export const saveAdmin = (data) => writeJson(ADMIN_PATH, data)

/** Verifica a senha do admin: usa a senha trocada pelo painel, ou ADMIN_PASSWORD na primeira vez. */
export async function checkAdminPassword(password) {
  if (!password) return { ok: false }
  const stored = await loadAdmin()
  if (stored?.hash) {
    const { hash } = await hashPassword(password, stored.salt)
    return { ok: safeEqual(hash, stored.hash), version: stored.version || 1 }
  }
  const envPass = process.env.ADMIN_PASSWORD || ''
  return { ok: envPass.length >= 8 && safeEqual(password, envPass), version: 0 }
}

export async function adminVersion() {
  const stored = await loadAdmin()
  return stored?.hash ? stored.version || 1 : 0
}

// ---------- Códigos ----------
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // sem 0/O, 1/I
export function newCode() {
  const r = crypto.getRandomValues(new Uint8Array(8))
  const chars = [...r].map((b) => ALPHABET[b % ALPHABET.length]).join('')
  return `${chars.slice(0, 4)}-${chars.slice(4)}`
}
export const normalizeCode = (c) => {
  const s = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return s.length === 8 ? `${s.slice(0, 4)}-${s.slice(4)}` : s
}
export function codeStatus(c, now = Date.now()) {
  if (!c.active) return 'desativado'
  if (c.expiresAt && new Date(c.expiresAt).getTime() < now) return 'expirado'
  return 'ativo'
}

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } })

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
