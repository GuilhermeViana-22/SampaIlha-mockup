<script setup lang="ts">
import { ImagePlusIcon, LoaderCircleIcon, Trash2Icon, UploadCloudIcon } from '@lucide/vue'
import type { PostImagem } from '#shared/types/content'

/**
 * Capa da matéria: uma foto só, com corte 16:9, legenda e crédito.
 *
 * Sem id da matéria, o arquivo fica na fila e sobe no primeiro save
 * (`enviarPendentes`). Fotos no meio do texto continuam pelo editor.
 */
const props = defineProps<{
  postId?: string | null
  titulo?: string
}>()

/** Lista da API — só a capa é gerida aqui; o restante (legado) fica intacto. */
const fotos = defineModel<PostImagem[]>('fotos', { required: true })
/** Capa da matéria (o `imagemUrl` do post). */
const capaUrl = defineModel<string | null>('capaUrl', { required: true })

const campoArquivo = ref<HTMLInputElement | null>(null)
const enviando = ref(false)
const salvandoTexto = ref(false)

const fotoCapa = computed(() =>
  fotos.value.find(f => f.capa)
  ?? fotos.value.find(f => f.url === capaUrl.value)
  ?? null)

const legenda = ref(fotoCapa.value?.legenda ?? '')
const credito = ref(fotoCapa.value?.credito ?? '')

/** Arquivo escolhido antes de a matéria existir. */
const pendente = ref<{ arquivo: File, previa: string } | null>(null)

const previa = computed(() => pendente.value?.previa || capaUrl.value || null)

const {
  aberto: cropAberto,
  src: cropSrc,
  nomeArquivo: cropNome,
  pedirCrop,
  confirmar: confirmarCrop,
  cancelar: cancelarCrop,
} = useCropCapa()

watch(fotoCapa, (foto) => {
  legenda.value = foto?.legenda ?? ''
  credito.value = foto?.credito ?? ''
}, { immediate: true })

function escolherArquivo() {
  campoArquivo.value?.click()
}

async function aoEscolher(evento: Event) {
  const input = evento.target as HTMLInputElement
  const arquivo = input.files?.[0]
  input.value = ''
  if (!arquivo) return

  if (!arquivo.type.startsWith('image/')) {
    avisar.alerta('Envie uma imagem (JPG, PNG, WebP ou GIF).')
    return
  }

  const cortado = await pedirCrop(arquivo)
  if (!cortado) return

  if (props.postId) {
    await enviar(props.postId, cortado, legenda.value, credito.value)
    return
  }

  if (pendente.value) URL.revokeObjectURL(pendente.value.previa)
  pendente.value = { arquivo: cortado, previa: URL.createObjectURL(cortado) }
  capaUrl.value = pendente.value.previa
}

async function enviar(postId: string, arquivo: File, caption = '', credit = '') {
  enviando.value = true
  try {
    const corpo = new FormData()
    corpo.append('file', arquivo)
    corpo.append('set_as_cover', 'true')
    if (caption.trim()) corpo.append('caption', caption.trim())
    if (credit.trim()) corpo.append('credit', credit.trim())

    const foto = await $fetch<PostImagem>(`/api/posts/${postId}/foto`, {
      method: 'POST',
      body: corpo,
    })

    const capa: PostImagem = { ...foto, capa: true }
    const demais = fotos.value.filter(f => f.id !== capa.id).map(f => ({ ...f, capa: false }))
    fotos.value = [capa, ...demais]

    capaUrl.value = foto.url
    legenda.value = foto.legenda ?? ''
    credito.value = foto.credito ?? ''
    if (pendente.value) {
      URL.revokeObjectURL(pendente.value.previa)
      pendente.value = null
    }
    avisar.sucesso('Capa enviada.')
  }
  catch (e: unknown) {
    avisar.erro(e, 'Não foi possível enviar a capa.')
  }
  finally {
    enviando.value = false
  }
}

/** Chamado pelo formulário depois de criar a matéria. */
async function enviarPendentes(postId: string) {
  if (!pendente.value) return
  await enviar(postId, pendente.value.arquivo, legenda.value, credito.value)
}

async function gravarTexto() {
  const foto = fotoCapa.value
  if (!props.postId || !foto?.id) return

  const legendaNova = legenda.value.trim() || null
  const creditoNovo = credito.value.trim() || null
  if ((foto.legenda ?? null) === legendaNova && (foto.credito ?? null) === creditoNovo) return

  salvandoTexto.value = true
  try {
    const atualizada = await $fetch<PostImagem>(`/api/posts/${props.postId}/foto`, {
      method: 'PATCH',
      params: { imagemId: foto.id },
      body: { legenda: legendaNova, credito: creditoNovo },
    })
    fotos.value = fotos.value.map(f => (f.id === atualizada.id ? { ...atualizada, capa: true } : f))
  }
  catch (e: unknown) {
    avisar.erro(e, 'Não foi possível salvar legenda/crédito.')
  }
  finally {
    salvandoTexto.value = false
  }
}

