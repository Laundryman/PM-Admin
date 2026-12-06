// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  auth: {
    initialized: true,
    account: null as { homeAccountId: string } | null,
    error: '',
    initialize: vi.fn(),
    login: vi.fn(),
  },
  store: { brandsLoaded: false, loadBrands: vi.fn() },
  service: { initialise: vi.fn() },
  msal: { initialize: vi.fn() },
}))

vi.mock('@/stores/auth', () => ({ useAuthStore: () => state.auth }))
vi.mock('@/stores/brandStore', () => ({ useBrandStore: () => state.store }))
vi.mock('@/services/Brands/BrandService', () => ({ default: state.service }))
vi.mock('@/services/Identity/auth', () => ({ msal: state.msal }))
vi.mock('@/layout/AppLayout.vue', () => ({ default: { template: '<router-view />' } }))
vi.mock('@/views/Parts/PartList.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/views/LandingPageView.vue', () => ({ default: { template: '<div />' } }))

import router from '../index'

describe('brand navigation guard', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    state.auth.account = null
    state.auth.initialized = true
    state.auth.error = ''
    state.store.brandsLoaded = false
    state.service.initialise.mockResolvedValue(undefined)
    state.auth.login.mockImplementation(async () => {
      state.auth.account = { homeAccountId: 'user' }
    })
    await router.replace('/')
  })

  it('waits for brands after login before entering a protected view', async () => {
    let finish!: () => void
    state.store.loadBrands.mockReturnValue(new Promise<void>((resolve) => { finish = resolve }))

    const navigation = router.push('/parts')
    await vi.waitFor(() => expect(state.store.loadBrands).toHaveBeenCalledOnce())
    expect(router.currentRoute.value.path).toBe('/')
    finish()
    await navigation

    expect(state.auth.login).toHaveBeenCalledOnce()
    expect(router.currentRoute.value.path).toBe('/parts')
  })

  it('reports loading failure and allows a later retry', async () => {
    state.auth.account = { homeAccountId: 'user' }
    state.store.loadBrands.mockRejectedValueOnce(new Error('unavailable')).mockResolvedValue(undefined)

    await router.push('/parts')
    expect(router.currentRoute.value.path).toBe('/')
    expect(state.auth.error).toBe('Unable to load brands. Please try again.')
    await router.push('/parts')
    expect(router.currentRoute.value.path).toBe('/parts')
    expect(state.auth.error).toBe('')
  })
})
