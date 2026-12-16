<template>
  <div class="space-y-4">
    <div v-if="loading" class="space-y-3"><div class="skeleton h-24" /><div class="skeleton h-64" /></div>

    <div v-else-if="loadError" class="surface p-8 text-center">
      <h2 class="font-display text-xl font-semibold text-ink">Campaign unavailable</h2>
      <p class="text-sm text-muted mt-1">{{ loadError }}</p>
      <NuxtLink to="/admin/voting" class="btn-primary btn-sm mt-4">Back to voting</NuxtLink>
    </div>

    <template v-else-if="campaign">
      <section class="surface p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <span class="w-12 h-12 rounded-xl bg-ink text-lime flex items-center justify-center shrink-0"><Vote class="w-5 h-5" /></span>
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.1em]" :class="statusClass(campaign.status)">
                <span class="w-1.5 h-1.5 rounded-full bg-current" />{{ statusLabel(campaign.status) }}
              </span>
              <span class="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">{{ campaign.mode }} voting</span>
            </div>
            <h2 class="font-display text-xl font-semibold text-ink truncate mt-1">{{ campaign.title }}</h2>
            <p class="text-[12px] text-muted truncate">{{ data?.event?.title }} · {{ formatDate(data?.event?.startDate, { day: 'numeric', month: 'short', year: 'numeric' }) }}</p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2 shrink-0">
          <a :href="publicUrl" target="_blank" rel="noopener" class="btn-secondary btn-sm" @click="guardPublic"><ExternalLink class="w-3.5 h-3.5" /> Public page</a>
          <button class="btn-secondary btn-sm" type="button" @click="copyLink"><Copy class="w-3.5 h-3.5" /> Copy link</button>
          <button class="btn-primary btn-sm" type="button" :disabled="saving" @click="saveSettings">{{ saving ? 'Saving…' : 'Save settings' }}</button>
          <button class="btn-ghost btn-sm text-coral" type="button" @click="deleteCampaign"><Trash2 class="w-3.5 h-3.5" /> Delete campaign</button>
        </div>
      </section>

      <p v-if="campaign.status === 'DRAFT'" class="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-[12px] font-medium text-amber-900">This campaign is still a draft. The public page activates once you set the status to Live and save.</p>
      <p v-if="flash" class="rounded-xl bg-forest/10 border border-forest/20 px-4 py-3 text-[12px] font-medium text-forest">{{ flash }}</p>
      <p v-if="saveError" class="rounded-xl bg-coral/10 border border-coral/20 px-4 py-3 text-[12px] font-medium text-coral">{{ saveError }}</p>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="surface p-4"><p class="text-[9px] font-bold uppercase tracking-[0.12em] text-muted">Total votes</p><p class="font-display text-2xl font-semibold text-ink mt-1">{{ data?.totalVotes || 0 }}</p></div>
        <div class="surface p-4"><p class="text-[9px] font-bold uppercase tracking-[0.12em] text-muted">Categories</p><p class="font-display text-2xl font-semibold text-ink mt-1">{{ categories.length }}</p></div>
        <div class="surface p-4"><p class="text-[9px] font-bold uppercase tracking-[0.12em] text-muted">Candidates</p><p class="font-display text-2xl font-semibold text-ink mt-1">{{ contestantCount }}</p></div>
        <div class="surface p-4"><p class="text-[9px] font-bold uppercase tracking-[0.12em] text-muted">Allowlist</p><p class="font-display text-2xl font-semibold text-ink mt-1">{{ campaign.allowlistCount || 0 }}</p></div>
      </div>

      <div class="grid lg:grid-cols-[1.4fr_1fr] gap-4 items-start">
        <div class="space-y-4 min-w-0">
          <!-- Categories and contestants -->
          <section class="surface p-4 sm:p-5">
            <div class="flex items-center justify-between gap-3">
              <div>
                <h3 class="font-display text-lg font-semibold text-ink">Categories & candidates</h3>
                <p class="text-[11.5px] text-muted mt-0.5">One ballot for each category. Candidates can be disqualified without deleting their vote history.</p>
              </div>
              <button class="btn-secondary btn-sm" type="button" @click="openCategoryModal"><Plus class="w-3.5 h-3.5" /> Category</button>
            </div>

            <div v-if="!categories.length" class="rounded-xl border border-dashed border-line p-8 text-center mt-4">
              <p class="text-sm text-muted">Add a category to start building the ballot.</p>
            </div>

            <div v-else class="space-y-4 mt-4">
              <div v-for="category in categories" :key="category.id" class="rounded-xl border border-line bg-white overflow-hidden">
                <div class="flex items-center justify-between gap-2 px-4 py-3 bg-paper/60 border-b border-line">
                  <div class="min-w-0">
                    <p class="font-semibold text-ink truncate">{{ category.title }}</p>
                    <p class="text-[10px] text-muted">{{ category.contestants.length }} candidate{{ category.contestants.length === 1 ? '' : 's' }}</p>
                  </div>
                  <div class="flex gap-1">
                    <button class="btn-ghost btn-xs" type="button" @click="openContestantModal(category)"><Plus class="w-3 h-3" /> Candidate</button>
                    <button class="btn-ghost btn-xs text-coral" type="button" @click="deleteCategory(category)"><Trash2 class="w-3 h-3" /></button>
                  </div>
                </div>
                <div v-if="!category.contestants.length" class="px-4 py-5 text-center text-[11.5px] text-muted">No candidates yet.</div>
                <div v-else class="divide-y divide-line">
                  <div v-for="(contestant, index) in category.contestants" :key="contestant.id" class="flex items-center gap-3 px-3 py-2.5">
                    <span class="mono text-[10px] text-muted w-5 text-right">{{ index + 1 }}</span>
                    <img v-if="contestant.imageUrl" :src="contestant.imageUrl" alt="" class="w-10 h-10 rounded-lg object-cover border border-line" />
                    <span v-else class="w-10 h-10 rounded-lg bg-paper border border-line flex items-center justify-center"><UserRound class="w-4 h-4 text-muted" /></span>
                    <div class="min-w-0 flex-1">
                      <p class="text-[12.5px] font-semibold text-ink truncate">{{ contestant.name }}</p>
                      <p v-if="contestant.tagline" class="text-[10px] text-forest truncate">{{ contestant.tagline }}</p>
                      <p class="text-[10px] text-muted truncate">{{ [contestant.department, contestant.level].filter(Boolean).join(' · ') }}{{ (contestant.department || contestant.level) ? ' · ' : '' }}{{ contestant.voteCount ?? 0 }} votes</p>
                    </div>
                    <button class="btn-ghost btn-xs" type="button" @click="openContestantModal(category, contestant)"><Pencil class="w-3 h-3" /></button>
                    <button class="btn-ghost btn-xs text-coral" type="button" @click="deleteContestant(category, contestant)"><Trash2 class="w-3 h-3" /></button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <!-- Results -->
          <section class="surface p-4 sm:p-5">
            <div class="flex items-center justify-between">
              <div>
                <h3 class="font-display text-lg font-semibold text-ink">Live results</h3>
                <p class="text-[11.5px] text-muted mt-0.5">Counts come from the vote ledger, not an editable number.</p>
              </div>
              <span class="chip-soft !text-[10px]"><Activity class="w-3 h-3" /> {{ data?.votingOpen ? 'Voting open' : 'Voting closed' }}</span>
            </div>
            <div v-if="!categories.length" class="text-sm text-muted py-6">Add categories to see results.</div>
            <div v-else class="space-y-5 mt-4">
              <div v-for="category in categories" :key="category.id">
                <p class="text-[10px] font-bold uppercase tracking-[0.12em] text-muted mb-2">{{ category.title }}</p>
                <div v-if="!sorted(category).length" class="text-[11.5px] text-muted">No votes yet.</div>
                <div v-else class="space-y-2">
                  <div v-for="(contestant, index) in sorted(category)" :key="contestant.id" class="flex items-center gap-3">
                    <span class="mono text-[10px] text-muted w-4 text-right">{{ index + 1 }}</span>
                    <div class="min-w-0 flex-1">
                      <div class="flex justify-between gap-3 text-[11.5px]">
                        <span class="font-semibold text-ink truncate">{{ contestant.name }}</span>
                        <span class="mono text-muted shrink-0">{{ contestant.voteCount || 0 }}</span>
                      </div>
                      <div class="h-1.5 rounded-full bg-paper mt-1 overflow-hidden"><div class="h-full rounded-full bg-forest" :style="{ width: `${barWidth(category, contestant)}%` }" /></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        <aside class="space-y-4">
          <section class="surface p-4 sm:p-5 space-y-3">
            <h3 class="font-display text-lg font-semibold text-ink">Campaign settings</h3>
            <div><label class="label">Title</label><input v-model.trim="form.title" class="input !py-2.5" /></div>
            <div><label class="label">Description</label><textarea v-model.trim="form.description" rows="4" class="input !py-2.5 resize-y" /></div>
            <UiImageUpload v-model="form.coverImageUrl" label="Cover image" hint="PNG, JPG or WEBP · max 10MB." />
            <div class="grid grid-cols-2 gap-2">
              <div><label class="label">Opens</label><input v-model="form.opensAt" type="datetime-local" class="input !py-2.5" /></div>
              <div><label class="label">Closes</label><input v-model="form.closesAt" type="datetime-local" class="input !py-2.5" /></div>
            </div>
            <label class="flex items-start gap-2 text-[12px] text-ink cursor-pointer">
              <input v-model="form.publicResults" type="checkbox" class="mt-0.5 w-4 h-4 rounded border-line text-forest focus:ring-forest" />
              <span>Show live results publicly<span class="block text-[10.5px] text-muted">Off = reveal-night only.</span></span>
            </label>
            <div>
              <label class="label">Status</label>
              <UiSelect v-model="form.status" class="input !py-2.5">
                <option value="DRAFT">Draft</option>
                <option value="LIVE">Live</option>
                <option value="CLOSED">Closed</option>
                <option value="FINALISED">Finalised</option>
              </UiSelect>
            </div>
            <button class="btn-primary w-full" type="button" :disabled="saving" @click="saveSettings">{{ saving ? 'Saving…' : 'Save changes' }}</button>
          </section>

          <section class="surface p-4 sm:p-5 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h3 class="font-display text-lg font-semibold text-ink">Allowlist</h3>
                <p class="text-[10.5px] text-muted mt-0.5">{{ campaign.allowlistCount || 0 }} existing approved email{{ (campaign.allowlistCount || 0) === 1 ? '' : 's' }}</p>
              </div>
              <span class="rounded-full bg-paper border border-line px-2.5 py-1 text-[10px] font-bold text-muted">HASHED</span>
            </div>
            <label class="flex items-start gap-2 text-[12px] text-ink cursor-pointer">
              <input v-model="form.allowlistEnabled" type="checkbox" class="mt-0.5 w-4 h-4 rounded border-line text-forest focus:ring-forest" />
              <span>Only approved emails can vote</span>
            </label>

            <div class="space-y-2">
              <div class="flex gap-2">
                <input
                  v-model="allowlistInput"
                  type="text"
                  class="input !py-2.5 min-w-0"
                  placeholder="Type or paste emails…"
                  autocomplete="off"
                  @keydown="onAllowlistKeydown"
                  @paste="onAllowlistPaste"
                />
                <button class="btn-secondary btn-sm shrink-0" type="button" :disabled="!allowlistInput.trim()" @click="commitAllowlist()">Add</button>
              </div>
              <p class="text-[10px] text-muted">Separate multiple emails with commas, spaces or new lines. Gmail dots and +aliases are treated as duplicates.</p>

              <div v-if="allowlistEmails.length" class="rounded-xl border border-line bg-paper/40 p-2.5">
                <div class="flex items-center justify-between gap-2 mb-2">
                  <span class="text-[10px] font-bold uppercase tracking-[0.1em] text-forest">{{ allowlistEmails.length }} new email{{ allowlistEmails.length === 1 ? '' : 's' }}</span>
                  <button class="text-[10px] font-semibold text-muted hover:text-coral" type="button" @click="allowlistEmails = []">Clear</button>
                </div>
                <div class="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                  <span v-for="email in allowlistEmails.slice(0, 200)" :key="email" class="inline-flex items-center gap-1 rounded-full border border-line bg-white pl-2.5 pr-1 py-1 text-[10px] text-ink">
                    {{ email }}
                    <button class="rounded-full p-0.5 text-muted hover:text-coral" type="button" aria-label="Remove email" @click="removeAllowlistEmail(email)"><X class="w-3 h-3" /></button>
                  </span>
                </div>
                <p v-if="allowlistEmails.length > 200" class="text-[10px] text-muted mt-2">+{{ allowlistEmails.length - 200 }} more</p>
              </div>

              <div v-if="allowlistInvalid.length" class="rounded-xl border border-coral/30 bg-coral/5 p-2.5">
                <div class="flex items-center justify-between gap-2 mb-1.5">
                  <span class="text-[10px] font-bold text-coral">{{ allowlistInvalid.length }} invalid entr{{ allowlistInvalid.length === 1 ? 'y' : 'ies' }} — not added</span>
                  <button class="text-[10px] font-semibold text-coral hover:underline" type="button" @click="allowlistInvalid = []">Clear</button>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  <span v-for="entry in allowlistInvalid.slice(0, 20)" :key="entry" class="inline-flex items-center gap-1 rounded-full border border-coral/30 bg-white px-2 py-0.5 text-[10px] text-coral">
                    {{ entry }}
                  </span>
                </div>
              </div>

              <div class="rounded-xl border border-line p-2.5 space-y-2">
                <label class="flex items-start gap-2 text-[11.5px] text-ink cursor-pointer">
                  <input v-model="allowlistMode" type="radio" value="append" class="mt-0.5 accent-forest" />
                  <span>Add to the existing allowlist</span>
                </label>
                <label class="flex items-start gap-2 text-[11.5px] text-ink cursor-pointer">
                  <input v-model="allowlistMode" type="radio" value="replace" class="mt-0.5 accent-forest" />
                  <span>Replace the entire allowlist</span>
                </label>
                <p v-if="allowlistMode === 'replace' && (campaign.allowlistCount || 0) > 0" class="text-[10px] text-coral">This will remove all {{ campaign.allowlistCount }} existing approved emails.</p>
                <p class="text-[10px] text-muted">Existing addresses are stored as hashes for privacy and cannot be displayed.</p>
              </div>

              <button
                class="btn-primary w-full"
                type="button"
                :disabled="savingList || allowlistInvalid.length > 0 || (allowlistMode === 'append' && !allowlistEmails.length)"
                @click="saveAllowlist"
              >
                {{ savingList ? 'Saving…' : allowlistMode === 'replace' ? `Replace allowlist with ${allowlistEmails.length}` : `Add ${allowlistEmails.length} email${allowlistEmails.length === 1 ? '' : 's'}` }}
              </button>
              <p class="text-[10px] text-muted">Paste up to 5,000 emails. Emails are hashed on the server.</p>
            </div>
          </section>

          <section class="surface p-4 sm:p-5">
            <h3 class="font-display text-lg font-semibold text-ink">Share</h3>
            <p class="text-[11.5px] text-muted mt-1 break-all">{{ publicUrl }}</p>
            <button class="btn-secondary btn-sm mt-3 w-full" type="button" @click="copyLink"><Copy class="w-3.5 h-3.5" /> Copy public link</button>
          </section>
        </aside>
      </div>
    </template>

    <UiModal :open="categoryOpen" title="Add category" eyebrow="Ballot" size="sm" @close="categoryOpen = false">
      <div class="space-y-3">
        <div><label class="label">Category title</label><input v-model.trim="categoryForm.title" class="input" placeholder="Best Dressed" /></div>
        <div><label class="label">Description <span class="text-muted font-normal">(optional)</span></label><textarea v-model.trim="categoryForm.description" rows="2" class="input resize-y" /></div>
        <p v-if="modalError" class="field-error">{{ modalError }}</p>
      </div>
      <template #footer>
        <button class="btn-primary" type="button" :disabled="modalSaving" @click="saveCategory">{{ modalSaving ? 'Saving…' : 'Add category' }}</button>
        <button class="btn-secondary" type="button" @click="categoryOpen = false">Cancel</button>
      </template>
    </UiModal>

    <UiModal :open="contestantOpen" :title="editingContestant ? 'Edit candidate' : 'Add candidate'" eyebrow="Ballot" size="lg" :description="editingContestant ? 'Update this candidate profile and ballot details.' : 'Add a candidate profile to this category.'" @close="contestantOpen = false">
      <div class="grid gap-4">
        <div class="rounded-xl border border-line bg-paper/50 p-3.5 grid sm:grid-cols-[150px_1fr] gap-4">
          <div class="space-y-2">
            <div class="aspect-[4/5] rounded-lg overflow-hidden border border-line bg-paper flex items-center justify-center">
              <img v-if="contestantForm.imageUrl" :src="contestantForm.imageUrl" alt="Candidate photo preview" class="w-full h-full object-cover" />
              <UserRound v-else class="w-10 h-10 text-ink/20" />
            </div>
            <input ref="imageInput" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" @change="uploadCandidateImage" />
            <button class="btn-secondary btn-sm w-full" type="button" :disabled="uploadingImage" @click="imageInput?.click()">
              <Upload v-if="!uploadingImage" class="w-3.5 h-3.5" /><span>{{ uploadingImage ? 'Uploading…' : 'Upload photo' }}</span>
            </button>
            <button v-if="contestantForm.imageUrl" class="btn-ghost btn-xs w-full text-coral" type="button" @click="contestantForm.imageUrl = ''">Remove photo</button>
            <p class="text-[10px] text-muted text-center leading-relaxed">PNG, JPG or WEBP · max 10MB</p>
          </div>

          <div class="space-y-3 min-w-0">
            <div v-if="activeCategoryId" class="inline-flex items-center gap-2 rounded-full bg-white border border-line px-3 py-1 text-[10px] font-semibold text-muted">
              <Vote class="w-3 h-3 text-forest" />
              Category: {{ categories.find((c: any) => c.id === activeCategoryId)?.title || 'Selected category' }}
            </div>
            <div>
              <label class="label">Candidate name <span class="text-coral">*</span></label>
              <input v-model.trim="contestantForm.name" type="text" class="input" placeholder="Ada Nwosu" maxlength="120" />
            </div>
            <div>
              <label class="label">Tagline / slogan</label>
              <input v-model.trim="contestantForm.tagline" type="text" class="input" placeholder="The people’s choice" maxlength="120" />
            </div>
            <div class="grid sm:grid-cols-2 gap-2.5">
              <div>
                <label class="label">Department</label>
                <input v-model.trim="contestantForm.department" type="text" class="input" placeholder="Physiotherapy" maxlength="100" />
              </div>
              <div>
                <label class="label">Level</label>
                <input v-model.trim="contestantForm.level" type="text" class="input" placeholder="400 Level" maxlength="80" />
              </div>
            </div>
            <div>
              <label class="label">Instagram / social handle</label>
              <input v-model.trim="contestantForm.socialHandle" type="text" class="input" placeholder="@ada.nwosu" maxlength="80" />
            </div>
            <div>
              <label class="label flex items-center justify-between">Bio <span class="font-normal normal-case tracking-normal text-muted">{{ contestantForm.bio.length }}/800</span></label>
              <textarea v-model.trim="contestantForm.bio" rows="4" class="input resize-y" maxlength="800" placeholder="A short introduction for voters." />
            </div>
          </div>
        </div>
        <p v-if="modalError" class="field-error">{{ modalError }}</p>
      </div>
      <template #footer>
        <button class="btn-primary" type="button" :disabled="modalSaving || uploadingImage" @click="saveContestant">{{ modalSaving ? 'Saving…' : editingContestant ? 'Save changes' : 'Add candidate' }}</button>
        <button class="btn-secondary" type="button" @click="contestantOpen = false">Cancel</button>
      </template>
    </UiModal>
  </div>
