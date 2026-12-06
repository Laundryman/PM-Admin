import { config, scopes, silentRedirectUri } from '@/config/auth'
import type {
  AccountInfo,
  AuthenticationResult,
  EventMessage,
  PopupRequest,
  SilentRequest,
} from '@azure/msal-browser'
import {
  BrowserAuthError,
  InteractionRequiredAuthError,
  NavigationClient,
  PublicClientApplication,
} from '@azure/msal-browser'
// type
export type MaybeAccount = AccountInfo | null

/**
 * MSAL instance
 */
export const msal = new PublicClientApplication(config)
const callbackId = msal.addEventCallback((message: EventMessage) => {
  // Update UI or interact with EventMessage here
  //if (message.eventType === EventType.LOGIN_SUCCESS) {
  console.log('message.eventType: ', message.eventType)
  console.log(message.payload)
  //}
})
// msal.initialize()
/**
 * Auth service
 */
export const Auth = {
  /**
   * Initialize and return active account
   */
  async initialize(client?: NavigationClient): Promise<MaybeAccount> {
    // start msal
    if (!msal) {
      throw new Error('MSAL not initialized. Call initializeMSAL() before using MSAL API')
    }

    try {
      // await msal.loginRedirect()
      await msal.handleRedirectPromise()

      // hook into application router
      if (client) {
        msal.setNavigationClient(client)
      }

      // grab and set account if in session
      const accounts = msal.getAllAccounts()
      if (accounts?.length && accounts[0]) {
        this.setAccount(accounts[0])
      }

      // return any active account
      return msal.getActiveAccount()
    } catch (error) {
      throw error
    }
  },

  /**
   * Login
   */
  async login(): Promise<MaybeAccount> {
    const request: PopupRequest = {
      redirectUri: config.auth.redirectUri,
      scopes: ['offline_access', 'openid', 'profile'],
    }
    return msal
      .loginPopup(request)
      .then(async (result) => {
        // could do something with the AuthResult here if you need to
        if (!result.account) {
          throw new Error('No account found in authentication result')
        } else {
          if (result.account.idTokenClaims?.roles) {
            if (result.account.idTokenClaims?.roles.includes('System.Admin')) {
              // console.log('User has System.Admin role')
              return this.setAccount(result.account)
            }
            await msal.logoutRedirect({ account: result.account })
            throw new Error('User does not have required System.Admin role')
          } else {
            await msal.logoutRedirect({ account: result.account })
            throw new Error('No roles found in token claims')
          }
        }
      })

      .catch((error: BrowserAuthError) => {
        // if we get stuck, clear session and attempt to log in again
        if (error.errorCode === 'interaction_in_progress') {
          this.reset()
          this.logout()
          return this.login()
        }
      })
  },

  /**
   * Logout
   */
  async logout() {
    const currentAccount = msal.getActiveAccount() || undefined
    var response = await msal.logoutPopup({
      // required to make the application return to the home page
      account: currentAccount,
      mainWindowRedirectUri: '/',
      // postLogoutRedirectUri: '/'
    })
    return response
  },

  /**
   * Get token for api
   */
  async getToken() {
    const request: SilentRequest = {
      scopes,
    }
    return (
      msal
        // try getting the token silently
        .acquireTokenSilent({ ...request, redirectUri: silentRedirectUri })

        // attempt login popup if this fails
        .catch(async (error: unknown) => {
          if (error instanceof InteractionRequiredAuthError) {
            return msal.acquireTokenPopup(request)
          }
          // if (error instanceof BrowserAuthError && error.errorCode === 'interaction_in_progress') {
          //   // this.reset()
          //   // this.logout()
          //   return this.login()
          // }
          throw error
        })
        .then((result: AuthenticationResult) => {
          return result.accessToken
        })
    )
  },
  /**
   * Get ID token for Graph API
   */
  async getIdToken() {
    const request: SilentRequest = {
      scopes: [
        'https://graph.microsoft.com/user.read',
        'https://graph.microsoft.com/offline_access',
        'https://graph.microsoft.com/openid',
        'https://graph.microsoft.com/profile',
      ],
    }
    return (
      msal
        // try getting the token silently
        .acquireTokenSilent({ ...request, redirectUri: silentRedirectUri })

        // attempt login popup if this fails
        .catch(async (error: unknown) => {
          if (error instanceof InteractionRequiredAuthError) {
            return msal.acquireTokenPopup(request)
          }
          throw error
        })
        .then((result: AuthenticationResult) => {
          return result.idToken
        })
    )
  },
  /**
   * Get token for Graph API
   */
  async getGraphToken() {
    // const request: SilentRequest = {
    //   scopes: graphScopes,
    // }
    const request: SilentRequest = {
      scopes: [
        'https://graph.microsoft.com/user.read',
        'https://graph.microsoft.com/offline_access',
        'https://graph.microsoft.com/openid',
        'https://graph.microsoft.com/profile',
      ],
      account: msal.getActiveAccount() || undefined,
    }

    return (
      msal
        // try getting the token silently
        .acquireTokenSilent({ ...request, redirectUri: silentRedirectUri })

        // attempt login popup if this fails
        .catch(async (error: unknown) => {
          if (error instanceof InteractionRequiredAuthError) {
            return msal.acquireTokenPopup(request)
          }
          throw error
        })
        .then((result: AuthenticationResult) => {
          return result.accessToken
        })
    )
  },

  /**
   * Set active account
   * @private
   */
  setAccount(account: MaybeAccount): MaybeAccount {
    msal.setActiveAccount(account)
    return account
  },

  /**
   * Escape hatch when msal gets stuck
   * @private
   */
  reset() {
    sessionStorage.clear()
  },
}
