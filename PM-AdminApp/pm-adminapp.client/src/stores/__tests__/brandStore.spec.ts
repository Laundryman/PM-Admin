// @vitest-environment jsdom

import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Brand } from '@/models/Brands/brand.model'

const service = vi.hoisted(() => ({
  isInitialised: true,
  initialise: vi.fn(),
  getBrands: vi.fn(),
}))

vi.mock('@/services/Brands/BrandService', () => ({ default: service }))

import { useBrandStore } from '../brandStore'

function brand(id: number, name: string) {
  return Object.assign(new Brand(), { id, name })
}

describe('brand loading and persistence', () => {
  let pinia: Pinia

  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    service.isInitialised = true
    pinia = createPinia()
    setActivePinia(pinia)
  })

  afterEach(() => {
    disposePinia(pinia)
  })

  it('migrates the previous selection and restores the current brand data', async () => {
    localStorage.setItem('activeBrand', JSON.stringify(brand(1, 'Old name')))
    service.getBrands.mockResolvedValue({ data: [brand(1, 'Current name')] })
    const store = useBrandStore()

    await store.loadBrands()

    expect(store.activeBrand.name).toBe('Current name')
    expect(JSON.parse(localStorage.getItem('lastKnownBrand')!).name).toBe('Current name')
  })

  it('does not restore a saved brand that is no longer available', async () => {
    localStorage.setItem('lastKnownBrand', JSON.stringify(brand(2, 'Unavailable')))
    service.getBrands.mockResolvedValue({ data: [brand(1, 'Available')] })
    const store = useBrandStore()

    await store.loadBrands()

    expect(store.activeBrand.id).toBeUndefined()
    expect(JSON.parse(localStorage.getItem('lastKnownBrand')!).id).toBe(2)
  })

  it('shares in-flight loads without replacing a newer selection', async () => {
    localStorage.setItem('lastKnownBrand', JSON.stringify(brand(1, 'Saved')))
    let resolve!: (value: { data: Brand[] }) => void
    service.getBrands.mockReturnValue(new Promise((done) => { resolve = done }))
    const store = useBrandStore()

    const first = store.loadBrands()
    const second = store.loadBrands()
    store.activeBrand = brand(3, 'Selected')
    resolve({ data: [brand(1, 'Saved'), brand(3, 'Selected')] })
    await Promise.all([first, second])
    await store.loadBrands()

    expect(service.getBrands).toHaveBeenCalledTimes(1)
    expect(store.activeBrand.id).toBe(3)
    expect(JSON.parse(localStorage.getItem('lastKnownBrand')!).id).toBe(3)
  })

  it('persists consecutive changes immediately and retries failed loads', async () => {
    service.getBrands.mockRejectedValueOnce(new Error('unavailable')).mockResolvedValue({ data: [] })
    const store = useBrandStore()
    store.activeBrand = brand(1, 'First')
    store.activeBrand = brand(2, 'Second')
    expect(JSON.parse(localStorage.getItem('lastKnownBrand')!).id).toBe(2)

    await expect(store.loadBrands()).rejects.toThrow('unavailable')
    expect(store.brandsLoaded).toBe(false)
    expect(store.loadingBrands).toBe(false)
    await store.loadBrands()
    expect(store.brandsLoaded).toBe(true)
    expect(service.getBrands).toHaveBeenCalledTimes(2)
  })
})
