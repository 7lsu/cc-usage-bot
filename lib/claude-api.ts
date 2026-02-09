import { ProxyAgent, fetch as undiciFetch } from 'undici'

export interface ClaudeUsageResponse {
  five_hour: {
    utilization: number
    resets_at: string
  } | null
  seven_day: {
    utilization: number
    resets_at: string
  } | null
  seven_day_oauth_apps: unknown
  seven_day_opus: unknown
  seven_day_sonnet: unknown
  seven_day_cowork: unknown
  iguana_necktie: unknown
  extra_usage: unknown
}

export interface FetchResult {
  usage: ClaudeUsageResponse
  updatedHeaders?: string // Updated headers JSON if Set-Cookie was present
}

/**
 * Parse proxy string "host:port:user:pass" into a URL
 * Password may contain ":" so we only split on the first 3 colons
 */
function buildProxyUrl(proxy: string): string {
  const parts = proxy.split(':')
  if (parts.length >= 4) {
    const host = parts[0]
    const port = parts[1]
    const user = parts[2]
    const pass = parts.slice(3).join(':')
    return `http://${encodeURIComponent(user)}:${encodeURIComponent(pass)}@${host}:${port}`
  }
  if (parts.length === 2) {
    const [host, port] = parts
    return `http://${host}:${port}`
  }
  return `http://${proxy}`
}

/**
 * Extract lastActiveOrg UUID from cookie string
 */
export function extractUuidFromHeaders(headersJson: string): string | null {
  try {
    const headers: Record<string, string> = JSON.parse(headersJson)
    const cookie = headers.cookie || headers.Cookie || ''
    const match = cookie.match(/lastActiveOrg=([^;]+)/)
    return match ? match[1].trim() : null
  } catch {
    return null
  }
}

/**
 * Merge Set-Cookie values into existing cookie string
 */
function mergeCookies(existingCookie: string, setCookieHeaders: string[]): string {
  const cookieMap = new Map<string, string>()

  // Parse existing cookies
  existingCookie.split(';').forEach((pair) => {
    const [key, ...valueParts] = pair.trim().split('=')
    if (key) cookieMap.set(key, valueParts.join('='))
  })

  // Merge Set-Cookie values
  setCookieHeaders.forEach((setCookie) => {
    const [pair] = setCookie.split(';')
    const [key, ...valueParts] = pair.trim().split('=')
    if (key) cookieMap.set(key, valueParts.join('='))
  })

  return Array.from(cookieMap.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ')
}

export async function fetchClaudeUsage(uuid: string, headersJson: string, proxy?: string): Promise<FetchResult> {
  const url = `https://claude.ai/api/organizations/${uuid}/usage`

  const customHeaders: Record<string, string> = JSON.parse(headersJson)

  const fetchOptions: Parameters<typeof undiciFetch>[1] = {
    method: 'GET',
    headers: {
      referer: 'https://claude.ai/settings/usage',
      'content-type': 'application/json',
      ...customHeaders
    },
    signal: AbortSignal.timeout(15000)
  }

  if (proxy) {
    const proxyUrl = buildProxyUrl(proxy)
    fetchOptions.dispatcher = new ProxyAgent(proxyUrl)
  }

  const res = await undiciFetch(url, fetchOptions)

  if (!res.ok) {
    throw new Error(`Failed to fetch usage for ${uuid}: ${res.status} ${res.statusText}`)
  }

  const usage = (await res.json()) as ClaudeUsageResponse

  // Check for Set-Cookie and merge
  const setCookieHeaders = res.headers.getSetCookie?.() ?? []
  let updatedHeaders: string | undefined

  if (setCookieHeaders.length > 0) {
    const originalCookie = customHeaders.cookie || customHeaders.Cookie || ''
    const mergedCookie = mergeCookies(originalCookie, setCookieHeaders)

    const updatedHeadersObj = { ...customHeaders }
    if (updatedHeadersObj.cookie) {
      updatedHeadersObj.cookie = mergedCookie
    } else if (updatedHeadersObj.Cookie) {
      updatedHeadersObj.Cookie = mergedCookie
    } else {
      updatedHeadersObj.cookie = mergedCookie
    }

    updatedHeaders = JSON.stringify(updatedHeadersObj)
  }

  return { usage, updatedHeaders }
}
