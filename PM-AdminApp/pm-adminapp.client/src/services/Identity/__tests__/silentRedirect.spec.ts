// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { InteractionRequiredAuthError } from '@azure/msal-browser'

const calls = vi.hoisted(() => ({
  silent: vi.fn(),
  popup: vi.fn(),
}))

vi.mock('@/config/auth', () => ({
  config: { auth: { clientId: 'test', redirectUri: 'https://example.test/interactive' } },
  scopes: ['api.scope'],
  graphScopes: ['graph.scope'],
  silentRedirectUri: 'https://example.test/silent-redirect.html',
}))

vi.mock('@azure/msal-browser', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@azure/msal-browser')>()
  return {
    ...actual,
    PublicClientApplication: class {
      addEventCallback() {}
      getActiveAccount() { return null }
      acquireTokenSilent = calls.silent
      acquireTokenPopup = calls.popup
    },
  }
})

import { Auth } from '../auth'
import { Graph } from '../graph'

describe('silent token redirect', () => {
  beforeEach(() => {
    calls.silent.mockReset()
    calls.popup.mockReset()
  })

  it('uses the blank callback for each silent token request', async () => {
    calls.silent.mockResolvedValue({ accessToken: 'access', idToken: 'id' })

    await Auth.getToken()
    await Auth.getIdToken()
    await Auth.getGraphToken()
    await Graph.getGraphToken()

    expect(calls.silent).toHaveBeenCalledTimes(4)
    for (const [request] of calls.silent.mock.calls) {
      expect(request.redirectUri).toBe('https://example.test/silent-redirect.html')
    }
  })

  it('keeps interactive popup requests on the configured redirect', async () => {
    calls.silent.mockRejectedValue(new InteractionRequiredAuthError('interaction_required'))
    calls.popup.mockResolvedValue({ accessToken: 'access' })

    await Auth.getToken()

    expect(calls.popup).toHaveBeenCalledWith({ scopes: ['api.scope'] })
  })
})
