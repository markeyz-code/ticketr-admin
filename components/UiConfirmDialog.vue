<template>
  <UiModal :open="open" :title="title" :description="message" eyebrow="Please confirm" size="sm" @close="$emit('cancel')">
    <div v-if="detail" class="rounded-xl border border-coral/25 bg-coral/5 p-3 text-[12px] leading-relaxed text-ink">
      {{ detail }}
    </div>
    <div v-else class="text-[12.5px] text-muted">This action cannot be undone.</div>
    <template #footer>
      <button :class="tone === 'danger' ? 'btn-danger' : 'btn-primary'" type="button" @click="$emit('confirm')">
        {{ confirmLabel }}
      </button>
      <button class="btn-secondary" type="button" @click="$emit('cancel')">{{ cancelLabel }}</button>
    </template>
  </UiModal>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    message?: string;
    detail?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    tone?: 'danger' | 'primary';
  }>(),
  {
    message: '',
    detail: '',
    confirmLabel: 'Delete',
    cancelLabel: 'Cancel',
    tone: 'danger',
  },
);

defineEmits<{ confirm: []; cancel: [] }>();
</script>
