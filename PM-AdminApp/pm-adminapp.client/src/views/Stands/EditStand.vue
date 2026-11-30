<script setup lang="ts">
import { useLocationFilters } from '@/components/composables/locationFilters'
import { useMultiSelectLists } from '@/components/composables/multiSelectList.composable'
import { useStandTypes } from '@/components/composables/standTypes.composable'
import { Country } from '@/models/Countries/country.model'
import { Region } from '@/models/Countries/region.model'
import { StandType } from '@/models/StandTypes/standType.model'
import type { FormInstance, FormSubmitEvent } from '@primevue/forms'

import { regionFilter } from '@/models/Countries/regionFilter.model'
import { Column, Row, Upright } from '@/models/Stands/columns.model'
import { searchStandInfo } from '@/models/Stands/searchStandInfo.model'
import { Stand } from '@/models/Stands/stand.model'
import { StandFilter } from '@/models/Stands/standFilter.model'
import { useBrandStore } from '@/stores/brandStore'
import { useStandStore } from '@/stores/standStore'
import { useSystemStore } from '@/stores/systemStore'
import { Form } from '@primevue/forms'
import { zodResolver } from '@primevue/forms/resolvers/zod'
import { storeToRefs } from 'pinia'
import { useToast } from 'primevue/usetoast'
import { nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { z } from 'zod'
/// consider this selector -> https://codepen.io/jmhmd/pen/JdPGgW
const router = useRouter()
const newStand = ref(false)
const multiSelectLists = useMultiSelectLists()
const standTypes = useStandTypes()
const standModel = ref<Stand>(new Stand())
const stands = ref<searchStandInfo[]>([])
const selectedStands = ref<searchStandInfo[]>([])
const toast = useToast()
const loading = ref(true)
const layout = useSystemStore()
const brandStore = useBrandStore()
const brand = storeToRefs(brandStore).activeBrand
const standStore = useStandStore()
const { stand } = storeToRefs(standStore)
const colsCount = ref<number>(0)
const pitchCount = ref<number>(0)
const colsTable = ref<Column[] | null>(null)
const rowsCount = ref<number>(0)
const rowsTable = ref<Row[] | null>(null)
const locationFilters = useLocationFilters()
const selectedRegion = ref()
const selectedCountry = ref()
const countrySelectList = ref<Country[] | null>(null)
const regionSelectList = ref<Region[] | null>(null)
const ms_selectedRegions = ref<number[] | null>(null) // MultiSelect binding
const ms_selectedCountries = ref<number[] | null>(null) // MultiSelect binding
const selectAllCountries = ref(false)
const selectAllProducts = ref(false)
const standTypesList = ref<StandType[] | null>(null)
const selectedStandType = ref<number | null>(null)
const headerGraphicUrl = import.meta.env.VITE_APP_HEADERGRAPHIC_URL
const headerGraphicSrc = ref()
const imageFile = ref<File | null>(null)
const standform = useTemplateRef<FormInstance>('stand-form')
const standTabs = useTemplateRef<HTMLDivElement>('stand-tabs')
const initialValues = ref(new Stand())
const tabId = ref('0')
const standLayoutStylesList = ref([
  { name: 'Column', id: 1 },
  { name: 'Pitch', id: 2 },
  { name: 'Column + Pitch', id: 3 },
])
const baseSchema = z.object({
  name: z.string().regex(/^[\p{L}0-9 !@#$£&()\-_`.+',"]+$/u, {
    message:
      'Name is required and can only contain alphanumeric characters plus some special characters..',
  }),
  standAssemblynumber: z.string().regex(/^[\p{L}0-9 !@#$£&()\-_`.+,"]+$/u, {
    message:
      'Stand Assembly Number is required and can only contain alphanumeric characters plus some special characters..',
  }),

  // description: z.string().nonempty({ message: 'Description is required.' }),
  // categoryId: z.number().nonnegative({ message: 'Category is required.' }),
  // parentCategoryId: z.number().nonnegative({ message: 'Parent Category is required.' }),
  standType: z.number().nonnegative({ message: 'Stand Type is required.' }),
  layoutStyle: z.number().nonnegative({ message: 'Layout Style is required.' }),
  width: z.number({ message: 'Width is required.' }),
  height: z.number({ message: 'Height is required.' }),
  footerHeight: z.number({ message: 'Footer height is required.' }),
  headerHeight: z.number({ message: 'Header height is required.' }),
  merchWidth: z.number({ message: 'Merch width is required.' }),
  merchHeight: z.number({ message: 'Merch height is required.' }),
  msregions: z.array(z.number()).min(1, { message: 'At least one region is required.' }),
  countries: z.array(z.number()).min(1, { message: 'At least one country is required.' }),
  cols: z.number().min(0, { message: 'Columns must be greater than or equal to 0.' }),
  rows: z.number().min(0, { message: 'Rows must be greater than or equal to 0.' }),
  //   horizontalPitchSize: z
  //     .number()
  //     .min(1, { message: 'Default pitch size must be greater than or equal to 1.' }),
})

const preprocessedSchema = z.preprocess((data: unknown) => {
  if (
    data !== null &&
    typeof data === 'object' &&
    'horizontalPitchSize' in data &&
    data.horizontalPitchSize == null
  ) {
    return { ...data, horizontalPitchSize: 0 }
  }
  return data
}, baseSchema)

const schema = preprocessedSchema
  .refine((data) => data.merchWidth <= data.width, {
    message: 'Merch width must be less than or equal to stand width.',
    path: ['merchWidth'],
    when(payload) {
      return baseSchema.pick({ merchWidth: true, width: true }).safeParse(payload.value).success
    },
  })
  .refine((data) => data.merchHeight <= data.height, {
    message: 'Merch height must be less than or equal to stand height.',
    path: ['merchHeight'],
    when(payload) {
      return baseSchema
        .pick({ merchHeight: true, height: true, footerHeight: true, headerHeight: true })
        .safeParse(payload.value).success
    },
  })
  .refine(
    (data) => {
      if (data.layoutStyle != 2 && data.cols == 0) return false
      return true
    },
    {
      message: 'Columns must be greater than 0 when layout style is not Pitch.',
      path: ['cols'],
      when(payload) {
        return baseSchema.pick({ layoutStyle: true, cols: true }).safeParse(payload.value).success
      },
    },
  )
// .refine(
//   (data) => {
//     console.log(data)
//     if (
//       (data.layoutStyle == 2 || data.layoutStyle == 3) &&
//       (data.horizontalPitchSize == 0 || data.horizontalPitchSize == null)
//     )
//       return false
//     return true
//   },
//   {
//     message: 'Default pitch size must be greater than 0 when layout style is Pitch.',
//     path: ['horizontalPitchSize'],
//     when(payload) {
//       return baseSchema
//         .pick({ layoutStyle: true, horizontalPitchSize: true })
//         .safeParse(payload.value).success
//     },
//   },
// )
const resolver = ref(zodResolver(schema))

// const resolver = ({ values }: any) => {
//   const errors = {} as any
//   console.log('Validating form with values:', values)
//   if (!values.name) {
//     errors.name = [{ message: 'Name is required.' }]
//   }
//   if (!values.description) {
//     errors.description = [{ message: 'Description is required.' }]
//   }
//   if (!values.categoryId) {
//     errors.categoryId = [{ message: 'Category is required.' }]
//   }
//   if (!values.parentCategoryId) {
//     errors.parentCategoryId = [{ message: 'Parent Category is required.' }]
//   }
//   return {
//     values, // (Optional) Used to pass current form values to submit event.
//     errors,
//   }
// }
/////////////////////////////////////////////////////
// Lifecycle Hooks
/////////////////////////////////////////////////////
onMounted(async () => {
  // await initialiseStandForm()
  layout.layoutState.disableBrandSelect = true
  var standFilter = new StandFilter()
  standFilter.id = Number(router.currentRoute.value.params.id) || 0
  await standStore.initialize(standFilter.id)
  if (router.currentRoute.value.name !== 'newStand') {
    if (stand.value == null) {
      toast.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Stand not found.',
        life: 5000,
      })
      router.push({ name: 'stands' })
      loading.value = false
      return
    }
    if (stand.value.brandId != brandStore.activeBrand?.id) {
      const wrongBrand = brandStore.brands.find((b) => b.id === stand.value.brandId)?.name ?? ''
      toast.add({
        severity: 'error',
        summary: 'Brand Mismatch',
        detail:
          'The stand does not belong to the active brand. Please switch to ' +
          wrongBrand +
          ' to edit this stand.',
        life: 5000,
      })
      router.push({ name: 'stands' }) // Stop further execution if brand mismatch occurs
      loading.value = false
      return
    }
  }

  standModel.value = { ...standStore.stand } as Stand //clone(product.value)
  standModel.value.cols = standModel.value.cols ?? 0
  standModel.value.rows = standModel.value.rows ?? 0
  if (
    router.currentRoute.value.name === 'editStand' ||
    router.currentRoute.value.name === 'copyStand'
  ) {
    standform.value.setFieldValue('name', standStore.stand.name)
    standform.value.setFieldValue('description', standStore.stand.description)
    standform.value.setFieldValue('layoutStyle', standStore.stand.layoutStyle)
    standform.value.setFieldValue('height', standStore.stand.height)
    standform.value.setFieldValue('width', standStore.stand.width)
    standform.value.setFieldValue('merchHeight', standStore.stand.merchHeight)
    standform.value.setFieldValue('merchWidth', standStore.stand.merchWidth)
    standform.value.setFieldValue('footerHeight', standStore.stand.footerHeight)
    standform.value.setFieldValue('headerHeight', standStore.stand.headerHeight)
    standform.value.setFieldValue('cols', standStore.stand.cols)
    standform.value.setFieldValue('rows', standStore.stand.rows)
    standform.value.setFieldValue('horizontalPitchSize', standStore.stand.horizontalPitchSize)
    standform.value.setFieldValue('horizontalPitchCount', standStore.stand.horizontalPitchCount)
    colsCount.value = standStore.stand.cols ?? 0
    rowsCount.value = standStore.stand.rows ?? 0
  }
  await standTypes.getStandTypes().then((response) => {
    standTypesList.value = response
    standModel.value.standType = standTypesList.value?.find(
      (st) => st.id === standModel.value.standTypeId,
    ) as StandType
    if (
      router.currentRoute.value.name === 'editStand' ||
      router.currentRoute.value.name === 'copyStand'
    ) {
      selectedStandType.value = standModel.value.standType.id ?? null
      standform.value.setFieldValue('standType', standModel.value.standType.id)
    }
  })

  if (router.currentRoute.value.name === 'newStand') {
    newStand.value = true
    standModel.value.brandId = brandStore.activeBrand?.id ?? 0
    standform.value?.setFieldValue('cols', standModel.value.cols)
    standform.value?.setFieldValue('rows', standModel.value.rows)
  }

  if (router.currentRoute.value.name !== 'newStand') {
    colsTable.value = standModel.value.columnList ?? []
  }
  rowsTable.value = standModel.value.rowList ?? []

  let brandid = brandStore.activeBrand?.id ?? 0
  let rFilter = new regionFilter()
  rFilter.brandId = brandid
  await locationFilters.getRegions(rFilter).then((response) => {
    regionSelectList.value = response
  })

  if (router.currentRoute.value.name === 'copyStand') {
    standModel.value.id = 0 //reset for copy
    standModel.value.name = standModel.value.name + ' - Copy'
    standModel.value.description = standModel.value.description + '-COPY'
    standModel.value.headerGraphic = ''

    headerGraphicSrc.value = ''
  }

  if (router.currentRoute.value.name === 'newStand') {
    standModel.value.brandId = brandStore.activeBrand?.id ?? 0
    ms_selectedRegions.value = []
    ms_selectedCountries.value = []
  }

  if (standModel.value.headerGraphic != null && standModel.value.headerGraphic.length > 0) {
    headerGraphicSrc.value = headerGraphicUrl + standModel.value.headerGraphic
  }
  if (router.currentRoute.value.name === 'editStand') {
    ms_selectedRegions.value = standModel.value.regions.map((c) => c.id)
    countrySelectList.value = await locationFilters.getCountriesForRegions(ms_selectedRegions.value)
    ms_selectedCountries.value = standModel.value.countries.map((c) => c.id)
    standform.value?.setFieldValue('msregions', ms_selectedRegions.value ?? [])
    standform.value?.setFieldValue(
      'countries',
      countrySelectList.value?.map((item) => item.id) ?? [],
    )
  }

  // set up the cols and rows tables for the stand
  if (router.currentRoute.value.name === 'newStand') {
    if (standModel.value.cols > 0) {
      if (standform.value.fields['cols'].states.value == 0) {
        standform.value.setFieldValue('cols', standModel.value.cols)
      }
    } else {
      standform.value.setFieldValue('cols', 1)
      standModel.value.cols = 1
    }
    if (standModel.value.rows > 0) {
      if (standform.value.fields['rows']) {
        if (standform.value.fields['rows'].states.value == 0) {
          standform.value.setFieldValue('rows', standModel.value.rows)
        }
      }
    } else {
      standform.value.setFieldValue('rows', 1)
      standModel.value.rows = 1
    }
  }
  loading.value = false
})

