<template>
  <div class="space-y-5">
    <section class="surface p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div>
        <div class="flex items-center gap-2">
          <span class="w-9 h-9 rounded-xl bg-ink text-lime flex items-center justify-center"><Vote class="w-4 h-4" /></span>
          <div>
            <p class="text-[10px] font-bold uppercase tracking-[0.16em] text-forest">Audience choice</p>
            <h2 class="font-display text-2xl font-semibold text-ink leading-tight">Voting campaigns</h2>
          </div>
        </div>
        <p class="text-[12.5px] text-muted mt-2 max-w-xl">Run verified audience voting for awards, pageants, campus elections and live shows — tied to your Ticketr events.</p>
      </div>
      <button class="btn-primary btn-sm" type="button" @click="createOpen = true"><Plus class="w-4 h-4" /> New voting campaign</button>
    </section>

    <div v-if="loading" class="surface p-5 space-y-3">
      <div v-for="n in 4" :key="n" class="skeleton h-12" />
    </div>

    <section v-else-if="!campaigns.length" class="surface p-10 text-center">
      <Vote class="w-9 h-9 text-muted mx-auto" />
      <h3 class="font-display text-xl font-semibold text-ink mt-3">No voting campaigns yet</h3>
      <p class="text-sm text-muted mt-1 max-w-md mx-auto">Attach a voting campaign to an event, add categories and candidates, then share the public ballot.</p>
      <button class="btn-primary btn-sm mt-5" type="button" @click="createOpen = true"><Plus class="w-4 h-4" /> Create your first ballot</button>
    </section>

    <section v-else class="table-wrap">
      <table class="table min-w-[880px]">
        <thead>
          <tr>
            <th>Campaign</th>
            <th>Status</th>
            <th class="text-right">Votes</th>
            <th class="text-right">Categories</th>
            <th class="text-right">Candidates</th>
            <th class="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="campaign in campaigns" :key="campaign.id">
            <td class="max-w-[320px]">
              <p class="font-semibold text-ink truncate">{{ campaign.title }}</p>
              <p class="text-[11px] text-muted truncate">{{ campaign.event?.title || 'Event' }} · {{ formatDate(campaign.event?.startDate, { day: 'numeric', month: 'short', year: 'numeric' }) }}</p>
            </td>
            <td>
              <div class="flex flex-col items-start gap-1">
                <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.1em]" :class="statusClass(campaign.status)">
                  <span class="w-1.5 h-1.5 rounded-full bg-current" />{{ statusLabel(campaign.status) }}
                </span>
                <span class="text-[9.5px] font-bold uppercase tracking-[0.08em] text-muted">{{ campaign.mode === 'FREE' ? 'Free voting' : 'Paid voting' }}</span>
              </div>
            </td>
            <td class="text-right"><span class="num text-[13px] font-semibold text-ink">{{ campaign.totalVotes }}</span></td>
            <td class="text-right"><span class="num text-[13px] text-ink">{{ campaign.categories }}</span></td>
            <td class="text-right"><span class="num text-[13px] text-ink">{{ campaign.contestants }}</span></td>
            <td>
              <div class="flex justify-end items-center gap-1">
                <NuxtLink :to="`/admin/voting/${campaign.id}`" class="btn-primary btn-xs">Manage</NuxtLink>
                <a :href="publicUrl(campaign)" target="_blank" rel="noopener" class="btn-secondary btn-xs" @click="guardPublic($event, campaign)"><ExternalLink class="w-3 h-3" /> Public page</a>
                <button class="btn-ghost btn-xs" type="button" @click="copyLink(campaign)"><Copy class="w-3 h-3" /> Copy</button>
                <button class="btn-ghost btn-xs text-coral" type="button" @click="deleteCampaign(campaign)"><Trash2 class="w-3 h-3" /> Delete</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <UiModal :open="createOpen" title="New voting campaign" eyebrow="Audience choice" size="md" @close="createOpen = false">
      <div class="space-y-3">
        <div>
          <label class="label">Event</label>
          <UiSelect v-model="form.eventId" class="input !py-2.5">
            <option value="">Choose an event</option>
            <option v-for="event in events" :key="event._id" :value="event._id">{{ event.title }}</option>
          </UiSelect>
        </div>
        <div>
          <label class="label">Campaign title</label>
          <input v-model.trim="form.title" type="text" class="input" placeholder="Campus Choice Awards 2026" />
        </div>
        <div>
          <label class="label">Short description</label>
          <textarea v-model.trim="form.description" rows="3" class="input resize-y" placeholder="Vote for the people who made the year unforgettable." />
        </div>
        <UiImageUpload v-model="form.coverImageUrl" label="Cover image" hint="Optional. PNG, JPG or WEBP · max 10MB." />
        <label class="flex items-start gap-2.5 text-[12.5px] text-ink cursor-pointer">
          <input v-model="form.publicResults" type="checkbox" class="mt-0.5 w-4 h-4 rounded border-line text-forest focus:ring-forest" />
          <span>Show live results to voters<span class="block text-[11px] text-muted">Turn off for a reveal-night result.</span></span>
        </label>
        <p v-if="createError" class="field-error">{{ createError }}</p>
      </div>
      <template #footer>
        <button class="btn-primary" type="button" :disabled="creating" @click="createCampaign">{{ creating ? 'Creating…' : 'Create campaign' }}</button>
        <button class="btn-secondary" type="button" @click="createOpen = false">Cancel</button>
      </template>
    </UiModal>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'admin' });

