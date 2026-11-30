<script setup lang="ts">
import { useLocationFilters } from '@/components/composables/locationFilters'
import { regionFilter } from '@/models/Countries/regionFilter.model'
import { PlanogramFilter } from '@/models/Planograms/planogramFilter.model'
import type { searchPlanogramInfo } from '@/models/Planograms/searchPlanogramnfo.model'
import { PlanogramStatusEnum } from '@/planner/models/Enumerations'
import { default as countryService } from '@/services/Countries/CountryService'
import { default as planogramService } from '@/services/Planograms/PlanogramService'
import { useBrandStore } from '@/stores/brandStore'
import { useSystemStore } from '@/stores/systemStore'
import { useUserStore } from '@/stores/userStore'
import Lock from '@primeicons/vue/lock'
import LockOpen from '@primeicons/vue/lock-open'
import { FilterMatchMode } from '@primevue/core/api/'
import { storeToRefs } from 'pinia'
import ConfirmPopup from 'primevue/confirmpopup'
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'
import { onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

const userStore = useUserStore()
const confirm = useConfirm()
const router = useRouter()
const toast = useToast()
const layout = useSystemStore()
const brandStore = useBrandStore()
const loading = ref(false)
const planogramFilter = ref<PlanogramFilter>(new PlanogramFilter())
const { regions, countries } = useLocationFilters()
const planograms = ref<searchPlanogramInfo[]>([])
const selectedPlanograms = ref<searchPlanogramInfo[]>([])
const selectedRegion = ref()
const selectedCountry = ref()
const selectedStatus = ref()
const selectedStandType = ref()
const standTypes = ref<{ name: string }[]>([])

const brand = storeToRefs(brandStore).activeBrand

const filters = ref({
  global: { value: null, matchMode: FilterMatchMode.CONTAINS },
  name: { value: null, matchMode: FilterMatchMode.STARTS_WITH },
  standTypeName: { value: null, matchMode: FilterMatchMode.STARTS_WITH },
  parentStandTypeName: { value: null, matchMode: FilterMatchMode.STARTS_WITH },
  statusName: { value: null, matchMode: FilterMatchMode.STARTS_WITH },
  regionId: { value: null, matchMode: FilterMatchMode.EQUALS },
  countryId: { value: null, matchMode: FilterMatchMode.EQUALS },
  locked: { value: null, matchMode: FilterMatchMode.EQUALS },
})

const statuses = ref([
  { label: 'Editing', value: PlanogramStatusEnum.Editing },
  { label: 'Submitted', value: PlanogramStatusEnum.Submitted },
  { label: 'Validated', value: PlanogramStatusEnum.Validated },
  { label: 'Approved', value: PlanogramStatusEnum.Approved },
  // { label: 'Ordered', value: PlanogramStatusEnum.Ordered },
  { label: 'Deleted', value: PlanogramStatusEnum.Deleted },
])

// const statuses = ref([
//   'Editing',
//   'Submitted',
//   'Ordered',
//   'Deleted',
//   'Approved',
//   'Validated',
//   'Archived',
// ])
watch(brand, async (newBrand) => {
  if (newBrand) {
    filters.value.countryId.value = null
    filters.value.regionId.value = null
    filters.value.statusName.value = null
    selectedCountry.value = null
    selectedRegion.value = null
    selectedStatus.value = null

    let filter = new PlanogramFilter()
    filter.brandId = newBrand.id
    await planogramService.searchPlanograms(filter).then((response) => {
      planograms.value = response
      console.log('Planograms loaded for brand change', planograms.value)
    })
    let rFilter = new regionFilter()
    rFilter.brandId = newBrand.id
    useLocationFilters()
      .getRegions(rFilter)
      .then((response) => {
        regions.value = response
      })
  }
})

onMounted(async () => {
  loading.value = true
  layout.layoutState.disableBrandSelect = false
  await planogramService.initialise()
  await countryService.initialise()

  let brandid = brandStore.activeBrand?.id ?? 0
  let rFilter = new regionFilter()
  rFilter.brandId = brandid
  await useLocationFilters()
    .getRegions(rFilter)
    .then((response) => {
      regions.value = response
    })

  var filter = new PlanogramFilter()
  filter.brandId = brandid
  filter.regionsList = regions.value?.map((r) => r.id).join(',') ?? ''
  filter.countriesList = countries.value?.map((c) => c.id).join(',') ?? ''
  filter.archived = false // Only fetch non-archived planograms initially
  await planogramService
    .searchPlanograms(filter)
    .then((response) => {
      planograms.value = response
      for (let p of response) {
        if (
          p.parentStandTypeName &&
          !standTypes.value.some((st) => st.name === p.parentStandTypeName)
        ) {
          standTypes.value.push({ name: p.parentStandTypeName })
        }
      }
    })
    .catch((error) => {
      console.error('Error loading planograms', error)
    })
  loading.value = false
})

async function onRegionChange() {
  if (selectedRegion.value) {
    countries.value = await useLocationFilters().onRegionChange(selectedRegion.value)
    // let filter = new PlanogramFilter()
    // filter.brandId = brandStore.activeBrand?.id ?? 0

    // filter.regionId = selectedRegion.value
    // filter.regionsList = selectedRegion.value ? selectedRegion.value.toString() : ''
    // await planogramService.searchPlanograms(filter).then((response) => {
    //   planograms.value = response
    //   console.log('Planograms loaded', planograms.value)
    // })
    filters.value.countryId.value = selectedCountry.value
    filters.value.regionId.value = selectedRegion.value
    filters.value.statusName.value = selectedStatus.value
  } else {
    countries.value = []
  }
}

async function onCountryChange() {
  if (selectedCountry.value) {
    //   let filter = new PlanogramFilter()
    //   filter.brandId = brandStore.activeBrand?.id ?? 0
    //   filter.countryId = selectedCountry.value
    //   filter.countriesList = selectedCountry.value ? selectedCountry.value.toString() : ''
    //   filter.regionsList = selectedRegion.value ? selectedRegion.value.toString() : ''
    //   await planogramService.searchPlanograms(filter).then((response) => {
    //     planograms.value = response
    //     console.log('Planograms loaded', planograms.value)
    //   })
    filters.value.countryId.value = selectedCountry.value
    filters.value.regionId.value = selectedRegion.value
    filters.value.statusName.value = selectedStatus.value
  } else {
    countries.value = []
  }
}

function getStatusSeverity(status: string): string {
  switch (status.toLowerCase()) {
    case 'editing':
      return 'info'
    case 'submitted':
      return 'warn'
    case 'ordered':
      return 'info'
    case 'deleted':
      return 'danger'
    case 'approved':
      return 'success'
    case 'validated':
      return 'secondary'
    case 'archived':
      return 'success'
    default:
      return 'danger'
  }
}

function onStatusChange() {
  if (selectedStatus.value) {
    // let statusName = statuses.value.find((s) => s.value === selectedStatus.value)?.label;
    // filters.value.statusName.value = statusName ?? null;
    filters.value.statusName.value = selectedStatus.value
  }
}

function onStandTypeChange() {
  if (selectedStandType.value) {
    filters.value.parentStandTypeName.value = selectedStandType.value
  }
}

async function clearFilters() {
  selectedRegion.value = null
  selectedCountry.value = null
  selectedStatus.value = null
  filters.value.statusName.value = selectedStatus.value
  filters.value.countryId.value = selectedCountry.value
  filters.value.regionId.value = selectedRegion.value
  filters.value.parentStandTypeName.value = selectedStandType.value

  countries.value = []
  let filter = new PlanogramFilter()
  filter.brandId = brandStore.activeBrand?.id ?? 0
  await planogramService.searchPlanograms(filter).then((response) => {
    planograms.value = response
    console.log('Planograms loaded', planograms.value)
  })
  let rFilter = new regionFilter()
  rFilter.brandId = brandStore.activeBrand?.id ?? 0
  await countryService.getRegions(rFilter).then((response) => {
    regions.value = response
    console.log('Regions loaded', regions.value)
  })
}

function unlock(planogram: searchPlanogramInfo) {
  planogramService
    .unlockPlanogram(planogram.id)
    .then(() => {
      console.log('Planogram unlocked', planogram)
      // Refresh the planogram list after unlocking
      planograms.value = planograms.value.map((p) =>
        p.id === planogram.id ? { ...p, locked: false } : p,
      )
      // clearFilters()
    })
    .catch((error) => {
      console.error('Error unlocking planogram', error)
    })
  // console.log('Unlock planogram', planogram)
  // layout.setActivePart(part)
  // Navigate to edit page
}

function lock(planogram: searchPlanogramInfo) {
  planogramService
    .lockPlanogram(planogram.id)
    .then(() => {
      console.log('Planogram locked', planogram)
      // Refresh the planogram list after locking
      planograms.value = planograms.value.map((p) =>
        p.id === planogram.id ? { ...p, locked: true } : p,
      )
      // clearFilters()
    })
    .catch((error) => {
      console.error('Error locking planogram', error)
    })
  // console.log('Lock planogram', planogram)
  // layout.setActivePart(part)
  // Navigate to edit page
}

function restore(planogram: searchPlanogramInfo) {
  const currentUser = userStore.activeUser
  confirm.require({
    message: 'Are you sure you want to restore this planogram?',
    header: 'Confirmation',
    icon: 'pi pi-exclamation-triangle',
    accept: () => {
      planogramService
        .restorePlanogram(planogram.id, PlanogramStatusEnum.Editing)
        .then(() => {
          // console.log('Planogram restored', planogram)
          // Refresh the planogram list after restoring
          var today = new Date(Date.now())
          planograms.value = planograms.value.map((p) =>
            p.id === planogram.id
              ? {
                  ...p,
                  statusId: 4,
                  statusName: 'Deleted',
                  dateUpdated: today.toISOString(),
                }
              : p,
          )

          toast.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Planogram restored successfully.',
            group: 'center',
            life: 3000,
          })

          clearFilters()
        })
        .catch((error) => {
          console.log('Error restoring planogram', error)
        })
    },
  })
  // console.log('Restore planogram', planogram)
  // layout.setActivePart(part)
  // Navigate to edit page
}
function deletePlanogram(planogram: searchPlanogramInfo) {
  const currentUser = userStore.activeUser
  planogramService
    .deletePlanogram(planogram.id)
    .then(() => {
      console.log('Planogram deleted', planogram)
      // Refresh the planogram list after deleting
      var today = new Date(Date.now())
      planograms.value = planograms.value.map((p) =>
        p.id === planogram.id
          ? {
              ...p,
              statusId: 4,
              statusName: 'Deleted',
              dateUpdated: today.toISOString(),
            }
          : p,
      )
      toast.add({
        severity: 'success',
        summary: 'Success',
        detail: 'Planogram deleted successfully.',
        group: 'center',
        life: 3000,
      })
    })
    .catch((error) => {
      console.error('Error deleting planogram', error)
    })
  // console.log('Delete planogram', planogram)
  // layout.setActivePart(part)
  // Navigate to edit page
}

