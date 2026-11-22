// Leitura e gravação da rota no hash: "#/tela?chave=valor".

export function lerRota() {
  const h = location.hash.replace(/^#\/?/, '');
  const [tela, consulta = ''] = h.split('?');
  return { tela: tela || 'inicio', params: new URLSearchParams(consulta) };
}

/** Atualiza os parâmetros da rota sem disparar nova renderização da tela. */
export function gravarRota(tela, params) {
  const q = new URLSearchParams(params).toString();
  const novo = `#/${tela}${q ? '?' + q : ''}`;
  if (location.hash !== novo) history.replaceState(null, '', novo);
}