function initialiseStandForm() {
  standform.value?.setValues({ ...standModel.value })
  // standform.value?.setFieldValue('countries', [])

  //default the selection to ALL COUNTRIES LP - so user sees something
  // selectedRegion.value =
  //   regionSelectList.value?.find((region) => region.name === 'ALL COUNTRIES LP')?.id || null
  // onRegionChange()
}

////////////////////////////////////////////////////
// Location Handlers
////////////////////////////////////////////////////
async function onSelectAllRegionsChange() {
  ms_selectedRegions.value = regionSelectList.value?.map((item) => item.id) ?? []
  countrySelectList.value = await locationFilters.getCountriesForRegions(ms_selectedRegions.value)
  //remove any countries no longer in the list
  let newSelectList = ms_selectedCountries.value?.filter((countryId) =>
    countrySelectList.value?.some((c) => c.id === countryId),
  )
  if (newSelectList) {
    ms_selectedCountries.value = newSelectList
  } else {
    ms_selectedCountries.value = []
  }

  multiSelectLists.manageSelectedValues(
    ms_selectedRegions.value,
    regionSelectList.value ?? [],
    standModel.value.regions ?? [],
  )
  multiSelectLists.manageSelectedValues(
    ms_selectedCountries.value ?? [],
    countrySelectList.value ?? [],
    standModel.value.countries ?? [],
  )

  standModel.value.regions = ms_selectedRegions.value
    .map((regionId) => regionSelectList.value.find((r) => r.id === regionId))
    .filter((r) => r !== undefined)
  standModel.value.regionsList = standModel.value.regions?.map((r) => r.id).join(',') || ''
}