async function limpar() {
  if (pendente.value) {
    URL.revokeObjectURL(pendente.value.previa)
    pendente.value = null
  }

  const foto = fotoCapa.value
  if (props.postId && foto?.id) {
    try {
      await $fetch(`/api/posts/${props.postId}/foto`, {
        method: 'DELETE',
        params: { imagemId: foto.id },
      })
      fotos.value = fotos.value.filter(f => f.id !== foto.id)
    }
    catch (e: unknown) {
      avisar.erro(e, 'Não foi possível remover a capa.')
      return
    }
  }

  capaUrl.value = null
  legenda.value = ''
  credito.value = ''
}

onBeforeUnmount(() => {
  if (pendente.value) URL.revokeObjectURL(pendente.value.previa)
})

defineExpose({ enviarPendentes })
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle class="text-base">Capa da matéria</CardTitle>
      <CardDescription>
        Uma foto só, enquadrada em 16:9 — a mesma proporção dos cards e do topo da matéria.
        Sem ela, o site usa o gradiente do bloco "Capa reserva".
        Fotos no meio do texto entram pelo botão de imagem do editor.
      </CardDescription>
    </CardHeader>

    <CardContent class="flex flex-col gap-4">
      <input
        ref="campoArquivo"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        class="hidden"
        @change="aoEscolher"
      >

      <div v-if="previa" class="space-y-2">
        <div class="overflow-hidden rounded-lg border border-border bg-muted">
          <img
            :src="previa"
            :alt="legenda.trim() || titulo || 'Capa da matéria'"
            class="aspect-video w-full object-cover"
          >
        </div>
        <p
          v-if="legenda.trim() || credito.trim()"
          class="flex flex-wrap items-baseline justify-center gap-x-2 gap-y-0.5 text-center text-sm text-muted-foreground"
        >
          <span v-if="legenda.trim()">{{ legenda.trim() }}</span>
          <span v-if="legenda.trim() && credito.trim()" aria-hidden="true">·</span>
          <span v-if="credito.trim()">{{ credito.trim() }}</span>
        </p>
      </div>

      <div
        v-else
        class="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input p-8 text-center hover:border-primary/60 hover:bg-muted/40"
        @click="escolherArquivo()"
      >
        <LoaderCircleIcon v-if="enviando" class="size-10 animate-spin text-primary" />
        <UploadCloudIcon v-else class="size-10 text-muted-foreground" />
        <p class="text-base font-medium">
          {{ enviando ? 'Enviando…' : 'Clique para escolher a capa' }}
        </p>
        <p class="max-w-sm text-xs text-muted-foreground">
          JPEG, PNG, WebP ou GIF — enquadramento 16:9 na sequência.
        </p>
      </div>

      <div class="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          :disabled="enviando"
          @click="escolherArquivo()"
        >
          <LoaderCircleIcon v-if="enviando" class="size-4 animate-spin" />
          <ImagePlusIcon v-else class="size-4" />
          {{ previa ? 'Trocar capa' : 'Enviar capa' }}
        </Button>
        <Button
          v-if="previa"
          type="button"
          size="sm"
          variant="ghost"
          :disabled="enviando"
          @click="limpar()"
        >
          <Trash2Icon class="size-4" />
          Remover
        </Button>
      </div>

      <div class="grid gap-2 sm:grid-cols-2">
        <div class="grid gap-2">
          <Label for="capa-materia-legenda">Legenda</Label>
          <Input
            id="capa-materia-legenda"
            v-model="legenda"
            placeholder="Aparece sob a foto na matéria"
            :disabled="salvandoTexto"
            @blur="gravarTexto()"
          />
        </div>
        <div class="grid gap-2">
          <Label for="capa-materia-credito">Crédito</Label>
          <Input
            id="capa-materia-credito"
            v-model="credito"
            placeholder="Foto: Nome do autor"
            :disabled="salvandoTexto"
            @blur="gravarTexto()"
          />
        </div>
      </div>

      <p v-if="!postId" class="text-xs text-muted-foreground">
        A matéria ainda não existe: a capa sobe sozinha ao criar o conteúdo.
      </p>
    </CardContent>
  </Card>

  <AdminCropCapa
    v-model:open="cropAberto"
    :src="cropSrc"
    :nome-arquivo="cropNome"
    @confirm="confirmarCrop"
    @cancel="cancelarCrop"
  />
</template>
