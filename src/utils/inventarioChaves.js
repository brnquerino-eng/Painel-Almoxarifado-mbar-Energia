// Identidade oficial: Empresa + ID do inventario.
// Separador JSON evita colisoes por concatenacao de textos.
export function normalizarIdInventario(valor) {
    const s = String(valor ?? '').trim();
    if (!s || ['none', 'null', 'undefined'].includes(s.toLowerCase())) return '';
    // Preserva IDs textuais; padroniza somente inteiros decimais.
    return /^\d+(?:\.0+)?$/.test(s) ? String(BigInt(s.replace(/\.0+$/, ''))) : s;
  }
  export function chaveInventario(row) {
    const empresa = String(row.empresa_nome ?? row.unidade_almoxarifado ?? '').trim().normalize('NFC').toUpperCase();
    const id = normalizarIdInventario(row.id_inventario);
    return empresa && id ? JSON.stringify([empresa, id]) : null;
  }
  export function rotuloInventario(row) {
    return `${String(row.empresa_nome ?? row.unidade_almoxarifado ?? '').trim()} · ${normalizarIdInventario(row.id_inventario)}`;
  }
  