</template>

<script setup lang="ts">
import { Activity, Copy, ExternalLink, Pencil, Plus, Trash2, Upload, UserRound, Vote, X } from 'lucide-vue-next';
import { toast } from 'vue-sonner';

definePageMeta({ layout: 'admin' });
const route = useRoute();
const campaignId = String(route.params.id);
const { confirmAction } = useConfirm();

const data = ref<any>(null);
const campaign = computed(() => data.value?.campaign);
const categories = computed<any[]>(() => data.value?.categories || []);
const contestantCount = computed(() => categories.value.reduce((sum, c) => sum + c.contestants.length, 0));
const loading = ref(true);
const loadError = ref('');
const saving = ref(false);
const saveError = ref('');
const flash = ref('');
const publicUrl = ref('');
const savingList = ref(false);
const allowlistInput = ref('');
const allowlistEmails = ref<string[]>([]);
const allowlistInvalid = ref<string[]>([]);
const allowlistMode = ref<'append' | 'replace'>('append');
const modalError = ref('');
const modalSaving = ref(false);

const form = reactive({ title: '', description: '', coverImageUrl: '', opensAt: '', closesAt: '', publicResults: true, allowlistEnabled: false, status: 'DRAFT' });
const categoryOpen = ref(false);
const categoryForm = reactive({ title: '', description: '' });
const contestantOpen = ref(false);
const editingContestant = ref<any>(null);
const activeCategoryId = ref('');
const contestantForm = reactive({ name: '', imageUrl: '', bio: '', tagline: '', department: '', level: '', socialHandle: '' });
const imageInput = ref<HTMLInputElement | null>(null);
const uploadingImage = ref(false);

