<script setup lang="ts">
import { Cropper } from 'vue-advanced-cropper'
import 'vue-advanced-cropper/dist/style.css'

/**
 * Modal de corte da capa (16:9), no estilo “arrastar até enquadrar”.
 *
 * O portal publica capa em 16:9; aqui a redação escolhe o que fica no quadro
 * antes do upload. O arquivo que sobe já sai cortado — a API não muda.
 */
const aberto = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  /** Object URL ou data URL da imagem original. */
  src: string | null
  /** Nome sugerido do arquivo gerado (ex.: foto.jpg → foto-capa.jpg). */
  nomeArquivo?: string
}>()

const emit = defineEmits<{
  confirm: [arquivo: File]
  cancel: []
}>()

const cropper = ref<InstanceType<typeof Cropper> | null>(null)
const gerando = ref(false)

/** Largura máxima da capa no portal (mesmo alvo da galeria de matérias). */
const LARGURA_MAX = 1600
const ALTURA_MAX = 900

function fechar() {
  // Durante o toBlob o Dialog pode emitir close — não trata como cancelamento.
  if (!aberto.value || gerando.value) return
  aberto.value = false
  emit('cancel')
}

function confirmar() {
  const resultado = cropper.value?.getResult()
  const canvas = resultado?.canvas
  if (!canvas) {
    avisar.alerta('Não foi possível cortar a imagem.', 'Tente outra foto.')
    return
  }

  gerando.value = true

  // Reduz para no máximo 1600×900 sem esticar além do corte.
  const saida = document.createElement('canvas')
  const escala = Math.min(1, LARGURA_MAX / canvas.width, ALTURA_MAX / canvas.height)
  saida.width = Math.max(1, Math.round(canvas.width * escala))
  saida.height = Math.max(1, Math.round(canvas.height * escala))
  const ctx = saida.getContext('2d')
  if (!ctx) {
    gerando.value = false
    return
  }
  ctx.drawImage(canvas, 0, 0, saida.width, saida.height)

  saida.toBlob((blob) => {
    if (!blob) {
      gerando.value = false
      avisar.alerta('Não foi possível gerar a capa cortada.')
      return
    }
    const nome = props.nomeArquivo?.replace(/\.\w+$/, '') || 'capa'
    const arquivo = new File([blob], `${nome}.jpg`, { type: 'image/jpeg' })
    emit('confirm', arquivo)
    aberto.value = false
    gerando.value = false
  }, 'image/jpeg', 0.92)
}
</script>

<template>
  <Dialog :open="aberto" @update:open="(v) => { if (!v) fechar() }">
    <DialogContent class="sm:max-w-3xl">
      <DialogHeader>
        <DialogTitle>Enquadrar a capa</DialogTitle>
        <DialogDescription>
          Arraste e use a roda do mouse (ou pinça) para enquadrar em 16:9 —
          o mesmo formato dos cards e do topo da matéria.
        </DialogDescription>
      </DialogHeader>

      <div class="crop-capa overflow-hidden rounded-lg border border-border bg-muted">
        <Cropper
          v-if="src"
          ref="cropper"
          class="crop-capa__area"
          :src="src"
          :stencil-props="{ aspectRatio: 16 / 9 }"
          image-restriction="stencil"
        />
      </div>

      <DialogFooter class="gap-2 sm:justify-end">
        <Button type="button" variant="outline" :disabled="gerando" @click="fechar()">
          Cancelar
        </Button>
        <Button type="button" :disabled="gerando || !src" @click="confirmar()">
          {{ gerando ? 'Gerando…' : 'Usar este enquadramento' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.crop-capa__area {
  height: min(60vh, 420px);
  width: 100%;
  background: #1a1a1a;
}
</style>