function clearRegionSelection() {
  ms_selectedRegions.value = []
  standModel.value.regions = []
  standModel.value.regionsList = ''
  clearCountrySelection()
}
async function onRegionChange(evt: any) {
  countrySelectList.value = await locationFilters.getCountriesForRegions(ms_selectedRegions.value)
  //remove any countries no longer in the list
  let newSelectList = ms_selectedCountries.value?.filter((countryId) =>
    countrySelectList.value?.some((c) => c.id === countryId),
  )
  if (newSelectList) {
    ms_selectedCountries.value = newSelectList
  } else {
    ms_selectedCountries.value = []
  }
  multiSelectLists.manageSelectedValues(
    evt.value,
    regionSelectList.value ?? [],
    standModel.value.regions ?? [],
  )
  multiSelectLists.manageSelectedValues(
    ms_selectedCountries.value ?? [],
    countrySelectList.value ?? [],
    standModel.value.countries ?? [],
  )

  standModel.value.regionsList = standModel.value.regions?.map((r) => r.id).join(',') || ''
  standModel.value.regions =
    regionSelectList.value?.filter((r) => ms_selectedRegions.value?.includes(r.id)) || []
}

async function onCountryChange(evt: any) {
  // manageSelectedCountries(evt.value)
  multiSelectLists.manageSelectedValues(
    evt.value,
    countrySelectList.value ?? [],
    standModel.value.countries ?? [],
  )
  // console.log('Selected Countries after region change', ms_selectedCountries.value)
  // console.log('Part Model Countries after region change', standModel.value.countries)
  // let someArray = standModel.value.countries ?? []

  standModel.value.countriesList = standModel.value.countries?.map((c) => c.id).join(',') || ''
  standModel.value.countries =
    countrySelectList.value?.filter((c) => ms_selectedCountries.value?.includes(c.id)) || []
}

function onSelectAllCountriesChange(event: any) {
  standform.value?.setFieldValue('countries', countrySelectList.value?.map((item) => item.id) ?? [])
  ms_selectedCountries.value = countrySelectList.value?.map((item) => item.id) ?? []

  selectAllCountries.value = event.checked
  multiSelectLists.manageSelectedValues(
    ms_selectedCountries.value,
    countrySelectList.value ?? [],
    standModel.value.countries ?? [],
  )

  //convert the selected countries to a comma separated list of ids for the stand model
  standModel.value.countriesList = ms_selectedCountries.value?.join(',') ?? ''
  standModel.value.countries =
    countrySelectList.value?.filter((c) => ms_selectedCountries.value?.includes(c.id)) || []
}

// function onSelectAllCountriesChange(event: any) {
//   ms_selectedCountries.value = (countrySelectList.value?.map((item) => item.id) ?? [])
//   selectAllCountries.value = true
//   multiSelectLists.manageSelectedValues(
//     ms_selectedCountries.value,
//     countrySelectList.value ?? [],
//     productModel.value.countries ?? [],
//   )
//   productModel.value.countriesList = productModel.value.countries?.map((c) => c.id).join(',') || ''
//     //enable shade management if at least one country is selected
//     shadeEditable.value = ms_selectedCountries.value.length > 0
// }

function clearCountrySelection() {
  ms_selectedCountries.value = []
  standModel.value.countries = []
  standModel.value.countriesList = ''
}

const isRegionSelected = (region) => ms_selectedRegions.value.includes(region.id)
const isCountrySelected = (country) => ms_selectedCountries.value.includes(country.id)

function onLayoutStyleChange(evt: any) {
  standModel.value.layoutStyle = evt.value
  standModel.value.cols = 0
  standform.value?.setFieldValue('cols', 0)
}

function onStandTypeChange(evt: any) {
  // handle stand type change logic here
  standModel.value.standTypeId = evt.value
  standModel.value.standTypeName = evt.option?.name ?? ''
}

////////////////////////////////////////////////////
// Stand Layout Handlers (rows/columns/uprights)
/////////////////////////////////////////////////////

watch(
  () => standModel.value.cols,
  (newValue: number | undefined) => {
    //colsTable.value = []
    if (newValue == undefined) newValue = 0

    if (colsCount.value == null || colsTable.value == null) {
      colsTable.value = []
    }
    if (newValue < colsCount.value) {
      colsTable.value = standModel.value.columnList?.slice(0, newValue) ?? []
      standModel.value.columnList = colsTable.value
    }
    if (newValue > colsCount.value) {
      for (let i = colsCount.value; i < (newValue ?? 0); i++) {
        var col = new Column()
        col.position = i + 1
        col.width = 0
        colsTable.value.push(col)
      }
      standModel.value.columnList = colsTable.value
    }

    colsCount.value = newValue ?? 0
    standModel.value.defaultColWidth = Math.floor(standModel.value.merchWidth / (newValue ?? 1))
    if (standModel.value.equalCols) {
      standModel.value.totalColWidth =
        (colsCount.value ?? 0) * (standModel.value.defaultColWidth ?? 0)
    } else {
      standModel.value.totalColWidth =
        standModel.value.columnList?.reduce((total, col) => total + (col.width ?? 0), 0) ?? 0
    }
  },
)

watch(
  () => standModel.value.rows,
  (newValue: number | undefined) => {
    //colsTable.value = []
    if (newValue == undefined) newValue = 0

    if (rowsCount.value == null || rowsTable.value == null) {
      rowsTable.value = []
    }
    if (newValue < rowsCount.value) {
      rowsTable.value = standModel.value.rowList?.slice(0, newValue) ?? []
      standModel.value.rowList = rowsTable.value
    }
    if (newValue > rowsCount.value) {
      for (let i = rowsCount.value; i < (newValue ?? 0); i++) {
        var row = new Row()
        row.position = i + 1
        rowsTable.value.push(row)
      }
      standModel.value.rowList = rowsTable.value
    }

    rowsCount.value = newValue ?? 0
    standModel.value.defaultRowHeight = Math.floor(standModel.value.merchHeight / (newValue ?? 1))
    if (standModel.value.equalRows) {
      standModel.value.totalRowHeight =
        (rowsCount.value ?? 0) * (standModel.value.defaultRowHeight ?? 0)
    } else {
      standModel.value.totalRowHeight =
        standModel.value.rowList?.reduce((total, row) => total + (row.height ?? 0), 0) ?? 0
    }
  },
)

