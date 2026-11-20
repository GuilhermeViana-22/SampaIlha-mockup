<script setup lang="ts">
/**
 * Agenda pública de eventos e atrações — item próprio do menu principal.
 *
 * É a página onde a venda de ingressos mora (link externo por evento). Não
 * fica sob /cultura: é destino único, como Podcast e Dicas.
 */
useSeoMeta({
  title: 'Eventos & Atrações — Portal Sampa na Ilha',
  description: 'Ensaios abertos, mostras, exposições e shows com atrações do Amazonas — compre seu ingresso e acompanhe a agenda do Sampa na Ilha em São Paulo.',
  ogTitle: 'Eventos & Atrações — Portal Sampa na Ilha',
})
</script>

<template>
  <div>
    <ComumHeroPagina
      titulo="Eventos & Atrações"
      descricao="Ensaios abertos, mostras, exposições e shows com atrações do Amazonas — a agenda do Sampa na Ilha em São Paulo, com venda de ingressos."
      etiqueta="Eventos"
      etiqueta-icone="fas fa-calendar-day"
      etiqueta-cor="purple"
    />

    <div class="container">
      <div class="layout">
        <main class="page-content">
          <ComumAviso>
            <strong>Página em construção:</strong> em breve, esta seção vai reunir a compra de
            ingressos, a confirmação de presença e as fotos dos eventos.
          </ComumAviso>

          <ComumCabecalhoSecao titulo="Próximos eventos" />
          <CulturaAgenda :limite="8" vazio="Nenhum evento confirmado na agenda ainda." />
        </main>

        <SidebarPrincipal :tempo="false" />
      </div>
    </div>
  </div>
</template>
