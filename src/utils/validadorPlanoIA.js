// Validação de intenção antes de executar planos de IA.
// Não altera valores e nunca adiciona filtros por conta própria.
import { criarCatalogoInteligente, normalizarBusca } from './catalogoInteligente';
const norm = normalizarBusca;
const valido = p => p && Number.isInteger(p.ano) && Number.isInteger(p.mes) && p.mes >= 1 && p.mes <= 12;
const chave = p => `${p.ano}-${p.mes}`;
const contem = (texto, termo) => {
  const t = norm(texto), n = norm(termo);
  if (!n) return false;
  const pos = t.indexOf(n);
  return pos >= 0 && !/[A-Z0-9]/.test(t[pos-1]||' ') && !/[A-Z0-9]/.test(t[pos+n.length]||' ');
};
export function validarIntencaoIA(plano, pergunta, estoqueData, contexto = {}) {
  if (!plano || typeof plano !== 'object') return { ok:false, motivo:'Plano inválido.' };
  const catalogo = criarCatalogoInteligente(estoqueData);
  const t = norm(pergunta);
  const empresas = Array.isArray(plano.empresas) ? plano.empresas : [];
  const regioes = Array.isArray(plano.regioes) ? plano.regioes : [];
  const periodos = Array.isArray(plano.periodos) ? plano.periodos : [];
  if (empresas.some(e => !catalogo.empresas.includes(e)) || regioes.some(r => !catalogo.regioes.includes(r)))
    return {ok:false,motivo:'Empresa ou região fora do catálogo autorizado.'};
  if (periodos.some(p => !valido(p) || !catalogo.periodos.some(x => chave(x)===chave(p))))
    return {ok:false,motivo:'Fechamento solicitado não disponível.'};
  const citadasEmpresas = empresas.filter(e => contem(t,e));
  const citadasRegioes = regioes.filter(r => contem(t,r));
  const anterioresEmpresas = Array.isArray(contexto.empresas) ? contexto.empresas : [];
  const anterioresRegioes = Array.isArray(contexto.regioes) ? contexto.regioes : [];
  // Um filtro herdado só é válido se a pergunta for uma continuação e não
  // tiver selecionado explicitamente outra entidade da mesma dimensão.
  const continuacao = /\b(E|AGORA|SOMENTE|APENAS|COMPARE|COMPARAR|MESMO|ANTERIOR)\b/.test(t);
  const extrasEmpresas = empresas.filter(e => !citadasEmpresas.includes(e) && !(continuacao && anterioresEmpresas.includes(e)));
  const extrasRegioes = regioes.filter(r => !citadasRegioes.includes(r) && !(continuacao && anterioresRegioes.includes(r)));
  if (extrasEmpresas.length || extrasRegioes.length)
    return {ok:false,motivo:'A IA acrescentou empresa ou região não solicitada.'};
  const pedeAtivas = /\b(ATIVAS|ATIVA|SEM GERENCIAIS|EXCETO GERENCIAIS)\b/.test(t);
  const pedeGerenciais = /\b(GERENCIAIS|GERENCIAL)\b/.test(t) && !pedeAtivas;
  const limpaEscopo = /\b(TODAS AS UNIDADES|BASE COMPLETA|SEM FILTRO)\b/.test(t);
  const escopoAnterior = contexto.escopo || 'todos';
  const escopoEsperado = limpaEscopo ? 'todos' : pedeAtivas ? 'ativas' : pedeGerenciais ? 'gerenciais' : (continuacao ? escopoAnterior : 'todos');
  if (plano.escopo !== escopoEsperado)
    return {ok:false,motivo:`Filtro de escopo não justificado: ${plano.escopo}. Esperado: ${escopoEsperado}.`};
  return {ok:true,plano};
}