function statusLabel(status: string) {
  return ({ DRAFT: 'Draft', LIVE: 'Live', CLOSED: 'Closed', FINALISED: 'Finalised' } as Record<string, string>)[status] || status;
}
function statusClass(status: string) {
  return status === 'LIVE'
    ? 'bg-forest/10 text-forest'
    : status === 'FINALISED'
      ? 'bg-ink text-paper'
      : status === 'CLOSED'
        ? 'bg-amber-100 text-amber-700'
        : 'bg-paper text-muted border border-line';
}

function toLocalInput(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

function hydrate() {
  if (!campaign.value) return;
  form.title = campaign.value.title || '';
  form.description = campaign.value.description || '';
  form.coverImageUrl = campaign.value.coverImageUrl || '';
  form.opensAt = toLocalInput(campaign.value.opensAt);
  form.closesAt = toLocalInput(campaign.value.closesAt);
  form.publicResults = campaign.value.publicResults !== false;
  form.allowlistEnabled = campaign.value.allowlistEnabled === true;
  form.status = campaign.value.status || 'DRAFT';
}

async function load() {
  loading.value = true;
  loadError.value = '';
  try {
    const [payload, profile] = await Promise.all([
      apiRequest<any>(`/voting/admin/campaigns/${campaignId}`),
      apiRequest<any>('/auth/me').catch(() => null),
    ]);
    data.value = payload;
    hydrate();
    const tenantSlug = profile?.tenant?.slug || '';
    publicUrl.value = `${appOrigin('public')}/vote/${tenantSlug}/${payload.campaign.slug}`;
  } catch (err: any) {
    loadError.value = errorMessage(err);
  } finally {
    loading.value = false;
  }
}

async function saveSettings() {
  saveError.value = '';
  saving.value = true;
  try {
    await apiRequest(`/voting/admin/campaigns/${campaignId}`, {
      method: 'PATCH',
      body: {
        title: form.title,
        description: form.description,
        coverImageUrl: form.coverImageUrl,
        opensAt: form.opensAt ? new Date(form.opensAt).toISOString() : null,
        closesAt: form.closesAt ? new Date(form.closesAt).toISOString() : null,
        publicResults: form.publicResults,
        allowlistEnabled: form.allowlistEnabled,
        status: form.status,
      },
    });
    flash.value = 'Campaign settings saved.';
    setTimeout(() => (flash.value = ''), 3000);
    await load();
  } catch (err: any) {
    saveError.value = errorMessage(err);
  } finally {
    saving.value = false;
  }
}

function openCategoryModal() {
  modalError.value = '';
  categoryForm.title = '';
  categoryForm.description = '';
  categoryOpen.value = true;
}

async function saveCategory() {
  modalError.value = '';
  if (!categoryForm.title.trim()) return (modalError.value = 'Category title is required');
  modalSaving.value = true;
  try {
    await apiRequest(`/voting/admin/campaigns/${campaignId}/categories`, { method: 'POST', body: categoryForm });
    categoryOpen.value = false;
    await load();
  } catch (err: any) {
    modalError.value = errorMessage(err);
  } finally {
    modalSaving.value = false;
  }
}

async function deleteCategory(category: any) {
  const confirmed = await confirmAction({
    title: 'Delete category?',
    message: `Delete the “${category.title}” category from this ballot?`,
    detail: category.contestants.length
      ? `This category still has ${category.contestants.length} candidate${category.contestants.length === 1 ? '' : 's'}. Remove them first before deleting the category.`
      : 'The category and its empty ballot will be removed. This cannot be undone.',
    confirmLabel: 'Delete category',
  });
  if (!confirmed) return;
  try {
    await apiRequest(`/voting/admin/campaigns/${campaignId}/categories/${category.id}`, { method: 'DELETE' });
    await load();
  } catch (err: any) {
    toast.error(errorMessage(err));
  }
}

function openContestantModal(category: any, contestant?: any) {
  modalError.value = '';
  activeCategoryId.value = category.id;
  editingContestant.value = contestant || null;
  contestantForm.name = contestant?.name || '';
  contestantForm.imageUrl = contestant?.imageUrl || '';
  contestantForm.bio = contestant?.bio || '';
  contestantForm.tagline = contestant?.tagline || '';
  contestantForm.department = contestant?.department || '';
  contestantForm.level = contestant?.level || '';
  contestantForm.socialHandle = contestant?.socialHandle || '';
  contestantOpen.value = true;
}

async function uploadCandidateImage(event: Event) {
  modalError.value = '';
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    modalError.value = 'Upload a PNG, JPG or WEBP image.';
    input.value = '';
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    modalError.value = 'Image must be smaller than 10MB.';
    input.value = '';
    return;
  }
  uploadingImage.value = true;
  try {
    const form = new FormData();
    form.append('image', file);
    const result = await apiRequest<any>('/voting/admin/upload-image', { method: 'POST', body: form });
    if (!result?.url) throw new Error('No image URL returned');
    contestantForm.imageUrl = result.url;
  } catch (err: any) {
    modalError.value = errorMessage(err, 'Could not upload that image.');
  } finally {
    uploadingImage.value = false;
    input.value = '';
  }
}

