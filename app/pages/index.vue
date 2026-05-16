<script setup lang="ts">
interface MeResponse {
  id: string
  firstname: string | null
  lastname: string | null
  backfillDone: boolean
  backfillStatus: 'idle' | 'running' | 'error'
  backfillError: string | null
}

const { data: me, refresh } = await useFetch<MeResponse>('/api/auth/me')

const needsBackfill = computed(() => me.value && !me.value.backfillDone)
const isRunning = computed(() => me.value?.backfillStatus === 'running')
const hasError = computed(() => me.value?.backfillStatus === 'error')

let pollTimer: ReturnType<typeof setInterval> | null = null

function startPolling() {
  if (pollTimer) return
  pollTimer = setInterval(async () => {
    await refresh()
    if (!isRunning.value) stopPolling()
  }, 3000)
}

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

async function startBackfill() {
  await $fetch('/api/backfill', { method: 'POST' })
  await refresh()
  startPolling()
}

onMounted(() => {
  if (isRunning.value) startPolling()
})

onBeforeUnmount(stopPolling)
</script>

<template>
  <div class="dashboard">
    <header>
      <h1>Dashboard</h1>
      <p v-if="me" class="muted">
        Connecté en tant que {{ me.firstname }} {{ me.lastname }}
      </p>
    </header>

    <section v-if="needsBackfill" class="card banner">
      <template v-if="isRunning">
        <h2>Backfill en cours…</h2>
        <p class="muted">
          Strava limite à 1 appel par seconde — il faut environ 8 minutes pour
          ~465 activités. Tu peux fermer cette page, le job continue côté serveur.
        </p>
        <div class="spinner" />
      </template>

      <template v-else-if="hasError">
        <h2>Backfill interrompu</h2>
        <p class="error-msg">{{ me?.backfillError || 'Erreur inconnue. Regarde les logs serveur.' }}</p>
        <button class="primary" @click="startBackfill">Réessayer</button>
      </template>

      <template v-else>
        <h2>Importer ton historique Strava</h2>
        <p class="muted">
          Tu n'as pas encore lancé le backfill. Strava limite à 1 appel par seconde
          — compte environ 8 minutes pour ~465 activités.
        </p>
        <button class="primary" @click="startBackfill">Lancer le backfill</button>
      </template>
    </section>

    <section v-else class="card">
      <h2>Historique synchronisé</h2>
      <p class="muted">
        Backfill terminé. Reste à brancher les stats globales, la forme du jour
        et les PRs.
      </p>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.dashboard {
  display: flex;
  flex-direction: column;
  gap: $space-5;
  max-width: 960px;
}

header h1 { margin-bottom: $space-1; }

.muted { color: $color-text-muted; margin: 0; }

.card h2 { margin-bottom: $space-2; }

.banner {
  display: flex;
  flex-direction: column;
  gap: $space-3;
  align-items: flex-start;
}

.primary {
  padding: $space-2 $space-5;
  background: $color-primary;
  color: white;
  border-radius: $radius-md;
  font-weight: $fw-semibold;

  &:hover { background: $color-primary-hover; }
}

.spinner {
  width: 20px;
  height: 20px;
  border: 2px solid $color-border;
  border-top-color: $color-primary;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.error-msg {
  color: $color-danger;
  margin: 0;
  font-size: $fs-sm;
  line-height: $lh-normal;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
