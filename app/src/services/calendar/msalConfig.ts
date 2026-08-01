import { PublicClientApplication, type AccountInfo } from '@azure/msal-browser'

const CLIENT_ID = import.meta.env.VITE_MS_CLIENT_ID

export const msalInstance = new PublicClientApplication({
  auth: {
    clientId: CLIENT_ID ?? '',
    authority: 'https://login.microsoftonline.com/common', // accepts personal + work/school Microsoft accounts
    redirectUri: window.location.origin,
  },
  cache: {
    cacheLocation: 'sessionStorage',
  },
})

let initPromise: Promise<void> | null = null
export function ensureMsalReady(): Promise<void> {
  if (!initPromise) initPromise = msalInstance.initialize()
  return initPromise
}

export function getActiveAccount(): AccountInfo | null {
  const accounts = msalInstance.getAllAccounts()
  return accounts[0] ?? null
}