async function saveContestant() {
  modalError.value = '';
  if (!contestantForm.name.trim()) return (modalError.value = 'Candidate name is required');
  modalSaving.value = true;
  try {
    if (editingContestant.value) {
      await apiRequest(`/voting/admin/campaigns/${campaignId}/contestants/${editingContestant.value.id}`, { method: 'PATCH', body: contestantForm });
    } else {
      await apiRequest(`/voting/admin/campaigns/${campaignId}/contestants`, {
        method: 'POST',
        body: { ...contestantForm, categoryId: activeCategoryId.value },
      });
    }
    contestantOpen.value = false;
    await load();
  } catch (err: any) {
    modalError.value = errorMessage(err);
  } finally {
    modalSaving.value = false;
  }
}

async function deleteContestant(category: any, contestant: any) {
  const confirmed = await confirmAction({
    title: 'Delete candidate?',
    message: `Delete ${contestant.name} from the “${category.title}” ballot?`,
    detail: contestant.voteCount > 0
      ? `This candidate already has ${contestant.voteCount} vote${contestant.voteCount === 1 ? '' : 's'}. Candidates with votes cannot be deleted — disqualify them instead.`
      : 'The candidate profile and photo will be removed. This cannot be undone.',
    confirmLabel: 'Delete candidate',
  });
  if (!confirmed) return;
  try {
    await apiRequest(`/voting/admin/campaigns/${campaignId}/contestants/${contestant.id}`, { method: 'DELETE' });
    await load();
  } catch (err: any) {
    toast.error(errorMessage(err));
  }
}

