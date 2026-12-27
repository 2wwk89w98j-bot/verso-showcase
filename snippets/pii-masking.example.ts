/**
 * Extrait illustratif et autonome (vitrine portfolio) :
 * principe de masquage déterministe des données personnelles structurées
 * avant tout envoi d'un texte contractuel vers un moteur IA.
 *
 * Limite connue (documentée dans docs/architecture.md) :
 * - Ce filtre repose uniquement sur des expressions régulières.
 * - Il couvre les motifs structurés (e-mail, IBAN, téléphone FR, SIRET),
 *   mais NE couvre PAS les noms propres de personnes (un module NER local
 *   est nécessaire pour traiter les identités nominatives).
 */

export type RedactionCategory = 'EMAIL' | 'IBAN' | 'TELEPHONE' | 'SIRET';

export interface RedactionRule {
  category: RedactionCategory;
  placeholder: string;
  pattern: RegExp;
}

export interface RedactionResult {
  redactedText: string;
  count: number;
  categories: RedactionCategory[];
}

const DEFAULT_RULES: readonly RedactionRule[] = [
  {
    category: 'EMAIL',
    placeholder: '[EMAIL_MASQUÉ]',
    pattern: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
  },
  {
    category: 'IBAN',
    placeholder: '[IBAN_MASQUÉ]',
    pattern: /\b[A-Z]{2}\d{2}(?:\s?\d{4}){4,7}(?:\s?\d{1,3})?\b/g,
  },
  {
    category: 'TELEPHONE',
    placeholder: '[TEL_MASQUÉ]',
    pattern: /(?:\+33[\s.-]?|0)[1-9](?:[\s.-]?\d{2}){4}\b/g,
  },
  {
    category: 'SIRET',
    placeholder: '[SIRET_MASQUÉ]',
    pattern: /\b\d{3}\s?\d{3}\s?\d{3}\s?\d{5}\b/g,
  },
];

export function maskStructuredPii(
  input: string,
  rules: readonly RedactionRule[] = DEFAULT_RULES,
): RedactionResult {
  let redactedText = input;
  let count = 0;
  const matchedCategories = new Set<RedactionCategory>();

  for (const rule of rules) {
    // Réinitialise lastIndex pour garantir un comportement déterministe.
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    redactedText = redactedText.replace(regex, () => {
      count += 1;
      matchedCategories.add(rule.category);
      return rule.placeholder;
    });
  }

  return {
    redactedText,
    count,
    categories: Array.from(matchedCategories),
  };
}