import { Copy, ExternalLink, Plus, Trash2, Vote } from 'lucide-vue-next';
import { toast } from 'vue-sonner';

const config = useRuntimeConfig();
const campaigns = ref<any[]>([]);
const events = ref<any[]>([]);
const member = ref<any>(null);
const loading = ref(true);
const createOpen = ref(false);
const creating = ref(false);
const createError = ref('');
const form = reactive({ eventId: '', title: '', description: '', coverImageUrl: '', publicResults: true });
const { confirmAction } = useConfirm();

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

function publicUrl(campaign: any) {
  const base = appOrigin('public');
  return `${base}/vote/${member.value?.tenant?.slug || ''}/${campaign.slug}`;
}

async function load() {
  loading.value = true;
  try {
    const [list, eventResult, profile] = await Promise.all([
      apiRequest<any[]>('/voting/admin/campaigns'),
      apiRequest<any>('/events/tenant?limit=100'),
      apiRequest<any>('/auth/me'),
    ]);
    campaigns.value = Array.isArray(list) ? list : [];
    events.value = eventResult?.data || eventResult?.events || [];
    member.value = profile;
  } catch (err: any) {
    toast.error(errorMessage(err));
  } finally {
    loading.value = false;
  }
}

async function createCampaign() {
  createError.value = '';
  if (!form.eventId || !form.title.trim()) {
    createError.value = 'Choose an event and give the campaign a title.';
    return;
  }
  creating.value = true;
  try {
    const result = await apiRequest<any>('/voting/admin/campaigns', { method: 'POST', body: form });
    createOpen.value = false;
    await navigateTo(`/admin/voting/${result.id}`);
  } catch (err: any) {
    createError.value = errorMessage(err);
  } finally {
    creating.value = false;
  }
}

function guardPublic(event: MouseEvent, campaign: any) {
  if (campaign.status === 'DRAFT') {
    event.preventDefault();
    toast.error('This campaign is still a draft. Set its status to Live and save first.');
  }
}

async function deleteCampaign(campaign: any) {
  const confirmed = await confirmAction({
    title: 'Delete voting campaign?',
    message: `Delete “${campaign.title}”?`,
    detail: `This permanently removes the campaign, its ${campaign.categories} categor${campaign.categories === 1 ? 'y' : 'ies'}, ${campaign.contestants} candidate${campaign.contestants === 1 ? '' : 's'} and ${campaign.totalVotes} vote${campaign.totalVotes === 1 ? '' : 's'}. This cannot be undone.`,
    confirmLabel: 'Delete campaign',
  });
  if (!confirmed) return;
  try {
    await apiRequest(`/voting/admin/campaigns/${campaign.id}`, { method: 'DELETE' });
    toast.success('Voting campaign deleted.');
    await load();
  } catch (err: any) {
    toast.error(errorMessage(err));
  }
}

async function copyLink(campaign: any) {
  try {
    await navigator.clipboard.writeText(publicUrl(campaign));
    toast.success('Public voting link copied.');
  } catch {
    toast.error('Could not copy the link.');
  }
}

onMounted(load);
</script>
