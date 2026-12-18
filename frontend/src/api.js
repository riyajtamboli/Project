import { useCallback, useEffect, useState } from 'react'

const SESSION_KEY = 'shop.session'

export function readSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY))
  } catch {
    return null
  }
}

export function writeSession(session) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  else localStorage.removeItem(SESSION_KEY)
  window.dispatchEvent(new Event('session'))
}

export class ApiError extends Error {
  constructor(status, message, fields = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

// These work without signing in, so an expired sign-in must not break them.
const PUBLIC = /^\/(config|categories|products|delivery\/|auth\/(login|register|code|google))/

export async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = {}
  const isFile = body instanceof FormData
  if (body && !isFile) headers['Content-Type'] = 'application/json'
  const token = !PUBLIC.test(path) && readSession()?.token
  if (token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      signal,
      body: body && !isFile ? JSON.stringify(body) : body,
    })
  } catch (e) {
    if (e.name === 'AbortError') throw e
    throw new ApiError(0, "Can't reach the shop. Check your connection and try again.")
  }

  if (response.ok) return response.status === 204 ? null : response.json()
  if (response.status === 401 && token) writeSession(null)
  const problem = await response.json().catch(() => ({}))
  throw new ApiError(response.status, problem.message || 'Something went wrong. Try again.', problem.fields)
}

/** Loads data from the API and reloads when the path changes. A null path loads nothing. */
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null, path: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!path) {
      setState({ data: null, error: null, path: null })
      return
    }
    const controller = new AbortController()
    api(path, { signal: controller.signal }).then(
      (data) => setState({ data, error: null, path }),
      (error) => {
        if (error.name !== 'AbortError') setState({ data: null, error, path })
      },
    )
    return () => controller.abort()
  }, [path, attempt])

  return {
    data: state.data,
    error: state.error,
    loading: Boolean(path) && state.path !== path,
    reload: useCallback(() => setAttempt((n) => n + 1), []),
    setData: useCallback((change) => setState((s) => ({ ...s, data: change(s.data) })), []),
  }
}