function addUpright(position: number) {
  let col = colsTable.value?.find((c) => c.position === position)
  if (col) {
    if (!col.columnUprightList) {
      col.columnUprightList = []
    }
    let upright = new Upright()
    upright.position = (col.columnUprightList.length ?? 0) + 1

    // col.uprights.push(upright)
    standModel.value.columnList
      .find((c) => c.position === position)
      ?.columnUprightList?.push(upright)
  }
}

function delUpright(colPosition: number, position: number) {
  let col = colsTable.value?.find((c) => c.position === colPosition)
  let upright = col?.columnUprightList?.find((u) => u.position === position)
  if (col && upright && col.columnUprightList) {
    col.columnUprightList = col.columnUprightList.filter((u) => u.position !== position)
  } //
  //if (col && col.uprights && col.uprights.length > 0) { col.uprights.pop() } }
}

function changecolCount(event: any) {
  // colsCount.value = event
  // standModel.value.cols = event
}
//Column Layout Change Handler
function changeColLayout(event: any) {
  if (event.value) {
    standModel.value.defaultColWidth = Math.floor(
      standModel.value.merchWidth / (standModel.value.cols ?? 1),
    )
  }
}

//Column Layout Change Handler
function changeRowLayout(event: any) {
  if (event.value) {
    standModel.value.defaultRowHeight = Math.floor(
      standModel.value.merchHeight / (standModel.value.rows ?? 1),
    )
  }
}

async function changeTab(tab: string) {
  //need to accomodate the fact that the cols and rows might be null as not loaded until tab change
  if (standModel.value.cols > 0) {
    if (standform.value.fields['cols'].states.value == 0) {
      standform.value.setFieldValue('cols', standModel.value.cols)
    }
  } else {
    standform.value.setFieldValue('cols', 1)
    standModel.value.cols = 1
  }
  if (standModel.value.rows > 0) {
    if (standform.value.fields['rows']) {
      if (standform.value.fields['rows'].states.value == 0) {
        standform.value.setFieldValue('rows', standModel.value.rows)
      }
    }
  } else {
    standform.value.setFieldValue('rows', 1)
    standModel.value.rows = 1
  }
  const valid = await standform.value?.validate()
  if (valid.values) {
    tabId.value = tab
    await scrollToFirstError()
  }
}

async function scrollToFirstError() {
  await nextTick()
  const activePanel = standTabs.value?.querySelector('[role="tabpanel"][data-p-active="true"]')
  const invalidField = activePanel?.querySelector<HTMLElement>('.p-invalid, [aria-invalid="true"]')
  const target = invalidField?.closest<HTMLElement>('.flex.flex-col') ?? invalidField
  target?.scrollIntoView({ behavior: 'smooth', block: 'end', inline: 'nearest' })
}

async function validateLayout() {
  //col validation
  let validLayout = true
  if (standModel.value.layoutStyle == 1 || standModel.value.layoutStyle == 3) {
    const cols = colsTable.value ?? []
    for (const col of cols) {
      if (!col.width || col.width == 0) {
        let colField = standform.value.fields['cols']
        colField.states.invalid = true
        colField.states.error = {
          message: `Column at position ${col.position} must have a width greater than 0.`,
        }
        toast.add({
          severity: 'error',
          summary: 'Error',
          detail: `Column at position ${col.position} must have a width greater than 0.`,
          life: 5000,
        })
        validLayout = false
      }
    }
  }

  if (standModel.value.layoutStyle == 2) {
    const horizontalPitchCountField = standform.value.fields['horizontalPitchCount']
    if (!standModel.value.horizontalPitchCount || standModel.value.horizontalPitchCount == 0) {
      horizontalPitchCountField.states.invalid = true
      horizontalPitchCountField.states.error = {
        message: `Horizontal pitch count must be greater than 0 for the selected layout style.`,
      }
      validLayout = false
    }

    const horizontalPitchSizeField = standform.value.fields['horizontalPitchSize']
    if (!standModel.value.horizontalPitchSize || standModel.value.horizontalPitchSize == 0) {
      horizontalPitchSizeField.states.invalid = true
      horizontalPitchSizeField.states.error = {
        message: `Horizontal pitch size must be greater than 0 for the selected layout style.`,
      }
      validLayout = false
    }
  }
  //row validation
  if (standModel.value.layoutStyle == 1) {
    const rows = rowsTable.value ?? []
    for (const row of rows) {
      if (!row.height || row.height == 0) {
        let rowField = standform.value.fields['rows']
        rowField.states.invalid = true
        rowField.states.valid = false
        rowField.states.error = {
          message: `Row at position ${row.position} must have a height greater than 0.`,
        }

        validLayout = false
      }
    }
  }

  if (
    (standModel.value.layoutStyle == 2 || standModel.value.layoutStyle == 3) &&
    (standModel.value.shelfIncrement == 0 || standModel.value.shelfIncrement == null)
  ) {
    let shelfIncrementField = standform.value.fields['shelfIncrement']
    shelfIncrementField.states.invalid = true
    shelfIncrementField.states.error = {
      message: `Pitch size must be greater than 0 for the selected layout style.`,
    }

    validLayout = false
  }

  return validLayout
}
async function onFormSubmit({ valid, states }: FormSubmitEvent) {
  // await AddColumnsAndRowsToModel()
  //need to validate the cols have proper widths
  const colsValid = await validateLayout()
  if (!valid || !colsValid) {
    const layoutFields = new Set([
      'cols',
      'rows',
      'shelfIncrement',
      'horizontalPitchCount',
      'horizontalPitchSize',
    ])
    const detailsInvalid = Object.entries(states).some(
      ([field, state]) => !layoutFields.has(field) && state.invalid,
    )
    tabId.value = detailsInvalid ? '0' : '1'
    await scrollToFirstError()
  }
  if (valid && colsValid) {
    standModel.value.brandId = brandStore.activeBrand?.id ?? 0
    standModel.value.standTypeId = selectedStandType.value ?? 0
    standModel.value.regionsList = ms_selectedRegions.value?.join(',') ?? ''
    standModel.value.countriesList = ms_selectedCountries.value?.join(',') ?? ''
    standModel.value.footerHeight = standModel.value.footerHeight ?? 0
    standModel.value.footerWidth = standModel.value.footerWidth ?? 0

    await AddColumnsAndRowsToModel()
    if (newStand.value == true) {
      await standStore.createStand(standModel.value).then((response) => {
        if (response) {
          toast.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Stand saved successfully.',
            life: 5000,
          })
          router.push({ name: 'stands' })
        } else {
          toast.add({
            severity: 'error',
            summary: 'Error',
            detail: 'An error occurred while creating the stand.',
            life: 5000,
          })
        }
      })
    } else {
      // await standStore.initialize(standModel.value.id ?? 0)
      await standStore.saveStand(standModel.value).then((response) => {
        if (response) {
          toast.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Stand saved successfully.',
            life: 5000,
          })
          router.push({ name: 'stands' })
        } else {
          toast.add({
            severity: 'error',
            summary: 'Error',
            detail: 'An error occurred while saving the stand.',
            life: 5000,
          })
        }
      })
    }
  }

  async function AddColumnsAndRowsToModel() {
    const cols = colsTable.value ?? []
    const rows = rowsTable.value ?? []
    const uprights: Upright[] = []
    const origCols = standModel.value.columnList ?? []
    standModel.value.columnList.forEach((element) => {
      let editCol = cols.find((c) => c.position === element.position)
      if (editCol) {
        element.width = editCol.width ?? 0
      }
      if (editCol.columnUprightList?.length) {
        editCol.columnUprightList?.forEach((upright) => {
          updateUprightWidth(upright, element.position)
        })
      }
    })
    cols.forEach((element) => {
      let origCol = origCols.find((c) => c.position === element.position)
      if (!origCol) {
        //new column
        let newCol = new Column()
        newCol.position = element.position
        newCol.width = element.width ?? 0
        newCol.columnUprightList = element.columnUprightList ?? []
        standModel.value.columnList?.push(newCol)
      }
    })
  }
}

