export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      funnel_chats: {
        Row: {
          created_at: string;
          funnel_id: string | null;
          id: string;
          messages: NonNullable<Json>;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          funnel_id?: string | null;
          id?: string;
          messages?: NonNullable<Json>;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          funnel_id?: string | null;
          id?: string;
          messages?: NonNullable<Json>;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      funnel_events: {
        Row: {
          created_at: string;
          funnel_id: string;
          id: number;
          kind: string;
          node_id: string;
          value: number | null;
          visitor: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          funnel_id: string;
          id?: number;
          kind: string;
          node_id: string;
          value?: number | null;
          visitor: string;
        };
        Update: {
          created_at?: string;
          funnel_id?: string;
          id?: number;
          kind?: string;
          node_id?: string;
          value?: number | null;
          visitor?: string;
        };
        Relationships: [];
      };
      funnels: {
        Row: {
          allowed_origins: string[];
          content: NonNullable<Json>;
          created_at: string;
          id: string;
          is_favorite: boolean;
          deleted_at: string | null;
          status: string;
          track_key: string | null;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          allowed_origins?: string[];
          content?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          is_favorite?: boolean;
          deleted_at?: string | null;
          status?: string;
          track_key?: string | null;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          allowed_origins?: string[];
          content?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          is_favorite?: boolean;
          deleted_at?: string | null;
          status?: string;
          track_key?: string | null;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      mind_maps: {
        Row: {
          content: NonNullable<Json>;
          created_at: string;
          id: string;
          is_favorite: boolean;
          share_token: string | null;
          title: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          content?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          is_favorite?: boolean;
          share_token?: string | null;
          title: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          content?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          is_favorite?: boolean;
          share_token?: string | null;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      studio_pages: {
        Row: {
          assets: NonNullable<Json>;
          created_at: string;
          deleted_at: string | null;
          html: string;
          id: string;
          name: string;
          report: NonNullable<Json>;
          revision: number;
          source: NonNullable<Json>;
          tracking: NonNullable<Json>;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          assets?: NonNullable<Json>;
          created_at?: string;
          deleted_at?: string | null;
          html?: string;
          id?: string;
          name: string;
          report?: NonNullable<Json>;
          revision?: number;
          source?: NonNullable<Json>;
          tracking?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          assets?: NonNullable<Json>;
          created_at?: string;
          deleted_at?: string | null;
          html?: string;
          id?: string;
          name?: string;
          report?: NonNullable<Json>;
          revision?: number;
          source?: NonNullable<Json>;
          tracking?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      members: {
        Row: {
          active: boolean;
          created_at: string;
          email: string;
          max_funnels: number;
          max_pages: number;
          max_vsls: number;
          name: string;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          email: string;
          max_funnels?: number;
          max_pages?: number;
          max_vsls?: number;
          name?: string;
          role?: string;
          user_id: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          email?: string;
          max_funnels?: number;
          max_pages?: number;
          max_vsls?: number;
          name?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      quiz_events: {
        Row: {
          at: string;
          block_id: string | null;
          data: Json;
          funnel_id: string;
          id: string;
          sid: string;
          step_id: string | null;
          type: string;
          vid: string;
        };
        ComputedFields: never;
        Insert: {
          at: string;
          block_id?: string | null;
          data?: Json;
          funnel_id: string;
          id: string;
          sid: string;
          step_id?: string | null;
          type: string;
          vid: string;
        };
        Update: {
          at?: string;
          block_id?: string | null;
          data?: Json;
          funnel_id?: string;
          id?: string;
          sid?: string;
          step_id?: string | null;
          type?: string;
          vid?: string;
        };
        Relationships: [];
      };
      quiz_funnels: {
        Row: {
          active: boolean
          created_at: string;
          draft: Json;
          id: string;
          name: string;
          published: Json | null;
          published_at: string | null;
          revision: number;
          slug: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          draft?: Json;
          id?: string;
          name?: string;
          published?: Json | null;
          published_at?: string | null;
          revision?: number;
          slug?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          draft?: Json;
          id?: string;
          name?: string;
          published?: Json | null;
          published_at?: string | null;
          revision?: number;
          slug?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      quiz_tokens: {
        Row: {
          channel: string;
          funnel_id: string;
          last4: string;
          pixel_id: string;
          sealed: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          channel: string;
          funnel_id: string;
          last4?: string;
          pixel_id: string;
          sealed: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          channel?: string;
          funnel_id?: string;
          last4?: string;
          pixel_id?: string;
          sealed?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      vsl_players: {
        Row: {
          active: boolean;
          seo_description: string;
          seo_image: string;
          seo_title: string;
          slug: string | null;
          created_at: string;
          id: string;
          settings: NonNullable<Json>;
          title: string;
          tracking: NonNullable<Json>;
          updated_at: string;
          user_id: string;
          video_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          seo_description?: string;
          seo_image?: string;
          seo_title?: string;
          slug?: string | null;
          created_at?: string;
          id?: string;
          settings?: NonNullable<Json>;
          title: string;
          tracking?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
          video_id?: string;
        };
        Update: {
          active?: boolean;
          seo_description?: string;
          seo_image?: string;
          seo_title?: string;
          slug?: string | null;
          created_at?: string;
          id?: string;
          settings?: NonNullable<Json>;
          title?: string;
          tracking?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
          video_id?: string;
        };
        Relationships: [];
      };
      workspace_settings: {
        Row: {
          accent: string;
          brand_name: string;
          logo_url: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          accent?: string;
          brand_name?: string;
          logo_url?: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          accent?: string;
          brand_name?: string;
          logo_url?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_shared_mind_map: {
        Args: { p_token: string };
        Returns: {
          content: Json;
          title: string;
          updated_at: string;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
