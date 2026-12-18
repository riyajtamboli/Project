// Products this device looked at lately, newest first. Kept in the browser only.
const KEY = 'shop.recent'
const MAX = 12

export function recentlyViewed() {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(ids) ? ids.filter(Number.isInteger) : []
  } catch {
    return []
  }
}

export function rememberViewed(id) {
  localStorage.setItem(KEY, JSON.stringify([id, ...recentlyViewed().filter((x) => x !== id)].slice(0, MAX)))
}

export function forgetViewed() {
  localStorage.removeItem(KEY)
}
