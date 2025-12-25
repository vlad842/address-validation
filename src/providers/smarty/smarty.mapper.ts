import { Address, ValidationStatus } from '../../types/address.types';
import { ProviderResult } from '../address-provider.interface';
import { SmartyCandidate, SmartyResponse } from './smarty.types';

export const mapSmartyResponse = (
  input: string,
  smartyResponse: SmartyResponse
): ProviderResult => {
  // No candidates returned - address is unverifiable
  if (!Array.isArray(smartyResponse) || smartyResponse.length === 0) {
    return {
      status: 'unverifiable',
      address: null,
    };
  }

  const candidate = smartyResponse[0];
  const { components, analysis = {} } = candidate;

  // Parse flags upfront for readability
  const flags = parseEnhancedMatchFlags(analysis.enhanced_match || '');
  const isPostal = flags.has('postal-match');
  const isNonPostal = flags.has('non-postal-match');
  const ignoredInput = flags.has('ignored-input');

  // No valid match type found
  if (!isPostal && !isNonPostal) {
    return {
      status: 'unverifiable',
      address: null,
    };
  }

  // Build structured address from Smarty components
  const address = buildAddressFromComponents(components);
  const warnings: string[] = [];

  // Check for validation rules and warnings
  const validationResult = checkValidationRules(
    input,
    components,
    flags,
    analysis
  );

  warnings.push(...validationResult.warnings);

  // Return early if address is unverifiable due to validation rules
  if (validationResult.status === 'unverifiable') {
    return {
      status: 'unverifiable',
      address: validationResult.address,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  // Determine final status: valid vs corrected
  const outputLine = `${candidate.delivery_line_1} ${candidate.last_line}`;
  const isDifferent = isAddressDifferent(input, outputLine);
  const status: ValidationStatus =
    ignoredInput || isDifferent ? 'corrected' : 'valid';

  return {
    status,
    address,
    warnings: warnings.length > 0 ? warnings : undefined,
    needsSecondary: validationResult.needsSecondary,
    uspsDeliverable: validationResult.uspsDeliverable,
  };
};

// Helper Functions

function buildAddressFromComponents(components: SmartyCandidate['components']): Address {
  const streetParts = [
    components.street_predirection,
    components.street_name,
    components.street_suffix,
    components.street_postdirection,
  ].filter(Boolean);

  return {
    number: components.primary_number,
    street: streetParts.join(' '),
    city: components.city_name,
    state: components.state_abbreviation,
    zipCode: components.plus4_code
      ? `${components.zipcode}-${components.plus4_code}`
      : components.zipcode,
    secondary: components.secondary_number,
  };
}

function parseEnhancedMatchFlags(enhancedMatch: string): Set<string> {
  return new Set(enhancedMatch.split(',').map((f) => f.trim()));
}

function checkValidationRules(
  input: string,
  components: SmartyCandidate['components'],
  flags: Set<string>,
  analysis: SmartyCandidate['analysis']
) {
  // Extract named booleans for readability
  const isPostal = flags.has('postal-match');
  const missingSecondary = flags.has('missing-secondary');
  const unknownSecondary = flags.has('unknown-secondary');
  const ignoredInput = flags.has('ignored-input');

  const dpv = (analysis?.dpv_footnotes ?? '').toUpperCase();
  const hasN1 = dpv.includes('N1');
  const hasC1 = dpv.includes('C1');
  const hasCC = dpv.includes('CC');
  const hasR7 = dpv.includes('R7');

  const warnings: string[] = [];
  let needsSecondary = false;
  let uspsDeliverable: boolean | undefined;

  // Unknown secondary, required but invalid
  if (isPostal && unknownSecondary && hasC1) {
    warnings.push('UNKNOWN_SECONDARY_REQUIRED');
    return {
      status: 'unverifiable' as const,
      address: buildAddressFromComponents(components),
      warnings,
    };
  }

  // Major override protection - check for ZIP/state mismatch
  if (ignoredInput && hasMajorMismatch(input, components)) {
    warnings.push('PROVIDER_OVERRIDDEN_INPUT_MAJOR_MISMATCH');
    return {
      status: 'unverifiable' as const,
      address: buildAddressFromComponents(components),
      warnings,
    };
  }

  // Secondary handling (postal-match only)
  if (isPostal) {
    if (missingSecondary) {
      if (hasN1) {
        needsSecondary = true;
        warnings.push('MISSING_SECONDARY_REQUIRED');
      } else {
        warnings.push('MISSING_SECONDARY_NOT_REQUIRED');
      }
    }

    if (unknownSecondary && hasCC) {
      warnings.push('UNKNOWN_SECONDARY_NOT_REQUIRED');
    }
  }

  // USPS deliverability (only for postal-match)
  if (isPostal) {
    const isVacant = analysis?.dpv_vacant === 'Y';
    const isNoStat = analysis?.dpv_no_stat === 'Y';
    uspsDeliverable = !isVacant && !isNoStat && !hasR7;

    if (needsSecondary) {
      uspsDeliverable = false;
    }
  }

  return {
    status: 'valid' as const,
    warnings,
    needsSecondary: needsSecondary || undefined,
    uspsDeliverable,
  };
}

function hasMajorMismatch(
  input: string,
  components: SmartyCandidate['components']
): boolean {
  // Check ZIP code mismatch
  const inputZipMatch = input.match(/\b(\d{5})(?:-\d{4})?\b/);
  const inputZip = inputZipMatch?.[1];
  if (inputZip && components.zipcode && inputZip !== components.zipcode) {
    return true;
  }

  // Check state mismatch
  const statePattern = /\b([A-Z]{2})\b/i;
  const inputStateMatch = input.match(statePattern);
  const inputState = inputStateMatch?.[1]?.toUpperCase();
  if (
    inputState &&
    components.state_abbreviation &&
    inputState !== components.state_abbreviation
  ) {
    return true;
  }

  return false;
}

function isAddressDifferent(input: string, output: string): boolean {
  const normalize = (s: string): string =>
    s.toLowerCase().replace(/[^a-z0-9]/g, '');
  return normalize(input) !== normalize(output);
}
