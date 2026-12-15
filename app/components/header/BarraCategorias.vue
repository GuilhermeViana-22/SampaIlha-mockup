<script setup lang="ts">
/**
 * Faixa de editorias sob o cabeçalho.
 *
 * Desktop: uma linha só — até 8 “no topo” + menu “Mais” com o resto.
 * Mobile: trilho com scroll de todas as categorias (topo + demais); sem “Mais”,
 * porque o dropdown era cortado pelo overflow do trilho.
 *
 * Se o banco ainda tiver mais de 8 com destaque (legado), só as primeiras 8
 * contam como topo; o excedente entra no “Mais” (desktop) ou no trilho (mobile).
 */
import { MAX_CATEGORIAS_NO_TOPO } from '#shared/utils/taxonomia'

const portal = usePortalStore()
const rota = useRoute()

const trilho = ref<HTMLElement | null>(null)
const temAntes = ref(false)
const temDepois = ref(false)
const maisAberto = ref(false)

const noTopo = computed(() => portal.categoriasDoMenu.slice(0, MAX_CATEGORIAS_NO_TOPO))

/** Fora das pastilhas do topo — fora do destaque ou além do limite de 8. */
const noMais = computed(() => {
  const visiveis = new Set(noTopo.value.map(c => c.slug))
  return portal.categorias.filter(c => !visiveis.has(c.slug))
})

const maisAtivo = computed(() => noMais.value.some(c => categoriaAtiva(c.slug)))

function medir() {
  const el = trilho.value
  if (!el) return
  temAntes.value = el.scrollLeft > 4
  temDepois.value = el.scrollWidth - el.clientWidth - el.scrollLeft > 4
}

function rolar(direcao: -1 | 1) {
  const el = trilho.value
  if (!el) return
  el.scrollBy({ left: direcao * Math.round(el.clientWidth * 0.8), behavior: 'smooth' })
}

function mostrarAtiva() {
  const el = trilho.value
  const ativa = el?.querySelector<HTMLElement>('.cat-link.active, .cat-mais--ativo > .cat-link')
  if (!el || !ativa) return
  el.scrollTo({
    left: Math.max(0, ativa.offsetLeft - (el.clientWidth - ativa.offsetWidth) / 2),
    behavior: 'smooth',
  })
}

const { categoriaAtiva, rotaDaCategoria } = useMenuPrincipal()

function fecharMais() {
  maisAberto.value = false
}

function alternarMais() {
  maisAberto.value = !maisAberto.value
}

onMounted(() => {
  medir()
  mostrarAtiva()
  window.addEventListener('resize', medir, { passive: true })
  document.addEventListener('click', fecharMais)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', medir)
  document.removeEventListener('click', fecharMais)
})

watch(() => rota.fullPath, () => {
  fecharMais()
  nextTick(mostrarAtiva)
})
watch(() => portal.categorias.length, () => nextTick(() => { medir(); mostrarAtiva() }))
</script>

<template>
  <div
    class="cat-nav"
    :class="{ 'cat-nav--antes': temAntes, 'cat-nav--depois': temDepois }"
  >
    <button
      class="cat-nav__seta cat-nav__seta--antes"
      type="button"
      tabindex="-1"
      aria-hidden="true"
      @click="rolar(-1)"
    >
      <i class="fas fa-chevron-left" />
    </button>

    <nav
      ref="trilho"
      class="cat-nav__inner"
      aria-label="Categorias"
      @scroll.passive="medir"
    >
      <NuxtLink
        class="cat-link"
        :class="{ active: rota.path === '/noticias' }"
        :aria-current="rota.path === '/noticias' ? 'page' : undefined"
        to="/noticias"
      >
        <i class="fas fa-th-large" /> Todos
      </NuxtLink>

      <NuxtLink
        v-for="categoria in noTopo"
        :key="categoria.slug"
        class="cat-link"
        :class="{ active: categoriaAtiva(categoria.slug) }"
        :aria-current="categoriaAtiva(categoria.slug) ? 'page' : undefined"
        :to="rotaDaCategoria(categoria.slug)"
      >
        <i :class="categoria.icone" /> {{ categoria.nome }}
      </NuxtLink>

      <!-- Mobile: as demais entram no trilho. Desktop: escondidas (vão no “Mais”). -->
      <NuxtLink
        v-for="categoria in noMais"
        :key="`extra-${categoria.slug}`"
        class="cat-link cat-link--extra"
        :class="{ active: categoriaAtiva(categoria.slug) }"
        :aria-current="categoriaAtiva(categoria.slug) ? 'page' : undefined"
        :to="rotaDaCategoria(categoria.slug)"
      >
        <i :class="categoria.icone" /> {{ categoria.nome }}
      </NuxtLink>

      <!-- Desktop: “Mais”. No mobile some — o trilho já lista tudo. -->
      <div
        v-if="noMais.length"
        class="cat-mais"
        :class="{ 'cat-mais--aberto': maisAberto, 'cat-mais--ativo': maisAtivo }"
        @click.stop
      >
        <button
          class="cat-link"
          type="button"
          :aria-expanded="maisAberto"
          aria-haspopup="true"
          @click="alternarMais"
        >
          <i class="fas fa-ellipsis" /> Mais
          <i class="fas fa-chevron-down cat-mais__seta" />
        </button>
        <div class="cat-mais__menu" role="menu">
          <NuxtLink
            v-for="categoria in noMais"
            :key="categoria.slug"
            class="cat-mais__item"
            :class="{ active: categoriaAtiva(categoria.slug) }"
            role="menuitem"
            :aria-current="categoriaAtiva(categoria.slug) ? 'page' : undefined"
            :to="rotaDaCategoria(categoria.slug)"
            @click="fecharMais"
          >
            <i :class="categoria.icone" /> {{ categoria.nome }}
          </NuxtLink>
        </div>
      </div>
    </nav>

    <button
      class="cat-nav__seta cat-nav__seta--depois"
      type="button"
      tabindex="-1"
      aria-hidden="true"
      @click="rolar(1)"
    >
      <i class="fas fa-chevron-right" />
    </button>
  </div>
</template>
