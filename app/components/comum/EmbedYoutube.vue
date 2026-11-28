<script setup lang="ts">
/**
 * Player do YouTube embutido abaixo do texto da matéria.
 *
 * Só renderiza quando a API devolveu `urlEmbedYoutube` válido — link vazio
 * ou inválido fica sem moldura, sem erro na página.
 */
defineProps<{
  embedUrl: string
  titulo?: string
}>()
</script>

<template>
  <div class="post-youtube">
    <iframe
      :src="embedUrl"
      :title="titulo ? `Vídeo: ${titulo}` : 'Vídeo do YouTube'"
      loading="lazy"
      frameborder="0"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowfullscreen
      referrerpolicy="strict-origin-when-cross-origin"
    />
  </div>
</template>
