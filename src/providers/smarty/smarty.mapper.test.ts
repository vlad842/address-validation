import { mapSmartyResponse } from './smarty.mapper';
import { SmartyCandidate, SmartyResponse } from './smarty.types';

// Factory to create minimal valid candidate
const createCandidate = (
  overrides: Partial<SmartyCandidate> = {}
): SmartyCandidate => ({
  input_index: 0,
  candidate_index: 0,
  delivery_line_1: '123 Main St',
  last_line: 'New York NY 10001',
  delivery_point_barcode: '100011234567',
  components: {
    primary_number: '123',
    street_name: 'Main',
    street_suffix: 'St',
    city_name: 'New York',
    state_abbreviation: 'NY',
    zipcode: '10001',
    ...overrides.components,
  },
  metadata: {
    precision: 'Zip9',
    record_type: 'S',
    ...overrides.metadata,
  },
  analysis: {
    enhanced_match: 'postal-match',
    dpv_vacant: 'N',
    dpv_no_stat: 'N',
    ...overrides.analysis,
  },
  ...overrides,
});

describe('mapSmartyResponse', () => {
  describe('R0: No candidates', () => {
    it('returns unverifiable with null address when response is empty array', () => {
      const result = mapSmartyResponse('123 Main St, New York, NY', []);

      expect(result.status).toBe('unverifiable');
      expect(result.address).toBeNull();
    });
  });

  describe('R1: No valid match type', () => {
    it('returns unverifiable when enhanced_match has no postal or non-postal match', () => {
      const candidate = createCandidate({
        analysis: { enhanced_match: '' },
      });

      const result = mapSmartyResponse('123 Main St', [candidate]);

      expect(result.status).toBe('unverifiable');
      expect(result.address).toBeNull();
    });
  });

  describe('R5: Unknown secondary with C1', () => {
    it('returns unverifiable when apartment is required but invalid', () => {
      const candidate = createCandidate({
        delivery_line_1: '123 Main St',
        analysis: {
          enhanced_match: 'postal-match,unknown-secondary',
          dpv_footnotes: 'AAC1',
        },
      });

      const result = mapSmartyResponse('123 Main St Apt 999, New York, NY', [candidate]);

      expect(result.status).toBe('unverifiable');
      expect(result.address).not.toBeNull();
      expect(result.warnings).toContain('UNKNOWN_SECONDARY_REQUIRED');
    });
  });

  describe('R7: Major mismatch detection (ignored-input)', () => {
    it('returns unverifiable when ZIP code differs significantly', () => {
      // The "Los Angeles NY 10001 → Angola NY 14006" case
      const candidate = createCandidate({
        delivery_line_1: '123 N Main St',
        last_line: 'Angola NY 14006',
        components: {
          primary_number: '123',
          street_predirection: 'N',
          street_name: 'Main',
          street_suffix: 'St',
          city_name: 'Angola',
          state_abbreviation: 'NY',
          zipcode: '14006',
        },
        analysis: {
          enhanced_match: 'postal-match,ignored-input',
        },
      });

      const result = mapSmartyResponse('123 Main St, Los Angeles, NY 10001', [candidate]);

      expect(result.status).toBe('unverifiable');
      expect(result.address).not.toBeNull();
      expect(result.warnings).toContain('PROVIDER_OVERRIDDEN_INPUT_MAJOR_MISMATCH');
    });

    it('returns unverifiable when state differs', () => {
      const candidate = createCandidate({
        delivery_line_1: '123 Main St',
        last_line: 'Springfield IL 62701',
        components: {
          primary_number: '123',
          street_name: 'Main',
          street_suffix: 'St',
          city_name: 'Springfield',
          state_abbreviation: 'IL',
          zipcode: '62701',
        },
        analysis: {
          enhanced_match: 'postal-match,ignored-input',
        },
      });

      const result = mapSmartyResponse('123 Main St, Springfield, CA 90210', [candidate]);

      expect(result.status).toBe('unverifiable');
      expect(result.warnings).toContain('PROVIDER_OVERRIDDEN_INPUT_MAJOR_MISMATCH');
    });

    it('returns corrected (not unverifiable) when ignored-input but ZIP/state match', () => {
      const candidate = createCandidate({
        delivery_line_1: '123 N Broadway',
        last_line: 'New York NY 10001',
        components: {
          primary_number: '123',
          street_predirection: 'N',
          street_name: 'Broadway',
          street_suffix: '',
          city_name: 'New York',
          state_abbreviation: 'NY',
          zipcode: '10001',
        },
        analysis: {
          enhanced_match: 'postal-match,ignored-input',
          dpv_vacant: 'N',
          dpv_no_stat: 'N',
        },
      });

      // Minor correction (added N directional) - should be corrected, not unverifiable
      // Using "Broadway" to avoid "St" being matched as state abbreviation
      const result = mapSmartyResponse('123 Broadway, New York, NY 10001', [candidate]);

      expect(result.status).toBe('corrected');
      expect(result.warnings ?? []).not.toContain('PROVIDER_OVERRIDDEN_INPUT_MAJOR_MISMATCH');
    });
  });

  describe('R3/R4: Missing secondary handling', () => {
    it('sets needsSecondary=true and uspsDeliverable=false when N1 present', () => {
      const candidate = createCandidate({
        analysis: {
          enhanced_match: 'postal-match,missing-secondary',
          dpv_footnotes: 'AAN1',
          dpv_vacant: 'N',
          dpv_no_stat: 'N',
        },
      });

      const result = mapSmartyResponse('123 Main St, New York, NY 10001', [candidate]);

      expect(result.needsSecondary).toBe(true);
      expect(result.uspsDeliverable).toBe(false);
      expect(result.warnings).toContain('MISSING_SECONDARY_REQUIRED');
    });

    it('does not require secondary when N1 is absent', () => {
      const candidate = createCandidate({
        analysis: {
          enhanced_match: 'postal-match,missing-secondary',
          dpv_footnotes: 'AABB',
          dpv_vacant: 'N',
          dpv_no_stat: 'N',
        },
      });

      const result = mapSmartyResponse('123 Main St, New York, NY 10001', [candidate]);

      expect(result.needsSecondary).toBeUndefined();
      expect(result.uspsDeliverable).toBe(true);
      expect(result.warnings).toContain('MISSING_SECONDARY_NOT_REQUIRED');
    });
  });

  describe('R12: USPS deliverability', () => {
    it('returns uspsDeliverable=true when all conditions met', () => {
      const candidate = createCandidate({
        analysis: {
          enhanced_match: 'postal-match',
          dpv_vacant: 'N',
          dpv_no_stat: 'N',
          dpv_footnotes: 'AABB',
        },
      });

      const result = mapSmartyResponse('123 Main St, New York, NY 10001', [candidate]);

      expect(result.uspsDeliverable).toBe(true);
    });

    it('returns uspsDeliverable=false when address is vacant', () => {
      const candidate = createCandidate({
        analysis: {
          enhanced_match: 'postal-match',
          dpv_vacant: 'Y',
          dpv_no_stat: 'N',
        },
      });

      const result = mapSmartyResponse('123 Main St, New York, NY 10001', [candidate]);

      expect(result.uspsDeliverable).toBe(false);
    });

    it('returns uspsDeliverable=false when R7 footnote present (phantom route)', () => {
      const candidate = createCandidate({
        analysis: {
          enhanced_match: 'postal-match',
          dpv_vacant: 'N',
          dpv_no_stat: 'N',
          dpv_footnotes: 'AAR7',
        },
      });

      const result = mapSmartyResponse('123 Main St, New York, NY 10001', [candidate]);

      expect(result.uspsDeliverable).toBe(false);
    });

    it('returns uspsDeliverable=undefined for non-postal match', () => {
      const candidate = createCandidate({
        delivery_line_1: '123 Broadway',
        last_line: 'New York NY 10001',
        analysis: {
          // Note: implementation must use word boundary check, not .includes()
          // because 'non-postal-match'.includes('postal-match') is true
          enhanced_match: 'non-postal-match',
          dpv_vacant: 'N',
          dpv_no_stat: 'N',
        },
      });

      const result = mapSmartyResponse('123 Broadway, New York, NY 10001', [candidate]);

      // For non-postal matches, USPS deliverability is not applicable
      expect(result.uspsDeliverable).toBeUndefined();
    });
  });

  describe('Non-postal match path', () => {
    it('handles non-postal-match correctly without USPS-specific logic', () => {
      const candidate = createCandidate({
        delivery_line_1: '123 Broadway',
        last_line: 'New York NY 10001',
        components: {
          primary_number: '123',
          street_name: 'Broadway',
          street_suffix: '',
          city_name: 'New York',
          state_abbreviation: 'NY',
          zipcode: '10001',
        },
        analysis: {
          // Non-postal match (e.g., Rooftop geocode, not USPS verified)
          enhanced_match: 'non-postal-match',
          // These USPS fields should be ignored for non-postal
          dpv_footnotes: 'AAN1', // N1 would trigger needsSecondary for postal
          dpv_vacant: 'N',
          dpv_no_stat: 'N',
        },
      });

      const result = mapSmartyResponse('123 Broadway, New York, NY 10001', [candidate]);

      // Should still determine valid/corrected based on diff
      expect(result.status).toBe('valid');
      expect(result.address).not.toBeNull();
      // USPS deliverability not applicable for non-postal
      expect(result.uspsDeliverable).toBeUndefined();
      // needsSecondary should not be set (N1 only applies to postal-match)
      expect(result.needsSecondary).toBeUndefined();
    });

    it('returns corrected for non-postal-match when address differs', () => {
      const candidate = createCandidate({
        delivery_line_1: '123 N Broadway',
        last_line: 'New York NY 10001',
        components: {
          primary_number: '123',
          street_predirection: 'N',
          street_name: 'Broadway',
          street_suffix: '',
          city_name: 'New York',
          state_abbreviation: 'NY',
          zipcode: '10001',
        },
        analysis: {
          enhanced_match: 'non-postal-match',
        },
      });

      // Input differs from output (missing 'N' directional)
      const result = mapSmartyResponse('123 Broadway, New York, NY 10001', [candidate]);

      expect(result.status).toBe('corrected');
      expect(result.uspsDeliverable).toBeUndefined();
      expect(result.needsSecondary).toBeUndefined();
    });
  });

  describe('R8/R9: Valid vs Corrected status', () => {
    it('returns valid when normalized input matches output exactly', () => {
      const candidate = createCandidate({
        delivery_line_1: '123 Main St',
        last_line: 'New York NY 10001',
        analysis: {
          enhanced_match: 'postal-match',
          dpv_vacant: 'N',
          dpv_no_stat: 'N',
        },
      });

      const result = mapSmartyResponse('123 Main St, New York, NY 10001', [candidate]);

      expect(result.status).toBe('valid');
    });

    it('returns corrected when address differs (typo fixed)', () => {
      const candidate = createCandidate({
        delivery_line_1: '123 Main St',
        last_line: 'New York NY 10001',
        analysis: {
          enhanced_match: 'postal-match',
          dpv_vacant: 'N',
          dpv_no_stat: 'N',
        },
      });

      // Typo: "Mian" instead of "Main"
      const result = mapSmartyResponse('123 Mian St, New York, NY 10001', [candidate]);

      expect(result.status).toBe('corrected');
    });

    it('returns corrected when ignored-input present (even without diff)', () => {
      const candidate = createCandidate({
        delivery_line_1: '123 Broadway',
        last_line: 'New York NY 10001',
        components: {
          primary_number: '123',
          street_name: 'Broadway',
          street_suffix: '',
          city_name: 'New York',
          state_abbreviation: 'NY',
          zipcode: '10001',
        },
        analysis: {
          enhanced_match: 'postal-match,ignored-input',
          dpv_vacant: 'N',
          dpv_no_stat: 'N',
        },
      });

      // Using "Broadway" to avoid "St" being matched as state abbreviation
      const result = mapSmartyResponse('123 Broadway, New York, NY 10001', [candidate]);

      expect(result.status).toBe('corrected');
    });
  });

  describe('Address building', () => {
    it('correctly builds address with all directional components', () => {
      const candidate = createCandidate({
        components: {
          primary_number: '456',
          street_predirection: 'N',
          street_name: 'Broadway',
          street_suffix: 'Ave',
          street_postdirection: 'SW',
          city_name: 'Chicago',
          state_abbreviation: 'IL',
          zipcode: '60601',
          plus4_code: '1234',
          secondary_number: '4B',
        },
        analysis: { enhanced_match: 'postal-match' },
      });

      const result = mapSmartyResponse('456 N Broadway Ave SW Apt 4B, Chicago, IL', [candidate]);

      expect(result.address).toEqual({
        number: '456',
        street: 'N Broadway Ave SW',
        city: 'Chicago',
        state: 'IL',
        zipCode: '60601-1234',
        secondary: '4B',
      });
    });
  });
});
