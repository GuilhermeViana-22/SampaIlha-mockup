/**
 * Abre o modal de corte 16:9 e devolve o arquivo já enquadrado (ou null se cancelar).
 *
 * Usado na capa de matérias e de guias — o upload sobe só o resultado do corte.
 */
export function useCropCapa() {
  const aberto = ref(false)
  const src = ref<string | null>(null)
  const nomeArquivo = ref('capa.jpg')
  let resolver: ((arquivo: File | null) => void) | null = null
  /** Evita que o fechamento do Dialog depois do confirm resolva de novo com null. */
  let encerrando = false

  function limparSrc() {
    if (src.value) {
      URL.revokeObjectURL(src.value)
      src.value = null
    }
  }

  function pedirCrop(arquivo: File): Promise<File | null> {
    limparSrc()
    encerrando = false
    src.value = URL.createObjectURL(arquivo)
    nomeArquivo.value = arquivo.name

    return new Promise((resolve) => {
      resolver = resolve
      // Abre no próximo tick: alguns Dialog emitem `open=false` no mesmo ciclo
      // em que `open` vira true, e isso cancelaria o crop antes de aparecer.
      nextTick(() => {
        if (resolver === resolve) aberto.value = true
      })
    })
  }

  function confirmar(arquivo: File) {
    const fim = resolver
    resolver = null
    encerrando = true
    limparSrc()
    aberto.value = false
    fim?.(arquivo)
  }

  function cancelar() {
    // Confirm já consumiu o resolver; o Dialog ainda emite close em seguida.
    if (!resolver || encerrando) {
      aberto.value = false
      return
    }
    const fim = resolver
    resolver = null
    limparSrc()
    aberto.value = false
    fim?.(null)
  }

  onBeforeUnmount(() => {
    resolver?.(null)
    resolver = null
    limparSrc()
  })

  return { aberto, src, nomeArquivo, pedirCrop, confirmar, cancelar }
}
