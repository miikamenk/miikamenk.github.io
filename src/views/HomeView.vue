<script setup lang="ts">
import NeovimEditor from '@/components/nvim/NeovimEditor.vue'
</script>

<template>
  <section class="home">
    <NeovimEditor />
  </section>
</template>

<style scoped>
.home {
  height: calc(100dvh - var(--header-h));
  min-height: 460px;
  max-width: 1400px;
  margin: 0 auto;
  padding: 1.25rem 1.25rem 1.5rem;
  display: flex;
}

@media (max-width: 767px) {
  .home {
    padding: 0.6rem 0.5rem 0.6rem;
    min-height: 420px;
  }
}
</style>
