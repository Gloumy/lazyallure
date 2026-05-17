<script setup lang="ts">
const { user, clear } = useUserSession()

async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/login')
}
</script>

<template>
  <div class="shell">
    <aside class="sidebar">
      <div class="brand">lazyallure</div>

      <nav class="nav">
        <NuxtLink to="/">Dashboard</NuxtLink>
        <NuxtLink to="/activities">Activités</NuxtLink>
        <NuxtLink to="/records">Records</NuxtLink>
        <NuxtLink to="/segments">Segments</NuxtLink>
        <NuxtLink to="/load">Charge</NuxtLink>
        <NuxtLink to="/heatmap">Heatmap</NuxtLink>
        <NuxtLink to="/settings">Paramètres</NuxtLink>
      </nav>

      <div v-if="user" class="footer">
        <div class="user">
          <img v-if="user.profilePicture" :src="user.profilePicture" alt="" />
          <span>{{ user.firstname }} {{ user.lastname }}</span>
        </div>
        <button class="logout" @click="logout">Déconnexion</button>
      </div>
    </aside>

    <main class="content">
      <slot />
    </main>
  </div>
</template>

<style lang="scss" scoped>
.shell {
  display: flex;
  height: 100vh;
  overflow: hidden;
}

.sidebar {
  width: $sidebar-width;
  flex-shrink: 0;
  background: $color-surface;
  border-right: 1px solid $color-border;
  padding: $space-5;
  display: flex;
  flex-direction: column;
  gap: $space-5;
  overflow-y: auto; // safety net if the nav grows beyond viewport on tiny screens
}

.brand {
  font-size: $fs-xl;
  font-weight: $fw-bold;
  color: $color-primary;
  letter-spacing: -0.02em;
}

.nav {
  display: flex;
  flex-direction: column;
  gap: $space-1;
  flex: 1;

  a {
    padding: $space-2 $space-3;
    border-radius: $radius-sm;
    color: $color-text-muted;
    font-weight: $fw-medium;
    transition: background 120ms ease, color 120ms ease;

    &:hover {
      background: $color-surface-alt;
      color: $color-text;
    }

    &.router-link-exact-active {
      background: $color-primary;
      color: white;
    }
  }
}

.footer {
  display: flex;
  flex-direction: column;
  gap: $space-2;
  padding-top: $space-4;
  border-top: 1px solid $color-border;
}

.user {
  display: flex;
  align-items: center;
  gap: $space-2;
  font-size: $fs-sm;
  color: $color-text;

  img {
    width: 28px;
    height: 28px;
    border-radius: $radius-pill;
    object-fit: cover;
  }
}

.logout {
  padding: $space-2 $space-3;
  border-radius: $radius-sm;
  text-align: left;
  color: $color-text-muted;
  font-size: $fs-sm;

  &:hover {
    background: $color-surface-alt;
    color: $color-text;
  }
}

.content {
  flex: 1;
  min-width: 0; // allow flex item to shrink so wide tables/charts don't blow out
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  // Reserve scrollbar width even when no scroll is active — keeps right-side
  // gutters honest across pages and avoids content jumping when the scrollbar
  // appears/disappears.
  scrollbar-gutter: stable;
  // Fluid gutter — air comes from the padding, not from a fixed max-width on
  // every page. ~20px on narrow viewports, ~40px on a 2560px screen.
  padding: $space-5 clamp(1.25rem, 2.5vw, 2.5rem);
}
</style>
