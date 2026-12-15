<script setup lang="ts">
import { ImagePlusIcon, LoaderCircleIcon, Trash2Icon } from '@lucide/vue'
import type { PostImagem } from '#shared/types/content'

/**
 * Capa do guia: uma foto só, com legenda e crédito sob a prévia.
 *
 * Sem id do guia, o arquivo fica na fila e sobe no primeiro save
 * (`enviarPendente`), levando legenda/crédito juntos.
 */
const props = defineProps<{
  guiaId?: string | null
}>()

const imagemUrl = defineModel<string | null>('imagemUrl', { required: true })
/** Foto de capa já gravada (para editar legenda/crédito e saber o id). */
const fotoCapa = defineModel<PostImagem | null>('fotoCapa', { required: true })

const campoArquivo = ref<HTMLInputElement | null>(null)
const enviando = ref(false)
const salvandoTexto = ref(false)
const legenda = ref(fotoCapa.value?.legenda ?? '')
const credito = ref(fotoCapa.value?.credito ?? '')

/** Arquivo escolhido antes de o guia existir. */
const pendente = ref<{ arquivo: File, previa: string } | null>(null)

const previa = computed(() => pendente.value?.previa || imagemUrl.value || null)

const {
  aberto: cropAberto,
  src: cropSrc,
  nomeArquivo: cropNome,
  pedirCrop,
  confirmar: confirmarCrop,
  cancelar: cancelarCrop,
} = useCropCapa()

watch(() => fotoCapa.value, (foto) => {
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

  if (props.guiaId) {
    await enviar(props.guiaId, cortado, legenda.value, credito.value)
    return
  }

  if (pendente.value) URL.revokeObjectURL(pendente.value.previa)
  pendente.value = { arquivo: cortado, previa: URL.createObjectURL(cortado) }
  imagemUrl.value = pendente.value.previa
}

async function enviar(guiaId: string, arquivo: File, caption = '', credit = '') {
  enviando.value = true
  try {
    const corpo = new FormData()
    corpo.append('file', arquivo)
    corpo.append('set_as_cover', 'true')
    if (caption.trim()) corpo.append('caption', caption.trim())
    if (credit.trim()) corpo.append('credit', credit.trim())

    const foto = await $fetch<PostImagem>(`/api/posts/${guiaId}/foto`, {
      method: 'POST',
      body: corpo,
    })

    fotoCapa.value = foto
    imagemUrl.value = foto.url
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

/** Chamado pelo formulário depois de criar o guia. */
async function enviarPendente(guiaId: string) {
  if (!pendente.value) return
  await enviar(guiaId, pendente.value.arquivo, legenda.value, credito.value)
}

async function gravarTexto() {
  const foto = fotoCapa.value
  if (!props.guiaId || !foto?.id) return

  const legendaNova = legenda.value.trim() || null
  const creditoNovo = credito.value.trim() || null
  if ((foto.legenda ?? null) === legendaNova && (foto.credito ?? null) === creditoNovo) return

  salvandoTexto.value = true
  try {
    const atualizada = await $fetch<PostImagem>(`/api/posts/${props.guiaId}/foto`, {
      method: 'PATCH',
      params: { imagemId: foto.id },
      body: { legenda: legendaNova, credito: creditoNovo },
    })
    fotoCapa.value = atualizada
  }
  catch (e: unknown) {
    avisar.erro(e, 'Não foi possível salvar legenda/crédito.')
  }
  finally {
    salvandoTexto.value = false
  }
}

function definirUrlExterna(valor: string) {
  if (pendente.value) {
    URL.revokeObjectURL(pendente.value.previa)
    pendente.value = null
  }
  imagemUrl.value = valor.trim() || null
}

async function limpar() {
  if (pendente.value) {
    URL.revokeObjectURL(pendente.value.previa)
    pendente.value = null
  }

  if (props.guiaId && fotoCapa.value?.id) {
    try {
      await $fetch(`/api/posts/${props.guiaId}/foto`, {
        method: 'DELETE',
        params: { imagemId: fotoCapa.value.id },
      })
    }
    catch (e: unknown) {
      avisar.erro(e, 'Não foi possível remover a capa.')
      return
    }
  }

  imagemUrl.value = null
  fotoCapa.value = null
  legenda.value = ''
  credito.value = ''
}

onBeforeUnmount(() => {
  if (pendente.value) URL.revokeObjectURL(pendente.value.previa)
})

defineExpose({ enviarPendente })
</script>

<template>
  <Card>
    <CardContent class="space-y-4 p-6">
      <div>
        <Label>Imagem de capa</Label>
        <p class="mt-1 text-xs text-muted-foreground">
          Uma foto só, enquadrada em 16:9. Sem ela, o site usa o gradiente e o ícone.
          <template v-if="!guiaId"> Salve o guia uma vez para anexar o arquivo — ou cole uma URL.</template>
        </p>
      </div>

      <input
        ref="campoArquivo"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        class="hidden"
        @change="aoEscolher"
      >

      <div v-if="previa" class="space-y-2">
        <div class="overflow-hidden rounded-lg border border-border bg-muted">
          <img :src="previa" alt="Prévia da capa" class="aspect-video w-full object-cover">
        </div>
        <!-- Mesma régua do site: legenda e crédito sob a foto, centralizados. -->
        <p
          v-if="legenda.trim() || credito.trim()"
          class="flex flex-wrap items-baseline justify-center gap-x-2 gap-y-0.5 text-center text-sm text-muted-foreground"
        >
          <span v-if="legenda.trim()">{{ legenda.trim() }}</span>
          <span v-if="legenda.trim() && credito.trim()" aria-hidden="true">·</span>
          <span v-if="credito.trim()">{{ credito.trim() }}</span>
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
          {{ previa ? 'Trocar foto' : 'Enviar foto' }}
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

      <div class="grid gap-2">
        <Label for="capa-legenda">Legenda</Label>
        <Input
          id="capa-legenda"
          v-model="legenda"
          placeholder="Aparece sob a foto na página do guia"
          :disabled="salvandoTexto"
          @blur="gravarTexto()"
        />
      </div>
      <div class="grid gap-2">
        <Label for="capa-credito">Crédito</Label>
        <Input
          id="capa-credito"
          v-model="credito"
          placeholder="Foto: Nome do autor"
          :disabled="salvandoTexto"
          @blur="gravarTexto()"
        />
      </div>
      <p v-if="!guiaId && (legenda.trim() || credito.trim())" class="text-xs text-muted-foreground">
        Legenda e crédito sobem junto com a foto no primeiro save.
      </p>
      <p v-else-if="guiaId && !fotoCapa?.id && previa" class="text-xs text-muted-foreground">
        Envie a foto pelo botão acima para a legenda e o crédito aparecerem no site.
        URL externa sozinha não carrega esses textos.
      </p>

      <div class="grid gap-2">
        <Label for="imagem-url">URL da imagem (opcional)</Label>
        <Input
          id="imagem-url"
          :model-value="pendente ? '' : (imagemUrl ?? '')"
          placeholder="https://..."
          @update:model-value="definirUrlExterna(String($event))"
        />
        <p class="text-xs text-muted-foreground">
          Use só se a arte estiver hospedada fora do portal.
        </p>
      </div>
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
