<script setup lang="ts">
import { LoaderCircleIcon, PencilIcon, PlusIcon, SaveIcon, TagsIcon, Trash2Icon, XIcon } from '@lucide/vue'
import type { BadgeCor, Categoria } from '#shared/types/content'
import { CORES_SELO, ICONES, MAX_CATEGORIAS_NO_TOPO } from '#shared/utils/taxonomia'

definePageMeta({
  layout: 'admin',
  middleware: 'admin',
  titulo: 'Categorias',
  descricao: 'As seções em que o conteúdo do portal é organizado.',
  acao: null,
})
useSeoMeta({ title: 'Categorias — Painel Sampa na Ilha', robots: 'noindex, nofollow' })

const auth = useAuthStore()
const portal = usePortalStore()

if (!auth.ehChefe) {
  throw createError({ statusCode: 403, statusMessage: 'Só o editor-chefe mexe nas categorias.', fatal: true })
}

await portal.carregarTaxonomia()

type CamposFormulario = {
  nome: string
  icone: string
  cor: BadgeCor
  descricao: string
  destaqueNoMenu: boolean
}

const abrindo = ref(false)
const salvando = ref(false)
/** Quando preenchido, o formulário edita essa categoria em vez de criar. */
const editando = ref<Categoria | null>(null)

const topoCheio = computed(() => portal.categoriasDoMenu.length >= MAX_CATEGORIAS_NO_TOPO)

const form = reactive<CamposFormulario>({
  nome: '',
  icone: 'fas fa-newspaper',
  cor: 'blue',
  descricao: '',
  destaqueNoMenu: true,
})

const podeSalvar = computed(() => form.nome.trim().length >= 2)

const tituloFormulario = computed(() =>
  editando.value ? `Editar “${editando.value.nome}”` : 'Nova categoria',
)

/** Prévia do slug só na criação — na edição o endereço já existe e não muda. */
const slugPrevisto = computed(() =>
  form.nome.trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, ''))

function hexDaCor(cor: BadgeCor): string {
  return CORES_SELO.find(c => c.valor === cor)?.hex ?? '#0055A4'
}

function limparFormulario() {
  Object.assign(form, {
    nome: '',
    icone: 'fas fa-newspaper',
    cor: 'blue' as BadgeCor,
    descricao: '',
    destaqueNoMenu: !topoCheio.value,
  })
  editando.value = null
}

function abrirCriacao() {
  if (abrindo.value && !editando.value) {
    abrindo.value = false
    limparFormulario()
    return
  }
  limparFormulario()
  form.destaqueNoMenu = !topoCheio.value
  abrindo.value = true
}

function abrirEdicao(categoria: Categoria) {
  editando.value = categoria
  Object.assign(form, {
    nome: categoria.nome,
    icone: categoria.icone,
    cor: categoria.cor,
    descricao: categoria.descricao ?? '',
    destaqueNoMenu: categoria.destaqueNoMenu,
  })
  abrindo.value = true
}

function cancelarFormulario() {
  abrindo.value = false
  limparFormulario()
}

/**
 * Cria ou atualiza a categoria e recarrega a taxonomia.
 *
 * O slug não é editável depois de criado: mudar o endereço quebraria links
 * antigos e matérias já indexadas. Nome, ícone, cor e destaque sim.
 */
async function salvar() {
  if (!podeSalvar.value || salvando.value) return

  const ligandoDestaque = form.destaqueNoMenu
    && (!editando.value || !editando.value.destaqueNoMenu)

  if (ligandoDestaque && topoCheio.value) {
    avisar.alerta(
      `A barra do topo já tem ${MAX_CATEGORIAS_NO_TOPO} categorias.`,
      'Desmarque “Mostrar na barra” ou tire outra do topo — o restante aparece em “Mais”.',
    )
    return
  }

  const nome = form.nome.trim()
  salvando.value = true

  try {
    if (editando.value?.id) {
      await $fetch(`/api/taxonomia/categorias/${editando.value.id}`, {
        method: 'PUT',
        body: {
          nome,
          icone: form.icone,
          cor: form.cor,
          descricao: form.descricao.trim(),
          destaqueNoMenu: form.destaqueNoMenu,
        },
      })
      await portal.carregarTaxonomia(true)
      avisar.sucesso(`Categoria “${nome}” atualizada.`, 'A barra e os selos do site já usam os novos dados.')
    }
    else {
      await $fetch('/api/taxonomia/categorias', {
        method: 'POST',
        body: { ...form, nome, descricao: form.descricao.trim() },
      })
      await portal.carregarTaxonomia(true)
      avisar.sucesso(`Categoria “${nome}” criada.`, `Já aparece no site em /categoria/${slugPrevisto.value}.`)
    }

    cancelarFormulario()
  }
  catch (e: unknown) {
    avisar.erro(
      e,
      editando.value ? 'Não foi possível salvar a categoria.' : 'Não foi possível criar a categoria.',
      'O formulário continua preenchido.',
    )
  }
  finally {
    salvando.value = false
  }
}

/** Categorias com o interruptor em movimento — trava só a linha, não a tabela. */
const alternando = ref<string[]>([])

