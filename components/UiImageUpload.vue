<template>
  <div class="space-y-2">
    <label v-if="label" class="label">{{ label }}</label>
    <div class="rounded-xl border border-dashed border-line bg-paper overflow-hidden aspect-[16/7] flex items-center justify-center">
      <img v-if="modelValue" :src="modelValue" alt="Uploaded image preview" class="w-full h-full object-cover" />
      <div v-else class="text-center px-4">
        <ImagePlus class="w-7 h-7 text-ink/20 mx-auto" />
        <p class="text-[11px] text-muted mt-2">No image yet</p>
      </div>
    </div>
    <input ref="fileInput" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" @change="upload" />
    <div class="flex flex-wrap gap-2">
      <button class="btn-secondary btn-sm" type="button" :disabled="uploading" @click="fileInput?.click()">
        <LoaderCircle v-if="uploading" class="w-3.5 h-3.5 animate-spin" />
        <Upload v-else class="w-3.5 h-3.5" />
        {{ uploading ? 'Uploading…' : modelValue ? 'Replace image' : 'Upload image' }}
      </button>
      <button v-if="modelValue" class="btn-ghost btn-sm text-coral" type="button" :disabled="uploading" @click="$emit('update:modelValue', '')">
        <Trash2 class="w-3.5 h-3.5" /> Remove
      </button>
    </div>
    <p v-if="error" class="field-error">{{ error }}</p>
    <p v-else-if="hint" class="text-[10.5px] text-muted">{{ hint }}</p>
  </div>
</template>

<script setup lang="ts">
import { ImagePlus, LoaderCircle, Trash2, Upload } from 'lucide-vue-next';

const props = withDefaults(
  defineProps<{
    modelValue: string;
    label?: string;
    hint?: string;
    endpoint?: string;
  }>(),
  {
    label: 'Cover image',
    hint: 'PNG, JPG or WEBP · max 10MB',
    endpoint: '/voting/admin/upload-image',
  },
);
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();

const fileInput = ref<HTMLInputElement | null>(null);
const uploading = ref(false);
const error = ref('');

async function upload(event: Event) {
  error.value = '';
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    error.value = 'Upload a PNG, JPG or WEBP image.';
    input.value = '';
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    error.value = 'Image must be smaller than 10MB.';
    input.value = '';
    return;
  }
  uploading.value = true;
  try {
    const form = new FormData();
    form.append('image', file);
    const result = await apiRequest<any>(props.endpoint, { method: 'POST', body: form });
    if (!result?.url) throw new Error('No image URL returned');
    emit('update:modelValue', result.url);
  } catch (err: any) {
    error.value = errorMessage(err, 'Could not upload that image.');
  } finally {
    uploading.value = false;
    input.value = '';
  }
}
</script>
