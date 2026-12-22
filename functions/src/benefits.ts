export type BenefitStatus = 'sim' | 'nao' | '';
const recognized = /bolsa|bpc|loas|auxilio|tarifa|beneficio|pensao|aposentad|seguro|vale|cesta|programa|renda/;
const denied = /\b(nao|nunca|nem|nenhum|nenhuma|nada|negativo)\b|^sem\b|\bsem (beneficio|auxilio|ajuda|renda)|\b(aguard|solicit|cancelad|bloquead|suspens|cortad|perdeu|recebia|ja recebeu|vai receber)/;
const verbs = 'recebe|recebem|recebo|tem|possui|ganha';
const clauses = new RegExp('[,()]|(?<!\\b(?:nao|nunca|nem) )(?=\\b(?:' + verbs + ')\\b)|(?=\\b(?:nao|nunca|nem) (?:' + verbs + ') (?!mais|nada|nenhum)\\w)');
const affirmation = new RegExp('^(' + verbs + ')\\b|\\bsim\\b');

export function normalizeText(value: unknown) {
  return typeof value === 'string' ? value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim() : '';
}

/**
 * Lê o campo livre de benefícios. A negação vale até um novo verbo afirmativo, "mas", "sim" ou fim de frase:
 * "não recebe BPC, recebe Bolsa Família" é beneficiária e "não recebe BPC, Bolsa Família" não é.
 * Havendo negação no texto, só conta como beneficiária quem afirma um benefício reconhecível.
 */
export function readBenefits(value: unknown): { status: BenefitStatus; text: string } {
  const text = normalizeText(value).replace(/\s+/g, ' ');
  const compact = text.replace(/[^a-z0-9]/g, '');
  if (!compact || /^nao (sei|sabe|inform|declar|respond)/.test(text)) return { status: '', text: '' };
  if (/^(n|na|nao|0|zero|naoseaplica)$/.test(compact)) return { status: 'nao', text: '' };
  const affirmed: string[] = [];
  let negation = false;
  for (const sentence of text.replace(/\bn\b/g, 'nao').split(/[.;]|\b(?:mas|porem|apenas|somente)\b/)) {
    let negated = false;
    for (const clause of sentence.split(clauses)) {
      const part = clause.trim();
      if (!part) continue;
      const verb = affirmation.test(part);
      if (denied.test(part)) {
        negation = true;
        if (!/\s/.test(part)) affirmed.pop();
        negated = /^(e )?(nao|nunca|nem|sem|nenhum|nenhuma|nada)\b/.test(part) || (negated && !verb);
      } else if (!negated || verb) {
        negated = false;
        affirmed.push(part);
      }
    }
  }
  const positive = affirmed.join(', ');
  return negation && !recognized.test(positive) ? { status: 'nao', text: '' } : { status: 'sim', text: positive };
}