function editPlanogram(planogram: searchPlanogramInfo) {
  console.log('Edit planogram', planogram)
  // layout.setActivePlanogram(planogram)
  // Navigate to edit page
  router.push({ name: 'editPlanogram', params: { id: planogram.id } })
}
</script>

<template>
  <div class="planogram-list-view">
    <div class="flex">
      <h1
        class="mb-0 flex-none"
        v-tooltip.bottom="{
          value: 'Unlock Planograms or Restore Deleted Planograms to Editing to make changes.',
        }"
      >
        Planogram List View
      </h1>
    </div>
    <div class="flex flex-wrap gap-4 mb-0"></div>

    <!-- Add your planogram list view content here -->
    <div class="w-full sticky top-16 block z-10 bg-slate-50">
      <Toolbar class="mb-6">
        <template #start>
          <Select
            v-model="selectedRegion"
            :options="regions ?? []"
            @change="onRegionChange"
            option-label="name"
            option-value="id"
            placeholder="Select a region"
            class="mr-2"
          />

          <Select
            v-model="selectedCountry"
            :options="countries ?? []"
            @change="onCountryChange"
            option-label="name"
            option-value="id"
            placeholder="Select a country"
            class="mr-2"
          />

          <Select
            v-model="selectedStatus"
            :options="statuses ?? []"
            @change="onStatusChange"
            option-label="label"
            option-value="label"
            placeholder="Select a status"
            class="mr-2"
          />

          <Select
            v-model="selectedStandType"
            :options="standTypes ?? []"
            @change="onStandTypeChange"
            option-label="name"
            option-value="name"
            placeholder="Select a stand type"
            class="mr-2"
          />

          <Button
            type="button"
            icon="pi pi-filter-slash"
            label="Clear"
            variant="outlined"
            @click="clearFilters()"
          />
        </template>

        <template #end> </template>
      </Toolbar>
    </div>
    <div class="card">
      <DataTable
        ref="dt"
        v-model:filters="filters"
        :value="planograms"
        :loading="loading"
        :globalFilterFields="[
          'name',
          'standTypeName',
          'statusName',
          'locked',
          'countryName',
          'regionName',
          'lubName',
        ]"
        filterDisplay="menu"
        :paginator="true"
        :rows="10"
        paginatorTemplate="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink CurrentPageReport RowsPerPageDropdown"
        :rowsPerPageOptions="[5, 10, 25]"
        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} planograms"
        scrollable
        scrollHeight="calc(70vh - 130px)"
      >
        <template #header>
          <div class="flex flex-wrap gap-2 items-center justify-between">
            <h4 class="m-0">Manage Planograms</h4>
            <IconField>
              <InputIcon>
                <i class="pi pi-search" />
              </InputIcon>
              <InputText v-model="filters['global'].value" placeholder="Search..." />
            </IconField>
          </div>
        </template>
        <template #empty> No planograms found. </template>

        <Column field="name" header="Name" sortable style="min-width: 12rem">
          <template #body="{ data }">
            <span class="font-bold">{{ data.name }}</span>
          </template>
          <template #filter="{ filterModel, filterCallback }">
            <InputText
              v-model="filterModel.value"
              type="text"
              @input="filterCallback()"
              placeholder="Search by planogram name"
            />
          </template>
        </Column>
        <Column field="standTypeName" header="Stand Type" sortable style="min-width: 6rem">
          <template #filter="{ filterModel, filterCallback }">
            <InputText
              v-model="filterModel.value"
              type="text"
              @input="filterCallback()"
              placeholder="Search by stand type"
            />
          </template>
        </Column>
        <Column
          field="parentStandTypeName"
          header="Parent Stand Type"
          sortable
          style="min-width: 7rem"
        >
          <template #body="{ data }">
            <span>{{ data.parentStandTypeName }}</span>
          </template>
        </Column>
        <Column field="statusName" header="Status" :showFilterMenu="false" style="min-width: 6rem">
          <template #body="{ data }">
            <Tag :value="data.statusName" :severity="getStatusSeverity(data.statusName)" />
          </template>
        </Column>
        <Column field="dateCreated" header="Created At" sortable style="min-width: 6rem">
          <template #body="slotProps">
            {{ new Date(slotProps.data.dateCreated).toLocaleDateString() }}
          </template></Column
        >
        <Column field="dateUpdated" header="Last Updated" sortable style="min-width: 6rem">
          <template #body="slotProps">
            {{ new Date(slotProps.data.dateUpdated).toLocaleDateString() }}
          </template>
        </Column>
        <Column field="locked" header="Locked" datatype="boolean" sortable style="min-width: 6rem">
          <template #body="{ data }">
            <Lock v-if="data.locked" class="text-red-400" />
            <LockOpen v-else class="text-green-500" />
          </template>
          <template #filter="{ filterModel }">
            <Checkbox
              v-model="filterModel.value"
              :indeterminate="filterModel.value === null"
              binary
            />
          </template>
        </Column>
        <Column field="countryName" header="Country" sortable style="min-width: 6rem"></Column>
        <Column field="regionName" header="Region" sortable style="min-width: 6rem"></Column>
        <Column field="lubName" header="Last Updated By" sortable style="min-width: 6rem">
          <template #filter="{ filterModel, filterCallback }">
            <InputText
              v-model="filterModel.value"
              type="text"
              @input="filterCallback()"
              placeholder="Search by last updated by"
            />
          </template>
        </Column>
        <Column
          :exportable="false"
          style="min-width: 12rem"
          header="Actions"
          :frozen="true"
          alignFrozen="right"
        >
          <template #body="slotProps">
            <Button
              v-if="slotProps.data.locked"
              v-tooltip="'Unlock Planogram'"
              severity="success"
              icon="pi pi-lock-open"
              variant="outlined"
              rounded
              class="mr-2"
              @click="unlock(slotProps.data)"
            />
            <Button
              v-if="!slotProps.data.locked"
              v-tooltip="'Lock Planogram'"
              icon="pi pi-lock"
              variant="outlined"
              rounded
              class="mr-2"
              @click="lock(slotProps.data)"
            />
            <Button
              v-if="slotProps.data.statusId !== 4"
              v-tooltip="'Delete Planogram'"
              icon="pi pi-trash"
              variant="outlined"
              rounded
              severity="danger"
              class="mr-2"
              @click="deletePlanogram(slotProps.data)"
            />
            <Button
              v-if="slotProps.data.statusId === 4"
              v-tooltip="'Restore Planogram to editing'"
              icon="pi pi-undo"
              variant="outlined"
              rounded
              class="mr-2"
              @click="restore(slotProps.data)"
            />
          </template>
        </Column>
        <!-- <Column :exportable="false" style="min-width: 12rem">
          <template #body="slotProps">
            <Button
              v-tooltip="'Edit Planogram'"
              icon="pi pi-pencil"
              variant="outlined"
              rounded
              class="mr-2"
              @click="editPlanogram(slotProps.data)"
            />
          </template>
        </Column> -->
      </DataTable>
    </div>
  </div>
  <Toast position="center" group="center" />
  <ConfirmPopup />
</template>