function normalizeAllowlistEmail(raw: string) {
  const clean = String(raw || '').trim().replace(/^mailto:/i, '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return '';
  const [local, domain] = clean.toLowerCase().split('@');
  if (!local || !domain) return '';
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return `${local.split('+')[0].replace(/\./g, '')}@gmail.com`;
  }
  return `${local.split('+')[0]}@${domain}`;
}

function commitAllowlist(raw = allowlistInput.value) {
  const tokens = String(raw || '').split(/[\s,;]+/).map((value) => value.trim()).filter(Boolean);
  const existingKeys = new Set(allowlistEmails.value.map(normalizeAllowlistEmail));
  const invalidKeys = new Set(allowlistInvalid.value);
  for (const token of tokens) {
    const clean = token.replace(/^mailto:/i, '');
    const key = normalizeAllowlistEmail(clean);
    if (!key) {
      if (!invalidKeys.has(clean)) {
        allowlistInvalid.value.push(clean);
        invalidKeys.add(clean);
      }
      continue;
    }
    if (existingKeys.has(key)) continue;
    allowlistEmails.value.push(clean.toLowerCase());
    existingKeys.add(key);
  }
  allowlistInput.value = '';
}

function onAllowlistKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ',' || event.key === ';') {
    event.preventDefault();
    commitAllowlist();
  } else if (event.key === 'Backspace' && !allowlistInput.value && allowlistEmails.value.length) {
    allowlistEmails.value.pop();
  }
}