async function updateUprightWidth(newUpright: Upright, columnPosition: number) {
  const col = standModel.value.columnList.find((c) => c.position === columnPosition)
  if (col) {
    const upright = col.columnUprightList?.find((u) => u.position === newUpright.position)
    if (upright) {
      upright.width = newUpright.width ?? 0
    } else {
      const newColUpright = new Upright()
      newColUpright.position = newUpright.position
      newColUpright.width = newUpright.width ?? 0
      col.columnUprightList?.push(newColUpright)
    }
  }
}

function onCancel() {
  router.back()
}

const textFieldInputTooltip = `<div class="flex items-center">
  <span>Text fields can only contain alphanumeric characters plus some special characters.</span>
  <div class="ml-2">! @ # $ £ & ( ) - _ \` . + , ' </div>
  </div>`
</script>

<template>
  <ProgressSpinner v-if="loading" class="z-1110" style="position: fixed; top: 50%; left: 55%" />
  <BlockUI :blocked="loading">
    <div
      class="flex absolute w-full h-full justify-center items-center"
      :class="{ hidden: !loading }"
    ></div>
    <div>
      <h1><span v-if="!newStand">Edit Stand</span><span v-else>New Stand</span></h1>
      <div class="edit-stand-view">
        <Toast position="top-right" group="tr" />
        <Toast position="bottom-center" group="bc" />
        <div class="mb-5">
          <Button
            label="Back to Stands"
            icon="pi pi-arrow-left"
            class="p-button-text"
            @click="router.back()"
          />
        </div>
        <div :class="{ 'z-1003': !loading }" class="w-full sticky bg-white top-16 block p-10">
          <h2><span v-if="!newStand">Edit Stand</span><span v-else>New Stand</span></h2>
          <div class="m-5 p-5 mb-0 pb-0 grid gap-2 grid-cols-3">
            <div class="flex flex-col gap-1">
              <span class="font-bold text-x inline">{{ standModel.name }}</span>
              <span class="text-gray-600 inline"
                >Stand Assembly Number: {{ standModel.standAssemblyNumber }}</span
              >
            </div>
            <div class="flex flex-col gap-1">
              <div class="flex gap-2">
                <span class="font-bold inline">{{ standModel.standType?.name }}</span>
              </div>
              <div class="flex gap-2">
                <span class="text-gray-600 inline">Layout Style: </span>
                <span class="text-gray-600 inline">{{
                  standLayoutStylesList.find((style) => style.id === standModel.layoutStyle)?.name
                }}</span>
              </div>
            </div>
            <div class="flex flex-col gap-1">
              <div class="flex gap-2">
                <span class="font-bold inline"> Height x Width: </span>
                <span class="text-gray-600 inline"
                  >{{ standModel.height }} x {{ standModel.width }}
                </span>
              </div>
              <div class="flex gap-2">
                <span class="font-bold inline"> Merch Space: </span>
                <span class="text-gray-600 inline">
                  {{ standModel.merchHeight }} x{{ standModel.merchWidth }}
                </span>
              </div>
            </div>

            <!-- <div class="flex flex-col gap-1">
            <img :src="productImageSrc" class="cassette-icon max-w-40"></img>
        </div> -->
          </div>
          <div class="w-full p-10 pb-0">
            <Button @click="changeTab('0')" label="Details" class="" :outlined="tabId !== '0'" />
            <Button @click="changeTab('1')" label="Layout" class="" :outlined="tabId !== '1'" />
            <!-- <Button @click="tabId = '2'" label="Rows" class="" :outlined="tabId !== '2'" /> -->
          </div>
        </div>

        <div ref="stand-tabs" class="card grid grid-cols-1 gap-4 justify-center">
          <Form
            ref="stand-form"
            v-slot="$form"
            :initialValues
            :resolver
            @submit="onFormSubmit"
            class=""
          >
            <Tabs v-model:value="tabId">
              <TabPanels>
                <TabPanel value="0">
                  <div class="bg-gray-50 col-span-2 p-10 mb-5">
                    <fieldset legend="Part Details" class="col-span-2 mb-12">
                      <legend class="text-lg font-bold mb-2">Details</legend>
                      <div class="grid grid-cols-2 gap-10">
                        <div class="flex flex-col gap-1">
                          <label for="name">Stand Name:</label>
                          <InputText
                            v-tooltip.bottom="{ value: textFieldInputTooltip, escape: false }"
                            v-model="standModel.name"
                            name="name"
                            :value="standModel.name"
                            type="text"
                            length="255"
                            placeholder="Stand Name"
                            fluid
                          />
                          <Message
                            v-if="$form.name?.invalid"
                            severity="error"
                            size="small"
                            variant="simple"
                            >{{ $form.name.error?.message }}</Message
                          >
                        </div>
                        <div class="flex flex-col gap-1">
                          <label for="description">Stand Assembly Number:</label>
                          <InputText
                            v-model="standModel.standAssemblyNumber"
                            name="standAssemblyNumber"
                            type="text"
                            length="255"
                            placeholder="Stand Assembly Number"
                            fluid
                          />
                          <Message
                            v-if="$form.standAssemblyNumber?.invalid"
                            severity="error"
                            size="small"
                            variant="simple"
                            >{{ $form.standAssemblyNumber.error?.message }}</Message
                          >
                        </div>
                      </div>
                      <div class="grid grid-cols-2 gap-10 mt-10">
                        <div class="flex flex-col gap-2">
                          <label for="standType">Stand Type:</label>
                          <Select
                            v-model="selectedStandType"
                            :options="standTypesList ?? []"
                            id="standType"
                            name="standType"
                            class="w-full"
                            option-label="name"
                            option-value="id"
                            @change="onStandTypeChange"
                          >
                            <template #option="option">
                              <div class="flex align-items-center">
                                <span>{{ option.option.name }}</span>
                              </div>
                            </template>
                          </Select>
                          <Message
                            v-if="$form.standType?.invalid"
                            severity="error"
                            size="small"
                            variant="simple"
                            >{{ $form.standType.error?.message }}
                          </Message>
                        </div>
                        <div class="flex flex-col gap-2">
                          <label for="layoutStyle">Layout Style:</label>
                          <Select
                            v-model="standModel.layoutStyle"
                            :options="standLayoutStylesList ?? []"
                            id="layoutStyle"
                            name="layoutStyle"
                            class="w-full"
                            option-label="name"
                            option-value="id"
                            @change="onLayoutStyleChange"
                          >
                            <template #option="option">
                              <div class="flex align-items-center">
                                <span>{{ option.option.name }}</span>
                              </div>
                            </template>
                          </Select>
                          <Message
                            v-if="$form.layoutStyle?.invalid"
                            severity="error"
                            size="small"
                            variant="simple"
                            >{{ $form.layoutStyle.error?.message }}
                          </Message>
                        </div>
                      </div>
                      <div class="grid grid-cols-2 gap-10 mt-10">
                        <div class="flex flex-col gap-1">
                          <label for="discontinued">Discontinued:</label>
                          <ToggleButton
                            name="discontinued"
                            v-model="standModel.discontinued"
                            onLabel="Yes"
                            offLabel="No"
                            onIcon="pi pi-check"
                            offIcon="pi pi-times"
                            class="w-24 mt-2"
                          ></ToggleButton>
                        </div>
                        <div class="flex flex-col gap-1">
                          <label for="published">Published:</label>
                          <ToggleButton
                            name="published"
                            v-model="standModel.published"
                            onLabel="Yes"
                            offLabel="No"
                            onIcon="pi pi-check"
                            offIcon="pi pi-times"
                            class="w-24 mt-2"
                          ></ToggleButton>
                        </div>
                      </div>
                    </fieldset>
                  </div>
                  <div class="bg-gray-50 col-span-2 p-10 mb-5">
                    <fieldset legend="Location" class="col-span-2">
                      <legend class="text-lg font-bold mb-2">Location</legend>
                      <div class="grid grid-cols-3 gap-10">
                        <div class="flex flex-col gap-2">
                          <label for="region">Region:</label>
                          <Select
                            name="region"
                            multiple
                            v-model="ms_selectedRegions"
                            :options="regionSelectList ?? []"
                            id="region"
                            class="w-full"
                            option-label="name"
                            option-value="id"
                            @change="onRegionChange"
                          >
                            <template #header>
                              <div class="flex items-center gap-1 px-3 pt-2">
                                <Button
                                  variant="text"
                                  size="small"
                                  @click="onSelectAllRegionsChange()"
                                  >Select All</Button
                                >
                                <Button
                                  variant="text"
                                  size="small"
                                  severity="secondary"
                                  @click="clearRegionSelection"
                                  >Clear</Button
                                >
                              </div>
                            </template>
                            <template #option="slotProps">
                              <div class="flex items-center gap-2">
                                <Checkbox
                                  :modelValue="isRegionSelected(slotProps.option)"
                                  binary
                                  :tabindex="-1"
                                  readonly
                                />
                                <span>{{ slotProps.option.name }}</span>
                              </div>
                            </template>
                          </Select>
                        </div>
                        <div class="flex flex-col gap-2">
                          <label for="country">Country:</label>
                          <Select
                            placeholder="Select a region first"
                            multiple
                            name="countries"
                            v-model="ms_selectedCountries"
                            :options="countrySelectList ?? []"
                            id="country"
                            class="w-full"
                            option-label="name"
                            option-value="id"
                            @change="onCountryChange"
                          >
                            <template #header>
                              <div class="flex items-center gap-1 px-3 pt-2">
                                <Button
                                  variant="text"
                                  size="small"
                                  @click="onSelectAllCountriesChange($event)"
                                  >Select All</Button
                                >
                                <Button
                                  variant="text"
                                  size="small"
                                  severity="secondary"
                                  @click="clearCountrySelection"
                                  >Clear</Button
                                >
                              </div>
                            </template>
                            <template #option="slotProps">
                              <div class="flex items-center gap-2">
                                <Checkbox
                                  :modelValue="isCountrySelected(slotProps.option)"
                                  binary
                                  :tabindex="-1"
                                  readonly
                                />
                                <span>{{ slotProps.option.name }}</span>
                              </div>
                            </template>
                          </Select>
                          <Message
                            v-if="$form.countries?.invalid"
                            severity="error"
                            size="small"
                            variant="simple"
                            >{{ $form.countries.error?.message }}</Message
                          >
                        </div>
                        <div class="flex gap-2 flex-wrap max-h-40 overflow-auto">
                          <Button
                            label="Clear Selection"
                            class="w-text-left"
                            @click="clearCountrySelection"
                          />
                          <template v-for="country in standModel.countries">
                            <Chip class="flex-wrap" :label="country.name"></Chip>
                          </template>
                        </div>
                      </div>
                    </fieldset>
                  </div>
                  <div class="bg-gray-50 col-span-2 p-10 mb-5">
                    <fieldset legend="Dimensions" class="col-span-2">
                      <legend class="text-lg font-bold mb-2">Dimensions</legend>
                      <div class="grid grid-cols-2 gap-10">
                        <div class="flex flex-col gap-1">
                          <label for="Height">Height:</label>
                          <InputNumber
                            name="height"
                            placeholder="Height"
                            fluid
                            v-model="standModel.height"
                          />
                          <Message
                            v-if="$form.height?.invalid"
                            severity="error"
                            size="small"
                            variant="simple"
                            >{{ $form.height.error?.message }}</Message
                          >
                        </div>
                        <div class="flex flex-col gap-1">
                          <label for="width">Width:</label>
                          <InputNumber
                            name="width"
                            placeholder="Width"
                            fluid
                            v-model="standModel.width"
                          />
                          <Message
                            v-if="$form.width?.invalid"
                            severity="error"
                            size="small"
                            variant="simple"
                            >{{ $form.width.error?.message }}</Message
                          >
                        </div>
                        <!-- <div class="flex flex-col gap-1">
                        <label for="merchHeight">Merchendising Height:</label>
                        <InputNumber
                          name="merchHeight"
                          placeholder="Merchendising Height"
                          fluid
                          v-model="standModel.merchHeight"
                        />
                      </div>

                      <div class="flex flex-col gap-1">
                        <label for="merchWidth">Merchendising Width:</label>
                        <InputNumber
                          name="merchWidth"
                          placeholder="Merchendising Width"
                          fluid
                          v-model="standModel.merchWidth"
                        />
                        <Message
                          v-if="$form.depth?.invalid"
                          severity="error"
                          size="small"
                          variant="simple"
                          >{{ $form.depth.error?.message }}</Message
                        >
                      </div> -->
                        <div class="flex flex-col gap-1">
                          <label for="headerHeight">Header Height:</label>
                          <InputNumber
                            name="headerHeight"
                            placeholder="Header Height"
                            fluid
                            v-model="standModel.headerHeight"
                          />
                        </div>
                        <div class="flex flex-col gap-1">
                          <label for="footerHeight">Footer Height:</label>
                          <InputNumber
                            name="footerHeight"
                            placeholder="Footer Height"
                            fluid
                            v-model="standModel.footerHeight"
                          />
                        </div>
                      </div>
                    </fieldset>
                  </div>
                  <div class="bg-gray-50 col-span-2 p-10 mb-5">
                    <fieldset legend="Dimensions" class="col-span-2">
                      <legend class="text-lg font-bold mb-2">Merchandising Dimensions</legend>
                      <div class="grid grid-cols-2 gap-10">
                        <div class="flex flex-col gap-1">
                          <label for="merchHeight">Merchendising Height:</label>
                          <InputNumber
                            name="merchHeight"
                            placeholder="Merchendising Height"
                            fluid
                            v-model="standModel.merchHeight"
                          />
                          <Message
                            v-if="$form.merchHeight?.invalid"
                            severity="error"
                            size="small"
                            variant="simple"
                            >{{ $form.merchHeight.error?.message }}</Message
                          >
                        </div>

                        <div class="flex flex-col gap-1">
                          <label for="merchWidth">Merchendising Width:</label>
                          <InputNumber
                            name="merchWidth"
                            placeholder="Merchendising Width"
                            fluid
                            v-model="standModel.merchWidth"
                          />
                          <Message
                            v-if="$form.merchWidth?.invalid"
                            severity="error"
                            size="small"
                            variant="simple"
                            >{{ $form.merchWidth.error?.message }}</Message
                          >
                        </div>
                      </div>
                    </fieldset>
                  </div>

                  <div class="bg-gray-50 col-span-2 p-10 mb-5">
                    <fieldset legend="Stands" class="col-span-2">
                      <legend class="text-lg font-bold mb-2">Settings</legend>
                      <div class="grid grid-cols-3 gap-10 mt-10">
                        <div class="flex flex-col gap-1">
                          <label for="spanShelves">Span Shelves:</label>
                          <ToggleButton
                            name="spanShelves"
                            v-model="standModel.spanShelves"
                            onLabel="Yes"
                            offLabel="No"
                            onIcon="pi pi-check"
                            offIcon="pi pi-times"
                            class="w-24 mt-2"
                          ></ToggleButton>
                        </div>
                        <div class="flex flex-col gap-1">
                          <label for="allowOverhang">Overhang:</label>
                          <ToggleButton
                            name="allowOverhang"
                            v-model="standModel.allowOverHang"
                            onLabel="Yes"
                            offLabel="No"
                            onIcon="pi pi-check"
                            offIcon="pi pi-times"
                            class="w-24 mt-2"
                          ></ToggleButton>
                        </div>

                        <div class="flex flex-col gap-1">
                          <label for="description">Stand Cost:</label>
                          <InputNumber
                            v-model="standModel.standCost"
                            name="standCost"
                            type="text"
                            length="255"
                            placeholder="Stand Cost"
                            fluid
                          />
                          <Message
                            v-if="$form.standCost?.invalid"
                            severity="error"
                            size="small"
                            variant="simple"
                            >{{ $form.standCost.error?.message }}</Message
                          >
                        </div>
                      </div>
                    </fieldset>
                  </div>

                  <div class="flex justify-start">
                    <Button
                      type="button"
                      label="Cancel"
                      severity="secondary"
                      class="mr-2 w-1/4"
                      @click="onCancel"
                    />
                    <Button type="submit" severity="primary" label="Submit" class="w-1/4 ml-2" />
                  </div>
                </TabPanel>
                <TabPanel value="1">
                  <div class="card grid grid-cols-2 gap-4">
                    <div class="col-span-2">
                      <h2>Layout</h2>
                      <div class="flex flex-col gap-2 max-w-sm">
                        <label for="layoutStyle">Layout Style:</label>
                        <Select
                          v-model="standModel.layoutStyle"
                          :options="standLayoutStylesList ?? []"
                          id="layoutStyle"
                          name="layoutStyle"
                          class="w-full border--500! border-2!"
                          option-label="name"
                          option-value="id"
                        >
                          <template #option="option">
                            <div class="flex align-items-center">
                              <span>{{ option.option.name }}</span>
                            </div>
                          </template>
                        </Select>
                      </div>
                    </div>
                    <div class="bg-gray-50 col-span-1 p-10 mb-5">
                      <fieldset legend="Dimensions" class="col-span-2">
                        <legend class="text-lg font-bold mb-2">Columns</legend>
                        <div v-if="standModel.layoutStyle == 1 || standModel.layoutStyle == 3">
                          <div class="grid grid-cols-4 gap-10">
                            <div class="flex flex-col gap-1">
                              <label for="cols">No. Columns:</label>
                              <InputNumber
                                name="cols"
                                placeholder="No. Columns"
                                fluid
                                v-model="standModel.cols"
                                @valueChange="changecolCount($event)"
                              />
                            </div>

                            <div class="flex flex-col gap-1">
                              <label for="equalCols">Equal Width:</label>
                              <ToggleButton
                                v-model="standModel.equalCols"
                                name="equalCols"
                                placeholder=""
                                onIcon="pi pi-check"
                                offIcon="pi pi-times"
                                @valueChange="changeColLayout($event)"
                              />
                            </div>
                            <div class="flex flex-col gap-1">
                              <label for="defaultColWidth">Column Width:</label>
                              <InputNumber
                                name="defaultColWidth"
                                placeholder="Column Width"
                                fluid
                                v-model="standModel.defaultColWidth"
                              />
                            </div>
                            <div class="col-span-4">
                              <Message
                                v-if="$form.cols?.invalid"
                                severity="error"
                                size="small"
                                variant="simple"
                                >{{ $form.cols.error?.message }}</Message
                              >
                            </div>
                          </div>

                          <div class="flex gap-2 flex-wrap pt-1">
                            <Card v-if="!standModel.equalCols">
                              <template #content>
                                <template v-for="(col, index) in colsTable" :key="index">
                                  <div class="flex flex-row flex-wrap gap-2 items-center mb-2">
                                    <div class="p-2 shrink">
                                      <FloatLabel variant="in">
                                        <InputNumber
                                          type="number"
                                          v-model="colsTable[index].position"
                                          inputId="col"
                                          fluid
                                        />

                                        <label for="col">Column</label>
                                      </FloatLabel>
                                    </div>
                                    <div class="p-2 shrink">
                                      <FloatLabel variant="in" class="w-50">
                                        <InputNumber
                                          :name="'col-width-' + index"
                                          type="number"
                                          v-model="colsTable[index].width"
                                          :id="'col-w-' + index"
                                          class=""
                                          fluid
                                        />
                                        <label :for="'col-w-' + index">Width</label>
                                      </FloatLabel>
                                    </div>
                                    <div class="ml-5 p-2">
                                      <Button
                                        icon="pi pi-plus"
                                        v-tooltip="'Add Upright'"
                                        class="h-10 w-40"
                                        @click="addUpright(col.position ?? 0)"
                                      ></Button>
                                    </div>
                                  </div>
                                  <div
                                    v-if="col.columnUprightList && col.columnUprightList.length > 0"
                                    class="border p-5 mb-10"
                                  >
                                    <div class="font-bold mb-4">
                                      Uprights for Column {{ col.position }}
                                    </div>
                                    <div v-for="upright in col.columnUprightList">
                                      <div class="flex flex-row flex-wrap gap-2 items-center mb-2">
                                        <div class="p-5 shrink" style="width">
                                          <FloatLabel variant="in">
                                            <InputNumber
                                              type="number"
                                              v-model="upright.position"
                                              inputId="upr-pos"
                                            />
                                            <label for="upr-pos">Upright</label>
                                          </FloatLabel>
                                        </div>
                                        <div class="p-5 shrink">
                                          <FloatLabel variant="in">
                                            <InputNumber
                                              type="number"
                                              inputId="upr-w"
                                              v-model="upright.width"
                                              size="5"
                                            />
                                            <label for="upr-w">Width</label>
                                          </FloatLabel>
                                        </div>
                                        <div class="flex flex-col gap-1 ml-10">
                                          <Button
                                            icon="pi pi-trash"
                                            class="h-10 w-40"
                                            @click="
                                              delUpright(col.position ?? 0, upright.position ?? 0)
                                            "
                                          ></Button>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </template>
                              </template>
                            </Card>
                          </div>
                        </div>
                        <!-- Column layout container -->
                        <div v-if="standModel.layoutStyle == 2">
                          <div class="grid grid-cols-4 gap-10">
                            <div class="flex flex-col gap-1">
                              <label for="horizontalPitchCount">No. Pitches:</label>
                              <InputNumber
                                name="horizontalPitchCount"
                                placeholder="No. Pitches"
                                fluid
                                v-model="standModel.horizontalPitchCount"
                              />
                            </div>
                            <div class="flex flex-col gap-1"></div>
                            <div class="flex flex-col gap-1">
                              <label for="horizontalPitchSize">Pitch Size:</label>
                              <InputNumber
                                name="horizontalPitchSize"
                                placeholder="Pitch Size"
                                fluid
                                v-model="standModel.horizontalPitchSize"
                              />
                            </div>
                          </div>
                          <div class="grid grid-cols-4 gap-10">
                            <div class="flex flex-col col-span-2 gap-1">
                              <Message
                                v-if="$form.horizontalPitchCount?.invalid"
                                severity="error"
                                size="small"
                                variant="simple"
                                >{{ $form.horizontalPitchCount.error?.message }}</Message
                              >
                            </div>
                            <div class="flex flex-col col-span-2 gap-1">
                              <Message
                                v-if="$form.horizontalPitchSize?.invalid"
                                severity="error"
                                size="small"
                                variant="simple"
                                >{{ $form.horizontalPitchSize.error?.message }}</Message
                              >
                            </div>
                          </div>
                        </div>
                      </fieldset>
                    </div>
                    <div class="bg-gray-50 col-span-1 p-10 mb-5">
                      <fieldset legend="Dimensions" class="col-span-2">
                        <legend class="text-lg font-bold mb-2">Rows</legend>
                        <div v-if="standModel.layoutStyle == 1">
                          <div class="grid grid-cols-4 gap-10">
                            <div class="flex flex-col gap-1">
                              <label for="rows">No. Rows:</label>
                              <InputNumber
                                name="rows"
                                placeholder="No. Rows"
                                fluid
                                v-model="standModel.rows"
                              />
                            </div>

                            <div class="flex flex-col gap-1">
                              <label for="equalRows">Equal Height:</label>
                              <ToggleButton
                                v-model="standModel.equalRows"
                                name="equalRows"
                                placeholder="Row Layout"
                                onIcon="pi pi-check"
                                offIcon="pi pi-times"
                                @change="changeRowLayout($event)"
                              />
                            </div>
                            <div class="flex flex-col gap-1">
                              <label for="defaultRowHeight">Row Height:</label>
                              <InputNumber
                                name="defaultRowHeight"
                                placeholder="Row Height"
                                fluid
                                v-model="standModel.defaultRowHeight"
                              />
                            </div>
                            <div class="col-span-4">
                              <Message
                                v-if="$form.rows?.invalid"
                                severity="error"
                                size="small"
                                variant="simple"
                                >{{ $form.rows.error?.message }}</Message
                              >
                            </div>
                          </div>
                          <div class="flex gap-2 flex-wrap pt-1">
                            <Card v-if="!standModel.equalRows">
                              <template #content>
                                <template v-for="(row, index) in rowsTable" :key="index">
                                  <div class="flex flex-wrap flex-row gap-2 items-center mb-2">
                                    <div class="p-5 shrink">
                                      <FloatLabel variant="in">
                                        <InputNumber
                                          type="number"
                                          v-model="row.position"
                                          inputId="row-"
                                          +
                                          index
                                        />
                                        <label for="row-" + index>Row</label>
                                      </FloatLabel>
                                    </div>
                                    <div class="p-5 shrink">
                                      <FloatLabel variant="in">
                                        <InputNumber
                                          type="number"
                                          v-model="row.height"
                                          inputId="row-h-"
                                          +
                                          index
                                        />
                                        <label for="row-h-" + index>Height</label>
                                      </FloatLabel>
                                    </div>
                                  </div>
                                </template>
                              </template>
                            </Card>
                          </div>
                        </div>
                        <div v-if="standModel.layoutStyle == 2 || standModel.layoutStyle == 3">
                          <div class="grid grid-cols-4 gap-10">
                            <div class="flex flex-col gap-1">
                              <label for="shelfIncrement">Vertical Pitch:</label>
                              <InputNumber
                                name="shelfIncrement"
                                placeholder="Vertical Pitch"
                                fluid
                                v-model="standModel.shelfIncrement"
                              />
                            </div>
                            <div class="col-span-4">
                              <Message
                                v-if="$form.shelfIncrement?.invalid"
                                severity="error"
                                size="small"
                                variant="simple"
                                >{{ $form.shelfIncrement.error?.message }}</Message
                              >
                            </div>
                          </div>
                        </div>
                      </fieldset>
                    </div>
                  </div>
                  <div class="flex justify-start">
                    <Button
                      type="button"
                      label="Cancel"
                      severity="secondary"
                      class="mr-2 w-1/4"
                      @click="onCancel"
                    />
                    <Button type="submit" severity="primary" label="Submit" class="w-1/4 ml-2" />
                  </div>
                </TabPanel>
              </TabPanels>
            </Tabs>
          </Form>
        </div>
      </div>
    </div>
  </BlockUI>
</template>
