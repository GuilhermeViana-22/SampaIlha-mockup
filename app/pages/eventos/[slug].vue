<script setup lang="ts">
import type { Evento } from '#shared/types/evento'
import { TIPOS_EVENTO } from '#shared/types/evento'

/**
 * Página pública de um evento — destino de `evento.caminho` (/eventos/slug).
 *
 * A inscrição/ingresso, quando existe, continua em outro site (`inscricaoUrl`).
 */
const rota = useRoute()
const slug = computed(() => rota.params.slug as string)

const { data: evento, error } = await useFetch<Evento>(() => `/api/eventos/slug/${slug.value}`, {
  key: () => `evento-${slug.value}`,
})

if (error.value || !evento.value) {
  throw createError({ statusCode: 404, statusMessage: 'Evento não encontrado.', fatal: true })
}

const tipoRotulo = computed(
  () => TIPOS_EVENTO.find(t => t.valor === evento.value!.tipo)?.rotulo ?? evento.value!.tipo,
)

const quando = computed(() => {
  const inicio = formatarDataHora(evento.value!.comecaEm)
  if (!evento.value!.terminaEm) return inicio
  return `${inicio} — ${formatarDataHora(evento.value!.terminaEm)}`
})

const corpo = computed(() => corpoDoPost(evento.value!.conteudo))

useSeoConteudo(() => ({
  titulo: evento.value!.titulo,
  tituloPagina: `${evento.value!.titulo} — Eventos & Atrações`,
  resumo: evento.value!.resumo,
  imagem: evento.value!.imagemUrl,
  tipo: 'website',
  atualizadoEm: evento.value!.atualizadoEm,
  secao: evento.value!.editoria?.nome ?? 'Eventos',
}))
</script>

<template>
  <div class="container">
    <nav class="post-breadcrumb">
      <NuxtLink to="/">Início</NuxtLink>
      <i class="fas fa-chevron-right" style="font-size:.6rem" />
      <NuxtLink to="/eventos">Eventos & Atrações</NuxtLink>
    </nav>

    <div class="post-layout">
      <NoticiasCompartilhar :titulo="evento.titulo" flutuante />
      <article class="post-body evento-pagina">
        <p class="evento-pagina__selo">
          <i class="fas fa-calendar-day" /> {{ tipoRotulo }}
          <template v-if="evento.editoria"> · {{ evento.editoria.nome }}</template>
        </p>

        <h1>{{ evento.titulo }}</h1>

        <div class="meta">
          <span><i class="fas fa-clock" /> {{ quando }}</span>
          <span v-if="evento.local"><i class="fas fa-map-marker-alt" /> {{ evento.local }}</span>
        </div>

        <figure v-if="evento.imagemUrl" class="evento-pagina__cartaz">
          <img
            :src="evento.imagemUrl"
            :alt="`Cartaz de ${evento.titulo}`"
            :class="`evento-pagina__cartaz--${evento.orientacaoCartaz}`"
          >
        </figure>

        <blockquote v-if="evento.resumo">
          {{ evento.resumo }}
        </blockquote>

        <!-- eslint-disable-next-line vue/no-v-html -- HTML do editor, já filtrado na API -->
        <div v-if="corpo" class="post-conteudo" v-html="corpo" />

        <a
          v-if="evento.inscricaoUrl"
          class="evento-pagina__cta"
          :href="evento.inscricaoUrl"
          target="_blank"
          rel="noopener noreferrer"
        >
          Ingressos / inscrição <i class="fas fa-arrow-up-right-from-square" />
        </a>
      </article>
      <SidebarPrincipal :tempo="false" />
    </div>
  </div>
</template>

<style scoped>
.evento-pagina__selo {
  color: var(--azul);
  font-size: .85rem;
  font-weight: 600;
  margin-bottom: 8px;
}
.evento-pagina__cartaz {
  margin: 24px 0;
}
.evento-pagina__cartaz img {
  width: 100%;
  max-width: 420px;
  object-fit: cover;
  border-radius: var(--raio);
  display: block;
  margin: 0 auto;
  background: var(--cinza-1);
}
.evento-pagina__cartaz--horizontal {
  aspect-ratio: 16 / 9;
  max-width: 560px;
}
.evento-pagina__cartaz--vertical {
  aspect-ratio: 3 / 4;
  max-width: 360px;
}
.evento-pagina__cta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 28px;
  padding: 12px 20px;
  background: var(--azul);
  color: var(--branco);
  border-radius: var(--raio);
  font-weight: 600;
  text-decoration: none;
}
.evento-pagina__cta:hover {
  opacity: .9;
}
.evento-pagina__cta i {
  font-size: .75rem;
}
</style>
