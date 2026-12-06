import type { Brand } from '@/models/Brands/brand.model'
import brandService from '@/services/Brands/BrandService'
import { useLocalStorage } from '@vueuse/core'
import { acceptHMRUpdate, defineStore, skipHydrate } from 'pinia'

import { ref, watch } from 'vue'

export const useBrandStore = defineStore('brandStore', () => {
  const brands = ref<Brand[]>([])
  const brandsLoaded = ref<boolean>(false)
  const loadingBrands = ref<boolean>(true)
  const activeBrand = ref({} as Brand)
  const legacyBrand = useLocalStorage('activeBrand', {} as Brand, {
    listenToStorageChanges: false,
  })
  // VueUse pauses writes while handling storage events, which can drop consecutive updates.
  const lastKnownBrand = useLocalStorage('lastKnownBrand', legacyBrand.value, {
    flush: 'sync',
    listenToStorageChanges: false,
  })
  const selectBrandPH = ref<string>('Loading Brands...')
  let loadPromise: Promise<void> | null = null

  watch(
    activeBrand,
    (brand) => {
      lastKnownBrand.value = brand
    },
    { deep: true, flush: 'sync' },
  )

  async function loadBrands() {
    if (brandsLoaded.value) return
    if (loadPromise) return loadPromise

    loadingBrands.value = true
    selectBrandPH.value = 'Loading Brands...'
    loadPromise = (async () => {
      try {
        if (!brandService.isInitialised) await brandService.initialise()
        const response = await brandService.getBrands()
        brands.value = response.data
        if (activeBrand.value?.id == null && lastKnownBrand.value?.id != null) {
          const savedBrand = brands.value.find((brand) => brand.id === lastKnownBrand.value.id)
          if (savedBrand) {
            activeBrand.value = savedBrand
          } else {
            console.warn('Previously selected brand is no longer available.')
          }
        }
        brandsLoaded.value = true
        selectBrandPH.value = 'Select a Brand'
      } catch (error) {
        selectBrandPH.value = 'Unable to load brands'
        console.error('Error loading brands:', error)
        throw error
      } finally {
        loadingBrands.value = false
      }
    })()

    try {
      await loadPromise
    } finally {
      loadPromise = null
    }
  }

  return {
    brands,
    brandsLoaded,
    loadingBrands,
    activeBrand: skipHydrate(activeBrand),
    selectBrandPH,
    loadBrands,
  }
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useBrandStore, import.meta.hot))
}
