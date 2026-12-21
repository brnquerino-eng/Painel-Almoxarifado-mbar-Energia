// Validação de intenção antes de executar planos de IA.
// Não altera valores e não acrescenta filtros por conta própria.
import { criarCatalogoInteligente, normalizarBusca } from './catalogoInteligente';

const norm = normalizarBusca;
const valido = p => p && Number.isInteger(p.ano) && Number.isInteger(p.mes) && p.mes >= 1 && p.mes <= 12;
const chave = p => `${p.ano}-${p.mes}`;
const contem = (texto, termo) => {
  const t = norm(texto), n = norm(termo);
  if (!n) return false;
  const pos = t.indexOf(n);
  return pos >= 0 && !/[A-Z0-9]/.test(t[pos - 1] || ' ') && !/[A-Z0-9]/.test(t[pos + n.length] || ' ');
};
const gerencial = nome => /\sGERENCIAL$/.test(norm(nome));
const raiz = nome => norm(nome).replace(/\s+GERENCIAL$/, '').trim();

const empresaJustificada = (empresa, texto, escopo, catalogo) => {
  if (contem(texto, empresa)) return true;
  if (escopo !== 'gerenciais' && escopo !== 'ativas') return false;
  const candidatos = catalogo.filter(nome =>
    raiz(nome) === raiz(empresa) &&
    (escopo === 'gerenciais' ? !gerencial(nome) : gerencial(nome)) &&
    contem(texto, nome)
  );
  return candidatos.length === 1;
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
  if (periodos.some(p => !valido(p) || !catalogo.periodos.some(x => chave(x) === chave(p))))
    return {ok:false,motivo:'Fechamento solicitado não disponível.'};

  const anterioresEmpresas = Array.isArray(contexto.empresas) ? contexto.empresas : [];
  const anterioresRegioes = Array.isArray(contexto.regioes) ? contexto.regioes : [];
  const continuacao = /\b(E|AGORA|SOMENTE|APENAS|COMPARE|COMPARAR|MESMO|ANTERIOR)\b/.test(t);
  const pedeAtivas = /\b(ATIVAS|ATIVA|SEM GERENCIAIS|EXCETO GERENCIAIS)\b/.test(t);
  const pedeGerenciais = /\b(GERENCIAIS|GERENCIAL)\b/.test(t) && !pedeAtivas;
  const limpaEscopo = /\b(TODAS AS UNIDADES|BASE COMPLETA|SEM FILTRO)\b/.test(t);
  const escopoAnterior = contexto.escopo || 'todos';
  const escopoEsperado = limpaEscopo ? 'todos' : pedeAtivas ? 'ativas' : pedeGerenciais ? 'gerenciais' : (continuacao ? escopoAnterior : 'todos');
  if (plano.escopo !== escopoEsperado)
    return {ok:false,motivo:`Filtro de escopo não justificado: ${plano.escopo}. Esperado: ${escopoEsperado}.`};

  // Consulta coletiva de total por escopo, sem unidade individual citada.
  // A IA pode enumerar unidades do catálogo, mas essa enumeração NÃO deve
  // virar filtro fixo. O executor aplica o escopo sobre os dados do período.
  const escopoColetivo = (pedeGerenciais || pedeAtivas) &&
    plano.operacao === 'total' &&
    !catalogo.empresas.some(e => contem(t, e)) &&
    !regioes.length;
  if (escopoColetivo && empresas.every(e =>
    escopoEsperado === 'gerenciais' ? gerencial(e) : !gerencial(e)
  )) {
    return {ok:true, plano:{...plano, empresas:[]}};
  }

  const extrasEmpresas = empresas.filter(e =>
    !empresaJustificada(e, t, escopoEsperado, catalogo.empresas) &&
    !(continuacao && anterioresEmpresas.includes(e))
  );
  const extrasRegioes = regioes.filter(r =>
    !contem(t, r) && !(continuacao && anterioresRegioes.includes(r))
  );
  if (extrasEmpresas.length || extrasRegioes.length)
    return {ok:false,motivo:'A IA acrescentou empresa ou região não solicitada.'};
  return {ok:true,plano};
}
