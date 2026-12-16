<template>
  <div class="space-y-4">
    <div v-if="loading" class="space-y-3">
      <div class="skeleton h-24" />
      <div class="skeleton h-64" />
    </div>

    <div v-else-if="loadError" class="surface p-8 text-center">
      <span class="w-12 h-12 rounded-2xl bg-coral/10 text-coral flex items-center justify-center mx-auto mb-3">
        <AlertTriangle class="w-6 h-6" />
      </span>
      <h2 class="font-display text-xl font-semibold text-ink">Event unavailable</h2>
      <p class="text-sm text-muted mt-1">{{ loadError }}</p>
      <NuxtLink to="/admin/events" class="btn-primary btn-sm mt-4">Back to events</NuxtLink>
    </div>

    <template v-else-if="event">
      <!-- Header -->
      <section class="surface p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <img v-if="event.bannerUrl" :src="event.bannerUrl" alt="" class="w-14 h-14 rounded-xl object-cover border border-line shrink-0" />
          <span v-else class="w-14 h-14 rounded-xl bg-paper border border-line flex items-center justify-center shrink-0">
            <Ticket class="w-5 h-5 text-muted" />
          </span>
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <UiBadge :model-value="event.status" dot />
              <span class="mono text-[10px] text-muted">{{ event._id.slice(-6) }}</span>
            </div>
            <h2 class="font-display text-xl font-semibold text-ink truncate mt-1">{{ event.title }}</h2>
            <p class="text-[12px] text-muted truncate">{{ event.location }} · {{ formatDate(event.startDate, { day: 'numeric', month: 'short' }) }}</p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2 shrink-0">
          <NuxtLink :to="`/admin/events/${event._id}/attendees`" class="btn-secondary btn-sm">
            <Users class="w-3.5 h-3.5" /> Attendees
          </NuxtLink>
          <NuxtLink :to="`/admin/scanner?eventId=${event._id}`" class="btn-secondary btn-sm">
            <ScanLine class="w-3.5 h-3.5" /> Scanner
          </NuxtLink>
          <a :href="storefrontLink" target="_blank" class="btn-secondary btn-sm">
            <ExternalLink class="w-3.5 h-3.5" /> View live
          </a>
          <button class="btn-primary btn-sm" type="button" :disabled="saving" @click="saveDetails">
            {{ saving ? 'Saving…' : 'Save changes' }}
          </button>
        </div>
      </section>

      <p v-if="saveError" class="rounded-xl bg-coral/10 border border-coral/20 px-4 py-3 text-[12.5px] font-medium text-coral">{{ saveError }}</p>
      <p v-if="savedFlash" class="rounded-xl bg-forest/10 border border-forest/20 px-4 py-3 text-[12.5px] font-medium text-forest">Changes saved.</p>

      <div class="grid lg:grid-cols-[1.55fr_1fr] gap-4 items-start">
        <div class="space-y-4 min-w-0">
          <!-- Details -->
          <section class="surface p-4 sm:p-5 space-y-3.5">
            <h3 class="font-display text-lg font-semibold text-ink">Event details</h3>
            <div>
              <label class="label">Title</label>
              <input v-model.trim="form.title" type="text" class="input" />
            </div>
            <div>
              <label class="label">Description</label>
              <textarea v-model.trim="form.description" rows="6" class="input resize-y" />
            </div>
            <div class="grid sm:grid-cols-2 gap-3">
              <div>
                <label class="label">Starts</label>
                <input v-model="form.startDate" type="datetime-local" class="input" />
              </div>
              <div>
                <label class="label">Ends</label>
                <input v-model="form.endDate" type="datetime-local" class="input" />
              </div>
            </div>
            <div>
              <label class="label">Venue or link</label>
              <input v-model.trim="form.location" type="text" class="input" />
            </div>
            <div class="grid sm:grid-cols-2 gap-3">
              <div>
                <label class="label">Check-in opens</label>
                <input v-model="form.checkInStart" type="datetime-local" class="input" />
              </div>
              <div>
                <label class="label">Check-in closes</label>
                <input v-model="form.checkInEnd" type="datetime-local" class="input" />
              </div>
            </div>
            <div>
              <label class="label">Tags</label>
              <input v-model="form.tags" type="text" class="input" />
            </div>
            <div>
              <label class="label">Venue map link</label>
              <input v-model.trim="form.venueMapUrl" type="url" class="input" placeholder="https://maps.google.com/…" />
            </div>
          </section>

          <!-- Tiers -->
          <section class="surface p-4 sm:p-5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h3 class="font-display text-lg font-semibold text-ink">Ticket tiers</h3>
                <p class="text-[11.5px] text-muted">Price is locked once a tier has sales. Platform markup is set by Ticketr.</p>
              </div>
              <button class="btn-secondary btn-sm" type="button" @click="addTier">
                <Plus class="w-3.5 h-3.5" /> Add tier
              </button>
            </div>

            <div v-for="tier in event.tiers" :key="tier._id" class="rounded-xl border border-line p-3.5 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 flex-wrap">
                  <p class="text-[12.5px] font-semibold text-ink">{{ tier.name }}</p>
                  <UiBadge :value="tier.isActive ? 'ACTIVE' : 'DRAFT'" class="!text-[8px] !px-1.5 !py-0.5" />
                  <span v-if="(tier.passesPerUnit || 1) > 1" class="chip-lime !text-[8px] !px-1.5">
                    {{ tier.passesPerUnit === 2 && tier.isCoupleTicket ? 'Couple · 2 passes' : `Group · ${tier.passesPerUnit} passes` }}
                  </span>
                  <span v-if="Number(tier.markupFee) > 0" class="chip-soft !text-[8px] !px-1.5">
                    Fee {{ tier.markupFeeType === 'PERCENTAGE' ? `${tier.markupFee}%` : formatMoney(tier.markupFee) }}
                  </span>
                </div>
                <button
                  class="btn-ghost btn-sm text-coral"
                  type="button"
                  :disabled="(tier.soldCount || 0) > 0"
                  :title="(tier.soldCount || 0) > 0 ? 'Tier has sales' : 'Delete tier'"
                  @click="removeTier(tier)"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                </button>
              </div>

              <div class="grid sm:grid-cols-3 gap-2.5">
                <div class="sm:col-span-2">
                  <label class="label">Name</label>
                  <input v-model.trim="tier.name" type="text" class="input !py-2.5" @change="onTierNameChange(tier)" />
                </div>
                <div>
                  <label class="label">Price</label>
                  <input
                    v-model.number="tier.price"
                    type="number"
                    min="0"
                    class="input !py-2.5"
                    :disabled="(tier.soldCount || 0) > 0"
                    @change="updateTier(tier)"
                  />
                </div>
                <div>
                  <label class="label">Ticket format</label>
                  <UiSelect
                    :model-value="tierFormat(tier)"
                    class="input !py-2.5"
                    :disabled="(tier.soldCount || 0) > 0 || (tier.reservedCount || 0) > 0"
                    @update:model-value="onTierFormatChange(tier, $event)"
                  >
                    <option value="1">Single (1 pass)</option>
                    <option value="2">Couple (2 passes)</option>
                    <option value="group">Group / Table (custom)</option>
                  </UiSelect>
                </div>
                <div v-if="tierFormat(tier) === 'group'">
                  <label class="label">Passes per purchase</label>
                  <input
                    v-model.number="tier.passesPerUnit"
                    type="number"
                    min="2"
                    max="50"
                    class="input !py-2.5"
                    :disabled="(tier.soldCount || 0) > 0 || (tier.reservedCount || 0) > 0"
                    @change="onPassesChange(tier)"
                  />
                </div>
                <div>
                  <label class="label">{{ (tier.passesPerUnit || 1) > 1 ? 'Total pass capacity' : 'Capacity' }}</label>
                  <input v-model.number="tier.capacity" type="number" :min="(tier.soldCount || 0) + (tier.reservedCount || 0) + 1" class="input !py-2.5" @change="updateTier(tier)" />
                  <p v-if="(tier.passesPerUnit || 1) > 1" class="text-[10.5px] text-muted mt-1">
                    {{ Math.floor((tier.capacity || 0) / (tier.passesPerUnit || 1)) }} package(s) × {{ tier.passesPerUnit }} passes
                    <span v-if="tier.price > 0"> · {{ formatMoney(Math.round(tier.price / (tier.passesPerUnit || 1))) }}/person</span>
                  </p>
                </div>
                <div v-if="(tier.passesPerUnit || 1) > 1">
                  <label class="label">Set by # of packages</label>
                  <input
                    :value="Math.floor((tier.capacity || 0) / (tier.passesPerUnit || 1))"
                    type="number"
                    :min="Math.max(1, Math.ceil(((tier.soldCount || 0) + (tier.reservedCount || 0)) / (tier.passesPerUnit || 1)))"
                    class="input !py-2.5"
                    @change="setPackagesCapacity(tier, $event)"
                  />
                </div>
                <div>
                  <label class="label">Max/order</label>
                  <input v-model.number="tier.maxPerPurchase" type="number" min="1" class="input !py-2.5" @change="updateTier(tier)" />
                </div>
                <div>
                  <label class="label">On sale</label>
                  <UiSelect v-model="tier.isActive" class="input !py-2.5" @change="updateTier(tier)">
                    <option :value="true">Active</option>
                    <option :value="false">Paused</option>
                  </UiSelect>
                </div>
              </div>

              <div class="grid grid-cols-3 gap-2 text-center text-[10.5px]">
                <div class="rounded-lg bg-paper border border-line py-1.5">
                  <p class="font-bold text-ink">{{ tier.soldCount || 0 }}</p>
                  <p class="text-muted">Sold</p>
                </div>
                <div class="rounded-lg bg-paper border border-line py-1.5">
                  <p class="font-bold text-ink">{{ tier.reservedCount || 0 }}</p>
                  <p class="text-muted">Held</p>
                </div>
                <div class="rounded-lg bg-paper border border-line py-1.5">
                  <p class="font-bold text-ink">{{ tier.remaining }}</p>
                  <p class="text-muted">Left</p>
                </div>
              </div>
            </div>

            <p v-if="tierError" class="field-error">{{ tierError }}</p>
          </section>

          <!-- Attendee questions -->
          <section class="surface p-4 sm:p-5 space-y-3">
            <div>
              <h3 class="font-display text-lg font-semibold text-ink">Attendee questions</h3>
              <p class="text-[11.5px] text-muted mt-0.5">
                Extra details collected per pass at checkout. Name and email are always collected automatically.
              </p>
            </div>

            <label class="flex items-center gap-2 text-[12.5px] font-medium text-ink cursor-pointer">
              <input v-model="form.formSettings.requireDepartment" type="checkbox" class="w-4 h-4 rounded border-line text-forest focus:ring-forest" />
              Ask for a department / association
            </label>

            <div v-if="form.formSettings.requireDepartment" class="grid sm:grid-cols-2 gap-3">
              <div>
                <label class="label">Label</label>
                <input v-model.trim="form.formSettings.departmentLabel" type="text" class="input !py-2.5" placeholder="Department" />
              </div>
              <div>
                <label class="label">Options</label>
                <div class="space-y-2">
                  <div v-for="(option, optionIndex) in form.formSettings.departmentOptions" :key="optionIndex" class="flex items-center gap-2">
                    <input v-model.trim="form.formSettings.departmentOptions[optionIndex]" type="text" class="input !py-2.5" :placeholder="`Option ${optionIndex + 1}`" />
                    <button type="button" class="btn-ghost !p-2 text-coral shrink-0" title="Remove option" @click="form.formSettings.departmentOptions.splice(optionIndex, 1)">
                      <Trash2 class="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button type="button" class="btn-secondary btn-sm" @click="form.formSettings.departmentOptions.push('')">
                    <Plus class="w-3.5 h-3.5" /> Add option
                  </button>
                </div>
              </div>
            </div>

            <div class="divider" />

            <div class="flex items-center justify-between">
              <p class="text-[13px] font-semibold text-ink">Custom fields</p>
              <button
                type="button"
                class="btn-ghost btn-sm"
                @click="addCustomField"
              >
                <Plus class="w-3.5 h-3.5" /> Add field
              </button>
            </div>

            <p v-if="!form.formSettings.customFields.length" class="text-[11.5px] text-muted">
              No custom attendee questions yet.
            </p>

            <div v-for="(field, index) in form.formSettings.customFields" :key="index" class="rounded-xl border border-line p-3.5 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">Field {{ index + 1 }}</span>
                <div class="flex items-center gap-1">
                  <button type="button" class="btn-ghost !p-1.5" :disabled="index === 0" title="Move up" @click="moveCustomField(index, -1)">
                    <ArrowUp class="w-3.5 h-3.5" />
                  </button>
                  <button type="button" class="btn-ghost !p-1.5" :disabled="index === form.formSettings.customFields.length - 1" title="Move down" @click="moveCustomField(index, 1)">
                    <ArrowDown class="w-3.5 h-3.5" />
                  </button>
                  <button type="button" class="text-coral p-1.5" title="Remove field" @click="form.formSettings.customFields.splice(index, 1)">
                    <Trash2 class="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div class="grid sm:grid-cols-2 gap-2.5">
                <div>
                  <label class="label">Question / label</label>
                  <input v-model.trim="field.label" type="text" class="input !py-2.5" placeholder="e.g. Meal preference" />
                </div>
                <div>
                  <label class="label">Field type</label>
                  <UiSelect v-model="field.type" class="input !py-2.5">
                    <option value="text">Short text</option>
                    <option value="textarea">Long text</option>
                    <option value="select">Dropdown</option>
                    <option value="radio">Radio choices</option>
                    <option value="checkbox">Checkbox / consent</option>
                    <option value="number">Number</option>
                    <option value="email">Email</option>
                    <option value="tel">Phone number</option>
                    <option value="date">Date</option>
                  </UiSelect>
                </div>
              </div>
              <div v-if="['select', 'radio'].includes(field.type)">
                <label class="label">Options</label>
                <div class="space-y-2">
                  <div v-for="(option, optionIndex) in field.options" :key="optionIndex" class="flex items-center gap-2">
                    <input v-model.trim="field.options[optionIndex]" type="text" class="input !py-2.5" :placeholder="`Option ${optionIndex + 1}`" />
                    <button type="button" class="btn-ghost !p-2 text-coral shrink-0" title="Remove option" @click="field.options.splice(optionIndex, 1)">
                      <Trash2 class="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button type="button" class="btn-secondary btn-sm" @click="field.options.push('')">
                    <Plus class="w-3.5 h-3.5" /> Add option
                  </button>
                </div>
              </div>
              <div class="grid sm:grid-cols-2 gap-2.5">
                <div>
                  <label class="label">Placeholder</label>
                  <input v-model.trim="field.placeholder" type="text" class="input !py-2.5" placeholder="Optional helper text inside the field" />
                </div>
                <div>
                  <label class="label">Help text</label>
                  <input v-model.trim="field.helpText" type="text" class="input !py-2.5" placeholder="Shown below the field" />
                </div>
              </div>
              <label class="flex items-center gap-2 text-[12px] text-muted">
                <input v-model="field.required" type="checkbox" class="w-3.5 h-3.5 rounded border-line text-forest focus:ring-forest" /> Required
              </label>
            </div>
          </section>

          <!-- Media -->
          <section class="surface p-4 sm:p-5 space-y-4">
            <div>
              <h3 class="font-display text-lg font-semibold text-ink">Media</h3>
              <p class="text-[11.5px] text-muted mt-0.5">Control how the uploaded cover appears on the event page.</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <label class="btn-secondary btn-sm cursor-pointer">
                <ImagePlus class="w-3.5 h-3.5" /> Replace cover
                <input type="file" accept="image/png,image/jpeg,image/webp" class="sr-only" @change="uploadCover" />
              </label>
              <label class="btn-secondary btn-sm cursor-pointer">
                <Plus class="w-3.5 h-3.5" /> Add gallery images
                <input type="file" accept="image/png,image/jpeg,image/webp" multiple class="sr-only" @change="uploadGallery" />
              </label>
              <button v-if="event.bannerUrl" type="button" class="btn-ghost btn-sm text-coral" @click="removeCover">
                <Trash2 class="w-3.5 h-3.5" /> Remove cover
              </button>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div
                v-for="(image, index) in event.carouselImages || []"
                :key="image + index"
                class="group relative aspect-square rounded-lg overflow-hidden border border-line bg-ink/5"
              >
                <img :src="image" alt="" class="w-full h-full object-cover" />
                <span v-if="event.bannerUrl === image" class="absolute top-1.5 left-1.5 chip-lime !text-[8px] !px-1.5 !py-0.5">Cover</span>
                <div class="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-ink/70 p-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition">
                  <button type="button" class="rounded-md bg-white/95 p-1.5 text-ink hover:bg-lime" title="Use as cover" @click="setCoverFromGallery(index)">
                    <Star class="w-3.5 h-3.5" />
                  </button>
                  <button type="button" class="rounded-md bg-white/95 p-1.5 text-ink hover:bg-paper disabled:opacity-40" title="Move left" :disabled="index === 0" @click="moveGalleryImage(index, -1)">
                    <ArrowLeft class="w-3.5 h-3.5" />
                  </button>
                  <button type="button" class="rounded-md bg-white/95 p-1.5 text-ink hover:bg-paper disabled:opacity-40" title="Move right" :disabled="index === (event.carouselImages || []).length - 1" @click="moveGalleryImage(index, 1)">
                    <ArrowRight class="w-3.5 h-3.5" />
                  </button>
                  <button type="button" class="rounded-md bg-white/95 p-1.5 text-coral hover:bg-coral/10" title="Delete image" @click="removeGalleryImage(index)">
                    <Trash2 class="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
            <p v-if="!(event.carouselImages || []).length" class="text-[11.5px] text-muted">
              No gallery images uploaded yet. Add images, then choose one as the cover or reorder them.
            </p>

            <div class="rounded-xl border border-line bg-paper/40 p-3.5 space-y-3">
              <div class="flex items-center justify-between">
                <p class="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">Cover display</p>
                <span class="text-[10.5px] text-muted">{{ form.coverHeight }}px</span>
              </div>
              <div class="grid sm:grid-cols-3 gap-2.5">
                <div>
                  <label class="label">Height (px)</label>
                  <input v-model.number="form.coverHeight" type="number" min="200" max="1200" step="10" class="input !py-2.5" />
                </div>
                <div>
                  <label class="label">Image fit</label>
                  <UiSelect v-model="form.coverFit" class="input !py-2.5">
                    <option value="cover">Crop to fill</option>
                    <option value="contain">Fit full image</option>
                  </UiSelect>
                </div>
                <div>
                  <label class="label">Focus point</label>
                  <UiSelect v-model="form.coverPosition" class="input !py-2.5">
                    <option value="center">Center</option>
                    <option value="top">Top</option>
                    <option value="bottom">Bottom</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                    <option value="top left">Top left</option>
                    <option value="top right">Top right</option>
                    <option value="bottom left">Bottom left</option>
                    <option value="bottom right">Bottom right</option>
                  </UiSelect>
                </div>
              </div>
              <input v-model.number="form.coverHeight" type="range" min="200" max="1200" step="10" class="w-full accent-forest" />
              <div class="relative overflow-hidden rounded-lg border border-line bg-ink/5" :style="{ height: `${form.coverHeight}px` }">
                <img
                  v-if="event.bannerUrl || event.carouselImages?.length"
                  :src="event.bannerUrl || event.carouselImages[0]"
                  alt="Cover preview"
                  class="w-full h-full"
                  :style="{ objectFit: form.coverFit, objectPosition: form.coverPosition }"
                />
                <div v-else class="w-full h-full flex items-center justify-center text-[11.5px] text-muted">No cover image uploaded</div>
              </div>
              <p class="text-[10.5px] text-muted leading-relaxed">
                “Crop to fill” fills the chosen height and uses the focus point. “Fit full image” shows the whole
                flyer with empty space if needed. Save changes to publish this to the storefront.
              </p>
            </div>
          </section>
        </div>

        <!-- Sidebar -->
        <aside class="space-y-4">
          <section v-if="performance" class="surface p-4 sm:p-5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <h3 class="font-display text-lg font-semibold text-ink">Page performance</h3>
              <Eye class="w-4 h-4 text-muted" />
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div class="rounded-lg bg-paper border border-line p-2.5">
                <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">Page views</p>
                <p class="font-display text-xl font-semibold text-ink mt-0.5">{{ performance.views || 0 }}</p>
              </div>
              <div class="rounded-lg bg-paper border border-line p-2.5">
                <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">Unique visitors</p>
                <p class="font-display text-xl font-semibold text-ink mt-0.5">{{ performance.uniqueVisitors || 0 }}</p>
              </div>
              <div class="rounded-lg bg-paper border border-line p-2.5">
                <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">Paid orders</p>
                <p class="font-display text-xl font-semibold text-ink mt-0.5">{{ performance.paidOrders || 0 }}</p>
              </div>
              <div class="rounded-lg bg-paper border border-line p-2.5">
                <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-muted">Conversion</p>
                <p class="font-display text-xl font-semibold text-ink mt-0.5">{{ performance.conversionRate || 0 }}%</p>
              </div>
            </div>
            <p class="text-[10.5px] text-muted">
              {{ performance.views7d || 0 }} views in 7 days · {{ performance.views30d || 0 }} in 30 days
              <span v-if="performance.lastVisitAt"> · last {{ new Date(performance.lastVisitAt).toLocaleDateString() }}</span>
            </p>
            <p class="text-[10px] text-muted">Public event-page views, bots excluded.</p>
          </section>

          <section class="surface p-4 sm:p-5 space-y-3">
            <h3 class="font-display text-lg font-semibold text-ink">Status</h3>
            <UiSelect :model-value="event.status" class="input !py-2.5" @change="changeStatus">
              <option value="PUBLISHED">Published — on sale</option>
              <option value="DRAFT">Draft — hidden</option>
              <option value="CANCELLED">Cancelled — stop sales</option>
              <option value="COMPLETED">Completed — past event</option>
            </UiSelect>
            <p class="text-[11px] text-muted">Drafts are hidden from the storefront. Cancelling stops new sales but keeps existing tickets.</p>

            <div class="divider" />

            <h3 class="font-display text-lg font-semibold text-ink">Re-entry</h3>
            <label class="flex items-start gap-2.5 text-[12.5px] text-ink cursor-pointer">
              <input v-model="form.reentryEnabled" type="checkbox" class="mt-0.5 w-4 h-4 rounded border-line text-forest focus:ring-forest" />
              <span>
                Allow one re-entry after leaving
                <span class="block text-[11px] text-muted">The same QR can be scanned again after the cooldown; immediate duplicate scans are still refused.</span>
              </span>
            </label>
            <div v-if="form.reentryEnabled" class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="label">Cooldown (minutes)</label>
                <input v-model.number="form.reentryCooldownMinutes" type="number" min="1" max="180" class="input !py-2.5" />
              </div>
              <div>
                <label class="label">Max re-entries</label>
                <input v-model.number="form.reentryMax" type="number" min="1" max="10" class="input !py-2.5" />
              </div>
            </div>
            <p class="text-[10.5px] text-muted leading-relaxed">
              Use a cooldown long enough to stop someone standing at the gate from reusing a screenshot.
              Changes apply to subsequent scans.
            </p>

            <div class="divider" />

            <h3 class="font-display text-lg font-semibold text-ink">Gate identity check</h3>
            <label class="flex items-start gap-2.5 text-[12.5px] text-ink cursor-pointer">
              <input v-model="form.requireIdAtGate" type="checkbox" class="mt-0.5 w-4 h-4 rounded border-line text-forest focus:ring-forest" />
              <span>
                Require photo ID before admitting
                <span class="block text-[11px] text-muted">The scanner pauses and shows the attendee name for staff to match against a physical ID. Confirm only when it matches.</span>
              </span>
            </label>
            <div v-if="form.requireIdAtGate">
              <label class="label">ID document label</label>
              <input v-model.trim="form.identityLabel" type="text" maxlength="80" placeholder="Government-issued photo ID, staff ID, driver's licence…" class="input !py-2.5" />
            </div>
            <p class="text-[10.5px] text-muted leading-relaxed">Gate QR codes rotate every 60 seconds and screenshots are refused. The ID check closes the remaining live-sharing gap; it is optional for low-risk events.</p>

            <div class="divider" />

            <h3 class="font-display text-lg font-semibold text-ink">Resale & policies</h3>
            <label class="flex items-start gap-2.5 text-[12.5px] text-ink cursor-pointer">
              <input v-model="form.resaleEnabled" type="checkbox" class="mt-0.5 w-4 h-4 rounded border-line text-forest focus:ring-forest" />
              <span>Verified resale & transfers</span>
            </label>
            <div v-if="form.resaleEnabled">
              <label class="label">Resale cap (%)</label>
              <input v-model.number="form.resalePriceCapPercent" type="number" min="0" max="100" class="input !py-2.5" />
            </div>
            <div>
              <label class="label">Transfer policy</label>
              <textarea v-model.trim="form.transferPolicy" rows="2" class="input !py-2.5 resize-y text-[12px]" />
            </div>
            <div>
              <label class="label">Refund policy</label>
              <textarea v-model.trim="form.refundPolicy" rows="2" class="input !py-2.5 resize-y text-[12px]" />
            </div>
          </section>

          <section class="surface p-4 sm:p-5">
            <h3 class="font-display text-lg font-semibold text-ink">Danger zone</h3>
            <p class="text-[11.5px] text-muted mt-1">Deleting is only possible before any tickets are issued.</p>
            <button class="btn-danger btn-sm mt-3 w-full" type="button" @click="deleteOpen = true">Delete event</button>
          </section>
        </aside>
      </div>

      <UiModal :open="deleteOpen" title="Delete this event?" eyebrow="Irreversible" size="sm" @close="deleteOpen = false">
        <p class="text-sm text-muted">This removes {{ event.title }} and its tiers. Events with tickets or payments cannot be deleted.</p>
        <p v-if="deleteError" class="field-error mt-2">{{ deleteError }}</p>
        <template #footer>
          <button class="btn-danger" type="button" :disabled="deleting" @click="deleteEvent">{{ deleting ? 'Deleting…' : 'Delete event' }}</button>
          <button class="btn-secondary" type="button" @click="deleteOpen = false">Cancel</button>
        </template>
      </UiModal>
    </template>
  </div>