function onAllowlistPaste(event: ClipboardEvent) {
  const pasted = event.clipboardData?.getData('text') || '';
  if (!pasted) return;
  event.preventDefault();
  commitAllowlist(`${allowlistInput.value} ${pasted}`);
}

function removeAllowlistEmail(email: string) {
  allowlistEmails.value = allowlistEmails.value.filter((entry) => entry !== email);
}

async function saveAllowlist() {
  if (allowlistInvalid.value.length) {
    toast.error('Fix or clear the invalid email entries first.');
    return;
  }
  if (allowlistMode.value === 'replace' && (campaign.value?.allowlistCount || 0) > 0) {
    const confirmed = await confirmAction({
      title: 'Replace the allowlist?',
      message: `Replace all ${campaign.value.allowlistCount} existing approved emails?`,
      detail: `The current list will be removed and replaced with the ${allowlistEmails.value.length} new email${allowlistEmails.value.length === 1 ? '' : 's'} you entered.`,
      confirmLabel: 'Replace allowlist',
    });
    if (!confirmed) return;
  }
  savingList.value = true;
  try {
    const result = await apiRequest<any>(`/voting/admin/campaigns/${campaignId}/allowlist`, {
      method: 'POST',
      body: { emails: allowlistEmails.value, mode: allowlistMode.value },
    });
    const added = result?.added ?? allowlistEmails.value.length;
    toast.success(allowlistMode.value === 'replace' ? 'Allowlist replaced.' : `${added} email${added === 1 ? '' : 's'} added to allowlist.`);
    allowlistEmails.value = [];
    allowlistInvalid.value = [];
    allowlistInput.value = '';
    allowlistMode.value = 'append';
    await load();
  } catch (err: any) {
    toast.error(errorMessage(err));
  } finally {
    savingList.value = false;
  }
}

