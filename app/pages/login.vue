<script setup lang="ts">
definePageMeta({ layout: 'auth' })
useHead({ title: 'Connexion' })

const route = useRoute()
const hasError = computed(() => route.query.error === 'oauth')
</script>

<template>
  <div class="login">
    <div class="brand">lazyallure</div>
    <p class="tagline">Suivi sportif sur ta donnée Strava — sans bullshit.</p>

    <a class="connect" href="/auth/callback">
      Se connecter avec Strava
    </a>

    <p v-if="hasError" class="error">
      Erreur de connexion Strava. Réessaie.
    </p>
  </div>
</template>

<style lang="scss" scoped>
.login {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: $space-3;
  padding: $space-8;
  background: $color-surface;
  border: 1px solid $color-border;
  border-radius: $radius-lg;
  min-width: 360px;
}

.brand {
  font-size: $fs-3xl;
  font-weight: $fw-bold;
  color: $color-primary;
  letter-spacing: -0.02em;
}

.tagline {
  color: $color-text-muted;
  margin: 0 0 $space-4 0;
  text-align: center;
}

.connect {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: $space-3 $space-6;
  background: $color-primary;
  color: white;
  border-radius: $radius-md;
  font-weight: $fw-semibold;

  &:hover {
    background: $color-primary-hover;
    color: white;
  }
}

.error {
  color: $color-danger;
  margin: $space-2 0 0 0;
  font-size: $fs-sm;
}
</style>