</template>

<script setup lang="ts">
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ExternalLink, Eye, ImagePlus, Plus, ScanLine, Star, Ticket, Trash2, Users } from 'lucide-vue-next';
import { toast } from 'vue-sonner';

definePageMeta({ layout: 'admin' });

const route = useRoute();
const { confirmAction } = useConfirm();
const config = useRuntimeConfig();
const eventId = computed(() => String(route.params.id || ''));

const event = ref<any>(null);
const loading = ref(true);
const loadError = ref('');
const performance = ref<any>(null);
const saving = ref(false);
const saveError = ref('');
const savedFlash = ref(false);
const tierError = ref('');
const deleteOpen = ref(false);
const deleting = ref(false);
const deleteError = ref('');

const form = reactive({
  title: '',
  description: '',
  location: '',
  startDate: '',
  endDate: '',
  checkInStart: '',
  checkInEnd: '',
  tags: '',
  venueMapUrl: '',
  resaleEnabled: true,
  resalePriceCapPercent: 100,
  transferPolicy: '',
  refundPolicy: '',
  coverHeight: 520,
  coverFit: 'cover',
  coverPosition: 'center',
  reentryEnabled: false,
  reentryCooldownMinutes: 10,
  reentryMax: 1,
  requireIdAtGate: false,
  identityLabel: 'Government-issued photo ID',
  formSettings: {
    requireDepartment: true,
    departmentLabel: 'Department / Association',
    departmentOptions: [] as string[],
    customFields: [] as Array<{
      name: string;
      label: string;
      type: 'text' | 'textarea' | 'select' | 'radio' | 'checkbox' | 'number' | 'email' | 'tel' | 'date';
      required: boolean;
      options: string[];
      placeholder: string;
      helpText: string;
    }>,
  },
});