async function alternarDestaque(categoria: Categoria) {
  const id = categoria.id
  if (!id || alternando.value.includes(id)) return

  const passaASerDestaque = !categoria.destaqueNoMenu

  if (!passaASerDestaque && portal.categoriasDoMenu.length <= 1) {
    avisar.alerta(
      'Esta é a única categoria no topo.',
      'Coloque outra em destaque antes de tirar esta — senão a barra do site fica vazia.',
    )
    return
  }

  if (passaASerDestaque && topoCheio.value) {
    avisar.alerta(
      `No máximo ${MAX_CATEGORIAS_NO_TOPO} categorias no topo.`,
      'Tire uma do topo primeiro. As demais continuam acessíveis em “Mais” na barra do site.',
    )
    return
  }

  alternando.value.push(id)

  try {
    await $fetch(`/api/taxonomia/categorias/${id}`, {
      method: 'PUT',
      body: { destaqueNoMenu: passaASerDestaque },
    })
    await portal.carregarTaxonomia(true)

    if (editando.value?.id === id) form.destaqueNoMenu = passaASerDestaque

    avisar.sucesso(
      passaASerDestaque
        ? `“${categoria.nome}” agora aparece no topo do site.`
        : `“${categoria.nome}” saiu do topo do site.`,
      passaASerDestaque
        ? 'Ela entra na barra de categorias e no menu principal.'
        : `A seção /categoria/${categoria.slug} continua no ar, só não fica mais na barra.`,
    )
  }
  catch (e: unknown) {
    avisar.erro(e, `Não foi possível mudar o destaque de “${categoria.nome}”.`)
  }
  finally {
    alternando.value = alternando.value.filter(x => x !== id)
  }
}

