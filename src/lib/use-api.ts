import { useCallback, useEffect, useRef, useState } from 'react'
import { useFocusEffect } from 'expo-router'
import { api, ApiError } from '@/lib/api'
import { connectionTrouble, onConnectionChange } from '@/lib/network'
import { cacheGeneration, cachedResult, CacheResetError, loadCached } from '@/lib/request-cache'

type Result<T> = { path: string; data: T | null; error: string | null; status: number | null; code: string | null }

// One fetch per screen: data, loading/refreshing flags, error text, and a
// refresh() for pull-to-refresh. Pass null to wait (e.g. until a child is picked).
// State only changes when a response arrives; a response for an old path (the
// parent switched child) is ignored, and a failed refresh keeps the last data.
// Coming back to a screen after any data write (e.g. signing off a result elsewhere)
// reloads it, so it never keeps showing what the write just changed.
export function useApi<T>(path: string | null) {
  const [result, setResult] = useState<Result<T> | null>(() => {
    const cached = path && cachedResult<T>(path)
    return cached ? { path: path!, data: cached.data, error: null, status: null, code: null } : null
  })
  const [refreshing, setRefreshing] = useState(false)
  const forceRefresh = useRef(false)
  const loadedIn = useRef(cacheGeneration())
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!path) return
    let live = true
    const force = forceRefresh.current
    forceRefresh.current = false
    loadedIn.current = cacheGeneration()
    loadCached(path, () => api<T>(path), force)
      .then(data => { if (live) setResult({ path, data, error: null, status: null, code: null }) })
      .catch((e: unknown) => {
        if (!live) return
        if (e instanceof CacheResetError) { setTick(t => t + 1); return }
        const error = e instanceof Error ? e.message : 'Something went wrong'
        const status = e instanceof ApiError ? e.status : null
        const code = e instanceof ApiError ? e.code ?? null : null
        setResult(prev => ({ path, data: prev?.path === path ? prev.data : null, error, status, code }))
      })
      .finally(() => { if (live) setRefreshing(false) })
    return () => { live = false }
  }, [path, tick])

  // A screen that failed for want of internet loads by itself once the server answers again.
  const waiting = !!path && result?.path === path && result.error !== null && result.status === null
  useEffect(() => {
    if (!waiting) return
    return onConnectionChange(() => { if (!connectionTrouble()) { forceRefresh.current = true; setTick(t => t + 1) } })
  }, [waiting])

  // Stable per path, so callers can put it in effect/focus dependencies.
  const refresh = useCallback(() => { if (!path) return; forceRefresh.current = true; setRefreshing(true); setTick(t => t + 1) }, [path])

  // The cache was cleared by a write since this data loaded: load again (the cache is empty, so it fetches).
  useFocusEffect(useCallback(() => { if (path && loadedIn.current !== cacheGeneration()) setTick(t => t + 1) }, [path]))

  const current = result?.path === path ? result : null
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    // HTTP status of the failure; 404 means the server doesn't have this feature yet.
    status: current?.status ?? null,
    // The platform's machine-readable reason, e.g. FEATURE_DISABLED.
    code: current?.code ?? null,
    loading: path !== null && current === null,
    refreshing,
    refresh,
  }
}