const storefrontLink = computed(() => {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/event/${event.value?.slug || ''}`;
});

function hydrateForm(source: any) {
  form.title = source.title || '';
  form.description = source.description || '';
  form.location = source.location || '';
  form.startDate = toLocalInput(source.startDate);
  form.endDate = toLocalInput(source.endDate);
  form.checkInStart = toLocalInput(source.checkInStart);
  form.checkInEnd = toLocalInput(source.checkInEnd);
  form.tags = (source.tags || []).join(', ');
  form.venueMapUrl = source.venueMapUrl || '';
  form.resaleEnabled = source.resaleEnabled !== false;
  form.resalePriceCapPercent = source.resalePriceCapPercent ?? 100;
  form.transferPolicy = source.transferPolicy || '';
  form.refundPolicy = source.refundPolicy || '';
  form.coverHeight = Number(source.coverHeight) || 520;
  form.coverFit = source.coverFit === 'contain' ? 'contain' : 'cover';
  form.coverPosition = source.coverPosition || 'center';
  form.reentryEnabled = source.reentryEnabled === true;
  form.reentryCooldownMinutes = Number(source.reentryCooldownMinutes) || 10;
  form.reentryMax = Number(source.reentryMax) || 1;
  form.requireIdAtGate = source.requireIdAtGate === true;
  form.identityLabel = source.identityLabel || 'Government-issued photo ID';
  const settings = source.formSettings || {};
  form.formSettings.requireDepartment = settings.requireDepartment !== false;
  form.formSettings.departmentLabel = settings.departmentLabel || 'Department / Association';
  form.formSettings.departmentOptions = [...(settings.departmentOptions || [])];
  form.formSettings.customFields = (settings.customFields || []).map((field: any) => ({
    name: field.name || '',
    label: field.label || '',
    type: field.type === 'select' ? 'select' : 'text',
    required: !!field.required,
    options: [...(field.options || [])],
    placeholder: field.placeholder || '',
    helpText: field.helpText || '',
  }));
}

async function load() {
  loading.value = true;
  loadError.value = '';
  try {
    const data = await apiRequest<any>(`/events/${eventId.value}`);
    data.tiers = (data.tiers || []).map((tier: any) => {
      const passesPerUnit = Math.max(1, Number(tier.passesPerUnit || (tier.isCoupleTicket ? 2 : 1)));
      return {
        ...tier,
        passesPerUnit,
        formatMode: passesPerUnit === 2 && tier.isCoupleTicket ? '2' : passesPerUnit > 1 ? 'group' : '1',
        markupFee: Number(tier.markupFee) || 0,
        markupFeeType: tier.markupFeeType || 'FLAT',
        markupStrategy: tier.markupStrategy || 'ADD_TO_FEE',
      };
    });
    event.value = data;
    hydrateForm(data);
    try {
      performance.value = await apiRequest<any>(`/analytics/tenant/event/${eventId.value}`);
    } catch {
      performance.value = null;
    }
  } catch (err) {
    loadError.value = errorMessage(err);
  } finally {
    loading.value = false;
  }
}

function iso(value: string) {
  return value ? new Date(value).toISOString() : undefined;
}

function addCustomField() {
  form.formSettings.customFields.push({
    name: '',
    label: '',
    type: 'text',
    required: false,
    options: [],
    placeholder: '',
    helpText: '',
  });
}

function moveCustomField(index: number, direction: number) {
  const target = index + direction;
  const fields = form.formSettings.customFields;
  if (target < 0 || target >= fields.length) return;
  const [field] = fields.splice(index, 1);
  fields.splice(target, 0, field);
}

async function saveDetails() {
  saving.value = true;
  saveError.value = '';
  savedFlash.value = false;
  try {
    await apiRequest(`/events/${eventId.value}/details`, {
      method: 'PATCH',
      body: {
        title: form.title,
        description: form.description,
        location: form.location,
        startDate: iso(form.startDate),
        endDate: iso(form.endDate),
        checkInStart: iso(form.checkInStart) || null,
        checkInEnd: iso(form.checkInEnd) || null,
        tags: form.tags,
        venueMapUrl: form.venueMapUrl,
        resaleEnabled: form.resaleEnabled,
        resalePriceCapPercent: form.resalePriceCapPercent,
        transferPolicy: form.transferPolicy,
        refundPolicy: form.refundPolicy,
        coverHeight: form.coverHeight,
        coverFit: form.coverFit,
        coverPosition: form.coverPosition,
        reentryEnabled: form.reentryEnabled,
        reentryCooldownMinutes: form.reentryCooldownMinutes,
        reentryMax: form.reentryMax,
        requireIdAtGate: form.requireIdAtGate,
        identityLabel: form.identityLabel,
        formSettings: {
          requireDepartment: form.formSettings.requireDepartment,
          departmentLabel: form.formSettings.departmentLabel,
          departmentOptions: form.formSettings.departmentOptions
            .map((option) => option.trim())
            .filter(Boolean),
          customFields: form.formSettings.customFields
            .filter((field) => field.label)
            .map((field, index) => ({
              name:
                field.name ||
                field.label
                  .toLowerCase()
                  .trim()
                  .replace(/[^a-z0-9]+/g, '_')
                  .replace(/^_|_$/g, '') ||
                `field_${index}`,
              label: field.label,
              type: field.type,
              required: field.required,
              options: field.options.map((option) => option.trim()).filter(Boolean),
              placeholder: field.placeholder || '',
              helpText: field.helpText || '',
            })),
        },
      },
    });
    savedFlash.value = true;
    toast.success('Event updated');
    await load();
    setTimeout(() => (savedFlash.value = false), 2500);
  } catch (err) {
    saveError.value = errorMessage(err);
  } finally {
    saving.value = false;
  }
}

function tierFormat(tier: any): '1' | '2' | 'group' {
  if (tier.formatMode) return tier.formatMode;
  const passes = Number(tier.passesPerUnit || (tier.isCoupleTicket ? 2 : 1));
  if (passes === 2 && tier.isCoupleTicket) return '2';
  return passes > 1 ? 'group' : '1';
}

function onTierFormatChange(tier: any, next: string) {
  tier.passesManuallyEdited = true;
  tier.formatMode = next;
  if (next === '1') {
    tier.passesPerUnit = 1;
    tier.isCoupleTicket = false;
  } else if (next === '2') {
    tier.passesPerUnit = 2;
    tier.isCoupleTicket = true;
  } else {
    tier.isCoupleTicket = false;
    if (!tier.passesPerUnit || tier.passesPerUnit < 2) {
      tier.passesPerUnit = 5;
    }
  }
  updateTier(tier);
}

function onPassesChange(tier: any) {
  tier.passesManuallyEdited = true;
  updateTier(tier);
}

function onTierNameChange(tier: any) {
  const locked = (tier.soldCount || 0) > 0 || (tier.reservedCount || 0) > 0;
  if (!locked && !tier.passesManuallyEdited) {
    const match = String(tier.name || '').match(/(?:table|group|pack|bundle|squad)\s+(?:of|for)?\s*(\d+)/i);
    if (match) {
      const n = Math.min(50, Math.max(2, parseInt(match[1], 10)));
      tier.formatMode = 'group';
      tier.passesPerUnit = n;
      tier.isCoupleTicket = false;
    } else if (/couple/i.test(tier.name || '')) {
      tier.formatMode = '2';
      tier.passesPerUnit = 2;
      tier.isCoupleTicket = true;
    }
  }
  updateTier(tier);
}

function setPackagesCapacity(tier: any, event: Event) {
  const passes = Math.max(1, Number(tier.passesPerUnit || 1));
  const packages = Math.max(1, Math.floor(Number((event.target as HTMLInputElement).value) || 1));
  tier.capacity = packages * passes;
  updateTier(tier);
}

async function updateTier(tier: any) {
  tierError.value = '';
  try {
    const passesPerUnit = Math.max(1, Math.min(50, Math.floor(Number(tier.passesPerUnit) || 1)));
    await apiRequest(`/events/${eventId.value}/tiers/${tier._id}`, {
      method: 'PATCH',
      body: {
        name: tier.name,
        price: Number(tier.price),
        capacity: Number(tier.capacity),
        maxPerPurchase: Number(tier.maxPerPurchase),
        isActive: tier.isActive === true || tier.isActive === 'true',
        ...((tier.soldCount || 0) === 0 && (tier.reservedCount || 0) === 0
          ? {
              passesPerUnit,
              isCoupleTicket: passesPerUnit === 2 && tier.formatMode === '2',
            }
          : {}),
      },
    });
    await load();
  } catch (err) {
    tierError.value = errorMessage(err);
    await load();
  }
}

async function addTier() {
  tierError.value = '';
  try {
    await apiRequest(`/events/${eventId.value}/tiers`, {
      method: 'POST',
      body: {
        name: `New tier ${(event.value?.tiers?.length || 0) + 1}`,
        price: 0,
        capacity: 50,
        maxPerPurchase: 5,
      },
    });
    await load();
  } catch (err) {
    tierError.value = errorMessage(err);
  }
}

async function removeTier(tier: any) {
  const confirmed = await confirmAction({
    title: 'Delete ticket tier?',
    message: `Delete the “${tier.name}” tier?`,
    detail: 'Only tiers with no sales can be deleted. This cannot be undone.',
    confirmLabel: 'Delete tier',
  });
  if (!confirmed) return;
  tierError.value = '';
  try {
    await apiRequest(`/events/${eventId.value}/tiers/${tier._id}`, { method: 'DELETE' });
    await load();
  } catch (err) {
    tierError.value = errorMessage(err);
  }
}

async function changeStatus(status: string) {
  try {
    await apiRequest(`/events/${eventId.value}/status`, { method: 'PATCH', body: { status } });
    toast.success(`Event marked ${status.toLowerCase()}`);
    await load();
  } catch (err) {
    toast.error(errorMessage(err));
  }
}

async function saveMedia(payload: Record<string, any>, message: string) {
  try {
    await apiRequest(`/events/${eventId.value}/details`, { method: 'PATCH', body: payload });
    toast.success(message);
    await load();
  } catch (err) {
    toast.error(errorMessage(err));
  }
}

async function removeCover() {
  const confirmed = await confirmAction({
    title: 'Remove cover image?',
    message: 'Remove the current cover image?',
    detail: 'The first gallery image will be used if available.',
    confirmLabel: 'Remove cover',
  });
  if (!confirmed) return;
  await saveMedia({ bannerUrl: '' }, 'Cover removed');
}

async function setCoverFromGallery(index: number) {
  const image = (event.value?.carouselImages || [])[index];
  if (!image) return;
  await saveMedia({ bannerUrl: image }, 'Cover updated');
}

async function moveGalleryImage(index: number, direction: number) {
  const images = [...(event.value?.carouselImages || [])];
  const target = index + direction;
  if (target < 0 || target >= images.length) return;
  [images[index], images[target]] = [images[target], images[index]];
  await saveMedia({ carouselImages: images }, 'Gallery reordered');
}

async function removeGalleryImage(index: number) {
  const images = [...(event.value?.carouselImages || [])];
  const image = images[index];
  const confirmed = await confirmAction({
    title: 'Delete gallery image?',
    message: 'Delete this image from the event gallery?',
    detail: 'It will also be removed as the cover if it is currently the cover image. This cannot be undone.',
    confirmLabel: 'Delete image',
  });
  if (!confirmed) return;
  images.splice(index, 1);
  await saveMedia(
    {
      carouselImages: images,
      ...(event.value?.bannerUrl === image ? { bannerUrl: '' } : {}),
    },
    'Gallery image deleted',
  );
}

async function uploadCover(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const form = new FormData();
  form.append('banner', file);
  try {
    await apiRequest(`/events/${eventId.value}`, { method: 'PATCH', body: form });
    toast.success('Cover updated');
    await load();
  } catch (err) {
    toast.error(errorMessage(err));
  }
}

async function uploadGallery(input: Event) {
  const files = Array.from((input.target as HTMLInputElement).files || []);
  if (!files.length) return;
  const form = new FormData();
  for (const file of files.slice(0, 10)) form.append('images', file);
  try {
    await apiRequest(`/events/${eventId.value}/images`, { method: 'PATCH', body: form });
    toast.success('Gallery updated');
    await load();
  } catch (err) {
    toast.error(errorMessage(err));
  }
}

async function deleteEvent() {
  deleting.value = true;
  deleteError.value = '';
  try {
    await apiRequest(`/events/${eventId.value}`, { method: 'DELETE' });
    toast.success('Event deleted');
    await navigateTo('/admin/events');
  } catch (err) {
    deleteError.value = errorMessage(err);
  } finally {
    deleting.value = false;
  }
}

onMounted(load);
useSeoMeta({ title: 'Edit event', robots: 'noindex, nofollow' });
void config;
</script>