function sorted(category: any) {
  return [...(category.contestants || [])].sort((a: any, b: any) => (b.voteCount || 0) - (a.voteCount || 0));
}

function barWidth(category: any, contestant: any) {
  const max = Math.max(1, ...(category.contestants || []).map((c: any) => c.voteCount || 0));
  return Math.round(((contestant.voteCount || 0) / max) * 100);
}

async function deleteCampaign() {
  const categoriesCount = categories.value.length;
  const candidatesCount = contestantCount.value;
  const confirmed = await confirmAction({
    title: 'Delete voting campaign?',
    message: `Delete the “${campaign.value?.title || 'voting'}” campaign?`,
    detail: `This permanently removes the campaign, its ${categoriesCount} categor${categoriesCount === 1 ? 'y' : 'ies'}, ${candidatesCount} candidate${candidatesCount === 1 ? '' : 's'} and all vote history. The public page will stop working immediately. This cannot be undone.`,
    confirmLabel: 'Delete campaign',
  });
  if (!confirmed) return;
  try {
    await apiRequest(`/voting/admin/campaigns/${campaignId}`, { method: 'DELETE' });
    toast.success('Voting campaign deleted.');
    await navigateTo('/admin/voting');
  } catch (err: any) {
    toast.error(errorMessage(err));
  }
}

function guardPublic(event: MouseEvent) {
  if (campaign.value?.status === 'DRAFT') {
    event.preventDefault();
    toast.error('Set this campaign to Live and save before opening the public page.');
  }
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(publicUrl.value);
    toast.success('Public voting link copied.');
  } catch {
    toast.error('Could not copy the link.');
  }
}

onMounted(load);
</script>