async function remover(categoria: Categoria) {
  const temConteudo = (categoria.totalPosts ?? 0) > 0

  try {
    await $fetch(`/api/taxonomia/categorias/${categoria.id}`, { method: 'DELETE' })
    if (editando.value?.id === categoria.id) cancelarFormulario()
    await portal.carregarTaxonomia(true)

    avisar.sucesso(
      `Categoria “${categoria.nome}” removida.`,
      `A seção /categoria/${categoria.slug} deixou de existir no site.`,
    )
  }
  catch (e: unknown) {
    if (temConteudo) {
      avisar.alerta(
        mensagemDoErro(e, `“${categoria.nome}” ainda tem conteúdo.`),
        'Mova essas matérias para outra categoria e tente de novo.',
      )
    }
    else {
      avisar.erro(e, 'Não foi possível remover a categoria.')
    }
  }
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="grid gap-3 sm:grid-cols-3">
      <AdminDashboardCardEstatistica
        rotulo="Categorias"
        :valor="portal.categorias.length"
        descricao="Seções do portal"
        :icone="TagsIcon"
        tom="destaque"
      />
    </div>

    <Card>
      <CardHeader>
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle class="text-base">{{ tituloFormulario }}</CardTitle>
            <CardDescription>
              <template v-if="editando">
                Nome, ícone, cor do selo e destaque. O endereço
                <code>/categoria/{{ editando.slug }}</code> permanece o mesmo.
              </template>
              <template v-else>
                Vira uma seção do site em <code>/categoria/&lt;slug&gt;</code> e uma opção no formulário de matéria.
              </template>
            </CardDescription>
          </div>
          <div class="flex gap-2">
            <Button
              v-if="abrindo"
              size="sm"
              variant="ghost"
              @click="cancelarFormulario()"
            >
              <XIcon class="size-4" /> Cancelar
            </Button>
            <Button
              v-else
              size="sm"
              @click="abrirCriacao()"
            >
              <PlusIcon class="size-4" /> Criar categoria
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent v-if="abrindo" class="flex flex-col gap-4">
        <div class="grid gap-4 sm:grid-cols-2">
          <div class="grid gap-2">
            <Label for="c-nome">Nome</Label>
            <Input id="c-nome" v-model="form.nome" placeholder="Ex.: Educação" />
            <p v-if="!editando && slugPrevisto" class="text-xs text-muted-foreground">
              Endereço: <code>/categoria/{{ slugPrevisto }}</code>
            </p>
          </div>
          <div class="grid gap-2">
            <Label for="c-desc">Descrição</Label>
            <Input id="c-desc" v-model="form.descricao" placeholder="Uma linha sobre o que entra aqui." />
          </div>
        </div>

        <div class="grid gap-2">
          <Label>Ícone</Label>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="icone in ICONES"
              :key="icone.valor"
              type="button"
              class="flex size-9 items-center justify-center rounded-md border text-sm transition"
              :class="form.icone === icone.valor
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-input hover:bg-muted'"
              :title="icone.rotulo"
              @click="form.icone = icone.valor"
            >
              <i :class="icone.valor" />
            </button>
          </div>
        </div>

        <div class="grid gap-2">
          <Label>Cor do selo</Label>
          <p class="text-xs text-muted-foreground">
            Cor da etiqueta de editoria nas matérias (capa, cards e página da notícia).
          </p>
          <div class="flex flex-wrap items-center gap-2">
            <button
              v-for="cor in CORES_SELO"
              :key="cor.valor"
              type="button"
              class="flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition"
              :class="form.cor === cor.valor
                ? 'border-primary ring-2 ring-primary/30'
                : 'border-input hover:bg-muted'"
              :title="cor.rotulo"
              @click="form.cor = cor.valor"
            >
              <span
                class="size-4 shrink-0 rounded-full border border-black/10"
                :style="{ background: cor.hex }"
              />
              {{ cor.rotulo }}
            </button>
          </div>
          <!-- Prévia do selo como aparece no portal -->
          <span
            class="mt-1 inline-flex w-fit items-center gap-1.5 rounded px-2.5 py-1 text-[0.7rem] font-bold uppercase tracking-wide text-white"
            :style="{ background: hexDaCor(form.cor) }"
          >
            <i :class="form.icone" />
            {{ form.nome.trim() || 'Prévia do selo' }}
          </span>
        </div>

        <label
          class="flex items-center gap-2 text-sm"
          :class="{ 'opacity-60': topoCheio && !form.destaqueNoMenu && !(editando?.destaqueNoMenu) }"
        >
          <Checkbox
            :model-value="form.destaqueNoMenu"
            :disabled="topoCheio && !form.destaqueNoMenu && !(editando?.destaqueNoMenu)"
            @update:model-value="form.destaqueNoMenu = !!$event"
          />
          Mostrar na barra de categorias do topo do site
          <span class="text-xs text-muted-foreground">
            ({{ portal.categoriasDoMenu.length }}/{{ MAX_CATEGORIAS_NO_TOPO }})
          </span>
        </label>
        <p v-if="topoCheio && !form.destaqueNoMenu" class="text-xs text-muted-foreground">
          A barra já está cheia. Esta categoria fica em “Mais” até você liberar uma vaga no topo.
        </p>
      </CardContent>

      <CardFooter v-if="abrindo">
        <Button :disabled="salvando || !podeSalvar" @click="salvar()">
          <LoaderCircleIcon v-if="salvando" class="size-4 animate-spin" />
          <SaveIcon v-else-if="editando" class="size-4" />
          <PlusIcon v-else class="size-4" />
          {{ editando ? 'Salvar alterações' : 'Criar categoria' }}
        </Button>
      </CardFooter>
    </Card>

    <Card class="overflow-hidden py-0">
      <div class="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Categoria</TableHead>
              <TableHead>Selo</TableHead>
              <TableHead>Endereço</TableHead>
              <TableHead>No topo (máx. {{ MAX_CATEGORIAS_NO_TOPO }})</TableHead>
              <TableHead class="text-right">Conteúdos</TableHead>
              <TableHead class="w-28 text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow
              v-for="categoria in portal.categorias"
              :key="categoria.slug"
              :class="{ 'bg-muted/40': editando?.id === categoria.id }"
            >
              <TableCell>
                <div class="flex items-center gap-2 font-medium">
                  <i :class="categoria.icone" class="text-muted-foreground" />
                  {{ categoria.nome }}
                </div>
                <div v-if="categoria.descricao" class="text-xs text-muted-foreground">
                  {{ categoria.descricao }}
                </div>
              </TableCell>
              <TableCell>
                <span
                  class="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-white"
                  :style="{ background: hexDaCor(categoria.cor) }"
                >
                  <i :class="categoria.icone" />
                  {{ categoria.nome }}
                </span>
              </TableCell>
              <TableCell class="text-xs text-muted-foreground">/categoria/{{ categoria.slug }}</TableCell>
              <TableCell>
                <div class="flex items-center gap-2">
                  <Switch
                    :model-value="categoria.destaqueNoMenu"
                    :disabled="alternando.includes(categoria.id ?? '')"
                    :aria-label="`Mostrar ${categoria.nome} no topo do site`"
                    @update:model-value="alternarDestaque(categoria)"
                  />
                  <span class="text-xs text-muted-foreground">
                    {{ categoria.destaqueNoMenu ? 'No topo' : 'Fora do topo' }}
                  </span>
                </div>
              </TableCell>
              <TableCell class="text-right tabular-nums">{{ categoria.totalPosts ?? 0 }}</TableCell>
              <TableCell class="text-right">
                <div class="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    title="Editar categoria"
                    @click="abrirEdicao(categoria)"
                  >
                    <PencilIcon class="size-4" />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger as-child>
                      <Button variant="ghost" size="sm" title="Remover categoria">
                        <Trash2Icon class="size-4 text-destructive" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Remover a categoria “{{ categoria.nome }}”?</AlertDialogTitle>
                        <AlertDialogDescription>
                          <template v-if="categoria.totalPosts">
                            Ela ainda tem {{ categoria.totalPosts }} conteúdo(s). Mova essas matérias para
                            outra categoria antes — a remoção será recusada enquanto houver conteúdo aqui.
                          </template>
                          <template v-else>
                            A seção <code>/categoria/{{ categoria.slug }}</code> deixa de existir no site.
                          </template>
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                        <AlertDialogAction @click="remover(categoria)">Remover</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </Card>
  </div>
</template>
