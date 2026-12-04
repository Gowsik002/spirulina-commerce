<script setup lang="ts">
import { computed } from 'vue'
import { statusTone } from '../lib/api'

const props = defineProps<{
  label: string
  status: string
  timestamp?: string | null
  compact?: boolean
}>()

const tone = computed(() => statusTone(props.status))
</script>

<template>
  <div class="stamp" :class="[`stamp--${tone}`, { 'stamp--compact': compact }]">
    <p class="stamp-label">{{ label }}</p>
    <p class="stamp-value">{{ status.replaceAll('_', ' ').toLowerCase() }}</p>
    <p v-if="timestamp" class="stamp-time">{{ timestamp }}</p>
  </div>
</template>

<style scoped>
.stamp {
  display: grid;
  gap: 0.15rem;
  padding: 0.7rem 0.9rem;
  border: 1px solid var(--line);
  border-left: 3px solid var(--moss);
  background: var(--paper);
}

.stamp-label {
  color: var(--moss);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.stamp-value {
  font-size: var(--step-0);
  font-weight: 700;
  text-transform: capitalize;
}

.stamp-time {
  color: var(--moss);
  font-size: var(--step--1);
}

.stamp--success {
  border-left-color: var(--success);
}

.stamp--warning {
  border-left-color: var(--warning);
}

.stamp--danger {
  border-left-color: var(--danger);
}

.stamp--compact {
  padding: 0.4rem 0.6rem;
  border-left-width: 2px;
}
</style>
