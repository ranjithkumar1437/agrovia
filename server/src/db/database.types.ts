/**
 * TypeScript types for the AGROVIA Supabase database.
 * Compatible with @supabase/supabase-js v2 (postgrest-js GenericSchema).
 *
 * To regenerate after schema changes, run:
 *   npx supabase gen types typescript --project-id omlxyattrrnaifjntavq > server/src/db/database.types.ts
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type DataStatus = 'LIVE' | 'CACHED' | 'STALE' | 'SAMPLE' | 'UNAVAILABLE';
export type SupportedLanguage = 'te' | 'hi' | 'en';
export type QuantityUnit = 'kg' | 'quintal' | 'tonne' | 'bag' | 'khandi';
export type PriceUnit = 'per_kg' | 'per_quintal' | 'per_tonne' | 'per_bag' | 'per_khandi';
export type DeductionType = 'percentage' | 'flat' | 'per_quintal' | 'per_kg' | 'per_bag';
export type ThemeMode = 'light' | 'dark';
export type TextSizeMode = 'normal' | 'large' | 'xlarge';

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          mobile_number: string;
          email: string;
          preferred_language: SupportedLanguage;
          is_guest: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          mobile_number: string;
          email: string;
          preferred_language?: SupportedLanguage;
          is_guest?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          mobile_number?: string;
          email?: string;
          preferred_language?: SupportedLanguage;
          is_guest?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_settings: {
        Row: {
          id: string;
          user_id: string;
          language: SupportedLanguage;
          default_state: string;
          default_district: string;
          default_tts_rate: number;
          theme: ThemeMode;
          text_size: TextSizeMode;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          language?: SupportedLanguage;
          default_state?: string;
          default_district?: string;
          default_tts_rate?: number;
          theme?: ThemeMode;
          text_size?: TextSizeMode;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          language?: SupportedLanguage;
          default_state?: string;
          default_district?: string;
          default_tts_rate?: number;
          theme?: ThemeMode;
          text_size?: TextSizeMode;
          updated_at?: string;
        };
        Relationships: [];
      };
      transactions: {
        Row: {
          id: string;
          user_id: string | null;
          crop: string;
          quantity: number;
          quantity_unit: QuantityUnit;
          kg_per_local_unit: number | null;
          offer_price: number;
          price_unit: PriceUnit;
          total_kg: number;
          total_quintals: number;
          effective_price_per_kg: number;
          effective_price_per_quintal: number;
          gross_amount_paise: number;
          gross_amount_formatted: string;
          total_deductions_paise: number;
          net_payment_paise: number;
          net_payment_formatted: string;
          effective_net_price_per_quintal: number;
          has_sample_deductions: boolean;
          state: string | null;
          district: string | null;
          mandi: string | null;
          language: SupportedLanguage;
          deductions: Json;
          mandi_comparison: Json | null;
          msp_comparison: Json | null;
          analysis_snapshot: Json | null;
          explanation_summary: string | null;
          explanation_bullets: Json | null;
          warnings: Json;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          crop: string;
          quantity: number;
          quantity_unit: QuantityUnit;
          kg_per_local_unit?: number | null;
          offer_price: number;
          price_unit: PriceUnit;
          total_kg: number;
          total_quintals: number;
          effective_price_per_kg: number;
          effective_price_per_quintal: number;
          gross_amount_paise: number;
          gross_amount_formatted: string;
          total_deductions_paise?: number;
          net_payment_paise: number;
          net_payment_formatted: string;
          effective_net_price_per_quintal: number;
          has_sample_deductions?: boolean;
          state?: string | null;
          district?: string | null;
          mandi?: string | null;
          language?: SupportedLanguage;
          deductions?: Json;
          mandi_comparison?: Json | null;
          msp_comparison?: Json | null;
          analysis_snapshot?: Json | null;
          explanation_summary?: string | null;
          explanation_bullets?: Json | null;
          warnings?: Json;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      transaction_deductions: {
        Row: {
          id: string;
          transaction_id: string;
          label: string;
          deduction_type: DeductionType;
          rate: number;
          calculated_amount_paise: number;
          calculated_amount_formatted: string;
          is_sample: boolean;
          sample_notice: string | null;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          transaction_id: string;
          label: string;
          deduction_type: DeductionType;
          rate: number;
          calculated_amount_paise: number;
          calculated_amount_formatted: string;
          is_sample?: boolean;
          sample_notice?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          label?: string;
        };
        Relationships: [];
      };
      msp_entries: {
        Row: {
          id: string;
          crop: string;
          variety_note: string | null;
          season: string;
          marketing_year: string;
          price_per_quintal: number;
          notification_title: string;
          source_url: string;
          effective_date: string;
          last_verified_on: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          crop: string;
          variety_note?: string | null;
          season: string;
          marketing_year: string;
          price_per_quintal: number;
          notification_title: string;
          source_url: string;
          effective_date: string;
          last_verified_on: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          crop?: string;
          variety_note?: string | null;
          season?: string;
          marketing_year?: string;
          price_per_quintal?: number;
          notification_title?: string;
          source_url?: string;
          effective_date?: string;
          last_verified_on?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      mandi_price_cache: {
        Row: {
          id: string;
          crop: string;
          state: string;
          district: string | null;
          mandi: string;
          commodity: string;
          variety: string | null;
          min_price: number;
          modal_price: number;
          max_price: number;
          price_unit: string;
          reporting_date: string | null;
          fetched_at: string;
          data_status: DataStatus;
          source: string;
          source_url: string | null;
          created_at: string;
          expires_at: string;
        };
        Insert: {
          id?: string;
          crop: string;
          state: string;
          district?: string | null;
          mandi: string;
          commodity: string;
          variety?: string | null;
          min_price: number;
          modal_price: number;
          max_price: number;
          price_unit?: string;
          reporting_date?: string | null;
          fetched_at?: string;
          data_status?: DataStatus;
          source?: string;
          source_url?: string | null;
          created_at?: string;
          expires_at?: string;
        };
        Update: {
          data_status?: DataStatus;
          expires_at?: string;
        };
        Relationships: [];
      };
      voice_sessions: {
        Row: {
          id: string;
          user_id: string | null;
          detected_language: SupportedLanguage | null;
          transcript_length: number;
          crop_detected: string | null;
          fields_parsed: number;
          missing_fields: number;
          injection_detected: boolean;
          ready_for_confirmation: boolean;
          transaction_id: string | null;
          stt_provider: string | null;
          duration_ms: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          detected_language?: SupportedLanguage | null;
          transcript_length?: number;
          crop_detected?: string | null;
          fields_parsed?: number;
          missing_fields?: number;
          injection_detected?: boolean;
          ready_for_confirmation?: boolean;
          transaction_id?: string | null;
          stt_provider?: string | null;
          duration_ms?: number | null;
          created_at?: string;
        };
        Update: {
          transaction_id?: string | null;
        };
        Relationships: [];
      };
      feedback: {
        Row: {
          id: string;
          user_id: string | null;
          transaction_id: string | null;
          rating: number | null;
          comment: string | null;
          category: string | null;
          language: SupportedLanguage;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          transaction_id?: string | null;
          rating?: number | null;
          comment?: string | null;
          category?: string | null;
          language?: SupportedLanguage;
          created_at?: string;
        };
        Update: {
          comment?: string | null;
        };
        Relationships: [];
      };
      crop_dictionary: {
        Row: {
          id: string;
          canonical: string;
          aliases_en: string[];
          aliases_te: string[];
          aliases_hi: string[];
          agmarknet_names: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          canonical: string;
          aliases_en?: string[];
          aliases_te?: string[];
          aliases_hi?: string[];
          agmarknet_names?: string[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          canonical?: string;
          aliases_en?: string[];
          aliases_te?: string[];
          aliases_hi?: string[];
          agmarknet_names?: string[];
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_user_transactions: {
        Args: {
          p_user_id: string;
          p_limit?: number;
        };
        Returns: {
          id: string;
          crop: string;
          quantity: number;
          quantity_unit: QuantityUnit;
          net_payment_formatted: string;
          gross_amount_formatted: string;
          state: string | null;
          district: string | null;
          language: SupportedLanguage;
          created_at: string;
        }[];
      };
      delete_my_data: {
        Args: {
          p_user_id: string;
        };
        Returns: undefined;
      };
      cleanup_expired_mandi_cache: {
        Args: Record<string, never>;
        Returns: number;
      };
    };
    Enums: {
      data_status: DataStatus;
      supported_language: SupportedLanguage;
      quantity_unit: QuantityUnit;
      price_unit: PriceUnit;
      deduction_type: DeductionType;
      theme_mode: ThemeMode;
      text_size_mode: TextSizeMode;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
