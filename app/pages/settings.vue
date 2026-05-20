<script setup lang="ts">
interface SettingsResponse {
  user: {
    id: string
    stravaAthleteId: number
    firstname: string | null
    lastname: string | null
    username: string | null
    profilePicture: string | null
    createdAt: string
  }
  stats: {
    totalActivities: number
    lastActivityDate: string | null
  }
  backfill: {
    done: boolean
    status: 'idle' | 'running' | 'error'
    error: string | null
  }
}

useHead({ title: 'Paramètres' })

const { data, refresh } = await useFetch<SettingsResponse>('/api/settings')
const { clear } = useUserSession()

const isBackfillRunning = computed(() => data.value?.backfill.status === 'running')

async function relaunchBackfill() {
  await $fetch('/api/backfill', { method: 'POST' })
  await refresh()
}

async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/login')
}
</script>

<template>
  <div v-if="data" class="settings">
    <header>
      <h1>Paramètres</h1>
    </header>

    <section class="card">
      <h2>Compte Strava</h2>
      <div class="account">
        <img v-if="data.user.profilePicture" :src="data.user.profilePicture" alt="" class="avatar" />
        <div class="identity">
          <div class="name">{{ data.user.firstname }} {{ data.user.lastname }}</div>
          <div class="muted">
            <span v-if="data.user.username">@{{ data.user.username }} · </span>
            Athlete ID : {{ data.user.stravaAthleteId }}
          </div>
          <div class="muted small">
            Connecté depuis le {{ formatDate(data.user.createdAt) }}
          </div>
        </div>
      </div>
      <div class="actions">
        <button class="secondary" @click="logout">Déconnexion</button>
      </div>
    </section>

    <section class="card">
      <h2>Synchronisation</h2>
      <dl class="kv">
        <div>
          <dt>Activités en base</dt>
          <dd>{{ data.stats.totalActivities }}</dd>
        </div>
        <div>
          <dt>Dernière activité</dt>
          <dd>{{ formatDate(data.stats.lastActivityDate) }}</dd>
        </div>
        <div>
          <dt>Backfill</dt>
          <dd>
            <span v-if="data.backfill.done && data.backfill.status === 'idle'" class="status ok">Terminé</span>
            <span v-else-if="data.backfill.status === 'running'" class="status running">En cours</span>
            <span v-else-if="data.backfill.status === 'error'" class="status error">Erreur</span>
            <span v-else class="status idle">Pas démarré</span>
          </dd>
        </div>
      </dl>

      <p v-if="data.backfill.error" class="error-msg">{{ data.backfill.error }}</p>

      <div class="actions">
        <button class="primary" :disabled="isBackfillRunning" @click="relaunchBackfill">
          {{ data.backfill.done ? 'Relancer une synchro complète' : 'Lancer le backfill' }}
        </button>
      </div>
    </section>

    <section class="card placeholder">
      <h2>Webhook Strava</h2>
      <p class="muted">
        L'inscription du webhook côté Strava se fait manuellement (POST sur
        <code>/api/v3/push_subscriptions</code> avec ton CLIENT_ID + verify_token).
        Statut du webhook à brancher.
      </p>
    </section>
  </div>
</template>

<style lang="scss" scoped>
.settings {
  display: flex;
  flex-direction: column;
  gap: $space-5;
  max-width: 760px;
}

header h1 { margin-bottom: $space-1; }
.muted { color: $color-text-muted; }
.muted.small { font-size: $fs-xs; }

.card h2 { margin-bottom: $space-3; }

.account {
  display: flex;
  align-items: center;
  gap: $space-4;
}

.avatar {
  width: 64px;
  height: 64px;
  border-radius: $radius-pill;
  object-fit: cover;
  border: 1px solid $color-border;
}

.identity {
  display: flex;
  flex-direction: column;
  gap: $space-1;
}

.name {
  font-size: $fs-lg;
  font-weight: $fw-semibold;
}

.kv {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  margin: 0 0 $space-4 0;

  > div {
    display: flex;
    align-items: baseline;
    gap: $space-4;
  }

  dt {
    font-size: $fs-xs;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: $color-text-muted;
    min-width: 160px;
  }

  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
}

.status {
  display: inline-block;
  padding: 2px $space-2;
  border-radius: $radius-pill;
  font-size: $fs-xs;
  font-weight: $fw-semibold;
  text-transform: uppercase;
  letter-spacing: 0.04em;

  &.ok { background: $color-accent; color: #0a0a0a; }
  &.running { background: $color-warn; color: #0a0a0a; }
  &.error { background: $color-danger; color: white; }
  &.idle { background: $color-surface-alt; color: $color-text-muted; }
}

.error-msg {
  color: $color-danger;
  font-size: $fs-sm;
  margin: 0 0 $space-3 0;
  line-height: $lh-normal;
}

.actions {
  display: flex;
  gap: $space-2;
  margin-top: $space-3;
}

.primary {
  padding: $space-2 $space-5;
  background: $color-primary;
  color: white;
  border-radius: $radius-md;
  font-weight: $fw-semibold;

  &:hover:not(:disabled) { background: $color-primary-hover; }
  &:disabled { opacity: 0.5; cursor: not-allowed; }
}

.secondary {
  padding: $space-2 $space-5;
  background: $color-surface-alt;
  color: $color-text;
  border: 1px solid $color-border;
  border-radius: $radius-md;
  font-weight: $fw-medium;

  &:hover { border-color: $color-danger; color: $color-danger; }
}

.placeholder {
  border-style: dashed;
}

code {
  font-family: $font-mono;
  font-size: 0.9em;
  background: $color-surface-alt;
  padding: 1px 4px;
  border-radius: $radius-sm;
}
</style>
