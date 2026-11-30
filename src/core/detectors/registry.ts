import type { AnonymizeConfig, EntityMatch, EntityType } from '../types';
import { detectCreditCard } from './credit-card';
import { detectCustomTerms } from './custom-terms';
import { detectDniNie } from './dni-nie';
import { detectEmails, detectIps, detectPhones } from './email-phone';
import { detectIban } from './iban';

type BuiltInDetector = (text: string) => EntityMatch[];
type BuiltInEntityType = Exclude<EntityType, 'CUSTOM' | 'PERSON' | 'ORG' | 'LOC'>;

const BUILTIN_DETECTORS: Record<BuiltInEntityType, BuiltInDetector> = {
  DNI: detectDniNie,
  IBAN: detectIban,
  CARD: detectCreditCard,
  EMAIL: detectEmails,
  PHONE: detectPhones,
  IP: detectIps,
};

export function runDetectors(text: string, config: AnonymizeConfig): EntityMatch[] {
  const enabled = new Set(config.enabledTypes);
  const results: EntityMatch[] = [];

  for (const [type, detector] of Object.entries(BUILTIN_DETECTORS) as Array<
    [BuiltInEntityType, BuiltInDetector]
  >) {
    if (enabled.has(type)) {
      results.push(...detector(text));
    }
  }

  if (enabled.has('CUSTOM') && config.customTerms.length > 0) {
    results.push(...detectCustomTerms(text, config.customTerms));
  }

  return results;
}