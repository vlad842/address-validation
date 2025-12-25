export type SmartyCandidate = {
  input_index: number;
  candidate_index: number;
  delivery_line_1: string;
  last_line: string;
  delivery_point_barcode: string;
  components: {
    primary_number: string;
    street_name: string;
    street_predirection?: string;
    street_postdirection?: string;
    street_suffix: string;
    city_name: string;
    state_abbreviation: string;
    zipcode: string;
    plus4_code?: string;
    secondary_number?: string;
  };
  metadata: {
    precision: string;
    record_type: string;
  };
  analysis?: {
    dpv_match_code?: string;
    dpv_footnotes?: string;
    dpv_vacant?: string;
    dpv_no_stat?: string;
    footnotes?: string;
    cmra?: string;
    vacant?: string;
    active?: string;
    enhanced_match?: string;
  };
};

export type SmartyResponse = SmartyCandidate[];

