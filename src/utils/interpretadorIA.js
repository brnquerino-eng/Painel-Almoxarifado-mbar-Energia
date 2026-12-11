// src/utils/interpretadorIA.js
// Cliente autenticado para /api/interpretar-estoque na mesma origem Vercel.
import { supabase } from '../lib/supabase';
import { criarCatalogoInteligente } from './catalogoInteligente';

export async function interpretarComIA(pergunta, estoqueData, inventarioData, contexto = {}) {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || !session?.access_token) return { ok: false, erro: 'Sessão não disponível.' };
  const catalogo = criarCatalogoInteligente(estoqueData, inventarioData);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch('/api/interpretar-estoque', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({
        pergunta,
        catalogo: { empresas: catalogo.empresas, regioes: catalogo.regioes },
        contexto: {
          periodos: contexto.periodos || [], escopo: contexto.escopo || null,
          empresas: contexto.empresas || [], regioes: contexto.regioes || [],
        },
      }),
      signal: controller.signal,
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) return { ok:false, erro:result.erro || `Falha HTTP ${response.status}` };
    return result;
  } catch (err) {
    return { ok:false, erro:err?.name === 'AbortError' ? 'Tempo limite da IA excedido.' : 'IA indisponível.' };
  } finally { clearTimeout(timer); }
}
